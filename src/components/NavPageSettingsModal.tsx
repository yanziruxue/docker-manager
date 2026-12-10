/**
 * 导航页「页面设置」弹窗（v1.51.8）：作用于整页外观与环境，与分组卡片设置（v1.51.7）解耦。
 * 分区：背景图片 / 壁纸轮播（v1.53.18）/ 搜索栏（v1.54.0）/ 时钟 / 天气预报 / 倒计时 / 网格布局 /
 * 环境天气效果 / 内外网默认模式 / 白昼模式。
 * v1.55.0：照搬 FlatNas SettingsModal——单列长表单改为左侧分类侧栏 + 右侧内容区，弹窗加宽 max-w-2xl。
 * v1.64.5：分类收敛为 5 类（分区与分组 / 外观与背景 / 小组件 / 网格布局 / 网络与模式）——
 * 顶部搜索栏本身是小部件，原独立分类并入「小组件」，作为该分类第一块。
 * 保存经 onSave 整体落盘（服务端 normalizeNavPageSettings 兜底校验）。
 * 铁律：弹窗无下拉框、全部平铺（check-nav 锁定）。
 */
import { useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { NavCountdown, NavPageSettings, NavSearchEngine, NavWeather, NavTheme, NavNetworkMode, NavBgMode, NavZone } from "../types";
import { uploadNavAssetApi } from "../api";
import { NavZoneGroupSettingsPanel } from "./NavGroupSettingsModal";
import { useEscapeClose } from "../hooks/useEscapeClose";

const inputCls =
  "w-full px-2.5 py-1.5 text-[13px] border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-400 bg-white text-slate-700";

/** 背景图体积上限（与服务端 NAV_ASSET_MAX_BYTES 保持一致） */
const NAV_ASSET_MAX_BYTES = 20 * 1024 * 1024;

const WEATHER_OPTIONS: { value: NavWeather; label: string }[] = [
  { value: "none", label: "无" },
  { value: "rain", label: "雨天" },
  { value: "snow", label: "雪天" },
  { value: "sakura", label: "樱花" },
  { value: "leaves", label: "落叶" },
];

const NETWORK_OPTIONS: { value: NavNetworkMode; label: string }[] = [
  { value: "auto", label: "自动识别" },
  { value: "lan", label: "强制内网" },
  { value: "wan", label: "强制外网" },
];

const THEME_OPTIONS: { value: NavTheme; label: string }[] = [
  { value: "auto", label: "跟随系统" },
  { value: "light", label: "白昼" },
  { value: "dark", label: "夜间" },
];

/** 背景模式（v1.53.18）：single=单图；rotate=壁纸轮播（绑定目录即播放列表） */
const BGMODE_OPTIONS: { value: NavBgMode; label: string }[] = [
  { value: "single", label: "单图" },
  { value: "rotate", label: "壁纸轮播" },
];

/** 轮播间隔档位（秒） */
const ROTATE_SEC_OPTIONS = [
  { value: 60, label: "1 分钟" },
  { value: 300, label: "5 分钟" },
  { value: 600, label: "10 分钟" },
  { value: 1800, label: "30 分钟" },
];

/** v1.55.0 分类侧栏（照搬 FlatNas SettingsModal 左侧分类导航）：单列长表单 → 分类 + 右侧内容区 */
const SETTING_CATEGORIES: { id: string; label: string }[] = [
  // v1.64.2：原独立「分区与分组设置」弹窗融入本弹窗，作为首个分类（结构类设置优先）
  { id: "zones", label: "分区与分组" },
  { id: "appearance", label: "外观与背景" },
  // v1.64.5：原独立「搜索栏」分类并入「小组件」（顶部搜索栏本身也是小组件）
  { id: "widgets", label: "小组件" },
  { id: "grid", label: "网格布局" },
  { id: "network", label: "网络与模式" },
];

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-3 py-1 text-[12px] rounded-md border ${
            value === o.value
              ? "bg-rose-50 text-rose-600 border-rose-300"
              : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NavPageSettingsModal({
  initial,
  onSave,
  onClose,
  zones,
  initialTab,
  initialZoneId,
  initialGroupId,
  onSaveNavZones,
  onPreviewZones,
  onImportBookmarks,
}: {
  initial: NavPageSettings;
  onSave: (s: NavPageSettings) => void;
  onClose: () => void;
  /** v1.64.2：「分区与分组」分类内嵌面板所需——分区数据（即时落盘，不走本弹窗 draft） */
  zones?: NavZone[];
  /** v1.64.2：打开时落到某个分类（如顶栏「编辑分区/分组」入口直落 zones） */
  initialTab?: string;
  /** v1.64.2：传给分区与分组面板的初始选中分区 */
  initialZoneId?: string;
  /** v1.64.2：传给分区与分组面板的初始聚焦分组 */
  initialGroupId?: string;
  /** v1.64.2：分区与分组面板保存（即时落盘到 nav-groups） */
  onSaveNavZones?: (zones: NavZone[]) => void;
  /** v1.64.2：分区与分组草稿实时预览（上抛给导航页） */
  onPreviewZones?: (zones: NavZone[] | null) => void;
  /** v1.64.2：导入书签（会先关闭本弹窗再开导入弹窗） */
  onImportBookmarks?: () => void;
}) {
  // v1.53.4 防误关策略：点弹窗外不关闭，Esc 为唯一快捷关闭方式
  useEscapeClose(onClose);

  const [draft, setDraft] = useState<NavPageSettings>({
    bgImage: initial.bgImage || "",
    bgBlur: initial.bgBlur ?? 0,
    bgMode: initial.bgMode || "single",
    bgRotateSec: initial.bgRotateSec ?? 300,
    bgRotateRandom: initial.bgRotateRandom ?? false,
    searchBarEnabled: initial.searchBarEnabled ?? false,
    searchEngines: initial.searchEngines || [],
    clockEnabled: initial.clockEnabled ?? false,
    weatherCfg: initial.weatherCfg,
    countdowns: initial.countdowns || [],
    gridEnabled: initial.gridEnabled ?? false,
    pageView: initial.pageView || "one",
    pagingDisabled: initial.pagingDisabled ?? false,
    calculatorEnabled: initial.calculatorEnabled ?? false,
    quoteEnabled: initial.quoteEnabled ?? false,
    dayNightMask: initial.dayNightMask,
    weatherAutoEffect: initial.weatherAutoEffect ?? false,
    visitorStatsEnabled: initial.visitorStatsEnabled ?? false,
    calendarEnabled: initial.calendarEnabled ?? false,
    todoEnabled: initial.todoEnabled ?? false,
    solidBgColor: initial.solidBgColor || "",
    hoverEffect: initial.hoverEffect || "scale",
    topBarLayout: initial.topBarLayout || "standard",
    mobileBgImage: initial.mobileBgImage || "",
    mobileBgBlur: initial.mobileBgBlur ?? 0,
    weather: initial.weather || "none",
    theme: initial.theme || "auto",
    navNetworkMode: initial.navNetworkMode || "auto",
    // v1.63.0：描述显隐由顶栏按钮切换，这里必须随 draft 一起回传，
    // 否则「打开页面设置 → 保存」会把这个开关一并重置为关（draft 是服务端白名单的最小集）
    showCardDesc: initial.showCardDesc ?? false,
    // v1.64.0：左右分栏比例（左侧小组件栏宽度 %）—— 同样必须进 draft，否则保存时被重置为默认 33
    widgetColRatio: initial.widgetColRatio ?? 33,
    // v1.65.0：顶栏自动收起（默认开）—— 必须进 draft，否则「打开导航页设置 → 保存」会把它一并改写
    topBarAutoHide: initial.topBarAutoHide ?? true,
  });
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  // v1.64.2：分区与分组面板的保存动作（面板内容长，保存按钮固定在本弹窗底栏）
  const zonesSaveRef = useRef<(() => void) | null>(null);
  // v1.55.0：分类侧栏当前 tab（默认外观与背景）；v1.64.2 支持由入口指定（如 zones）
  const [tab, setTab] = useState<string>(() =>
    initialTab && SETTING_CATEGORIES.some((c) => c.id === initialTab) ? initialTab : "appearance",
  );

  const patch = (p: Partial<NavPageSettings>) => setDraft((d) => ({ ...d, ...p }));

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadErr("");
    try {
      // ★ 上传前先挡下超限/非图片文件，避免服务端 413 后才报错（且提示更明确）
      if (file.size > NAV_ASSET_MAX_BYTES) {
        throw new Error(`图片过大（${(file.size / 1024 / 1024).toFixed(2)} MB），请上传 ≤20MB 的图片`);
      }
      if (file.type && !file.type.startsWith("image/")) {
        throw new Error("请选择图片文件（jpg/png/webp/gif/svg/ico）");
      }
      const { url } = await uploadNavAssetApi(file, file.name);
      patch({ bgImage: url });
    } catch (err: any) {
      setUploadErr(err?.message || "上传失败");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4">
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl h-[88vh] max-h-[760px] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-800">导航页设置</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        {/* v1.55.0：左=分类侧栏（照搬 FlatNas），右=对应分类的内容区 */}
        <div className="flex-1 overflow-hidden flex min-h-0">
          <nav className="w-32 flex-shrink-0 border-r border-slate-100 bg-slate-50/40 p-2.5 space-y-1 overflow-y-auto">
            {SETTING_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setTab(c.id)}
                className={`w-full text-left px-2.5 py-1.5 text-[12px] rounded-lg transition-colors ${
                  tab === c.id ? "bg-rose-50 text-rose-600 font-medium" : "text-slate-500 hover:bg-white"
                }`}
              >
                {c.label}
              </button>
            ))}
          </nav>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* v1.64.2：原独立「分区与分组设置」弹窗已融入本弹窗，作为首个分类 */}
          {tab === "zones" && (
            <>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                分区的增删改、分组排序与卡片外观在这里完成；改动点下方「保存分区与分组」立即生效（本弹窗底部此时只有「关闭」，不受影响）。
              </p>
              <NavZoneGroupSettingsPanel
                embedded
                zones={zones || []}
                initialZoneId={initialZoneId}
                initialGroupId={initialGroupId}
                saveRef={zonesSaveRef}
                onSave={(z) => onSaveNavZones?.(z)}
                onPreview={(z) => onPreviewZones?.(z)}
                onImportBookmarks={onImportBookmarks}
              />
            </>
          )}
          {tab === "appearance" && (<>
          {/* 背景图片 */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">背景图片</p>
            <input
              className={inputCls}
              placeholder="背景图片 URL（http(s)/data: 或留空用默认渐变）"
              value={draft.bgImage || ""}
              onChange={(e) => patch({ bgImage: e.target.value.trim() })}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="px-3 py-1.5 text-xs text-white bg-rose-500 rounded-lg hover:bg-rose-600 disabled:opacity-40"
              >
                {uploading ? "上传中…" : "本地上传"}
              </button>
              {draft.bgImage && (
                <button
                  type="button"
                  onClick={() => patch({ bgImage: "" })}
                  className="px-2.5 py-1.5 text-xs text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  清除
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
            </div>
            <p className="text-[11px] text-slate-400">支持 jpg / png / webp / gif / svg / ico，单张 ≤20MB</p>
            {uploadErr && <p className="text-[11px] text-red-500">{uploadErr}</p>}
            {draft.bgImage && (
              <div className="mt-1">
                <img
                  src={draft.bgImage}
                  alt="背景预览"
                  className="w-full max-h-28 object-cover rounded-lg border border-slate-200"
                />
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[12px] text-slate-500 w-16">模糊</span>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={draft.bgBlur ?? 0}
                    onChange={(e) => patch({ bgBlur: Number(e.target.value) })}
                    className="flex-1 accent-rose-500"
                  />
                  <span className="text-[11px] text-slate-500 w-12 text-right">{draft.bgBlur ?? 0}px</span>
                </div>
              </div>
            )}
          </section>

          {/* v1.53.18 壁纸轮播：绑定目录即播放列表，列表在设置中心 → 图像管理维护 */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">背景模式</p>
            <Segmented
              value={draft.bgMode || "single"}
              options={BGMODE_OPTIONS}
              onChange={(v) => patch({ bgMode: v })}
            />
            {(draft.bgMode || "single") === "rotate" ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-500 w-14 flex-shrink-0">间隔</span>
                  <div className="flex flex-wrap gap-1.5">
                    {ROTATE_SEC_OPTIONS.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => patch({ bgRotateSec: o.value })}
                        className={`px-2.5 py-1 text-[12px] rounded-md border ${
                          (draft.bgRotateSec ?? 300) === o.value
                            ? "bg-rose-50 text-rose-600 border-rose-300"
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.bgRotateRandom ?? false}
                    onChange={(e) => patch({ bgRotateRandom: e.target.checked })}
                    className="accent-rose-500"
                  />
                  <span className="text-[12px] text-slate-500">随机播放（不勾选 = 按修改时间顺序）</span>
                </label>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  播放列表 = 壁纸目录内全部图片（新图优先）；上传 / 删除 / 绑定目录在 设置中心 → 图像管理。模糊滑杆对轮播同样生效。
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">单图模式：使用上方背景图片；切换「壁纸轮播」后按目录内图片自动轮播。</p>
            )}
          </section>

          {/* ===== v1.56.0 展现方式（照搬 FlatNas WEB 端布局）：一栏页 / 按组分页 + 禁止翻页 ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">展现方式</p>
            <Segmented
              value={draft.pageView || "one"}
              options={[
                { value: "one" as const, label: "一栏页" },
                { value: "paged" as const, label: "按组分页" },
              ]}
              onChange={(v) => patch({ pageView: v })}
            />
            {(draft.pageView || "one") === "paged" && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.pagingDisabled ?? false}
                  onChange={(e) => patch({ pagingDisabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">禁止翻页（锁定当前分组页，隐藏翻页控件与键盘 ←/→）</span>
              </label>
            )}
            <p className="text-[11px] text-slate-400 leading-relaxed">
              一栏页 = 现有布局，当前分区分组从上到下全部展示；按组分页 = 每个分组独占一页，底部翻页条 + 键盘 ←/→ 切换。
            </p>
          </section>

          {/* ===== v1.64.0 左右分栏：左「小组件」栏 / 右「卡片书签」区（比例可调） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">左右分栏</p>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500 w-28">小组件栏宽度</span>
              <input
                type="range"
                min={15}
                max={50}
                value={draft.widgetColRatio ?? 33}
                onChange={(e) => patch({ widgetColRatio: Number(e.target.value) })}
                className="flex-1 accent-rose-500"
              />
              <span className="text-[11px] text-slate-500 w-12 text-right">{draft.widgetColRatio ?? 33}%</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              左侧栏放小组件（时钟天气/日历/待办/倒计时/计算器/每日一言），右侧为卡片书签区，宽度自动为剩余比例。
              移动端（宽度 &lt; 768px）自动改为上下堆叠。小组件全部关闭时，卡片区独占整宽。
            </p>
          </section>

          {/* ===== v1.58.0 视觉样式（照搬 FlatNas GridPanel）：纯色背景 / 悬停效果 / 顶栏反转 ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">视觉样式（对齐 FlatNas）</p>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">纯色背景</span>
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(draft.solidBgColor || "") ? draft.solidBgColor! : "#a18cd1"}
                onChange={(e) => patch({ solidBgColor: e.target.value })}
                className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer bg-white"
                title="无壁纸时的整页背景色（优先级：壁纸 > 纯色 > 默认渐变）"
              />
              <input
                className="flex-1 min-w-0 px-2 py-1 text-[12px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-rose-300"
                value={draft.solidBgColor || ""}
                onChange={(e) => patch({ solidBgColor: e.target.value.trim() })}
                placeholder="#RRGGBB（留空用默认渐变）"
                maxLength={7}
              />
              {draft.solidBgColor && (
                <button type="button" onClick={() => patch({ solidBgColor: "" })} className="px-2 py-1 text-[11px] text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50">
                  清除
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">悬停效果</span>
              <Segmented
                value={draft.hoverEffect || "scale"}
                options={[
                  { value: "scale" as const, label: "缩放" },
                  { value: "lift" as const, label: "上浮" },
                  { value: "glow" as const, label: "发光" },
                  { value: "none" as const, label: "无" },
                ]}
                onChange={(v) => patch({ hoverEffect: v })}
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">顶栏布局</span>
              <Segmented
                value={draft.topBarLayout || "standard"}
                options={[
                  { value: "standard" as const, label: "标准" },
                  { value: "reversed" as const, label: "反转" },
                ]}
                onChange={(v) => patch({ topBarLayout: v })}
              />
              <span className="text-[11px] text-slate-400">反转 = 分区标签条在右、工具条在左</span>
            </div>
            {/* v1.65.0 导航页顶栏自动收起：进入导航页即向上隐藏，鼠标触顶 / 点顶部把手滑出 */}
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-slate-500">顶栏自动收起</span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.topBarAutoHide !== false}
                  onChange={(e) => patch({ topBarAutoHide: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">导航页隐藏顶栏</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              开启后进入导航页时，顶部应用顶栏（导航 / 容器管理 / 堆栈管理…）自动向上收起，整页铺满屏幕；
              鼠标移到页面最上方或点顶部小把手即可滑出，移开鼠标约 1 秒后自动收回。其它页面不受影响。
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              默认渐变（无壁纸/纯色时）对齐 FlatNas：紫粉渐变 #a18cd1 → #fbc2eb；卡片悬停四档：缩放（默认）/ 上浮 / 发光 / 无。
            </p>
          </section>

          {/* ===== v1.60.0 移动端壁纸（双端独立）：v1.64.3 移除黑金主题开关后独立成块 ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">移动端壁纸</p>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">壁纸 URL</span>
              <input
                className="flex-1 min-w-0 px-2 py-1 text-[12px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-rose-300"
                value={draft.mobileBgImage || ""}
                onChange={(e) => patch({ mobileBgImage: e.target.value.trim() })}
                placeholder="移动端壁纸 URL（md 以下显示；桌面壁纸自动隐藏）"
                maxLength={2000}
              />
            </div>
            {draft.mobileBgImage && (
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">移动模糊</span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={draft.mobileBgBlur ?? 0}
                  onChange={(e) => patch({ mobileBgBlur: Number(e.target.value) })}
                  className="flex-1 accent-rose-500"
                />
                <span className="text-[11px] text-slate-500 w-12 text-right">{draft.mobileBgBlur ?? 0}px</span>
                <button type="button" onClick={() => patch({ mobileBgImage: "", mobileBgBlur: 0 })} className="px-2 py-1 text-[11px] text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50">
                  清除
                </button>
              </div>
            )}
          </section>

          {/* ===== v1.56.0 白昼模式遮罩（FlatNas 语义）：按时间段自动调整背景遮罩浓度 ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">白昼模式遮罩</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.dayNightMask?.enabled === true}
                  onChange={(e) => patch({ dayNightMask: e.target.checked ? { enabled: true, day: draft.dayNightMask?.day ?? 25, night: draft.dayNightMask?.night ?? 55 } : { enabled: false, day: draft.dayNightMask?.day ?? 25, night: draft.dayNightMask?.night ?? 55 } })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            {draft.dayNightMask?.enabled === true && (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-500 w-20 flex-shrink-0">白天浓度</span>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={draft.dayNightMask.day ?? 25}
                    onChange={(e) => patch({ dayNightMask: { enabled: true, day: Number(e.target.value), night: draft.dayNightMask?.night ?? 55 } })}
                    className="flex-1 accent-rose-500"
                  />
                  <span className="text-[11px] text-slate-500 w-10 text-right">{draft.dayNightMask.day ?? 25}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-500 w-20 flex-shrink-0">夜间浓度</span>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={draft.dayNightMask.night ?? 55}
                    onChange={(e) => patch({ dayNightMask: { enabled: true, day: draft.dayNightMask?.day ?? 25, night: Number(e.target.value) } })}
                    className="flex-1 accent-rose-500"
                  />
                  <span className="text-[11px] text-slate-500 w-10 text-right">{draft.dayNightMask.night ?? 55}%</span>
                </div>
              </>
            )}
            <p className="text-[11px] text-slate-400 leading-relaxed">
              按时间段自动调整背景遮罩：白天 6:00–18:00 用「白天浓度」，夜间 18:00–6:00 用「夜间浓度」，每分钟自动校时。
            </p>
          </section>

          {/* ===== v1.56.0 访客统计页脚（FlatNas） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">访客统计页脚</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.visitorStatsEnabled ?? false}
                  onChange={(e) => patch({ visitorStatsEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              页面底部显示：总访问量 / 今日访问量（服务端计数，按本地日期滚动）与当前在线时长。
            </p>
          </section>
          </>)}

          {tab === "widgets" && (<>
          {/* ===== v1.54.0 顶部搜索栏（#1）：v1.64.5 起并入「小组件」分类 ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">顶部搜索栏</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.searchBarEnabled ?? false}
                  onChange={(e) => patch({ searchBarEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            {(draft.searchBarEnabled ?? false) && (
              <div className="space-y-1.5">
                {(draft.searchEngines || []).map((e, i) => (
                  <div key={e.id || i} className="flex items-center gap-1.5">
                    <input
                      className="w-20 px-2 py-1 text-[12px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                      value={e.name}
                      onChange={(ev) => {
                        const next = [...(draft.searchEngines || [])];
                        next[i] = { ...e, name: ev.target.value };
                        patch({ searchEngines: next });
                      }}
                      placeholder="名称"
                    />
                    <input
                      className="flex-1 min-w-0 px-2 py-1 text-[12px] font-mono border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                      value={e.url}
                      onChange={(ev) => {
                        const next = [...(draft.searchEngines || [])];
                        next[i] = { ...e, url: ev.target.value };
                        patch({ searchEngines: next });
                      }}
                      placeholder="https://www.baidu.com/s?wd=%s（含 %s）"
                    />
                    <button
                      type="button"
                      onClick={() => patch({ searchEngines: (draft.searchEngines || []).filter((_, j) => j !== i) })}
                      className="p-1.5 text-slate-400 hover:text-red-500 flex-shrink-0"
                      title="删除该引擎"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={(draft.searchEngines || []).length >= 12}
                    onClick={() => patch({ searchEngines: [...(draft.searchEngines || []), { id: `se${Date.now().toString(36)}`, name: "", url: "" }] })}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-rose-600 border border-rose-200 rounded-md hover:bg-rose-50 disabled:opacity-40"
                  >
                    <Plus size={11} /> 添加引擎
                  </button>
                  <span className="text-[11px] text-slate-400">留空列表时使用内置引擎（百度 / 必应 / Google）；URL 必须含 %s</span>
                </div>
              </div>
            )}
          </section>
          {/* ===== v1.54.0 时钟/日期部件（#6） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">时钟 / 日期部件</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.clockEnabled ?? false}
                  onChange={(e) => patch({ clockEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
          </section>

          {/* ===== v1.54.0 天气预报部件（#7，照搬 FlatNas）：和风/心知，key 服务端代理转发 ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">天气预报部件</p>
            <Segmented
              value={draft.weatherCfg?.provider || "qweather"}
              options={[
                { value: "qweather" as const, label: "和风天气" },
                { value: "xinzhi" as const, label: "心知天气" },
              ]}
              onChange={(v) => patch({ weatherCfg: { provider: v, key: draft.weatherCfg?.key || "", location: draft.weatherCfg?.location || "" } })}
            />
            <input
              className={inputCls}
              placeholder="API Key（和风 Web API key / 心知私钥）"
              value={draft.weatherCfg?.key || ""}
              onChange={(e) => patch({ weatherCfg: { provider: draft.weatherCfg?.provider || "qweather", key: e.target.value, location: draft.weatherCfg?.location || "" } })}
            />
            <input
              className={inputCls}
              placeholder="位置：和风 = LocationID 或 经度,纬度；心知 = 城市名 / 经度,纬度"
              value={draft.weatherCfg?.location || ""}
              onChange={(e) => patch({ weatherCfg: { provider: draft.weatherCfg?.provider || "qweather", key: draft.weatherCfg?.key || "", location: e.target.value } })}
            />
            {draft.weatherCfg && (
              <button
                type="button"
                onClick={() => patch({ weatherCfg: undefined })}
                className="px-2.5 py-1 text-[11px] text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                清除天气配置（隐藏部件）
              </button>
            )}
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Key 与位置都填写后导航页才显示天气卡片；请求由服务端代理转发（30 分钟缓存），Key 不会出现在浏览器端日志之外。
            </p>
            {/* v1.56.0 天气联动环境效果（FlatNas「雨天自动雨效」）：需先配置天气源 */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.weatherAutoEffect ?? false}
                onChange={(e) => patch({ weatherAutoEffect: e.target.checked })}
                className="accent-rose-500"
              />
              <span className="text-[12px] text-slate-500">天气联动雨/雪效果（天气源返回雨/雪时自动开启对应环境效果）</span>
            </label>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              「外观与背景 → 环境天气」手动选择的效果优先；此处联动仅在其为「无」时生效。
            </p>
          </section>

          {/* ===== v1.54.0 倒计时/正计时部件（#11） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-600">倒计时 / 正计时</p>
            {(draft.countdowns || []).map((c, i) => (
              <div key={c.id || i} className="flex items-center gap-1.5">
                <input
                  className="w-24 px-2 py-1 text-[12px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                  value={c.title}
                  onChange={(ev) => {
                    const next = [...(draft.countdowns || [])];
                    next[i] = { ...c, title: ev.target.value };
                    patch({ countdowns: next });
                  }}
                  placeholder="标题"
                />
                <input
                  type="date"
                  className="flex-1 min-w-0 px-2 py-1 text-[12px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                  value={c.date}
                  onChange={(ev) => {
                    const next = [...(draft.countdowns || [])];
                    next[i] = { ...c, date: ev.target.value };
                    patch({ countdowns: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = [...(draft.countdowns || [])];
                    next[i] = { ...c, mode: c.mode === "countup" ? "countdown" : "countup" };
                    patch({ countdowns: next });
                  }}
                  className={`px-2 py-1 text-[11px] rounded-md border flex-shrink-0 ${
                    c.mode === "countup" ? "bg-rose-50 text-rose-600 border-rose-300" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                  }`}
                  title="点击切换 倒计时/正计时"
                >
                  {c.mode === "countup" ? "正计时" : "倒计时"}
                </button>
                <button
                  type="button"
                  onClick={() => patch({ countdowns: (draft.countdowns || []).filter((_, j) => j !== i) })}
                  className="p-1.5 text-slate-400 hover:text-red-500 flex-shrink-0"
                  title="删除该项"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={(draft.countdowns || []).length >= 12}
                onClick={() => patch({ countdowns: [...(draft.countdowns || []), { id: `cd${Date.now().toString(36)}`, title: "", date: new Date().toISOString().slice(0, 10), mode: "countdown" } as NavCountdown] })}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-rose-600 border border-rose-200 rounded-md hover:bg-rose-50 disabled:opacity-40"
              >
                <Plus size={11} /> 添加项
              </button>
              <span className="text-[11px] text-slate-400">最多 12 项；倒计时显示 D-N，正计时显示第 N 天</span>
            </div>
          </section>

          {/* ===== v1.56.0 计算器部件（照搬 FlatNas） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">计算器部件</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.calculatorEnabled ?? false}
                  onChange={(e) => patch({ calculatorEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400">小部件行内嵌计算器：加减乘除 + 百分比 / 取反 / 退格，纯本地计算。</p>
          </section>

          {/* ===== v1.56.0 每日一言部件（照搬 FlatNas，内置语录库按日期轮换） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">每日一言部件</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.quoteEnabled ?? false}
                  onChange={(e) => patch({ quoteEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400">内置 40 条精选语录按日期轮换（同一天稳定显示同一条），不依赖外部接口。</p>
          </section>

          {/* ===== v1.57.0 日历部件（照搬 FlatNas，农历/节气/节日） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">日历部件</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.calendarEnabled ?? false}
                  onChange={(e) => patch({ calendarEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              紧凑条 / 月视图两种视图；内置农历（1900–2100）、二十四节气、传统节日与公历节日。法定调休安排以官方公告为准，不做预置。
            </p>
          </section>

          {/* ===== v1.57.0 待办/备忘录部件（照搬 FlatNas，服务端落盘多端一致） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">待办 / 备忘录部件</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.todoEnabled ?? false}
                  onChange={(e) => patch({ todoEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              任务清单与随手记录，数据服务端落盘（上限 200 条）；每次改动即存 + 15 秒轮询，多端打开一致。
            </p>
          </section>
          </>)}

          {tab === "grid" && (<>
          {/* ===== v1.54.0 网格自由布局开关（#15） ===== */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-600">网格自由布局</p>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.gridEnabled ?? false}
                  onChange={(e) => patch({ gridEnabled: e.target.checked })}
                  className="accent-rose-500"
                />
                <span className="text-[12px] text-slate-500">启用</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed mt-1">
              卡片按网格坐标排布（旧配置自动迁移，无需手动整理）；编辑模式下按住卡片拖拽换位（自动吸附网格），右键卡片可调尺寸档位。
            </p>
          </section>
          </>)}

          {tab === "network" && (<>
          {/* 环境天气效果 */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <p className="text-xs font-medium text-slate-600 mb-2">环境天气效果（全部效果平铺）</p>
            {/* v1.52.5：5 种效果一次性平铺展示，不再收进下拉框 */}
            <Segmented
              value={draft.weather || "none"}
              options={WEATHER_OPTIONS}
              onChange={(v) => patch({ weather: v })}
            />
          </section>

          {/* 内外网设置 */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <p className="text-xs font-medium text-slate-600 mb-2">内外网设置（默认访问模式）</p>
            <Segmented
              value={draft.navNetworkMode || "auto"}
              options={NETWORK_OPTIONS}
              onChange={(v) => patch({ navNetworkMode: v })}
            />
            <p className="text-[11px] text-slate-400 mt-1.5">覆盖单卡自动判定；自动=按访问 IP 分区</p>
          </section>

          {/* 白昼模式 */}
          <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <p className="text-xs font-medium text-slate-600 mb-2">白昼模式</p>
            <Segmented
              value={draft.theme || "auto"}
              options={THEME_OPTIONS}
              onChange={(v) => patch({ theme: v })}
            />
          </section>
          </>)}
          </div>
        </div>

        {/* v1.64.2：「分区与分组」分类是即时落盘（面板内「保存分区与分组」），
            此时底部只留「关闭」——避免出现两个「保存」按钮，让用户以为改分区会被一起保存 */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-100">
          {tab === "zones" ? (
            <>
              {/* v1.64.2：导入书签与保存分区与分组统一收在本弹窗底栏（面板内容长，沉底找不到） */}
              {onImportBookmarks && (
                <button
                  type="button"
                  onClick={onImportBookmarks}
                  className="mr-auto px-3 py-1.5 text-sm text-fuchsia-600 border border-fuchsia-200 rounded-lg hover:bg-fuchsia-50"
                  title="从浏览器导出的 HTML 书签文件导入为分组卡片"
                >
                  📥 导入书签
                </button>
              )}
              <button
                onClick={onClose}
                className="px-4 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                关闭
              </button>
              <button
                onClick={() => zonesSaveRef.current?.()}
                className="px-4 py-1.5 text-sm text-white bg-rose-500 rounded-lg hover:bg-rose-600"
              >
                保存分区与分组
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onClose}
                className="px-4 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                取消
              </button>
              <button
                onClick={() => onSave(draft)}
                className="px-4 py-1.5 text-sm text-white bg-rose-500 rounded-lg hover:bg-rose-600"
              >
                保存
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
