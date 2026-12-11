/**
 * 导航页（v1.52.0 升级为三级结构：分区 → 分组 → 卡片）：
 *  - 顶部分区标签条（FNOS / 在线应用 / 管理平台…），选中分区高亮并放大、分区名仅作标签不另起大标题；
 *  - 选中分区下逐「分组」渲染为区块（分组标题 + ＋ + ⚙ + 卡片墙）；
 *  - 「全部」标签合并所有分区的全部分组；
 *  - 编辑态卡片可拖拽：v1.52.10 起恢复跨分区移动（拖到分区标签 = 落到该分区首分组；
 *    「全部」视图下可直接拖到其他分区的分组卡片墙）+ 组内排序；
 *    v1.52.9 的「禁止跨分区」规则已撤销（编辑项目弹窗仍可手动改归属分区）。
 * v1.51.11：移除「管理导航」(NavEditor)，项目 CRUD 直达。
 * v1.52.1：入口全部收敛顶栏图标条「编辑 | ＋添加项目 | ⚙分区/分组设置 | 页面设置」；
 *          分组标题行不再渲染 ＋/齿轮；顶栏齿轮 = 设置当前分区（弹窗自动定位）。
 * v1.52.19：分区标签未选中态透明度 30%（hover 回升）、选中态放大 1.2 倍；
 *          卡片右键上下文菜单：①用另一种网络模式打开（内网⇄外网）②编辑 ③删除。
 */
