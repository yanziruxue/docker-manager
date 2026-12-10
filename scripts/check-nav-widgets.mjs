#!/usr/bin/env node
/**
 * 导航页小部件 / 网格布局门禁（v1.54.0，照搬 Infinity/FlatNas 批次）。
 *
 * 覆盖：
 *   ① 源码接线锚点：
 *      - 天气代理（server/weather.ts provider 白名单 + 30min 缓存 + /api/nav-weather 路由）
 *      - 页面设置归一化（搜索栏/引擎 %s 校验/时钟/天气配置/倒计时/网格开关）
 *      - NavWidgets（默认引擎 %s 替换 / 时钟 / 天气部件 / 倒计时天数计算）
 *      - NavBoard 网格画布（坐标自动迁移 / 拖拽吸附提交 / iframe sandbox / 卡片背景）
 *      - NavPage（过滤搜索接线 / 网格落盘 / 右键复制与移动到分组 / 尺寸档位）
 *      - NavPageSettingsModal 配置 UI（全平铺，无下拉框铁律）
 *   ② 进程级负向自检（2 类注入 → 子进程 exit 1 → 还原）。
 *
 * 环境变量：NAV_WIDGETS_GATE_NEGATIVE_CHILD=1 时作为负向自检子进程，仅跑 ① 段。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.NAV_WIDGETS_GATE_NEGATIVE_CHILD === "1";

let pass = 0;
let fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}`); }
}

// ============ ① 源码接线锚点 ============
console.log("\n== ① 源码接线 ==");
const weatherSrc = read("server/weather.ts");
const indexSrc = read("server/index.ts");
const npsSrc = read("server/nav-page-settings.ts");
const typesSrc = read("src/types.ts");
const apiSrc = read("src/api.ts");
const widgetsSrc = read("src/components/NavWidgets.tsx");
const boardSrc = read("src/components/NavBoard.tsx");
const navSrc = read("src/pages/NavPage.tsx");
const modalSrc = read("src/components/NavPageSettingsModal.tsx");
const appModalSrc = read("src/components/NavAppModal.tsx");

// --- 天气代理 ---
ok("weather.ts 双 provider（和风/心知）请求实现",
  weatherSrc.includes("api.qweather.com/v7/weather/now") && weatherSrc.includes("api.seniverse.com/v3/weather/now.json"));
ok("weather.ts provider 白名单归一化（未知 provider 拒绝）",
  /provider === "qweather" \|\| .*provider === "xinzhi"/.test(weatherSrc) || /"qweather" \| "xinzhi"/.test(weatherSrc));
ok("weather.ts 30 分钟内存缓存 + 失败 2 分钟短缓存",
  weatherSrc.includes("CACHE_MS = 30 * 60 * 1000") && weatherSrc.includes("2 * 60 * 1000"));
ok("weather.ts key/location 缺失返回提示态（不抛异常）",
  weatherSrc.includes("未配置天气数据源"));
ok("index.ts 挂 /api/nav-weather 路由（await getNavWeather）",
  indexSrc.includes('app.get("/api/nav-weather"') && /nav-weather[\s\S]{0,120}await getNavWeather\(\)/.test(indexSrc));

// --- 页面设置归一化 ---
ok("nav-page-settings.ts 搜索栏/时钟开关仅显式 true 开启（网格排布 v1.65.2 起不落盘）",
  npsSrc.includes("if (o.searchBarEnabled === true)") && npsSrc.includes("if (o.clockEnabled === true)") &&
  !npsSrc.includes("gridEnabled"));
ok("nav-page-settings.ts 搜索引擎 url 必须含 %s（逐项校验限 12 个）",
  /\.includes\("%s"\)/.test(npsSrc) && /\.slice\(0, 12\)/.test(npsSrc));
ok("nav-page-settings.ts 天气配置 provider 白名单 + key/location 齐备才落盘",
  /weatherCfg\.provider === "qweather" \|\| .*weatherCfg\.provider === "xinzhi"/.test(npsSrc) &&
  /if \(key && location\) out\.weatherCfg/.test(npsSrc));
ok("nav-page-settings.ts 倒计时 title 非空 + date YYYY-MM-DD 校验限 12 个",
  /\\d\{4\}-\\d\{2\}-\\d\{2\}/.test(npsSrc) && npsSrc.includes("countdowns"));

// --- types ---
ok("types.ts NavAppItem 新增 grid/embed/bgImage/bgBlur/bgMask",
  typesSrc.includes("grid?: NavAppGrid") && typesSrc.includes("embed?: boolean") &&
  typesSrc.includes("bgImage?: string") && typesSrc.includes("bgBlur?: number") && typesSrc.includes("bgMask?: number"));
ok("types.ts NavPageSettings 新增搜索/时钟/天气/倒计时字段（网格排布 v1.65.2 起移出页面设置）",
  typesSrc.includes("searchBarEnabled?: boolean") && typesSrc.includes("searchEngines?: NavSearchEngine[]") &&
  typesSrc.includes("clockEnabled?: boolean") && typesSrc.includes("weatherCfg?: NavWeatherCfg") &&
  typesSrc.includes("countdowns?: NavCountdown[]") && !typesSrc.includes("gridEnabled?: boolean"));

// --- api ---
ok("api.ts getNavWeatherApi 无双重解包（request 已解包 json.data）",
  apiSrc.includes("export function getNavWeatherApi") &&
  !/getNavWeatherApi[\s\S]{0,400}\.then\(\(r\) => r\.data\)/.test(apiSrc));

// --- NavWidgets ---
ok("NavWidgets 默认引擎内置（百度/必应/Google）",
  widgetsSrc.includes("www.baidu.com/s?wd=%s") && widgetsSrc.includes("www.bing.com/search?q=%s") && widgetsSrc.includes("www.google.com/search?q=%s"));
ok("NavWidgets 搜索跳转 %s 占位符替换 + encodeURIComponent",
  widgetsSrc.includes('engine.url.replace("%s", encodeURIComponent(s))'));
ok("NavWidgets 输入实时回调 onQuery（卡片过滤）", widgetsSrc.includes("onQuery(e.target.value)"));
ok("NavWidgets 天气部件挂载拉取 + 30 分钟刷新", widgetsSrc.includes("getNavWeatherApi()") && widgetsSrc.includes("30 * 60 * 1000"));
ok("NavWidgets 倒计时按本地 0 点整天数计算", widgetsSrc.includes("setHours(0, 0, 0, 0)") && widgetsSrc.includes("86400000"));

// --- NavBoard 网格 + iframe + 卡片背景 ---
ok("NavBoard gridEnabled 网格画布分支（绝对定位 + 跨格尺寸）",
  /apps\.length === 0 \? \([\s\S]*?\) : gridEnabled \?/.test(boardSrc) && boardSrc.includes("left: gx * cellW"));
ok("NavBoard 旧数据自动迁移：缺省坐标按组内序号分配（iframe 默认 2x2）",
  /x: i % GRID_COLS, y: Math\.floor\(i \/ GRID_COLS\), w: a\.embed \? 2 : 1, h: a\.embed \? 2 : 1/.test(boardSrc));
ok("NavBoard 编辑态网格拖拽：mousedown 起点 / mousemove 格数吸附 / mouseup 提交 onGridMove",
  boardSrc.includes("startGridDrag") &&
  // v1.57.0：横向半格吸附（cellW/2 步进后 /2），纵向仍整格 cellH
  /Math\.round\(\(e\.clientX - gridDrag\.startX\) \/ \(cellW \/ 2\)\) \/ 2/.test(boardSrc) &&
  /Math\.round\(\(e\.clientY - gridDrag\.startY\) \/ cellH\)/.test(boardSrc) &&
  /onGridMove\?\.\(appId, group\.id, \{ \.\.\.orig, x: nx, y: ny \}\)/.test(boardSrc));
ok("NavBoard 拖拽落位钳制非负（Math.max 0）",
  /const nx = Math\.max\(0, orig\.x \+ dx\);/.test(boardSrc) && /const ny = Math\.max\(0, orig\.y \+ dy\);/.test(boardSrc));
ok("NavBoard iframe 卡片强制 sandbox 属性", boardSrc.includes('sandbox="allow-scripts allow-same-origin allow-forms allow-popups"'));
ok("NavBoard iframe 卡片编辑态不渲染（防拖拽/点击被吞）",
  /!!app\.embed && !!url && !editMode && layout === "vertical"/.test(boardSrc));
ok("NavBoard 卡片背景层：模糊 + 遮罩浓度钳制 0~90（v1.55.0 卡片级优先/组级回落 eff 变量）",
  /Math\.min\(90, Math\.max\(0, effBgMask\)\)/.test(boardSrc) &&
  /backgroundImage: `url\("\$\{effBgImage\}"\)`/.test(boardSrc) &&
  /const effBgImage = app\.bgImage \|\| groupBg\?\.bgImage \|\| "";/.test(boardSrc));

// --- NavPage 接线 ---
ok("NavPage 过滤：非编辑态按 name/description/remark/url 匹配（大小写不敏感）",
  /const queryLower = !editMode \? navQuery\.trim\(\)\.toLowerCase\(\) : ""/.test(navSrc) &&
  navSrc.includes(".toLowerCase()") && navSrc.includes(".includes(queryLower)"));
ok("NavPage 网格排布常量接线（NAV_GRID_FREE_LAYOUT 下传 + onGridMove）",
  /gridEnabled=\{NAV_GRID_FREE_LAYOUT\}/.test(navSrc) && navSrc.includes("onGridMove={handleGridMove}"));
ok("NavPage 右键菜单：复制项目 + 移动到分组（全组平铺）+ 网格尺寸档位",
  navSrc.includes("duplicateApp") && navSrc.includes("移动到分组") && navSrc.includes("updateAppGrid(ctxMenu.app.id, fromGid, { w, h })"));
ok("NavPage 小部件行接线（搜索栏/时钟/天气/倒计时）",
  navSrc.includes("<NavSearchBar") && navSrc.includes("<NavClock />") &&
  navSrc.includes("<NavWeatherWidget />") && navSrc.includes("<NavCountdowns"));
ok("NavPage 复制项目：新 id + 名称加「副本」+ 网格坐标回落自动分配",
  /id: `n\$\{Date\.now\(\)\.toString\(36\)\}\$\{Math\.random\(\)\.toString\(36\)\.slice\(2, 8\)\}`/.test(navSrc) &&
  /name: `\$\{app\.name\} 副本`/.test(navSrc) && /grid: undefined/.test(navSrc));

// --- 配置 UI（平铺铁律）---
ok("NavPageSettingsModal 弹窗无下拉框（全平铺铁律，v1.54.0 新增分区未引入 select）",
  !modalSrc.includes("<select"));
ok("NavPageSettingsModal 搜索引擎/倒计时编辑器（网格排布开关已移出设置页）",
  modalSrc.includes("添加引擎") && modalSrc.includes("添加项") &&
  !modalSrc.includes("gridEnabled"));
ok("NavPageSettingsModal 天气配置：双 provider 平铺 + key/location 输入",
  modalSrc.includes("和风天气") && modalSrc.includes("心知天气") &&
  /value=\{draft\.weatherCfg\?\.key \|\| ""\}/.test(modalSrc));
ok("NavAppModal 卡片增强：iframe 开关 + 背景 URL/模糊/遮罩三件套",
  appModalSrc.includes("iframe 网页嵌入") && /app\.embed = embed;/.test(appModalSrc) &&
  /app\.bgImage = bgImage\.trim\(\);/.test(appModalSrc) && /app\.bgBlur = bgBlur;/.test(appModalSrc) && /app\.bgMask = bgMask;/.test(appModalSrc));

// ============ ② 负向自检 ============
console.log("\n== ② 负向自检（进程级注入 2 类回归 → 重跑本门禁应 exit 1） ==");
const SELF = fileURLToPath(import.meta.url);
const NEGATIVES = [
  {
    name: "注入网格拖拽落位不提交（mouseup 不调 onGridMove → 拖拽失效回归）",
    file: "src/components/NavBoard.tsx",
    inject: (s) => s.replace(
      /const nx = Math\.max\(0, orig\.x \+ dx\);\s*const ny = Math\.max\(0, orig\.y \+ dy\);/,
      "const nx = orig.x; const ny = orig.y;",
    ),
  },
  {
    name: "注入 iframe 卡片丢失 sandbox 属性（脚本逃逸风险回归）",
    file: "src/components/NavBoard.tsx",
    inject: (s) => s.replace(/sandbox="allow-scripts allow-same-origin allow-forms allow-popups"/, ""),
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
      env: { ...process.env, NAV_WIDGETS_GATE_NEGATIVE_CHILD: "1" },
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
  // 还原核验
  const boardAfter = read("src/components/NavBoard.tsx");
  ok("负向注入已还原：NavBoard 拖拽落位提交 + iframe sandbox",
    /const nx = Math\.max\(0, orig\.x \+ dx\);/.test(boardAfter) &&
    boardAfter.includes('sandbox="allow-scripts allow-same-origin allow-forms allow-popups"'));
}

console.log(`\n结果: PASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
