/**
 * 自定义图标库目录门禁（v1.50.32）。
 *
 * 用**真实临时目录** + esbuild 编译后的真实模块，断言：
 *   ① 格式优先级 png > jpg/jpeg > ico > 其他（同名多格式只保留最优）；
 *   ② 目录校验：相对路径 / .. / 不存在 / 非目录 一律拒绝，留空 = 未绑定；
 *   ③ 文件枚举：只认普通文件 + 白名单扩展 + 10MB 以内，子目录与非图标文件排除；
 *   ④ 取图防穿越：.. / 子目录 / 非法扩展 / 不存在 / 未绑定 一律拒绝；
 *   ⑤ 名称自动匹配：compose 默认命名派生服务名、大小写不敏感、手工图标不被覆盖；
 *   ⑥ 源码接线：服务端三路由、设置持久化、App 装配、设置卡片、图标输入自动匹配（IconAutoComplete）。
 *
 * 运行：node scripts/check-custom-icons.mjs （已接入 npm run test:gates）
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let pass = 0;
let fail = 0;
function check(name, actual, expected) {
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
  check(name, !!cond, true);
}

/** 编译真实 TS 模块（无临时产物，data URL 直接 import） */
async function loadModule(rel, platform) {
  const built = await esbuild.build({
    entryPoints: [path.join(ROOT, rel)],
    bundle: true,
    write: false,
    platform,
    format: "esm",
    target: "node20",
  });
  return import("data:text/javascript;base64," + Buffer.from(built.outputFiles[0].text).toString("base64"));
}

const server = await loadModule("server/custom-icons.ts", "node");
const client = await loadModule("src/custom-icons.ts", "neutral");
const {
  CUSTOM_ICON_MAX_BYTES,
  customIconExtRank,
  resolveCustomIconDir,
  listCustomIconEntries,
  buildCustomIconMap,
  resolveCustomIconFile,
  saveSvgIconCode,
} = server;
const { shouldAutoFillIcon, iconNameCandidates, pickCustomIcon } = client;

