/**
 * 导航仪表盘卡片墙（v1.51.0，label 分支）：渲染一个导航分组的应用卡片，
 * 点击按内外网分区解析地址后打开（复用 v1.50.36 的 zone 判定与解析器语义）。
 * 图标解析优先级：完整 URL（http(s)/data:/api/）原样 > 自定义图标库按名匹配 > 首字母色块。
 * 自包含：自行拉取 /api/custom-icons 与 /api/network-zone（失败分别回落空映射 / intranet）。
 * v1.51.7：支持分组级卡片布局/大小/间距/图标大小（参照 FlatNas）与 ext 外链直开、self 备用地址回退。
 * v1.51.11：卡片 hover 显示「✎」直达项目编辑弹窗（旧管理弹窗齿轮入口一并移除）。
 * v1.52.1：分组标题行不再渲染 ＋/齿轮（入口收敛至导航页顶栏图标条），本组件仅渲染分组与卡片。
 * v1.52.5：卡片墙一律自动换行（含水平布局），不设横向滚动条；flex-shrink-0 保持卡片固定宽度。
 * v1.52.6：弹窗内示意卡小样已移除，AppCard 仅本组件内部使用、不再导出。
 * v1.52.17：编辑态点击卡片**任意位置**直达编辑弹窗（不再只能点左上角 ✎），
 *           且编辑态点击绝不跳转链接（含右上角跳转指示图标一并隐藏）。
 * v1.52.20：竖排卡片重排版——图标区约占卡片 2/3（居中偏上），名称 + 描述钉在底部，定高 = 卡宽 × 1.25。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import { ExternalLink, Pencil } from "lucide-react";
import type { NavAppGrid, NavAppItem, NavCardStyle, NavGroup, NavIconShape, NavNetworkMode, NavZone } from "../types";
import { getNetworkZoneApi, listCustomIconsApi, listNavIconsApi } from "../api";
import { resolveNavAppUrl, type WebuiZone, type WebuiZoneMode } from "../webui-url";

/**
 * 图标字段 → 可直接作为 <img src> 的地址；空串 = 无图标（渲染首字母色块）。
 * v1.52.4：用户手填的完整 URL 最高优先；否则「图标库内以项目名称命名的图标」优先，
 * 再回落按 icon 字段（名称）查表。这样图标库新增同名图标会自动应用到已有项目。
 */
export function resolveNavIconSrc(icon: string | undefined, map: Record<string, string>, appName?: string): string {
  const v = String(icon || "").trim();
  if (/^(https?:\/\/|data:|\/api\/)/i.test(v)) return v;
  const byName = appName ? map[String(appName).trim().toLowerCase()] : "";
  if (byName) return byName;
  return v ? map[v.toLowerCase()] || "" : "";
}

/** 任意地址归一化：http(s) 原样；`:端口` → 浏览器协议+地址栏host+端口；其余 → 协议+值 */
function normalizeAny(v: string, loc: { protocol: string; hostname: string }): string {
  const s = String(v || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith(":")) return `${loc.protocol}//${loc.hostname}${s}`;
  return `${loc.protocol}//${s}`;
}

/** 解析卡片点击地址：ext=直接打开链接；self=内外网分区 + 主地址为空时回退备用地址 */
function resolveCardUrl(
  app: NavAppItem,
  mode: WebuiZoneMode,
  zone: WebuiZone,
  loc: { protocol: string; hostname: string },
): string {
  if (app.kind === "ext") return normalizeAny(app.url || "", loc);
  const primary = resolveNavAppUrl(app, mode, zone, loc);
  if (primary) return primary;
  // 自托管主地址为空 → 外网/内网备用地址按序回退
  const backups = [...(app.urlBackups || []), ...(app.lanBackups || [])].map((x) => normalizeAny(x, loc)).filter(Boolean);
  return backups[0] || "";
}

/**
 * 卡片样式预设（v1.51.9，参照 FlatNas 卡片外观）：背景/描边/阴影/透明度
 * v1.62.0：背景从卡片本体剥离到内层「背景板」，背景板尺寸可独立缩放（cardBgScale）——
 * 因此 hover 反馈统一改为 group-hover: 前缀（由卡片本体的 group 触发）。
 */
const CARD_STYLE_CLS: Record<NavCardStyle, string> = {
  solid: "bg-white/95 border border-white shadow-sm group-hover:shadow-lg",
  glass: "bg-white/25 backdrop-blur-md border border-white/40 shadow-sm group-hover:bg-white/35",
  flat: "bg-white/70 border-0 shadow-none group-hover:bg-white/85",
  outline: "bg-transparent border border-white/70 shadow-none group-hover:bg-white/10",
  transparent: "bg-transparent border-0 shadow-none group-hover:bg-white/10",
};

/** 卡片整体位移（仍作用在按钮本体，避免背景缩小时只有背景板上下浮动） */
const CARD_MOTION_CLS: Record<NavCardStyle, string> = {
  solid: "hover:-translate-y-0.5",
  glass: "",
  flat: "",
  outline: "",
  transparent: "",
};

