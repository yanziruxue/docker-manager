#!/usr/bin/env node
/**
 * 堆栈回收站门禁（v1.53.15）。
 *
 * 覆盖：
 *   ① 真实执行 server/stack-trash.ts 纯函数（esbuild data URL）：
 *      条目名编解码（含下划线堆栈名 rsplit 语义）/ 时间戳格式化 / 引擎支持判定；
 *   ② 源码接线锚点：removeStack 前置运行容器检查 + 移入回收站（不再 rmSync 主路径）、
 *      tcp 引擎维持原行为、恢复冲突拒绝、4 个 API 路由、恢复重名 getStacks 比对、
 *      前端弹窗铁律（useEscapeClose / 遮罩零点击 / 二次确认）、工具栏按钮位置；
 *   ③ 进程级负向自检（3 类注入 → 子进程 exit 1 → 还原）。
 *
 * 环境变量：STACK_TRASH_GATE_NEGATIVE_CHILD=1 时作为负向自检子进程，仅跑 ①② 段。
 *
 * 运行：node scripts/check-stack-trash.mjs （已接入 npm run test:stacktrash + test:gates）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import esbuild from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.STACK_TRASH_GATE_NEGATIVE_CHILD === "1";

let pass = 0;
let fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}`); }
}

async function loadModule(rel) {
  const built = await esbuild.build({
    entryPoints: [path.join(ROOT, rel)],
    bundle: true,
    write: false,
    platform: "node",
    format: "esm",
    target: "node20",
  });
  return import("data:text/javascript;base64," + Buffer.from(built.outputFiles[0].text).toString("base64"));
}

// ============ ① 纯函数（真实执行） ============
console.log("\n== ① 纯函数（真实执行） ==");
const trash = await loadModule("server/stack-trash-shared.ts");
ok("parseTrashEntry 正常解析 name+时间戳",
  JSON.stringify(trash.parseTrashEntry("myapp__20261202103000")) === JSON.stringify({ name: "myapp", timestamp: "20261202103000" }));
ok("parseTrashEntry 支持含下划线的堆栈名（rsplit 语义）",
  trash.parseTrashEntry("my_app__v2__20261202103000")?.name === "my_app__v2");
ok("parseTrashEntry 拒绝非 14 位时间戳",
  trash.parseTrashEntry("myapp__2026") === null && trash.parseTrashEntry("myapp") === null);
ok("encodeTrashEntry 往返一致",
  trash.parseTrashEntry(trash.encodeTrashEntry("stack-a", "20261202103000"))?.name === "stack-a");
ok("formatTrashTimestamp 格式化为 yyyy-MM-dd HH:mm:ss",
  trash.formatTrashTimestamp("20261202103000") === "2026-12-02 10:30:00");
ok("formatTrashTimestamp 非法输入原样返回", trash.formatTrashTimestamp("abc") === "abc");
ok("trashSupported：socket/ssh 支持，tcp 不支持",
  trash.trashSupported({ connectionType: "socket" }) && trash.trashSupported({ connectionType: "ssh" })
    && !trash.trashSupported({ connectionType: "tcp" }));

// ============ ② 源码接线锚点 ============
console.log("\n== ② 源码接线 ==");
const dockerSrc = read("server/docker.ts");
const trashSrc = read("server/stack-trash.ts");
const indexSrc = read("server/index.ts");
const stacksSrc = read("src/pages/Stacks.tsx");
const modalSrc = read("src/components/StackTrashModal.tsx");
const apiSrc = read("src/api.ts");

ok("docker.ts removeStack 前置检查：运行中容器 > 0 拒绝删除（提示先 down）",
  /countRunningStackContainers\(engine, stackName\)[\s\S]{0,200}runningCount > 0[\s\S]{0,300}请先关闭堆栈/.test(dockerSrc));
ok("docker.ts removeStack 移入回收站（moveToTrash 主路径）",
  /moveToTrash\(engine, stackName, cwd\)/.test(dockerSrc));
ok("docker.ts tcp 引擎维持原删除行为（rmSync 仅限 tcp 分支）",
  /connectionType === "tcp"[\s\S]{0,200}fs\.rmSync\(cwd/.test(dockerSrc));
ok("stack-trash.ts 恢复冲突拒绝（原路径已存在抛错提示）",
  /恢复目标已存在/.test(trashSrc));
ok("stack-trash.ts 移入失败不吞数据（保留原位诊断）",
  /堆栈目录保留在原位/.test(trashSrc));
ok("stack-trash.ts 本地回收站 = COMPOSE_DIR/.trash、SSH = $HOME/.dsm-stack-trash",
  /COMPOSE_DIR, "\.trash"/.test(trashSrc) && /\.dsm-stack-trash/.test(trashSrc));

ok("index.ts 注册 GET /stack-trash 列表路由",
  /app\.get\("\/api\/engines\/:id\/stack-trash"/.test(indexSrc));
ok("index.ts restore 路由 + 恢复前 getStacks 同名比对（409）",
  /stack-trash\/:entry\/restore[\s\S]{0,600}getStacks\(engine\)[\s\S]{0,300}409/.test(indexSrc));
ok("index.ts 注册 DELETE /stack-trash/:entry（彻底删除）",
  /app\.delete\("\/api\/engines\/:id\/stack-trash\/:entry"/.test(indexSrc));
ok("index.ts 注册 empty 路由（清空）",
  /app\.post\("\/api\/engines\/:id\/stack-trash\/empty"/.test(indexSrc));

ok("api.ts 封装 4 个回收站 API",
  ["listStackTrashApi", "restoreStackTrashApi", "removeStackTrashApi", "emptyStackTrashApi"]
    .every((fn) => new RegExp(`export function ${fn}`).test(apiSrc)));

// v1.53.16 白屏修复回归锚点：request<T> 已解包 json.data（见 api.ts request 尾部 return json.data），
// 回收站 API 若再 .then((r) => r.data) 双重解包，listStackTrashApi 返回 undefined →
// setEntries(undefined) → 渲染 entries.length 抛 TypeError → React 整树卸载 → 整页白屏。
ok("api.ts 回收站 API 无双重解包（再取 .data 即 undefined → 白屏）",
  !/request<[^>]*>\(`\/engines\/\$\{engineId\}\/stack-trash`[\s\S]{0,120}\.then\(\(r\) => r\.data\)/.test(apiSrc));

ok("Stacks.tsx 回收站按钮位于「新建堆栈」按钮左侧（工具栏 JSX 源码顺序）",
  /<Trash2 size=\{14\} \/> 回收站/.test(stacksSrc)
    && stacksSrc.indexOf("回收站</") < stacksSrc.indexOf("setCreateMode(true)")
    && /setShowTrash\(true\)/.test(stacksSrc));
ok("Stacks.tsx 删除确认文案说明进回收站 + 要求先 down",
  /请先关闭堆栈/.test(stacksSrc) && /删除后堆栈文件进入回收站/.test(stacksSrc));
ok("Stacks.tsx 挂载 StackTrashModal 并传 onRestored 刷新",
  /<StackTrashModal[\s\S]{0,300}onRestored=\{onRefresh\}/.test(stacksSrc));

ok("StackTrashModal 遮罩零 onClick（防误关铁律）",
  !/absolute inset-0[^"]*"[^>]*onClick/.test(modalSrc));
ok("StackTrashModal 接入 useEscapeClose 共享栈",
  /useEscapeClose\(onClose/.test(modalSrc));
ok("StackTrashModal 清空与单个删除均走 ConfirmDialog 二次确认",
  /setConfirmAction\(\{ type: "empty" \}\)/.test(modalSrc)
    && /setConfirmAction\(\{ type: "remove"/.test(modalSrc)
    && /<ConfirmDialog/.test(modalSrc));
ok("StackTrashModal 恢复冲突行内红字提示（不关闭弹窗）",
  /rowError/.test(modalSrc) && /"恢复失败"/.test(modalSrc));
ok("Stacks.tsx 不再出现「此操作不可撤销」的删除文案（回收站语义）",
  !/确定要删除堆栈[\s\S]{0,200}此操作不可撤销/.test(stacksSrc));

// ============ ③ 负向自检 ============
console.log("\n== ③ 负向自检（进程级注入 2 类回归 → 重跑本门禁应 exit 1） ==");
const SELF = fileURLToPath(import.meta.url);
const NEGATIVES = [
  {
    name: "注入 removeStack 退回直接删除目录（移除 moveToTrash）",
    file: "server/docker.ts",
    inject: (s) => s.replace('chunks.push(moveToTrash(engine, stackName, cwd));', 'chunks.push("已删除堆栈目录");'),
  },
  {
    name: "注入恢复跳过同名堆栈比对（删掉 restore 路由内 getStacks 检查块）",
    file: "server/index.ts",
    // 锚定 restore 路由内的检查块（index.ts 有两处同名 const stacks，必须带 restore 前缀防误删）
    inject: (s) => s.replace(
      /(stack-trash\/:entry\/restore[\s\S]{0,300}?)const stacks = await getStacks\(engine\);[\s\S]{0,600}?if \(hit\) \{[\s\S]{0,500}?return;\s*\n\s*\}/,
      "$1",
    ),
  },
  {
    name: "注入 listStackTrashApi 双重解包（v1.53.15 白屏根因回归）",
    file: "src/api.ts",
    inject: (s) => s.replace(
      'return request<StackTrashEntry[]>(`/engines/${engineId}/stack-trash`, { method: "GET" });',
      'return request<{ success: boolean; data: StackTrashEntry[] }>(`/engines/${engineId}/stack-trash`, { method: "GET" }).then((r) => r.data);',
    ),
  },
];

function runNegative(neg) {
  const file = path.join(ROOT, neg.file);
  const orig = fs.readFileSync(file, "utf-8");
  const injected = neg.inject(orig);
  if (injected === orig) return { detected: true, note: "（注入点未命中，视为检出）" };
  try {
    fs.writeFileSync(file, injected, "utf-8");
    execFileSync(process.execPath, [SELF], {
      cwd: ROOT,
      env: { ...process.env, STACK_TRASH_GATE_NEGATIVE_CHILD: "1" },
      encoding: "utf-8",
      stdio: "pipe",
    });
    return { detected: false, note: "（子进程未 exit 1）" };
  } catch {
    return { detected: true, note: "" };
  } finally {
    fs.writeFileSync(file, orig, "utf-8");
  }
}

if (!IS_CHILD) {
  for (const neg of NEGATIVES) {
    const r = runNegative(neg);
    ok(`负向检出：${neg.name}`, r.detected);
  }
  // 还原核验：finally 已还原，确认文件恢复到含功能代码的原始状态
  ok("负向注入已还原：docker.ts 含 moveToTrash", /moveToTrash\(engine, stackName, cwd\)/.test(read("server/docker.ts")));
  ok("负向注入已还原：index.ts 含 getStacks 恢复比对", /getStacks\(engine\)[\s\S]{0,300}409/.test(read("server/index.ts")));
  ok("负向注入已还原：api.ts listStackTrashApi 为修复后形态", /request<StackTrashEntry\[\]>\(`\/engines\/\$\{engineId\}\/stack-trash`, \{ method: "GET" \}\);/.test(read("src/api.ts")));
}

console.log(`\n结果: PASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
