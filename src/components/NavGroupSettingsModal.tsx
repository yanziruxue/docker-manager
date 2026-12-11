/**
 * 导航页「分区 / 分组设置」弹窗（v1.52.0 三级结构；v1.52.3 改为左右分区布局）：
 *  - 左侧分上下：左上=分区列表（分区名右侧 ✎ 改名 / 🗑 删除），左下=当前分区下的分组列表（分组名右侧 ✎ 改名 / 🗑 删除）；
 *  - 右侧=该分区的外观配置（卡片布局 / 间距 / 大小 / 图标大小 / 卡片样式 / 图标形状）；
 *  - 分组仅为分类容器（v1.52.3），外观统一在分区级配置，该分区下所有分组共享。
 * v1.52.6：移除弹窗内的示意卡小样；标题栏改为可拖动，拖开后直接观察导航页实时效果。
 * v1.52.12：右侧新增「应用到其他分区」按钮，把当前分区的外观配置复制到其他分区。
 * v1.52.13：按钮改为下拉菜单——列出其他分区（选中即应用到该分区），最下方固定「全部分区」。
 * v1.52.9：新建分区自动带一个与分区同名的默认分组；分区下至少保留一个分组（禁止删最后一组）。
 * v1.55.0：照搬 FlatNas 分组设置——右侧配置按段落分区（📐 布局与间距 / 🎨 卡片样式 / 🔷 图标形状 /
 * 👥 分组设置）；「已自定义」徽章 + 重置为全局默认；组级设置（标题颜色 / 自动隐藏标题 / 组级卡片背景）。
 * v1.55.1：「新建分区」「新建分组」改为两个独立输入弹窗（预填默认名，防误关 + Esc 可关 + Enter 提交），
 * 创建后不再自动进入内联改名。
 * 草稿仍经 onPreview 上抛给背景页实时渲染，仅 onSave(zones) 整体落盘。
 */
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ArrowDown, ArrowUp, CopyPlus, Move, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { NavCardStyle, NavGroup, NavIconShape, NavZone } from "../types";
import { useEscapeClose } from "../hooks/useEscapeClose";