/**
 * v1.62.1：背景板与卡片内容的固定间隔（px）。
 * 取「一个英文字符宽」= 13px 字号下约 0.5em ≈ 7px —— 文字与背景板边缘的最小呼吸距离，
 * 不随「卡片背景」滑块变化（原实现是 12px + 百分比，缩放时上下会漂到 10.4px）。
 */
const BAR_BG_GAP = 7;

/** 图标形状（v1.51.9，与 FlatNas iconShape 枚举对齐）：仅作用于背景层，图标本体不被裁切 */
const ICON_SHAPE_STYLE: Record<NavIconShape, CSSProperties> = {
  rounded: { borderRadius: 12 },
  circle: { borderRadius: "50%" },
  square: { borderRadius: 2 },
  leaf: { borderRadius: "50% 12% 50% 12%" },
  diamond: { clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)" },
  pentagon: { clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)" },
  hexagon: { clipPath: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)" },
  octagon: { clipPath: "polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)" },
  none: {},
  hidden: {},
};

/** 导出供分区设置弹窗的「实时预览」复用，保证预览与真实卡片视觉 100% 一致 */
function AppCard({
  app,
  iconMap,
  url,
  layout,
  cardSize,
  iconSize,
  cardStyle,
  iconShape,
  groupForDnd,
  draggableCard,
  onCardDragStart,
  onCardDragEnd,
  onCardDrop,
  editMode,
  onEditApp,
  onContextMenu,
  cardHeight,
  groupBg,
  hoverEffect,
  cardBgScale,
  showCardDesc,
  descOnDark,
}: {
  app: NavAppItem;
  iconMap: Record<string, string>;
  url: string;
  /** vertical=图标在上；horizontal=图标在左、文字在右 */
  layout: "vertical" | "horizontal";
  /** 卡片宽度 px（网格模式下 = 跨格宽度） */
  cardSize: number;
  /** 图标尺寸 px */
  iconSize: number;
  /** 分组卡片样式预设 */
  cardStyle: NavCardStyle;
  /** 分组图标形状 */
  iconShape: NavIconShape;
  /** 拖拽归属分组 id（全部视图下为真实分组，由 resolveGroupOf 解析） */
  groupForDnd?: string;
  /** 编辑态可拖拽（v1.51.19） */
  draggableCard?: boolean;
  onCardDragStart?: (appId: string, groupId: string) => void;
  onCardDragEnd?: () => void;
  onCardDrop?: (appId: string, groupId: string) => void;
  /** v1.52.17：编辑态点击卡片任意位置 = 编辑（不跳转链接） */
  editMode?: boolean;
  /** v1.52.17：编辑态卡片点击回调（打开 NavAppModal） */
  onEditApp?: (app: NavAppItem) => void;
  /** v1.52.19：右键卡片 → 上下文菜单（另一种网络模式打开 / 编辑 / 删除），由 NavBoard 注入 altUrl 与 altZone */
  onContextMenu?: (e: ReactMouseEvent) => void;
  /** v1.54.0 网格模式：卡片高度覆盖（跨格高度；缺省 = vertical 布局的卡宽 × 1.25） */
  cardHeight?: number;
  /** v1.55.0 组级卡片背景（照搬 FlatNas 组级背景）：卡片级自带背景优先，缺省回落组级 */
  groupBg?: { bgImage?: string; bgBlur?: number; bgMask?: number };
  /** v1.58.0 卡片悬停效果四档（照搬 FlatNas hoverEffect）：scale=缩放（默认）/lift=上浮/glow=发光/none=无 */
  hoverEffect?: "none" | "scale" | "lift" | "glow";
  /**
   * v1.62.0 卡片背景大小（%）——背景板占卡片占位的百分比，60–100，默认 100（铺满）。
   * 小于 100 时背景板按该比例向内收缩居中，卡片占位（网格/换行）不变：视觉上卡片变「小」但排版不乱。
   */
  cardBgScale?: number;
  /**
   * v1.63.0 卡片描述显隐（页面级，顶栏右上角按钮切换）：默认隐藏。
   * 开启后卡片内不再渲染描述，描述单行显示在卡片占位之外的**下方**（absolute top-full）。
   */
  showCardDesc?: boolean;
  /**
   * v1.65.1 卡片下方描述的文字配色：true = 背景偏暗 ⇒ 浅色字 + 黑色投影；
   * false = 背景偏亮 ⇒ 深色字 + 白色投影。背景亮度由 NavPage 采样后下传（见 utils/bgContrast）。
   */
  descOnDark?: boolean;
}) {
  const src = resolveNavIconSrc(app.icon, iconMap, app.name);
  // v1.52.17：编辑态点击卡片任意位置直达编辑弹窗（即使无链接也可编辑）；浏览态保持原跳转行为
  const open = () => {
    if (editMode) { onEditApp?.(app); return; }
    if (!url) return;
    window.open(url, "_blank", "noopener");
  };
  const titleColor = app.titleColor || "#334155";
  const box = iconSize;
  const inner = Math.round(iconSize * 0.74);
  // 描述（v1.51.9）：新数据用 description（卡片副标题）；旧数据无该字段时回落 remark
  const subtitle = app.description !== undefined ? app.description : app.remark || "";
  /**
   * v1.63.0 卡片下方描述：showCardDesc 开启且有点位描述时，绝对定位到卡片占位之外的正下方。
   * - top-full = 卡片 padding box 底部（= 卡片底边），mt-[3px] 留一点间距；
   * - 单行 truncate + pointer-events-none：不抢卡片点击、不换行抬高布局；
   * - 默认卡片间距 24px > 单行 15px，所以不会压到下一行卡片（间距设 0 时可能轻微重叠）。
   */
  const descBelow = showCardDesc && subtitle ? (
    <span
      className="absolute left-0 right-0 top-full mt-[3px] text-[11px] text-center truncate pointer-events-none"
      // v1.65.1：文字颜色跟随背景亮度（descOnDark=true 深底浅字，否则浅底深字），
      // 双向 text-shadow 兜住中间调/复杂壁纸，保证任意背景下都能看清
      style={{
        color: descOnDark ? "rgba(255,255,255,0.95)" : "#475569",
        textShadow: descOnDark
          ? "0 1px 3px rgba(0,0,0,0.75), 0 0 6px rgba(0,0,0,0.35)"
          : "0 1px 3px rgba(255,255,255,0.75), 0 0 6px rgba(255,255,255,0.45)",
      }}
      aria-hidden="true"
    >
      {subtitle}
    </span>
  ) : null;
  // 悬浮提示：第一行名称、第二行描述（长名称被截断时悬浮显示完整名+描述）；不再显示链接与备注（v1.51.19）
  const hoverTitle = `${app.name}${app.description ? "\n" + app.description : ""}`;
  const styleCls = CARD_STYLE_CLS[cardStyle] || CARD_STYLE_CLS.solid;
  const motionCls = CARD_MOTION_CLS[cardStyle] || "";
  // v1.62.0 卡片背景板尺寸：60–100（%），100 = 铺满卡片占位（与原视觉完全一致）
  const bgScale = Math.min(100, Math.max(60, Math.round(cardBgScale ?? 100)));
  // v1.62.1 水平卡片高度由内容撑开（无法在 CSS 期算 px），此分支仍按百分比收缩；
  // 竖排分支改用 px 精确值（卡宽/卡高均已知），间隔恒定 = BAR_BG_GAP
  const bgInset = (100 - bgScale) / 2;
  // v1.58.0 悬停效果四档（照搬 FlatNas GridPanel：scale-105 / -translate-y-1 / 0_0_15px 紫光晕 / 无）
  const hoverCls =
    hoverEffect === "none" ? ""
      : hoverEffect === "lift" ? "hover:-translate-y-1 hover:shadow-lg"
        : hoverEffect === "glow" ? "hover:shadow-[0_0_15px_rgba(168,85,247,0.5)]"
          : "hover:scale-105 active:scale-95";
  const shapeHidden = iconShape === "hidden";
  // 默认 rounded 且已有图标时保持透明（与 v1.51.8 视觉一致）；其他形状给淡底让轮廓可见
  const shapeBg =
    shapeHidden || iconShape === "none"
      ? undefined
      : iconShape === "rounded"
        ? app.iconColor && !src
          ? app.iconColor
          : undefined
        : app.iconColor || "rgba(255,255,255,0.75)";

  const iconBlock = shapeHidden ? null : (
    <span
      className="relative flex items-center justify-center flex-shrink-0"
      style={{ width: box, height: box }}
    >
      {shapeBg && (
        <span
          className="absolute inset-0"
          style={{ background: shapeBg, ...(ICON_SHAPE_STYLE[iconShape] || {}) }}
          aria-hidden="true"
        />
      )}
      {src ? (
        <img src={src} alt={app.name} style={{ width: inner, height: inner }} className="relative object-contain" draggable={false} />
      ) : (
        <span className="relative font-bold text-white" style={{ fontSize: Math.round(iconSize * 0.4) }}>
          {(app.name || "?").slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );

  // ===== v1.54.0 iframe 网页嵌入卡片（#14，照搬 FlatNas）：竖排布局的图标区替换为 <iframe sandbox>；
  // 编辑态不渲染 iframe（防拖拽/点击被页面吞掉 + 性能），显示图标占位。任意 http(s) URL + sandbox 属性。
  const embedActive = !!app.embed && !!url && !editMode && layout === "vertical";
  const embedFrame = embedActive ? (
    <span className="flex-1 min-h-0 w-full flex">
      <iframe
        src={url}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        title={app.name}
        className="w-full h-full rounded-lg bg-white border-0"
        loading="lazy"
      />
    </span>
  ) : null;

  // ===== v1.54.0 卡片自定义背景（#19）：背景图层（模糊）+ 黑色遮罩浓度层；内容层 relative 置于其上
  // v1.55.0 组级背景：卡片级自带背景优先，缺省回落组级配置（blur/mask 取所属层的值）
  const effBgImage = app.bgImage || groupBg?.bgImage || "";
  const effBgBlur = app.bgImage ? (app.bgBlur ?? 0) : (groupBg?.bgBlur ?? 0);
  const effBgMask = app.bgImage ? (app.bgMask ?? 0) : (groupBg?.bgMask ?? 0);
  const hasCardBg = !!effBgImage;
  const bgMaskPct = Math.min(90, Math.max(0, effBgMask));

  // ===== v1.62.0 卡片背景板：承载底色 / 描边 / 阴影 / 自定义背景图，尺寸独立于卡片占位 =====
  // v1.62.1：间隔改 px 精确计算。原用百分比时 padding 以「宽度」为基准、背景板上下 inset 以「高度」
  // 为基准，两者基准不同 ⇒ 上下间隔随缩放缩水 0.8~1.6px（60% 时降到 10.4px）。改 px 后
  // 「背景板 → 内容」间隔恒为 BAR_BG_GAP（= 一个英文字符宽），不再随缩放漂移。
  // insetX/insetY 由调用方按实际卡宽/卡高算好传入（竖排两个维度均已知）。
  const renderBgBoard = (insetX: string, insetY: string) => (
    <span
      className={`nav-card-bg absolute pointer-events-none rounded-2xl overflow-hidden ${styleCls}`}
      style={{ top: insetY, bottom: insetY, left: insetX, right: insetX }}
      aria-hidden="true"
    >
      {hasCardBg && (
        <>
          <span
            className="absolute inset-0"
            style={{ backgroundImage: `url("${effBgImage}")`, backgroundSize: "cover", backgroundPosition: "center", filter: effBgBlur > 0 ? `blur(${effBgBlur}px)` : undefined }}
          />
          {bgMaskPct > 0 && <span className="absolute inset-0" style={{ background: `rgba(0,0,0,${bgMaskPct / 100})` }} />}
        </>
      )}
    </span>
  );
  const bgRatio = bgScale / 100;

  if (layout === "horizontal") {
    return (
      <button
        onClick={open}
        disabled={editMode ? false : !url}
        title={hoverTitle}
        draggable={draggableCard}
        onContextMenu={onContextMenu}
        onDragStart={(e) => { if (onCardDragStart) { e.stopPropagation(); onCardDragStart(app.id, groupForDnd || ""); } }}
        onDragEnd={() => onCardDragEnd?.()}
        className={`nav-card group relative flex items-center gap-3 px-4 py-3 rounded-2xl ${motionCls} ${hoverCls} ${editMode ? "ring-2 ring-blue-400/50 cursor-move" : ""} transition-all disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0`}
        style={{ width: cardSize + 56, padding: bgInset > 0 ? `calc(12px + ${bgInset}%) calc(16px + ${bgInset}%)` : undefined }}
      >
      {renderBgBoard(`${bgInset}%`, `${bgInset}%`)}
        {iconBlock}
        <div className="min-w-0 flex-1 relative">
          <div className="text-[13px] font-medium truncate" style={{ color: titleColor }}>{app.name}</div>
          {/* v1.64.1：卡片内不再保留描述占位（原 15px 空行）——卡片高度回落到内容自适应，
              描述只在卡片下方那一层（descBelow）显示 */}
        </div>
        {!editMode && url && (
          <ExternalLink size={12} className="absolute top-2 right-2 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
        {descBelow}
      </button>
    );
  }

  // v1.52.20：竖排卡片定高 = 卡宽 × 1.25；图标区占卡片约 2/3（flex-1 居中），
  // 名称 + 描述钉在底部 ⇒ 图标视觉中心位于卡片中心偏上，比例合理美观
  // v1.54.0 网格模式：cardHeight 覆盖（跨格高度）
  // v1.62.0：竖排卡高对齐 FlatNas (128/120 ≈ 1.067)；原 1.25 偏瘦长
  // v1.62.1：背景板与内容间隔改 px 精确值——背景板按 bgRatio 等比收缩，四边 inset 由卡宽/卡高
  // 直接算出；内容 padding = BAR_BG_GAP + 同量 inset ⇒ 间隔恒为 BAR_BG_GAP（不随缩放漂移）
  const cardH = cardHeight ?? Math.round(cardSize * 1.067);
  const bgInsetX = Math.round((cardSize * (1 - bgRatio)) / 2);
  const bgInsetY = Math.round((cardH * (1 - bgRatio)) / 2);
  return (
      <button
        onClick={open}
        disabled={editMode ? false : !url}
        title={hoverTitle}
        draggable={draggableCard}
        onContextMenu={onContextMenu}
        onDragStart={(e) => { if (onCardDragStart) { e.stopPropagation(); onCardDragStart(app.id, groupForDnd || ""); } }}
        onDragEnd={() => onCardDragEnd?.()}
        className={`nav-card group relative flex flex-col items-center p-3 rounded-2xl ${motionCls} ${hoverCls} ${editMode ? "ring-2 ring-blue-400/50 cursor-move" : ""} transition-all disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0`}
      style={{ width: cardSize, height: cardH, padding: `${BAR_BG_GAP + bgInsetY}px ${BAR_BG_GAP + bgInsetX}px` }}
    >
      {renderBgBoard(`${bgInsetX}px`, `${bgInsetY}px`)}
      {/* 图标区：占据名称之上的全部剩余空间（约卡片 2/3），图标在其中水平垂直居中；
          v1.54.0 iframe 卡片（#14）：图标区替换为 <iframe sandbox> 网页嵌入 */}
      <span className="flex-1 min-h-0 w-full flex items-center justify-center relative">
        {embedFrame || iconBlock}
      </span>
      <span className="text-[13px] font-medium truncate w-full text-center relative" style={{ color: titleColor }}>{app.name}</span>
      {/* v1.64.1：卡片内描述占位（原 15px 空行）已移除 —— 名称直接贴卡片底部内边距，
          图标区（flex-1）吃掉释放的高度；描述只在卡片下方的 descBelow 层显示 */}
      {!editMode && url && (
        <ExternalLink
          size={12}
          className="absolute top-2 right-2 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity"
        />
      )}
      {descBelow}
    </button>
  );
}

export function NavBoard({
  group,
  zoneCfg,
  zoneTag,
  isFirstGroup,
  iconMap,
  editMode,
  dragActive,
  onEditApp,
  navNetworkMode,
  resolveGroupOf,
  onCardDragStart,
  onCardDragEnd,
  onCardDrop,
  onAppContextMenu,
  gridEnabled,
  onGridMove,
  hoverEffect,
  showCardDesc,
  descOnDark,
}: {
  group: NavGroup;
  /** 所属分区（v1.52.3 起外观配置上移到分区级，卡片墙统一取父分区外观） */
  zoneCfg?: NavZone;
  /** 是否为所属分区的第一个分组（v1.52.4：首组距分区的间距只作用于它） */
  isFirstGroup?: boolean;
  /** 「全部」视图下显示所属分区名（普通分区视图不传，分区名仅作顶部 tab） */
  zoneTag?: string;
  iconMap: Record<string, string>;
  /** 编辑模式（v1.51.18，由导航页「编辑」按钮切换）：仅此态下渲染卡片 ✎ 编辑入口 */
  editMode?: boolean;
  /** 编辑态且正在拖拽卡片（v1.52.8：空分组 / 卡片墙空白处也作为放置目标）；
   *  v1.52.10：导航页全分区下传，「全部」视图下其他分区的分组也可作为落点 */
  dragActive?: boolean;
  /** 编辑单个项目（v1.51.11）：由 NavPage 打开独立 NavAppModal */
  onEditApp: (app: NavAppItem) => void;
  /** 内外网默认访问模式（v1.51.8，由导航页「页面设置」下传）：覆盖单卡自动判定 */
  navNetworkMode?: NavNetworkMode;
  /** 「全部」视图下，按 appId 解析其真实归属分组（v1.51.19） */
  resolveGroupOf?: (appId: string) => string | undefined;
  /** 编辑态拖拽：卡片开始拖动（v1.51.19） */
  onCardDragStart?: (appId: string, groupId: string) => void;
  /** 编辑态拖拽：卡片拖动结束（v1.51.19） */
  onCardDragEnd?: () => void;
  /** 编辑态拖拽：卡片落到另一卡片前（v1.51.19） */
  onCardDrop?: (appId: string, groupId: string) => void;
  /** v1.52.19：右键卡片 → 上下文菜单（另一种网络模式打开 / 编辑 / 删除）。
   *  altUrl = 按「与当前生效分区相反」解析出的地址；altZone = 该地址所属分区（菜单第一项文案用）。 */
  onAppContextMenu?: (app: NavAppItem, altUrl: string, altZone: WebuiZone, e: ReactMouseEvent) => void;
  /** 网格排布（v1.54.0 logic，v1.65.2 起由 src/lib/nav-grid 常量恒开、设置页不再暴露）：true 时分组渲染为网格画布 */
  gridEnabled?: boolean;
  /** v1.54.0 网格拖拽落位回调（编辑态鼠标拖拽松手时触发；NavPage 落盘 app.grid） */
  onGridMove?: (appId: string, groupId: string, grid: NavAppGrid) => void;
  /** v1.58.0 卡片悬停效果四档（页面设置下传，FlatNas hoverEffect） */
  hoverEffect?: "none" | "scale" | "lift" | "glow";
  /** v1.63.0 卡片描述显隐（页面设置/顶栏按钮下传）：true = 描述单行显示在卡片下方 */
  showCardDesc?: boolean;
  /** v1.65.1 卡片下方描述文字配色（true = 背景偏暗 ⇒ 浅色字），由 NavPage 采样背景亮度后下传 */
  descOnDark?: boolean;
}) {
  const [zone, setZone] = useState<WebuiZone>("intranet");
  useEffect(() => {
    let alive = true;
    getNetworkZoneApi()
      .then((r) => alive && setZone(r.zone))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const apps = group.apps || [];
  // navNetworkMode：auto=按访问 IP 自动分区；lan=强制内网；wan=强制外网
  const mode: WebuiZoneMode =
    navNetworkMode === "lan" ? "intranet" : navNetworkMode === "wan" ? "internet" : "auto";
  // v1.52.3：外观配置统一取父分区（分区级）；分组不再携带任何外观字段
  const layout = zoneCfg?.cardLayout || "vertical";
  const cardSize = zoneCfg?.cardSize || 120;
  const gridGap = zoneCfg?.gridGap ?? 24;
  const iconSize = zoneCfg?.iconSize || 48; // v1.61.0：对齐 FlatNas appConfig.iconSize=48（原 80 偏大）
  // v1.51.9：分组卡片样式 / 图标形状（参照 FlatNas），缺省回落与 v1.51.8 视觉一致
  const cardStyle: NavCardStyle = zoneCfg?.cardStyle || "solid";
  const iconShape: NavIconShape = zoneCfg?.iconShape || "rounded";
  // v1.62.0：卡片背景板大小（%，60–100，默认 100 = 铺满）；不影响卡片占位与网格
  const cardBgScale = zoneCfg?.cardBgScale ?? 100;

  // ===== v1.61.0 照搬 FlatNas getLayoutConfig：无背景模式整体收缩 0.6 =====
  // FlatNas 语义：showCardBackground=false（等价本项目的 transparent / outline 样式）时，
  // 卡片宽高与间距一律 ×0.6，图标保持设定值不被缩小 —— 这样「无背景」才会真正变成紧凑图标墙，
  // 而不是「120×150 的大空盒子只放一个小图标」。此前缺这一步，所以切到无背景后布局观感没变化。
  const isNoBg = cardStyle === "transparent" || cardStyle === "outline";
  const modeScale = isNoBg ? 0.6 : 1;
  // 间距：无背景时 ×0.6（下限 4）
  const effGap = isNoBg ? Math.max(4, Math.round(gridGap * 0.6)) : gridGap;
  // 图标：无背景 + 竖排 → 用设定值原样（FlatNas v_icon = customIconSize）；其余按 0.6 缩放
  const effIconSize = isNoBg && layout === "vertical" ? iconSize : Math.round(iconSize * modeScale);
  // 卡宽：基础 120 × 缩放；无背景竖排保证能装下图标 + 8px 余量
  let effCardSize = Math.round(cardSize * modeScale);
  if (isNoBg && layout === "vertical") effCardSize = Math.max(effCardSize, effIconSize + 8);
  // 卡高：FlatNas 竖排 v_h/v_w = 128/120 ≈ 1.067（本项目原为 1.25 偏瘦长）
  let effCardH = Math.round(effCardSize * 1.067);
  // 无背景竖排：卡高至少容纳 图标 + 32px 文字区
  if (isNoBg && layout === "vertical") effCardH = Math.max(effCardH, effIconSize + 32);
  const loc = { protocol: window.location.protocol, hostname: window.location.hostname };
  const urls = useMemo(() => apps.map((a) => resolveCardUrl(a, mode, zone, loc)), [apps, mode, zone, loc.protocol, loc.hostname]);
  // v1.52.19：右键「另一种网络模式访问」——生效分区 = 强制模式优先（lan/wan），auto 时按服务端判定；
  // altUrl 按相反分区强制解析（ext 外链卡两种模式同地址，天然兼容）
  const effectiveZone: WebuiZone = mode === "intranet" ? "intranet" : mode === "internet" ? "internet" : zone;
  const altZone: WebuiZone = effectiveZone === "intranet" ? "internet" : "intranet";
  const altUrls = useMemo(
    () => apps.map((a) => resolveCardUrl(a, altZone, altZone, loc)),
    [apps, altZone, loc.protocol, loc.hostname],
  );
  // v1.52.4：分区级间距——首组距分区 / 标题与卡片上间距 / 卡片与下一组下间距
  const firstGap = zoneCfg?.zoneFirstGroupGap ?? 20;
  const titleGap = zoneCfg?.groupCardGapTop ?? 20;
  const bottomGap = zoneCfg?.groupCardGapBottom ?? 32;

  // ===== v1.54.0 网格自由布局（#15，照搬 Infinity/FlatNas） =====
  // 格子尺寸：宽 = 卡宽 + 间距，高 = 竖排卡高 + 间距；列数固定 6（自动迁移按序填充）
  const cellW = effCardSize + effGap;
  const cellH = effCardH + effGap;
  const GRID_COLS = 6;
  // 坐标解析：显式 grid 优先；缺省按组内序号自动分配（兼容迁移旧流式数据，零配置直接可用）
  const gridCoords = useMemo(() => {
    const m = new Map<string, NavAppGrid>();
    apps.forEach((a, i) => {
      const g = a.grid;
      // v1.57.0：x/w 支持半格步进（0.5 的倍数），y/h 仍为整数格
      const okHalf = (v: number) => Number.isInteger(v * 2);
      if (g && Number.isFinite(g.x) && Number.isFinite(g.y) && g.x >= 0 && g.y >= 0 && g.w >= 0.5 && g.h >= 1 && okHalf(g.x) && okHalf(g.w)) m.set(a.id, g);
      else m.set(a.id, { x: i % GRID_COLS, y: Math.floor(i / GRID_COLS), w: a.embed ? 2 : 1, h: a.embed ? 2 : 1 });
    });
    return m;
  }, [apps]);

  // 编辑态鼠标拖拽（网格吸附）：mousedown 记录起点 → mousemove 累计格数偏移 → mouseup 提交落位
  const [gridDrag, setGridDrag] = useState<{ appId: string; startX: number; startY: number; orig: NavAppGrid; dx: number; dy: number } | null>(null);
  const gridDragMoved = useRef(false);
  useEffect(() => {
    if (!gridDrag) return;
    const onMove = (e: MouseEvent) => {
      // v1.57.0：横向半格吸附（0.5 格步进），纵向仍整格
      const dx = Math.round((e.clientX - gridDrag.startX) / (cellW / 2)) / 2;
      const dy = Math.round((e.clientY - gridDrag.startY) / cellH);
      if (dx !== gridDrag.dx || dy !== gridDrag.dy) {
        gridDragMoved.current = true;
        setGridDrag((s) => (s ? { ...s, dx, dy } : s));
      }
    };
    const onUp = () => {
      const { appId, orig, dx, dy } = gridDrag;
      const nx = Math.max(0, orig.x + dx);
      const ny = Math.max(0, orig.y + dy);
      if (nx !== orig.x || ny !== orig.y) onGridMove?.(appId, group.id, { ...orig, x: nx, y: ny });
      setGridDrag(null);
      // 拖拽后抑制随之触发的 click（防误开编辑弹窗），下一宏任务恢复
      window.setTimeout(() => { gridDragMoved.current = false; }, 0);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [gridDrag, cellW, cellH, group.id, onGridMove]);

  const startGridDrag = (appId: string, e: ReactMouseEvent) => {
    const orig = gridCoords.get(appId);
    if (!orig || !onGridMove) return;
    gridDragMoved.current = false;
    e.preventDefault();
    e.stopPropagation();
    setGridDrag({ appId, startX: e.clientX, startY: e.clientY, orig, dx: 0, dy: 0 });
  };

  // ===== v1.55.0 组级增强（照搬 FlatNas GroupSettingsModal）=====
  // 组级卡片背景：组内所有卡片缺省回落组级配置（卡片级自带背景优先）
  const groupBg = { bgImage: group.bgImage, bgBlur: group.bgBlur, bgMask: group.bgMask };
  // 自动隐藏标题：非编辑态悬停分组区域才显示组名（编辑态恒显，保证可操作）
  const hideTitle = !editMode && group.autoHideTitle === true;

  return (
    <div
      className="group/gsec w-full"
      style={{ paddingTop: isFirstGroup ? firstGap : 0, paddingBottom: bottomGap }}
      onDragOver={dragActive ? (e) => e.preventDefault() : undefined}
      onDrop={
        dragActive
          ? (e) => {
              e.preventDefault();
              // 落在卡片上时由卡片包裹 stopPropagation 处理「插到该卡前」；
              // 其余位置（空分组占位区 / 卡片墙空白处 / 标题行）统一追加到该分组末尾。
              onCardDrop?.("", group.id);
            }
          : undefined
      }
    >
      {/* 分组标题行（v1.52.1：仅标题，＋/齿轮已收敛至导航页顶栏图标条）；v1.55.0 标题颜色 + 自动隐藏 */}
      <div
        className={`flex items-center justify-between transition-opacity duration-200 ${hideTitle ? "opacity-0 group-hover/gsec:opacity-100" : ""}`}
        style={{
          marginBottom: titleGap,
          // v1.61.1：网格模式下标题与卡片画布同宽并居中 —— 否则卡片居中、标题仍贴左边缘，二者错位
          ...(gridEnabled ? { width: GRID_COLS * cellW, marginLeft: "auto", marginRight: "auto" } : {}),
        }}
      >
        <h2
          className="text-xl font-bold text-white drop-shadow-sm flex items-baseline gap-2"
          style={{ color: group.titleColor || undefined }}
        >
          {group.name}
          {zoneTag && <span className="text-[12px] font-normal text-white/60">· {zoneTag}</span>}
        </h2>
      </div>
      {apps.length === 0 ? (
        // v1.52.11：空分组常态完全空白（无 ＋ / 无文案 / 无虚线框），仅保留放置区；
        // 拖拽悬停时才临时出现虚线高亮 + 「松手放到该分组」提示（不回退 v1.52.8 空分组可拖入）
        <div
          className={`rounded-2xl transition-all ${
            dragActive
              ? "flex items-center justify-center py-10 border-2 border-dashed border-fuchsia-300 bg-white/25 text-white ring-2 ring-fuchsia-400/70"
              : "py-2"
          }`}
        >
          {dragActive && <p className="text-sm">松手放到该分组</p>}
        </div>
      ) : gridEnabled ? (
        // ===== v1.54.0 网格自由布局画布（#15）：卡片绝对定位 + 编辑态鼠标拖拽吸附；
        // 分组保留为可视框（标题即框名）；跨组移动走右键「移动到分组」或编辑弹窗换组
        // v1.61.1：网格内容整体水平居中 —— 原实现绝对定位从 left:0 起排，卡片墙恒贴左边缘。
        // 外层 flex 居中、内层宽度固定为 列数 × 格宽；子项坐标仍相对内层，拖拽换算与落格逻辑不受影响。
        <div className="flex justify-center">
        {/* v1.61.1：内层固定列宽容器，绝对定位子项坐标系不变 */}
        <div
          className="relative"
          style={{ width: GRID_COLS * cellW, height: Math.max(...[...gridCoords.values()].map((c) => c.y + c.h)) * cellH }}
        >
          {apps.map((a, i) => {
            const c = gridCoords.get(a.id)!;
            const dragging = gridDrag?.appId === a.id;
            const gx = Math.max(0, c.x + (dragging ? gridDrag!.dx : 0));
            const gy = Math.max(0, c.y + (dragging ? gridDrag!.dy : 0));
            return (
              <div
                key={a.id}
                className="absolute"
                style={{
                  left: gx * cellW,
                  top: gy * cellH,
                  width: c.w * cellW - effGap,
                  height: c.h * cellH - effGap,
                  zIndex: dragging ? 30 : 1,
                  transition: dragging ? "none" : "left 150ms ease, top 150ms ease",
                  opacity: dragging ? 0.9 : 1,
                }}
                onMouseDown={editMode ? (e) => startGridDrag(a.id, e) : undefined}
                onClickCapture={(e) => { if (gridDragMoved.current) { e.preventDefault(); e.stopPropagation(); } }}
                onContextMenu={(e) => onAppContextMenu?.(a, altUrls[i], altZone, e)}
              >
                <AppCard
                  app={a}
                  iconMap={iconMap}
                  url={urls[i]}
                  layout={layout}
                  cardSize={c.w * cellW - effGap}
                  cardHeight={c.h * cellH - effGap}
                  iconSize={effIconSize}
                  cardStyle={cardStyle}
                  iconShape={iconShape}
                  groupBg={groupBg}
                  hoverEffect={hoverEffect}
                  cardBgScale={cardBgScale}
                  showCardDesc={showCardDesc}
                  descOnDark={descOnDark}
                  editMode={!!editMode}
                  onEditApp={onEditApp}
                />
                {editMode && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => onEditApp(a)}
                    title={`编辑「${a.name}」`}
                    className="absolute top-1.5 left-1.5 z-10 w-6 h-6 rounded-full bg-white/90 text-fuchsia-600 flex items-center justify-center shadow-sm"
                  >
                    <Pencil size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        </div>
      ) : (
        // v1.54.1：卡片墙水平居中（默认白色纯色页面上图标不再靠左，整行换行后也居中）
        <div className="flex flex-wrap items-start justify-center" style={{ gap: effGap }}>
          {apps.map((a, i) => {
            // 全部视图下卡片归属真实分组（由 resolveGroupOf 解析），用于拖拽跨组
            const cardGroupId = resolveGroupOf?.(a.id) || group.id;
            return (
            <div
              key={a.id}
              className="relative group/card"
              onDragOver={dragActive ? (e) => e.preventDefault() : undefined}
              onDrop={dragActive ? (e) => { e.preventDefault(); e.stopPropagation(); onCardDrop?.(a.id, cardGroupId); } : undefined}
            >
              <AppCard
                app={a}
                iconMap={iconMap}
                url={urls[i]}
                layout={layout}
                cardSize={effCardSize}
                iconSize={effIconSize}
                cardStyle={cardStyle}
                iconShape={iconShape}
                groupBg={groupBg}
                cardBgScale={cardBgScale}
                showCardDesc={showCardDesc}
                descOnDark={descOnDark}
                groupForDnd={cardGroupId}
                draggableCard={!!editMode && !!onCardDragStart}
                onCardDragStart={onCardDragStart}
                onCardDragEnd={onCardDragEnd}
                onCardDrop={onCardDrop}
                editMode={!!editMode}
                onEditApp={onEditApp}
                onContextMenu={(e) => onAppContextMenu?.(a, altUrls[i], altZone, e)}
              />
              {/* 编辑按钮是卡片 <button> 的兄弟节点，绝不嵌套（保留 disabled={!url} 语义）。
                  v1.51.18：仅 editMode 态渲染，且常显（opacity-100）以提示可编辑。
                  v1.52.17：卡片本体的点击在编辑态也直达编辑弹窗，✎ 按钮保留作为显式入口。 */}
              {editMode && (
                <button
                  type="button"
                  onClick={() => onEditApp(a)}
                  title={`编辑「${a.name}」`}
                  className="absolute top-1.5 left-1.5 z-10 w-6 h-6 rounded-full bg-white/90 text-fuchsia-600 flex items-center justify-center shadow-sm opacity-100 transition-opacity"
                >
                  <Pencil size={12} />
                </button>
              )}
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
}

/** 便捷 hook：合并导航专属图标库（同名优先）与 Docker 自定义图标库（兜底）。
 * v1.53.3：返回 [map, refresh]——映射不再是挂载时一次性快照，调用 refresh() 立即重拉，
 * 供「添加/编辑项目弹窗打开时」与「上传/下载图标成功后」刷新，新图标马上参与自动匹配。 */
export function useNavIconMap(): [Record<string, string>, () => void] {
  const [map, setMap] = useState<Record<string, string>>({});
  const seq = useRef(0);
  const refresh = useCallback(() => {
    const id = ++seq.current;
    Promise.all([
      listCustomIconsApi().catch(() => null),
      listNavIconsApi().catch(() => null),
    ]).then(([custom, nav]) => {
      if (seq.current !== id) return; // 已有更新的请求，丢弃过期结果
      setMap({ ...(custom?.map || {}), ...(nav?.map || {}) });
    });
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return [map, refresh];
}
