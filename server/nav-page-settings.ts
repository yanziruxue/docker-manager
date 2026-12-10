import fs from "node:fs";
import { configPath } from "./paths.js";

/**
 * 导航页「页面设置」独立持久化（v1.51.8）。
 *
 * 设计原则（沿用 nav-groups 铁律）：导航页的配置与 main 主支的 `settings.json` / `SystemSettings`
 * 完全分离——nav 相关配置收口在 nav 自己的管理通道里，永不借道 `/api/settings`。
 * 本模块拥有**独立文件** + **独立路由** + **独立客户端 API**，schema 与 main 核心逻辑零耦合。
 *
 * 与本模块对应的是「分组卡片设置」（v1.51.7，存于 nav-groups.json）——
 * 二者职责分离：分组设置管「某分组的卡片布局/尺寸/间距/图标大小」；
 * 本模块管「整页背景/天气/内外网默认模式/白昼」，作用于整页而非单分组。
 */

const NAV_PAGE_SETTINGS_FILE = configPath("nav-page-settings.json");

const WEATHERS = new Set(["none", "rain", "snow", "sakura", "leaves"]);
const THEMES = new Set(["auto", "light", "dark"]);
const NETMODES = new Set(["auto", "lan", "wan"]);
/** 背景模式（v1.53.18）：single=单图（bgImage）；rotate=壁纸轮播（绑定目录即播放列表） */
const BGMODES = new Set(["single", "rotate"]);
/** v1.58.0 悬停效果 / 顶栏布局白名单（照搬 FlatNas） */
const HOVER_EFFECTS = new Set(["none", "scale", "lift", "glow"]);
const TOPBAR_LAYOUTS = new Set(["standard", "reversed"]);
/** 纯色背景色：仅接受 #RGB / #RRGGBB 十六进制 */
function hexColor(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  return /^#[0-9a-fA-F]{6}$/.test(s) || /^#[0-9a-fA-F]{3}$/.test(s) ? s : "";
}