import React, { useState, useEffect, useCallback, useRef } from "react";
import { AlignLeft, Compass, Copy, FolderInput, Globe, House, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { NavBoard, useNavIconMap } from "../components/NavBoard";
import { NavAppModal } from "../components/NavAppModal";
import { NavPageSettingsModal } from "../components/NavPageSettingsModal";
import { NavBookmarkImportModal } from "../components/NavBookmarkImportModal";
import { NAV_GRID_FREE_LAYOUT } from "../lib/nav-grid";
import { NavCalculator, NavCalendar, NavClock, NavClockWeather, NavCountdowns, NavQuote, NavSearchBar, NavTodos, NavWeatherWidget } from "../components/NavWidgets";
import { WeatherEffect } from "../components/WeatherEffect";
import { getNavWeatherApi, listNavWallpapersApi, recordNavVisitApi } from "../api";
import { hexLuminance, imageLuminance } from "../utils/bgContrast";
import type { Container, NavAppGrid, NavAppItem, NavGroup, NavZone, NavPageSettings, NavNetworkMode, NavTheme } from "../types";
import type { WebuiZone } from "../webui-url";

interface NavPageProps {
  /** 导航分区（v1.52.0：分区 → 分组 → 卡片三级结构） */
  navZones: NavZone[];
  /** 导航分区整体落盘（独立 /api/nav-groups 通道，不污染 main settings） */
  onSaveNavZones: (zones: NavZone[]) => void;
  /** 全局容器列表（v1.51.16：项目弹窗「容器列表」一次填入 4 字段，含已停止的容器） */
  containers: Container[];
  /** 导航页「页面设置」（整页外观/环境，v1.51.8） */
  navPageSettings: NavPageSettings;
  /** 导航页「页面设置」落盘回调 */
  onSaveNavPageSettings: (s: NavPageSettings) => void;
  /** 卡片描述显隐切换（v1.65.6：纯会话内状态，不落盘，刷新即回隐藏） */
  onToggleCardDesc: () => void;
  /** 当前是否显示卡片描述（会话内 state，来自 App；不进页面设置、不落盘） */
  showCardDesc: boolean;
}

/** 项目弹窗状态：initial=null 为新增，否则为编辑；groupId 为新增时默认归属分组 */
interface AppModalState {
  open: boolean;
  initial: NavAppItem | null;
  groupId?: string;
}

const APP_MODAL_CLOSED: AppModalState = { open: false, initial: null };

export function NavPage({ navZones, onSaveNavZones, containers, navPageSettings, onSaveNavPageSettings, onToggleCardDesc, showCardDesc }: NavPageProps) {
  const zones = navZones || [];
  const settings = navPageSettings || {};
  // v1.52.5：分区设置弹窗草稿预览（null=不预览）。所有渲染取 renderZones，所有写操作仍取真实 zones。
  const [previewZones, setPreviewZones] = useState<NavZone[] | null>(null);
  const renderZones = previewZones ?? zones;
  const handlePreviewZones = useCallback((d: NavZone[] | null) => setPreviewZones(d), []);
  // 真实分区数据落盘成功后撤销预览（保存瞬间不闪回旧外观）
  useEffect(() => { setPreviewZones(null); }, [navZones]);
  const [navTab, setNavTab] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("navTab");
      // 仅接受真实存在的分区 id（旧链接指向 group id 时回落首个分区）
      if (t && zones.some((z) => z.id === t)) return t;
    }
    return zones[0]?.id || "";
  });
  const [appModal, setAppModal] = useState<AppModalState>(APP_MODAL_CLOSED);
  const [navPageSettingsOpen, setNavPageSettingsOpen] = useState(false);
  // v1.64.2：打开「导航页设置」时落到哪个分类 + 定位的分区/分组
  // （原独立「分区与分组设置」弹窗并入本弹窗的 zones 分类，这些 state 承接原 groupSettings 语义）
  const [pageSettingsTab, setPageSettingsTab] = useState<string>("appearance");
  const [pageSettingsZoneId, setPageSettingsZoneId] = useState<string | undefined>(undefined);
  const [pageSettingsGroupId, setPageSettingsGroupId] = useState<string | undefined>(undefined);
  // 兜底：保存请求挂起/失败时 4s 后撤销预览，回落到真实分区，不停留在「看似已生效但未落盘」的状态
  // v1.64.2：预览随「导航页设置」弹窗（zones 分类）一起出现/消失
  useEffect(() => {
    if (previewZones === null || navPageSettingsOpen) return;
    const t = window.setTimeout(() => setPreviewZones(null), 4000);
    return () => window.clearTimeout(t);
  }, [previewZones, navPageSettingsOpen]);
  // v1.51.18：编辑模式开关。默认关闭；开启后卡片 ✎ 编辑入口才可见（不制约 ＋ / 齿轮，两者始终可用）。
  const [editMode, setEditMode] = useState(false);
  // v1.51.19：编辑态拖拽状态（被拖拽项目的 id 与来源分组）
  const [drag, setDrag] = useState<{ appId: string; fromGroupId: string } | null>(null);
  // v1.52.19：卡片右键上下文菜单（另一种网络模式打开 / 编辑 / 删除）
  const [ctxMenu, setCtxMenu] = useState<{ app: NavAppItem; altUrl: string; altZone: WebuiZone; x: number; y: number } | null>(null);
  const openAppContextMenu = useCallback(
    (app: NavAppItem, altUrl: string, altZone: WebuiZone, e: React.MouseEvent) => {
      e.preventDefault();
      // 视口右/下边缘内缩，避免菜单溢出（v1.54.0 菜单加高：复制/移动到分组/网格尺寸）
      const x = Math.min(e.clientX, window.innerWidth - 190);
      const y = Math.min(e.clientY, window.innerHeight - 430);
      setCtxMenu({ app, altUrl, altZone, x, y });
    },
    [],
  );
  useEffect(() => {
    if (!ctxMenu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setCtxMenu(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctxMenu]);
  // v1.52.8：仅编辑态且确实有卡片被拖拽时，才开启空分组 / 空白区放置目标
  const dragActive = editMode && !!drag;
  // v1.52.10：dragActive 全分区生效，跨分区落点不再按来源分区裁剪。
  // v1.53.3：图标映射可刷新——弹窗打开即重拉（新上传/下载的图标立刻参与自动匹配）
  const [navIconMap, refreshNavIconMap] = useNavIconMap();
  useEffect(() => {
    if (appModal.open) refreshNavIconMap();
  }, [appModal.open, refreshNavIconMap]);
  // 打开「导航页设置」（v1.64.2：原「页面设置」；分区与分组已并入其 zones 分类）
  // 可指定落到的分类与聚焦的分区/分组——顶栏入口默认外观与背景，
  // 空态「新建分区 / 添加分组」与分组行齿轮则直落「分区与分组」并定位上下文。
  const openPageSettings = useCallback((opts?: { tab?: string; zoneId?: string; groupId?: string }) => {
    setPageSettingsTab(opts?.tab || "appearance");
    setPageSettingsZoneId(opts?.zoneId);
    setPageSettingsGroupId(opts?.groupId);
    setNavPageSettingsOpen(true);
  }, []);

  const isAll = navTab === "__all__";
  // v1.52.5：渲染链统一取 renderZones（预览草稿优先），故分区改名/排序/外观在弹窗中即时可见
  const effectiveTab = !isAll && renderZones.some((z) => z.id === navTab) ? navTab : renderZones[0]?.id || "";
  const activeZone = isAll ? null : renderZones.find((z) => z.id === effectiveTab) || null;

  // 渲染分区：全部视图合并所有分区；否则取当前分区的分组。
  // v1.52.4：firstInZone 标记各分区下第一个分组，用于「首组距分区」间距（其余分组靠前一组的下间距）。
  const sectionsAll: { zone: NavZone; group: NavGroup; firstInZone: boolean }[] = isAll
    ? renderZones.flatMap((z) => (z.groups || []).map((g, i) => ({ zone: z, group: g, firstInZone: i === 0 })))
    : (activeZone ? activeZone.groups.map((g, i) => ({ zone: activeZone, group: g, firstInZone: i === 0 })) : []);

  // ===== v1.54.0 顶部搜索栏 + 卡片实时过滤（#1/#2） =====
  // 编辑态禁用过滤（与拖拽编辑冲突，搜索仍可跳转网页）；大小写不敏感匹配 name/description/remark/url
  const [navQuery, setNavQuery] = useState("");
  const queryLower = !editMode ? navQuery.trim().toLowerCase() : "";
  const sections = queryLower
    ? sectionsAll
        .map((s) => ({
          ...s,
          group: {
            ...s.group,
            apps: (s.group.apps || []).filter((a) =>
              [a.name, a.description, a.remark, a.url, a.lanUrl]
                .map((v) => String(v || "").toLowerCase())
                .some((v) => v.includes(queryLower)),
            ),
          },
        }))
        .filter((s) => (s.group.apps || []).length > 0)
    : sectionsAll;

  // ===== v1.56.0 按组分页（FlatNas WEB 端展现方式）：paged=每个分组一页；搜索过滤/编辑态回落全量 =====
  const pagedMode = settings.pageView === "paged" && !queryLower && sections.length > 0;
  const pagingDisabled = pagedMode && settings.pagingDisabled === true;
  const [pageIndex, setPageIndex] = useState(0);
  // 分区切换 / 视图切换 / 进出编辑态回第 1 页
  useEffect(() => { setPageIndex(0); }, [navTab, isAll, editMode]);
  const safePageIndex = pagedMode ? Math.min(pageIndex, sections.length - 1) : 0;
  const shownSections = pagedMode ? [sections[safePageIndex]] : sections;
  // 键盘 ←/→ 翻页（禁止翻页时不生效；输入框/文本域聚焦时忽略）
  useEffect(() => {
    if (!pagedMode || pagingDisabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === "ArrowLeft") setPageIndex((p) => Math.max(0, p - 1));
      if (e.key === "ArrowRight") setPageIndex((p) => Math.min(sections.length - 1, p + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pagedMode, pagingDisabled, sections.length]);

  // ===== v1.56.0 白昼遮罩（FlatNas 语义）：白天 6:00–18:00 用 day 浓度，夜间 18:00–6:00 用 night 浓度，每分钟校时 =====
  const dayNight = settings.dayNightMask;
  const [maskHour, setMaskHour] = useState(() => new Date().getHours());
  useEffect(() => {
    if (dayNight?.enabled !== true) return;
    const t = setInterval(() => setMaskHour(new Date().getHours()), 60000);
    return () => clearInterval(t);
  }, [dayNight?.enabled]);
  const isDaytime = maskHour >= 6 && maskHour < 18;
  const maskPct = dayNight?.enabled === true ? Math.min(90, Math.max(0, isDaytime ? (dayNight.day ?? 25) : (dayNight.night ?? 55))) : 0;

  // ===== v1.56.0 天气联动环境效果：配置天气源且返回雨/雪时自动启用（手动 weather 优先） =====
  const [autoWeather, setAutoWeather] = useState<"" | "rain" | "snow">("");
  useEffect(() => {
    if (settings.weatherAutoEffect !== true || !settings.weatherCfg) { setAutoWeather(""); return; }
    let alive = true;
    const load = () => getNavWeatherApi()
      .then((w) => {
        if (!alive) return;
        const t = String(w.text || "");
        setAutoWeather(t.includes("雨") ? "rain" : t.includes("雪") ? "snow" : "");
      })
      .catch(() => { if (alive) setAutoWeather(""); });
    load();
    const timer = setInterval(load, 30 * 60 * 1000);
    return () => { alive = false; clearInterval(timer); };
  }, [settings.weatherAutoEffect, settings.weatherCfg]);

  // ===== v1.56.0 访客统计页脚：挂载上报一次（服务端计数） + 在线时长为页面停留时间 =====
  const [visitStats, setVisitStats] = useState<{ total: number; today: number } | null>(null);
  const [onlineSec, setOnlineSec] = useState(0);
  const mountedAtRef = useRef(Date.now());
  useEffect(() => {
    if (settings.visitorStatsEnabled !== true) return;
    recordNavVisitApi().then(setVisitStats).catch(() => { /* 统计失败静默，页脚显示占位 */ });
    const t = setInterval(() => setOnlineSec(Math.floor((Date.now() - mountedAtRef.current) / 1000)), 10000);
    return () => clearInterval(t);
  }, [settings.visitorStatsEnabled]);
  const fmtOnline = (sec: number): string => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const p = (n: number) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
  };

  // v1.56.0（FlatNas 首次启动自动填充的本地化映射）：完全空白时一键填充示例分区
  const fillSampleZones = () => {
    const gen = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const app = (name: string, url: string, icon: string): NavAppItem => ({ id: gen(), name, url, icon, kind: "self" });
    const sample: NavZone[] = [{
      id: gen(),
      name: "常用服务",
      groups: [
        {
          id: gen(), name: "开发工具", apps: [
            app("GitHub", "https://github.com", "github"),
            app("Docker Hub", "https://hub.docker.com", "docker"),
            app("Stack Overflow", "https://stackoverflow.com", ""),
          ],
        },
        {
          id: gen(), name: "影音娱乐", apps: [
            app("哔哩哔哩", "https://www.bilibili.com", "bilibili"),
            app("网易云音乐", "https://music.163.com", ""),
          ],
        },
      ],
    }];
    onSaveNavZones(sample);
  };

  // ===== v1.64.0 左右分栏（移除左侧竖栏 NavSidebar）：左「小组件」栏 + 右「卡片书签」区 =====
  // 左栏仅在至少一个小组件开启时渲染（全关则卡片区独占整宽，不留空列）；
  // 比例 = settings.widgetColRatio（页面设置 → 外观与背景 → 左侧小组件栏宽度，15–50%，默认 33%）。
  const widgetColRatio = Math.min(50, Math.max(15, Math.round(settings.widgetColRatio ?? 33)));
  const hasSideWidgets =
    settings.clockEnabled === true ||
    !!settings.weatherCfg ||
    (settings.countdowns || []).length > 0 ||
    settings.calculatorEnabled === true ||
    settings.quoteEnabled === true ||
    settings.calendarEnabled === true ||
    settings.todoEnabled === true;
  const [importModalOpen, setImportModalOpen] = useState(false);

  // v1.51.11：项目 CRUD 直接对 zones 做不可变更新并落盘，不再经 NavEditor 中转
  const openAddApp = (groupId: string) => setAppModal({ open: true, initial: null, groupId });
  // v1.52.1：顶栏「＋添加项目」默认归属分组 = 当前分区首分组；「全部」视图 = 首个有分组的分区首分组
  const defaultAddGroupId = (): string | undefined => {
    if (isAll) return zones.find((z) => (z.groups || []).length > 0)?.groups[0]?.id;
    return activeZone?.groups[0]?.id;
  };
  const openEditApp = (app: NavAppItem) => setAppModal({ open: true, initial: app, groupId: undefined });
  // 编辑时切换分组，旧分组必须移除同 id 条目（保留 NavEditor 时代的跨分组移动语义）
  const handleSaveApp = (groupId: string, app: NavAppItem) => {
    const next = zones.map((z) => ({
      ...z,
      groups: z.groups.map((g) => {
        if (g.id === groupId) {
          const apps = g.apps || [];
          const exists = apps.some((a) => a.id === app.id);
          return { ...g, apps: exists ? apps.map((a) => (a.id === app.id ? app : a)) : [...apps, app] };
        }
        return { ...g, apps: (g.apps || []).filter((a) => a.id !== app.id) };
      }),
    }));
    onSaveNavZones(next);
    setAppModal(APP_MODAL_CLOSED);
  };
  // 编辑态删除项目：从所有分区/分组移除同 id 条目并落盘
  const handleDeleteApp = (appId: string) => {
    onSaveNavZones(
      zones.map((z) => ({ ...z, groups: z.groups.map((g) => ({ ...g, apps: (g.apps || []).filter((a) => a.id !== appId) })) })),
    );
    setAppModal(APP_MODAL_CLOSED);
  };

  // v1.51.19：编辑态拖拽——跨分组 / 跨分区移动（拖到卡片=插到该卡前，落到空白=追加到末尾）。
  // v1.52.10：撤销同分区硬校验；zones 全局剥离同 id 项目 + 按目标 groupId 插入，天然支持跨分区。
  const moveApp = (appId: string, fromGroupId: string, toGroupId: string, beforeAppId?: string) => {
    let app: NavAppItem | undefined;
    const stripped = zones.map((z) => ({
      ...z,
      groups: z.groups.map((g) => {
        const apps = g.apps || [];
        const idx = apps.findIndex((a) => a.id === appId);
        if (idx >= 0) {
          app = apps[idx];
          return { ...g, apps: apps.filter((a) => a.id !== appId) };
        }
        return g;
      }),
    }));
    if (!app) return;
    const next = stripped.map((z) => ({
      ...z,
      groups: z.groups.map((g) => {
        if (g.id === toGroupId) {
          const apps = [...(g.apps || [])];
          let insertAt = apps.length;
          if (beforeAppId) {
            const bi = apps.findIndex((a) => a.id === beforeAppId);
            if (bi >= 0) insertAt = bi;
          }
          apps.splice(insertAt, 0, app as NavAppItem);
          return { ...g, apps };
        }
        return g;
      }),
    }));
    onSaveNavZones(next);
  };
  const onCardDragStart = (appId: string, fromGroupId: string) => setDrag({ appId, fromGroupId });
  const onCardDragEnd = () => setDrag(null);
  const onCardDrop = (targetAppId: string, targetGroupId: string) => {
    if (!drag) return;
    moveApp(drag.appId, drag.fromGroupId, targetGroupId, targetAppId);
    setDrag(null);
  };
  // 「全部」视图下按 appId 解析真实归属分组（拖拽跨组用）
  const resolveGroupOf = (appId: string): string | undefined => {
    for (const z of zones) for (const g of z.groups || []) if ((g.apps || []).some((a) => a.id === appId)) return g.id;
    return undefined;
  };

  // ===== v1.54.0 网格自由布局（#15）：拖拽落位 / 尺寸档位，更新 app.grid 并落盘 =====
  const updateAppGrid = (appId: string, groupId: string, patch: Partial<NavAppGrid>) => {
    const next = zones.map((z) => ({
      ...z,
      groups: z.groups.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          apps: (g.apps || []).map((a) => {
            if (a.id !== appId) return a;
            const cur = a.grid || { x: 0, y: 0, w: a.embed ? 2 : 1, h: a.embed ? 2 : 1 };
            return { ...a, grid: { ...cur, ...patch } };
          }),
        };
      }),
    }));
    onSaveNavZones(next);
  };
  const handleGridMove = useCallback(
    (appId: string, groupId: string, grid: NavAppGrid) => updateAppGrid(appId, groupId, grid),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [zones, onSaveNavZones],
  );
  // ===== v1.54.0 卡片右键复制（#17）：同组追加副本（新 id / 名称加「副本」/ 网格坐标回落自动分配） =====
  const duplicateApp = (app: NavAppItem) => {
    const gid = resolveGroupOf(app.id);
    if (!gid) return;
    const copy: NavAppItem = {
      ...app,
      id: `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      name: `${app.name} 副本`,
      grid: undefined,
    };
    onSaveNavZones(zones.map((z) => ({ ...z, groups: z.groups.map((g) => (g.id === gid ? { ...g, apps: [...(g.apps || []), copy] } : g)) })));
  };

  // 分区下「添加分组」：在指定分区追加一个空分组（纯分类容器，外观继承所属分区）
  const addGroupToZone = (zoneId: string) => {
    const next = zones.map((z) =>
      z.id === zoneId
        ? { ...z, groups: [...z.groups, { id: `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name: `分组 ${(z.groups.length + 1)}`, apps: [] }] }
        : z,
    );
    onSaveNavZones(next);
    const newGroup = next.find((z) => z.id === zoneId)?.groups.slice(-1)[0];
    // v1.64.2：新建分组后打开「导航页设置」并聚焦该分组；v1.65.8 拆子页后直落「分组」页
    if (newGroup) openPageSettings({ tab: "groups", zoneId, groupId: newGroup.id });
  };

  // 进入页面 / 切换分区时把当前选中分区写回 URL（支持深链回看）
  useEffect(() => {
    if (typeof window === "undefined" || !effectiveTab) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("navTab") !== effectiveTab) {
      url.searchParams.set("navTab", effectiveTab);
      window.history.replaceState({}, "", url.toString());
    }
  }, [effectiveTab]);

  // 白昼模式：auto=跟随系统；light=强制白昼；dark=强制夜间
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const h = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  const resolvedTheme: NavTheme =
    (settings.theme || "auto") === "auto" ? (systemDark ? "dark" : "light") : settings.theme!;

  // ===== v1.53.18 壁纸轮播：绑定目录即播放列表（列表/上传/删除在设置中心 → 图像管理） =====
  const rotateMode = settings.bgMode === "rotate";
  const [wpUrls, setWpUrls] = useState<string[]>([]);
  useEffect(() => {
    if (!rotateMode) { setWpUrls([]); return; }
    let alive = true;
    listNavWallpapersApi()
      .then((r) => { if (alive) setWpUrls((r.entries || []).map((e) => e.url)); })
      .catch(() => { /* 列表失败回落单图/渐变 */ });
    return () => { alive = false; };
  }, [rotateMode]);

  // 轮播索引：随机（避免与当前重复）/ 按修改时间顺序循环
  const [wpIndex, setWpIndex] = useState(0);
  useEffect(() => {
    if (!rotateMode || wpUrls.length === 0) return;
    const intervalMs = (settings.bgRotateSec && settings.bgRotateSec >= 10 ? settings.bgRotateSec : 300) * 1000;
    const t = setInterval(() => {
      if (wpUrls.length <= 1) return;
      if (settings.bgRotateRandom) {
        setWpIndex((prev) => {
          let n = prev;
          while (n === prev) n = Math.floor(Math.random() * wpUrls.length);
          return n;
        });
      } else {
        setWpIndex((prev) => (prev + 1) % wpUrls.length);
      }
    }, intervalMs);
    return () => clearInterval(t);
  }, [rotateMode, wpUrls, settings.bgRotateRandom, settings.bgRotateSec]);

  // 切换前 Image() 预加载（decode 完成后才上屏，防闪烁）
  const currentWp = rotateMode && wpUrls.length ? wpUrls[wpIndex % wpUrls.length] : "";
  const [wpLoadedUrl, setWpLoadedUrl] = useState("");
  useEffect(() => {
    if (!currentWp) { setWpLoadedUrl(""); return; }
    const img = new Image();
    img.onload = () => setWpLoadedUrl(currentWp);
    img.src = currentWp;
    return () => { img.onload = null; };
  }, [currentWp]);

  // 双图层交叉淡入：新图加载完成后切到备图层并翻转 front（背景图 transition-opacity 1s）
  const [wpFront, setWpFront] = useState<"a" | "b">("a");
  const [wpLayers, setWpLayers] = useState<{ a: string; b: string }>({ a: "", b: "" });
  const wpShownRef = useRef("");
  useEffect(() => {
    if (!wpLoadedUrl || wpLoadedUrl === wpShownRef.current) return;
    wpShownRef.current = wpLoadedUrl;
    const next = wpFront === "a" ? "b" : "a";
    setWpLayers((s) => ({ ...s, [next]: wpLoadedUrl }));
    setWpFront(next);
  }, [wpLoadedUrl, wpFront]);

  // 背景层：轮播模式用双图层；单图模式有背景图用图（含模糊），否则回落渐变（按白昼模式分亮/暗）
  const hasBg = rotateMode ? !!wpLayers[wpFront] : !!settings.bgImage;
  const bgLayerStyle: React.CSSProperties = hasBg
    ? {
        backgroundImage: `url("${rotateMode ? wpLayers[wpFront] : settings.bgImage}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        filter: (settings.bgBlur ?? 0) > 0 ? `blur(${settings.bgBlur}px)` : undefined,
      }
    : {};
  // v1.58.0 背景层对齐 FlatNas GridPanel：壁纸 > 纯色（solidBgColor）> 默认渐变（to top #a18cd1 → #fbc2eb）
  const flatnasGradient = "linear-gradient(to top, #a18cd1 0%, #fbc2eb 100%)";
  const fallbackBg = resolvedTheme === "dark"
    ? "bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700"
    : "bg-gradient-to-br from-rose-200 via-fuchsia-200 to-indigo-300";
  const solidBg = typeof settings.solidBgColor === "string" && /^#[0-9a-fA-F]{3,6}$/.test(settings.solidBgColor) ? settings.solidBgColor : "";
  // v1.60.0 批次 C：移动端壁纸（双端独立）
  const mobileBg = typeof settings.mobileBgImage === "string" ? settings.mobileBgImage : "";
  const mobileBgBlur = settings.mobileBgBlur ?? 0;

  // ===== v1.65.1 描述文字自动跟随背景 =====
  // 卡片描述落在页面背景之上（卡片之外），固定浅灰字在深色壁纸上几乎不可见。
  // 这里采样「当前真正生效的背景」的平均亮度，叠加白昼遮罩后判断用浅色字还是深色字。
  // 生效背景优先级与渲染层一致：移动端壁纸（<768px）> 轮播当前帧 / 单图壁纸 > 纯色 > 主题渐变。
  const [isNarrow, setIsNarrow] = useState<boolean>(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = (e: MediaQueryListEvent) => setIsNarrow(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const activeBgUrl = isNarrow && mobileBg
    ? mobileBg
    : rotateMode
      ? (wpLayers[wpFront] || "")
      : (settings.bgImage || "");
  const [bgImageLum, setBgImageLum] = useState<number | null>(null);
  useEffect(() => {
    if (!activeBgUrl) {
      setBgImageLum(null);
      return;
    }
    let alive = true;
    void imageLuminance(activeBgUrl).then((v) => {
      if (alive) setBgImageLum(v);
    });
    return () => {
      alive = false;
    };
  }, [activeBgUrl]);
  // 无壁纸时按纯色 / 主题取亮度；默认渐变（#a18cd1→#fbc2eb）实测亮度 0.31–0.65，
  // 取 0.62 偏亮侧 ⇒ 描述用深色字 + 白色投影（比白字贴在粉色端可读性更好）
  // 壁纸采样失败（跨域/超时）按 0.55 兜底，配合双向文字投影仍可读
  const bgBaseLum = activeBgUrl
    ? (bgImageLum ?? 0.55)
    : solidBg
      ? (hexLuminance(solidBg) ?? 0.62)
      : resolvedTheme === "dark"
        ? 0.06
        : 0.62;
  const descOnDark = bgBaseLum * (1 - maskPct / 100) < 0.5;

  const navNetworkMode: NavNetworkMode = settings.navNetworkMode || "auto";

  return (
    <div
      className={`relative isolate min-h-full p-6 overflow-hidden ${!hasBg && !solidBg && resolvedTheme === "dark" ? fallbackBg : ""}`}
      style={{ background: hasBg ? undefined : solidBg ? solidBg : resolvedTheme === "dark" ? undefined : flatnasGradient }}
    >
      {/* v1.64.0：左侧竖栏（NavSidebar）已移除——分区切换由顶部标签条承担，
          导入书签入口移到「分区与分组设置」弹窗；左三分之一改为小组件栏（见下方分栏） */}
      {/* 背景图层（置于内容之下，模糊仅作用于背景图；轮播双图层交叉淡入） */}
      {rotateMode && (
        <>
          {wpLayers.a && (
            <div
              className={`absolute inset-[-24px] -z-20 transition-opacity duration-1000 ${mobileBg ? "hidden md:block" : ""}`}
              style={{ ...bgLayerStyle, backgroundImage: `url("${wpLayers.a}")`, opacity: wpFront === "a" ? 1 : 0 }}
              aria-hidden="true"
            />
          )}
          {wpLayers.b && (
            <div
              className={`absolute inset-[-24px] -z-20 transition-opacity duration-1000 ${mobileBg ? "hidden md:block" : ""}`}
              style={{ ...bgLayerStyle, backgroundImage: `url("${wpLayers.b}")`, opacity: wpFront === "b" ? 1 : 0 }}
              aria-hidden="true"
            />
          )}
        </>
      )}
      {!rotateMode && hasBg && <div className={`absolute inset-[-24px] -z-20 ${mobileBg ? "hidden md:block" : ""}`} style={bgLayerStyle} aria-hidden="true" />}
      {/* v1.60.0 移动端壁纸层（FlatNas 双端独立）：md 以下显示，独立模糊 */}
      {mobileBg && (
        <div
          className="absolute inset-[-24px] -z-20 md:hidden bg-cover bg-center"
          style={{ backgroundImage: `url("${mobileBg}")`, filter: mobileBgBlur > 0 ? `blur(${mobileBgBlur}px)` : undefined }}
          aria-hidden="true"
        />
      )}
      {/* v1.56.0 白昼模式背景遮罩（FlatNas）：按时间段调整浓度，白天 6:00–18:00 / 夜间 18:00–6:00 */}
      {maskPct > 0 && <div className="absolute inset-0 -z-10 bg-black pointer-events-none" style={{ opacity: maskPct / 100 }} aria-hidden="true" />}
      {/* 环境天气效果（纯前端 canvas，置于内容之下、背景之上）；v1.56.0 天气联动：手动选择优先，未选时按天气源返回雨/雪自动启用 */}
      <WeatherEffect weather={settings.weather && settings.weather !== "none" ? settings.weather : autoWeather || "none"} />

      {/* 分区标签条 + 顶栏图标条（v1.52.1：编辑 | ＋添加项目 | ⚙分区/分组设置 | 页面设置） */}
      {/* v1.52.4：标签条下不再固定 mb-5，首个分组距分区的距离由分区级 zoneFirstGroupGap 控制 */}
      <div className={`flex items-center gap-2 flex-wrap relative ${settings.topBarLayout === "reversed" ? "flex-row-reverse" : ""}`}>
        {renderZones.length === 0 && (
          <span className="text-[13px] text-white/80 px-1">还没有导航分区</span>
        )}
        {renderZones.map((z) => {
          // 角标 = 该分区下应用总数
          const count = (z.groups || []).reduce((s, g) => s + (g.apps?.length || 0), 0);
          const active = z.id === effectiveTab;
          return (
            <button
              key={z.id}
              onClick={() => setNavTab(z.id)}
              // v1.52.10：分区标签恢复为跨分区放置目标，松手落到该分区首分组
              onDragOver={editMode ? (e) => e.preventDefault() : undefined}
              onDrop={
                editMode
                  ? (e) => {
                      e.preventDefault();
                      if (drag) {
                        const firstGroup = z.groups[0];
                        if (firstGroup) moveApp(drag.appId, drag.fromGroupId, firstGroup.id);
                        setDrag(null);
                      }
                    }
                  : undefined
              }
              // v1.52.22：选中不加粗、字号 15px、白 80% 底；内边距/阴影/紫红文案保留
              className={`rounded-full backdrop-blur-sm transition-all ${
                active
                  ? "bg-white/80 text-fuchsia-600 shadow-md text-[15px] py-2 px-5"
                  : "bg-white/60 text-slate-600 hover:bg-white/85 hover:opacity-90 text-[13px] py-1.5 px-4 opacity-30"
              } ${dragActive ? "ring-2 ring-fuchsia-400/70" : ""}`}
            >
              {z.name}
              <span className={`ml-1.5 text-[11px] ${active ? "text-fuchsia-400" : "text-slate-400"}`}>
                {count}
              </span>
            </button>
          );
        })}
        {/* 全部：合并显示所有分区的分组（v1.51.19） */}
        <button
          key="__all__"
          onClick={() => setNavTab("__all__")}
          className={`rounded-full backdrop-blur-sm transition-all ${
            isAll
              ? "bg-white/80 text-fuchsia-600 shadow-md text-[15px] py-2 px-5"
              : "bg-white/60 text-slate-600 hover:bg-white/85 hover:opacity-90 text-[13px] py-1.5 px-4 opacity-30"
          }`}
          title="显示全部分区的分组"
        >
          全部
        </button>
        {/* v1.58.0 顶栏反转（FlatNas 标准/反转布局）：flex-row-reverse 下用 mr-auto 把工具条推到左侧 */}
        <div className={`flex items-center gap-2 ${settings.topBarLayout === "reversed" ? "mr-auto" : "ml-auto"}`}>
          {/* v1.52.1：入口收敛为顶栏图标条（四入口顺序锁定见 check-nav），分组行不再带 ＋/齿轮 */}
          <button
            onClick={() => setEditMode((v) => !v)}
            className={`flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[13px] font-medium shadow-sm backdrop-blur-sm transition-colors ${
              editMode
                ? "text-white bg-fuchsia-600 hover:bg-fuchsia-700"
                : "text-slate-600 bg-white/75 hover:bg-white"
            }`}
            title={editMode ? "退出编辑模式" : "进入编辑模式（开启后可编辑已添加的项目）"}
          >
            <Pencil size={13} /> {editMode ? "退出编辑" : "编辑"}
          </button>
          <button
            onClick={() => openAddApp(defaultAddGroupId() || "")}
            disabled={!defaultAddGroupId()}
            className="w-8 h-8 rounded-full bg-white/85 text-fuchsia-600 flex items-center justify-center shadow-sm backdrop-blur-sm hover:bg-white hover:scale-105 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
            title="添加项目（默认加入当前分区首个分组，可在弹窗中改选分组）"
          >
            <Plus size={15} />
          </button>
          {/* v1.64.2：原「分区与分组设置」齿轮入口已并入「导航页设置 → 分区与分组」，
              顶栏收敛为三入口：编辑 / 添加项目 / 导航页设置（+ 描述显隐）。
              本入口默认落「外观与背景」（继承原「页面设置」语义），分区与分组为其中一分类 */}
          <button
            onClick={() => openPageSettings({ zoneId: isAll ? undefined : effectiveTab })}
            className="w-8 h-8 rounded-full bg-white/85 text-rose-600 flex items-center justify-center shadow-sm backdrop-blur-sm hover:bg-white hover:scale-105 transition-all"
            title="导航页设置（外观与背景 / 分区与分组 / 搜索栏 / 小组件 / 网络与模式）"
          >
            <SlidersHorizontal size={15} />
          </button>
          {/* v1.63.0：卡片描述显隐（右上角最外侧）——v1.65.6 起为**会话内临时开关**：
              开启后描述单行显示在卡片占位之外的正下方；刷新页面回到隐藏，不写任何存储 */}
          <button
            onClick={onToggleCardDesc}
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur-sm hover:scale-105 transition-all ${
              showCardDesc
                ? "bg-fuchsia-600 text-white hover:bg-fuchsia-700"
                : "bg-white/85 text-fuchsia-600 hover:bg-white"
            }`}
            title={showCardDesc ? "隐藏卡片描述（当前：卡片下方显示）" : "显示卡片描述（显示在卡片下方）"}
            aria-pressed={showCardDesc}
          >
            <AlignLeft size={15} />
          </button>
        </div>
      </div>

      {/* ===== v1.54.0 搜索栏（全局作用，保持全宽；不随左栏收窄，避免引擎胶囊溢出） ===== */}
      {settings.searchBarEnabled && (
        <NavSearchBar engines={settings.searchEngines || []} onQuery={setNavQuery} editMode={editMode} />
      )}

      {/* ===== v1.64.0 左右分栏：左「小组件」栏（比例可调）+ 右「卡片书签」区 =====
          左栏宽度 = widgetColRatio（默认 33%），md 以下自动堆叠为上下（先小组件后卡片）；
          小组件传 fill 撑满栏宽（原本是横排时的固定宽 220–260px）。 */}
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        {hasSideWidgets && (
          <aside
            className="w-full md:flex-none md:w-[var(--widget-col)] min-w-0 flex flex-col gap-3"
            style={{ "--widget-col": `${widgetColRatio}%` } as React.CSSProperties}
            aria-label="小组件栏"
          >
            {/* v1.59.0 照搬 FlatNas ClockWeatherWidget：时钟+天气双开时用动态渐变组合卡替代两张独立卡 */}
            {settings.clockEnabled && settings.weatherCfg ? (
              <NavClockWeather fill />
            ) : (
              <>
                {settings.clockEnabled && <NavClock />}
                {settings.weatherCfg && <NavWeatherWidget />}
              </>
            )}
            {settings.calendarEnabled && <NavCalendar fill />}
            {settings.todoEnabled && <NavTodos fill />}
            <NavCountdowns items={settings.countdowns || []} fill />
            {settings.calculatorEnabled && <NavCalculator fill />}
            {settings.quoteEnabled && <NavQuote fill />}
          </aside>
        )}

        <div className="flex-1 min-w-0 w-full">
      {queryLower && sections.length === 0 && (
        <p className="text-[13px] text-white/80 px-1 py-6">没有匹配「{navQuery.trim()}」的卡片</p>
      )}

      {activeZone || isAll ? (
        <div>
          {sections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-white/40 bg-white/30 backdrop-blur-sm text-white">
              <Compass size={36} className="mb-3 opacity-90" />
              <p className="text-sm">
                {dragActive && !isAll
                  ? "该分区还没有分组，请先在分区与分组设置里新建分组后再拖入"
                  : isAll ? "还没有任何导航分组" : `分区「${activeZone?.name}」下还没有分组`}
              </p>
              <button
                onClick={() => (isAll ? openPageSettings({ tab: "zones" }) : addGroupToZone(activeZone!.id))}
                className="mt-4 px-4 py-2 text-sm text-white bg-rose-500 rounded-full hover:bg-rose-600 shadow-md transition-colors"
              >
                {isAll ? "新建分区" : "添加分组"}
              </button>
            </div>
          ) : (
            shownSections.map(({ zone, group, firstInZone }) => (
              <NavBoard
                key={group.id}
                group={group}
                zoneCfg={zone}
                zoneTag={isAll ? zone.name : undefined}
                isFirstGroup={firstInZone}
                iconMap={navIconMap}
                editMode={editMode}
                // v1.52.10：所有分区的卡片墙均可接收放置，「全部」视图下可直接跨分区拖入
                dragActive={dragActive}
                onEditApp={openEditApp}
                navNetworkMode={navNetworkMode}
                resolveGroupOf={isAll ? resolveGroupOf : undefined}
                onCardDragStart={onCardDragStart}
                onCardDragEnd={onCardDragEnd}
                onCardDrop={onCardDrop}
                onAppContextMenu={openAppContextMenu}
                gridEnabled={NAV_GRID_FREE_LAYOUT}
                onGridMove={handleGridMove}
                hoverEffect={settings.hoverEffect || "scale"}
                showCardDesc={showCardDesc}
                descOnDark={descOnDark}
              />
            ))
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl border border-white/40 bg-white/30 backdrop-blur-sm text-white">
          <Compass size={36} className="mb-3 opacity-90" />
          <p className="text-sm">还没有导航分区，点下方「新建分区」按钮开始</p>
          <div className="flex items-center gap-2 mt-4">
            <button
              onClick={() => openPageSettings({ tab: "zones" })}
              className="px-4 py-2 text-sm text-white bg-rose-500 rounded-full hover:bg-rose-600 shadow-md transition-colors"
            >
              新建分区
            </button>
            {/* v1.56.0：一键填充示例分区（FlatNas 首次启动自动填充的本地化映射） */}
            <button
              onClick={fillSampleZones}
              className="px-4 py-2 text-sm text-slate-700 bg-white/85 rounded-full hover:bg-white shadow-md transition-colors"
              title="填充一个示例分区（常用服务 + 开发工具/影音娱乐两组卡片），可随意改名与删除"
            >
              一键填充示例
            </button>
          </div>
        </div>
      )}
        </div>
      </div>

      {/* v1.56.0 按组分页翻页条（FlatNas WEB 端展现方式）：点圆点/箭头翻页、键盘 ←/→；pagingDisabled 时隐藏锁定当前页 */}
      {pagedMode && !pagingDisabled && (
        <div className="flex items-center justify-center gap-1.5 mt-6">
          <button
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            disabled={safePageIndex === 0}
            className="w-7 h-7 rounded-full bg-white/70 text-slate-600 flex items-center justify-center hover:bg-white disabled:opacity-30"
            title="上一分组（←）"
          >
            ‹
          </button>
          {sections.map((s, i) => (
            <button
              key={s.group.id}
              onClick={() => setPageIndex(i)}
              className={`w-2 h-2 rounded-full transition-all ${i === safePageIndex ? "bg-white w-5" : "bg-white/40 hover:bg-white/70"}`}
              title={`${s.zone.name} · ${s.group.name}`}
            />
          ))}
          <button
            onClick={() => setPageIndex((p) => Math.min(sections.length - 1, p + 1))}
            disabled={safePageIndex >= sections.length - 1}
            className="w-7 h-7 rounded-full bg-white/70 text-slate-600 flex items-center justify-center hover:bg-white disabled:opacity-30"
            title="下一分组（→）"
          >
            ›
          </button>
          <span className="text-[12px] text-white/70 ml-1 tabular-nums">{safePageIndex + 1} / {sections.length}</span>
        </div>
      )}

      {/* v1.65.9：页脚统计固定到视口左下角（原 FlatNas 文档流底部居中）；
          总/今日访问为服务端计数，在线时长为页面停留时间。z-20 让位于右键菜单(z-[900])与弹窗 */}
      {settings.visitorStatsEnabled === true && (
        <footer className="fixed bottom-3 left-6 z-20 rounded-lg bg-black/25 px-2.5 py-1 text-left text-[11px] text-white/80 backdrop-blur-sm">
          访问统计 · 总访问 {visitStats?.total ?? "—"} · 今日 {visitStats?.today ?? "—"} · 在线 {fmtOnline(onlineSec)}
        </footer>
      )}

      {/* v1.57.0 浏览器书签导入弹窗（侧边栏 → 导入书签） */}
      {importModalOpen && (
        <NavBookmarkImportModal
          existingZones={renderZones}
          onSave={(next) => { setPreviewZones(next); onSaveNavZones(next); }}
          onClose={() => setImportModalOpen(false)}
        />
      )}

      {/* v1.52.19 卡片右键菜单：①另一种网络模式打开 ②编辑 ③删除
          v1.54.0（#17/#15）：+ 复制项目 + 移动到分组（全部组平铺）+ 尺寸档位（网格模式） */}
      {ctxMenu && (() => {
        const fromGid = resolveGroupOf(ctxMenu.app.id);
        const gridMode = NAV_GRID_FREE_LAYOUT;
        const sizePresets: [number, number][] = [[0.5, 1], [1, 1], [1.5, 1], [2, 1], [2.5, 1], [1, 2], [1.5, 2], [2, 2], [3, 2], [2, 3], [4, 2]];
        return (
          <>
            <div
              className="fixed inset-0 z-[900]"
              onClick={() => setCtxMenu(null)}
              onContextMenu={(e) => { e.preventDefault(); setCtxMenu(null); }}
            />
            <div
              className="fixed z-[901] min-w-[170px] max-h-[70vh] overflow-y-auto rounded-xl bg-white shadow-xl border border-slate-200 py-1"
              style={{ left: ctxMenu.x, top: ctxMenu.y }}
            >
              <button
                type="button"
                disabled={!ctxMenu.altUrl}
                onClick={() => { window.open(ctxMenu.altUrl, "_blank", "noopener"); setCtxMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-left"
              >
                {ctxMenu.altZone === "internet" ? <Globe size={13} /> : <House size={13} />}
                {ctxMenu.altZone === "internet" ? "外网链接打开" : "内网链接打开"}
              </button>
              <button
                type="button"
                onClick={() => { openEditApp(ctxMenu.app); setCtxMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50 text-left"
              >
                <Pencil size={13} /> 编辑
              </button>
              <button
                type="button"
                onClick={() => { duplicateApp(ctxMenu.app); setCtxMenu(null); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50 text-left"
              >
                <Copy size={13} /> 复制项目
              </button>
              {fromGid && (
                <>
                  <div className="px-3 pt-1.5 pb-0.5 text-[11px] text-slate-400">移动到分组</div>
                  {zones.flatMap((z) =>
                    (z.groups || []).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        disabled={g.id === fromGid}
                        onClick={() => { moveApp(ctxMenu.app.id, fromGid, g.id); setCtxMenu(null); }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed text-left pl-6"
                      >
                        <FolderInput size={12} /> {z.name} · {g.name}
                      </button>
                    )),
                  )}
                </>
              )}
              {gridMode && fromGid && (
                <>
                  <div className="px-3 pt-1.5 pb-0.5 text-[11px] text-slate-400">卡片尺寸（格）</div>
                  <div className="flex flex-wrap gap-1 px-3 pb-1.5">
                    {sizePresets.map(([w, h]) => (
                      <button
                        key={`${w}x${h}`}
                        type="button"
                        onClick={() => { updateAppGrid(ctxMenu.app.id, fromGid, { w, h }); setCtxMenu(null); }}
                        className="px-2 py-1 text-[11px] rounded-md border border-slate-200 text-slate-600 hover:bg-fuchsia-50 hover:border-fuchsia-300"
                      >
                        {w}×{h}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`确定删除项目「${ctxMenu.app.name}」？`)) handleDeleteApp(ctxMenu.app.id);
                  setCtxMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-rose-600 hover:bg-rose-50 text-left"
              >
                <Trash2 size={13} /> 删除
              </button>
            </div>
          </>
        );
      })()}

      {/* 添加 / 编辑项目弹窗（v1.51.11：不再经 NavEditor，直接落盘） */}
      {appModal.open && (
        <NavAppModal
          zones={zones}
          containers={containers}
          iconMap={navIconMap}
          onIconLibChanged={refreshNavIconMap}
          initial={appModal.initial}
          initialGroupId={appModal.groupId || effectiveTab || undefined}
          onSave={handleSaveApp}
          onDelete={handleDeleteApp}
          onClose={() => setAppModal(APP_MODAL_CLOSED)}
        />
      )}

      {/* 导航页设置弹窗（v1.64.2：原「页面设置」；分区与分组设置作为 zones 分类内嵌） */}
      {navPageSettingsOpen && (
        <NavPageSettingsModal
          initial={settings}
          initialTab={pageSettingsTab}
          initialZoneId={pageSettingsZoneId}
          initialGroupId={pageSettingsGroupId}
          zones={zones}
          onSaveNavZones={(next) => {
            onSaveNavZones(next);
            // v1.52.5：不清预览，交给 navZones 落盘后的 effect 撤销（保存瞬间无闪回）
            // 当前选中的分区被删时回落第一个（原保存时的回落语义）
            if (effectiveTab && !next.some((z) => z.id === effectiveTab)) setNavTab(next[0]?.id || "");
          }}
          onPreviewZones={handlePreviewZones}
          // v1.64.0：导入书签入口从已移除的左侧竖栏迁到分区与分组面板底部
          onImportBookmarks={() => {
            setNavPageSettingsOpen(false);
            setImportModalOpen(true);
          }}
          onSave={(s) => {
            onSaveNavPageSettings(s);
            setNavPageSettingsOpen(false);
          }}
          onClose={() => setNavPageSettingsOpen(false)}
        />
      )}
    </div>
  );
}