/** 随机 id（与项目弹窗同风格：时间戳 36 进制 + 随机尾） */
function genId(): string {
  return `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** 卡片样式预设（参照 FlatNas 卡片外观：背景色/透明度/背景显示状态/圆角） */
const CARD_STYLE_OPTIONS: { value: NavCardStyle; label: string }[] = [
  { value: "solid", label: "实色" },
  { value: "glass", label: "玻璃" },
  { value: "flat", label: "扁平" },
  { value: "outline", label: "描边" },
  { value: "transparent", label: "透明" },
];

/** 图标形状（与 FlatNas iconShape 枚举对齐） */
const ICON_SHAPE_OPTIONS: { value: NavIconShape; label: string }[] = [
  { value: "rounded", label: "圆角矩形" },
  { value: "circle", label: "圆形" },
  { value: "square", label: "方形" },
  { value: "leaf", label: "叶形" },
  { value: "diamond", label: "菱形" },
  { value: "pentagon", label: "五边形" },
  { value: "hexagon", label: "六边形" },
  { value: "octagon", label: "八边形" },
  { value: "none", label: "无形状（图标原样）" },
  { value: "hidden", label: "不使用图标" },
];

/** 分区级外观默认值（v1.52.3 起外观归属分区；v1.61.0 尺寸对齐 FlatNas appConfig） */
const DEFAULT_APPEARANCE = {
  cardLayout: "vertical" as const,
  cardSize: 120,
  gridGap: 24,
  // v1.61.0：对齐 FlatNas —— 图标 = 卡片 × 0.4（120 → 48），卡片高 = 卡宽 × 1.067
  iconSize: 48,
  // v1.62.0：卡片背景板占卡片占位的百分比（100 = 铺满，与改造前一致）
  cardBgScale: 100,
  cardStyle: "solid" as NavCardStyle,
  iconShape: "rounded" as NavIconShape,
  // v1.52.4：分区级间距（与改动前视觉一致：标签条 20 / 标题下 20 / 组间 32）
  zoneFirstGroupGap: 20,
  groupCardGapTop: 20,
  groupCardGapBottom: 32,
};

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
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-2.5 py-1 text-[12px] rounded-md border ${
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

function SliderRow({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[12px] text-slate-500 w-20 flex-shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-rose-500"
      />
      <span className="text-[11px] text-slate-500 w-12 text-right">{value}{unit}</span>
    </div>
  );
}

/** 内联改名：点击 ✎ 后名字变为输入框，自动聚焦；回车/失焦提交，Esc 取消 */
function InlineEdit({
  value,
  onCommit,
  className,
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      autoFocus
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => onCommit(v.trim() || value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        // v1.53.4：内联改名时 Esc 只还原输入，不冒泡到全局 Esc 栈关闭整个弹窗
        else if (e.key === "Escape") { e.stopPropagation(); setV(value); }
      }}
      className={className}
    />
  );
}

/**
 * 分区与分组设置面板（v1.64.2）。
 *
 * 原为独立弹窗 `NavGroupSettingsModal`，v1.64.2 起融入「导航页设置 → 分区与分组」分类：
 * `embedded` 为 true 时**不渲染遮罩 / 标题栏 / 拖动**，左右两栏改为纵向堆叠（外层弹窗已是
 * 「分类侧栏 + 内容区」，再嵌一层侧栏会挤成三层）；
 * `embedded` 缺省 false 时保持原独立弹窗形态（遮罩 + 可拖动标题栏 + 左右两栏），
 * 供单页入口或未来复用。
 */
export function NavZoneGroupSettingsPanel({
  zones,
  initialGroupId,
  initialZoneId,
  onSave,
  onPreview,
  onImportBookmarks,
  onClose,
  embedded = false,
  saveRef,
  view = "all",
}: {
  /** 导航分区（v1.52.0）：分区 → 分组 → 卡片三级 */
  zones: NavZone[];
  /** 默认聚焦的分组（由某分组齿轮打开时传入，自动定位其父分区） */
  initialGroupId?: string;
  /** 默认选中的分区（v1.52.1：顶栏入口 = 设置当前分区；无 initialGroupId 时生效） */
  initialZoneId?: string;
  onSave: (zones: NavZone[]) => void;
  onClose?: () => void;
  /** v1.52.5：草稿实时上抛给导航页预览；null = 撤销预览（取消/关闭恢复原状） */
  onPreview: (zones: NavZone[] | null) => void;
  /**
   * v1.64.0：浏览器书签导入入口。
   * 左侧竖栏移除后「导入书签」失去入口，移到本面板底部（会先关闭面板再开导入弹窗）。
   */
  onImportBookmarks?: () => void;
  /** v1.64.2：true = 内嵌到「导航页设置」内容区（无遮罩/标题栏/拖动，两栏纵向堆叠） */
  embedded?: boolean;
  /**
   * v1.64.2：保存动作外露——内嵌时面板内容很长（分区/分组/外观三段），
   * 保存按钮固定在**外层弹窗底栏**（与「关闭」并排）比沉在滚动区末尾更好找。
   * 每次渲染把「当前草稿的保存函数」写入该 ref，外层按钮直接调用。
   */
  saveRef?: React.MutableRefObject<(() => void) | null>;
  /**
   * v1.65.8：子页视图（仅内嵌形态使用；独立弹窗恒 "all" 保持原样）——
   * - "all"：分区列表 + 分组列表 + 分区外观 + 组级设置（原样）
   * - "zones"：只显示「分区列表 + 分区外观」（分组子页拆走）
   * - "groups"：只显示「分组列表 + 组级设置」，并在顶部补分区选择条（分区子页拆走）
   */
  view?: "all" | "zones" | "groups";
}) {
  const [draft, setDraft] = useState<NavZone[]>(() =>
    (zones || []).map((z) => {
      const groups: NavGroup[] = (z.groups || []).map((g) => ({ ...g, apps: [...(g.apps || [])] }));
      // v1.52.9：分区下至少一个分组——旧数据缺组时补一个与分区同名的默认分组
      if (groups.length === 0) groups.push({ id: genId(), name: z.name, apps: [] });
      return { ...z, groups };
    }),
  );
  // v1.52.5 事务性预览：保存则保留预览直到真实数据落盘，取消/关闭立即撤销 → 页面恢复
  const committed = useRef(false);
  useEffect(() => {
    onPreview(draft);
  }, [draft, onPreview]);
  useEffect(() => () => {
    if (!committed.current) onPreview(null);
  }, [onPreview]);

  // v1.52.6：标题栏可拖动——把弹窗挪开即可观察导航页（草稿实时渲染）的真实效果。
  // 采用 transform 偏移而非 absolute 定位，保持遮罩居中布局与响应式尺寸不变。
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    startX: number; startY: number; baseX: number; baseY: number; w: number; h: number;
  } | null>(null);
  // 拖动结束后紧跟的 click 不再有「误关弹窗」风险（v1.53.4 遮罩已不挂 onClick）
  const onDragHandlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // 标题栏上的按钮（✕ 等）与输入控件不触发拖动
    if ((e.target as HTMLElement).closest("button, input, select, textarea, [data-no-drag]")) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      startX: e.clientX, startY: e.clientY,
      baseX: dragOffset.x, baseY: dragOffset.y,
      w: rect.width, h: rect.height,
    };
    e.preventDefault(); // 阻止拖选文本
  };
  useEffect(() => {
    const clamp = (v: number, min: number, max: number) => (min > max ? 0 : Math.min(Math.max(v, min), max));
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      // 面板初始居中：允许偏移到「只留 80px 在视口内」，再远就拖不出去（避免找不回弹窗）
      const maxX = Math.max(0, (window.innerWidth - d.w) / 2 + 80);
      const maxY = Math.max(0, (window.innerHeight - d.h) / 2 + 80);
      setDragOffset({ x: clamp(d.baseX + dx, -maxX, maxX), y: clamp(d.baseY + dy, -maxY, maxY) });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  // 由 initialGroupId 解析父分区；否则回落 initialZoneId；再回落首个分区
  const resolveInitialZoneId = (): string => {
    if (initialGroupId && (zones || []).some((z) => (z.groups || []).some((g) => g.id === initialGroupId))) {
      return (zones || []).find((z) => (z.groups || []).some((g) => g.id === initialGroupId))!.id;
    }
    if (initialZoneId && (zones || []).some((z) => z.id === initialZoneId)) return initialZoneId;
    return (zones || [])[0]?.id || "";
  };
  const [selectedZoneId, setSelectedZoneId] = useState<string>(resolveInitialZoneId);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  // v1.55.1：内层新建弹窗（null=关闭；"zone"=新建分区弹窗；"group"=新建分组弹窗）
  const [addModal, setAddModal] = useState<null | "zone" | "group">(null);
  const [addName, setAddName] = useState("");
  // v1.52.13：「应用到其他分区」下拉菜单开关
  const [applyMenuOpen, setApplyMenuOpen] = useState(false);

  // v1.53.4 防误关策略：遮罩点击不关闭；Esc 为唯一快捷关闭方式。
  // 下拉菜单 / 内联改名打开时，第一次 Esc 先收起它们，不直接关掉整个弹窗（避免丢草稿）。
  // v1.64.2：内嵌到「导航页设置」时**不入栈** —— Esc 统一交给外层弹窗关闭，
  // 否则两层各自注册会让一次 Esc 只收起下拉、窗口关不掉（用户体感「Esc 失效」）。
  useEscapeClose(() => {
    if (applyMenuOpen) { setApplyMenuOpen(false); return; }
    if (editingZoneId || editingGroupId) { setEditingZoneId(null); setEditingGroupId(null); return; }
    onClose?.();
  }, 0, !embedded && !!onClose);
  // v1.55.1：内层新建弹窗优先级更高——打开时 Esc 只关内层，不丢主弹窗草稿
  useEscapeClose(() => setAddModal(null), 1, addModal !== null);

  const activeZone = draft.find((z) => z.id === selectedZoneId) || null;

  // v1.55.0：组级设置编辑目标（照搬 FlatNas 分组设置）：默认当前分区首个分组，分区切换/分组删除后自动回落
  const [editGroupId, setEditGroupId] = useState<string>("");
  useEffect(() => {
    if (!activeZone) { setEditGroupId(""); return; }
    if (!activeZone.groups.some((g) => g.id === editGroupId)) setEditGroupId(activeZone.groups[0]?.id || "");
  }, [activeZone, editGroupId]);
  const editGroup = activeZone?.groups.find((g) => g.id === editGroupId) || null;

  // v1.55.0：组级字段（标题颜色/自动隐藏/组级背景）按编辑目标分组写入
  const patchGroup = (p: Partial<NavGroup>) =>
    setDraft((prev) =>
      prev.map((z) => (z.id === selectedZoneId ? { ...z, groups: z.groups.map((g) => (g.id === editGroupId ? { ...g, ...p } : g)) } : z)),
    );

  // v1.55.0：「已自定义」徽章（照搬 FlatNas）——任一外观字段偏离全局默认即视为已自定义
  const APPEARANCE_KEYS = [
    "cardLayout", "cardSize", "gridGap", "iconSize", "cardBgScale", "cardStyle", "iconShape",
    "zoneFirstGroupGap", "groupCardGapTop", "groupCardGapBottom",
  ] as const;
  const isCustomized = activeZone
    ? APPEARANCE_KEYS.some((k) => ((activeZone as any)[k] ?? (DEFAULT_APPEARANCE as any)[k]) !== (DEFAULT_APPEARANCE as any)[k])
    : false;

  const patchZone = (p: Partial<NavZone>) =>
    setDraft((prev) => prev.map((z) => (z.id === selectedZoneId ? { ...z, ...p } : z)));
  // v1.52.13：把当前分区的外观配置（仅 9 个外观字段）应用到指定分区；targetZoneId=null 表示全部其他分区。
  // 不动名称 / 分组 / 项目；实时预览、保存才落盘、取消恢复。
  const applyAppearanceTo = (targetZoneId: string | null) => {
    if (!activeZone) return;
    const { cardLayout, cardSize, gridGap, iconSize, cardBgScale, cardStyle, iconShape, zoneFirstGroupGap, groupCardGapTop, groupCardGapBottom } = activeZone;
    const appearance = { cardLayout, cardSize, gridGap, iconSize, cardBgScale, cardStyle, iconShape, zoneFirstGroupGap, groupCardGapTop, groupCardGapBottom };
    setDraft((prev) =>
      prev.map((z) => {
        if (z.id === activeZone.id) return z;
        if (targetZoneId !== null && z.id !== targetZoneId) return z;
        return { ...z, ...appearance };
      }),
    );
    setApplyMenuOpen(false);
  };
  const renameZone = (id: string, name: string) =>
    setDraft((prev) =>
      prev.map((z) => {
        if (z.id !== id) return z;
        // v1.52.9：自动创建的默认分组与分区同名，分区改名时同步（用户手动改过名的分组不受影响）
        const groups = z.groups.map((g) => (g.name === z.name ? { ...g, name } : g));
        return { ...z, name, groups };
      }),
    );
  const renameGroup = (groupId: string, name: string) =>
    setDraft((prev) =>
      prev.map((z) => ({ ...z, groups: z.groups.map((g) => (g.id === groupId ? { ...g, name } : g)) })),
    );

  // v1.52.4：分区 / 分组位置调整——数组顺序即展示顺序（↑↓ 按钮，不与卡片拖拽冲突）
  const moveZone = (id: string, delta: number) =>
    setDraft((prev) => {
      const i = prev.findIndex((z) => z.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const moveGroup = (id: string, delta: number) =>
    setDraft((prev) =>
      prev.map((z) => {
        if (z.id !== selectedZoneId) return z;
        const groups = [...z.groups];
        const i = groups.findIndex((g) => g.id === id);
        const j = i + delta;
        if (i < 0 || j < 0 || j >= groups.length) return z;
        [groups[i], groups[j]] = [groups[j], groups[i]];
        return { ...z, groups };
      }),
    );

  // ===== v1.57.0 分区 / 分组拖拽排序（照搬 FlatNas 分组管理拖拽排序；与上移/下移按钮并存） =====
  const [dragZoneId, setDragZoneId] = useState<string | null>(null);
  const [dragGroupId, setDragGroupId] = useState<string | null>(null);
  const reorderZone = (targetId: string) => {
    if (!dragZoneId || dragZoneId === targetId) return;
    setDraft((prev) => {
      const from = prev.findIndex((z) => z.id === dragZoneId);
      const to = prev.findIndex((z) => z.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDragZoneId(null);
  };
  const reorderGroup = (targetId: string) => {
    if (!dragGroupId || dragGroupId === targetId) return;
    setDraft((prev) =>
      prev.map((z) => {
        if (z.id !== selectedZoneId) return z;
        const from = z.groups.findIndex((g) => g.id === dragGroupId);
        const to = z.groups.findIndex((g) => g.id === targetId);
        if (from < 0 || to < 0) return z;
        const groups = [...z.groups];
        const [moved] = groups.splice(from, 1);
        groups.splice(to, 0, moved);
        return { ...z, groups };
      }),
    );
    setDragGroupId(null);
  };

  // 分区新建 / 删除（v1.55.1：新建改为弹窗输入名称，确定后才创建）
  const addZone = () => {
    // v1.52.9：创建分区即自动创建一个与分区同名的默认分组，分区下永不出现 0 分组
    setAddName(`分区 ${draft.length + 1}`);
    setAddModal("zone");
  };
  // 分组新建（在当前选中分区下，弹窗输入名称）/ 删除
  const addGroup = () => {
    if (!activeZone) return;
    setAddName(`分组 ${activeZone.groups.length + 1}`);
    setAddModal("group");
  };
  const confirmAdd = () => {
    const name = addName.trim();
    if (!addModal || !name) return;
    if (addModal === "zone") {
      const z: NavZone = { id: genId(), name, groups: [{ id: genId(), name, apps: [] }] };
      setDraft((prev) => [...prev, z]);
      setSelectedZoneId(z.id);
    } else {
      const g = { id: genId(), name, apps: [] };
      setDraft((prev) => prev.map((z2) => (z2.id === selectedZoneId ? { ...z2, groups: [...z2.groups, g] } : z2)));
    }
    setAddModal(null);
  };
  const removeZone = (id: string) => {
    const zone = draft.find((z) => z.id === id);
    if (!zone) return;
    const count = (zone.groups || []).reduce((s, g) => s + (g.apps?.length || 0), 0);
    if (!window.confirm(`确定删除分区「${zone.name}」？该分区下的 ${count} 个入口也会一并删除。`)) return;
    const idx = draft.findIndex((z) => z.id === id);
    const next = draft.filter((z) => z.id !== id);
    setDraft(next);
    const fallback = next[Math.min(idx, next.length - 1)];
    if (selectedZoneId === id) setSelectedZoneId(fallback?.id || "");
    if (editingZoneId === id) setEditingZoneId(null);
  };

  const removeGroup = (groupId: string) => {
    if (!activeZone) return;
    // v1.52.9：分区下至少保留一个分组，最后一组不允许删除
    if (activeZone.groups.length <= 1) return;
    const g = activeZone.groups.find((x) => x.id === groupId);
    if (!g) return;
    const count = g.apps?.length || 0;
    if (!window.confirm(`确定删除分组「${g.name}」？该分组下的 ${count} 个入口也会一并删除。`)) return;
    setDraft((prev) => prev.map((z) => (z.id === selectedZoneId ? { ...z, groups: z.groups.filter((x) => x.id !== groupId) } : z)));
    if (editingGroupId === groupId) setEditingGroupId(null);
  };

  // v1.52.9：允许删到 0 分区，但每个分区至少一个分组；禁止保存空名分区或空名分组
  const canSave = draft.every(
    (z) => z.name.trim().length > 0 && z.groups.length > 0 && z.groups.every((g) => g.name.trim().length > 0),
  );
  // v1.64.2：把「保存当前草稿」暴露给外层弹窗底栏（内嵌形态）；canSave 不满足时为空操作
  if (saveRef) {
    saveRef.current = () => {
      if (!canSave) return;
      committed.current = true;
      onSave(draft);
    };
  }

  return (
    // v1.53.4 防误关策略：遮罩不挂 onClick，点弹窗外区域一律不关闭；仅 X / 取消 / Esc 可关
    // v1.64.2：embedded 时不渲染遮罩与标题栏（外层「导航页设置」已提供弹窗与分类侧栏）
    <div
      className={
        embedded
          ? "space-y-4"
          : "fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4"
      }
    >
      <div
        ref={panelRef}
        className={
          embedded
            ? "space-y-4"
            : "bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
        }
        style={embedded ? undefined : { transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* v1.52.6：标题栏即拖动手柄，按住拖开弹窗可观察导航页实时效果（仅独立弹窗形态） */}
        {!embedded && (
          <div
            onPointerDown={onDragHandlePointerDown}
            className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100 cursor-grab active:cursor-grabbing select-none"
            title="按住标题栏拖动弹窗，拖开即可观察导航页效果"
          >
            <Move size={14} className="text-slate-400 flex-shrink-0" />
            <h3 className="text-base font-semibold text-slate-800">分区与分组设置</h3>
            <span className="text-[11px] text-slate-400">按住可拖动</span>
            <div className="flex-1" />
            <button onClick={() => onClose?.()} className="p-1 text-slate-400 hover:text-slate-600" title="关闭">
              <X size={18} />
            </button>
          </div>
        )}

        <div className={embedded ? "space-y-4" : "flex-1 overflow-hidden flex"}>
          {/* 左侧：上=分区列表，下=当前分区下的分组列表（v1.65.8：按 view 拆分到两个子页） */}
          <div className={embedded ? "space-y-3" : "w-[42%] min-w-[260px] flex flex-col border-r border-slate-100 bg-slate-50/40"}>
            {/* 左上：分区列表（仅 all / zones 子页显示） */}
            {view !== "groups" && (
            <div className={embedded ? "p-3 space-y-1.5 border border-slate-100 rounded-xl bg-slate-50/40" : "flex-1 overflow-y-auto p-3 space-y-1.5 border-b border-slate-100"}>
              <div className="flex items-center justify-between px-1 pb-1.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">分区（共 {draft.length} 个）</p>
                <button
                  type="button"
                  onClick={addZone}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] text-rose-600 hover:bg-rose-50 rounded-md"
                  title="新建分区"
                >
                  <Plus size={11} /> 新建分区
                </button>
              </div>
              {draft.length === 0 ? (
                <p className="text-[12px] text-slate-400 px-1 py-2">还没有分区，点左上「＋ 新建分区」开始</p>
              ) : (
                draft.map((z, idx) => {
                  const selected = z.id === selectedZoneId;
                  return (
                    <div
                      key={z.id}
                      draggable
                      onDragStart={() => setDragZoneId(z.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => reorderZone(z.id)}
                      onDragEnd={() => setDragZoneId(null)}
                      onClick={() => {
                        setSelectedZoneId(z.id);
                        setEditingGroupId(null);
                      }}
                      className={`group/row flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer border transition-colors ${
                        selected ? "bg-rose-50 border-rose-200" : "border-transparent hover:bg-white"
                      }`}
                    >
                      {editingZoneId === z.id ? (
                        <InlineEdit
                          value={z.name}
                          onCommit={(v) => {
                            renameZone(z.id, v);
                            setEditingZoneId(null);
                          }}
                          className="flex-1 px-1.5 py-1 text-[13px] border border-rose-300 rounded-md bg-white text-slate-700 focus:outline-none"
                        />
                      ) : (
                        <span className="flex-1 text-[13px] font-medium text-slate-700 truncate">{z.name}</span>
                      )}
                      <span className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveZone(z.id, -1);
                          }}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-fuchsia-600 hover:bg-fuchsia-50 rounded disabled:opacity-25 disabled:hover:bg-transparent"
                          title="上移分区"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveZone(z.id, 1);
                          }}
                          disabled={idx === draft.length - 1}
                          className="p-1 text-slate-400 hover:text-fuchsia-600 hover:bg-fuchsia-50 rounded disabled:opacity-25 disabled:hover:bg-transparent"
                          title="下移分区"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingZoneId(z.id);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-100/60 rounded"
                          title="重命名分区"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeZone(z.id);
                          }}
                          className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-100/60 rounded"
                          title="删除分区"
                        >
                          <Trash2 size={12} />
                        </button>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            )}

            {/* v1.65.8：groups 子页——分区选择条（平铺按钮，铁律禁下拉）+ 当前分区下的分组列表 */}
            {view === "groups" && (
            <div className="p-3 space-y-1.5 border border-slate-100 rounded-xl bg-slate-50/40">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">选择分区（共 {draft.length} 个）</p>
              {draft.length === 0 ? (
                <p className="text-[12px] text-slate-400 px-1 py-2">还没有分区，请先到「分区」子页新建</p>
              ) : (
                <Segmented
                  value={selectedZoneId}
                  options={draft.map((z) => ({ value: z.id, label: z.name }))}
                  onChange={(v) => { setSelectedZoneId(v); setEditingGroupId(null); }}
                />
              )}
            </div>
            )}

            {/* 左下：当前分区下的分组列表（仅 all / groups 子页显示） */}
            {view !== "zones" && (
            <div className={embedded ? "p-3 space-y-1.5 border border-slate-100 rounded-xl bg-slate-50/40" : "flex-1 overflow-y-auto p-3 space-y-1.5"}>
              <div className="flex items-center justify-between px-1 pb-1.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase truncate">
                  分组（{activeZone?.name || "—"}）
                </p>
                <button
                  type="button"
                  onClick={addGroup}
                  disabled={!activeZone}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] text-rose-600 hover:bg-rose-50 rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
                  title="在当前分区下新建分组"
                >
                  <Plus size={11} /> 新建分组
                </button>
              </div>
              {!activeZone ? (
                <p className="text-[12px] text-slate-400 px-1 py-2">请先选择或新建一个分区</p>
              ) : activeZone.groups.length === 0 ? (
                <p className="text-[12px] text-slate-400 px-1 py-2">该分区下至少保留一个分组，请点右上「＋ 新建分组」</p>
              ) : (
                activeZone.groups.map((g, idx) => (
                  <div
                    key={g.id}
                    draggable
                    onDragStart={() => setDragGroupId(g.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => reorderGroup(g.id)}
                    onDragEnd={() => setDragGroupId(null)}
                    className="group/row flex items-center gap-2 px-2.5 py-2 rounded-lg border border-transparent hover:bg-white transition-colors"
                  >
                    {editingGroupId === g.id ? (
                      <InlineEdit
                        value={g.name}
                        onCommit={(v) => {
                          renameGroup(g.id, v);
                          setEditingGroupId(null);
                        }}
                        className="flex-1 px-1.5 py-1 text-[13px] border border-rose-300 rounded-md bg-white text-slate-700 focus:outline-none"
                      />
                    ) : (
                      <span className="flex-1 text-[13px] text-slate-600 truncate">{g.name}</span>
                    )}
                    <span className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => moveGroup(g.id, -1)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-fuchsia-600 hover:bg-fuchsia-50 rounded disabled:opacity-25 disabled:hover:bg-transparent"
                        title="上移分组"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveGroup(g.id, 1)}
                        disabled={idx === activeZone.groups.length - 1}
                        className="p-1 text-slate-400 hover:text-fuchsia-600 hover:bg-fuchsia-50 rounded disabled:opacity-25 disabled:hover:bg-transparent"
                        title="下移分组"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingGroupId(g.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-100/60 rounded"
                        title="重命名分组"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGroup(g.id)}
                        disabled={activeZone.groups.length <= 1}
                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-100/60 rounded disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-slate-400 disabled:hover:bg-transparent"
                        title={activeZone.groups.length <= 1 ? "分区下至少保留一个分组" : "删除分组"}
                      >
                        <Trash2 size={12} />
                      </button>
                    </span>
                  </div>
                ))
              )}
            </div>
            )}
          </div>

          {/* 右侧上：分区外观配置（v1.52.3 起外观归属分区，该分区下所有分组共享）—— v1.65.8 仅 all/zones 子页 */}
          {view !== "groups" && (
          <div className={embedded ? "space-y-3.5" : "flex-1 overflow-y-auto p-4 space-y-3.5"}>
            {!activeZone ? (
              <p className="text-[12px] text-slate-400">请选择左侧分区以配置其卡片外观</p>
            ) : (
              <>
                {/* v1.52.6：移除示意卡小样——把弹窗拖开直接看导航页真实卡片，效果与保存后一致 */}
                <p className="text-[11px] text-slate-400">
                  {embedded
                    ? "改动即时预览到导航页，点下方「保存分区与分组」生效 · 关闭则恢复原状"
                    : "改动即时作用于导航页；按住标题栏拖开弹窗即可观察，保存后生效 · 取消恢复"}
                </p>

                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase flex items-center gap-1.5">
                    分区配置 · {activeZone.name}
                    {/* v1.55.0：「已自定义」徽章（照搬 FlatNas）——任一外观字段偏离全局默认即显示 */}
                    {isCustomized && (
                      <span className="text-[10px] px-2 py-0.5 bg-amber-100 text-amber-600 rounded-full font-medium tracking-normal">已自定义</span>
                    )}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {/* v1.52.13：点击弹出下拉——列出其他分区（选中即应用到该分区），最下方「全部分区」；仅 1 个分区时禁用 */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setApplyMenuOpen((v) => !v)}
                        disabled={draft.length <= 1}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-fuchsia-600 border border-fuchsia-200 rounded-lg hover:bg-fuchsia-50 disabled:opacity-40 disabled:cursor-not-allowed"
                        title="把该分区的卡片外观配置（布局/间距/大小/样式/形状）应用到其他分区"
                      >
                        <CopyPlus size={11} /> 应用到其他分区
                      </button>
                      {applyMenuOpen && (
                        <>
                          {/* 点外部关闭：透明遮罩层 */}
                          <div className="fixed inset-0 z-40" onClick={() => setApplyMenuOpen(false)} />
                          <div className="absolute right-0 top-full mt-1 z-50 min-w-[150px] max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1">
                            {draft
                              .filter((z) => z.id !== activeZone.id)
                              .map((z) => (
                                <button
                                  key={z.id}
                                  type="button"
                                  onClick={() => applyAppearanceTo(z.id)}
                                  className="w-full text-left px-3 py-1.5 text-[12px] text-slate-600 hover:bg-fuchsia-50 hover:text-fuchsia-600"
                                >
                                  {z.name}
                                </button>
                              ))}
                            {/* 最下方固定「全部分区」 */}
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              onClick={() => applyAppearanceTo(null)}
                              className="w-full text-left px-3 py-1.5 text-[12px] font-medium text-fuchsia-600 hover:bg-fuchsia-50"
                            >
                              全部分区
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => patchZone({ ...DEFAULT_APPEARANCE })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50"
                      title="恢复该分区的外观默认设置（v1.55.0 照搬 FlatNas「重置为全局默认」）"
                    >
                      <RotateCcw size={11} /> 重置为全局默认
                    </button>
                  </div>
                </div>

                <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <p className="text-xs font-medium text-slate-600 mb-2">📐 卡片布局</p>
                  <Segmented
                    value={activeZone.cardLayout || "vertical"}
                    options={[
                      { value: "vertical", label: "垂直" },
                      { value: "horizontal", label: "水平" },
                    ]}
                    onChange={(v) => patchZone({ cardLayout: v })}
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">垂直=图标在上；水平=图标在左、文字在右</p>
                </section>

                <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2.5">
                  <p className="text-xs font-medium text-slate-600">📐 布局与间距（卡片间距 / 大小 / 图标 / 背景）</p>
                  <SliderRow
                    label="卡片间距"
                    value={activeZone.gridGap ?? 24}
                    min={0}
                    max={60}
                    unit="px"
                    onChange={(v) => patchZone({ gridGap: v })}
                  />
                  <SliderRow
                    label="卡片大小"
                    value={activeZone.cardSize ?? 120}
                    min={60}
                    max={240}
                    unit="px"
                    // v1.61.0：卡片大小变化时图标联动为卡片 × 0.4（对齐 FlatNas；仍可用「图标大小」滑块微调）
                    onChange={(v) => patchZone({ cardSize: v, iconSize: Math.round(v * 0.4) })}
                  />
                  <SliderRow
                    label="图标大小"
                    value={activeZone.iconSize ?? 48}
                    min={16}
                    max={200}
                    unit="px"
                    onChange={(v) => patchZone({ iconSize: v })}
                  />
                  <SliderRow
                    label="卡片背景"
                    value={activeZone.cardBgScale ?? 100}
                    min={60}
                    max={100}
                    unit="%"
                    // v1.62.0：背景板相对卡片占位的百分比——只缩背景、不动网格占位
                    onChange={(v) => patchZone({ cardBgScale: v })}
                  />
                  <p className="text-[11px] text-slate-400">「卡片背景」= 白底/描边/阴影那块背景板占卡片的比例：100% 铺满，调小后背景向内收缩、卡片间距与网格占位保持不变</p>
                </section>

                {/* v1.52.4：分区级间距——首组距分区（仅第一个分组）+ 标题/卡片上下间距（全部分组） */}
                <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2.5">
                  <p className="text-xs font-medium text-slate-600">📐 分组间距</p>
                  <SliderRow
                    label="首组距分区"
                    value={activeZone.zoneFirstGroupGap ?? 20}
                    min={0}
                    max={120}
                    unit="px"
                    onChange={(v) => patchZone({ zoneFirstGroupGap: v })}
                  />
                  <SliderRow
                    label="标题→卡片"
                    value={activeZone.groupCardGapTop ?? 20}
                    min={0}
                    max={120}
                    unit="px"
                    onChange={(v) => patchZone({ groupCardGapTop: v })}
                  />
                  <SliderRow
                    label="卡片→下组"
                    value={activeZone.groupCardGapBottom ?? 32}
                    min={0}
                    max={120}
                    unit="px"
                    onChange={(v) => patchZone({ groupCardGapBottom: v })}
                  />
                  <p className="text-[11px] text-slate-400">「首组距分区」仅作用于该分区下第一个分组；上下间距对该分区所有分组生效</p>
                </section>

                <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <p className="text-xs font-medium text-slate-600 mb-2">🎨 卡片样式</p>
                  <Segmented
                    value={activeZone.cardStyle || "solid"}
                    options={CARD_STYLE_OPTIONS}
                    onChange={(v) => patchZone({ cardStyle: v })}
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">实色/玻璃/扁平/描边/透明，对应卡片背景与圆角外观</p>
                </section>

                <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <p className="text-xs font-medium text-slate-600 mb-2">🔷 图标形状（全部形状平铺）</p>
                  {/* v1.52.5：10 种形状一次性平铺，不再收进下拉框 */}
                  <Segmented
                    value={activeZone.iconShape || "rounded"}
                    options={ICON_SHAPE_OPTIONS}
                    onChange={(v) => patchZone({ iconShape: v })}
                  />
                </section>
              </>
            )}
          </div>
          )}

          {/* v1.65.8：右下——组级设置（照搬 FlatNas GroupSettingsModal），仅 all / groups 子页显示 */}
          {view !== "zones" && (
          <div className={embedded ? "space-y-3.5" : "flex-1 overflow-y-auto p-4 space-y-3.5"}>
            {!activeZone ? (
              <p className="text-[12px] text-slate-400">请选择分区以配置其下分组</p>
            ) : (
              <>
                {/* ===== v1.55.0 分组设置：标题颜色 / 自动隐藏标题 / 组级卡片背景 ===== */}
                <section className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-3">
                  <p className="text-xs font-medium text-slate-600">👥 分组设置（照搬 FlatNas）</p>
                  <div>
                    <p className="text-[11px] text-slate-400 mb-1.5">编辑目标分组（点击切换，组级设置只作用于该组）</p>
                    <Segmented
                      value={editGroup?.id || ""}
                      options={activeZone.groups.map((g) => ({ value: g.id, label: g.name }))}
                      onChange={(v) => setEditGroupId(v)}
                    />
                  </div>
                  {editGroup && (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] text-slate-500 w-20 flex-shrink-0">标题颜色</span>
                        <input
                          type="color"
                          value={editGroup.titleColor || "#ffffff"}
                          onChange={(e) => patchGroup({ titleColor: e.target.value })}
                          className="w-8 h-8 rounded cursor-pointer border border-slate-200 p-0 bg-white"
                          title="组标题文字颜色（导航页生效）"
                        />
                        {editGroup.titleColor && (
                          <button
                            type="button"
                            onClick={() => patchGroup({ titleColor: undefined })}
                            className="px-2 py-1 text-[11px] text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50"
                          >
                            清除颜色
                          </button>
                        )}
                      </div>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-[12px] text-slate-500">自动隐藏标题（悬停分组区域才显示组名）</span>
                        <input
                          type="checkbox"
                          checked={editGroup.autoHideTitle === true}
                          onChange={(e) => patchGroup({ autoHideTitle: e.target.checked })}
                          className="accent-rose-500"
                        />
                      </label>
                      <div className="border-t border-slate-100 pt-2.5">
                        <p className="text-[12px] text-slate-500 mb-1.5">组级卡片背景（组内所有卡片缺省背景；卡片自带背景优先）</p>
                        <input
                          className="w-full px-2.5 py-1.5 text-[13px] border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-400 bg-white text-slate-700"
                          placeholder="背景图 URL（http(s)/data:，留空清除）"
                          value={editGroup.bgImage || ""}
                          onChange={(e) => patchGroup({ bgImage: e.target.value.trim() })}
                        />
                        {editGroup.bgImage && (
                          <>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">模糊</span>
                              <input
                                type="range"
                                min={0}
                                max={40}
                                value={editGroup.bgBlur ?? 0}
                                onChange={(e) => patchGroup({ bgBlur: Number(e.target.value) })}
                                className="flex-1 accent-rose-500"
                              />
                              <span className="text-[11px] text-slate-500 w-12 text-right">{editGroup.bgBlur ?? 0}px</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="text-[12px] text-slate-500 w-16 flex-shrink-0">遮罩</span>
                              <input
                                type="range"
                                min={0}
                                max={90}
                                value={editGroup.bgMask ?? 0}
                                onChange={(e) => patchGroup({ bgMask: Number(e.target.value) })}
                                className="flex-1 accent-rose-500"
                              />
                              <span className="text-[11px] text-slate-500 w-12 text-right">{editGroup.bgMask ?? 0}%</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => patchGroup({ bgImage: undefined, bgBlur: undefined, bgMask: undefined })}
                              className="mt-2 px-2.5 py-1 text-[11px] text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50"
                            >
                              清除组级背景
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </section>
              </>
            )}
          </div>
          )}
        </div>

        {/* v1.64.2：内嵌形态下本操作条整体不渲染 —— 导入书签与保存分区与分组
            都由「导航页设置」底栏提供，避免同一弹窗内出现重复入口 */}
        {!embedded && (
        <div className="flex items-center gap-2 px-5 py-3 border-t border-slate-100">
          {/* v1.64.0：左侧竖栏移除后，浏览器书签导入入口落在此处 */}
          {onImportBookmarks && (
            <button
              type="button"
              onClick={onImportBookmarks}
              className="px-3 py-1.5 text-sm text-fuchsia-600 border border-fuchsia-200 rounded-lg hover:bg-fuchsia-50"
              title="从浏览器导出的 HTML 书签文件导入为分组卡片"
            >
              📥 导入书签
            </button>
          )}
          <div className="flex-1" />
          <button
            onClick={() => onClose?.()}
            className="px-4 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            取消
          </button>
          <button
            onClick={() => {
              if (!canSave) return;
              committed.current = true;
              onSave(draft);
            }}
            disabled={!canSave}
            className="px-4 py-1.5 text-sm text-white bg-rose-500 rounded-lg hover:bg-rose-600 disabled:opacity-40"
          >
            保存
          </button>
        </div>
        )}
        {/* v1.55.1：内层新建弹窗（分区 / 分组共用）——防误关：遮罩不挂 onClick，仅 X/取消/确定/Esc 关闭；Enter 提交 */}
        {addModal && (
          <div className="fixed inset-0 z-[1010] flex items-center justify-center bg-black/40 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xs overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
                <h4 className="text-sm font-semibold text-slate-800">
                  {addModal === "zone" ? "新建分区" : "新建分组"}
                </h4>
                {addModal === "group" && activeZone && (
                  <span className="text-[11px] text-slate-400 truncate">· {activeZone.name}</span>
                )}
                <div className="flex-1" />
                <button
                  type="button"
                  onClick={() => setAddModal(null)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                  title="关闭"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <input
                  autoFocus
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") confirmAdd(); }}
                  maxLength={40}
                  placeholder={addModal === "zone" ? "输入分区名称" : "输入分组名称"}
                  className="w-full px-3 py-2 text-sm text-slate-700 border border-slate-200 rounded-lg focus:outline-none focus:border-rose-300"
                />
                {addModal === "zone" && (
                  <p className="text-[11px] text-slate-400">创建后自动带一个与分区同名的默认分组</p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddModal(null)}
                    className="px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={confirmAdd}
                    disabled={!addName.trim()}
                    className="px-3 py-1.5 text-sm text-white bg-rose-500 rounded-lg hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    确定
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
