/**
 * 新建堆栈后自动打开「编辑堆栈」弹窗的数据类型门禁（v1.50.31）。
 *
 * 事故：fetchEngineStacks() 返回的是后端【原始】数组，后端 settings 里没有 name 等
 * 前端字段；旧代码直接 setEditStack(raw)，StackEditorModal 渲染期执行
 * settings.name.length → TypeError → 整页白屏。normal 列表走 App.tsx 的 transformStacks
 * 会补齐 settings.name，只有「新建后自动打开」这条路径绕过了转换层。
 *
 * 断言：
 *   ① handleStackCreated 必须把 fetchEngineStacks 的结果交给 transformStacks；
 *   ② StackEditorModal 初始化对 settings / webuiLabels / composeContent 做了兜底；
 *   ③ 真实 transformStacks 编译后跑一遍模拟后端 raw，settings.name 可用；
 *   ④ 负向证据：未经转换的 raw 直接访问 settings.name.length 必然抛错。
 *
 * 运行：node scripts/check-stack-create.mjs （已接入 npm run test:gates）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

let pass = 0;
let fail = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass++;
    console.log(`  PASS  ${name}  →  ${a.length > 110 ? a.slice(0, 110) + "…" : a}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name}  期望 ${e.slice(0, 160)}  实际 ${a.slice(0, 160)}`);
  }
}
function ok(name, cond) {
  eq(name, !!cond, true);
}

const src = fs.readFileSync(path.join(ROOT, "src", "pages", "Stacks.tsx"), "utf-8");
const xfSrc = fs.readFileSync(path.join(ROOT, "src", "transforms.ts"), "utf-8");

/* ---------- ① 源码接线：只取 handleStackCreated 函数体 ---------- */
const start = src.indexOf("const handleStackCreated");
const end = src.indexOf("const [logStack", start);
const body = start >= 0 && end > start ? src.slice(start, end) : "";