/* ---------- 真实临时图标目录 ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dmgr-custom-icons-"));
const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
for (const name of ["server.png", "server.jpg", "server.ico", "server.svg", "redis.webp", "notes.txt"]) {
  fs.writeFileSync(path.join(tmp, name), png);
}
fs.mkdirSync(path.join(tmp, "subdir"));
fs.writeFileSync(path.join(tmp, "subdir", "evil.png"), png);
fs.writeFileSync(path.join(tmp, "big.png"), Buffer.alloc(CUSTOM_ICON_MAX_BYTES + 1));

console.log("══ ① 格式优先级 png > jpg > ico > 其他 ══");
check("png 排名 0", customIconExtRank(".png"), 0);
check("jpg 排名 1", customIconExtRank(".jpg"), 1);
check("jpeg 排名 1", customIconExtRank(".jpeg"), 1);
check("ico 排名 2", customIconExtRank(".ico"), 2);
check("svg 排名 3（其他）", customIconExtRank(".svg"), 3);
check("webp 排名 3（其他）", customIconExtRank(".webp"), 3);
const entries = listCustomIconEntries(tmp);
const serverOrder = entries.filter((e) => e.stem === "server").map((e) => e.ext);
check("server.* 枚举顺序", serverOrder, [".png", ".jpg", ".ico", ".svg"]);
ok("非图标文件 notes.txt 被排除", !entries.some((e) => e.name === "notes.txt"));
ok("子目录 subdir/evil.png 被排除", !entries.some((e) => e.name === "evil.png"));
ok("超过 10MB 的 big.png 被排除", !entries.some((e) => e.name === "big.png"));
const map = buildCustomIconMap(entries);
check("同名映射选中 server.png", map.server, "/api/custom-icons/server.png");
check("单一格式 redis.webp 命中", map.redis, "/api/custom-icons/redis.webp");
check("映射键数量（server + redis）", Object.keys(map).length, 2);
ok("URL 均走同源 /api/custom-icons/", Object.values(map).every((u) => u.startsWith("/api/custom-icons/")));

console.log("══ ② 目录校验 ══");
check("留空 = 未绑定（合法）", resolveCustomIconDir(""), { dir: "", error: "" });
ok("相对路径被拒", resolveCustomIconDir("relative/icons").error.includes("绝对路径"));
// 字符串拼接保留字面 ".."（path.join 会把它规范化掉，测不到校验分支）
ok("含 .. 的路径被拒", resolveCustomIconDir(tmp + path.sep + ".." + path.sep + "etc").error.includes(".."));
ok("不存在的目录被拒", resolveCustomIconDir(path.join(tmp, "no-such-dir")).error.includes("目录不可读"));
ok("文件（非目录）被拒", resolveCustomIconDir(path.join(tmp, "server.png")).error.includes("不是目录"));
const resolved = resolveCustomIconDir(tmp);
check("真实目录解析无错误", resolved.error, "");
check("返回 realpath 绝对路径", path.isAbsolute(resolved.dir) && fs.realpathSync(resolved.dir).toLowerCase() === fs.realpathSync(tmp).toLowerCase(), true);

console.log("══ ③ 取图防穿越 ══");
const okFile = resolveCustomIconFile(resolved.dir, "server.png");
ok("正常文件可读取", !!okFile.file && fs.existsSync(okFile.file));
ok(".. 路径被拒", !!resolveCustomIconFile(resolved.dir, "../secret.png").error);
ok("子目录路径被拒", !!resolveCustomIconFile(resolved.dir, "subdir/evil.png").error);
ok("非白名单扩展被拒", !!resolveCustomIconFile(resolved.dir, "notes.txt").error);
ok("不存在的文件被拒", !!resolveCustomIconFile(resolved.dir, "nope.png").error);
ok("超大文件被拒", !!resolveCustomIconFile(resolved.dir, "big.png").error);
ok("未绑定目录时拒绝", resolveCustomIconFile("", "server.png").error.includes("未绑定"));
// 符号链接越界（Windows 无权限创建时跳过，不判失败）
try {
  const outside = path.join(os.tmpdir(), "dmgr-outside-icon.png");
  fs.writeFileSync(outside, png);
  fs.symlinkSync(outside, path.join(tmp, "link.png"));
  ok("符号链接指向目录外被拒", !!resolveCustomIconFile(resolved.dir, "link.png").error);
  fs.unlinkSync(outside);
} catch {
  console.log("  SKIP  符号链接越界（当前系统无创建权限）");
}

console.log("══ ④ 名称自动匹配与覆盖规则 ══");
check("空图标可自动填充", shouldAutoFillIcon(""), true);
check("icon.* 原图库自动回退可被自定义覆盖", shouldAutoFillIcon("/api/stack-icons/mystack"), true);
check("手工图库选择保留", shouldAutoFillIcon("/api/stack-icons/mystack/a.png"), false);
check("外链图标保留", shouldAutoFillIcon("https://example.com/a.png"), false);
check("内嵌 SVG 图标保留", shouldAutoFillIcon("data:image/svg+xml;base64,PHN2Zz4="), false);
check("自定义目录图标保留", shouldAutoFillIcon("/api/custom-icons/server.png"), false);
ok("compose 默认命名派生服务名 server", iconNameCandidates("mystack-server-1", "mystack").includes("server"));
ok("compose v1 下划线命名派生 server", iconNameCandidates("mystack_server_1").includes("server"));
ok("container_name=server 直接命中", iconNameCandidates("server").includes("server"));
ok("大小写归一化", iconNameCandidates("Server").includes("server"));
check("候选按优先级查表", pickCustomIcon({ server: "/api/custom-icons/server.png" }, iconNameCandidates("mystack-server-1", "mystack")), "/api/custom-icons/server.png");
check("大小写不敏感查表", pickCustomIcon({ server: "u" }, ["SERVER"]), "u");
check("空映射返回空串（回落原方案）", pickCustomIcon({}, iconNameCandidates("server")), "");
check("未定义映射返回空串", pickCustomIcon(undefined, ["server"]), "");

console.log("══ ⑤ 源码接线 ══");
const indexSrc = read("server/index.ts");
ok("服务端 GET /api/custom-icons 已注册", indexSrc.includes('app.get("/api/custom-icons"'));
ok("服务端 POST /api/custom-icons/check 已注册", indexSrc.includes('app.post("/api/custom-icons/check"'));
ok("服务端 GET /api/custom-icons/:file 已注册", indexSrc.includes('app.get("/api/custom-icons/:file"'));
ok("取图路由调用真实路径校验", indexSrc.includes("resolveCustomIconFile(dir, req.params.file)"));
ok("materializeLocalIcon 白名单含自定义图标引用", indexSrc.includes('url.startsWith("/api/custom-icons/")'));
ok("服务端默认 iconDir 为空", read("server/settings.ts").includes('iconDir: ""'));
ok("前端类型声明 iconDir", read("src/types.ts").includes("iconDir?: string"));
const apiSrc = read("src/api.ts");
ok("api.ts 暴露 listCustomIconsApi", apiSrc.includes("export function listCustomIconsApi"));
const appSrc = read("src/App.tsx");
ok("App 装配层拉取图标映射", appSrc.includes("listCustomIconsApi().catch(() => EMPTY_CUSTOM_ICONS)"));
ok("App 装配层调用 shouldAutoFillIcon", appSrc.includes("shouldAutoFillIcon(st.icon)"));
ok("App 装配层调用 iconNameCandidates", appSrc.includes("iconNameCandidates(c.name"));
ok("App 装配层调用 pickCustomIcon", appSrc.includes("pickCustomIcon(customIconMap, candidates)"));
ok("v1.53.1 保存设置不再触发数据重拉（图标库目录已固定）", !appSrc.includes("图标库目录保存后立即重拉数据"));
const settingsSrc = read("src/pages/Settings.tsx");
// v1.53.18：图标库目录恢复可绑定（设置中心 → 图像管理；modal.iconDir 非空生效，空回落 <data>/图标）
ok("v1.53.18 设置页图像管理含图标目录绑定（update modal.iconDir）", settingsSrc.includes('update("modal", "iconDir"'));
ok("v1.53.18 图标目录绑定为保存按钮显式保存（不沿用旧检测链路）", !settingsSrc.includes("checkCustomIconDirApi("));
const stacksSrc = read("src/pages/Stacks.tsx");
ok("新增图标输入自动匹配组件", fs.existsSync("src/components/IconAutoComplete.tsx"));
const iconAutoSrc = read("src/components/IconAutoComplete.tsx");
ok("自动匹配组件拉取自定义目录与堆栈图库", iconAutoSrc.includes("listCustomIconsApi") && iconAutoSrc.includes("listStackIconsApi"));
ok("自动匹配组件按名称过滤", iconAutoSrc.includes("e.stem.includes(q)"));
ok("编辑堆栈图标输入接入 IconAutoComplete", stacksSrc.includes("<IconAutoComplete"));
ok("设置卡片移除冗长描述段落", !settingsSrc.includes("绑定后自动识别：堆栈"));
const ciSrc = read("server/custom-icons.ts");
// v1.52.18：图标库目录可写性探测（只读挂载 EROFS / 权限不足 EACCES 提前暴露）
ok("v1.52.18 导出 probeIconDirWritable 可写性探测", ciSrc.includes("export function probeIconDirWritable"));
ok("v1.52.18 探测覆盖 EROFS 只读挂载", ciSrc.includes('code === "EROFS"'));
ok("v1.52.18 下载前 fail-fast 探测可写", ciSrc.includes("const w = probeIconDirWritable(dir);") &&
  ciSrc.includes("if (!w.writable) {"));
ok("v1.52.18 写入失败人话错误（EROFS/EACCES）",
  ciSrc.includes("写入失败：目录是只读挂载") && ciSrc.includes("写入失败：服务运行账号对该目录没有写权限"));
ok("v1.52.18 检测接口回报 writable/warn", indexSrc.includes("probeIconDirWritable(dir);") &&
  indexSrc.includes("writable: w.writable") && indexSrc.includes("warn: w.writable"));
ok("v1.53.1 前端检测警告 UI 零残留（卡片已删）", !settingsSrc.includes("目录可读但不可写"));
// v1.53.0：EROFS 提示附 systemd 沙箱修复指引（ProtectSystem=strict + ReadWritePaths drop-in）
ok("v1.53.0 EROFS 指引常量与两处文案接线和引导", ciSrc.includes("const EROFS_HINT") &&
  ciSrc.includes("systemctl edit dockermanagementyanzi") &&
  ciSrc.includes("ReadWritePaths=-") &&
  ciSrc.includes("${EROFS_HINT}"));
// v1.53.18：图标库目录恢复可绑定（绑定优先、空回落 <data>/图标 默认——EROFS 默认安全不变）
const pathsSrc = read("server/paths.ts");
ok("v1.53.1 paths.ts 导出 ICON_LIB_DIR = <data>/图标 并启动即建",
  pathsSrc.includes('export const ICON_LIB_DIR = path.join(DATA_DIR, "图标")') &&
  pathsSrc.includes("COMPOSE_DIR, ICON_LIB_DIR"));
ok("v1.53.18 服务端 boundCustomIconDir：iconDir 绑定优先、空回落 ICON_LIB_DIR",
  indexSrc.includes("if (raw) return resolveCustomIconDir(raw);") &&
  indexSrc.includes("return resolveCustomIconDir(ICON_LIB_DIR);"));
ok("v1.53.1 下载弹窗不再有「前往设置」跳转（onGoToSettings 零残留）",
  !read("src/components/NavIconDownloadModal.tsx").includes("onGoToSettings") &&
  !appSrc.includes("goToIconDirSettings") &&
  !read("src/pages/NavPage.tsx").includes("onGoToSettings") &&
  !stacksSrc.includes("onGoToSettings") &&
  !appSrc.includes("onGoToSettings"));
// v1.52.23：编辑项目「上传本地图片」与「从链接下载」并列（服务端 upload 路由 + 前端按钮）
ok("v1.52.23 导出 uploadCustomIcon（探测可写 → CT 映射扩展名 → 落盘）",
  ciSrc.includes("export function uploadCustomIcon") &&
  ciSrc.includes("function writeIconFile") && ciSrc.includes("const w = probeIconDirWritable(dir);"));
ok("v1.52.23 服务端 /api/custom-icons/upload 路由（raw body + 10MB + X-Name/X-Filename）",
  indexSrc.includes('"/api/custom-icons/upload"') && indexSrc.includes("uploadCustomIcon(name, req.get(\"Content-Type\"), body, dir)") &&
  indexSrc.includes("图标过大，请上传 ≤10MB 的图片"));
ok("v1.52.23 编辑项目弹窗「上传」按钮在「从链接下载」左侧（共用 fuchsia 描边样式）",
  read("src/components/NavAppModal.tsx").includes("handleIconUpload") &&
  read("src/components/NavAppModal.tsx").includes('ref={iconUploadRef}') &&
  read("src/components/NavAppModal.tsx").indexOf("<Upload size={11} /> 上传") <
  read("src/components/NavAppModal.tsx").indexOf("从链接下载"));
// v1.53.3：权限可读性 —— 扫描跳过不可读文件 + 取图 EACCES 人话报错 + 映射表可刷新
ok("v1.53.3 扫描跳过无读取权限文件并导出 listUnreadableIconFiles",
  ciSrc.includes("fs.accessSync(path.join(dir, ent.name), fs.constants.R_OK)") &&
  ciSrc.includes("export function listUnreadableIconFiles"));
ok("v1.53.3 列表接口回报 warn（chmod 644 提示）",
  indexSrc.includes("listUnreadableIconFiles(dir)") &&
  indexSrc.includes("无读取权限已被跳过") && indexSrc.includes("chmod 644"));
ok("v1.53.3 取图接口 EACCES/EPERM 人话报错（403 + chmod 提示）",
  /catch \(e: any\) \{\s*\n\s*if \(e\?\.code === "EACCES" \|\| e\?\.code === "EPERM"\)/.test(indexSrc) &&
  indexSrc.includes("图标文件无读取权限：请在服务端执行 chmod 644"));
ok("v1.53.3 前端 payload 类型补 warn 字段", read("src/custom-icons.ts").includes("warn?: string"));
const navBoardSrc = read("src/components/NavBoard.tsx");
ok("v1.53.3 useNavIconMap 返回 [map, refresh]（防过期快照）",
  navBoardSrc.includes("useNavIconMap(): [Record<string, string>, () => void]") &&
  navBoardSrc.includes("return [map, refresh];"));
const navPageSrc = read("src/pages/NavPage.tsx");
ok("v1.53.3 弹窗打开即刷新图标映射", navPageSrc.includes("if (appModal.open) refreshNavIconMap()") &&
  navPageSrc.includes("onIconLibChanged={refreshNavIconMap}"));
const navAppModalSrc = read("src/components/NavAppModal.tsx");
ok("v1.53.3 上传/下载成功后回调刷新映射", navAppModalSrc.includes("onIconLibChanged?.(); // v1.53.3") &&
  navAppModalSrc.includes("onDownloaded={(u) => { setIcon(u); onIconLibChanged?.(); }}"));
const pkg = JSON.parse(read("package.json"));
// 语义比较「不低于引入版」：避免后续升版本时硬编码断言假红
const verCmp = (a, b) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};
ok(`版本号不低于 1.50.32（当前 ${pkg.version}）`, verCmp(pkg.version, "1.50.32") >= 0);
ok("门禁已接入 test:gates", (pkg.scripts["test:gates"] || "").includes("test:customicons"));

/* ---------- v1.53.6：粘贴 SVG 代码 → 真实落盘成 .svg 文件 ---------- */
const svgDir = fs.mkdtempSync(path.join(os.tmpdir(), "dmgr-svg-code-"));
const SVG_OK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="#f0f"/></svg>';
try {
  const r1 = saveSvgIconCode(SVG_OK, "myicon", svgDir);
  ok("v1.53.6 合法 SVG 代码保存为 .svg 且内容逐字节一致",
    r1.file === "myicon.svg" && r1.url === "/api/custom-icons/myicon.svg" &&
    fs.readFileSync(path.join(svgDir, r1.file), "utf8") === SVG_OK);
  const r2 = saveSvgIconCode(`<?xml version="1.0"?><!-- hi -->\n${SVG_OK}`, "myicon", svgDir);
  ok("v1.53.6 重名追加序号且 XML 声明 / 注释前缀可识别",
    r2.file === "myicon-2.svg" && fs.existsSync(path.join(svgDir, r2.file)));
  const r3 = saveSvgIconCode(SVG_OK, "../evil.png", svgDir);
  ok("v1.53.6 名称净化 + 强制 .svg 扩展名（防穿越）",
    r3.file.endsWith(".svg") && !r3.file.includes("..") && !r3.file.includes("/") &&
    fs.existsSync(path.join(svgDir, r3.file)));
  const rejects = [
    ["空内容", ""],
    ["普通文本", "hello"],
    ["缺闭合标签", '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/>'],
    ["内嵌 script", SVG_OK.replace("</svg>", "<script>alert(1)</script></svg>")],
    ["事件属性", SVG_OK.replace("<svg", '<svg onload="alert(1)"')],
    ["javascript: 链接", SVG_OK.replace("</svg>", '<a href="javascript:alert(1)">x</a></svg>')],
    ["外部实体 DOCTYPE", '<!DOCTYPE svg [<!ENTITY x "y">]>' + SVG_OK],
    ["超过 10MB", SVG_OK.replace("</svg>", `<desc>${"x".repeat(CUSTOM_ICON_MAX_BYTES)}</desc></svg>`)],
    ["未绑定目录", null],
  ];
  for (const [label, code] of rejects) {
    let threw = false;
    try {
      saveSvgIconCode(code === null ? SVG_OK : code, "bad", code === null ? "" : svgDir);
    } catch {
      threw = true;
    }
    ok(`v1.53.6 拒绝非法 / 不安全 SVG（${label}）`, threw);
  }
  ok("v1.53.6 拒绝操作未落盘任何文件", !fs.existsSync(path.join(svgDir, "bad.svg")));
} finally {
  await fs.promises.rm(svgDir, { recursive: true, force: true });
}

