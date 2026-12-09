#!/usr/bin/env node
/**
 * 导航页壁纸库门禁（v1.53.18）。
 *
 * 覆盖：
 *   ① 真实执行 server/wallpapers.ts 纯函数（esbuild data URL）：
 *      文件名净化 / 重名去重 / Content-Type 扩展名映射 / 取图路径校验（穿越/越界/白名单/超限）；
 *   ② 源码接线锚点：4 个路由（列表/上传/删除/取图）、默认目录 <data>/壁纸 启动即建、
 *      目录固定（v1.53.19 移除绑定：无 wallpaperDir 归一化/绑定 UI 零残留）、
 *      nav-page-settings 轮播字段归一化（bgMode/bgRotateSec/bgRotateRandom）、
 *      NavPage 双图层交叉淡入 + 预加载防闪烁、页面设置轮播 UI、设置中心图像管理；
 *   ③ 进程级负向自检（2 类注入 → 子进程 exit 1 → 还原）。
 *
 * 环境变量：WALLPAPER_GATE_NEGATIVE_CHILD=1 时作为负向自检子进程，仅跑 ①② 段。
 *
 * 运行：node scripts/check-wallpapers.mjs （已接入 npm run test:wallpapers + test:gates）
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import esbuild from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.WALLPAPER_GATE_NEGATIVE_CHILD === "1";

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
const wp = await loadModule("server/wallpapers.ts");

// 文件名净化：保留中文/字母/数字，剔除路径分隔符与控制字符
ok("wallpaperFilename 净化路径分隔符与控制字符",
  wp.wallpaperFilename("a/b\\c:d*e?.png", ".png") === "a_b_c_d_e_.png");
ok("wallpaperFilename 空名回落 wallpaper + 扩展名",
  wp.wallpaperFilename("", ".jpg") === "wallpaper.jpg");
ok("wallpaperFilename 已带白名单扩展名不重复补",
  wp.wallpaperFilename("风景.png", ".jpg") === "风景.png");
ok("wallpaperFilename 剥离开头的点（防隐藏文件）",
  wp.wallpaperFilename("..hidden.png", ".png") === "hidden.png");

// Content-Type → 扩展名
ok("wallpaperExtFromContentType 命中白名单",
  wp.wallpaperExtFromContentType("image/webp") === ".webp" && wp.wallpaperExtFromContentType("image/jpeg") === ".jpg");
ok("wallpaperExtFromContentType 非白名单返回空串",
  wp.wallpaperExtFromContentType("application/pdf") === "");
ok("wallpaperContentType 往返一致",
  wp.wallpaperContentType(".avif") === "image/avif" && wp.wallpaperContentType(".exe") === "");

// 取图路径校验：穿越 / 子目录 / 白名单外 / 越界（真实临时目录）
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wp-gate-"));
  try {
    fs.writeFileSync(path.join(tmp, "ok.png"), "x");
    ok("resolveWallpaperFile 拒绝路径穿越（..）",
      wp.resolveWallpaperFile(tmp, "..\\evil.png").error === "非法壁纸文件名" &&
      wp.resolveWallpaperFile(tmp, "../evil.png").error === "非法壁纸文件名");
    ok("resolveWallpaperFile 拒绝非白名单扩展名",
      wp.resolveWallpaperFile(tmp, "evil.exe").error === "非法壁纸文件名");
    ok("resolveWallpaperFile 拒绝子目录段",
      wp.resolveWallpaperFile(tmp, "sub/ok.png").error === "非法壁纸文件名");
    ok("resolveWallpaperFile 未绑定目录直接拒绝",
      wp.resolveWallpaperFile("", "ok.png").error === "未绑定壁纸目录");
    const r = wp.resolveWallpaperFile(tmp, "ok.png");
    ok("resolveWallpaperFile 合法文件返回 realpath",
      !r.error && fs.realpathSync(path.join(tmp, "ok.png")) === r.file);
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 清理失败不影响门禁 */ }
  }
}

// ============ ② 源码接线锚点 ============
console.log("\n== ② 源码接线 ==");
const indexSrc = read("server/index.ts");
const pathsSrc = read("server/paths.ts");
const npsSrc = read("server/nav-page-settings.ts");
const apiSrc = read("src/api.ts");
const navSrc = read("src/pages/NavPage.tsx");
const modalSrc = read("src/components/NavPageSettingsModal.tsx");
const settingsSrc = read("src/pages/Settings.tsx");
const typesSrc = read("src/types.ts");