ok("handleStackCreated 函数体可定位", body.length > 0);
ok("从 transforms 引入 transformStacks", /import\s*\{[^}]*transformStacks[^}]*\}\s*from\s*"\.\.\/transforms"/.test(src));
ok("fetchEngineStacks 结果经 transformStacks 转换", /transformStacks\(\s*await\s+fetchEngineStacks\(engineId\)\s*\)/.test(body));
ok("setEditStack 使用转换后 list.find 的结果", /const\s+created\s*=\s*list\.find\(/.test(body) && /setEditStack\(created\)/.test(body));
ok("不存在把 raw 直接塞进 setEditStack 的回退写法", !/setEditStack\(\s*(list\.find|raw\b|await)/.test(body));

/* ---------- ② StackEditorModal 渲染期兜底 ---------- */
ok("settings 初始化为完整 StackSettings 对象", src.includes("useState<StackSettings>(() => ({"));
ok("settings.name 有 stack.name 兜底", src.includes('name: stack.settings?.name || stack.name || ""'));
ok("settings.tags 有空数组兜底", src.includes("tags: stack.settings?.tags || []"));
ok("webuiLabels 有数组类型兜底", src.includes("Array.isArray(stack.webuiLabels) ? stack.webuiLabels : []"));
ok("composeContent 有空值兜底", src.includes('useState(stack.composeContent ?? "")'));
ok("envContent 有空值兜底", src.includes('useState(stack.envContent ?? "")'));
ok("transformStacks 会补齐 settings.name", xfSrc.includes('name: s.name || ""'));

/* ---------- ③ 真实转换函数行为验证 ---------- */
const built = await esbuild.build({
  entryPoints: [path.join(ROOT, "src", "transforms.ts")],
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  target: "node20",
});
const { transformStacks } = await import(
  "data:text/javascript;base64," + Buffer.from(built.outputFiles[0].text).toString("base64")
);

/** 仿 server/docker.ts getStacks 对「刚创建、未启动」堆栈的返回：settings 里没有 name */
const raw = {
  id: "demo",
  name: "demo",
  description: "",
  status: "stopped",
  totalContainers: 0,
  runningContainers: 0,
  composeFilePath: "/stacks/demo/docker-compose.yaml",
  composeContent: "services:\n  web:\n    image: nginx\n",
  envContent: "",
  webuiLabels: [],
  containers: [],
  settings: { autoStart: false, forceRecreate: false, timeout: 60, autoUpdate: false, remark: "夜间维护" },
  tags: [],
};
const st = transformStacks([raw])[0];
eq("转换后 settings.name = 堆栈名", st.settings.name, "demo");
eq("转换后 composeContent 原样保留", st.composeContent, raw.composeContent);
eq("转换后 webuiLabels 为数组", Array.isArray(st.webuiLabels), true);
eq("转换后 settings.remark 保留（备注不被白名单重建丢弃）", st.settings.remark, "夜间维护");
ok("转换后 settings.name.length 不再抛错", (() => {
  try { return st.settings.name.length > 0; } catch { return false; }
})());

/* ---------- ⑤ SETTINGS 页备注（v1.65.3） ---------- */
const typesSrc = fs.readFileSync(path.join(ROOT, "src", "types.ts"), "utf-8");
const srvSrc = fs.readFileSync(path.join(ROOT, "server", "docker.ts"), "utf-8");
ok("types.ts StackSettings.remark 字段存在", typesSrc.includes("remark?: string;"));
ok("StackEditorModal settings 初始化含 remark 兜底", src.includes('remark: stack.settings?.remark || ""'));
ok("SETTINGS 子页渲染「备注」多行输入（textarea）",
  src.includes('label="备注"') && src.includes("settings.remark") && src.includes("<textarea"));
ok("saveStackSettings 双写 meta.settings（否则保存后刷新丢设置）",
  /settings: \{ \.\.\.prevSettings, \.\.\.settingFields \}/.test(srvSrc) &&
  srvSrc.includes("delete settingFields.webuiLabels"));

/** 负向证据：删掉 transforms 的 remark 兜底后，同一份 raw 转换结果必然丢备注 */
const xfNoRemark = xfSrc.replace(/\n\s*\/\/ v1\.65\.3 备注[^\n]*\n\s*remark: s\.settings\?\.remark \|\| "",/, "");
ok("负向：删掉 transforms 的 remark 兜底后转换结果丢失备注", await (async () => {
  if (xfNoRemark === xfSrc) return false;
  const b = await esbuild.build({
    stdin: { contents: xfNoRemark, loader: "ts", resolveDir: path.join(ROOT, "src") },
    bundle: true, write: false, platform: "node", format: "esm", target: "node20",
  });
  const mod = await import("data:text/javascript;base64," + Buffer.from(b.outputFiles[0].text).toString("base64"));
  const out = mod.transformStacks([raw])[0];
  return out.settings.remark === undefined;
})());

/* ---------- ④ 负向证据：证明这道门禁确实拦得住回归 ---------- */
ok("未经转换的 raw 访问 settings.name.length 必然抛错", (() => {
  try { return raw.settings.name.length > 0; } catch { return true; }
})());

/* ---------- ⑥ 容器管理右键 → 只读编辑堆栈（v1.65.4） ---------- */
const containersSrc = fs.readFileSync(path.join(ROOT, "src", "pages", "Containers.tsx"), "utf-8");
const yamlSrc = fs.readFileSync(path.join(ROOT, "src", "components", "YamlEditor.tsx"), "utf-8");
const envSrc = fs.readFileSync(path.join(ROOT, "src", "components", "EnvEditor.tsx"), "utf-8");
const cssSrc = fs.readFileSync(path.join(ROOT, "src", "index.css"), "utf-8");

ok("StackEditorModal 导出并接受 readOnly", /export function StackEditorModal\(\{[\s\S]{0,900}readOnly = false/.test(src));
ok("Containers 从 ./Stacks 引入 StackEditorModal", /import \{ StackEditorModal \} from "\.\/Stacks"/.test(containersSrc));
ok("容器右键菜单新增「编辑堆栈」项（按 container.stackId 映射所属堆栈）",
  containersSrc.includes('label: "编辑堆栈"') &&
  /stacks\?\.find\(\(s\) => s\.id === target\.stackId\)/.test(containersSrc) &&
  containersSrc.includes("setViewStack(targetStack)"));
ok("只读弹窗渲染：<StackEditorModal stack={viewStack} readOnly …>",
  /<StackEditorModal[\s\S]{0,160}readOnly[\s\S]{0,160}onClose=\{\(\) => setViewStack\(null\)\}/.test(containersSrc));
ok("只读时无保存入口（确定/应用只在 !readOnly 分支）", /\{readOnly \? \([\s\S]{0,200}只读查看（从容器管理打开）/.test(src));

/** 只读早退守卫：函数式负向——删掉该行后必须检测不到 */
const hasSaveGuard = (s) => /const handleSave = async \(\) => \{\s*\/\/[^\n]*\n\s*if \(readOnly\) return;/.test(s);
ok("handleSave 首行有 readOnly 早退（任何路径都不落盘）", hasSaveGuard(src));
ok("负向：删掉 handleSave 的 readOnly 早退后检测为 false", hasSaveGuard(src.replace(/\n\s*if \(readOnly\) return;/g, "")) === false);
ok("LABELS 自动补全在只读时不落盘（readOnly 早退，否则只看也会写 meta）",
  /if \(activeTab !== "webui"\) return;[\s\S]{0,200}if \(readOnly\) return;/.test(src));
ok("COMPOSE/.ENV 编辑器支持 readOnly 透传",
  yamlSrc.includes("readOnly?: boolean") && yamlSrc.includes("readOnly={readOnly}") &&
  envSrc.includes("readOnly?: boolean") && envSrc.includes("readOnly={readOnly}"));
ok("只读表单样式 .ro-view 已定义（button/select/input/textarea 不可交互）",
  /\.ro-view button,[\s\S]{0,200}pointer-events: none !important/.test(cssSrc));

/* ---------- ⑦ 堆栈列表默认排序（v1.65.5）：状态优先，同状态按名称升序 ---------- */
const sortLibSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "stack-sort.ts"), "utf-8");
const acc = {
  tagsText: (s) => (s.tags || []).join(" "),
  tagCount: (s) => (s.tags || []).length,
  containerCount: (s) => [s.total || 0, s.running || 0],
};
async function buildSort(source) {
  const b = await esbuild.build({
    stdin: { contents: source, loader: "ts", resolveDir: path.join(ROOT, "src") },
    bundle: true, write: false, platform: "node", format: "esm", target: "node20",
  });
  return import("data:text/javascript;base64," + Buffer.from(b.outputFiles[0].text).toString("base64"));
}
const sortMod = await buildSort(sortLibSrc);
const names = (arr) => arr.map((s) => s.name);

const mixed = [
  { name: "beta", status: "stopped" },
  { name: "charlie", status: "running" },
  { name: "alpha", status: "restarting" },
  { name: "delta", status: "updating" },
];
eq("默认状态排序：运行中 > 重启中 > 执行中 > 已停止",
  names(sortMod.sortStacks(mixed, "status", 1, acc)), ["charlie", "alpha", "delta", "beta"]);
eq("同状态内按名称升序（首字母）",
  names(sortMod.sortStacks([{ name: "zeta", status: "running" }, { name: "alpha", status: "running" }, { name: "mike", status: "running" }], "status", 1, acc)),
  ["alpha", "mike", "zeta"]);
eq("状态列头反向时同状态仍按名称升序（不被 dir 带反）",
  names(sortMod.sortStacks([{ name: "zeta", status: "running" }, { name: "alpha", status: "running" }, { name: "beta", status: "stopped" }], "status", -1, acc)),
  ["beta", "alpha", "zeta"]);
eq("名称自然序：stack2 排在 stack10 前", sortMod.compareStackName("stack2", "stack10") < 0, true);
eq("中文按拼音排序（阿 < 百）", sortMod.compareStackName("阿里", "百度") < 0, true);
eq("未登记状态排在最后",
  names(sortMod.sortStacks([{ name: "weird", status: "unknown" }, { name: "err", status: "error" }, { name: "run", status: "running" }], "status", 1, acc)),
  ["run", "err", "weird"]);
ok("Stacks 页面默认排序为状态（sortKey 初始值 status）",
  /useState<"name" \| "status" \| "tags" \| "containers">\("status"\)/.test(src));
ok("Stacks 页面排序走 sortStacks（页面不再内联权重表）",
  src.includes("sortStacks(list, sortKey, sortDir") && !src.includes("const statusRank"));

/** 负向：把「重启中」权重排到「异常」之后，上面的状态顺序断言必须失效 */
const badSortSrc = sortLibSrc.replace("restarting: 1,", "restarting: 9,");
ok("负向素材注入成功（restarting 权重被改）", badSortSrc !== sortLibSrc);
const badSortMod = await buildSort(badSortSrc);
ok("负向：权重表被改后状态顺序断言不再成立",
  JSON.stringify(names(badSortMod.sortStacks(mixed, "status", 1, acc))) !== JSON.stringify(["charlie", "alpha", "delta", "beta"]));

console.log(`结果: PASS=${pass} FAIL=${fail}`);
if (fail) process.exit(1);