const dlModalSrc = read("src/components/NavIconDownloadModal.tsx");
ok("v1.53.6 服务端导出 saveSvgIconCode 且含 SVG 安全过滤常量",
  ciSrc.includes("export function saveSvgIconCode") && ciSrc.includes("const SVG_CODE_UNSAFE_RE") &&
  ciSrc.includes('return writeIconFile(dir, file, Buffer.from(code, "utf8"));'));
ok("v1.53.6 /api/custom-icons/svg 路由 + 10mb JSON 解析 + 413 JSON 兜底",
  indexSrc.includes('app.post("/api/custom-icons/svg"') &&
  indexSrc.includes('app.use("/api/custom-icons/svg", express.json({ limit: "10mb" }))') &&
  indexSrc.includes("saveSvgIconCode(code, name, dir)") &&
  indexSrc.includes("SVG 代码超过 10MB，请精简后重试"));
ok("v1.53.6 前端 saveSvgIconApi + 双 tab + textarea + 粘贴自动识别",
  read("src/api.ts").includes('request("/custom-icons/svg"') &&
  dlModalSrc.includes("saveSvgIconApi") && dlModalSrc.includes("SVG 代码") &&
  dlModalSrc.includes("<textarea") && dlModalSrc.includes("onUrlChange") &&
  dlModalSrc.includes("onSubmit"));

