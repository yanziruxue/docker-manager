import express from "express";
import cors from "cors";
import path from "path";
import os from "os";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, unlinkSync, rmSync, statSync } from "fs";
import { fileURLToPath } from "url";
import {
  getAllEngines,
  getActiveEngineId,
  setActiveEngineId,
  getEngine,
  addEngine,
  updateEngine,
  removeEngine,
  testConnection,
  testAllConnections,
} from "./engines.js";
import {
  getEngineInfo,
  getContainers,
  getImages,
  getVolumes,
  getStacks,
  getContainerLogs,
  getContainerStats,
  getAllContainerStats,
  getEngineResourceStats,
  getResourceHistory,
  listNetInterfaces,
  containerAction,
  removeContainer,
  removeImage,
  classifyImageRemoveError,
  pruneImages,
  startImagePull,
  listPullTasks,
  getPullTask,
  cancelImagePull,
  removePullTask,
  removeVolume,
  pruneVolumes,
  createVolume,
  createStack,
  stackAction,
  stackActionStream,
  removeStack,
  saveStackCompose,
  saveStackEnv,
  saveStackSettings,
  checkStackUpdates,
  backupStack,
  restoreStack,
  createStackFromBackup,
  saveImageToFile,
  loadImageFromStream,
  attachContainerTerminal,
  resizeContainerTerminal,
  listContainerFiles,
  readContainerFile,
  writeContainerFile,
  createContainerEntry,
  renameContainerPath,
  removeContainerPath,
  chmodContainerPath,
  archiveContainerPath,
  getComposeCmd,
  detectComposeModes,
  getNetworks,
  createNetwork,
  removeNetwork,
  editNetwork,
  getThermalStatus,
} from "./docker.js";
import { listTrashEntries, restoreTrashEntry, removeTrashEntry, emptyTrash, parseTrashEntry } from "./stack-trash.js";
import { getImageLocks, setImageLock } from "./image-locks.js";
import { createFullBackup, restoreFullBackup, restoreUploadedBackup, exportConfigArchive, listBackupFiles, deleteBackupFile, backupFilePath, migrateLegacyBackups } from "./backup.js";
import { getSettings, saveSettings, redactSettings, secretsAreEncrypted } from "./settings.js";
import { getNavGroups, saveNavGroups } from "./nav-groups.js";
import { getNavPageSettings, saveNavPageSettings } from "./nav-page-settings.js";
import { recordNavVisit } from "./nav-stats.js";
import { getNavTodos, saveNavTodos } from "./nav-todos.js";
import { getNavWeather } from "./weather.js";
import {
  resolveCustomIconDir,
  uploadCustomIcon,
  probeIconDirWritable,
  listCustomIconEntries,
  listUnreadableIconFiles,
  buildCustomIconMap,
  resolveCustomIconFile,
  downloadCustomIcon,
  saveSvgIconCode,
  type CustomIconEntry,
} from "./custom-icons.js";
import {
  navIconsPayload,
  bindNavIconDir,
  resolveNavIconFile,
  downloadNavIcon,
} from "./nav-icons.js";
import { normalizeIntranetCidrs, clientIpFromRequest, resolveNetworkZone } from "./network-zone.js";
import { startUpdateScheduler, getSchedulerStatus, runSchedulerCheckNow, checkEngineImages, getImageUpdateCache, startBackupScheduler, getBackupSchedulerStatus } from "./scheduler.js";
import { addPushClient, removePushClient } from "./push.js";
import { readDaemonConfigInfo, writeDaemonConfig, writeDaemonConfigText, restartDockerService, refreshPrivileges } from "./daemon-config.js";
import { CURRENT_VERSION, getInstallDir, checkForUpdate, performUpdate, performUpdateFromUpload, getUpdateState, getUpdateDir, markUpdateError, saveUploadPackage, getPendingUpload, getPendingUploadPath, schedulePendingExpiry, discardPendingUpload, cancelPendingExpiry, cancelUpdate } from "./updater.js";
import { COMPOSE_DIR, configPath, ICON_LIB_DIR, WALLPAPER_DIR_DEFAULT } from "./paths.js";
import {
  dedupeWallpaperFile,
  listWallpaperEntries,
  resolveWallpaperDir,
  resolveWallpaperFile,
  wallpaperContentType,
  wallpaperExtFromContentType,
  wallpaperFilename,
  writeWallpaperFile,
  WALLPAPER_FILE_RE,
  WALLPAPER_MAX_BYTES,
} from "./wallpapers.js";
import {
  getTelemetryStatus,
  reportOnce,
  reportOnToggle,
  startTelemetryHeartbeat,
} from "./telemetry.js";
import { createEmbeddedStatic, type EmbeddedDist } from "./serve-embedded.js";
import { setLogLevel, getLogLevel, createLogger } from "./logger.js";
import { getAppInfo } from "./appinfo.js";
import {
  listLogFiles,
  readLogTail,
  resolveLogFile,
  deleteLogFile,
  pruneLogs,
  exportLogsZip,
  cleanupExport,
  getRetentionConfig,
  logsTotalBytes,
  startLogRetention,
  getPackConfig,
  listLogArchives,
  packLogsNow,
  deleteLogArchive,
} from "./applogs.js";
import { LOG_CHANNELS, CHANNEL_LABELS } from "./logger.js";
import {
  getMirrorStatus,
  syncMirrorNow,
  applyMirrorSettings,
  startMirror,
} from "./mirror.js";
import { sendTestNotify, startContainerWatch, EVENTS_WITHOUT_SOURCE, getSecretSources } from "./notify.js";
import { getNotifications } from "./notifications.js";
import { WebSocketServer } from "ws";
import {
  countUsers,
  createUser,
  updateUserPassword,
  findUserById,
  verifyPassword,
  ensureUsersDir,
  validateRecoveryCode,
  verifyRecoveryCode,
  setRecoveryCode,
  clearRecoveryCode,
  markRecoveryCodeUsed,
  recoveryCooldownRemainingMs,
  hasRecoveryCode,
  RECOVERY_MIN_CODE_LENGTH,
  RECOVERY_MAX_CODE_LENGTH,
  needsReinit,
  requiresAccountReinit,
  reinitUser,
  findUserByLoginId,
  bindUserContact,
  unbindUserContact,
  validateContact,
  type ContactType,
} from "./users.js";
import { createSession, getSessionUser, renewSession, peekSessionUser, destroySession, requireAuth, invalidateSessionTtlCache, destroySessionsForUser, refreshSessionCookie, getSessionTimeoutMinutes } from "./auth.js";
import { runFixPermsCli, runPermissionCheckCli, expectedUid } from "./perms-cli.js";
import { scanPermIssues, formatIssue, currentUser, fixCommandLine } from "./perms.js";
import { checkServiceUnit, describeServiceUnitGap } from "./unit-status.js";

// 尝试加载嵌入式前端数据（仅二进制构建时可用）
// BUILD_BINARY 由 esbuild define 注入，仅二进制构建时为 true
declare const BUILD_BINARY: boolean | undefined;

let embeddedDist: EmbeddedDist | undefined;
if (typeof BUILD_BINARY !== "undefined" && BUILD_BINARY) {
  // 二进制 CJS 构建模式 — esbuild 插件在构建时解析虚拟模块
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  embeddedDist = (require("virtual:embedded-dist") as any).default;
} else {
  // 开发/非二进制模式 — 动态 import
  try {
    embeddedDist = (await import("virtual:embedded-dist")).default;
  } catch {
    // 非二进制模式 — 使用文件系统
  }
}

// ============ CLI 子命令（命中即执行并退出，不启动 HTTP 服务） ============
// 坑：argv 布局随运行形态变化，不能按下标取。
//   · SEA 单文件：argv = [exe, exe, ...用户参数] —— argv[1] 是 exe 自身路径
//   · 开发模式：  argv = [node, 脚本路径, ...用户参数]
//   · PATH 调用：argv[1] 可能只是 exe 的 basename（无斜杠）
// 旧实现按 slice(1) 取首项，在 SEA 下拿到的是 exe 路径而非子命令，导致 CLI 分支不命中、
// 一路走到启动 HTTP，与已运行的服务抢端口 → EADDRINUSE 崩溃（v1.18.2 修复）。
// 改为扫描 argv、跳过路径项，取第一个已知子命令。
{
  const VER_FLAGS = ["--version", "-v", "version"];
  const SUBCOMMANDS = ["fix-perms", "permission-check"];
  const exeName = path.basename(process.execPath);
  const isPathLike = (a: string) =>
    a === process.execPath ||
    a === process.argv[0] ||
    a === exeName ||
    a.includes("/") ||
    a.includes("\\") ||
    /\.(c|m)?js$/i.test(a);

  let cmd = "";
  let rest: string[] = [];
  for (let i = 1; i < process.argv.length; i++) {
    const a = process.argv[i];
    if (isPathLike(a)) continue; // exe 自身 / 脚本路径，跳过
    if (VER_FLAGS.includes(a) || SUBCOMMANDS.includes(a)) {
      cmd = a;
      rest = process.argv.slice(i + 1);
    }
    break; // 第一个非路径 token 若不认识（如 --path），说明不是 CLI 模式
  }

  if (VER_FLAGS.includes(cmd)) {
    console.log(CURRENT_VERSION);
    process.exit(0);
  }
  if (cmd === "fix-perms") process.exit(runFixPermsCli(rest));
  if (cmd === "permission-check") process.exit(runPermissionCheckCli(rest));
}

const app = express();
import { BACKEND_PORT } from "./config.js";

const PORT = BACKEND_PORT;

// 初始化日志级别（从已保存的设置中读取）
try {
  const savedSettings = getSettings();
  if (savedSettings?.docker?.logLevel) {
    setLogLevel(savedSettings.docker.logLevel);
  }
} catch {
  // 设置读取失败，使用默认 info 级别
}

// 确保用户存储文件就位（首次部署无用户 → 前端进入初始化向导）
try {
  ensureUsersDir();
  // 启动遥测心跳：install / active 上报，任何失败均静默、不影响主业务
  startTelemetryHeartbeat();
} catch {
  // 用户存储初始化失败不阻断服务启动
}

/**
 * 操作记录日志：**用户触发的写操作**（容器启停/删除、镜像拉取/删除/导入导出、卷增删、服务重启…）
 * 全部经这一个实例写入 ⇒ 改这里一处即把 38 处 API 操作日志整体归入「操作记录」频道
 * （`logs/oplog-YYYY-MM-DD.log`，可独立设保留策略，见「设置 → 应用日志」）。
 */
const apiLog = createLogger("API", "oplog");
// Node.js SEA 中 __filename/__dirname 不可用，用 process.execPath 替代
// 注意：BUILD_BINARY 仅在 esbuild 打包时由 define 注入，开发模式（tsx/vite）下不存在，必须做 typeof 保护
const __filename = typeof BUILD_BINARY !== "undefined" && BUILD_BINARY ? process.execPath : fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
// v1.53.6：SVG 源码可能较大，单独放宽该路由的 JSON 体积上限（全局 express.json 默认仅 100kb）；
// body-parser 已解析过的请求会被后面的全局中间件自动跳过，不影响其它接口。
app.use("/api/custom-icons/svg", express.json({ limit: "10mb" }));
app.use(express.json());

/**
 * 账号重新初始化期间仍然放行的 auth 接口白名单。
 * 其余接口（业务接口以及 `/api/auth/recovery`、`/api/auth/password`）一律 403 REINIT_REQUIRED，
 * 确保「必须完整重走一遍账号设置流程」不可被绕过（前端只是体验层，后端才是兜底）。
 */
const REINIT_ALLOWED_AUTH = new Set([
  "/auth/init-status",
  "/auth/login",
  "/auth/logout",
  "/auth/me",
  "/auth/reinit",
  "/auth/reset-by-recovery",
]);

/**
 * 「账号待重新初始化」前置拦截。
 * ⚠️ **必须注册在 `/api/auth/*` 路由之前**：Express 按注册顺序执行，
 * 若放在下面的鉴权守卫处（那已在 auth 路由之后），拦不住任何 `/api/auth/*` 接口。
 */
app.use("/api", (req, res, next) => {
  if (!requiresAccountReinit()) return next();
  const p = req.path.replace(/\/+$/, "") || "/";
  if (REINIT_ALLOWED_AUTH.has(p)) return next();
  res.status(403).json({
    success: false,
    code: "REINIT_REQUIRED",
    error: "请先完成账号重新设置（用户名 / 密码 / 找回码）",
  });
});

// ============ 鉴权（公开路由，无需登录） ============

/**
 * 安装时选定的服务运行账户（v1.40.6）。
 *
 * 服务进程**就是以该账户身份运行**的（v1.40.1 起 install.sh 跟随系统用户、
 * 写进 .service 的 User=），所以进程自身的用户名即为安装时选定的那个账户 ——
 * 无需额外落盘配置文件，也不会与实际运行身份脱节。
 *
 * 用于「初始设置」页：管理员用户名固定为该账户且**不可修改**，
 * 保证 Web 登录身份与系统运行身份始终一致（便于审计、排障、sudoers 对应）。
 */
function serviceUsername(): string {
  try {
    // uid 0（root）或读不到时返回空串 ⇒ 前端降级为「可自由输入」，不锁死
    if (typeof process.getuid === "function" && process.getuid() === 0) return "";
    const u = os.userInfo().username;
    return u && u !== "root" ? u : "";
  } catch {
    return "";
  }
}

app.get("/api/auth/init-status", (_req, res) => {
  // needsReinit：存在「待重新初始化」的账号（老凭据版本）——
  // 前端据此在登录后强制用户重走一遍「用户名 + 密码 + 找回码」设置流程。
  res.json({
    success: true,
    data: {
      initialized: countUsers() > 0,
      needsReinit: requiresAccountReinit(),
      // 非空 ⇒ 初始设置页应把用户名锁定为该值（用户不可修改）
      serviceUsername: serviceUsername(),
    },
  });
});

app.post("/api/auth/init", (req, res) => {
  if (countUsers() > 0) {
    res.status(409).json({ success: false, error: "系统已初始化" });
    return;
  }
  const { username, password, recoveryCode } = req.body || {};
  // ★ 用户名以**服务端**解析出的安装账户为准，忽略前端传值 ——
  //   前端只是把它显示成只读，这里再兜一层，防止有人直接打 API 改成别的名字，
  //   导致 Web 登录身份与系统运行身份不一致。
  const fixed = serviceUsername();
  const finalUsername = fixed || String(username || "").trim();
  if (!finalUsername) {
    res.status(400).json({ success: false, error: "缺少用户名或密码" });
    return;
  }
  if (!password) {
    res.status(400).json({ success: false, error: "缺少密码" });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ success: false, error: "密码至少 6 位" });
    return;
  }
  // 找回码可选：留空则后续可在「系统设置 → 用户」补设
  if (recoveryCode) {
    const err = validateRecoveryCode(recoveryCode);
    if (err) {
      res.status(400).json({ success: false, error: err });
      return;
    }
  }
  try {
    const user = createUser(finalUsername, password, recoveryCode);
    createSession(res, user.id);
    res.json({ success: true, data: { id: user.id, username: user.username, role: user.role } });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "创建账户失败" });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body || {};
  // v1.45.0：登录 ID 支持 用户名 / 绑定邮箱 / 绑定手机号
  const user = findUserByLoginId(username || "");
  if (!user || !verifyPassword(password || "", user)) {
    res.status(401).json({ success: false, error: "账号或密码错误" });
    return;
  }
  createSession(res, user.id);
  // needsReinit：老凭据版本账号 → 前端登录后进入「账号重新设置」流程（用户名 + 密码 + 找回码）
  res.json({
    success: true,
    data: { id: user.id, username: user.username, role: user.role, needsReinit: needsReinit(user) },
  });
});

