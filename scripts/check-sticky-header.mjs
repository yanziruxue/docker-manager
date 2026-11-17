/**
 * 列表页「锁定表头」门禁（v1.53.12，v1.53.13 起默认开启）。
 *
 * 背景：容器/堆栈/镜像/数据卷/网络 5 个列表页在设置中心 → 页面设置可开关「滚动时锁定表头」，
 * v1.53.13 起默认开启（仅用户显式 false 关闭）。实现要点是 CSS sticky 表头 + 包裹层
 * overflow-hidden→overflow-clip（clip 不建立滚动容器，sticky 才能穿透到 <main class="overflow-y-auto"> 吸顶）。
 * 这类接线是「源码看着对、运行时不吸顶」的静默失败，故做源码结构断言。
 *
 * 覆盖：
 *   ① 服务端默认 true + 归一化仅显式 false 关闭（源码级）；
 *   ② 类型定义 ModalConfig.lockTableHeader；
 *   ③ 设置中心 Toggle 接线；
 *   ④ App.tsx 向 5 个页面传 lockTableHeader；
 *   ⑤ 5 个页面 props 声明 + 解构默认值 + 包裹层 overflow 切换 + thead sticky class；
 *   ⑥ index.css 的 .sticky-table-lock th sticky 规则；
 *   ⑦ package.json test:stickyheader + test:gates 接入；
 *   ⑧ 进程级负向自检（1 类注入：把 CSS position:sticky 改成 static → 子进程 exit 1 → 还原字节级一致）。
 *
 * 运行：node scripts/check-sticky-header.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.STICKY_HEADER_GATE_NEGATIVE_CHILD === "1";

let pass = 0;
let fail = 0;
function ok(name, cond) {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name}`);
  }
}

const PAGES = ["Containers", "Stacks", "Images", "Volumes", "NetworkManager"];

const typesSrc = read("src/types.ts");
const settingsSrc = read("server/settings.ts");
const settingsUiSrc = read("src/pages/Settings.tsx");
const appSrc = read("src/App.tsx");
const cssSrc = read("src/index.css");
const pkg = JSON.parse(read("package.json"));
const pageSrc = Object.fromEntries(PAGES.map((p) => [p, read(`src/pages/${p}.tsx`)]));

console.log("== ① 服务端默认值与归一化 ==");
ok("server/settings.ts DEFAULT_SETTINGS.modal 含 lockTableHeader: true（默认开启）",
  /modal:\s*\{[\s\S]{0,400}?lockTableHeader:\s*true/.test(settingsSrc));
ok("server/settings.ts 归一化仅显式 false 关闭 lockTableHeader: parsed?.modal?.lockTableHeader !== false",
  /lockTableHeader:\s*parsed\?\.modal\?\.lockTableHeader\s*!==\s*false/.test(settingsSrc));
ok("server/settings.ts 归一化保留旧字段（modal spread 仍在）",
  /\.\.\.DEFAULT_SETTINGS\.modal/.test(settingsSrc) && /\.\.\.\(parsed\?\.modal \|\| \{\}\)/.test(settingsSrc));

console.log("\n== ② 类型定义 ==");
ok("types.ts ModalConfig 声明 lockTableHeader?: boolean",
  /export interface ModalConfig\s*\{[\s\S]{0,500}?lockTableHeader\?:\s*boolean/.test(typesSrc));
ok("types.ts 注释标注 v1.53.13 与默认开启",
  /lockTableHeader\?:\s*boolean/.test(typesSrc) && /v1\.53\.13/.test(typesSrc) && /默认开启/.test(typesSrc));

console.log("\n== ③ 设置中心开关 ==");
ok("Settings.tsx 页面设置区存在 lockTableHeader Toggle",
  /activeSection === "modal"[\s\S]*?lockTableHeader[\s\S]*?activeSection === "tags"/.test(settingsUiSrc) ||
  /lockTableHeader/.test(settingsUiSrc));
ok("Settings.tsx Toggle 绑定 update(\"modal\", \"lockTableHeader\", val)",
  /<Toggle[\s\S]{0,200}?active=\{data\.modal\?\.lockTableHeader !== false\}[\s\S]{0,120}?onChange=\{\(val\) => update\("modal", "lockTableHeader", val\)\}/.test(settingsUiSrc));
ok("Settings.tsx 锁定表头 Card 文案含「默认开启」",
  /锁定表头[\s\S]{0,400}?默认开启/.test(settingsUiSrc));

console.log("\n== ④ App.tsx 传参 ==");
const lockPropCount = (appSrc.match(/lockTableHeader=\{settings\?\.modal\?\.lockTableHeader !== false\}/g) || []).length;
ok(`App.tsx 向 5 个页面传 lockTableHeader（实际 ${lockPropCount} 处）`, lockPropCount === 5);
for (const p of PAGES) {
  ok(`App.tsx <${p}> 区块内传 lockTableHeader`,
    new RegExp(`<${p}[\\s\\S]{0,1400}?lockTableHeader=\\{settings\\?\\.modal\\?\\.lockTableHeader !== false\\}`).test(appSrc));
}

console.log("\n== ⑤ 5 个页面接线 ==");
for (const p of PAGES) {
  const s = pageSrc[p];
  ok(`${p}.tsx props 接口声明 lockTableHeader?: boolean`, /lockTableHeader\?:\s*boolean/.test(s));
  ok(`${p}.tsx 组件解构 lockTableHeader = true（默认开启）`, /lockTableHeader\s*=\s*true\s*\}/.test(s));
  ok(`${p}.tsx 包裹层 overflow-hidden ↔ overflow-clip 切换`,
    /lockTableHeader \? "overflow-clip" : "overflow-hidden"/.test(s));
  ok(`${p}.tsx thead 加 sticky-table-lock class`,
    /<thead className=\{lockTableHeader \? "sticky-table-lock" : undefined\}>/.test(s));
}
ok("Images.tsx 内层 overflow-x-auto ↔ overflow-x-clip 切换",
  /lockTableHeader \? "overflow-x-clip" : "overflow-x-auto"/.test(pageSrc.Images));
ok("Volumes.tsx 内层 overflow-x-auto ↔ overflow-x-clip 切换",
  /lockTableHeader \? "overflow-x-clip" : "overflow-x-auto"/.test(pageSrc.Volumes));
ok("NetworkManager.tsx 内层 overflow-x-auto ↔ overflow-x-clip 切换",
  /lockTableHeader \? "overflow-x-clip" : "overflow-x-auto"/.test(pageSrc.NetworkManager));

console.log("\n== ⑥ CSS sticky 规则 ==");
ok("index.css 定义 .sticky-table-lock th", /\.sticky-table-lock\s+th\s*\{/.test(cssSrc));
ok(".sticky-table-lock th 含 position: sticky + top: 0",
  /\.sticky-table-lock\s+th\s*\{[\s\S]{0,120}?position:\s*sticky;[\s\S]{0,60}?top:\s*0/.test(cssSrc));
ok(".sticky-table-lock th 含不透明背景（防行内容透出）",
  /\.sticky-table-lock\s+th\s*\{[\s\S]{0,200}?background-color:\s*#f8fafc/.test(cssSrc));
ok("CSS 注释说明 clip 不建滚动容器（吸顶根因）", /clip[\s\S]{0,120}?滚动容器|滚动容器[\s\S]{0,120}?clip/.test(cssSrc));

console.log("\n== ⑦ 门禁接入 ==");
ok("package.json 含 test:stickyheader 脚本",
  (pkg.scripts["test:stickyheader"] || "").includes("check-sticky-header.mjs"));
ok("test:gates 已接入 test:stickyheader", (pkg.scripts["test:gates"] || "").includes("test:stickyheader"));

console.log("\n== ⑧ 负向自检（进程级注入 1 类回归 → 重跑本门禁应 exit 1） ==");
if (!IS_CHILD) {
  const cases = [
    {
      name: "注入 CSS position:sticky→static 回归（表头不吸顶）",
      rel: "src/index.css",
      inject: (s) => s.replace("position: sticky;\n  top: 0;", "position: static;\n  top: 0;"),
    },
  ];
  for (const c of cases) {
    const file = path.join(ROOT, c.rel);
    const orig = fs.readFileSync(file);
    const mutated = c.inject(orig.toString("utf8"));
    if (mutated === orig.toString("utf8")) {
      fail++;
      console.log(`  FAIL  负向自检锚点失效（${c.name}，请更新门禁）`);
      continue;
    }
    fs.writeFileSync(file, Buffer.from(mutated, "utf8"));
    let childFailed = false;
    try {
      execFileSync(process.execPath, [fileURLToPath(import.meta.url)], {
        stdio: "pipe",
        env: { ...process.env, STICKY_HEADER_GATE_NEGATIVE_CHILD: "1" },
      });
    } catch (e) {
      childFailed = e.status === 1;
    } finally {
      fs.writeFileSync(file, orig);
    }
    ok(`${c.name}被检出（子进程 exit 1）`, childFailed);
    ok(`${c.name}还原字节级一致`, fs.readFileSync(file).equals(orig));
  }
}

console.log(`\n结果: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