/* ---------- v1.53.6 负向自检：注入回归 → 子进程 exit 1 → 还原 → 全绿 ---------- */
if (!process.env.CUSTOM_ICONS_GATE_NEGATIVE_CHILD) {
  const { execFileSync } = await import("node:child_process");
  const cases = [
    {
      name: "注入 SVG 安全过滤被移除回归",
      rel: "server/custom-icons.ts",
      inject: (s) => s.replaceAll("if (SVG_CODE_UNSAFE_RE.test(code)) {", "if (false) {"),
    },
    {
      name: "注入前端 SVG 代码模式接线缺失回归",
      rel: "src/components/NavIconDownloadModal.tsx",
      inject: (s) => s.replaceAll("saveSvgIconApi", "undefinedApi"),
    },
  ];
  for (const c of cases) {
    const orig = read(c.rel);
    const mutated = c.inject(orig);
    if (mutated === orig) {
      fail++;
      console.log(`  FAIL  负向自检锚点失效（${c.name}，请更新门禁）`);
      continue;
    }
    fs.writeFileSync(path.join(ROOT, c.rel), mutated, "utf8");
    let childFailed = false;
    try {
      execFileSync(process.execPath, [fileURLToPath(import.meta.url)], {
        stdio: "pipe",
        env: { ...process.env, CUSTOM_ICONS_GATE_NEGATIVE_CHILD: "1" },
      });
    } catch (e) {
      childFailed = e.status === 1;
    } finally {
      fs.writeFileSync(path.join(ROOT, c.rel), orig, "utf8");
    }
    ok(`${c.name}被检出（子进程 exit 1）`, childFailed);
    ok(`${c.name}还原字节级一致`, read(c.rel) === orig);
  }
}

await fs.promises.rm(tmp, { recursive: true, force: true });
console.log(`\n结果: PASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
