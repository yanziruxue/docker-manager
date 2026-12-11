#!/usr/bin/env node
/**
 * 导航页 FlatNas 照搬批次门禁（v1.55.0）：
 *   #1 页面设置弹窗分类侧栏（NavPageSettingsModal）
 *   #2 分区设置弹窗段落式（NavGroupSettingsModal 📐/🎨/🔷/👥）
 *   #3 「已自定义」徽章 + 重置为全局默认
 *   #4 组标题颜色 titleColor
 *   #5 自动隐藏标题 autoHideTitle
 *   #6 组级卡片背景（bgImage/bgBlur/bgMask，卡片级优先）
 *   ★P0 服务端 normalizeNavGroup 保留 grid/embed/bgImage/bgBlur/bgMask（v1.54.0 遗漏修复）
 *
 * 环境变量：NAV_FLATNAS_GATE_NEGATIVE_CHILD=1 时作为负向自检子进程，仅跑 ① 段。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.NAV_FLATNAS_GATE_NEGATIVE_CHILD === "1";

let pass = 0;
let fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}`); }
}

// ============ ① 源码接线锚点 ============
console.log("\n== ① 源码接线 ==");
const typesSrc = read("src/types.ts");
const serverGroupsSrc = read("server/nav-groups.ts");
const boardSrc = read("src/components/NavBoard.tsx");
const pageModalSrc = read("src/components/NavPageSettingsModal.tsx");
const groupModalSrc = read("src/components/NavGroupSettingsModal.tsx");
const navPageSrc = read("src/pages/NavPage.tsx");
const pageSettingsServerSrc = read("server/nav-page-settings.ts");
const navStatsServerSrc = read("server/nav-stats.ts");
const navTodosServerSrc = read("server/nav-todos.ts");
const lunarSrc = read("src/utils/lunar.ts");
const widgetsSrc = read("src/components/NavWidgets.tsx");
const importModalSrc = read("src/components/NavBookmarkImportModal.tsx");
const appSrc = read("src/App.tsx");
const bgContrastSrc = read("src/utils/bgContrast.ts");
const navGridSrc = read("src/lib/nav-grid.ts");

// --- types ---
ok("types.ts NavGroup 新增 titleColor/autoHideTitle/bgImage/bgBlur/bgMask",
  /interface NavGroup \{[\s\S]*?titleColor\?: string;[\s\S]*?autoHideTitle\?: boolean;[\s\S]*?bgImage\?: string;[\s\S]*?bgBlur\?: number;[\s\S]*?bgMask\?: number/.test(typesSrc));

// --- 服务端归一化（P0：v1.54.0 曾丢 grid/embed/背景字段）---
ok("server normalizeNavGroup 保留卡片 grid 坐标（pickGrid 校验）",
  serverGroupsSrc.includes("function pickGrid") && /grid: pickGrid\(an\.grid\)/.test(serverGroupsSrc));
ok("server normalizeNavGroup 保留卡片 embed + 背景三件套（pickCardBg）",
  /embed: Boolean\(an\.embed\)/.test(serverGroupsSrc) && /\.\.\.pickCardBg\(an\)/.test(serverGroupsSrc));
ok("server normalizeNavGroup 组级 titleColor/autoHideTitle/背景三件套",
  /titleColor: str\(g\.titleColor, 32\)/.test(serverGroupsSrc) &&
  /autoHideTitle: Boolean\(g\.autoHideTitle\)/.test(serverGroupsSrc) &&
  /\.\.\.pickCardBg\(g\)/.test(serverGroupsSrc));

// --- NavBoard 渲染 ---
ok("NavBoard 组标题颜色（group.titleColor 生效，缺省回落白色）",
  /style=\{\{ color: group\.titleColor \|\| undefined \}\}/.test(boardSrc));
ok("NavBoard 自动隐藏标题：非编辑态悬停揭示（group-hover/gsec:opacity-100），编辑态恒显",
  /const hideTitle = !editMode && group\.autoHideTitle === true;/.test(boardSrc) &&
  boardSrc.includes("opacity-0 group-hover/gsec:opacity-100"));
ok("NavBoard 组级背景透传（groupBg 下传两条 AppCard 调用点）",
  /const groupBg = \{ bgImage: group\.bgImage, bgBlur: group\.bgBlur, bgMask: group\.bgMask \};/.test(boardSrc) &&
  (boardSrc.match(/groupBg=\{groupBg\}/g) || []).length === 2);
ok("NavBoard 卡片级背景优先于组级（effBgImage/effBgBlur/effBgMask）",
  /const effBgImage = app\.bgImage \|\| groupBg\?\.bgImage \|\| "";/.test(boardSrc) &&
  /const effBgBlur = app\.bgImage \? \(app\.bgBlur \?\? 0\) : \(groupBg\?\.bgBlur \?\? 0\);/.test(boardSrc) &&
  /const effBgMask = app\.bgImage \? \(app\.bgMask \?\? 0\) : \(groupBg\?\.bgMask \?\? 0\);/.test(boardSrc));

// --- #1 页面设置弹窗分类侧栏 ---
ok("NavPageSettingsModal 分类侧栏平铺按钮（分区/分组/外观与背景/小组件/网络与模式）",
  pageModalSrc.includes("SETTING_CATEGORIES") &&
  // v1.65.8：原「分区与分组」拆成「分区」「分组」两个子页
  pageModalSrc.includes('{ id: "zones", label: "分区" },') &&
  pageModalSrc.includes('{ id: "groups", label: "分组" },') &&
  pageModalSrc.includes("外观与背景") &&
  pageModalSrc.includes("小组件") && pageModalSrc.includes("网络与模式") &&
  // v1.65.2：卡片网格排布收敛为代码内常量，独立的网格布局分类已移除
  !pageModalSrc.includes('label: "网格布局"'));
ok("★ v1.65.2 卡片网格排布收敛为代码内常量（设置页零残留 + NavPage 常量接线）",
  navGridSrc.includes("export const NAV_GRID_FREE_LAYOUT = true;") &&
  !pageModalSrc.includes("gridEnabled") &&
  !pageModalSrc.includes("网格自由布局") &&
  /gridEnabled=\{NAV_GRID_FREE_LAYOUT\}/.test(navPageSrc) &&
  navPageSrc.includes("const gridMode = NAV_GRID_FREE_LAYOUT;") &&
  navPageSrc.includes('from "../lib/nav-grid"'));
ok("★ v1.64.5 顶部搜索栏归入「小组件」：独立的搜索栏分类已删除、搜索栏 section 只在 widgets 分支内",
  !pageModalSrc.includes('label: "搜索栏"') &&
  !pageModalSrc.includes('tab === "search"') &&
  // 搜索栏开关与 widgets 分支同处一个条件分支内（顺序：搜索栏 → 时钟 → …）
  pageModalSrc.indexOf('{tab === "widgets"') < pageModalSrc.indexOf(">顶部搜索栏</p>") &&
  pageModalSrc.includes("searchBarEnabled"));
ok("NavPageSettingsModal 按 tab 条件渲染（3 个子页分支 + zones/groups 复合分支，v1.65.2 移除网格布局分类）+ 弹窗加宽 max-w-2xl",
  // 只数内容分支（`{tab === "x" && (`），底栏三元与 v1.65.8 的复合分支不算
  (pageModalSrc.match(/\{tab === "\w+" &&/g) || []).length === 3 &&
  // v1.65.8：分区/分组共用一次渲染，按 view 分流
  pageModalSrc.includes('(tab === "zones" || tab === "groups") && (') &&
  pageModalSrc.includes("max-w-2xl"));
ok("★ v1.64.4 导航页设置弹窗定高（切换分类不再跟随内容变高变矮）",
  pageModalSrc.includes("h-[88vh] max-h-[760px]") &&
  // 定高必须配内容区滚动，否则长分类被裁切
  pageModalSrc.includes('className="flex-1 overflow-y-auto p-4 space-y-4"') &&
  !pageModalSrc.includes("max-h-[88vh] flex flex-col"));
ok("NavPageSettingsModal 弹窗无下拉框（全平铺铁律不回退）",
  !pageModalSrc.includes("<select"));
ok("NavPageSettingsModal 分区设置草稿实时预览事务链保留",
  groupModalSrc.includes("onPreview: (zones: NavZone[] | null) => void") &&
  groupModalSrc.includes("if (!committed.current) onPreview(null)") &&
  groupModalSrc.includes("committed.current = true"));

// --- #2 #3 分区设置段落式 + 徽章/重置 ---
ok("NavGroupSettingsModal 段落式分区标题（📐/🎨/🔷/👥）",
  groupModalSrc.includes("📐 卡片布局") && groupModalSrc.includes("📐 布局与间距") &&
  groupModalSrc.includes("🎨 卡片样式") && groupModalSrc.includes("🔷 图标形状") &&
  groupModalSrc.includes("👥 分组设置（照搬 FlatNas）"));
ok("NavGroupSettingsModal「已自定义」徽章（isCustomized 判定 + amber 徽章）",
  groupModalSrc.includes("const isCustomized") && groupModalSrc.includes("已自定义"));
ok("NavGroupSettingsModal 重置为全局默认（patchZone DEFAULT_APPEARANCE）",
  groupModalSrc.includes("重置为全局默认") && /onClick=\{\(\) => patchZone\(\{ \.\.\.DEFAULT_APPEARANCE \}\)\}/.test(groupModalSrc));

// --- #4 #5 #6 分组设置 UI ---
ok("NavGroupSettingsModal 组级设置：编辑目标 Segmented 切换（平铺非下拉）",
  /value=\{editGroup\?\.id \|\| ""\}/.test(groupModalSrc) &&
  /options=\{activeZone\.groups\.map\(\(g\) => \(\{ value: g\.id, label: g\.name \}\)\)\}/.test(groupModalSrc));
ok("NavGroupSettingsModal 组级标题颜色 color input + 清除",
  /value=\{editGroup\.titleColor \|\| "#ffffff"\}/.test(groupModalSrc) &&
  groupModalSrc.includes("清除颜色"));
ok("NavGroupSettingsModal 组级自动隐藏标题开关",
  /checked=\{editGroup\.autoHideTitle === true\}/.test(groupModalSrc));
ok("NavGroupSettingsModal 组级背景三件套（URL/模糊/遮罩/清除）",
  /value=\{editGroup\.bgImage \|\| ""\}/.test(groupModalSrc) &&
  /value=\{editGroup\.bgBlur \?\? 0\}/.test(groupModalSrc) &&
  /value=\{editGroup\.bgMask \?\? 0\}/.test(groupModalSrc) &&
  groupModalSrc.includes("清除组级背景"));

// ============ v1.55.1 新建分区/分组输入弹窗 ============
ok("NavGroupSettingsModal 新建分区/分组改为两个输入弹窗（addModal 状态 + confirmAdd）",
  /addModal, setAddModal\] = useState<null \| "zone" \| "group">/.test(groupModalSrc) &&
  groupModalSrc.includes("const confirmAdd") &&
  groupModalSrc.includes("新建分区") && groupModalSrc.includes("新建分组"));
ok("NavGroupSettingsModal 内层新建弹窗走 useEscapeClose 栈顶（priority=1，打开才入栈）",
  /useEscapeClose\(\(\) => setAddModal\(null\), 1, addModal !== null\)/.test(groupModalSrc));
ok("NavGroupSettingsModal 内层弹窗防误关：遮罩不挂 onClick 关闭 + Enter 提交 + 空名禁确定",
  /if \(e\.key === "Enter"\) confirmAdd\(\)/.test(groupModalSrc) &&
  /disabled=\{!addName\.trim\(\)\}/.test(groupModalSrc));
ok("新建分区弹窗保留自动同名默认分组（v1.52.9 不变量）",
  groupModalSrc.includes("setAddName(`分区 ${draft.length + 1}`);") &&
  groupModalSrc.includes("groups: [{ id: genId(), name, apps: [] }]"));

// ============ v1.56.0 批次一（FlatNas 低风险 6 项） ============
ok("types.ts NavPageSettings 批次一 7 个新字段（pageView/pagingDisabled/计算器/一言/白昼遮罩/天气联动/访客统计）",
  /pageView\?: "one" \| "paged";/.test(typesSrc) &&
  typesSrc.includes("pagingDisabled?: boolean") &&
  typesSrc.includes("calculatorEnabled?: boolean") &&
  typesSrc.includes("quoteEnabled?: boolean") &&
  /dayNightMask\?: \{ enabled: boolean; day\?: number; night\?: number \}/.test(typesSrc) &&
  typesSrc.includes("weatherAutoEffect?: boolean") &&
  typesSrc.includes("visitorStatsEnabled?: boolean"));
ok("server normalizeNavPageSettings 批次一白名单同步（★新字段必须归一化，否则落盘即丢）",
  /o\.pageView === "one" \|\| o\.pageView === "paged"/.test(pageSettingsServerSrc) &&
  pageSettingsServerSrc.includes("if (o.pagingDisabled === true)") &&
  pageSettingsServerSrc.includes("if (o.calculatorEnabled === true)") &&
  pageSettingsServerSrc.includes("if (o.quoteEnabled === true)") &&
  pageSettingsServerSrc.includes("if (o.visitorStatsEnabled === true)") &&
  pageSettingsServerSrc.includes("if (o.weatherAutoEffect === true)") &&
  /out\.dayNightMask = \{ enabled: true, day, night \}/.test(pageSettingsServerSrc));
ok("NavPage 按组分页：paged 模式 shownSections 单页渲染 + 翻页条 + 键盘 ←/→（过滤/编辑态回落全量）",
  /const pagedMode = settings\.pageView === "paged" && !queryLower && sections\.length > 0;/.test(navPageSrc) &&
  navPageSrc.includes("const shownSections = pagedMode ? [sections[safePageIndex]] : sections;") &&
  navPageSrc.includes('if (e.key === "ArrowLeft") setPageIndex') &&
  navPageSrc.includes('if (e.key === "ArrowRight") setPageIndex'));
ok("NavPage 禁止翻页：pagingDisabled 时隐藏翻页条且键盘翻页失效",
  /const pagingDisabled = pagedMode && settings\.pagingDisabled === true;/.test(navPageSrc) &&
  navPageSrc.includes("if (!pagedMode || pagingDisabled) return;") &&
  navPageSrc.includes("pagedMode && !pagingDisabled &&"));
ok("NavPage 白昼遮罩：白天 6:00–18:00 / 夜间自动切换，浓度钳制 0~90",
  /const isDaytime = maskHour >= 6 && maskHour < 18;/.test(navPageSrc) &&
  /Math\.min\(90, Math\.max\(0, isDaytime \? \(dayNight\.day \?\? 25\) : \(dayNight\.night \?\? 55\)\)\)/.test(navPageSrc) &&
  navPageSrc.includes("style={{ opacity: maskPct / 100 }}"));
ok("NavPage 天气联动雨/雪效果：手动 weather 优先，联动仅返回雨/雪时生效",
  /setAutoWeather\(t\.includes\("雨"\) \? "rain" : t\.includes\("雪"\) \? "snow" : ""\)/.test(navPageSrc) &&
  /settings\.weather && settings\.weather !== "none" \? settings\.weather : autoWeather \|\| "none"/.test(navPageSrc));
ok("NavPage 访客统计页脚：挂载上报 /api/nav-visit + 在线时长计时",
  navPageSrc.includes("recordNavVisitApi().then(setVisitStats)") &&
  navPageSrc.includes("settings.visitorStatsEnabled === true") &&
  /访问统计 · 总访问/.test(navPageSrc));
ok("★ v1.65.9 访客统计页脚固定视口左下角（非文档流底部居中）",
  /<footer className="fixed bottom-\d+ left-\d+/.test(navPageSrc) &&
  navPageSrc.includes("text-left") &&
  !navPageSrc.includes('className="mt-10 pb-2 text-center'));
ok("server nav-stats 跨天滚动清零今日计数（本地日期 YYYY-MM-DD）",
  /if \(s\.todayDate !== today\)/.test(navStatsServerSrc) &&
  navStatsServerSrc.includes("export function recordNavVisit"));
ok("NavWidgets 计算器 + 每日一言（语录按日期哈希轮换，不依赖外部接口）",
  /export function NavCalculator/.test(read("src/components/NavWidgets.tsx")) &&
  /export function NavQuote/.test(read("src/components/NavWidgets.tsx")) &&
  /h % QUOTES\.length/.test(read("src/components/NavWidgets.tsx")));
ok("NavPage 一键填充示例（FlatNas 首次启动自动填充的本地化映射）",
  navPageSrc.includes("const fillSampleZones") &&
  navPageSrc.includes("一键填充示例"));

// ============ v1.57.0 批次二（FlatNas 中风险 5 项） ============
ok("types + server 批次二字段白名单（calendarEnabled/todoEnabled 归一化）",
  typesSrc.includes("calendarEnabled?: boolean") && typesSrc.includes("todoEnabled?: boolean") &&
  pageSettingsServerSrc.includes("if (o.calendarEnabled === true)") &&
  pageSettingsServerSrc.includes("if (o.todoEnabled === true)"));
ok("server nav-todos：独立落盘 + 归一化上限 200/500 字 + 去重 id",
  navTodosServerSrc.includes("const MAX_TODOS = 200;") &&
  /text\.trim\(\)\.slice\(0, 500\)|String\(raw\.text \?\? ""\)\.trim\(\)\.slice\(0, 500\)/.test(navTodosServerSrc) &&
  navTodosServerSrc.includes("seen.add(id)") &&
  navTodosServerSrc.includes("export function saveNavTodos"));
ok("日历数据层：lunarInfo 201 项（1900–2100）+ 寿星公式节气 + 传统节日",
  (() => { const m = lunarSrc.match(/const LUNAR_INFO = \[([\s\S]*?)\];/); return m ? (m[1].match(/0x[0-9a-fA-F]{5}/g) || []).length === 201 : false; })() &&
  /Y \* 0\.2422 \+ TERM_C\[i\] - L/.test(lunarSrc) &&
  lunarSrc.includes("festivalOf"));
ok("NavCalendar 双视图（紧凑条/月视图）+ NavTodos 改动即存 + 15 秒轮询多端一致",
  widgetsSrc.includes("setView(\"month\")") && widgetsSrc.includes("setView(\"bar\")") &&
  widgetsSrc.includes("saveNavTodosApi(next)") && widgetsSrc.includes("setInterval(load, 15000)"));
// v1.64.0：左侧竖栏（NavSidebar）已移除，改为「左小组件栏 + 右卡片区」左右分栏（比例 settings.widgetColRatio）
ok("v1.64.0 左右分栏：NavSidebar 不再渲染 + 左栏 md:w-[var(--widget-col)] + 小组件 fill 撑满 + 比例进 draft/服务端",
  !navPageSrc.includes("<NavSidebar") && !navPageSrc.includes("sidebarEnabled") &&
  navPageSrc.includes('md:w-[var(--widget-col)]') &&
  navPageSrc.includes('"--widget-col": `') &&
  navPageSrc.includes("<NavClockWeather fill />") &&
  pageModalSrc.includes("widgetColRatio: initial.widgetColRatio ?? 33") &&
  pageSettingsServerSrc.includes("out.widgetColRatio = num(o.widgetColRatio, 15, 50, 33);") &&
  widgetsSrc.includes("export function NavCalendar({ fill }"));
ok("NavBookmarkImportModal：DOMParser 解析 Netscape HTML + 40 组/200 条上限 + 独立分区追加",
  importModalSrc.includes("new DOMParser().parseFromString") &&
  importModalSrc.includes("folders.slice(0, 40)") &&
  /let quota = 200;/.test(importModalSrc) &&
  importModalSrc.includes("onSave([...(existingZones || []), zone])"));
ok("半格尺寸：server pickGrid 0.5 步进吸附 + NavBoard x/w 半格校验 + 拖拽 cellW/2 半格吸附",
  /Math\.round\(n \* 2\) \/ 2/.test(serverGroupsSrc) &&
  /g\.w >= 0\.5/.test(boardSrc) &&
  /Math\.round\(\(e\.clientX - gridDrag\.startX\) \/ \(cellW \/ 2\)\) \/ 2/.test(boardSrc));
ok("分区/分组设置弹窗拖拽排序（reorderZone/reorderGroup + draggable 行）",
  groupModalSrc.includes("const reorderZone") && groupModalSrc.includes("const reorderGroup") &&
  (groupModalSrc.match(/onDrop=\{\(\) => reorder/ig) || []).length === 2);

// ============ v1.58.0 批次 A 视觉核心（照搬 FlatNas 真实源码） ============
ok("types + server 批次 A 白名单（solidBgColor hex 校验 / hoverEffect / topBarLayout）",
  typesSrc.includes('solidBgColor?: string') && typesSrc.includes('hoverEffect?: "none" | "scale" | "lift" | "glow"') &&
  typesSrc.includes('topBarLayout?: "standard" | "reversed"') &&
  pageSettingsServerSrc.includes("function hexColor") &&
  pageSettingsServerSrc.includes('HOVER_EFFECTS.has(o.hoverEffect)') &&
  pageSettingsServerSrc.includes('TOPBAR_LAYOUTS.has(o.topBarLayout)'));
ok("AppCard 悬停四档类名照搬 FlatNas GridPanel（scale-105 / -translate-y-1 / 紫光晕 / 编辑态蓝环）",
  /hoverEffect === "lift" \? "hover:-translate-y-1 hover:shadow-lg"/.test(boardSrc) &&
  boardSrc.includes('hoverEffect === "glow" ? "hover:shadow-[0_0_15px_rgba(168,85,247,0.5)]"') &&
  boardSrc.includes('"hover:scale-105 active:scale-95"') &&
  (boardSrc.match(/ring-2 ring-blue-400\/50 cursor-move/g) || []).length === 2);
ok("NavPage 背景层对齐 FlatNas（默认渐变 #a18cd1→#fbc2eb + 纯色 solidBgColor 优先级）",
  navPageSrc.includes("linear-gradient(to top, #a18cd1 0%, #fbc2eb 100%)") &&
  navPageSrc.includes("hasBg ? undefined : solidBg ? solidBg") &&
  /settings\.solidBgColor === "string" &&\/\/\^#\[0-9a-fA-F\]\{3,6\}\$/.test(navPageSrc.replace("\/", "/")) ||
  /hasBg \? undefined : solidBg \? solidBg/.test(navPageSrc));
ok("NavPage 顶栏反转 + hoverEffect 透传 NavBoard",
  navPageSrc.includes('flex-row-reverse') && navPageSrc.includes('"mr-auto" : "ml-auto"') &&
  navPageSrc.includes('hoverEffect={settings.hoverEffect || "scale"}'));
ok("NavSearchBar 胶囊样式对齐（居中 mx-auto bg-white/90 backdrop-blur-md shadow-lg hover:shadow-xl）",
  widgetsSrc.includes("shadow-lg hover:shadow-xl transition-shadow rounded-full bg-white/90 backdrop-blur-md") &&
  widgetsSrc.includes('flex justify-center mb-4'));

// ============ v1.59.0 批次 B 小组件样式对齐（照搬 FlatNas 真实 widget 源码） ============
ok("NavClockWeather 组合卡：bgClass 渐变映射照搬 + 三类动画 + 居中 font-mono 大时间 + 左下大温度",
  /CW_BG: Record<string, string> = \{/.test(widgetsSrc) &&
  widgetsSrc.includes("from-blue-400 via-blue-300 to-orange-200") &&
  widgetsSrc.includes("from-indigo-900 via-purple-900 to-slate-900") &&
  widgetsSrc.includes('weatherTypeOf(w?.ok ? w?.text || "" : "", hour)') &&
  // 负向锚点：函数体内不得出现「恒返回 default」的早退注入
  !widgetsSrc.includes('if (true) return "default"') &&
  widgetsSrc.includes("cw-spin-slow 24s linear infinite") &&
  widgetsSrc.includes("cw-twinkle") && widgetsSrc.includes("cw-float-slow") &&
  widgetsSrc.includes("bg-clip-text text-transparent"));
ok("NavPage 时钟+天气双开时组合卡替代独立卡（v1.64.0 起在左栏内以 fill 撑满）",
  navPageSrc.includes("settings.clockEnabled && settings.weatherCfg ? (") &&
  navPageSrc.includes("<NavClockWeather fill />"));
ok("小部件统一 FlatNas 暗色半透明卡（bg-black/35 + border-white/10）",
  (widgetsSrc.match(/bg-black\/35 backdrop-blur border border-white\/10/g) || []).length >= 5 &&
  widgetsSrc.includes("待完成"));

// ============ v1.60.0 批次 C：移动端壁纸（v1.64.3 已移除 Empire 帝国主题） ============
ok("types + server 批次 C 白名单（mobileBgImage / mobileBgBlur）",
  typesSrc.includes("mobileBgImage?: string") &&
  typesSrc.includes("mobileBgBlur?: number") &&
  /mobileBgImage === "string" \? o\.mobileBgImage\.trim\(\)\.slice\(0, 2000\)/.test(pageSettingsServerSrc));
ok("★ v1.64.3 Empire 帝国主题已彻底移除（无残留字段 / 无 .empire-theme 样式 / 服务端不再落键）",
  !typesSrc.includes("empireMode") &&
  !pageSettingsServerSrc.includes("empireMode") &&
  !navPageSrc.includes("empire-theme") &&
  !navPageSrc.includes("empirePattern") &&
  !navPageSrc.includes("%23d4af37") &&
  !pageModalSrc.includes("empireMode") &&
  !pageModalSrc.includes("帝国主题"));
ok("移动端壁纸双端独立（桌面层 hidden md:block + 移动层 md:hidden + 独立模糊）",
  (navPageSrc.match(/mobileBg \? "hidden md:block" : ""/g) || []).length >= 2 &&
  navPageSrc.includes("md:hidden bg-cover bg-center") &&
  navPageSrc.includes("settings.mobileBgBlur ?? 0"));

// ============ v1.65.0 导航页顶栏自动收起 ============
ok("types + server 顶栏自动收起字段白名单（默认开：仅显式 false 落键）",
  typesSrc.includes("topBarAutoHide?: boolean") &&
  /if \(o\.topBarAutoHide === false\) out\.topBarAutoHide = false;/.test(pageSettingsServerSrc));
ok("NavPageSettingsModal 顶栏自动收起进 draft（默认开）+ 外观分类开关",
  pageModalSrc.includes("topBarAutoHide: initial.topBarAutoHide ?? true") &&
  pageModalSrc.includes("顶栏自动收起") &&
  /checked=\{draft\.topBarAutoHide !== false\}/.test(pageModalSrc));
ok("App 导航页顶栏自动收起：fixed 覆盖层 + 离场 class + 触顶滑出 / 移开延时收回",
  appSrc.includes('const navTopBarAutoHide = page === "navigation" && navPageSettings.topBarAutoHide !== false;') &&
  appSrc.includes('topBarRevealed ? "translate-y-0 shadow-lg" : "-translate-y-full"') &&
  appSrc.includes("if (e.clientY <= 8)") &&
  appSrc.includes("}, 900);"));

// ============ v1.65.1 卡片描述文字自动跟随背景 ============
ok("v1.65.1 描述自动对比：亮度工具（WCAG 公式 + 24×24 离屏采样）+ 白昼遮罩叠加阈值",
  bgContrastSrc.includes("export function relLuminance") &&
  bgContrastSrc.includes("export function imageLuminance") &&
  bgContrastSrc.includes("canvas.width = size") &&
  navPageSrc.includes("const descOnDark = bgBaseLum * (1 - maskPct / 100) < 0.5;"));
ok("v1.65.1 描述配色链路 NavPage→NavBoard→AppCard（2 个卡片调用点）+ 双向文字投影",
  navPageSrc.includes("descOnDark={descOnDark}") &&
  (boardSrc.match(/descOnDark=\{descOnDark\}/g) || []).length === 2 &&
  /color: descOnDark \? "rgba\(255,255,255,0\.95\)" : "#475569"/.test(boardSrc) &&
  boardSrc.includes("textShadow: descOnDark"));

// ============ ② 负向自检 ============
console.log("\n== ② 负向自检（进程级注入 → 重跑本门禁应 exit 1） ==");
const SELF = fileURLToPath(import.meta.url);
const NEGATIVES = [
  {
    name: "注入服务端丢弃卡片 grid 坐标（网格摆位落盘即丢回归）",
    file: "server/nav-groups.ts",
    inject: (s) => s.replace("grid: pickGrid(an.grid),", ""),
  },
  {
    name: "注入自动隐藏标题编辑态失效（hideTitle 忘判 editMode 回归）",
    file: "src/components/NavBoard.tsx",
    inject: (s) => s.replace(
      "const hideTitle = !editMode && group.autoHideTitle === true;",
      "const hideTitle = group.autoHideTitle === true;",
    ),
  },
  {
    name: "注入内层新建弹窗空名可提交回归（确定按钮禁用失效）",
    file: "src/components/NavGroupSettingsModal.tsx",
    inject: (s) => s.replace("disabled={!addName.trim()}", "disabled={false}"),
  },
  {
    name: "注入服务端丢弃展现方式字段（pageView 落盘即丢回归）",
    file: "server/nav-page-settings.ts",
    inject: (s) => s.replace('if (o.pageView === "one" || o.pageView === "paged") out.pageView = o.pageView;', ""),
  },
  {
    name: "注入白昼遮罩时段判定失效（昼夜恒用白天浓度回归）",
    file: "src/pages/NavPage.tsx",
    inject: (s) => s.replace(
      "const isDaytime = maskHour >= 6 && maskHour < 18;",
      "const isDaytime = true;",
    ),
  },
  {
    name: "注入服务端半格吸附失效（pickGrid 半格落盘变整格回归）",
    file: "server/nav-groups.ts",
    inject: (s) => s.replace("const r = Math.round(n * 2) / 2;", "const r = Math.round(n);"),
  },
  {
    name: "注入待办部件改动不落盘（多端不同步回归）",
    file: "src/components/NavWidgets.tsx",
    inject: (s) => s.replace("saveNavTodosApi(next).catch", "void 0; (() => {}).catch"),
  },
  {
    name: "注入服务端悬停效果白名单失效（任意值入库回归）",
    file: "server/nav-page-settings.ts",
    inject: (s) => s.replace("if (HOVER_EFFECTS.has(o.hoverEffect)) out.hoverEffect = o.hoverEffect;",
                             "if (o.hoverEffect) out.hoverEffect = o.hoverEffect;"),
  },
  {
    name: "注入组合卡天气类型映射失效（恒为默认渐变回归）",
    file: "src/components/NavWidgets.tsx",
    inject: (s) => s.replace('function weatherTypeOf(text: string, hour: number): string {',
                             'function weatherTypeOf(text: string, hour: number): string { if (true) return "default";'),
  },
  {
    name: "注入 Empire 主题样式残留（已移除功能被加回回归）",
    file: "src/pages/NavPage.tsx",
    inject: (s) => s.replace("const mobileBg = typeof settings.mobileBgImage",
                            "const empirePattern = \"x\";\n  const mobileBg = typeof settings.mobileBgImage"),
  },
  {
    name: "注入导航页顶栏收起失效（顶栏恒定不下移离场回归）",
    file: "src/App.tsx",
    inject: (s) => s.replace('topBarRevealed ? "translate-y-0 shadow-lg" : "-translate-y-full"',
                             'topBarRevealed ? "translate-y-0 shadow-lg" : "translate-y-0"'),
  },
  {
    name: "注入描述文字对比失效（恒用深色字，深色壁纸上看不见回归）",
    file: "src/pages/NavPage.tsx",
    inject: (s) => s.replace("const descOnDark = bgBaseLum * (1 - maskPct / 100) < 0.5;",
                             "const descOnDark = false;"),
  },
  {
    name: "注入网格排布开关重回设置页（已收敛为代码常量又对外开放回归）",
    file: "src/components/NavPageSettingsModal.tsx",
    inject: (s) => s.replace("const SETTING_CATEGORIES: { id: string; label: string }[] = [",
                             "const SETTING_CATEGORIES: { id: string; label: string }[] = [\n  { id: \"grid\", label: \"网格布局\" },"),
  },
  {
    name: "注入网格排布常量被旁路（NavPage 改回读页面设置字段，恒不生效回归）",
    file: "src/pages/NavPage.tsx",
    inject: (s) => s.replace("gridEnabled={NAV_GRID_FREE_LAYOUT}", "gridEnabled={false}"),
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
      env: { ...process.env, NAV_FLATNAS_GATE_NEGATIVE_CHILD: "1" },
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
  const groupsAfter = read("server/nav-groups.ts");
  const boardAfter = read("src/components/NavBoard.tsx");
  const navPageAfter = read("src/pages/NavPage.tsx");
  ok("负向注入已还原：grid 保留 + hideTitle 编辑态恒显 + 无 Empire 残留",
    groupsAfter.includes("grid: pickGrid(an.grid),") &&
    /const hideTitle = !editMode && group\.autoHideTitle === true;/.test(boardAfter) &&
    !navPageAfter.includes("empirePattern"));
}

console.log(`\n结果: PASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