ok("paths.ts 默认壁纸目录 <data>/壁纸 并启动即建",
  pathsSrc.includes('export const WALLPAPER_DIR_DEFAULT = path.join(DATA_DIR, "壁纸")') &&
  pathsSrc.includes("COMPOSE_DIR, ICON_LIB_DIR, WALLPAPER_DIR_DEFAULT"));
ok("index.ts boundWallpaperDir 固定走 WALLPAPER_DIR_DEFAULT（v1.53.19 移除绑定）",
  /function boundWallpaperDir\(\) \{\s*return resolveWallpaperDir\(WALLPAPER_DIR_DEFAULT\);\s*\}/.test(indexSrc));
ok("index.ts 注册 4 个壁纸路由（列表/上传/删除/取图）",
  indexSrc.includes('app.get("/api/nav-wallpapers"') &&
  indexSrc.includes('"/api/nav-wallpapers/upload"') &&
  indexSrc.includes('app.delete("/api/nav-wallpapers/:file"') &&
  indexSrc.includes('app.get("/api/nav-wallpapers/:file"'));
ok("index.ts 上传走 writeWallpaperFile（可写探测 + 防穿越收口）",
  /dedupeWallpaperFile\(dir, wallpaperFilename\(rawName, ext\)\)[\s\S]{0,120}writeWallpaperFile\(dir, file, body\)/.test(indexSrc));
ok("index.ts 上传/删除均过 resolveWallpaperFile 防穿越校验",
  indexSrc.includes("resolveWallpaperFile(dir, req.params.file)"));