/**
 * 重新初始化账号（老凭据版本升级后强制重走）。
 * 安全前提：**必须先通过旧凭据登录**（requireAuth），否则任何能访问该实例的人都能夺取管理员账号。
 * 提交后覆盖用户名 / 密码 / 找回码（找回码必填，18~24 位且区分大小写），写凭据版本 2，
 * 并**销毁该账号的全部会话**（用户名/密码已变更，所有端必须重新登录）。
 */
app.post("/api/auth/reinit", requireAuth, (req, res) => {
  const auth = (req as any).user;
  const record = findUserById(auth.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  if (!needsReinit(record)) {
    res.status(409).json({ success: false, error: "账号已完成重新设置" });
    return;
  }
  try {
    const updated = reinitUser(auth.id, req.body || {});
    // 全部会话（含当前）作废，用户用新用户名 / 密码重新登录
    destroySessionsForUser(updated.id);
    destroySession(req, res);
    res.json({ success: true, data: { id: updated.id, username: updated.username, role: updated.role } });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "重新设置账号失败" });
  }
});

app.post("/api/auth/logout", (req, res) => {
  destroySession(req, res);
  res.json({ success: true });
});

// 登录态查询 + 滑动续期（**唯一会续期的接口**，仅由前端真实用户活动 → markActivity 节流调用）。
// 后台数据轮询、WS 心跳等走 requireAuth → getSessionUser（只读、不续期），空闲超时才生效。
app.get("/api/auth/me", (req, res) => {
  const user = renewSession(req);
  if (!user) {
    res.status(401).json({ success: false, error: "未登录" });
    return;
  }
  // 同步滑动 Cookie 的 maxAge：不重发则浏览器会在「登录后满一个 TTL」时删掉 Cookie，
  // 持续操作的用户也会被登出 ⇒ 空闲超时退化为绝对超时（v1.51.10 修复）。
  refreshSessionCookie(req, res);
  // 下发当前「会话超时（分钟）」，前端据此自适应活动续期节流与探活间隔；过期会话不会走到这里。
  res.json({ success: true, data: { ...user, sessionTimeout: getSessionTimeoutMinutes() } });
});

// 探活心跳（只读、不续期）：人离开页面开着时，会话真过期返回 401，前端据此登出；
// 不参与滑动续期，不会维持会话。前端活动节流续期走 /api/auth/me。
app.get("/api/auth/ping", (req, res) => {
  const user = peekSessionUser(req);
  if (!user) {
    res.status(401).json({ success: false, error: "未登录或会话已过期" });
    return;
  }
  res.json({ success: true, data: user });
});

app.post("/api/auth/password", requireAuth, (req, res) => {
  const user = (req as any).user;
  const { oldPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) {
    res.status(400).json({ success: false, error: "新密码至少 6 位" });
    return;
  }
  const record = findUserById(user.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  if (!verifyPassword(oldPassword || "", record)) {
    res.status(400).json({ success: false, error: "原密码错误" });
    return;
  }
  try {
    updateUserPassword(user.id, newPassword);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "修改密码失败" });
  }
});

// ============ 密码找回码 ============

/** 找回码状态（已登录）：仅回显是否已设置与最近使用时间，不回显明文 */
app.get("/api/auth/recovery", requireAuth, (req, res) => {
  const user = (req as any).user;
  const record = findUserById(user.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  res.json({
    success: true,
    data: {
      /** 兼容旧字段：等于上限 */
      length: RECOVERY_MAX_CODE_LENGTH,
      minLength: RECOVERY_MIN_CODE_LENGTH,
      maxLength: RECOVERY_MAX_CODE_LENGTH,
      hasRecovery: hasRecoveryCode(record),
      setAt: record.recoverySetAt || null,
      lastUsedAt: record.recoveryLastUsedAt || null,
      cooldownRemainingMs: recoveryCooldownRemainingMs(record),
    },
  });
});

/** 设置/重设找回码（需校验当前密码，属敏感操作） */
app.post("/api/auth/recovery", requireAuth, (req, res) => {
  const user = (req as any).user;
  const { code, password } = req.body || {};
  const err = validateRecoveryCode(code || "");
  if (err) {
    res.status(400).json({ success: false, error: err });
    return;
  }
  const record = findUserById(user.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  if (!verifyPassword(password || "", record)) {
    res.status(400).json({ success: false, error: "当前密码错误" });
    return;
  }
  try {
    setRecoveryCode(user.id, code);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "设置找回码失败" });
  }
});

/** 清除找回码（v1.46.1：需当前密码 + 当前找回码双重验证，防误触/越权清除导致无法找回） */
app.delete("/api/auth/recovery", requireAuth, (req, res) => {
  const user = (req as any).user;
  const { password, code } = req.body || {};
  const record = findUserById(user.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  // 双重验证：任一错误返回同一文案，不泄露具体哪项不对（防枚举）
  if (!verifyPassword(password || "", record) || !verifyRecoveryCode(code || "", record)) {
    res.status(400).json({ success: false, error: "当前密码或找回码错误" });
    return;
  }
  try {
    clearRecoveryCode(user.id);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "清除找回码失败" });
  }
});

// ============ 绑定邮箱 / 手机号（v1.45.0） ============

/** 掩码回显：邮箱 ab***@domain.com；手机号 138****5678；未绑定返回 null */
function maskContact(type: ContactType, value?: string): string | null {
  if (!value) return null;
  if (type === "email") {
    const at = value.indexOf("@");
    if (at <= 0) return "***";
    const local = value.slice(0, at);
    const domain = value.slice(at);
    const head = local.slice(0, Math.min(2, local.length));
    return `${head}***${domain}`;
  }
  return value.length >= 7 ? `${value.slice(0, 3)}****${value.slice(-4)}` : "***";
}

/** 当前绑定状态（已登录）：仅回显掩码，不回显明文 */
app.get("/api/auth/contact", requireAuth, (req, res) => {
  const record = findUserById((req as any).user.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  res.json({
    success: true,
    data: {
      email: maskContact("email", record.email),
      phone: maskContact("phone", record.phone),
      emailBoundAt: record.emailBoundAt || null,
      phoneBoundAt: record.phoneBoundAt || null,
    },
  });
});

/**
 * 绑定邮箱 / 手机号（敏感操作，**必须校验登录密码**）。
 * body: { type: "email" | "phone", value, password }
 * 绑定后该值即可作为登录 ID 使用。
 */
app.post("/api/auth/contact/bind", requireAuth, (req, res) => {
  const auth = (req as any).user;
  const { type, value, password } = req.body || {};
  if (type !== "email" && type !== "phone") {
    res.status(400).json({ success: false, error: "绑定类型必须是 email 或 phone" });
    return;
  }
  const fmtErr = validateContact(type as ContactType, String(value || ""));
  if (fmtErr) {
    res.status(400).json({ success: false, error: fmtErr });
    return;
  }
  const record = findUserById(auth.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  if (!verifyPassword(String(password || ""), record)) {
    res.status(400).json({ success: false, error: "登录密码错误" });
    return;
  }
  try {
    bindUserContact(auth.id, type as ContactType, String(value || ""));
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "绑定失败" });
  }
});

/** 解绑邮箱 / 手机号（敏感操作，同样必须校验登录密码）。body: { type, password } */
app.post("/api/auth/contact/unbind", requireAuth, (req, res) => {
  const auth = (req as any).user;
  const { type, password } = req.body || {};
  if (type !== "email" && type !== "phone") {
    res.status(400).json({ success: false, error: "解绑类型必须是 email 或 phone" });
    return;
  }
  const record = findUserById(auth.id);
  if (!record) {
    res.status(404).json({ success: false, error: "用户不存在" });
    return;
  }
  if (!record[type as ContactType]) {
    res.status(400).json({ success: false, error: type === "email" ? "尚未绑定邮箱" : "尚未绑定手机号" });
    return;
  }
  if (!verifyPassword(String(password || ""), record)) {
    res.status(400).json({ success: false, error: "登录密码错误" });
    return;
  }
  try {
    unbindUserContact(auth.id, type as ContactType);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "解绑失败" });
  }
});

/**
 * 通过找回码重置密码（公开路由，无需登录）。
 * 限流：两次使用间隔 10 分钟，避免找回码泄露后被高频利用。
 */
app.post("/api/auth/reset-by-recovery", (req, res) => {
  const { username, code, newPassword } = req.body || {};
  // 规则已统一为 18~24 位（18 位本身合法）⇒ 重置入口无需再单独放宽
  const fmtErr = validateRecoveryCode(code || "");
  if (fmtErr) {
    res.status(400).json({ success: false, error: fmtErr });
    return;
  }
  if (!newPassword || newPassword.length < 6) {
    res.status(400).json({ success: false, error: "新密码至少 6 位" });
    return;
  }
  const record = findUserByLoginId(username || "");
  // 统一错误文案：不泄露「账号是否存在」
  if (!record || !verifyRecoveryCode(code, record)) {
    res.status(401).json({ success: false, error: "账号或找回码错误" });
    return;
  }
  const waitMs = recoveryCooldownRemainingMs(record);
  if (waitMs > 0) {
    res.status(429).json({
      success: false,
      error: `找回码使用过于频繁，请 ${Math.ceil(waitMs / 1000)} 秒后再试`,
      code: "RECOVERY_COOLDOWN",
    });
    return;
  }
  try {
    updateUserPassword(record.id, newPassword);
    markRecoveryCodeUsed(record.id);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: e?.message || "重置密码失败" });
  }
});

// 鉴权守卫：除 /api/auth 外，所有 /api 路由必须登录
// （「账号待重新初始化」的拦截在上面、对应路由注册之前）
app.use("/api", (req, res, next) => {
  if (req.path.startsWith("/auth")) return next();
  return requireAuth(req, res, next);
});

// ============ 遥测 API（安装量与活跃度，仅上报端）============

/** 本机设备标识与上报状态 */
app.get("/api/telemetry/status", (_req, res) => {
  res.json({ success: true, data: getTelemetryStatus() });
});

/** 立即上报一次（页面「立即上报」按钮；按 `manual` 触发 ⇒ 强制发送且 `upapi` 为 `heartbeat`） */
app.post("/api/telemetry/report", async (_req, res) => {
  const r = await reportOnce("manual");
  res.json({ success: true, data: { ...r, status: getTelemetryStatus() } });
});

// ============ 引擎 API ============

/** 获取所有引擎 */
app.get("/api/engines", (_req, res) => {
  const engines = getAllEngines();
  res.json({ success: true, data: engines });
});

/** 获取当前活跃引擎 ID */
app.get("/api/engines/active", (_req, res) => {
  res.json({ success: true, data: { activeEngineId: getActiveEngineId() } });
});

/** 设置当前活跃引擎 */
app.put("/api/engines/active", (req, res) => {
  const { activeEngineId } = req.body;
  if (!activeEngineId) {
    res.status(400).json({ success: false, error: "缺少 activeEngineId" });
    return;
  }
  const ok = setActiveEngineId(activeEngineId);
  if (!ok) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  res.json({ success: true, data: { activeEngineId } });
});

/** 添加引擎 */
app.post("/api/engines", (req, res) => {
  const { name, connectionType, socketPath, tcpAddress, sshHost, sshPort, sshUsername, sshAuthType, sshPassword, sshKey, sshPassphrase } = req.body;
  if (!name || !connectionType) {
    res.status(400).json({ success: false, error: "缺少必要参数" });
    return;
  }
  const engine = addEngine({
    name,
    connectionType,
    socketPath: socketPath || "",
    tcpAddress: tcpAddress || "",
    sshHost: sshHost || "",
    sshPort: sshPort || 22,
    sshUsername: sshUsername || "",
    sshAuthType: sshAuthType || "password",
    sshPassword: sshPassword || "",
    sshKey: sshKey || "",
    sshPassphrase: sshPassphrase || "",
  } as any);
  res.json({ success: true, data: engine });
});

/** 重命名引擎 */
app.put("/api/engines/:id", (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  if (!name) {
    res.status(400).json({ success: false, error: "缺少名称" });
    return;
  }
  const engine = updateEngine(id, { name });
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  res.json({ success: true, data: engine });
});

/** 删除引擎 */
app.delete("/api/engines/:id", (req, res) => {
  const { id } = req.params;
  const ok = removeEngine(id);
  if (!ok) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  res.json({ success: true });
});

/** 测试引擎连接 */
app.post("/api/engines/:id/connect", async (req, res) => {
  const { id } = req.params;
  const engine = await testConnection(id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  res.json({ success: true, data: engine });
});

/** 刷新所有引擎连接状态 */
app.post("/api/engines/refresh", async (_req, res) => {
  await testAllConnections();
  res.json({ success: true, data: getAllEngines() });
});

// ============ 引擎数据 API ============

/** 获取引擎系统信息 */
app.get("/api/engines/:id/info", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const info = await getEngineInfo(engine);
    res.json({ success: true, data: info });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取信息失败" });
  }
});

/** 获取容器列表 */
app.get("/api/engines/:id/containers", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const containers = await getContainers(engine);
    res.json({ success: true, data: containers });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取容器失败" });
  }
});

/** 获取镜像列表 */
app.get("/api/engines/:id/images", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const images = await getImages(engine);
    res.json({ success: true, data: images });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取镜像失败" });
  }
});

/** 获取数据卷列表 */
app.get("/api/engines/:id/volumes", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const volumes = await getVolumes(engine);
    res.json({ success: true, data: volumes });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取数据卷失败" });
  }
});

/** 获取网络列表（含关联容器与其累计收发字节） */
app.get("/api/engines/:id/networks", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const networks = await getNetworks(engine);
    res.json({ success: true, data: networks });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取网络失败" });
  }
});

/** 创建网络 */
app.post("/api/engines/:id/networks", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  const { name, driver, subnet, gateway, options, labels } = req.body || {};
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ success: false, error: "网络名称不能为空" });
    return;
  }
  // host 驱动网络全局仅允许存在 1 个（Docker 语义：host 共享主机网络栈，重复创建无意义）
  if (driver === "host") {
    try {
      const existing = await getNetworks(engine);
      const hostNet = (existing || []).find((n: any) => n.driver === "host");
      if (hostNet) {
        res.status(409).json({
          success: false,
          error: `已存在 host 驱动网络「${hostNet.name}」，host 驱动网络仅允许创建 1 个`,
        });
        return;
      }
    } catch {
      /* 读取现有网络失败不阻断创建，交由下方 createNetwork 处理 */
    }
  }
  try {
    const result = await createNetwork(engine, { name: name.trim(), driver, subnet, gateway, options, labels });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "创建网络失败" });
  }
});

/** 编辑网络（删除后用相同配置重建） */
app.put("/api/engines/:id/networks/:netId", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  const { name, driver, subnet, gateway, options, labels } = req.body || {};
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ success: false, error: "网络名称不能为空" });
    return;
  }
  try {
    const result = await editNetwork(engine, req.params.netId, { name: name.trim(), driver, subnet, gateway, options, labels });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "编辑网络失败" });
  }
});

