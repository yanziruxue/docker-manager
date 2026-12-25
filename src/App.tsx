import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { TopBar } from "./components/TopBar";
import { Dashboard } from "./pages/Dashboard";
import { NavPage } from "./pages/NavPage";
import { Containers, ContainerDetailModal } from "./pages/Containers";
import { Stacks } from "./pages/Stacks";
import { Images } from "./pages/Images";
import { Volumes } from "./pages/Volumes";
import { NetworkManager } from "./pages/NetworkManager";
import { Settings, SETTINGS_SECTIONS } from "./pages/Settings";
import { Notifications } from "./pages/Notifications";
import {
  fetchEngines,
  fetchActiveEngineId,
  setActiveEngineIdApi,
  fetchEngineContainers,
  fetchEngineImages,
  fetchEngineVolumes,
  fetchEngineStacks,
  fetchEngineActivity,
  fetchActivitiesPage,
  fetchSettings,
  saveSettingsApi,
  fetchNavGroups,
  saveNavGroupsApi,
  fetchNavPageSettings,
  saveNavPageSettingsApi,
  listCustomIconsApi,
  checkUpdateApi,
  applyUpdateApi,
  fetchAppVersion,
  getAuthInitStatus,
  getMe,
  ping,
  logout,
  ApiError,
  checkImageUpdatesApi,
  getImageUpdateStatusApi,
  removeContainerApi,
  getNetworkZoneApi,
  type AuthUser,
} from "./api";
import { addOpLog } from "./opLog";
import { ConfirmDialog } from "./components/Modal";
import { loadWebuiZoneMode, type WebuiZoneMode, type WebuiZone } from "./webui-url";
import { waitForRestartAndReload } from "./lib/restart-wait";
import { SetupWizard } from "./components/auth/SetupWizard";
import { LoginPage } from "./components/auth/LoginPage";
import {
  transformContainers,
  transformImages,
  transformVolumes,
  transformStacks,
  transformActivityLogs,
} from "./transforms";
// v1.53.11：镜像↔容器关联精确判定（digest 优先 + 名称精确兜底，修复升级前后多 tag 全部误报关联）
import { containerMatchesImage } from "./image-association";
import type { PageKey, Container, DockerImage, DockerVolume, DockerEngine, Stack, SystemSettings, ActivityLog, EngineResourceStats, UpdateInfo, ImageUpdateDetail, ImageUpdateSummaryView, ImageUpdateStatusView, ResourceTag, NavZone, NavAppItem, NavPageSettings } from "./types";
import { randomTagColor } from "./components/TagPicker";
import {
  shouldAutoFillIcon,
  iconNameCandidates,
  pickCustomIcon,
  type CustomIconsPayload,
} from "./custom-icons";

/** 自定义图标库拉取失败时的空映射：所有页面回落原有图标方案，绝不因新接口异常丢数据 */
const EMPTY_CUSTOM_ICONS: CustomIconsPayload = { bound: false, dir: "", error: "", entries: [], map: {} };

/** 把后端检查明细摊平成 { repo:tag -> 是否有更新 }；多 tag 镜像的每个标签都写入，保证表格逐行能匹配 */
function toRefMap(details: ImageUpdateDetail[]): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const d of details) {
    const refs = d.refs && d.refs.length > 0 ? d.refs : [d.image];
    for (const ref of refs) out[ref] = d.hasUpdate;
  }
  return out;
}

/** 合法页面键（v1.50.7 提升到模块级：sessionStorage 恢复与登录默认页共用） */
const VALID_PAGES: PageKey[] = [
  "navigation", "dashboard", "containers", "stacks", "images",
  "volumes", "networks", "notifications", "settings",
];

/** 页面显示控制（v1.51.4）：取第一个可见（非隐藏、非 settings）页面作为回落页 */
const PAGE_FALLBACK_ORDER: PageKey[] = [
  "dashboard", "containers", "stacks", "images", "volumes", "networks", "notifications", "navigation",
];
function firstVisiblePage(hidden: PageKey[]): PageKey {
  const v = PAGE_FALLBACK_ORDER.find((p) => p !== "settings" && !hidden.includes(p));
  return v ?? "settings";
}

/** 会话级页面记忆（v1.50.7）：刷新后保持刷新前页面；新开标签/新会话不携带，仍走默认页 */
const PAGE_STORAGE_KEY = "dmgr.page";
function readStoredPage(): PageKey | null {
  try {
    const v = sessionStorage.getItem(PAGE_STORAGE_KEY);
    return v && VALID_PAGES.includes(v as PageKey) ? (v as PageKey) : null;
  } catch {
    return null;
  }
}

/**
 * 卡片描述显隐（v1.65.6）——**纯会话内临时开关，不落盘**。
 *
 * 需求：顶栏「描述显隐」只是临时查看用，刷新页面（或重进导航页）必须回到隐藏状态。
 * 因此不写 localStorage、也不写服务端 pageSettings：App 内 state 初始 false，
 * 点击只改本机内存，刷新即复位。页面设置里也不再暴露该字段（历史配置键读取时自动剥离）。
 */