/** 数值钳制：非有限数或越界回落默认 */
function num(x: unknown, min: number, max: number, dflt: number): number {
  const n = typeof x === "number" && isFinite(x) ? x : NaN;
  if (isNaN(n)) return dflt;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * 导航页面设置归一化：宽容解析用户 / 旧版数据——
 * 所有字段可选；字符串枚举非法值回落默认；bgBlur 钳制 0–40；缺字段回落 undefined。
 */
function normalizeNavPageSettings(v: any): Record<string, unknown> {
  const o = v && typeof v === "object" ? v : {};
  const out: Record<string, unknown> = {};
  const bg = typeof o.bgImage === "string" ? o.bgImage.trim().slice(0, 2000) : "";
  if (bg) out.bgImage = bg;
  const blur = num(o.bgBlur, 0, 40, 0);
  if (blur > 0) out.bgBlur = blur;
  if (WEATHERS.has(o.weather)) out.weather = o.weather;
  if (THEMES.has(o.theme)) out.theme = o.theme;
  if (NETMODES.has(o.navNetworkMode)) out.navNetworkMode = o.navNetworkMode;
  // ===== v1.53.18 壁纸轮播 =====
  // 背景模式：非法值不落键（前端回落 single），保证旧数据零影响
  if (BGMODES.has(o.bgMode)) out.bgMode = o.bgMode;
  // 轮播间隔秒：钳制 10~86400，默认 300
  const rotateSec = num(o.bgRotateSec, 10, 86400, 300);
  if (rotateSec !== 300) out.bgRotateSec = rotateSec;
  // 随机轮播：仅显式 true 开启（默认顺序）
  if (o.bgRotateRandom === true) out.bgRotateRandom = true;
  // v1.53.19：壁纸目录绑定已移除（目录固定 <data>/壁纸），旧配置值归一化时自然丢弃

  // ===== v1.54.0 照搬 Infinity/FlatNas：搜索栏 / 时钟 / 天气 / 倒计时 / 网格布局 =====
  // 搜索栏：仅显式 true 开启；引擎列表逐项校验（name/url 非空、url 必须含 %s、限 12 个）
  if (o.searchBarEnabled === true) out.searchBarEnabled = true;
  if (Array.isArray(o.searchEngines)) {
    const engines = o.searchEngines
      .filter((e: any) => e && typeof e === "object")
      .map((e: any, i: number) => ({
        id: String(e.id || `se${i}`).slice(0, 40),
        name: String(e.name || "").trim().slice(0, 20),
        url: String(e.url || "").trim().slice(0, 500),
      }))
      .filter((e: { name: string; url: string }) => e.name && e.url.includes("%s"))
      .slice(0, 12);
    if (engines.length) out.searchEngines = engines;
  }
  // 时钟/日期部件：仅显式 true 开启
  if (o.clockEnabled === true) out.clockEnabled = true;
  // 天气配置：provider 白名单 + key/location 字符串限长（key 不回显给非必要通道，仅存代理转发用）
  if (o.weatherCfg && typeof o.weatherCfg === "object" && (o.weatherCfg.provider === "qweather" || o.weatherCfg.provider === "xinzhi")) {
    const key = String(o.weatherCfg.key || "").trim().slice(0, 200);
    const location = String(o.weatherCfg.location || "").trim().slice(0, 100);
    if (key && location) out.weatherCfg = { provider: o.weatherCfg.provider, key, location };
  }
  // 倒计时/正计时：逐项校验（title 非空、date 为 YYYY-MM-DD、mode 白名单、限 12 个）
  if (Array.isArray(o.countdowns)) {
    const cds = o.countdowns
      .filter((c: any) => c && typeof c === "object" && String(c.title || "").trim() && /^\d{4}-\d{2}-\d{2}$/.test(String(c.date || "")))
      .map((c: any, i: number) => ({
        id: String(c.id || `cd${i}`).slice(0, 40),
        title: String(c.title).trim().slice(0, 30),
        date: String(c.date),
        mode: c.mode === "countup" ? "countup" : "countdown",
      }))
      .slice(0, 12);
    if (cds.length) out.countdowns = cds;
  }
  // 网格自由布局：仅显式 true 开启（默认关 = 现有流式布局）
  if (o.gridEnabled === true) out.gridEnabled = true;

  // ===== v1.56.0 照搬 FlatNas：展现方式 / 计算器 / 每日一言 / 白昼遮罩 / 天气联动 / 访客统计 =====
  // 展现方式：one=一栏页（默认）；paged=按组分页；非法值不落键（前端回落 one）
  if (o.pageView === "one" || o.pageView === "paged") out.pageView = o.pageView;
  // 禁止翻页：仅显式 true（仅 paged 模式生效）
  if (o.pagingDisabled === true) out.pagingDisabled = true;
  if (o.calculatorEnabled === true) out.calculatorEnabled = true;
  if (o.quoteEnabled === true) out.quoteEnabled = true;
  if (o.visitorStatsEnabled === true) out.visitorStatsEnabled = true;
  // ===== v1.57.0 批次二：日历 / 待办部件开关 =====
  if (o.calendarEnabled === true) out.calendarEnabled = true;
  if (o.todoEnabled === true) out.todoEnabled = true;
  // 天气联动环境效果：仅显式 true
  if (o.weatherAutoEffect === true) out.weatherAutoEffect = true;
  // 白昼遮罩：enabled 显式 true；day/night 钳制 0~90（默认白天 25 / 夜间 55）
  if (o.dayNightMask && typeof o.dayNightMask === "object" && o.dayNightMask.enabled === true) {
    const day = num(o.dayNightMask.day, 0, 90, 25);
    const night = num(o.dayNightMask.night, 0, 90, 55);
    out.dayNightMask = { enabled: true, day, night };
  }
  // ===== v1.58.0 视觉核心（照搬 FlatNas GridPanel）：纯色背景 / 悬停效果 / 顶栏反转 =====
  const solid = hexColor(o.solidBgColor);
  if (solid) out.solidBgColor = solid;
  if (HOVER_EFFECTS.has(o.hoverEffect)) out.hoverEffect = o.hoverEffect;
  if (TOPBAR_LAYOUTS.has(o.topBarLayout)) out.topBarLayout = o.topBarLayout;
  // ===== v1.60.0 批次 C：移动端壁纸（双端独立） =====
  const mbg = typeof o.mobileBgImage === "string" ? o.mobileBgImage.trim().slice(0, 2000) : "";
  if (mbg) out.mobileBgImage = mbg;
  const mblur = num(o.mobileBgBlur, 0, 40, 0);
  if (mblur > 0) out.mobileBgBlur = mblur;
  // ===== v1.63.0 卡片描述显隐（顶栏按钮切换）：默认关，仅显式 true 落键；
  // 关闭时删键 ⇒ 前端 settings.showCardDesc !== true 即视为关闭（无需存 false）
  if (o.showCardDesc === true) out.showCardDesc = true;
  // ===== v1.64.0 左右分栏比例：左侧小组件栏宽度百分比（15–50，默认 33）=====
  // 前端 md 断点以上按该比例分栏（md:w-[var(--widget-col)]），移动端仍上下堆叠。
  out.widgetColRatio = num(o.widgetColRatio, 15, 50, 33);
  // ===== v1.65.0 导航页顶栏自动收起（默认开）：仅显式 false 落键 =====
  // 默认开 ⇒ 键缺失即视为开启；存 false 才写入，前端按 `!== false` 判定（防缺失字段被强制关）。
  if (o.topBarAutoHide === false) out.topBarAutoHide = false;
  return out;
}

function writeFile(settings: Record<string, unknown>): void {
  fs.writeFileSync(NAV_PAGE_SETTINGS_FILE, JSON.stringify(settings, null, 2), { mode: 0o600 });
}

let cache: Record<string, unknown> | null = null;

/** 读取导航页面设置（结果带内存缓存，避免每次请求重读磁盘） */
export function getNavPageSettings(): Record<string, unknown> {
  if (cache) return cache;
  try {
    if (fs.existsSync(NAV_PAGE_SETTINGS_FILE)) {
      cache = normalizeNavPageSettings(JSON.parse(fs.readFileSync(NAV_PAGE_SETTINGS_FILE, "utf-8")));
    } else {
      cache = {};
    }
  } catch {
    cache = {};
  }
  return cache;
}

/** 保存导航页面设置：归一化 + 落盘（0600）+ 更新缓存，返回规范化后的数据 */
export function saveNavPageSettings(settings: any): Record<string, unknown> {
  const norm = normalizeNavPageSettings(settings);
  writeFile(norm);
  cache = norm;
  return norm;
}