/** 删除网络 */
app.delete("/api/engines/:id/networks/:netId", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    await removeNetwork(engine, req.params.netId);
    res.json({ success: true, data: "网络已删除" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "删除网络失败" });
  }
});

/** 获取堆栈列表 */
app.get("/api/engines/:id/stacks", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const stacks = await getStacks(engine);
    res.json({ success: true, data: stacks });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取堆栈失败" });
  }
});

/** 创建堆栈（写入 compose 文件 + docker compose up -d） */
app.post("/api/engines/:id/stacks", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  const { name, description, composeContent } = req.body || {};
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ success: false, error: "堆栈名称不能为空" });
    return;
  }
  if (!composeContent || typeof composeContent !== "string" || !composeContent.trim()) {
    res.status(400).json({ success: false, error: "compose 文件内容不能为空" });
    return;
  }
  try {
    const result = await createStack(engine, name.trim(), (description || "").trim(), composeContent);
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "创建堆栈失败" });
  }
});

// ============ 堆栈操作 API ============

/**
 * 注意：`POST /stacks/:name/:action` 是通配路由，必须注册在所有
 * `/stacks/:name/xxx` 具体路由（backup / restore / icon）之后，
 * 否则会把它们全部拦截（曾导致备份报「不支持的操作: backup」）。
 * 该路由统一放在「堆栈操作 API」区块末尾，见文件下方。
 */

/** 删除堆栈 */
app.delete("/api/engines/:id/stacks/:name", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const removeVolumes = req.query.removeVolumes === "true";
    const removeFiles = req.query.removeFiles !== "false"; // 默认删除文件
    const output = await removeStack(engine, req.params.name, removeVolumes, removeFiles);
    res.json({ success: true, data: output });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "删除失败" });
  }
});

// ============ 堆栈回收站 API（v1.53.15）============

/** 回收站条目列表 */
app.get("/api/engines/:id/stack-trash", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    res.json({ success: true, data: listTrashEntries(engine) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "读取回收站失败" });
  }
});

/** 恢复回收站条目到原路径（重名冲突 409，前端提示用户处理后再恢复） */
app.post("/api/engines/:id/stack-trash/:entry/restore", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    // v1.53.15：恢复前检查是否已有同名堆栈（按容器 label 聚合的堆栈名单），有则提示用户处理
    const entry = req.params.entry;
    const parsed = parseTrashEntry(entry);
    if (!parsed) { res.status(400).json({ success: false, error: `回收站条目名非法：${entry}` }); return; }
    const stacks = await getStacks(engine);
    const hit = (stacks || []).find((s: any) => s.name === parsed.name);
    if (hit) {
      res.status(409).json({
        success: false,
        error: `已存在同名堆栈「${parsed.name}」，无法恢复。请先重命名或删除现有堆栈后再恢复`,
      });
      return;
    }
    const output = restoreTrashEntry(engine, entry);
    res.json({ success: true, data: output });
  } catch (err: any) {
    const msg = err.message || "恢复失败";
    const conflict = msg.includes("已存在") || msg.includes("恢复目标");
    res.status(conflict ? 409 : 500).json({ success: false, error: msg });
  }
});

/** 彻底删除单个回收站条目（前端二次确认） */
app.delete("/api/engines/:id/stack-trash/:entry", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const output = removeTrashEntry(engine, req.params.entry);
    res.json({ success: true, data: output });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "删除失败" });
  }
});

/** 清空回收站（前端二次确认） */
app.post("/api/engines/:id/stack-trash/empty", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const output = emptyTrash(engine);
    res.json({ success: true, data: output });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "清空失败" });
  }
});

/** 保存堆栈 compose 文件 */
app.put("/api/engines/:id/stacks/:name/compose", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { composeContent } = req.body || {};
  if (!composeContent) { res.status(400).json({ success: false, error: "compose 内容不能为空" }); return; }
  try {
    await saveStackCompose(engine, req.params.name, composeContent);
    res.json({ success: true, data: "Compose 文件已保存" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "保存失败" });
  }
});

/** 保存堆栈环境变量 */
app.put("/api/engines/:id/stacks/:name/env", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { envContent } = req.body || {};
  if (typeof envContent !== "string") { res.status(400).json({ success: false, error: "envContent 必须是字符串" }); return; }
  try {
    await saveStackEnv(engine, req.params.name, envContent);
    res.json({ success: true, data: "环境变量已保存" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "保存失败" });
  }
});

/** 保存堆栈设置 */
app.put("/api/engines/:id/stacks/:name/settings", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const body: any = { ...(req.body || {}) };
    // v1.49.0：URL / data URI 图标转存堆栈图库（icon/ 文件夹）为本地图标；SSH 引擎无本地目录，跳过
    let iconUrl: string | undefined = body.iconUrl;
    let webuiLabels: any[] | undefined = body.webuiLabels;
    const stackDir = path.join(COMPOSE_DIR, req.params.name);
    if (engine.connectionType !== "ssh" && existsSync(stackDir)) {
      if (typeof body.iconUrl === "string" && body.iconUrl) {
        const local = await materializeLocalIcon(stackDir, body.iconUrl);
        if (local) { body.iconUrl = local; iconUrl = local; }
      }
      if (Array.isArray(body.webuiLabels)) {
        let changed = false;
        const next = await Promise.all(body.webuiLabels.map(async (l: any) => {
          if (l && typeof l.iconUrl === "string" && l.iconUrl) {
            const local = await materializeLocalIcon(stackDir, l.iconUrl);
            if (local) { changed = true; return { ...l, iconUrl: local }; }
          }
          return l;
        }));
        if (changed) { body.webuiLabels = next; webuiLabels = next; }
      }
    }
    await saveStackSettings(engine, req.params.name, body);
    // 返回规范化后的图标引用：前端据此回填表单（URL/data URI 已变成本地 URL）
    res.json({ success: true, data: { iconUrl, webuiLabels } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "保存失败" });
  }
});

// ============ 堆栈图库（v1.49.0）：堆栈目录 icon/ 文件夹 ============

/** 图标文件扩展名白名单 */
const ICON_FILE_RE = /\.(png|jpe?g|gif|svg|webp|ico)$/i;
/** 上传/下载图标的体积上限（10MB，v1.52.16 由 2MB 放宽） */
const ICON_MAX_BYTES = 10 * 1024 * 1024;
/** Content-Type → 扩展名 */
const ICON_CT_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/webp": ".webp",
  "image/x-icon": ".ico",
};
/** 扩展名 → Content-Type（供图用） */
const ICON_EXT_CT: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon",
};

/** 净化图标文件名：仅保留文件名部分与白名单字符（非法字符替换为 _），无合法扩展名时按来源补 */
function sanitizeIconFilename(raw: string, fallbackExt = ".png"): string {
  let name = path.basename(String(raw || "")).replace(/[^A-Za-z0-9._-]/g, "_");
  name = name.replace(/^\.+/, ""); // 防隐藏文件 / 「..」路径片段
  if (!ICON_FILE_RE.test(name)) {
    name = name.replace(/\.[^.]*$/, "") + fallbackExt; // 剥掉非法扩展名后补白名单扩展名
  }
  return name.slice(-100); // 防超长文件名
}

/** 图库内文件重名时追加序号：a.png → a-2.png（图库内多图标共存，绝不覆盖） */
function dedupeIconFilename(dir: string, name: string): string {
  if (!existsSync(path.join(dir, name))) return name;
  const ext = (name.match(ICON_FILE_RE) || [".png"])[0];
  const stem = name.slice(0, -ext.length);
  for (let i = 2; i < 1000; i++) {
    const candidate = `${stem}-${i}${ext}`;
    if (!existsSync(path.join(dir, candidate))) return candidate;
  }
  return `${stem}-${Date.now()}${ext}`;
}

/** 把远程 URL / data URI 图标转存为堆栈图库本地图标；返回本地 URL，无法转换时返回 null（保留原引用兜底） */
async function materializeLocalIcon(stackDir: string, url: string): Promise<string | null> {
  // 已是本地图标引用（堆栈图库 / 自定义图标文件夹）⇒ 不再转存
  if (!url || url.startsWith("/api/stack-icons/") || url.startsWith("/api/custom-icons/")) return null;
  const dir = path.join(stackDir, "icon");
  const stackName = path.basename(stackDir);
  const localUrl = (filename: string) =>
    `/api/stack-icons/${encodeURIComponent(stackName)}/${encodeURIComponent(filename)}`;
  try {
    if (url.startsWith("data:image/")) {
      // SVG 代码粘贴（前端已转 data URI）或其它内联图片：解码落盘
      const m = /^data:image\/([a-z0-9.+-]+);base64,(.+)$/i.exec(url);
      if (!m) return null;
      const buf = Buffer.from(m[2], "base64");
      if (!buf.length || buf.length > ICON_MAX_BYTES) return null;
      const ext = ICON_CT_EXT[`image/${m[1].toLowerCase()}`] || `.${m[1].replace(/[^a-z0-9]/g, "")}`;
      if (!ICON_FILE_RE.test(ext)) return null;
      const filename = dedupeIconFilename(dir, sanitizeIconFilename(`inline${ext}`, ext));
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, filename), buf);
      return localUrl(filename);
    }
    if (/^https?:\/\//i.test(url)) {
      // 外链图片：服务端下载后转本地（8s 超时 + 10MB 上限）
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const resp = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!resp.ok) return null;
      const buf = Buffer.from(await resp.arrayBuffer());
      if (!buf.length || buf.length > ICON_MAX_BYTES) return null;
      const ct = (resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      let ext = ICON_CT_EXT[ct] || "";
      if (!ext) {
        const urlName = path.basename(new URL(url).pathname);
        ext = ICON_FILE_RE.test(urlName) ? (urlName.match(ICON_FILE_RE) || [".png"])[0] : "";
      }
      if (!ext) ext = ".png";
      const filename = dedupeIconFilename(dir, sanitizeIconFilename(path.basename(new URL(url).pathname), ext));
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, filename), buf);
      return localUrl(filename);
    }
  } catch { /* 下载失败/超时：保留原 URL 兜底 */ }
  return null;
}

/** 上传堆栈图标（本地图片）→ 保存进堆栈图库 icon/ 文件夹，保留原始文件名 */
app.post("/api/engines/:id/stacks/:name/icon", express.raw({ type: "image/*", limit: "2mb" }), async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const stackDir = path.join(COMPOSE_DIR, req.params.name);
    if (!existsSync(stackDir)) {
      // SSH 引擎无法本地写，保持原有报错
      res.status(400).json({ success: false, error: "堆栈目录不存在，无法保存图标" });
      return;
    }

    // v1.49.0：保存进图库文件夹 icon/，保留原始文件名（净化后），重名自动加序号；不再覆盖其它图标
    const dir = path.join(stackDir, "icon");
    const rawName = req.get("X-Filename") ? decodeURIComponent(req.get("X-Filename") as string) : "";
    const contentType = req.get("Content-Type") || "image/png";
    let filename = rawName ? sanitizeIconFilename(rawName, ICON_CT_EXT[contentType] || ".png") : "";
    if (!filename || !ICON_FILE_RE.test(filename)) {
      filename = `icon-${Date.now()}${ICON_CT_EXT[contentType] || ".png"}`;
    }
    filename = dedupeIconFilename(dir, filename);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, filename), req.body as Buffer);

    // 更新 meta 中的 icon 字段为图库本地 URL（LABELS 服务图标上传带 ?updateMeta=0，不动堆栈级图标）
    const iconUrl = `/api/stack-icons/${encodeURIComponent(req.params.name)}/${encodeURIComponent(filename)}`;
    if (req.query.updateMeta !== "0") {
      await saveStackSettings(engine, req.params.name, { iconUrl });
    }

    res.json({ success: true, data: { iconUrl } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "图标上传失败" });
  }
});

/** 列出堆栈图库（icon/ 文件夹）内的本地图标文件名 */
app.get("/api/engines/:id/stacks/:name/icons", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const dir = path.join(COMPOSE_DIR, req.params.name, "icon");
    if (!existsSync(dir)) { res.json({ success: true, data: [] }); return; }
    const files = readdirSync(dir).filter((f) => ICON_FILE_RE.test(f)).sort((a, b) => a.localeCompare(b, "zh"));
    res.json({ success: true, data: files });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "读取图库失败" });
  }
});

/** 提供堆栈图标静态文件 */
app.get("/api/stack-icons/:name", (req, res) => {
  const stackDir = path.join(COMPOSE_DIR, req.params.name);
  if (!existsSync(stackDir)) {
    res.status(404).send("Not found");
    return;
  }
  // 查找 icon.* 文件
  const files = readdirSync(stackDir);
  const iconFile = files.find((f) => /^icon\.(png|jpe?g|gif|svg|webp|ico)$/i.test(f));
  if (!iconFile) {
    res.status(404).send("Not found");
    return;
  }
  const ext = path.extname(iconFile).toLowerCase();
  const ctMap: Record<string, string> = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon",
  };
  res.setHeader("Content-Type", ctMap[ext] || "image/png");
  res.setHeader("Cache-Control", "no-cache");
  res.send(readFileSync(path.join(stackDir, iconFile)));
});

/** 提供堆栈图库（icon/ 文件夹）单个图标文件（v1.49.0） */
app.get("/api/stack-icons/:name/:file", (req, res) => {
  // ★ 防路径穿越：只认单段文件名 + 扩展名白名单；decoded 参数含分隔符直接拒绝
  const raw = req.params.file || "";
  const file = path.basename(raw);
  if (file !== raw || file.includes("/") || file.includes("\\") || !ICON_FILE_RE.test(file)) {
    res.status(404).send("Not found");
    return;
  }
  const p = path.join(COMPOSE_DIR, req.params.name, "icon", file);
  if (!existsSync(p) || !statSync(p).isFile()) {
    res.status(404).send("Not found");
    return;
  }
  res.setHeader("Content-Type", ICON_EXT_CT[path.extname(file).toLowerCase()] || "image/png");
  res.setHeader("Cache-Control", "no-cache");
  res.send(readFileSync(p));
});

// ============ 自定义图标库目录（v1.50.32 引入；v1.53.1 固定 <data>/图标；v1.53.18 短暂恢复绑定；v1.53.19 起再次固定） ============

/**
 * 当前图标库目录：v1.53.19 起固定为 ICON_LIB_DIR（<data>/图标，启动即建、白名单内天然可写）。
 * 仍走 resolveCustomIconDir 校验（realpath + 可读探测），失败时 error 非空由各路由降级处理。
 */
function boundCustomIconDir() {
  return resolveCustomIconDir(ICON_LIB_DIR);
}

/**
 * 内外网分区（v1.50.36）：按请求来源 IP 与「页面设置 → 内外网自动切换」网段判断。
 * 前端容器管理页据此分派 WebUI 地址（内网 = 浏览器地址栏 + LABELS 端口；外网 = LABELS URL）。
 */
app.get("/api/network-zone", (req, res) => {
  const cidrs = normalizeIntranetCidrs(String(getSettings()?.modal?.intranetCidrs ?? ""));
  const ip = clientIpFromRequest(req);
  res.json({ success: true, data: { zone: resolveNetworkZone(ip, cidrs), ip } });
});