export default function App() {
  const [page, setPage] = useState<PageKey>(() => readStoredPage() ?? "dashboard");

  // 引擎状态
  const [engines, setEngines] = useState<DockerEngine[]>([]);
  const [activeEngineId, setActiveEngineIdState] = useState<string>("");
  const activeEngine = engines.find((e) => e.id === activeEngineId);

  // 引擎数据
  const [containers, setContainers] = useState<Container[]>([]);
  const [images, setImages] = useState<DockerImage[]>([]);
  const [volumes, setVolumes] = useState<DockerVolume[]>([]);
  const [stacks, setStacks] = useState<Stack[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  // 通知中心分页状态（持久化事件日志，支持滚动加载历史）
  const [activitiesTotal, setActivitiesTotal] = useState(0);
  const [activitiesHasMore, setActivitiesHasMore] = useState(false);
  const [activitiesLoadingMore, setActivitiesLoadingMore] = useState(false);
  const [resourceStats, setResourceStats] = useState<EngineResourceStats | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  // 导航分区（v1.52.0：分区→分组→卡片三级结构；独立 state，不借道 settings / SystemSettings）
  const [navZones, setNavZones] = useState<NavZone[]>([]);
  // 导航页「页面设置」（v1.51.8：整页外观/环境，独立 state，不借道 settings / SystemSettings）
  const [navPageSettings, setNavPageSettings] = useState<NavPageSettings>({});
  // v1.65.6：描述显隐只在本会话内有效（初始隐藏，刷新即复位），不写 localStorage / 服务端
  const [navShowCardDesc, setNavShowCardDesc] = useState<boolean>(false);
  // v1.65.0 导航页顶栏自动收起：仅导航页生效，受「导航页设置 → 外观与背景」开关控制（默认开）。
  // 顶栏以 fixed 覆盖层呈现——收起时整体上移离场、页面铺满，滑出时覆盖在内容之上（不推挤布局）。
  const navTopBarAutoHide = page === "navigation" && navPageSettings.topBarAutoHide !== false;
  const [topBarRevealed, setTopBarRevealed] = useState(false);
  const topBarHideTimer = useRef<number | null>(null);
  // 进入导航页 / 切页一律先收起（每次回到导航页都是满屏状态）
  useEffect(() => {
    setTopBarRevealed(false);
  }, [page, navTopBarAutoHide]);
  // 触顶滑出 / 移开收回：鼠标进入页面最上方 8px 即展开；离开顶栏（56px）下方约 900ms 后收回。
  // 顶栏内的 8–56px 区间不启动收回定时器（否则在顶栏内移动就闪回）。
  useEffect(() => {
    if (!navTopBarAutoHide) return;
    const clearHide = () => {
      if (topBarHideTimer.current !== null) {
        window.clearTimeout(topBarHideTimer.current);
        topBarHideTimer.current = null;
      }
    };
    const onMove = (e: MouseEvent) => {
      if (e.clientY <= 8) {
        clearHide();
        setTopBarRevealed(true);
      } else if (e.clientY > 64) {
        if (topBarHideTimer.current === null) {
          topBarHideTimer.current = window.setTimeout(() => {
            topBarHideTimer.current = null;
            setTopBarRevealed(false);
          }, 900);
        }
      } else {
        clearHide();
      }
    };
    window.addEventListener("mousemove", onMove);
    return () => {
      window.removeEventListener("mousemove", onMove);
      clearHide();
    };
  }, [navTopBarAutoHide]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  // 镜像版本检查结果（进页面读缓存，点「检查更新」重算）；byRef 以 repo:tag 为键匹配表格行
  const [imageUpdateStatus, setImageUpdateStatus] = useState<ImageUpdateStatusView | null>(null);
  const [imageUpdateError, setImageUpdateError] = useState<string | null>(null);
  // 应用自身（OTA）更新信息：**单一数据源** —— 同时驱动全局侧边栏「设置中心」角标
  // 与「设置中心 → 系统更新」页展示（进入页面即显示已检测到的更新，无需再手动点「检查更新」）
  const [appUpdateInfo, setAppUpdateInfo] = useState<UpdateInfo | null>(null);
  /** 后端实际运行的版本号（侧栏展示用，避免浏览器缓存旧前端导致版本显示滞后） */
  const [runtimeVersion, setRuntimeVersion] = useState("");
  const appUpdateAvailable = !!appUpdateInfo?.hasUpdate;
  // 最新 settings 引用：6 小时定时轮询的 doCheck 闭包需读取用户最新保存的 autoUpdate / ignoredVersion
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // ============ 鉴权门卫 ============
  // authState: loading(启动检测) → setup(首次初始化) / login(未登录) / reinit(账号待重新设置) / authed(已登录)
  const [authState, setAuthState] = useState<"loading" | "setup" | "login" | "reinit" | "authed">("loading");
  const [me, setMe] = useState<AuthUser | null>(null);
  /** 登录页顶部提示（账号重新设置完成后，引导用新凭据登录） */
  const [loginNotice, setLoginNotice] = useState<string | undefined>(undefined);
  /** 安装时选定的服务运行账户（非空 ⇒ 初始设置页锁定用户名不可改，v1.40.6） */
  const [lockedUsername, setLockedUsername] = useState<string>("");
  /**
   * 当前「会话超时（毫秒）」：由 /auth/me 下发的 sessionTimeout（分钟）驱动。
   * 用于把活动续期节流与探活间隔按设置值自适应 —— 超时设成 1 分钟时若仍固定 30s 节流 + 60s 探活，
   * 实际退出时间会明显偏离设置值。服务端 expiresAt 仍是唯一权威，前端不据此主动登出。
   */
  const [sessionTtlMs, setSessionTtlMs] = useState(30 * 60 * 1000);

  // 启动检测：并发判断「是否已初始化」与「当前是否已登录」
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [init, meRes] = await Promise.all([
          getAuthInitStatus().catch(() => ({ initialized: false, needsReinit: false, serviceUsername: "" })),
          getMe().catch(() => null),
        ]);
        if (cancelled) return;
        // /auth/me 会滑动续期并下发当前会话超时；据此自适应节流与探活（老账号走 reinit 时同样适用）
        if (meRes?.sessionTimeout) {
          setSessionTtlMs(Math.max(60_000, Math.round(meRes.sessionTimeout * 60_000)));
        }
        // 老凭据版本升级后：必须重走一遍「用户名 + 密码 + 找回码」设置。
        // 已有会话说明此前已用旧凭据登录过，可直接进入重设表单；否则先回登录页。
        if (init.needsReinit) {
          if (meRes) setMe(meRes);
          setAuthState(meRes ? "reinit" : "login");
          return;
        }
        if (meRes) {
          setMe(meRes);
          setAuthState("authed");
        } else if (!init.initialized) {
          setAuthState("setup");
          // v1.40.6：记录安装时选定的服务运行账户，初始设置页据此锁定用户名
          setLockedUsername(init.serviceUsername || "");
        } else {
          setAuthState("login");
        }
      } catch {
        if (!cancelled) setAuthState("login");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 运行中会话失效（任意非鉴权接口返回 401）→ 回到登录页
  useEffect(() => {
    const onUnauth = () => {
      setMe(null);
      setAuthState("login");
    };
    window.addEventListener("auth:unauthorized", onUnauth);
    return () => window.removeEventListener("auth:unauthorized", onUnauth);
  }, []);

  // 后端兜底返回 403 REINIT_REQUIRED（账号待重新设置）→ 切到「账号重新设置」流程
  useEffect(() => {
    const onReinit = () => {
      setAuthState((s) => (s === "authed" ? "reinit" : s));
    };
    window.addEventListener("auth:reinit-required", onReinit);
    return () => window.removeEventListener("auth:reinit-required", onReinit);
  }, []);

  // 会话心跳：服务端为「空闲超时（仅真实活动续期）」—— 续期只发生在真实用户活动触发的 /api/auth/me
  // （活动节流 getMe，服务端 renewSession 滑动 expiresAt 并重发 Cookie 同步 maxAge）；业务请求 /
  // 后台数据轮询 / WS 握手经 requireAuth → getSessionUser 只做只读校验、不续期，
  // 因此页面后台轮询不会维持会话，空闲满 TTL 仍能过期。
  // 前端策略（**纯服务端权威，杜绝误踢**）：
  //  - 监听真实用户活动（mousemove/keydown/pointerdown/wheel/touchstart），按 TTL 自适应节流发 /api/auth/me 续期；
  //  - 按 TTL 自适应间隔探活 /api/auth/ping（只读、不续期）：会话真过期时服务端返回 401，
  //    经全局 401 兜底（auth:unauthorized）回到登录页 —— 人离开页面开着也能自动登出；
  //  - **不再用前端本地计时主动登出**：前端无法可靠感知服务端是否仍在续期，本地计时误判会导致
  //    「正在操作却被踢」。唯一登出触发条件 = 服务端 401（任意业务接口或 ping 探活）。
  //  节流 / 探活按「设置的会话超时」自适应：续期节流 = clamp(TTL/4, 5s, 30s)、
  //  探活 = clamp(TTL/6, 5s, 60s)。TTL 很短（如 1 分钟）时固定 30s/60s 会让退出时间明显偏离设置值。
  useEffect(() => {
    if (authState !== "authed") return;
    let stopped = false;
    const lastRenew = { t: 0 }; // 最近一次活动续期请求时刻（节流用）
    // 服务端最小 TTL = 1 分钟；这里同步兜底，避免异常值把定时器压到 0
    const ttl = Math.max(60_000, sessionTtlMs);
    const renewThrottleMs = Math.min(30_000, Math.max(5_000, Math.floor(ttl / 4)));
    const pingIntervalMs = Math.min(60_000, Math.max(5_000, Math.floor(ttl / 6)));
    const markActivity = () => {
      const now = Date.now();
      // 真实活动 → 触发续期（节流，避免 mousemove 高频发请求）
      if (now - lastRenew.t > renewThrottleMs) {
        lastRenew.t = now;
        getMe()
          .then((u) => {
            // 设置页改了「会话超时」后，下一次真实活动即按新值重算节流 / 探活间隔
            if (u?.sessionTimeout) {
              const next = Math.max(60_000, Math.round(u.sessionTimeout * 60_000));
              setSessionTtlMs((prev) => (prev === next ? prev : next));
            }
          })
          .catch(() => {
            /* 续期失败忽略；若会话已过期（401）由 notifyUnauthorized 全局派发 auth:unauthorized 登出 */
          });
      }
    };
    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "mousedown",
      "keydown",
      "pointerdown",
      "wheel",
      "touchstart",
    ];
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));
    // 低频探活（只读、不续期）：人离开页面开着时，会话真过期后服务端返回 401 → 自动登出
    const pingId = setInterval(() => {
      if (stopped) return;
      ping().catch(() => {
        /* 401 由全局 auth:unauthorized 兜底处理，这里忽略 */
      });
    }, pingIntervalMs);
    return () => {
      stopped = true;
      clearInterval(pingId);
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
    };
  }, [authState, sessionTtlMs]);

  const handleAuthDone = (user: AuthUser) => {
    setLoginNotice(undefined);
    setMe(user);
    // 老凭据版本账号（needsReinit）：登录成功后不进入应用，先重走一遍账号设置
    setAuthState(user.needsReinit ? "reinit" : "authed");
  };

  /** 账号重新设置完成：后端已作废全部会话 → 回登录页，用新凭据重新登录 */
  const handleReinitDone = () => {
    setMe(null);
    setLoginNotice("账号已重新设置，请使用新的用户名和密码登录");
    setAuthState("login");
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      /* 忽略登出请求错误，仍强制回登录页 */
    }
    setMe(null);
    setLoginNotice(undefined);
    setAuthState("login");
  };

  // v1.47.0：侧边栏折叠状态随侧边栏一并移除（导航已迁顶部，localStorage 遗留 key 无害）

  // 通知已读状态（localStorage 持久化，按通知 ID 记录）
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem("readNotificationIds");
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch { return new Set(); }
  });
  const unreadCount = activities.filter((a) => !readNotificationIds.has(a.id)).length;

  // 自动更新：检测到新版后自动下载应用，并监听后端重启后刷新前端（避免停留在旧前端 bundle）
  // ⚠️ 此处 `applyUpdateApi()` 刚被调用，二进制可能仍在下载（旧进程会正常响应很久），
  //    故传 `blindReloadAfterMs: null` **不做盲刷新**：刷新只由「观测到失联后恢复」或
  //    「探活返回 403 REINIT_REQUIRED（新进程铁证）」触发。详见 src/lib/restart-wait.ts。
  const restartWaitRef = useRef<(() => void) | null>(null);
  const triggerAutoUpdate = () => {
    applyUpdateApi().catch(() => {
      /* fire-and-forget：失败由更新状态端点反映，此处静默 */
    });
    // 重复触发时先取消上一个等待循环，避免同一页面叠出多个探测轮询
    restartWaitRef.current?.();
    restartWaitRef.current = waitForRestartAndReload({ blindReloadAfterMs: null });
  };
  // 卸载时收掉等待循环。
  // ⚠️ 单独一个「仅挂载/卸载」的 effect：**不能**并进下面那个依赖 authState 的 effect ——
  //    升级期间若因 403 切到「账号重新设置」态，该 effect 会重跑并取消等待，反而丢掉刷新。
  useEffect(() => {
    return () => {
      restartWaitRef.current?.();
      restartWaitRef.current = null;
    };
  }, []);

  // 初始化：加载引擎列表、活跃引擎 ID、设置中心
  // 依赖 authState：仅在登录态就绪后拉取（未登录时 /api 一律 401，提前拉取会静默失败且登录后不会重试）
  useEffect(() => {
    if (authState !== "authed") return;
    let updateTimer: ReturnType<typeof setInterval> | null = null;
    (async () => {
      try {
        const [list, settingsData, versionInfo, navGroupsData, navPageSettingsData] = await Promise.all([
          fetchEngines(),
          fetchSettings().catch(() => null),
          fetchAppVersion().catch(() => null),
          fetchNavGroups().catch(() => []),
          fetchNavPageSettings().catch(() => ({})),
        ]);
        setEngines(list);
        if (settingsData) setSettings(settingsData);
        if (versionInfo?.version) setRuntimeVersion(versionInfo.version);
        setNavZones(navGroupsData || []);
        setNavPageSettings(navPageSettingsData || {});
        // 描述显隐（v1.65.6）：不采纳服务端历史值，每次进入都从「隐藏」开始
        setNavShowCardDesc(false);
        // 登录后默认显示页面（v1.42.9）：仅在登录态就绪、settings 已加载时跳转一次。
        // v1.50.7：sessionStorage 已有会话页面记录（刷新/会话内重登）时优先恢复刷新前页面，
        // 仅全新会话（新开标签、无记录）才落到设置里的默认页面。
        const stored = readStoredPage();
        const dp = settingsData?.modal?.defaultPage;
        // 页面显示控制（v1.51.4）：隐藏页不可作为恢复/默认落地页，回落第一个可见页
        const hidden = (settingsData?.modal?.hiddenPages || []) as PageKey[];
        const isVisible = (p: PageKey | null): p is PageKey =>
          !!p && p !== "settings" && !hidden.includes(p);
        const storedSafe = isVisible(stored) ? stored : null;
        const dpSafe =
          dp && VALID_PAGES.includes(dp as PageKey) && isVisible(dp as PageKey)
            ? (dp as PageKey)
            : null;
        setPage(storedSafe ?? dpSafe ?? firstVisiblePage(hidden));
        // 自动检查更新：覆盖「网页刷新 / 后端启动 / 每 6 小时」三触发条件
        // 挂载即查一次（启动/页面加载）；之后每 6 小时周期轮询（长开页面也能及时发现更新）
        if (settingsData?.update?.autoCheck) {
          const doCheck = () =>
            checkUpdateApi()
              .then((info) => {
                const upd = settingsRef.current?.update;
                const ignored = upd?.ignoredVersion || "";
                // 被忽略的版本不提示（侧边栏角标与「系统更新」页均不展示）
                const show = info.hasUpdate && info.latestVersion !== ignored;
                setAppUpdateInfo(show ? info : null);
                if (show && upd?.autoUpdate) {
                  // 自动更新：触发后端下载应用（进度与重启刷新由 triggerAutoUpdate 接管）
                  triggerAutoUpdate();
                }
              })
              .catch(() => {
                /* 网络不可达等：静默，角标保持隐藏 */
              });
          doCheck();
          updateTimer = setInterval(doCheck, 6 * 60 * 60 * 1000);
        }
        try {
          const activeId = await fetchActiveEngineId();
          setActiveEngineIdState(activeId);
        } catch {
          if (list.length > 0) {
            setActiveEngineIdState(list[0].id);
          }
        }
      } catch (err) {
        console.error("加载引擎列表失败:", err);
      }
    })();
    return () => {
      if (updateTimer) clearInterval(updateTimer);
    };
  }, [authState]);

  // 页面显示控制（v1.51.4）：用户在「页面设置」隐藏了当前所在页时，自动跳转第一个可见页
  useEffect(() => {
    const hidden = settings?.modal?.hiddenPages || [];
    if (page !== "settings" && hidden.includes(page)) {
      setPage(firstVisiblePage(hidden));
    }
  }, [settings, page]);

  // 活跃引擎变化时拉取数据
  // ★ v1.46.0：返回「切换成功」布尔值（以容器列表请求是否成功为判据），
  //   供引擎切换超时回退（handleActiveEngineChange）竞速判定；
  //   loadSeqRef 序号守卫丢弃被更新的加载取代的过期结果（快速连切/回退时防止旧结果覆盖新数据）。
  const loadSeqRef = useRef(0);
  const loadEngineData = useCallback(async (engineId: string): Promise<boolean> => {
    if (!engineId) return false;
    const seq = ++loadSeqRef.current;
    setDataLoading(true);
    setDataError(null);
    try {
      let coreOk = false; // 容器列表请求成功 = 引擎可达 = 切换成功
      const [rawContainers, rawImages, rawVolumes, rawStacks, rawActivities, customIcons] = await Promise.all([
        fetchEngineContainers(engineId)
          .then((r) => { coreOk = true; return r; })
          .catch(() => []),
        fetchEngineImages(engineId).catch(() => []),
        fetchEngineVolumes(engineId).catch(() => ({ Volumes: [] })),
        fetchEngineStacks(engineId).catch(() => []),
        fetchActivitiesPage(engineId, 50, 0).catch(() => ({ items: [], total: 0, hasMore: false })),
        // 自定义图标库（v1.50.32）：未绑定 / 接口失败 ⇒ 空映射，行为等同原有方案
        listCustomIconsApi().catch(() => EMPTY_CUSTOM_ICONS),
      ]);
      // 已被更新的加载取代（如超时回退后重拉原引擎）⇒ 丢弃本批结果
      if (seq !== loadSeqRef.current) return false;
      const xfContainers = transformContainers(rawContainers);

      // 交叉引用：堆栈 WebUI Labels 的图标/WebUI 地址/标签 传导到对应容器
      // 匹配规则（按优先级）：
      //   1. serviceName 与容器名精确匹配（compose 中显式指定 container_name）
      //   2. compose 默认命名 <project>-<service> 或 <project>-<service>-<index>
      // 标签按 id 对齐全局标签库：重命名/改色后展示层即时同步，被删除的标签自动失效
      const tagLibrary = settingsRef.current?.tags || [];
      const resolveTag = (t: any) => (t && tagLibrary.find((lib: any) => lib.id === t.id)) || null;
      const xfStacks = transformStacks(rawStacks);
      // 堆栈级标签（编辑堆栈 → SETTINGS 页选择）按 id 对齐全局标签库：重命名/改色后展示层即时同步，被删除的标签自动失效
      for (const st of xfStacks) {
        if (Array.isArray(st.settings?.tags)) {
          st.settings.tags = st.settings.tags
            .map(resolveTag)
            .filter((t: any) => !!t);
        }
      }
      for (const st of xfStacks) {
        if (!st.webuiLabels || st.webuiLabels.length === 0) continue;
        for (const label of st.webuiLabels) {
          // 按标签库刷新该服务条目上的标签快照（重命名/改色/删除即时生效）
          if (Array.isArray(label.tags)) {
            label.tags = label.tags
              .map(resolveTag)
              .filter((t: any): t is { id: string; name: string; color: string } => !!t);
          }
          // v1.46.3：仅有描述的标签也参与透传（此前 continue 条件漏了 description，
          // 导致「LABELS 页只填了描述」的服务在容器管理页看不到描述）
          if (!label.iconUrl && !label.webuiUrl && !label.webuiPort && !label.description && (!label.tags || label.tags.length === 0)) continue;
          const matched = xfContainers.filter((c) =>
            c.name === label.serviceName ||
            c.name === `${st.name}-${label.serviceName}` ||
            new RegExp(`^${st.name}-${label.serviceName}-\\d+$`).test(c.name)
          );
          for (const c of matched) {
            if (label.iconUrl) c.icon = label.iconUrl;
            if (label.webuiUrl) c.webuiUrl = label.webuiUrl;
            // v1.50.36：透传 LABELS 端口，内网模式用「浏览器地址栏 host + 端口」拼 WebUI 地址
            if (label.webuiPort) c.webuiPort = label.webuiPort;
            // v1.65.7：透传 LABELS 协议（http/https），内网地址按所选协议拼接（缺省 http）
            if (label.webuiScheme) c.webuiScheme = label.webuiScheme;
            if (label.description) c.description = label.description;
            // 标签合并去重（同 id 只保留一个）
            if (label.tags && label.tags.length > 0) {
              const exist = new Set((c.tags || []).map((t) => t.id));
              c.tags = [...(c.tags || []), ...label.tags.filter((t: any) => !exist.has(t.id))];
            }
          }
        }
      }

      // 交叉引用：标记容器所属堆栈（stackId），供容器管理页「堆栈」列显示
      // 匹配规则（v1.43.29 起按可靠性排序）：
      //   ① 真实容器短 id 精确匹配（最可靠，compose container_name 自定义也能命中）
      //   ② 真实容器名精确匹配（同上）
      //   ③~⑤ 名称推断回退（旧数据兼容）：服务名 / <project>-<service> / <project>-<service>-<index>
      for (const st of xfStacks) {
        if (!st.containers || st.containers.length === 0) continue;
        for (const svc of st.containers) {
          const matched = xfContainers.filter((c) =>
            (svc.containerId ? c.id === svc.containerId : false) ||
            (svc.containerName ? c.name === svc.containerName : false) ||
            c.name === svc.name ||
            c.name === `${st.name}-${svc.name}` ||
            new RegExp(`^${st.name}-${svc.name}-\\d+$`).test(c.name)
          );
          for (const c of matched) c.stackId = st.id;
        }
      }

      // ============ 自定义图标库自动匹配（v1.50.32）============
      // 优先级：手工显式图标（图库手选 / 外链 / 内嵌 SVG）> 绑定目录同名图标 > 原 icon.* 自动回退。
      // 映射由服务端按 png > jpg > ico > 其他 去重构造；未绑定时为空 ⇒ 本段完全不改动数据。
      const customIconMap = customIcons?.map || {};
      // 堆栈：按堆栈名匹配
      for (const st of xfStacks) {
        if (!shouldAutoFillIcon(st.icon)) continue;
        const url = pickCustomIcon(customIconMap, [st.name]);
        if (url) st.icon = url;
      }
      // 容器：LABELS 手工图标已在上面的传导中写入 c.icon，这里只补仍为空 / icon.* 回退的容器
      const stackById = new Map(xfStacks.map((s) => [s.id, s]));
      for (const c of xfContainers) {
        if (!shouldAutoFillIcon(c.icon)) continue;
        const st = stackById.get(c.stackId || "");
        const candidates = iconNameCandidates(c.name || "", st?.name);
        // compose 服务名也参与匹配（容器名被自定义时仍能命中 server.png）
        if (st) {
          for (const svc of st.containers || []) {
            const hit =
              (svc.containerId && c.id === svc.containerId) ||
              (svc.containerName && c.name === svc.containerName) ||
              c.name === `${st.name}-${svc.name}` ||
              c.name.startsWith(`${st.name}-${svc.name}-`);
            if (hit) candidates.push(...iconNameCandidates(svc.name));
          }
        }
        const url = pickCustomIcon(customIconMap, candidates);
        if (url) c.icon = url;
      }

      // 交叉引用：解析容器镜像名（c.Image 可能返回 sha256 摘要而非镜像名）
      const xfImages = transformImages(rawImages);
      for (const c of xfContainers) {
        if (c.image && c.image.startsWith("sha256:")) {
          // 通过 imageId 匹配镜像，用 repository:tag 替换 sha256
          const matchedImg = xfImages.find((img) => {
            if (!c.imageId) return false;
            const rawId = c.imageId.replace("sha256:", "");
            return rawId.startsWith(img.id) || img.sha256 === rawId;
          });
          if (matchedImg) {
            c.image = `${matchedImg.repository}:${matchedImg.tag}`;
          }
        }
      }
      setContainers(xfContainers);

      // 交叉引用：填充镜像的关联容器名称（v1.53.11 精确判定：digest 优先，名称仅兜底）
      // 旧逻辑只按仓库名做子串包含匹配，升级前后同仓库多 tag 全部误报关联（v1.53.11 修复）。
      const containersForRef = xfContainers;
      for (const img of xfImages) {
        img.associatedContainers = containersForRef
          .filter((c) => containerMatchesImage(c, img))
          .map((c) => c.name);
      }
      setImages(xfImages);

      // 交叉引用：填充数据卷的关联容器
      const xfVolumes = transformVolumes(rawVolumes);
      for (const vol of xfVolumes) {
        const usingContainers: string[] = [];
        for (const c of rawContainers) {
          const mounts = c.Mounts || [];
          // 检查容器的挂载中是否引用了此数据卷
          for (const m of mounts) {
            if (m.Type === "volume" && (m.Name === vol.name || m.Source?.includes(vol.name))) {
              const cName = (c.Names?.[0] || "").replace(/^\//, "");
              if (cName && !usingContainers.includes(cName)) {
                usingContainers.push(cName);
              }
            }
          }
        }
        vol.associatedContainers = usingContainers;
      }
      setVolumes(xfVolumes);
      setStacks(xfStacks);
      setActivities(transformActivityLogs(rawActivities.items));
      setActivitiesTotal(rawActivities.total);
      setActivitiesHasMore(rawActivities.hasMore);
      return coreOk;
    } catch (err: any) {
      if (seq !== loadSeqRef.current) return false;
      setDataError(err.message || "数据加载失败");
      setContainers([]);
      setImages([]);
      setVolumes([]);
      setStacks([]);
      setActivities([]);
      return false;
    } finally {
      if (seq === loadSeqRef.current) setDataLoading(false);
    }
  }, []);

  // 跨页导航携带的焦点容器：从堆栈子表等入口跳转到容器页后自动打开其详情（消费后即清空）
  const [focusContainerName, setFocusContainerName] = useState<string>("");
  /** v1.50.25：跳转时指定容器详情默认打开的页签（日志 / 控制台 / 基本信息） */
  const [focusContainerTab, setFocusContainerTab] = useState<"info" | "logs" | "terminal" | "">("");
  const handleNavigate = (target: string, opts?: { focusContainerName?: string; focusContainerTab?: "info" | "logs" | "terminal" }) => {
    setFocusContainerName(opts?.focusContainerName ?? "");
    setFocusContainerTab(opts?.focusContainerTab ?? "");
    // v1.65.14：点击「设置中心」默认回到第一子页（先清后设，已停在设置页且值未变时也能复位）
    if (target === "settings") {
      setSettingsFocusSection("");
      setTimeout(() => setSettingsFocusSection(SETTINGS_SECTIONS[0].key), 0);
    }
    setPage(target as PageKey);
  };

  // v1.65.11：堆栈页容器子表「状态」格 / 右键「详情」就地打开容器详情弹窗（不再跳转容器管理页）
  const [stackContainerDetail, setStackContainerDetail] = useState<{ name: string; tab: "info" | "logs" | "stats" | "terminal" | "file" } | null>(null);
  /** v1.65.11：堆栈页详情弹窗内「删除」按钮的确认弹窗（存容器 id） */
  const [stackDetailDeleteId, setStackDetailDeleteId] = useState<string | null>(null);
  // WebUI 内外网分区（与容器管理页同口径；App 层只读，不提供三态切换按钮）
  const [stackDetailZoneMode] = useState<WebuiZoneMode>(() => loadWebuiZoneMode(localStorage));
  const [stackDetailZone, setStackDetailZone] = useState<WebuiZone>("intranet");
  useEffect(() => {
    let alive = true;
    getNetworkZoneApi()
      .then((d) => {
        if (alive && d && (d.zone === "intranet" || d.zone === "internet")) setStackDetailZone(d.zone);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // 堆栈页详情弹窗的删除动作（与容器管理页 handleDelete 同实现：操作日志 + 刷新）
  const handleStackDetailDelete = async (containerId: string) => {
    if (!activeEngineId) return;
    const target = containers.find((c) => c.id === containerId)?.name || containerId;
    try {
      await removeContainerApi(activeEngineId, containerId);
      addOpLog({ action: "删除容器", target, status: "success", engineId: activeEngineId });
      loadEngineData(activeEngineId);
    } catch (e: any) {
      addOpLog({ action: "删除容器", target, status: "failed", detail: e?.message || "删除失败", engineId: activeEngineId });
    }
  };

  // v1.53.1：图标库目录固定 <data>/图标，「前往图标库目录设置」跳转链路整体移除；
  // settingsFocusSection 机制保留（initialSection 为 Settings 通用定位入口）
  // v1.65.12：顶栏「设置中心」悬停分区菜单直跳——每次点击先清空再异步设置，支持同名分区重复跳转（页内手动切走后仍可回跳）
  const [settingsFocusSection, setSettingsFocusSection] = useState("");
  const openSettingsSection = (key: string) => {
    setSettingsFocusSection("");
    setTimeout(() => setSettingsFocusSection(key), 0);
    setPage("settings");
  };

  // 会话级页面持久化（v1.50.7）：页面变化即写入 sessionStorage，刷新后恢复
  useEffect(() => {
    try {
      sessionStorage.setItem(PAGE_STORAGE_KEY, page);
    } catch {
      /* 隐私模式等存储不可用时静默降级（回落默认页） */
    }
  }, [page]);

  useEffect(() => {
    // engineSwitchLoadRef 守卫：主动切换流程已在加载目标引擎时跳过，避免双拉
    if (activeEngineId && engineSwitchLoadRef.current !== activeEngineId) {
      loadEngineData(activeEngineId);
    }
  }, [activeEngineId, loadEngineData]);

  // 仪表盘资源监控：SSE 实时推送（服务端 1s 聚合，多标签页共享一条查询）
  // 仅在仪表盘页活跃时订阅，离开页面自动断开；引擎暂不可达时保留上次数据
  useEffect(() => {
    if (!activeEngineId || page !== "dashboard") return;
    const es = new EventSource(`/api/engines/${activeEngineId}/resource-stats/stream`);
    // 服务端会话过期：EventSource 读不到 HTTP 401，服务端发 unauthorized 事件帧（v1.43.11）
    es.addEventListener("unauthorized", () => {
      window.dispatchEvent(new Event("auth:unauthorized"));
    });
    es.onmessage = (ev) => {
      try {
        setResourceStats(JSON.parse(ev.data));
      } catch {
        // 忽略坏帧，等下一秒的新数据
      }
    };
    // error 事件（引擎不可达）：保留上次数据即可，EventSource 自带断线重连
    return () => es.close();
  }, [activeEngineId, page]);

  // 切换活跃引擎（供 Settings 调用）
  // ★ v1.46.0 引擎切换超时回退：切换后与「引擎切换超时时间（秒，默认 30）」竞速——
  //   时限内核心数据（容器列表）未加载成功，或明确失败 ⇒ 自动回退原引擎并提示。
  //   engineSwitchLoadRef 置为目标引擎时，useEffect 不重复拉取（由本处的主动加载负责）。
  const engineSwitchLoadRef = useRef<string | null>(null);
  const handleActiveEngineChange = useCallback(
    async (engineId: string) => {
      if (!engineId || engineId === activeEngineId) return;
      const prevId = activeEngineId;
      const engineName = (id: string) => engines.find((e) => e.id === id)?.name || id;
      setActiveEngineIdState(engineId);
      engineSwitchLoadRef.current = engineId;
      try {
        await setActiveEngineIdApi(engineId);
      } catch (err) {
        console.error("保存活跃引擎失败:", err);
      }
      const timeoutSec = Math.max(5, Math.min(300, Number(settings?.modal?.engineSwitchTimeout) || 30));
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          loadEngineData(engineId).then((ok) => ({ ok, timedOut: false })),
          new Promise<{ ok: false; timedOut: boolean }>((resolve) => {
            timer = setTimeout(() => resolve({ ok: false, timedOut: true }), timeoutSec * 1000);
          }),
        ]);
        if (!result.ok) {
          // 仅当期间没有更新的切换时才回退（竞速中用户又选了其他引擎 ⇒ 守卫已被覆盖，跳过回退）
          if (engineSwitchLoadRef.current === engineId) {
            // 回退原引擎：先清守卫再切回，useEffect 会自动重新拉取原引擎数据；
            // 过期的新引擎加载结果由 loadSeqRef 序号守卫丢弃。
            engineSwitchLoadRef.current = null;
            setActiveEngineIdState(prevId);
            setActiveEngineIdApi(prevId).catch(() => {});
            setDataError(
              result.timedOut
                ? `切换引擎超时（${timeoutSec} 秒），已回退到原引擎「${engineName(prevId)}」`
                : `引擎「${engineName(engineId)}」连接失败，已回退到原引擎「${engineName(prevId)}」`
            );
          }
          return;
        }
      } finally {
        if (timer) clearTimeout(timer);
        if (engineSwitchLoadRef.current === engineId) engineSwitchLoadRef.current = null;
      }
    },
    [activeEngineId, engines, loadEngineData, settings]
  );

  // Settings 中引擎列表变化时同步
  const handleEnginesChange = useCallback((updated: DockerEngine[]) => {
    setEngines(updated);
  }, []);

  // 保存设置
  const handleSaveSettings = useCallback(async (newSettings: SystemSettings) => {
    try {
      const saved = await saveSettingsApi(newSettings);
      setSettings(saved);
    } catch (err) {
      console.error("保存设置失败:", err);
    }
  }, []);

  // 导航分区落盘（v1.52.0：分区→分组→卡片三级结构）：走独立 /api/nav-groups 通道，绝不污染 main settings
  const handleSaveNavZones = useCallback(
    (zones: NavZone[]) => {
      void saveNavGroupsApi(zones).then(setNavZones).catch((err) => {
        console.error("保存导航分区失败:", err);
      });
    },
    [],
  );

  // 导航页「页面设置」落盘（v1.51.8：独立通道，不借道 settings / SystemSettings）
  // v1.65.6：showCardDesc 已从页面设置下线（顶栏按钮为会话内临时开关），这里不再处理该字段
  const handleSaveNavPageSettings = useCallback(
    (s: NavPageSettings) => {
      // 其余字段乐观更新：点击即反映，不等往返
      setNavPageSettings((prev) => ({ ...prev, ...s }));
      void saveNavPageSettingsApi(s)
        .then((data) => {
          // 服务端返回的是归一化结果，直接作为页面设置权威值
          setNavPageSettings(data);
        })
        .catch((err) => {
          console.error("保存导航页页面设置失败:", err);
        });
    },
    [],
  );

  // 导航页渲染用的页面设置：v1.65.6 起描述显隐已从页面设置中剥离，直接透传服务端值
  const navPageSettingsView = navPageSettings;

  // 标签库新建标签（v1.49.2）：堆栈 LABELS 标签选择器输入无匹配时「+ 新建」直达，
  // 随机色 + id 与系统设置「标签管理」同规则，落盘后同步本地 settings 状态
  const handleCreateTag = useCallback(async (name: string): Promise<ResourceTag | null> => {
    const cur = settingsRef.current;
    if (!cur) return null;
    const tag: ResourceTag = {
      id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      name,
      color: randomTagColor(),
    };
    try {
      const saved = await saveSettingsApi({ ...cur, tags: [...(cur.tags || []), tag] });
      setSettings(saved);
      return tag;
    } catch (err) {
      console.error("新建标签失败:", err);
      return null;
    }
  }, []);

  /**
   * 应用检查结果。
   * 后端 `checkEngineImages` 返回的**始终是该引擎的全量视图**（单镜像检查也会与缓存合并），
   * 因此前端直接替换即可，不做二次合并，避免两侧合并规则分叉。
   */
  const applyImageUpdateStatus = useCallback((r: ImageUpdateSummaryView) => {
    setImageUpdateStatus({ at: r.at, checked: r.checked, updates: r.updates, byRef: toRefMap(r.details) });
  }, []);

  /** 读取上次检查结果（进入镜像页 / 切换引擎时调用，不触发新的 digest 比对） */
  const loadImageUpdateStatus = useCallback(
    async (engineId: string) => {
      try {
        const r = await getImageUpdateStatusApi(engineId);
        if (r) applyImageUpdateStatus(r);
        else setImageUpdateStatus(null);
      } catch {
        // 缓存读取失败不打扰用户，保持现状
      }
    },
    [applyImageUpdateStatus]
  );

  /** 重新拉取活动日志（镜像「检查更新」后用于让通知中心即时出现更新可用通知） */
  const refreshActivities = useCallback(async (engineId: string) => {
    try {
      const resp = await fetchActivitiesPage(engineId, 50, 0);
      setActivities(transformActivityLogs(resp.items));
      setActivitiesTotal(resp.total);
      setActivitiesHasMore(resp.hasMore);
    } catch {
      // 活动刷新失败不打扰用户，通知中心下次进入页面时再同步
    }
  }, []);

  /** 通知中心加载更多历史（分页） */
  const loadMoreActivities = useCallback(
    async (engineId: string) => {
      if (activitiesLoadingMore || !activitiesHasMore) return;
      setActivitiesLoadingMore(true);
      try {
        const resp = await fetchActivitiesPage(engineId, 50, activities.length);
        setActivities((prev) => [...prev, ...transformActivityLogs(resp.items)]);
        setActivitiesTotal(resp.total);
        setActivitiesHasMore(resp.hasMore);
      } catch {
        // 加载失败不打扰用户
      } finally {
        setActivitiesLoadingMore(false);
      }
    },
    [activitiesLoadingMore, activitiesHasMore, activities.length],
  );

  /** 检查全部镜像更新：真正调用后端 digest 比对（此前只重拉列表，导致「没反应」） */
  const handleCheckAllUpdates = useCallback(async () => {
    if (!activeEngineId) return;
    setCheckingUpdates(true);
    setImageUpdateError(null);
    try {
      applyImageUpdateStatus(await checkImageUpdatesApi(activeEngineId));
      // 检查已写入缓存，刷新活动日志让「有可用更新」镜像进入通知中心
      void refreshActivities(activeEngineId);
    } catch (err: any) {
      console.error("检查更新失败:", err);
      setImageUpdateError(err?.message || "检查更新失败");
    } finally {
      setCheckingUpdates(false);
    }
  }, [activeEngineId, applyImageUpdateStatus, refreshActivities]);

  /** 检查单个镜像更新（右键菜单） */
  const handleCheckImageUpdate = useCallback(
    async (ref: string) => {
      if (!activeEngineId) return;
      setCheckingUpdates(true);
      setImageUpdateError(null);
      try {
        applyImageUpdateStatus(await checkImageUpdatesApi(activeEngineId, ref));
        void refreshActivities(activeEngineId);
      } catch (err: any) {
        console.error("检查更新失败:", err);
        setImageUpdateError(err?.message || `检查「${ref}」失败`);
      } finally {
        setCheckingUpdates(false);
      }
    },
    [activeEngineId, applyImageUpdateStatus, refreshActivities]
  );

  // 全局实时推送：登录并选定引擎后建立一条 EventSource(/api/push)，
  // 收到 image-update-checked 事件（后台调度器检查完成）即时刷新通知中心活动日志，
  // 使「有可用更新」通知无需等待切页/手动刷新即出现。EventSource 自带断线重连。
  useEffect(() => {
    if (!activeEngineId) return;
    const es = new EventSource("/api/push");
    // 服务端会话过期：EventSource 读不到 HTTP 401，服务端发 unauthorized 事件帧（v1.43.11）
    es.addEventListener("unauthorized", () => {
      window.dispatchEvent(new Event("auth:unauthorized"));
    });
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (
          data?.type === "image-update-checked" &&
          Array.isArray(data.byEngine) &&
          data.byEngine.some((b: any) => b.engineId === activeEngineId)
        ) {
          void refreshActivities(activeEngineId);
        }
      } catch {
        // 忽略坏帧，等下一次推送
      }
    };
    // 切换引擎时重建连接以绑定最新 activeEngineId
    return () => es.close();
  }, [activeEngineId, refreshActivities]);

  // 镜像页：切换引擎或进入页面时读取上次镜像版本检查结果（不重跑 digest 比对）
  // 必须放在 loadImageUpdateStatus 定义之后——依赖数组在渲染期求值，提前引用会触发 TDZ
  useEffect(() => {
    if (!activeEngineId || page !== "images") return;
    setImageUpdateError(null);
    void loadImageUpdateStatus(activeEngineId);
  }, [activeEngineId, page, loadImageUpdateStatus]);

  const stats = {
    runningContainers: containers.filter((c) => c.status === "running").length,
    totalContainers: containers.length,
    totalStacks: stacks.length,
    totalImages: images.length,
    totalVolumes: volumes.length,
  };

  // 加载中提示
  const renderLoading = () => (
    <div className="flex items-center justify-center h-full py-20">
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <div className="w-8 h-8 border-3 border-slate-200 border-t-blue-500 rounded-full animate-spin" />
        <span className="text-sm">正在加载引擎数据...</span>
      </div>
    </div>
  );

  // 错误提示
  const renderError = () => (
    <div className="flex items-center justify-center h-full py-20">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-500 text-xl">
          ⚠
        </div>
        <div>
          <p className="text-sm font-medium text-slate-700">{dataError}</p>
          <button
            onClick={() => activeEngineId && loadEngineData(activeEngineId)}
            className="mt-2 text-xs text-blue-500 hover:text-blue-600"
          >
            点击重试
          </button>
        </div>
      </div>
    </div>
  );

  const showDataState = page !== "settings" && activeEngineId;

  if (authState !== "authed") {
    if (authState === "loading") {
      return (
        <div className="flex h-screen items-center justify-center bg-slate-50">
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <div className="w-8 h-8 border-3 border-slate-200 border-t-blue-500 rounded-full animate-spin" />
            <span className="text-sm">正在初始化…</span>
          </div>
        </div>
      );
    }
    if (authState === "setup") {
      return <SetupWizard onDone={handleAuthDone} lockedUsername={lockedUsername} />;
    }
    if (authState === "reinit") {
      return (
        <SetupWizard
          mode="reinit"
          initialUsername={me?.username}
          onDone={handleReinitDone}
        />
      );
    }
    return <LoginPage onDone={handleAuthDone} notice={loginNotice} />;
  }

  // v1.47.0：左侧边栏移除，导航迁至顶部 TopBar——布局改为纵向（顶栏在上、内容区在下），左侧空间全部让给内容
  // 顶栏节点抽成变量：导航页自动收起时同一节点挂到 fixed 覆盖层里（v1.65.0）
  const topBarNode = (
    <TopBar
      activePage={page}
      onNavigate={handleNavigate}
      stats={stats}
      engineName={activeEngine?.name}
      engineStatus={activeEngine?.status}
      dockerVersion={activeEngine?.dockerVersion}
      updateAvailable={appUpdateAvailable}
      appVersion={runtimeVersion}
      hiddenPages={settings?.modal?.hiddenPages || []}
      onOpenSettingsSection={openSettingsSection}
      onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
      refreshing={dataLoading}
      unreadCount={unreadCount}
      user={me}
      onLogout={handleLogout}
    />
  );
  return (
    <div className="relative flex flex-col h-screen bg-slate-50 overflow-hidden">
      {/* v1.65.0 导航页顶栏自动收起（默认开，可在导航页设置 → 外观与背景关闭）：
          fixed 覆盖层 + translate-y-full 离场——收起时整页铺满，触顶滑出时浮在内容上方 */}
      {navTopBarAutoHide ? (
        <div
          className={`fixed inset-x-0 top-0 z-[700] transition-transform duration-300 ease-out ${
            topBarRevealed ? "translate-y-0 shadow-lg" : "-translate-y-full"
          }`}
          // 键盘 Tab 落到顶栏按钮时同样滑出（收起态元素仍在 DOM 里，只是移出视口）
          onFocusCapture={() => setTopBarRevealed(true)}
        >
          {topBarNode}
        </div>
      ) : (
        topBarNode
      )}
      {/* 收起态顶部小把手：鼠标悬停 / 点击展开（移动端无 hover，靠它进入顶栏） */}
      {navTopBarAutoHide && !topBarRevealed && (
        <button
          type="button"
          onClick={() => setTopBarRevealed(true)}
          onMouseEnter={() => setTopBarRevealed(true)}
          className="fixed top-0 left-1/2 -translate-x-1/2 z-[701] w-20 h-4 flex items-start justify-center group cursor-pointer"
          title="展开顶栏（导航 / 容器管理 / 堆栈管理…）"
          aria-label="展开顶栏"
        >
          <span className="w-10 h-1.5 rounded-b-full bg-white/55 shadow-sm backdrop-blur-sm transition-colors group-hover:bg-white/90" />
        </button>
      )}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <main
          className="flex-1 min-h-0 overflow-y-auto"
          // 顶栏展开时点内容区即收起（移动端无 mousemove，靠这条退出顶栏）
          onClickCapture={navTopBarAutoHide && topBarRevealed ? () => setTopBarRevealed(false) : undefined}
        >
          {page === "dashboard" && (
            <Dashboard
              containers={containers}
              resourceStats={resourceStats}
              stacks={stacks}
              images={images}
              engineId={activeEngineId}
              onNavigate={handleNavigate}
              loading={showDataState ? dataLoading : false}
              error={showDataState ? dataError : null}
            />
          )}
          {page === "navigation" && (
            <NavPage
              navZones={navZones}
              onSaveNavZones={handleSaveNavZones}
              containers={containers}
              navPageSettings={navPageSettingsView}
              onSaveNavPageSettings={handleSaveNavPageSettings}
              onToggleCardDesc={() => setNavShowCardDesc((v) => !v)}
              showCardDesc={navShowCardDesc}
            />
          )}
          {page === "containers" && (
            <Containers
              containers={containers}
              stacks={stacks}
              onNavigate={handleNavigate}
              loading={showDataState ? dataLoading : false}
              error={showDataState ? dataError : null}
              engineId={activeEngineId}
              onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
              defaultVisibleColumns={settings?.columnVisibility?.containers}
              containerDetailStyle={settings?.modal?.containerDetailStyle ?? "drawer"}
              focusContainerName={focusContainerName}
              focusContainerTab={focusContainerTab}
              onFocusContainerConsumed={() => { setFocusContainerName(""); setFocusContainerTab(""); }}
              lockTableHeader={settings?.modal?.lockTableHeader !== false}
            />
          )}
          {page === "stacks" && (
            <Stacks
              stacks={stacks}
              loading={showDataState ? dataLoading : false}
              error={showDataState ? dataError : null}
              engineId={activeEngineId}
              onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
              menuLanguage={settings?.docker?.menuLanguage || "zh"}
              tagLibrary={settings?.tags || []}
              onCreateTag={handleCreateTag}
              autoCloseDelay={settings?.modal?.autoCloseDelay ?? 5}
              composeTemplates={settings?.compose?.templates ?? []}
              autoDetectWebui={settings?.compose?.autoDetectWebui ?? true}
              defaultVisibleColumns={settings?.columnVisibility?.stackList}
              onOpenContainerDetail={(name, tab) => setStackContainerDetail({ name, tab: tab ?? "info" })}
              lockTableHeader={settings?.modal?.lockTableHeader !== false}
            />
          )}
          {page === "images" && (
            <Images
              images={images}
              loading={showDataState ? dataLoading : false}
              error={showDataState ? dataError : null}
              engineId={activeEngineId}
              onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
              onImagesRemoved={(ids) => {
                // 乐观更新：删除成功后本地即时移除，不等 loadEngineData 的 5 个并行请求
                setImages((prev) => prev.filter((i) => !ids.includes(i.id)));
              }}
              defaultVisibleColumns={settings?.columnVisibility?.images}
              hideRepoRegistryInit={settings?.imagesDisplay?.hideRegistryPrefix ?? true}
              hideRepoLibraryInit={settings?.imagesDisplay?.hideLibraryPrefix ?? true}
              onCheckAllUpdates={handleCheckAllUpdates}
              onCheckImageUpdate={handleCheckImageUpdate}
              checkingUpdates={checkingUpdates}
              imageUpdateStatus={imageUpdateStatus}
              imageUpdateError={imageUpdateError}
              lockTableHeader={settings?.modal?.lockTableHeader !== false}
            />
          )}
          {page === "volumes" && (
            <Volumes
              volumes={volumes}
              loading={showDataState ? dataLoading : false}
              error={showDataState ? dataError : null}
              engineId={activeEngineId}
              defaultVisibleColumns={settings?.columnVisibility?.volumes}
              onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
              lockTableHeader={settings?.modal?.lockTableHeader !== false}
            />
          )}
          {page === "networks" && (
            <NetworkManager
              engineId={activeEngineId}
              onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
              lockTableHeader={settings?.modal?.lockTableHeader !== false}
            />
          )}
          {page === "notifications" && (
            <Notifications
              notifications={activities}
              total={activitiesTotal}
              hasMore={activitiesHasMore}
              loadingMore={activitiesLoadingMore}
              onLoadMore={() => activeEngineId && loadMoreActivities(activeEngineId)}
              readIds={readNotificationIds}
              onMarkRead={(id) => {
                const next = new Set(readNotificationIds);
                next.add(id);
                setReadNotificationIds(next);
                localStorage.setItem("readNotificationIds", JSON.stringify([...next]));
              }}
              onMarkAllRead={() => {
                const allIds = new Set(activities.map((a) => a.id));
                setReadNotificationIds(allIds);
                localStorage.setItem("readNotificationIds", JSON.stringify([...allIds]));
              }}
            />
          )}
          {page === "settings" && (
            <Settings
              settings={settings || undefined}
              activeEngineId={activeEngineId}
              onActiveEngineChange={handleActiveEngineChange}
              onEnginesChange={handleEnginesChange}
              engines={engines}
              onSaveSettings={handleSaveSettings}
              updateInfo={appUpdateInfo}
              onUpdateInfoChange={setAppUpdateInfo}
              currentUser={me}
              initialSection={settingsFocusSection}
            />
          )}
        </main>
        {/* v1.65.11：堆栈页容器子表「状态」格/右键「详情」就地打开的容器详情弹窗（不跳转容器管理页） */}
        {stackContainerDetail && (() => {
          const target = containers.find((c) => c.name === stackContainerDetail.name);
          if (!target) return null;
          const defaultShell = stacks?.find((s) => s.id === target.stackId)?.webuiLabels?.find((l) => l.serviceName === target.name)?.defaultShell;
          return (
            <ContainerDetailModal
              container={target}
              tab={stackContainerDetail.tab}
              onTabChange={(t) => setStackContainerDetail((s) => (s ? { ...s, tab: t } : s))}
              onClose={() => setStackContainerDetail(null)}
              engineId={activeEngineId}
              onRefresh={() => activeEngineId && loadEngineData(activeEngineId)}
              onRequestDelete={(id) => setStackDetailDeleteId(id)}
              presentation={settings?.modal?.containerDetailStyle ?? "drawer"}
              defaultShell={defaultShell}
              webuiZoneMode={stackDetailZoneMode}
              webuiZone={stackDetailZone}
            />
          );
        })()}
        <ConfirmDialog
          open={!!stackDetailDeleteId}
          onClose={() => setStackDetailDeleteId(null)}
          onConfirm={() => { if (stackDetailDeleteId) { handleStackDetailDelete(stackDetailDeleteId); setStackDetailDeleteId(null); } }}
          title="删除容器"
          message="确定要删除此容器吗？此操作不可撤销，容器的数据卷不会被删除。"
          confirmText="删除"
          danger
        />
      </div>
    </div>
  );
}