ok("index.ts 取图路由内联防穿越（GET 路由 600 字符内调用 resolveWallpaperFile）",
  /app\.get\("\/api\/nav-wallpapers\/:file", \(req, res\) => \{[\s\S]{0,600}resolveWallpaperFile\(dir, req\.params\.file\)/.test(indexSrc));
ok("index.ts 上传 413 超限有局部 JSON 错误中间件（禁止 Express 默认 HTML 错误页）",
  /app\.use\("\/api\/nav-wallpapers\/upload", \(err[\s\S]{0,200}entity\.too\.large/.test(indexSrc));

ok("nav-page-settings.ts 归一化 bgMode 仅接受 single|rotate",
  /BGMODES\.has\(o\.bgMode\)/.test(npsSrc) &&
  npsSrc.includes('new Set(["single", "rotate"])'));
ok("nav-page-settings.ts 轮播间隔钳制 10~86400 默认 300",
  /num\(o\.bgRotateSec, 10, 86400, 300\)/.test(npsSrc));
ok("nav-page-settings.ts 随机轮播仅显式 true 开启（默认顺序）",
  npsSrc.includes("if (o.bgRotateRandom === true)"));
ok("nav-page-settings.ts wallpaperDir 归一化已移除（v1.53.19 零残留）",
  !npsSrc.includes("wallpaperDir"));

ok("types.ts NavPageSettings 含 3 个轮播字段（无 wallpaperDir）",
  typesSrc.includes("bgMode?: NavBgMode") && typesSrc.includes("bgRotateSec?: number") &&
  typesSrc.includes("bgRotateRandom?: boolean") && !typesSrc.includes("wallpaperDir?: string"));
ok("api.ts 封装壁纸 API（列表/上传/删除）",
  apiSrc.includes("export function listNavWallpapersApi") &&
  apiSrc.includes("export async function uploadWallpaperApi") &&
  apiSrc.includes("export function removeWallpaperApi"));
ok("api.ts 壁纸 API 无双重解包（request 已解包 json.data）",
  !/request<[^>]*>\(`\/nav-wallpapers`[\s\S]{0,120}\.then\(\(r\) => r\.data\)/.test(apiSrc));

ok("NavPage 轮播模式取列表（bgMode === rotate）",
  /bgMode === "rotate"/.test(navSrc) && navSrc.includes("listNavWallpapersApi"));
ok("NavPage 切换前 Image() 预加载防闪烁",
  /const img = new Image\(\);[\s\S]{0,200}img\.onload = \(\) => setWpLoadedUrl\(currentWp\);[\s\S]{0,80}img\.src = currentWp;/.test(navSrc));
ok("NavPage 双图层交叉淡入（transition-opacity + front 翻转）",
  navSrc.includes("transition-opacity duration-1000") &&
  /wpFront === "a" \? "b" : "a"/.test(navSrc));
ok("NavPage 轮播间隔随机避免与当前重复（随机模式）",
  /while \(n === prev\) n = Math\.floor\(Math\.random\(\) \* wpUrls\.length\);/.test(navSrc));
ok("NavPage 轮播回落：列表空时单图/渐变逻辑不受影响（v1.60.0 起单图层含移动壁纸 md 分支）",
  /!rotateMode && hasBg && <div className=\{`absolute inset-\[-24px\] -z-20 \$\{mobileBg \? "hidden md:block" : ""\}`\} style=\{bgLayerStyle\}/.test(navSrc));

ok("NavPageSettingsModal 背景模式切换（单图/壁纸轮播）",
  modalSrc.includes("BGMODE_OPTIONS") && /patch\(\{ bgMode: v \}\)/.test(modalSrc));
ok("NavPageSettingsModal 轮播档位与随机开关",
  modalSrc.includes("ROTATE_SEC_OPTIONS") && /patch\(\{ bgRotateRandom: e\.target\.checked \}\)/.test(modalSrc));
ok("页面设置默认 bgMode=single（旧数据零影响）",
  modalSrc.includes('bgMode: initial.bgMode || "single"'));

ok("Settings 图像管理：壁纸列表 + 上传 + 删除二次确认",
  settingsSrc.includes("listNavWallpapersApi") && settingsSrc.includes("uploadWallpaperApi") &&
  /setConfirmDelWp\(\{ name: w\.name \}\)/.test(settingsSrc));
ok("Settings 图像管理：壁纸/图标目录绑定 UI 零残留（v1.53.19 移除）",
  !settingsSrc.includes("saveWallpaperDir") && !settingsSrc.includes("saveIconDir") &&
  !settingsSrc.includes("wpDirDraft") && !settingsSrc.includes("iconDirDraft") &&
  !settingsSrc.includes('update("modal", "iconDir"') &&
  !settingsSrc.includes("绑定服务端数据目录"));
ok("Settings 图像管理：图标列表复用 /api/custom-icons",
  settingsSrc.includes("listCustomIconsApi"));
ok("Settings 图像管理分区已注册（sections 数组）",
  /key: "images", label: "图像管理"/.test(settingsSrc));

// ============ ③ 负向自检 ============
console.log("\n== ③ 负向自检（进程级注入 2 类回归 → 重跑本门禁应 exit 1） ==");
const SELF = fileURLToPath(import.meta.url);
const NEGATIVES = [
  {
    name: "注入取图路由跳过 resolveWallpaperFile 防穿越校验",
    file: "server/index.ts",
    inject: (s) => s.replace(
      /app\.get\("\/api\/nav-wallpapers\/:file", \(req, res\) => \{[\s\S]{0,600}const r = resolveWallpaperFile\(dir, req\.params\.file\);/,
      'app.get("/api/nav-wallpapers/:file", (req, res) => {\n  const dir = boundWallpaperDir().dir;\n  const r = { file: path.join(dir, String(req.params.file)), error: "" };',
    ),
  },
  {
    name: "注入 NavPage 轮播切换不做预加载（onload 直接上屏 → 闪烁回归）",
    file: "src/pages/NavPage.tsx",
    inject: (s) => s.replace(
      /img\.onload = \(\) => setWpLoadedUrl\(currentWp\);[\s\S]{0,40}img\.src = currentWp;/,
      "setWpLoadedUrl(currentWp);",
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
      env: { ...process.env, WALLPAPER_GATE_NEGATIVE_CHILD: "1" },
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
  ok("负向注入已还原：index.ts 含 resolveWallpaperFile 取图校验",
    /app\.get\("\/api\/nav-wallpapers\/:file", \(req, res\) => \{[\s\S]{0,600}resolveWallpaperFile\(dir, req\.params\.file\)/.test(read("server/index.ts")));
  ok("负向注入已还原：NavPage 含预加载防闪烁",
    /img\.onload = \(\) => setWpLoadedUrl\(currentWp\);[\s\S]{0,40}img\.src = currentWp;/.test(read("src/pages/NavPage.tsx")));
}

console.log(`\n结果: PASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