/** 列出自定义图标库：映射（前端自动匹配用）+ 文件清单（图库下拉用）+ 就绪状态/错误 */
app.get("/api/custom-icons", (_req, res) => {
  // v1.53.1：目录固定 <data>/图标，bound 恒为 true（字段保留供旧前端兼容）
  const bound = true;
  const { dir, error } = boundCustomIconDir();
  let entries: CustomIconEntry[] = [];
  if (dir) {
    try {
      entries = listCustomIconEntries(dir);
    } catch (e: any) {
      res.json({
        success: true,
        data: { bound, dir, error: `读取图标目录失败：${e?.message || "无权限"}`, entries: [], map: {} },
      });
      return;
    }
  }
  // v1.53.3：存在但无读取权限的文件被扫描跳过，汇总成 warn 提示（典型：fnOS ACL 区 cp 出的 000 权限文件）
  const unreadable = listUnreadableIconFiles(dir);
  const warn = unreadable.length
    ? `${unreadable.length} 个图标文件无读取权限已被跳过：请在服务端执行 chmod 644 修正（如 ${unreadable.slice(0, 3).join("、")}${unreadable.length > 3 ? " 等" : ""}）`
    : "";
  res.json({ success: true, data: { bound, dir, error, warn, entries, map: buildCustomIconMap(entries) } });
});

/** 从链接下载图标写入图标库目录（v1.52.15：导航页 / 堆栈 LABELS / SETTINGS 三处入口统一使用） */
app.post("/api/custom-icons/download", async (req, res) => {
  const { dir, error } = boundCustomIconDir();
  if (!dir) {
    res.status(400).json({ success: false, error: error || "没有绑定图标库目录" });
    return;
  }
  try {
    const { url, name } = (req.body as any) || {};
    const r = await downloadCustomIcon(url, name, dir);
    res.json({ success: true, data: r });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || "下载图标失败" });
  }
});

/** 粘贴 SVG 代码 → 保存为 .svg 图标文件（v1.53.6：从链接下载弹窗的「SVG 代码」模式） */
app.post("/api/custom-icons/svg", (req, res) => {
  const { dir, error } = boundCustomIconDir();
  if (!dir) {
    res.status(400).json({ success: false, error: error || "没有绑定图标库目录" });
    return;
  }
  try {
    const { code, name } = (req.body as any) || {};
    const r = saveSvgIconCode(code, name, dir);
    res.json({ success: true, data: r });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || "保存 SVG 图标失败" });
  }
});

/** 局部错误中间件：JSON 超限(413) / 解析失败统一转 JSON（前端 res.json() 不会解析失败） */
app.use("/api/custom-icons/svg", (err: any, _req: any, res: any, _next: any) => {
  const tooLarge = err?.status === 413 || err?.type === "entity.too.large";
  res.status(tooLarge ? 413 : 400).json({
    success: false,
    error: tooLarge ? "SVG 代码超过 10MB，请精简后重试" : `保存 SVG 图标失败：${err?.message || "请求体无效"}`,
  });
});

/** 上传本地图片到图标库目录（v1.52.23）：raw body + X-Filename/X-Name 头（同 nav-assets 模式） */
app.post(
  "/api/custom-icons/upload",
  express.raw({ type: "image/*", limit: 10 * 1024 * 1024 }),
  (req, res) => {
    const { dir, error } = boundCustomIconDir();
    if (!dir) {
      res.status(400).json({ success: false, error: error || "没有绑定图标库目录" });
      return;
    }
    try {
      const body = req.body as Buffer;
      // 名称：优先项目名（X-Name，前端预填），回落原始文件名（X-Filename）
      const fallback = req.get("X-Filename") ? decodeURIComponent(req.get("X-Filename") as string).replace(/\.[^.]+$/, "") : "";
      const name = (req.get("X-Name") ? decodeURIComponent(req.get("X-Name") as string) : "") || fallback;
      const r = uploadCustomIcon(name, req.get("Content-Type"), body, dir);
      res.json({ success: true, data: r });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "上传图标失败" });
    }
  },
);

/** 局部错误中间件：body-parser 超限(413)等错误统一转 JSON（前端 res.json() 不会解析失败） */
app.use("/api/custom-icons/upload", (err: any, _req: any, res: any, _next: any) => {
  const tooLarge = err?.status === 413 || err?.type === "entity.too.large";
  res.status(tooLarge ? 413 : 400).json({
    success: false,
    error: tooLarge ? "图标过大，请上传 ≤10MB 的图片" : `上传图标失败：${err?.message || "请求体无效"}`,
  });
});

/** 检测目录（v1.53.1 起忽略入参、只探测固定目录 <data>/图标；保留端点供 OTA 过渡期旧前端调用） */
app.post("/api/custom-icons/check", (_req, res) => {
  const { dir, error } = resolveCustomIconDir(ICON_LIB_DIR);
  if (error) {
    res.json({ success: true, data: { ok: false, count: 0, files: 0, error, unbound: false } });
    return;
  }
  if (!dir) {
    res.json({ success: true, data: { ok: true, count: 0, files: 0, error: "", unbound: true } });
    return;
  }
  try {
    const entries = listCustomIconEntries(dir);
    // v1.52.18：目录可读 ≠ 可写——只读挂载/权限不足时提前提示（图标仍可正常显示，仅下载写入会失败）
    const w = probeIconDirWritable(dir);
    res.json({
      success: true,
      data: {
        ok: true,
        count: Object.keys(buildCustomIconMap(entries)).length,
        files: entries.length,
        error: "",
        unbound: false,
        writable: w.writable,
        warn: w.writable ? "" : `${w.error}：图标可正常显示，但「从链接下载图标」会失败`,
      },
    });
  } catch (e: any) {
    res.json({
      success: true,
      data: { ok: false, count: 0, files: 0, error: `读取图标目录失败：${e?.message || "无权限"}`, unbound: false },
    });
  }
});

/** 提供自定义图标库单个文件（防穿越 / 符号链接越界 / 扩展名白名单 / 10MB） */
app.get("/api/custom-icons/:file", (req, res) => {
  const { dir, error: dirError } = boundCustomIconDir();
  if (!dir) {
    res.status(404).send(dirError || "未绑定图标目录");
    return;
  }
  const { file, error } = resolveCustomIconFile(dir, req.params.file);
  if (!file) {
    res.status(404).send(error);
    return;
  }
  res.setHeader("Content-Type", ICON_EXT_CT[path.extname(file).toLowerCase()] || "image/png");
  res.setHeader("Cache-Control", "no-cache");
  // v1.53.3：读取失败给人话错误（典型场景：手动迁移的图标权限位 000，fnOS ACL 区 cp 出来的文件）
  try {
    res.send(readFileSync(file));
  } catch (e: any) {
    if (e?.code === "EACCES" || e?.code === "EPERM") {
      res.status(403).send(`图标文件无读取权限：请在服务端执行 chmod 644 修正该文件权限（${file}）`);
    } else {
      res.status(404).send(`图标文件读取失败：${e?.message || "未知错误"}`);
    }
  }
});

/** 检查堆栈更新 */
app.post("/api/engines/:id/stacks/check-updates", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { stackName } = req.body || {};
  try {
    const results = await checkStackUpdates(engine, stackName || undefined);
    res.json({ success: true, data: results });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "检查更新失败" });
  }
});

/** 备份堆栈 */
app.post("/api/engines/:id/stacks/:name/backup", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    const backupPath = await backupStack(engine, req.params.name);
    res.json({ success: true, data: { backupName: backupPath } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "备份失败" });
  }
});

/** 恢复堆栈 */
app.post("/api/engines/:id/stacks/:name/restore", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { backupName } = req.body || {};
  if (!backupName) { res.status(400).json({ success: false, error: "备份文件名不能为空" }); return; }
  try {
    await restoreStack(engine, backupName);
    res.json({ success: true, data: "堆栈已恢复" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "恢复失败" });
  }
});

/** 从上传的「堆栈备份」zip 初始化一个新堆栈（?name= 指定新堆栈名，避免与现有冲突） */
app.post(
  "/api/engines/:id/stacks/from-backup",
  express.raw({ type: "*/*", limit: "300mb" }),
  async (req, res) => {
    const engine = getEngine(req.params.id);
    if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
    const name = String(req.query.name || "");
    try {
      const buf = req.body as Buffer;
      const result = await createStackFromBackup(engine, buf, name);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message || "创建失败" });
    }
  }
);

/** 备份文件列表（默认 <data>/backups，或 settings.backup.backupPath 指定的绝对路径） */
app.get("/api/backups", (_req, res) => {
  try {
    res.json({ success: true, data: listBackupFiles() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取备份列表失败" });
  }
});

/** 立即备份：全量打包 compose 堆栈 + 设置 + 引擎 */
app.post("/api/backups", (_req, res) => {
  try {
    const r = createFullBackup("manual");
    res.json({
      success: true,
      data: {
        backupName: r.name,
        size: r.size,
        skipped: r.skipped,
        skippedDetails: r.skippedDetails,
        fixed: r.fixed,
        // 唯一的修复入口：界面上只展示这一条命令（检查 + 修复一步完成）
        fixCommand: fixCommandLine(),
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "备份失败" });
  }
});

/**
 * 权限体检（只读）：列出「属主与服务运行用户不一致 / 服务读不了」的条目。
 * 结果缓存 60s，避免界面反复刷新时反复遍历磁盘。
 */
let permCheckCache: { at: number; payload: any } | null = null;
app.get("/api/system/permission-check", (req, res) => {
  try {
    const force = String(req.query.refresh || "") === "1";
    if (!force && permCheckCache && Date.now() - permCheckCache.at < 60_000) {
      res.json({ success: true, data: permCheckCache.payload });
      return;
    }
    const targetUid = expectedUid();
    const { checked, issues } = scanPermIssues([COMPOSE_DIR], targetUid);
    const payload = {
      ok: issues.length === 0,
      checked,
      issues,
      targetUid,
      targetUser: currentUser().name,
      composeDir: COMPOSE_DIR,
      // 唯一修复命令：真实绝对路径（二进制部署），界面原样展示 + 一键复制
      fixCommand: fixCommandLine(),
    };
    permCheckCache = { at: Date.now(), payload };
    res.json({ success: true, data: payload });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "权限体检失败" });
  }
});

/** 上传备份文件并恢复（前端选择本地 .zip 备份直接恢复，无需先存入备份列表） */
app.post(
  "/api/backups/restore-upload",
  express.raw({ type: "*/*", limit: "300mb" }),
  async (req, res) => {
    try {
      const buf = req.body as Buffer;
      const r = restoreUploadedBackup(buf);
      res.json({ success: true, data: { message: "配置已恢复", stacks: r.stacks } });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message || "恢复失败" });
    }
  }
);

/** 导出全部配置（下载归档，不写入备份列表） */
app.get("/api/backups/export", (_req, res) => {
  let tmp: { name: string; path: string } | null = null;
  // 导出归档建在专属临时目录里，下载完必须连**目录**一起删，否则 /tmp 每次导出漏一个空目录
  const cleanup = (p: string) => {
    try {
      rmSync(path.dirname(p), { recursive: true, force: true });
    } catch {
      /* 忽略清理失败 */
    }
  };
  try {
    tmp = exportConfigArchive();
    const file = tmp.path;
    res.download(file, tmp.name, () => cleanup(file));
  } catch (err: any) {
    if (tmp) cleanup(tmp.path);
    res.status(500).json({ success: false, error: err.message || "导出失败" });
  }
});

/** 从全量备份恢复 */
app.post("/api/backups/:name/restore", (req, res) => {
  try {
    const r = restoreFullBackup(req.params.name);
    res.json({ success: true, data: { message: "配置已恢复", stacks: r.stacks } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "恢复失败" });
  }
});

/** 下载指定备份文件 */
app.get("/api/backups/:name/download", (req, res) => {
  try {
    const file = backupFilePath(req.params.name);
    res.download(file, req.params.name);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "下载失败" });
  }
});

/** 删除备份文件 */
app.delete("/api/backups/:name", (req, res) => {
  try {
    deleteBackupFile(req.params.name);
    res.json({ success: true, data: "备份已删除" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "删除备份失败" });
  }
});

/** 批量操作堆栈 */
app.post("/api/engines/:id/stacks/batch/:action", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { stackNames } = req.body || {};
  if (!Array.isArray(stackNames) || stackNames.length === 0) {
    res.status(400).json({ success: false, error: "请提供要操作的堆栈名称列表" });
    return;
  }
  const { action } = req.params;
  const validActions = ["up", "down", "restart", "pull", "delete"];
  if (!validActions.includes(action)) {
    res.status(400).json({ success: false, error: `不支持的批量操作: ${action}` });
    return;
  }
  try {
    const results: { stackName: string; success: boolean; output?: string; error?: string }[] = [];
    for (const name of stackNames) {
      try {
        let output: string | undefined;
        if (action === "delete") {
          output = await removeStack(engine, name, false, true);
        } else {
          output = await stackAction(engine, name, action as any);
        }
        results.push({ stackName: name, success: true, output });
      } catch (e: any) {
        results.push({ stackName: name, success: false, error: e.message });
      }
    }
    res.json({ success: true, data: results });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "批量操作失败" });
  }
});

/** 堆栈操作英文动作名 → 中文（错误提示展示用） */
const STACK_ACTION_ZH: Record<string, string> = {
  up: "启动",
  down: "关闭",
  pull: "拉取",
  restart: "重启",
  build: "构建",
};

/**
 * 堆栈操作（SSE 流式实时进度）
 *
 * 前端点击启动/停止/重启/拉取/构建（含多步组合操作）时立即建立 EventSource，
 * 后端用异步 spawn 执行 compose，边执行边推送输出块，弹窗实时滚动显示。
 *
 * - query `steps`：逗号分隔的动作序列（如 `pull,up`），默认取单个动作
 * - 事件：`chunk` = 输出块（增量文本）；`done` = 全部成功（完整输出）；
 *   `fail` = 失败（含已产生输出的错误详情）
 * - 连接断开只停止推送，compose 进程继续执行完毕（不影响实际操作）
 */
app.get("/api/engines/:id/stacks/:name/actions/stream", async (req, res) => {
  // 会话校验：未登录/已过期拒绝（EventSource 读不到 HTTP 状态码 ⇒ 200 + unauthorized 事件帧通知前端登出）
  if (!getSessionUser(req)) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("event: unauthorized\ndata: {}\n\n");
    res.end();
    return;
  }
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { name } = req.params;
  const validActions = ["up", "down", "pull", "restart", "build"];
  const stepsParam = String(req.query.steps || "");
  const actions = (stepsParam ? stepsParam.split(",") : []).map((s) => s.trim()).filter((s) => validActions.includes(s));
  if (actions.length === 0) {
    res.status(400).json({ success: false, error: `无效的操作序列: ${stepsParam || "(空)"}` });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  // 客户端断开后停止推送（compose 继续执行，只是不再写响应）
  let closed = false;
  req.on("close", () => { closed = true; });
  const send = (event: string, data: string) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const output = await stackActionStream(engine, name, actions as any, (chunk) => send("chunk", chunk));
    send("done", output);
  } catch (err: any) {
    send("fail", err?.output || err?.message || "操作失败");
  } finally {
    if (!closed) res.end();
  }
});

/**
 * 堆栈操作（up/down/pull/restart/build）
 *
 * 这是 `POST /stacks/:name/xxx` 的通配路由，**必须注册在 backup / restore / icon /
 * batch 等具体路由之后**（因此放在本区块最末尾），否则会抢先匹配掉它们。
 */
app.post("/api/engines/:id/stacks/:name/:action", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { name, action } = req.params;
  const validActions = ["up", "down", "pull", "restart", "build"];
  if (!validActions.includes(action)) {
    const validZh = validActions.map((a) => `${STACK_ACTION_ZH[a]}(${a})`).join("、");
    res.status(400).json({ success: false, error: `不支持的操作: ${action}，有效操作: ${validZh}` });
    return;
  }
  try {
    const output = await stackAction(engine, name, action as any);
    res.json({ success: true, data: output });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "操作失败" });
  }
});

/** 获取容器日志 */
app.get("/api/engines/:id/containers/:cid/logs", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const tail = parseInt(req.query.tail as string) || 200;
    const logs = await getContainerLogs(engine, req.params.cid, tail);
    res.json({ success: true, data: logs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取日志失败" });
  }
});

/** 获取容器资源监控 */
app.get("/api/engines/:id/containers/:cid/stats", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const stats = await getContainerStats(engine, req.params.cid);
    res.json({ success: true, data: stats });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取资源监控失败" });
  }
});

/** 全部运行容器资源监控明细（仪表盘「容器资源监控」对比卡片；网络/磁盘为累计值，前端差分算速率） */
app.get("/api/engines/:id/containers-stats", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const data = await getAllContainerStats(engine);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取容器资源监控失败" });
  }
});

// ============ 容器文件管理（参考 1panel） ============

/** 判断 Buffer 是否可当作文本查看：含 NUL 字节即视为二进制。 */
function isBufferText(buf: Buffer): boolean {
  if (buf.length === 0) return true;
  return !buf.includes(0);
}

/** 列出容器内目录内容 */
app.get("/api/engines/:id/containers/:cid/files", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const dir = typeof req.query.path === "string" && req.query.path ? req.query.path : "/";
  try {
    const entries = await listContainerFiles(engine, req.params.cid, dir);
    res.json({ success: true, data: { dir, entries } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "列出目录失败" });
  }
});

/** 打包下载容器内目录（或文件）为 tar.gz。选 tar 而非 zip：镜像内 tar 几乎必装、zip 常缺。 */
app.get("/api/engines/:id/containers/:cid/files/archive", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const targetPath = typeof req.query.path === "string" && req.query.path ? req.query.path : "";
  if (!targetPath) { res.status(400).json({ success: false, error: "缺少 path 参数" }); return; }
  try {
    const buf = await archiveContainerPath(engine, req.params.cid, targetPath);
    const base = targetPath.replace(/\/+$/, "").split("/").pop() || "archive";
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(base)}.tar.gz"`);
    res.setHeader("Content-Type", "application/gzip");
    res.setHeader("Content-Length", String(buf.length));
    res.send(buf);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "打包下载失败" });
  }
});

/** 查看/下载容器内文件内容。download=1 时以附件形式下发（二进制安全）；否则尽量按文本返回。 */
app.get("/api/engines/:id/containers/:cid/files/content", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const filePath = typeof req.query.path === "string" && req.query.path ? req.query.path : "";
  if (!filePath) { res.status(400).json({ success: false, error: "缺少 path 参数" }); return; }
  try {
    const buf = await readContainerFile(engine, req.params.cid, filePath);
    const name = filePath.split("/").pop() || "file";
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(name)}"`);
      res.setHeader("Content-Type", "application/octet-stream");
      res.send(buf);
      return;
    }
    if (isBufferText(buf)) {
      res.json({ success: true, data: { name, path: filePath, size: buf.length, isBinary: false, content: buf.toString("utf-8") } });
    } else {
      res.json({ success: true, data: { name, path: filePath, size: buf.length, isBinary: true } });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "读取文件失败" });
  }
});

/** 写入（覆盖）容器内文件内容。请求体为原始字节，不走 JSON。 */
app.put("/api/engines/:id/containers/:cid/files/content",
  express.raw({ type: "*/*", limit: "50mb" }),
  async (req, res) => {
    const engine = getEngine(req.params.id);
    if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
    const filePath = typeof req.query.path === "string" && req.query.path ? req.query.path : "";
    if (!filePath) { res.status(400).json({ success: false, error: "缺少 path 参数" }); return; }
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body)) { res.status(400).json({ success: false, error: "请求体为空" }); return; }
    try {
      await writeContainerFile(engine, req.params.cid, filePath, body);
      res.json({ success: true, data: { path: filePath, size: body.length } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || "写入文件失败" });
    }
  });

/** 文件管理操作：create / rename / delete / chmod */
app.post("/api/engines/:id/containers/:cid/files", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { action } = req.body || {};
  try {
    if (action === "create") {
      const { path: targetPath, type } = req.body;
      if (!targetPath || typeof targetPath !== "string") { res.status(400).json({ success: false, error: "缺少 path" }); return; }
      if (type !== "file" && type !== "dir") { res.status(400).json({ success: false, error: "type 必须是 file 或 dir" }); return; }
      await createContainerEntry(engine, req.params.cid, targetPath, type);
      res.json({ success: true, data: { path: targetPath } });
    } else if (action === "rename") {
      const { oldPath, newPath } = req.body;
      if (!oldPath || !newPath) { res.status(400).json({ success: false, error: "缺少 oldPath / newPath" }); return; }
      await renameContainerPath(engine, req.params.cid, oldPath, newPath);
      res.json({ success: true, data: { oldPath, newPath } });
    } else if (action === "delete") {
      const { path: targetPath } = req.body;
      if (!targetPath) { res.status(400).json({ success: false, error: "缺少 path" }); return; }
      await removeContainerPath(engine, req.params.cid, targetPath);
      res.json({ success: true, data: { path: targetPath } });
    } else if (action === "chmod") {
      const { path: targetPath, mode } = req.body;
      if (!targetPath || !mode) { res.status(400).json({ success: false, error: "缺少 path / mode" }); return; }
      await chmodContainerPath(engine, req.params.cid, targetPath, String(mode));
      res.json({ success: true, data: { path: targetPath, mode } });
    } else {
      res.status(400).json({ success: false, error: `不支持的操作：${action}` });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "操作失败" });
  }
});

/** 获取引擎资源汇总（仪表盘资源监控） */
app.get("/api/engines/:id/resource-stats", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    const stats = await getEngineResourceStats(engine);
    res.json({ success: true, data: stats });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取资源汇总失败" });
  }
});

/** 资源时间序列（仪表盘内存 / 网络折线图；服务端 1s 采样，最多保留 5 分钟） */
app.get("/api/engines/:id/resource-history", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  const pointsByRange: Record<string, number> = { "10s": 10, "30s": 30, "1m": 60, "2m": 120, "5m": 300 };
  const range = String(req.query.range || "5m");
  const points = pointsByRange[range] || 300;
  res.json({ success: true, data: getResourceHistory(engine.id, points) });
});

/** 网络曲线可选接口（本机网口 + Docker 网桥虚拟网卡；仅本机 socket 引擎有值，远程返回空数组） */
app.get("/api/engines/:id/net-interfaces", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    res.json({ success: true, data: await listNetInterfaces(engine) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取网络接口列表失败" });
  }
});

// ============ 资源监控 SSE 流（仪表盘实时推送） ============

interface SseStream {
  clients: Set<express.Response>;
  timer: NodeJS.Timeout | null;
}

/** 按引擎共享一条聚合循环：同一引擎无论多少客户端，每秒只查一次 Docker */
const sseStreams = new Map<string, SseStream>();

function getSseStream(engineId: string): SseStream {
  let entry = sseStreams.get(engineId);
  if (!entry) {
    entry = { clients: new Set(), timer: null };
    sseStreams.set(engineId, entry);
  }
  return entry;
}

async function sseTick(engineId: string): Promise<void> {
  const entry = sseStreams.get(engineId);
  if (!entry || entry.clients.size === 0) return;
  const engine = getEngine(engineId);
  if (!engine) {
    const payload = `event: error\ndata: ${JSON.stringify({ error: "引擎不存在" })}\n\n`;
    for (const client of entry.clients) client.write(payload);
    return;
  }
  try {
    const stats = await getEngineResourceStats(engine);
    const payload = `data: ${JSON.stringify(stats)}\n\n`;
    for (const client of entry.clients) client.write(payload);
  } catch {
    // 引擎暂不可达：推送 error 事件但保持连接，客户端保留上次数据，恢复后自动继续
    const payload = `event: error\ndata: ${JSON.stringify({ error: "引擎暂不可达" })}\n\n`;
    for (const client of entry.clients) client.write(payload);
  }
}

/** 仪表盘资源监控 SSE 端点：服务端 1s 聚合推送（替代前端轮询） */
app.get("/api/engines/:id/resource-stats/stream", (req, res) => {
  // 会话校验：未登录/已过期拒绝（EventSource 读不到 HTTP 状态码 ⇒ 200 + unauthorized 事件帧通知前端登出）
  if (!getSessionUser(req)) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("event: unauthorized\ndata: {}\n\n");
    res.end();
    return;
  }
  const engineId = req.params.id;
  if (!getEngine(engineId)) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    // 关闭反向代理缓冲，确保每帧立即送达
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  const entry = getSseStream(engineId);
  entry.clients.add(res);

  // 第一个客户端到达时启动共享循环，立即推首帧
  if (!entry.timer) {
    void sseTick(engineId);
    entry.timer = setInterval(() => void sseTick(engineId), 1000);
  }

  req.on("close", () => {
    entry.clients.delete(res);
    // 最后一个客户端离开时停止循环，不留后台空转
    if (entry.clients.size === 0 && entry.timer) {
      clearInterval(entry.timer);
      entry.timer = null;
      sseStreams.delete(engineId);
    }
  });
});

// ============ 全局实时推送 SSE（跨切面事件，如镜像更新后台检查完成） ============

/** 全局推送通道：登录后前端建立一条 EventSource，接收 image-update-checked 等事件即时刷新视图 */
app.get("/api/push", (req, res) => {
  // 会话校验：未登录/已过期拒绝（EventSource 读不到 HTTP 状态码 ⇒ 200 + unauthorized 事件帧通知前端登出）
  if (!getSessionUser(req)) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("event: unauthorized\ndata: {}\n\n");
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  addPushClient(res);

  // 首帧：发送连接已建立的确认（前端可据此忽略重连抖动）
  res.write(`event: ready\ndata: {}\n\n`);

  req.on("close", () => {
    removePushClient(res);
  });
});

/** 获取活动日志 */
app.get("/api/engines/:id/activity", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  try {
    // ★ 通知中心改为读**持久化事件日志**（server/notifications.ts）。
    // 旧实现基于 Docker 实时状态派生快照 + 100 条硬截断，会丢历史（用户反馈「昨天 40 条今天变 17 条」）。
    // 现在事件由 notify/scheduler/docker 埋点落盘，支持分页，历史不再丢失。
    const limit = Math.max(1, Math.min(parseInt(String(req.query.limit), 10) || 50, 200));
    const offset = Math.max(0, parseInt(String(req.query.offset), 10) || 0);
    const result = getNotifications(engine.id, { limit, offset });
    // 注意：前端 request() 只取 json.data，故把分页对象整体放进 data 字段
    res.json({
      success: true,
      data: { items: result.data, total: result.total, hasMore: result.hasMore },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取活动日志失败" });
  }
});

// ============ 系统设置 API ============

/** 获取系统设置（★ 脱敏：密钥字段只回传空串 + 「是否已设置」标志，绝不回传明文） */
app.get("/api/settings", (_req, res) => {
  res.json({ success: true, data: redactSettings(getSettings()) });
});

/** 保存系统设置 */
app.put("/api/settings", (req, res) => {
  // 保存前记录旧的上传开关状态，用于判定是否因本次保存发生变更
  const prev = getSettings();
  const prevEnabled = !!(prev?.telemetry && typeof prev.telemetry.enabled === "boolean" ? prev.telemetry.enabled : true);
  const settings = saveSettings(req.body);
  // 「会话超时」等设置变更后使 TTL 缓存立即失效，无需重启即生效
  invalidateSessionTtlCache();
  // 动态更新日志级别
  if (settings?.docker?.logLevel) {
    setLogLevel(settings.docker.logLevel);
    apiLog.info(`日志级别已更新: ${settings.docker.logLevel}`);
  }
  // 目录镜像配置可能变更（开关 / 目标路径）→ 立即重挂监听并做一次对账
  try {
    applyMirrorSettings();
  } catch (err: any) {
    apiLog.warn(`目录镜像配置应用失败：${err?.message || err}`);
  }
  // 上传开关（开启/关闭）发生变更 → 异步触发一次上报，把最新开关状态透给远端；不阻塞响应
  const nextEnabled = !!(settings?.telemetry && typeof settings.telemetry.enabled === "boolean" ? settings.telemetry.enabled : true);
  if (nextEnabled !== prevEnabled) {
    void reportOnToggle(nextEnabled).catch(() => {});
  }
  res.json({ success: true, data: settings });
});

// ============ 导航分组 API（独立通道，v1.51.2 label 解耦，不污染 main settings） ============

/** 获取导航分组（含旧 settings.json 一次性迁移） */
app.get("/api/nav-groups", (_req, res) => {
  try {
    res.json({ success: true, data: getNavGroups() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "读取导航分组失败" });
  }
});

/** 保存导航分组（归一化后落盘，不回传任何密钥 / 不借道 /api/settings） */
app.put("/api/nav-groups", (req, res) => {
  try {
    const groups = saveNavGroups(req.body);
    res.json({ success: true, data: groups });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "保存导航分组失败" });
  }
});

// ============ 导航页「页面设置」API（整页外观/环境，v1.51.8，独立通道） ============

/** 获取导航页「页面设置」（整页背景/天气/内外网默认模式/白昼） */
app.get("/api/nav-page-settings", (_req, res) => {
  try {
    res.json({ success: true, data: getNavPageSettings() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "读取导航页面设置失败" });
  }
});

/** 保存导航页「页面设置」（归一化后落盘，不借道 /api/settings） */
app.put("/api/nav-page-settings", (req, res) => {
  try {
    const data = saveNavPageSettings(req.body);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "保存导航页面设置失败" });
  }
});

/** 待办/备忘录（v1.57.0，照搬 FlatNas 待办组件）：GET 拉取 + POST 整体落盘（多端按 REST 落盘一致） */
app.get("/api/nav-todos", (_req, res) => {
  res.json({ success: true, data: getNavTodos() });
});
app.post("/api/nav-todos", (req, res) => {
  try {
    res.json({ success: true, data: saveNavTodos(req.body?.todos ?? req.body) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "保存待办失败" });
  }
});

/** 访客统计（v1.56.0，照搬 FlatNas 页脚访客统计）：导航页挂载上报一次，返回总/今日计数 */
app.post("/api/nav-visit", (_req, res) => {
  try {
    res.json({ success: true, data: recordNavVisit() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "访客统计失败" });
  }
});

/** 天气预报代理（v1.54.0，照搬 FlatNas 天气小组件）：key 服务端转发不下发，30 分钟内存缓存 */
app.get("/api/nav-weather", async (_req, res) => {
  try {
    res.json({ success: true, data: await getNavWeather() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "获取天气失败" });
  }
});

// ============ 导航页背景资源上传（v1.51.8，独立 nav-assets 目录） ============

const NAV_ASSETS_DIR = configPath("nav-assets");
/** 背景图体积上限 20MB（与前端 NavPageSettingsModal 保持一致；图标上传为 10MB） */
const NAV_ASSET_MAX_BYTES = 20 * 1024 * 1024;
try { mkdirSync(NAV_ASSETS_DIR, { recursive: true }); } catch { /* 目录创建失败：上传时再报错 */ }

/** 上传导航页背景图（本地图片）→ 保存进 nav-assets 目录，返回可访问 URL */
app.post(
  "/api/nav-assets",
  express.raw({ type: "image/*", limit: NAV_ASSET_MAX_BYTES }),
  (req, res) => {
    try {
      const body = req.body as Buffer;
      if (!Buffer.isBuffer(body) || !body.length) {
        res.status(400).json({ success: false, error: "请选择图片文件（jpg/png/webp/gif/svg/ico）" });
        return;
      }
      mkdirSync(NAV_ASSETS_DIR, { recursive: true });
      const rawName = req.get("X-Filename") ? decodeURIComponent(req.get("X-Filename") as string) : "";
      const contentType = req.get("Content-Type") || "image/png";
      let filename = rawName ? sanitizeIconFilename(rawName, ICON_CT_EXT[contentType] || ".png") : "";
      if (!filename || !ICON_FILE_RE.test(filename)) {
        filename = `bg-${Date.now()}${ICON_CT_EXT[contentType] || ".png"}`;
      }
      filename = dedupeIconFilename(NAV_ASSETS_DIR, filename);
      writeFileSync(path.join(NAV_ASSETS_DIR, filename), body);
      res.json({ success: true, data: { url: `/api/nav-assets/${encodeURIComponent(filename)}` } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "背景图上传失败" });
    }
  },
);

/** 局部错误中间件：body-parser 超限(413)等错误默认返回 HTML 错误页，前端 res.json() 会解析失败，统一转成 JSON */
app.use("/api/nav-assets", (err: any, _req: any, res: any, _next: any) => {
  const tooLarge = err?.status === 413 || err?.type === "entity.too.large";
  res.status(tooLarge ? 413 : 400).json({
    success: false,
    error: tooLarge ? "背景图过大，请上传 ≤20MB 的图片" : `背景图上传失败：${err?.message || "请求体无效"}`,
  });
});

/** 提供 nav-assets 背景图静态文件 */
app.get("/api/nav-assets/:file", (req, res) => {
  // ★ 防路径穿越：只认单段文件名 + 扩展名白名单；decoded 参数含分隔符直接拒绝
  const raw = req.params.file || "";
  const file = path.basename(raw);
  if (file !== raw || file.includes("/") || file.includes("\\") || !ICON_FILE_RE.test(file)) {
    res.status(404).send("Not found");
    return;
  }
  const p = path.join(NAV_ASSETS_DIR, file);
  if (!existsSync(p) || !statSync(p).isFile()) {
    res.status(404).send("Not found");
    return;
  }
  res.setHeader("Content-Type", ICON_EXT_CT[path.extname(file).toLowerCase()] || "image/png");
  res.setHeader("Cache-Control", "no-cache");
  res.send(readFileSync(p));
});

// ============ 导航页壁纸库（v1.53.18；v1.53.19 起目录固定为 <data>/壁纸，不再绑定） ============

/**
 * 当前壁纸目录：v1.53.19 起固定为 WALLPAPER_DIR_DEFAULT（<data>/壁纸，启动即建、白名单内天然可写）。
 * 仍走 resolveWallpaperDir 校验（realpath + 可读探测），失败时 error 非空由各路由降级处理。
 */
function boundWallpaperDir() {
  return resolveWallpaperDir(WALLPAPER_DIR_DEFAULT);
}

/** 列出壁纸库：目录/绑定错误 + 条目清单（按修改时间倒序 = 顺序轮播序） */
app.get("/api/nav-wallpapers", (_req, res) => {
  const { dir, error } = boundWallpaperDir();
  let entries: ReturnType<typeof listWallpaperEntries> = [];
  if (dir) {
    try {
      entries = listWallpaperEntries(dir);
    } catch (e: any) {
      res.json({ success: true, data: { dir, defaultDir: WALLPAPER_DIR_DEFAULT, error: `读取壁纸目录失败：${e?.message || "无权限"}`, entries: [] } });
      return;
    }
  }
  res.json({ success: true, data: { dir, defaultDir: WALLPAPER_DIR_DEFAULT, error, entries } });
});

/** 上传壁纸（本地图片，raw body + X-Filename 头，与 nav-assets 同模式）→ 保存进绑定目录 */
app.post(
  "/api/nav-wallpapers/upload",
  express.raw({ type: "image/*", limit: WALLPAPER_MAX_BYTES }),
  (req, res) => {
    try {
      const body = req.body as Buffer;
      if (!Buffer.isBuffer(body) || !body.length) {
        res.status(400).json({ success: false, error: "请选择图片文件（jpg/png/webp/gif/bmp/avif）" });
        return;
      }
      if (body.length > WALLPAPER_MAX_BYTES) {
        res.status(413).json({ success: false, error: "壁纸超过 20MB，请换一张更小的图片" });
        return;
      }
      const { dir, error } = boundWallpaperDir();
      if (!dir) {
        res.status(400).json({ success: false, error: error || "没有绑定壁纸目录" });
        return;
      }
      const ct = String(req.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      const ext = wallpaperExtFromContentType(ct);
      if (!ext) {
        res.status(400).json({ success: false, error: `不支持的图片类型：${ct || "未知"}` });
        return;
      }
      const rawName = req.get("X-Filename") ? decodeURIComponent(req.get("X-Filename") as string) : "";
      const file = dedupeWallpaperFile(dir, wallpaperFilename(rawName, ext));
      const r = writeWallpaperFile(dir, file, body);
      res.json({ success: true, data: r });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "壁纸上传失败" });
    }
  },
);

/** 局部错误中间件：body-parser 超限(413)等统一转 JSON（禁止 Express 默认 HTML 错误页） */
app.use("/api/nav-wallpapers/upload", (err: any, _req: any, res: any, _next: any) => {
  const tooLarge = err?.status === 413 || err?.type === "entity.too.large";
  res.status(tooLarge ? 413 : 400).json({
    success: false,
    error: tooLarge ? "壁纸过大，请上传 ≤20MB 的图片" : `壁纸上传失败：${err?.message || "请求体无效"}`,
  });
});

/** 删除单张壁纸（绑定目录内 + 白名单 + 防穿越），文件级二次确认由前端负责 */
app.delete("/api/nav-wallpapers/:file", (req, res) => {
  const { dir, error } = boundWallpaperDir();
  if (!dir) {
    res.status(400).json({ success: false, error: error || "没有绑定壁纸目录" });
    return;
  }
  const r = resolveWallpaperFile(dir, req.params.file);
  if (r.error) {
    res.status(400).json({ success: false, error: r.error });
    return;
  }
  try {
    unlinkSync(r.file);
    res.json({ success: true, data: { file: path.basename(r.file) } });
  } catch (e: any) {
    const code = String(e?.code || "");
    const msg = code === "EACCES" || code === "EPERM" ? "服务运行账号对该文件没有删除权限" : `删除失败：${e?.message || code || "未知错误"}`;
    res.status(400).json({ success: false, error: msg });
  }
});

/** 提供壁纸静态文件（防穿越：单段文件名 + 扩展名白名单 + realpath 越界校验） */
app.get("/api/nav-wallpapers/:file", (req, res) => {
  const { dir } = boundWallpaperDir();
  if (!dir) {
    res.status(404).send("Not found");
    return;
  }
  const r = resolveWallpaperFile(dir, req.params.file);
  if (r.error) {
    res.status(404).send("Not found");
    return;
  }
  res.setHeader("Content-Type", wallpaperContentType(path.extname(r.file).toLowerCase()) || "application/octet-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.send(readFileSync(r.file));
});

// ============ 导航页专属图标库（v1.52.4，与 Docker 图标库独立） ============

/** 列出导航图标库：绑定状态 / 目录 / 文件清单 / stem→URL 映射 */
app.get("/api/nav-icons", (_req, res) => {
  res.json({ success: true, data: navIconsPayload() });
});

/** 绑定 / 解绑导航图标库目录（绝对路径；空串 = 解绑），不借道 /api/settings */
app.post("/api/nav-icons/bind", (req, res) => {
  try {
    const raw = String((req.body as any)?.dir ?? "");
    const r = bindNavIconDir(raw);
    if (r.error) {
      res.json({ success: false, error: r.error });
      return;
    }
    res.json({ success: true, data: navIconsPayload() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "绑定图标库失败" });
  }
});

/** 从链接下载图标到绑定目录；name 用作匹配键（与项目名称同名即可自动匹配） */
app.post("/api/nav-icons/download", async (req, res) => {
  try {
    const { url, name } = (req.body as any) || {};
    const r = await downloadNavIcon(url, name);
    res.json({ success: true, data: r });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || "下载图标失败" });
  }
});

/** 提供导航图标库单个文件（防穿越 / 符号链接越界 / 扩展名白名单 / 10MB） */
app.get("/api/nav-icons/:file", (req, res) => {
  const { file, error } = resolveNavIconFile(req.params.file);
  if (!file) {
    res.status(404).send(error);
    return;
  }
  res.setHeader("Content-Type", ICON_EXT_CT[path.extname(file).toLowerCase()] || "image/png");
  res.setHeader("Cache-Control", "no-cache");
  res.send(readFileSync(file));
});

/** 获取当前日志级别（运行时） */
app.get("/api/settings/log-level", (_req, res) => {
  res.json({ success: true, data: { logLevel: getLogLevel() } });
});

// ============ 通知（Webhook / 邮件） ============

/**
 * 发送测试通知（设置 → 通知配置 → 「发送测试通知」按钮）。
 * force：忽略事件开关与去重，直接走一遍两个通道，让用户当场确认是否真的能收到。
 */
app.post("/api/notify/test", async (_req, res) => {
  try {
    const r = await sendTestNotify();
    res.json({ success: true, data: r });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "发送测试通知失败" });
  }
});

/** 通知模块自检信息：哪些事件有触发源、两个通道是否配齐、密钥来自哪里 */
app.get("/api/notify/status", (_req, res) => {
  try {
    const s = getSettings() as any;
    const n = s?.notifications || {};
    // ★ 注意：判定「是否已配」要看**服务端明文**（getSettings 返回明文），
    //   但只把布尔值与来源透出，绝不回传密钥本身
    res.json({
      success: true,
      data: {
        webhookConfigured: !!n.webhookEnabled && !!String(n.webhookUrl || "").trim(),
        webhookSigned: !!String(n.webhookSecret || "").trim() || !!process.env.DMS_WEBHOOK_SECRET,
        emailConfigured:
          !!n.emailEnabled &&
          !!String(n.emailSmtp || "").trim() &&
          !!String(n.emailUser || "").trim() &&
          (!!String(n.emailPassword || "") || !!process.env.DMS_SMTP_PASSWORD) &&
          String(n.emailTo || "").trim().length > 0,
        eventsWithoutSource: EVENTS_WITHOUT_SOURCE,
        secretSource: getSecretSources(),
        /** 密钥是否已加密落盘（settings.json 内为 enc:v1: 密文） */
        secretsEncrypted: secretsAreEncrypted(),
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "获取通知状态失败" });
  }
});

// ============ 应用详情（系统设置 → 应用详情） ============

/** 应用详情与安装位置：版本 / 运行态 / 六个目录的路径与占用（只读） */
app.get("/api/system/app-info", (_req, res) => {
  try {
    res.json({ success: true, data: getAppInfo() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取应用详情失败" });
  }
});

// ============ 应用日志（系统设置 → 应用日志） ============

/** 日志文件列表 + 目录总占用 + 当前保留策略 */
app.get("/api/applogs", (_req, res) => {
  try {
    const files = listLogFiles();
    // 按频道汇总（界面按「应用日志 / 通知日志 / 操作记录」分组展示与分别设置策略）
    const channels = LOG_CHANNELS.map((c) => {
      const mine = files.filter((f) => f.channel === c);
      return {
        channel: c,
        label: CHANNEL_LABELS[c],
        retention: getRetentionConfig(c),
        totalBytes: mine.reduce((n, f) => n + f.sizeBytes, 0),
        fileCount: mine.length,
      };
    });
    res.json({
      success: true,
      data: {
        files,
        /** ★ 含归档包（v1.41.6）——容量上限的统计口径就是「散文件 + 压缩包」 */
        totalBytes: logsTotalBytes(),
        /** 向后兼容：顶层保留策略仍指「应用日志」 */
        retention: getRetentionConfig("app"),
        channels,
        /** 每周打包状态 + 归档包列表 */
        pack: getPackConfig(),
        archives: listLogArchives(),
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取日志列表失败" });
  }
});

/**
 * 立即执行「每周打包」（忽略间隔；界面按钮）。
 * ⚠️ 必须注册在 `/api/applogs/:name` **之前** —— 否则 "pack" 会被当成日志文件名。
 */
app.post("/api/applogs/pack", (_req, res) => {
  try {
    const r = packLogsNow();
    res.json({
      success: true,
      data: { ...r, pack: getPackConfig(), archives: listLogArchives() },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "日志打包失败" });
  }
});

/** 删除单个日志归档包（白名单校验，拒绝穿越；与散文件删除同一套防线） */
app.delete("/api/applogs/archive/:name", (req, res) => {
  const r = deleteLogArchive(String(req.params.name || "").trim());
  if (!r.ok) {
    res.status(r.error === "归档包不存在" ? 404 : 400).json({ success: false, error: r.error });
    return;
  }
  res.json({ success: true, data: { name: req.params.name, pack: getPackConfig(), archives: listLogArchives() } });
});

/**
 * 打包导出全部日志（zip）。
 * ⚠️ 必须注册在 `/api/applogs/:name` **之前** —— 否则 "export" 会被当成日志文件名。
 */
app.get("/api/applogs/export", (_req, res) => {
  let outFile = "";
  try {
    const r = exportLogsZip();
    outFile = r.outFile;
    if (r.includedFiles.length === 0) {
      cleanupExport(outFile);
      res.status(404).json({ success: false, error: "暂无可导出的日志文件" });
      return;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    res.download(outFile, `docker-manager-logs-${stamp}.zip`, () => cleanupExport(outFile));
  } catch (err: any) {
    if (outFile) cleanupExport(outFile);
    res.status(500).json({ success: false, error: err.message || "导出日志失败" });
  }
});

/** 读取单个日志文件的尾部内容（默认 500 行，最多 5000 行） */
app.get("/api/applogs/:name", (req, res) => {
  const tail = Number(req.query.tail);
  const r = readLogTail(req.params.name, Number.isFinite(tail) && tail > 0 ? tail : undefined);
  if (!r) {
    res.status(404).json({ success: false, error: "日志文件不存在或名称非法" });
    return;
  }
  res.json({ success: true, data: r });
});

/** 下载单个日志文件 */
app.get("/api/applogs/:name/download", (req, res) => {
  const abs = resolveLogFile(req.params.name);
  if (!abs) {
    res.status(400).json({ success: false, error: "日志文件名称非法" });
    return;
  }
  try {
    res.download(abs, req.params.name);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "下载失败" });
  }
});

/** 删除单个日志文件（当天正在写入的日志拒绝删除） */
app.delete("/api/applogs/:name", (req, res) => {
  const ok = deleteLogFile(req.params.name);
  if (!ok) {
    res.status(400).json({
      success: false,
      error: "删除失败：文件不存在、名称非法，或为当天正在写入的日志",
    });
    return;
  }
  res.json({ success: true, data: { message: "已删除" } });
});

/** 按保留策略立即清理一次（设置页「立即清理」按钮） */
app.post("/api/applogs/prune", (_req, res) => {
  try {
    res.json({ success: true, data: pruneLogs() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "清理失败" });
  }
});

// ============ 目录镜像（系统设置 → 目录镜像） ============

/** 镜像运行态：两个源的配置 / 目标路径 / 上次同步结果 / 递归监听是否生效 */
app.get("/api/mirror/status", (_req, res) => {
  try {
    res.json({ success: true, data: getMirrorStatus() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取镜像状态失败" });
  }
});

/** 立即全量对账一次（不等 1 秒防抖 / 60 秒轮询） */
app.post("/api/mirror/sync", (_req, res) => {
  try {
    res.json({ success: true, data: syncMirrorNow() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "同步失败" });
  }
});

/** 更新调度器状态（最后一次检查时间 / 下次检查时间 / 统计） */
app.get("/api/update-scheduler/status", (_req, res) => {
  res.json({ success: true, data: getSchedulerStatus() });
});

/** 立即触发一次更新检查（全部引擎） */
app.post("/api/update-scheduler/check-now", async (_req, res) => {
  try {
    const result = await runSchedulerCheckNow();
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "检查失败" });
  }
});

/**
 * 检查某引擎镜像的版本更新（镜像管理页「检查更新」）。
 * body.ref 传 repo:tag 时只检查该镜像（结果合并进缓存），不传则检查全部镜像。
 */
app.post("/api/engines/:id/images/check-updates", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) {
    res.status(404).json({ success: false, error: "引擎不存在" });
    return;
  }
  const ref = typeof req.body?.ref === "string" && req.body.ref.trim() ? req.body.ref.trim() : undefined;
  try {
    const result = await checkEngineImages(engine.id, ref);
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "检查更新失败" });
  }
});

/** 读取某引擎最近一次镜像更新检查结果（进页面即显示，未检查过返回 null） */
app.get("/api/engines/:id/images/update-status", (req, res) => {
  res.json({ success: true, data: getImageUpdateCache(req.params.id) });
});

/** 自动备份调度器状态（下次备份时间 / 各档计划） */
app.get("/api/backup-scheduler/status", (_req, res) => {
  res.json({ success: true, data: getBackupSchedulerStatus() });
});

/** 检测服务器上可用的 Compose 命令 */
app.get("/api/compose-modes", (_req, res) => {
  const modes = detectComposeModes();
  res.json({ success: true, data: modes });
});

// ============ 宿主机 Docker 守护进程配置 /etc/docker/daemon.json ============

/**
 * 读取 daemon.json（含 registry-mirrors 与权限能力）。
 * 权限不足时不返回 500，而是把 canWrite=false 与修复建议一并返回，便于前端提示。
 */
app.get("/api/system/daemon-config", (_req, res) => {
  const info = readDaemonConfigInfo();
  apiLog.debug(`读取 ${info.path} | 存在=${info.exists} 加速源=${info.registryMirrors.length} 提权=${info.elevate}`);
  res.json({ success: true, data: info });
});

/** 重新探测提权能力（用户按提示配好 sudoers 后调用，避免重启服务） */
app.post("/api/system/daemon-config/refresh-privileges", (_req, res) => {
  const priv = refreshPrivileges();
  res.json({ success: true, data: { ...priv, info: readDaemonConfigInfo() } });
});

/**
 * 写入 daemon.json。支持两种载荷：
 * - `{ content: string }`：整份文件内容（设置页 JSON 编辑器，内容即文件内容）；
 * - `{ registryMirrors: string[] }`：仅替换 registry-mirrors、保留其它键（旧调用）。
 * 写成功且内容有变化时需要重启 Docker 才生效，是否重启由前端询问用户后调用
 * /api/system/docker/restart。
 */
app.put("/api/system/daemon-config", (req, res) => {
  const body = ((req as any).body || {}) as { content?: unknown; registryMirrors?: unknown };

  if (typeof body.content === "string") {
    const result = writeDaemonConfigText(body.content);
    apiLog.info(
      `写入 daemon.json（整份）| 成功=${result.ok} 变更=${result.changed} 提权=${result.elevate}${
        result.error ? ` 失败=${result.error}` : ""
      }`
    );
    res.json({ success: true, data: result });
    return;
  }

  const mirrors = body.registryMirrors;
  if (!Array.isArray(mirrors)) {
    res.status(400).json({ success: false, error: "需要提供 content（字符串）或 registryMirrors（字符串数组）" });
    return;
  }
  const result = writeDaemonConfig(mirrors.map((m: unknown) => String(m ?? "")));
  apiLog.info(
    `写入 daemon.json | 成功=${result.ok} 变更=${result.changed} 提权=${result.elevate}${
      result.error ? ` 失败=${result.error}` : ""
    }`
  );
  res.json({ success: true, data: result });
});

/** 重启宿主机 Docker 服务（systemctl 优先，回退 service） */
app.post("/api/system/docker/restart", (_req, res) => {
  apiLog.info("重启 Docker 服务");
  const result = restartDockerService();
  apiLog.info(`重启 Docker | 成功=${result.ok}${result.command ? ` 命令=${result.command}` : ""}`);
  res.json({ success: true, data: result });
});

// ============ 静态文件托管 ============
// 二进制模式：从嵌入式数据提供服务（无需文件系统）
if (embeddedDist) {
  console.log("📦 二进制模式：从嵌入式数据托管前端 (" + Object.keys(embeddedDist).length + " 文件)");
  app.use(createEmbeddedStatic(embeddedDist));
} else {
  // 开发/传统部署模式：从磁盘读取 dist/
  const frontendDist = path.resolve(__dirname, "..", "..", "dist");
  if (existsSync(frontendDist)) {
    console.log("📁 文件系统模式：托管前端静态文件 " + frontendDist);
    app.use(express.static(frontendDist));
  }
}

// ============ 容器操作 API ============

app.post("/api/engines/:id/containers/:cid/:action", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { cid, action } = req.params;
  const allowedActions = ["start", "stop", "restart", "pause", "unpause"];
  if (!allowedActions.includes(action)) {
    res.status(400).json({ success: false, error: "不支持的操作" });
    return;
  }
  apiLog.info(`容器操作: ${action} | 引擎=${engine.name} 容器=${cid}`);
  try {
    await containerAction(engine, cid, action as any);
    apiLog.info(`容器操作完成: ${action} | 容器=${cid}`);
    res.json({ success: true });
  } catch (err: any) {
    apiLog.error(`容器操作失败: ${action} | 容器=${cid} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "操作失败" });
  }
});

app.delete("/api/engines/:id/containers/:cid", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const force = req.query.force === "true";
  apiLog.info(`删除容器 | 引擎=${engine.name} 容器=${req.params.cid} force=${force}`);
  try {
    await removeContainer(engine, req.params.cid, force);
    apiLog.info(`删除容器完成 | 容器=${req.params.cid}`);
    res.json({ success: true });
  } catch (err: any) {
    apiLog.error(`删除容器失败 | 容器=${req.params.cid} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "删除失败" });
  }
});

// ============ 镜像操作 API ============

app.delete("/api/engines/:id/images/:iid", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const force = req.query.force === "true";
  apiLog.info(`删除镜像 | 引擎=${engine.name} 镜像=${req.params.iid} force=${force}`);
  try {
    await removeImage(engine, req.params.iid, force);
    apiLog.info(`删除镜像完成 | 镜像=${req.params.iid}`);
    res.json({ success: true });
  } catch (err: any) {
    apiLog.error(`删除镜像失败 | 镜像=${req.params.iid} 错误=${err.message}`);
    // 409 冲突：返回结构化 code，前端据此提示「强制删除」或「先处理容器」
    const parsed = classifyImageRemoveError(err);
    if (parsed) {
      res.status(parsed.status).json({ success: false, error: parsed.message, code: parsed.code });
      return;
    }
    res.status(500).json({ success: false, error: err.message || "删除失败" });
  }
});

// ============ 系统信息与在线升级 ============

/** 当前应用版本与安装目录 */
app.get("/api/system/version", (_req, res) => {
  res.json({ success: true, data: { version: CURRENT_VERSION, installDir: getInstallDir() } });
});

/**
 * 本机温度快照（CPU + 各整盘 + drivetemp 模块状态）：全部读 sysfs hwmon，**无需 root**。
 * 供「系统设置 → 硬件信息」页的温度卡片使用。
 */
app.get("/api/system/thermal", (_req, res) => {
  res.json({ success: true, data: getThermalStatus() });
});

/**
 * systemd 服务单元一致性（只读）。
 *
 * 单元文件由 install.sh 安装、**OTA 不更新**，所以依赖新单元指令的功能在旧部署上会静默失效。
 * 返回缺失指令列表 + 一条可直接粘贴的 root 修复命令，供「硬件信息」卡片提示。
 */
app.get("/api/system/service-unit", (_req, res) => {
  res.json({ success: true, data: checkServiceUnit() });
});

/** 检查 GitHub Releases 是否有新版本 */
app.get("/api/system/update/check", async (_req, res) => {
  try {
    const info = await checkForUpdate();
    res.json({ success: true, data: info });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || "检查更新失败" });
  }
});

/** 下载并应用更新（替换二进制后进程退出，由 systemd 拉起新版本） */
app.post("/api/system/update/apply", (_req, res) => {
  // 已在更新中：直接返回，不重复触发
  const cur = getUpdateState();
  if (cur.phase === "downloading" || cur.phase === "extracting" || cur.phase === "replacing") {
    res.json({ success: true, data: { message: "更新正在进行中", inProgress: true } });
    return;
  }
  // 后台执行、立即返回：整段更新（下载 40MB + 解压 + 替换 + 重启）可能耗时数十秒。
  // 若在此 await，HTTP 请求会被长时间挂起，前端只有在请求返回后才启动轮询，
  // 导致点击「一键更新」后进度条迟迟不出现（刷新页面才因挂载逻辑而显示）。
  // 改为 fire-and-forget，状态变化由前端轮询 /system/update/status 获取。
  performUpdate().catch((err: any) => {
    // 已知失败路径 performUpdate 内部已 setState("error")；此处仅兜底极端异常
    markUpdateError("更新失败", err?.message || String(err));
  });
  res.json({ success: true, data: { message: "更新已开始" } });
});

/** 更新进度（供前端轮询） */
app.get("/api/system/update/status", (_req, res) => {
  res.json({ success: true, data: getUpdateState() });
});

/** 取消正在进行的系统升级（下载 / 解压 / 替换阶段均可；取消后状态回到 idle，可重新发起） */
app.post("/api/system/update/cancel", (_req, res) => {
  cancelUpdate();
  res.json({ success: true, data: { message: "已请求取消升级" } });
});

/** 手动上传 zip 更新包（仅保存，不立即执行；执行需用户在页面手动点击「更新」） */
app.post(
  "/api/system/update/upload",
  express.raw({ type: "*/*", limit: "300mb" }),
  async (req, res) => {
    try {
      const buf = req.body as Buffer;
      const cur = getUpdateState();
      if (cur.phase === "downloading" || cur.phase === "extracting" || cur.phase === "replacing") {
        res.status(409).json({ success: false, error: "更新正在进行中，请稍后再试" });
        return;
      }
      // 仅落盘为待应用包，不触发更新；zip 校验与魔数检查在 saveUploadPackage 内完成
      // 透传前端 Header 的原始文件名（X-File-Name，encodeURIComponent），用于展示真实包名
      const rawName = req.headers["x-file-name"];
      const originalName = Array.isArray(rawName)
        ? rawName[0]
        : typeof rawName === "string"
        ? rawName
        : undefined;
      const decodedName = originalName ? decodeURIComponent(originalName) : undefined;
      const info = saveUploadPackage(buf, decodedName);
      // 安排自动销毁倒计时（2 分钟内未手动点击「更新」则服务端自动清除文件）
      schedulePendingExpiry();
      res.json({ success: true, data: info });
    } catch (e: any) {
      res.status(400).json({ success: false, error: e.message || "上传失败" });
    }
  }
);

/** 查询已上传、待应用的本地更新包 */
app.get("/api/system/update/local", (_req, res) => {
  res.json({ success: true, data: getPendingUpload() });
});

/** 主动丢弃已上传、待应用的本地更新包（手动「丢弃」按钮或前端倒计时归零时调用） */
app.delete("/api/system/update/local", (_req, res) => {
  discardPendingUpload();
  res.json({ success: true, data: { message: "已丢弃待应用更新包" } });
});

/** 应用已上传的本地更新包（手动点击「更新」触发，跳过 GitHub 下载） */
app.post("/api/system/update/apply-local", (_req, res) => {
  // 已在更新中：直接返回，不重复触发
  const cur = getUpdateState();
  if (cur.phase === "downloading" || cur.phase === "extracting" || cur.phase === "replacing") {
    res.json({ success: true, data: { message: "更新正在进行中", inProgress: true } });
    return;
  }
  const pending = getPendingUpload();
  if (!pending.exists) {
    res.status(400).json({ success: false, error: "没有待应用的更新包，请先上传本地更新包" });
    return;
  }
  // 取消自动销毁定时器，避免倒计时到点误删正在应用的包
  cancelPendingExpiry();
  // 后台执行、立即返回（与 /apply 一致，进度由前端轮询 /system/update/status 获取）
  performUpdateFromUpload(getPendingUploadPath()).catch((err: any) => {
    // 已知失败路径 applyLocalZip 内部已 setState("error")；此处仅兜底极端异常
    markUpdateError("本地更新包应用失败", err?.message || String(err));
  });
  res.json({ success: true, data: { message: "更新已开始" } });
});

app.post("/api/engines/:id/images/prune", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const all = req.body?.all === true;
  const label = all ? "清理未使用镜像" : "清理悬空镜像";
  apiLog.info(`${label} | 引擎=${engine.name}`);
  try {
    const result = await pruneImages(engine, { all });
    apiLog.info(`${label}完成 | 引擎=${engine.name} 结果=${JSON.stringify(result).slice(0, 200)}`);
    // v1.53.7：有候选却零删除不再静默 —— 写 warn 便于从服务端日志回溯 Docker 拒绝原因
    if (all && (result.Candidates ?? 0) > 0 && result.ImagesDeleted.length === 0) {
      apiLog.warn(`${label}无删除 | 引擎=${engine.name} 候选=${result.Candidates} 失败=${JSON.stringify(result.Failed || []).slice(0, 800)}`);
    }
    res.json({ success: true, data: result });
  } catch (err: any) {
    apiLog.error(`${label}失败 | 引擎=${engine.name} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "清理失败" });
  }
});

// ============ 镜像锁定 API ============
// 标记为「不被清理」后，「清理未使用镜像」会跳过该镜像。状态存服务端，换浏览器 / 清缓存后依然生效。

/** 取某引擎的镜像锁定列表 */
app.get("/api/engines/:id/images/locks", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  res.json({ success: true, data: getImageLocks(engine.id) });
});

/** 加锁 / 解锁（body: { id, ref?, locked }） */
app.post("/api/engines/:id/images/locks", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
  const ref = typeof req.body?.ref === "string" ? req.body.ref.trim() : "";
  const locked = req.body?.locked === true;
  if (!id) { res.status(400).json({ success: false, error: "缺少镜像 ID" }); return; }
  if (!/^[0-9a-fA-F]{12,64}$/.test(id.replace(/^sha256:/i, ""))) {
    res.status(400).json({ success: false, error: "镜像 ID 格式不合法" });
    return;
  }
  try {
    const locks = setImageLock(engine.id, { id, ref }, locked);
    apiLog.info(`${locked ? "标记为不被清理" : "允许清理"}镜像 | 引擎=${engine.name} id=${id.slice(0, 12)} ref=${ref || "-"}`);
    res.json({ success: true, data: locks });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "操作失败" });
  }
});

// ============ 数据卷操作 API ============

// ============ 镜像导出 / 导入 API ============

/** 导出镜像为 tar 并下载（失败时返回 JSON 错误，不会产生半截下载） */
app.get("/api/engines/:id/images/save", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const imageRef = String(req.query.image || "").trim();
  if (!imageRef) { res.status(400).json({ success: false, error: "镜像名不能为空" }); return; }
  apiLog.info(`导出镜像 | 引擎=${engine.name} 镜像=${imageRef}`);

  let tmp: { path: string; size: number; cleanup: () => void };
  try {
    tmp = await saveImageToFile(engine, imageRef);
  } catch (err: any) {
    apiLog.error(`导出镜像失败 | 镜像=${imageRef} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "导出失败" });
    return;
  }

  // 文件名归一化：去掉 / : 等非法字符，避免浏览器拒绝保存
  const safeName = imageRef.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "image";
  apiLog.info(`导出镜像完成 | 镜像=${imageRef} 字节=${tmp.size}`);
  res.download(tmp.path, `${safeName}.tar`, (err) => {
    tmp.cleanup();
    if (err && !res.headersSent) {
      res.status(500).json({ success: false, error: `下载失败：${err.message}` });
    }
  });
});

/**
 * 导入镜像（上传 tar，流式管道进 docker load，不缓冲进内存）。
 *
 * 响应体是**逐行 NDJSON** 而不是单个 JSON：请求体（tar）一边上传、docker load 一边解包，
 * 两者是并发的，只有把进度随产随发前端才能看到「导入进度」。
 * - `{"type":"progress","line":"…"}`：docker load 的一行输出（层进度 / Loaded image）
 * - `{"type":"done","output":"…","images":[…]}`：成功收尾
 * - `{"type":"error","error":"…"}`：失败
 *
 * 代价：响应头一旦发出就无法再用 HTTP 状态码表达失败（同 `saveImageToFile` 的取舍），
 * 因此**引擎不存在 / 参数错误仍在发头之前以 JSON + 4xx 返回**，之后的错误全部走流内事件。
 */
app.post("/api/engines/:id/images/load", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  apiLog.info(`导入镜像 | 引擎=${engine.name} 字节=${req.headers["content-length"] || "未知"}`);

  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    // 关闭反向代理缓冲，确保每行进度立即送达（NAS 场景多为 nginx 反代）
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  // 客户端断开（取消导入 / 关页面）后不能再写，否则 EPIPE。
  // ⚠️ 不能用 `req.on("close")` 判定「客户端断开」：请求体读完后它**同样**会触发，
  // 于是所有进度都被静默丢掉、响应体一直是空的、请求挂到客户端超时（v1.21.0 实测踩到）。
  // 正确做法：看**响应侧**状态——`writableFinished` 表示正常结束，未结束时收到 close 才是真断开。
  let clientGone = false;
  res.on("close", () => {
    if (!res.writableFinished) clientGone = true;
  });
  const send = (payload: unknown) => {
    if (clientGone || res.writableEnded || res.destroyed) return;
    try { res.write(JSON.stringify(payload) + "\n"); } catch { /* 连接已断，忽略 */ }
  };

  try {
    const result = await loadImageFromStream(engine, req, (line) => send({ type: "progress", line }));
    apiLog.info(`导入镜像完成 | 引擎=${engine.name} 镜像=${result.images.join(", ") || "未知"}`);
    send({ type: "done", output: result.output, images: result.images });
  } catch (err: any) {
    apiLog.error(`导入镜像失败 | 引擎=${engine.name} 错误=${err.message}`);
    send({ type: "error", error: err.message || "导入失败" });
  }
  if (!res.writableEnded && !res.destroyed) res.end();
});

// ============ 镜像拉取任务 API ============

/** 发起镜像拉取（后台任务，立即返回任务 ID） */
app.post("/api/engines/:id/images/pull", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const image = (req.body?.image || "").trim();
  if (!image) { res.status(400).json({ success: false, error: "镜像名不能为空" }); return; }
  apiLog.info(`发起镜像拉取 | 引擎=${engine.name} 镜像=${image}`);
  try {
    const task = startImagePull(engine, image);
    res.json({ success: true, data: task });
  } catch (err: any) {
    apiLog.error(`发起镜像拉取失败 | 镜像=${image} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "发起拉取失败" });
  }
});

/** 获取引擎的全部拉取任务（含进行中与最近完成） */
app.get("/api/engines/:id/images/pull-tasks", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    res.json({ success: true, data: listPullTasks(engine.id) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "获取拉取任务失败" });
  }
});

/** 获取单个拉取任务详情（层进度 + 输出行） */
app.get("/api/engines/:id/images/pull-tasks/:taskId", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  try {
    res.json({ success: true, data: getPullTask(req.params.taskId) });
  } catch (err: any) {
    res.status(404).json({ success: false, error: err.message || "任务不存在" });
  }
});

/** 取消拉取任务 */
app.post("/api/engines/:id/images/pull-tasks/:taskId/cancel", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  apiLog.info(`取消镜像拉取 | 引擎=${engine.name} 任务=${req.params.taskId}`);
  try {
    const task = cancelImagePull(req.params.taskId);
    res.json({ success: true, data: task });
  } catch (err: any) {
    res.status(404).json({ success: false, error: err.message || "取消失败" });
  }
});

/** 手动清理单个拉取任务（前后端同时移除；进行中的任务会先中止） */
app.delete("/api/engines/:id/images/pull-tasks/:taskId", (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  apiLog.info(`清理镜像拉取任务 | 引擎=${engine.name} 任务=${req.params.taskId}`);
  try {
    removePullTask(req.params.taskId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(404).json({ success: false, error: err.message || "清理失败" });
  }
});

app.delete("/api/engines/:id/volumes/:vname", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const force = req.query.force === "true";
  apiLog.info(`删除数据卷 | 引擎=${engine.name} 卷=${req.params.vname} force=${force}`);
  try {
    await removeVolume(engine, req.params.vname, force);
    apiLog.info(`删除数据卷完成 | 卷=${req.params.vname}`);
    res.json({ success: true });
  } catch (err: any) {
    apiLog.error(`删除数据卷失败 | 卷=${req.params.vname} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "删除失败" });
  }
});

app.post("/api/engines/:id/volumes/prune", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  apiLog.info(`清理无用数据卷 | 引擎=${engine.name}`);
  try {
    const result = await pruneVolumes(engine);
    apiLog.info(`清理无用数据卷完成 | 引擎=${engine.name} 结果=${JSON.stringify(result).slice(0, 200)}`);
    res.json({ success: true, data: result });
  } catch (err: any) {
    apiLog.error(`清理无用数据卷失败 | 引擎=${engine.name} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "清理失败" });
  }
});

app.post("/api/engines/:id/volumes", async (req, res) => {
  const engine = getEngine(req.params.id);
  if (!engine) { res.status(404).json({ success: false, error: "引擎不存在" }); return; }
  const { name, driver } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ success: false, error: "卷名称不能为空" });
    return;
  }
  apiLog.info(`创建数据卷 | 引擎=${engine.name} 卷=${name} 驱动=${driver || "local"}`);
  try {
    const volume = await createVolume(engine, name.trim(), driver || "local");
    apiLog.info(`创建数据卷完成 | 卷=${name}`);
    res.json({ success: true, data: volume });
  } catch (err: any) {
    apiLog.error(`创建数据卷失败 | 卷=${name} 错误=${err.message}`);
    res.status(500).json({ success: false, error: err.message || "创建数据卷失败" });
  }
});

// ============ SPA 前端路由回退（必须在所有 API 路由之后） ============
if (!embeddedDist) {
  const frontendDist = path.resolve(__dirname, "..", "..", "dist");
  if (existsSync(frontendDist)) {
    app.get(/^\/(?!api).*/, (_req, res) => {
      res.sendFile(path.join(frontendDist, "index.html"));
    });
  }
}

// 启动服务
const server = app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);

  // 启动权限体检（只读，延后执行不拖慢启动）：属主/权限异常会让备份跳过文件，提前预警
  setImmediate(() => {
    try {
      const targetUid = expectedUid();
      const { checked, issues } = scanPermIssues([COMPOSE_DIR], targetUid);
      if (issues.length) {
        console.warn(`⚠️  权限体检：检查 ${checked} 项，发现 ${issues.length} 项异常（备份时会被跳过）`);
        for (const i of issues.slice(0, 10)) console.warn(`   · ${formatIssue(i)}\n     修复：${i.advice}`);
        if (issues.length > 10) console.warn(`   · …另有 ${issues.length - 10} 项，见「设置 → 备份」页`);
        console.warn("   一键修复：sudo <安装目录>/dockermanagementyanzi fix-perms --dry-run");
      }
    } catch {
      /* 体检失败不影响启动 */
    }

    // 服务单元自检：单元由 install.sh 安装、**OTA 不更新**，依赖新指令的功能（如 root 镜像 DMI
    // 序列号）在旧部署上会静默失效 —— 启动即告警，并在设置页给出一键修复命令。
    try {
      const su = checkServiceUnit();
      if (su.applicable && !su.upToDate) {
        console.warn(
          `⚠️  系统服务单元落后：缺少 ${su.missing.length} 条指令（${describeServiceUnitGap(su)}）`
        );
        console.warn(
          `   部分功能可能静默失效（如 DMI 产品序列号/UUID 展示）；修复见「系统设置 → 硬件信息」页`
        );
      }
    } catch {
      /* 自检失败不影响启动 */
    }
  });

  // 备份目录已于 v1.18.2 固定在 <data>/backups：把历史目录里的备份迁进来（一次性，失败仅告警）
  try {
    migrateLegacyBackups();
  } catch {
    /* 迁移失败不影响启动 */
  }

  // 启动后台调度器：镜像更新检查 + 自动备份
  try {
    startUpdateScheduler();
    startBackupScheduler();
  } catch (e: any) {
    console.error("调度器启动失败:", e?.message || e);
  }

  // 目录镜像引擎：按配置挂 fs.watch 监听 + 60 秒兜底对账（未配置时不启动监听）
  try {
    startMirror();
  } catch (e: any) {
    console.error("目录镜像启动失败:", e?.message || e);
  }

  // 应用日志保留守护：启动后延迟跑一次，之后每 30 分钟按保留策略清理
  try {
    startLogRetention();
  } catch (e: any) {
    console.error("日志保留守护启动失败:", e?.message || e);
  }

  // 容器状态巡检：为「容器停止/异常」通知提供唯一触发源（后端原本无状态变化检测）
  // 取数函数在此注入（而非 notify.ts 直接依赖 docker.js）—— 因为 docker.js 本身要发「更新完成」通知，
  // 直接依赖会形成循环引用
  try {
    startContainerWatch(async () => {
      const connected = getAllEngines().filter((e) => e.status === "connected");
      // 优先纳入活跃引擎，最多巡检 3 个，避免多引擎时打爆 Docker API
      const picked = connected.slice(0, 3);
      const active = connected.find((e) => e.id === getActiveEngineId());
      if (active && !picked.includes(active)) {
        picked[2] = active; // 挤掉最后一个，活跃引擎优先
      }
      const out = [];
      for (const e of picked) {
        try {
          out.push({ engineId: e.id, engineName: e.name, list: await getContainers(e) });
        } catch {
          /* 单个引擎取数失败不影响其它引擎：本轮不更新它的基线 */
        }
      }
      return out;
    });
  } catch (e: any) {
    console.error("容器状态巡检启动失败:", e?.message || e);
  }

  // 启动后自动检测所有引擎
  testAllConnections().then(() => {
    console.log("✅ 引擎状态检测完成");
    getAllEngines().forEach((e) => {
      console.log(`   ${e.name}: ${e.status}${e.dockerVersion ? " (" + e.dockerVersion + ")" : ""}`);
    });
    // 触发 compose 命令检测（会在日志中显示 docker compose 还是 docker-compose）
    getComposeCmd();
  });
  // 启动时若存在上次遗留的待应用更新包，按剩余 TTL 安排自动销毁（重启后定时器已丢失，需重建）
  schedulePendingExpiry();
});

// ============ WebSocket 终端 ============

const wss = new WebSocketServer({ server, path: "/ws/terminal" });

wss.on("connection", async (ws, req) => {
  // 解析 URL: /ws/terminal?engineId=xxx&containerId=yyy&shell=zzz（shell = LABELS 配置的默认 Shell，可选）
  const url = new URL(req.url || "", `http://localhost:${PORT}`);
  const engineId = url.searchParams.get("engineId");
  const containerId = url.searchParams.get("containerId");
  const shellParam = url.searchParams.get("shell") || undefined;

  if (!engineId || !containerId) {
    ws.close(1008, "Missing engineId or containerId");
    return;
  }

  // 会话校验：未登录拒绝终端连接
  if (!getSessionUser(req)) {
    ws.close(1008, "Unauthorized");
    return;
  }

  const engine = getEngine(engineId);
  if (!engine) {
    ws.close(1008, "Engine not found");
    return;
  }

  let cleanup: (() => void) | null = null;
  let execId: string | null = null;

  try {
    const result = await attachContainerTerminal(engine, containerId, shellParam);
    const stream = result.stream;
    cleanup = result.cleanup;
    execId = result.execId;

    // 发送就绪消息
    ws.send(JSON.stringify({ type: "ready" }));

    // Docker stream -> WebSocket
    stream.on("data", (chunk: Buffer) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(chunk);
      }
    });

    stream.on("end", () => {
      if (ws.readyState === ws.OPEN) {
        ws.close(1000, "Terminal session ended");
      }
    });

    stream.on("error", (err: any) => {
      console.error("Docker stream error:", err);
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ type: "error", message: err.message }));
      }
    });

    // WebSocket -> Docker stream
    ws.on("message", (data) => {
      if (Buffer.isBuffer(data)) {
        const text = data.toString("utf-8");
        // 检查是否为 resize 消息
        if (text.startsWith("{")) {
          try {
            const msg = JSON.parse(text);
            if (msg.type === "resize" && execId) {
              resizeContainerTerminal(engine, containerId, execId, msg.cols || 80, msg.rows || 24).catch((e) =>
                console.error("Resize failed:", e)
              );
              return;
            }
          } catch { /* not JSON, treat as raw input */ }
        }
        stream.write(data);
      } else {
        const text = data.toString();
        if (text.startsWith("{")) {
          try {
            const msg = JSON.parse(text);
            if (msg.type === "resize" && execId) {
              resizeContainerTerminal(engine, containerId, execId, msg.cols || 80, msg.rows || 24).catch((e) =>
                console.error("Resize failed:", e)
              );
              return;
            }
          } catch { /* not JSON, treat as raw input */ }
        }
        stream.write(Buffer.from(data as ArrayBuffer));
      }
    });

    ws.on("close", () => {
      if (cleanup) cleanup();
    });
  } catch (err: any) {
    console.error("Terminal attach failed:", err);
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: "error", message: err.message || "连接终端失败" }));
    }
    ws.close(1011, err.message);
  }
});
