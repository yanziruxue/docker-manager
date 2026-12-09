import type { DockerEngine, EngineResourceStats, ResourceSample, SystemSettings, SchedulerStatus, SchedulerLastResult, ImageUpdateSummaryView, DockerNetwork, NetworkCreateOptions, NetInterfaceOption, ContainerFileEntry, AppInfo, LogListResult, LogTailResult, LogPruneResult, LogPackResult, LogPackConfig, LogArchiveInfo, MirrorRuntimeState, NotifyRuntimeStatus, NotifyTestResult, ActivityLog, NavGroup, NavZone, NavPageSettings } from "./types";

const BASE = "/api";

/**
 * 带业务错误码的 API 错误。
 * code 由后端返回（如 IMAGE_REFERENCED），前端据此决定处置方式
 * （例如镜像删除冲突时是否提供「强制删除」）。
 */
export class ApiError extends Error {
  code?: string;
  statusCode?: number;

  constructor(message: string, code?: string, statusCode?: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * 登录前即可能返回 401 的端点（这些 401 不代表「会话过期」，不触发登出）：
 * - /auth/login：密码错误
 * - /auth/logout：主动登出（会话本就应当销毁）
 * - /auth/init-status、/auth/init：首次初始化探测 / 创建账号（尚无会话概念）
 */
const PRE_LOGIN_401_ENDPOINTS = ["/auth/login", "/auth/logout", "/auth/init-status", "/auth/init"];

/**
 * 会话失效（401）→ 派发 auth:unauthorized，App 监听后回到登录页。
 *
 * ⚠️ `/auth/me` 与 `/auth/ping` 的 401 **必须**派发：前端「闲时自动退出」依赖定时探活
 * ping 检测到服务端会话过期后登出。历史版本用 `!url.startsWith("/auth/")` 把整个
 * /auth/ 前缀排除在派发之外，ping 的 401 被静默吞掉 ⇒ 会话过期后用户停在页面上
 * 登不出去（v1.43.11 修复：改为仅排除上面的预登录端点）。
 */
function notifyUnauthorized(url: string): void {
  if (typeof window === "undefined") return;
  if (PRE_LOGIN_401_ENDPOINTS.some((p) => url.startsWith(p))) return;
  window.dispatchEvent(new Event("auth:unauthorized"));
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    ...options,
  });
  const json = await res.json().catch(() => ({ success: false, error: "响应解析失败" }));
  // 会话失效：通知 App 回到登录页（/auth/me、/auth/ping 的 401 也走这里，见 notifyUnauthorized）
  if (res.status === 401) notifyUnauthorized(url);
  // 账号待重新初始化：通知 App 进入「账号重新设置」流程（后端兜底拒绝，前端据此切换界面）
  if (res.status === 403 && (json as { code?: string }).code === "REINIT_REQUIRED") {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("auth:reinit-required"));
    }
  }
  if (!res.ok || !json.success) {
    throw new ApiError(json.error || "请求失败", json.code, res.status);
  }
  return json.data as T;
}

// ============ 鉴权 API ============

export interface AuthUser {
  id: string;
  username: string;
  role: string;
  /**
   * 账号是否处于「待重新设置」状态（老凭据版本）。
   * 由 `POST /auth/login` 返回；为 true 时前端必须进入「账号重新设置」流程，
   * 重走一遍「用户名 + 密码 + 找回码」。
   */
  needsReinit?: boolean;
}

/**
 * 是否已初始化（存在用户）+ 是否存在待重新初始化的账号
 *
 * `serviceUsername`：安装时选定的服务运行账户（v1.40.6）。
 * 服务进程即以该账户运行，故由服务端 `os.userInfo().username` 得出。
 * 非空时，初始设置页应把用户名**锁定为该值且不可修改**；
 * 为空（root 运行 / 非 Linux）时前端降级为可自由输入。
 */
export function getAuthInitStatus(): Promise<{
  initialized: boolean;
  needsReinit?: boolean;
  serviceUsername?: string;
}> {
  return request<{ initialized: boolean; needsReinit?: boolean; serviceUsername?: string }>(
    "/auth/init-status",
  );
}

/** 首次部署创建管理员账号（recoveryCode 可选，留空可后续在设置页补设） */
export function initAccount(
  username: string,
  password: string,
  recoveryCode?: string
): Promise<AuthUser> {
  return request<AuthUser>("/auth/init", {
    method: "POST",
    body: JSON.stringify({ username, password, recoveryCode }),
  });
}

/**
 * 重新初始化账号（老凭据版本升级后强制重走）。
 * 需**先通过旧凭据登录**（requireAuth）；提交后覆盖用户名 / 密码 / 找回码，
 * 并销毁该账号的全部会话 ⇒ 调用方应随后回到登录页，用新凭据重新登录。
 * @param recoveryCode **必填**，18~24 位字母数字，**区分大小写**
 */
export function reinitAccount(
  username: string,
  password: string,
  recoveryCode: string
): Promise<AuthUser> {
  return request<AuthUser>("/auth/reinit", {
    method: "POST",
    body: JSON.stringify({ username, password, recoveryCode }),
  });
}

/** 登录 */
export function login(username: string, password: string): Promise<AuthUser> {
  return request<AuthUser>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

/** 登出 */
export function logout(): Promise<void> {
  return request<void>("/auth/logout", { method: "POST" });
}

/** /auth/me 额外下发当前「会话超时（分钟）」，供前端按设置值自适应节流与探活 */
export interface SessionUser extends AuthUser {
  sessionTimeout?: number;
}

/** 当前登录用户（同时滑动续期会话与 Cookie，并带回 sessionTimeout） */
export function getMe(): Promise<SessionUser> {
  return request<SessionUser>("/auth/me");
}

/**
 * 探活心跳（只读、不续期）。低频探测（间隔按会话超时自适应）：
 * 人离开页面开着时，会话真过期后服务端返回 401，经全局 401 兜底（auth:unauthorized）回到登录页；
 * 该接口不参与滑动续期，不会维持会话（**续期仅由 /auth/me 负责**，业务请求 / 后台轮询一律只读校验）。
 */
export function ping(): Promise<void> {
  return request<void>("/auth/ping");
}

// ---------- 遥测（安装量与活跃度，仅上报端） ----------

/** 本机设备标识的 6 维硬件属性（与后端 telemetry.ts 同构） */
export interface DeviceHardware {
  /** 系统（安装的操作系统 + 版本） */
  system: string;
  /** CPU 标识 */
  cpu: string;
  /** GPU 标识 */
  gpu: string;
  /** 内存标识（容量 + 序列号） */
  memory: string;
  /** 硬盘序列号 */
  diskUid: string;
  /** 主板序列号 */
  boardSerial: string;
}

/** 设备标识卡片展示用的富硬件详情（与后端 telemetry.ts 同构） */
export interface DeviceDetails {
  cpu: { model: string; cores: number; threads: number; freqGHz: number };
  gpu: { model: string; memory: string };
  memory: { model: string; sizeGB: number };
  disk: { serial: string; model: string; size: string };
  /** DMI 标识字段（只读展示，不参与指纹）：主板型号 / 产品序列号 / 系统 UUID */
  dmi: { boardName: string; productSerial: string; productUuid: string };
}

export interface TelemetryStatus {
  /** 设备标识（硬件指纹 6 维哈希，统计主键） */
  deviceId: string;
  virtualized: boolean;
  /** 标识文件创建时间（≈ 安装时间） */
  createdAt: string;
  appVersion: string;
  osVersion: string;
  arch: string;
  /** 发行版本（/etc/os-release PRETTY_NAME，如 "Debian GNU/Linux 12 (bookworm)"） */
  osName: string;
  /** 内核版本（os.release() / uname -r，如 "6.18.18.c1126-trim"） */
  kernelVersion: string;
  /** 标识文件路径 */
  deviceFile: string;
  /** 运行态文件路径 */
  stateFile: string;
  /** 上传开关（系统设置 → 硬件信息） */
  enabled: boolean;
  /** 上报端点 */
  endpoint: string;
  /** 上报周期（小时） */
  reportIntervalHours: number;
  /** 是否已成功上报过「安装」事件 */
  installReported: boolean;
  /** 最近一次成功上报时间（12 小时周期判定依据） */
  lastReportAt?: string;
  /** 下一次计划上报时间（含失败重试） */
  nextReportAt?: string;
  /** 最近一次上报错误信息 */
  lastError?: string;
  /** 硬件环境是否与标识生成时一致（仅提示，不再触发身份重建） */
  envUnchanged: boolean;
  /** 已识别的硬件维度数（0-6） */
  matchCount: number;
  /** 本机设备标识 6 维 */
  hardware: DeviceHardware;
  /** 设备标识卡片展示用的富硬件详情 */
  details: DeviceDetails;
}

/** 本机设备标识与上报状态 */
export function fetchTelemetryStatus(): Promise<TelemetryStatus> {
  return request<TelemetryStatus>("/telemetry/status");
}

/** 本机温度快照（`GET /system/thermal`；全部读 sysfs hwmon，**无需 root**） */
export interface ThermalStatus {
  /** CPU 温度；识别不到传感器为 null（无 `coretemp` / `k10temp`） */
  cpu: { source: string; tempC: number } | null;
  /** 各整盘温度；tempC 为 null 表示该盘无温度传感器 */
  disks: { name: string; tempC: number | null }[];
  /** `drivetemp` 内核模块是否已加载（SATA 盘温度依赖它；NVMe 自带 hwmon） */
  drivetempLoaded: boolean;
  /** 没有温度的 SATA 盘（非空 ⇒ 提示加载 drivetemp） */
  sataWithoutTemp: string[];
}

/** 本机温度（CPU + 各整盘 + drivetemp 状态），供「系统设置 → 硬件信息」页温度卡片 */
export function fetchThermalStatus(): Promise<ThermalStatus> {
  return request<ThermalStatus>("/system/thermal");
}

/** 立即上报一次（force=true，忽略 12 小时周期判断；单字段模型，`sent` 为 `["install" | "heartbeat"]`） */
export function reportTelemetryNow(): Promise<{
  sent: string[];
  /** 本次上报类型（`"install"` = 安装 / 重装；`"heartbeat"` = 纯心跳）；未发出为 `null` */
  upapi: "install" | "heartbeat" | null;
  error?: string;
  status: TelemetryStatus;
}> {
  return request("/telemetry/report", { method: "POST" });
}

/**
 * systemd 服务单元一致性（部署提示用）。
 * 单元文件由 install.sh 安装、OTA 不更新，落后时依赖新指令的功能会静默失效。
 */
export interface ServiceUnitStatus {
  /** 是否适用（Linux 且已安装单元；Windows / 容器下为 false） */
  applicable: boolean;
  unitName: string;
  unitPath: string;
  exists: boolean;
  /** 已安装单元 + drop-in 缺失的指令（空数组 = 一致） */
  missing: string[];
  /** 已加载的 drop-in 文件名 */
  dropIns: string[];
  /** DMI 镜像目录及其中的文件 */
  mirrorDir: string;
  mirrorFiles: string[];
  /** 已安装单元是否覆盖模板全部指令 */
  upToDate: boolean;
  /** 一键修复命令（多行，含 sudo） */
  fixCommand: string;
}

/** 查询 systemd 服务单元是否与当前二进制内置模板一致 */
export function fetchServiceUnitStatus(): Promise<ServiceUnitStatus> {
  return request<ServiceUnitStatus>("/system/service-unit");
}

/** 修改当前用户密码（单管理员：必须校验原密码） */
export function changeMyPassword(oldPassword: string, newPassword: string): Promise<void> {
  return request<void>("/auth/password", {
    method: "POST",
    body: JSON.stringify({ oldPassword, newPassword }),
  });
}

// ============ 密码找回码 ============

export interface RecoveryStatus {
  /** 找回码长度上限（位）；旧字段名，等价于 maxLength */
  length: number;
  /** 找回码长度下限（位） */
  minLength?: number;
  /** 找回码长度上限（位） */
  maxLength?: number;
  hasRecovery: boolean;
  setAt: string | null;
  lastUsedAt: string | null;
  /** 距下次可使用还需等待的毫秒数（0 = 立即可用） */
  cooldownRemainingMs: number;
}

/** 找回码状态（不回显明文） */
export function getRecoveryStatus(): Promise<RecoveryStatus> {
  return request<RecoveryStatus>("/auth/recovery");
}

/** 设置/重设找回码（需当前密码） */
export function setRecoveryCode(code: string, password: string): Promise<void> {
  return request<void>("/auth/recovery", {
    method: "POST",
    body: JSON.stringify({ code, password }),
  });
}

/** 清除找回码 */
/** 清除找回码（v1.46.1：需当前密码 + 当前找回码双重验证） */
export function clearRecoveryCode(password: string, code: string): Promise<void> {
  return request<void>("/auth/recovery", {
    method: "DELETE",
    body: JSON.stringify({ password, code }),
  });
}

/** 通过找回码重置密码（无需登录；两次使用间隔 10 分钟） */
export function resetPasswordByRecovery(
  username: string,
  code: string,
  newPassword: string
): Promise<void> {
  return request<void>("/auth/reset-by-recovery", {
    method: "POST",
    body: JSON.stringify({ username, code, newPassword }),
  });
}

// ============ 绑定邮箱 / 手机号（v1.45.0） ============

export type ContactType = "email" | "phone";

/** 绑定状态（服务端仅回显掩码，不回显明文） */
export interface ContactStatus {
  /** 掩码邮箱，如 y***@example.com；未绑定为 null */
  email: string | null;
  /** 掩码手机号，如 138****5678；未绑定为 null */
  phone: string | null;
  emailBoundAt: string | null;
  phoneBoundAt: string | null;
}

/** 当前绑定状态 */
export function getContactStatus(): Promise<ContactStatus> {
  return request<ContactStatus>("/auth/contact");
}

/** 绑定邮箱 / 手机号（需登录密码；绑定后可作为登录 ID） */
export function bindContact(type: ContactType, value: string, password: string): Promise<void> {
  return request<void>("/auth/contact/bind", {
    method: "POST",
    body: JSON.stringify({ type, value, password }),
  });
}

/** 解绑邮箱 / 手机号（需登录密码） */
export function unbindContact(type: ContactType, password: string): Promise<void> {
  return request<void>("/auth/contact/unbind", {
    method: "POST",
    body: JSON.stringify({ type, password }),
  });
}

// ============ 引擎 API ============

export function fetchEngines(): Promise<DockerEngine[]> {
  return request<DockerEngine[]>("/engines");
}

/** 获取当前活跃引擎 ID */
export function fetchActiveEngineId(): Promise<string> {
  return request<{ activeEngineId: string }>("/engines/active").then(
    (res) => res.activeEngineId
  );
}

/** 设置当前活跃引擎 */
export function setActiveEngineIdApi(
  activeEngineId: string
): Promise<{ activeEngineId: string }> {
  return request<{ activeEngineId: string }>("/engines/active", {
    method: "PUT",
    body: JSON.stringify({ activeEngineId }),
  });
}

export function createEngine(data: {
  name: string;
  connectionType: "socket" | "tcp" | "ssh";
  socketPath: string;
  tcpAddress: string;
  sshHost?: string;
  sshPort?: number;
  sshUsername?: string;
  sshAuthType?: "password" | "key";
  sshPassword?: string;
  sshKey?: string;
  sshPassphrase?: string;
}): Promise<DockerEngine> {
  return request<DockerEngine>("/engines", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function renameEngine(id: string, name: string): Promise<DockerEngine> {
  return request<DockerEngine>(`/engines/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name }),
  });
}

export function deleteEngine(id: string): Promise<void> {
  return request<void>(`/engines/${id}`, { method: "DELETE" });
}

export function testEngineConnection(id: string): Promise<DockerEngine> {
  return request<DockerEngine>(`/engines/${id}/connect`, { method: "POST" });
}

export function refreshAllEngines(): Promise<DockerEngine[]> {
  return request<DockerEngine[]>("/engines/refresh", { method: "POST" });
}

// ============ 引擎数据 API ============

/** 获取引擎系统信息 */
export function fetchEngineInfo(engineId: string): Promise<any> {
  return request<any>(`/engines/${engineId}/info`);
}

/** 获取容器列表（原始 dockerode 数据） */
export function fetchEngineContainers(engineId: string): Promise<any[]> {
  return request<any[]>(`/engines/${engineId}/containers`);
}

/** 获取镜像列表（原始 dockerode 数据） */
export function fetchEngineImages(engineId: string): Promise<any[]> {
  return request<any[]>(`/engines/${engineId}/images`);
}

/** 获取数据卷列表（原始 dockerode 数据） */
export function fetchEngineVolumes(engineId: string): Promise<any> {
  return request<any>(`/engines/${engineId}/volumes`);
}

/** 获取堆栈列表 */
export function fetchEngineStacks(engineId: string): Promise<any[]> {
  return request<any[]>(`/engines/${engineId}/stacks`);
}

/** 获取容器日志 */
export function fetchContainerLogs(engineId: string, containerId: string, tail: number = 200): Promise<string[]> {
  return request<string[]>(`/engines/${engineId}/containers/${containerId}/logs?tail=${tail}`);
}

/** 获取容器资源监控 */
export function fetchContainerStats(engineId: string, containerId: string): Promise<{
  cpuPercent: number;
  memoryUsage: number;
  memoryLimit: number;
  netInput: number;
  netOutput: number;
  blockInput: number;
  blockOutput: number;
}> {
  return request(`/engines/${engineId}/containers/${containerId}/stats`);
}

/** 获取引擎资源汇总（仪表盘资源监控） */
export function fetchEngineResourceStats(engineId: string): Promise<EngineResourceStats> {
  return request<EngineResourceStats>(`/engines/${engineId}/resource-stats`);
}

/** 逐容器资源监控明细行（仪表盘「容器资源监控」对比卡片；网络/磁盘为累计 KB，前端差分算速率） */
export interface ContainerStatRow {
  id: string;
  name: string;
  cpuPercent: number;
  memoryUsage: number;
  memoryLimit: number;
  netInput: number;
  netOutput: number;
  blockInput: number;
  blockOutput: number;
}

/** 获取全部运行容器资源监控明细（仪表盘「容器资源监控」对比卡片） */
export function fetchAllContainerStats(engineId: string): Promise<ContainerStatRow[]> {
  return request<ContainerStatRow[]>(`/engines/${engineId}/containers-stats`);
}

/** 获取资源时间序列（仪表盘内存 / 网络折线图；range: 10s|30s|1m|2m|5m） */
export function fetchResourceHistoryApi(engineId: string, range = "5m"): Promise<ResourceSample[]> {
  return request<ResourceSample[]>(`/engines/${engineId}/resource-history?range=${range}`);
}

/** 获取网络曲线可选接口（本机网口 + Docker 网桥虚拟网卡；仅 socket 引擎有值） */
export function fetchNetInterfacesApi(engineId: string): Promise<NetInterfaceOption[]> {
  return request<NetInterfaceOption[]>(`/engines/${engineId}/net-interfaces`);
}

// ============ 容器操作 API ============

export function containerActionApi(engineId: string, containerId: string, action: "start" | "stop" | "restart" | "pause" | "unpause"): Promise<void> {
  return request<void>(`/engines/${engineId}/containers/${containerId}/${action}`, { method: "POST" });
}

export function removeContainerApi(engineId: string, containerId: string, force?: boolean): Promise<void> {
  return request<void>(`/engines/${engineId}/containers/${containerId}${force ? "?force=true" : ""}`, { method: "DELETE" });
}

// ============ 容器文件管理 API（参考 1panel） ============

/** 列出容器内目录 */
export function listContainerFilesApi(engineId: string, containerId: string, dir: string): Promise<{ dir: string; entries: ContainerFileEntry[] }> {
  return request<{ dir: string; entries: ContainerFileEntry[] }>(`/engines/${engineId}/containers/${containerId}/files?path=${encodeURIComponent(dir)}`);
}

/** 查看容器内文件文本（二进制文件返回 isBinary=true，无 content） */
export function readContainerFileApi(engineId: string, containerId: string, filePath: string): Promise<{ name: string; path: string; size: number; isBinary: boolean; content?: string }> {
  return request<{ name: string; path: string; size: number; isBinary: boolean; content?: string }>(`/engines/${engineId}/containers/${containerId}/files/content?path=${encodeURIComponent(filePath)}`);
}

/** 写入（覆盖）容器内文件内容（原始文本，不走 JSON） */
export async function writeContainerFileApi(engineId: string, containerId: string, filePath: string, content: string): Promise<void> {
  const url = `/engines/${engineId}/containers/${containerId}/files/content?path=${encodeURIComponent(filePath)}`;
  const res = await fetch(`${BASE}${url}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/octet-stream" },
    body: content,
  });
  const json = await res.json().catch(() => ({ success: false, error: "响应解析失败" }));
  if (res.status === 401) notifyUnauthorized(url);
  if (!res.ok || !json.success) throw new ApiError(json.error || "写入失败", json.code, res.status);
}

/** 上传（覆盖）容器内文件：以原始二进制（ArrayBuffer）发送，二进制安全。 */
export async function uploadContainerFileApi(engineId: string, containerId: string, filePath: string, data: ArrayBuffer): Promise<void> {
  const url = `/engines/${engineId}/containers/${containerId}/files/content?path=${encodeURIComponent(filePath)}`;
  const res = await fetch(`${BASE}${url}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/octet-stream" },
    body: data,
  });
  const json = await res.json().catch(() => ({ success: false, error: "响应解析失败" }));
  if (res.status === 401) notifyUnauthorized(url);
  if (!res.ok || !json.success) throw new ApiError(json.error || "上传失败", json.code, res.status);
}

/** 下载容器内文件（以附件形式，二进制安全） */
export function downloadContainerFileApi(engineId: string, containerId: string, filePath: string): Promise<string> {
  return downloadAsBlob(`/engines/${engineId}/containers/${containerId}/files/content?path=${encodeURIComponent(filePath)}&download=1`);
}

/** 打包下载容器内目录（tar.gz，二进制安全；文件名取自 Content-Disposition） */
export function downloadContainerArchiveApi(engineId: string, containerId: string, dirPath: string): Promise<string> {
  return downloadAsBlob(`/engines/${engineId}/containers/${containerId}/files/archive?path=${encodeURIComponent(dirPath)}`);
}

/** 新建文件或目录 */
export function createContainerEntryApi(engineId: string, containerId: string, path: string, type: "file" | "dir"): Promise<void> {
  return request<void>(`/engines/${engineId}/containers/${containerId}/files`, {
    method: "POST",
    body: JSON.stringify({ action: "create", path, type }),
  });
}

/** 重命名 / 移动容器内路径 */
export function renameContainerPathApi(engineId: string, containerId: string, oldPath: string, newPath: string): Promise<void> {
  return request<void>(`/engines/${engineId}/containers/${containerId}/files`, {
    method: "POST",
    body: JSON.stringify({ action: "rename", oldPath, newPath }),
  });
}

/** 删除容器内路径 */
export function removeContainerPathApi(engineId: string, containerId: string, path: string): Promise<void> {
  return request<void>(`/engines/${engineId}/containers/${containerId}/files`, {
    method: "POST",
    body: JSON.stringify({ action: "delete", path }),
  });
}

/** 修改容器内路径权限 */
export function chmodContainerPathApi(engineId: string, containerId: string, path: string, mode: string): Promise<void> {
  return request<void>(`/engines/${engineId}/containers/${containerId}/files`, {
    method: "POST",
    body: JSON.stringify({ action: "chmod", path, mode }),
  });
}

// ============ 镜像操作 API ============

export function removeImageApi(engineId: string, imageId: string, force?: boolean): Promise<void> {
  return request<void>(`/engines/${engineId}/images/${encodeURIComponent(imageId)}${force ? "?force=true" : ""}`, { method: "DELETE" });
}

export function pruneImagesApi(engineId: string, all: boolean = false): Promise<any> {
  return request<any>(`/engines/${engineId}/images/prune`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ all }),
  });
}

/** 取某引擎的不被清理镜像列表 */
export function fetchImageLocksApi(engineId: string): Promise<import("./types").ImageLock[]> {
  return request<import("./types").ImageLock[]>(`/engines/${engineId}/images/locks`);
}

/** 标记 / 取消「不被清理」（被标记的镜像在「清理未使用」时会被跳过） */
export function setImageLockApi(
  engineId: string,
  body: { id: string; ref?: string; locked: boolean }
): Promise<import("./types").ImageLock[]> {
  return request<import("./types").ImageLock[]>(`/engines/${engineId}/images/locks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// ============ 镜像拉取任务 API ============

/** 发起镜像拉取（后台任务，立即返回任务信息） */
export function startImagePullApi(engineId: string, image: string): Promise<import("./types").PullTask> {
  return request<import("./types").PullTask>(`/engines/${engineId}/images/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image }),
  });
}

/** 获取引擎的全部拉取任务（含进行中与最近完成） */
export function fetchPullTasksApi(engineId: string): Promise<import("./types").PullTask[]> {
  return request<import("./types").PullTask[]>(`/engines/${engineId}/images/pull-tasks`);
}

/** 获取单个拉取任务详情（层进度 + 输出行） */
export function fetchPullTaskApi(engineId: string, taskId: string): Promise<import("./types").PullTask> {
  return request<import("./types").PullTask>(`/engines/${engineId}/images/pull-tasks/${taskId}`);
}

/** 取消拉取任务 */
export function cancelPullTaskApi(engineId: string, taskId: string): Promise<import("./types").PullTask> {
  return request<import("./types").PullTask>(`/engines/${engineId}/images/pull-tasks/${taskId}/cancel`, { method: "POST" });
}

/** 手动清理单个拉取任务（前后端同时移除） */
export function removePullTaskApi(engineId: string, taskId: string): Promise<void> {
  return request<void>(`/engines/${engineId}/images/pull-tasks/${taskId}`, { method: "DELETE" });
}

/** 导出镜像为 tar 并触发浏览器下载（返回实际文件名） */
export function downloadImageApi(engineId: string, imageRef: string): Promise<string> {
  return downloadAsBlob(
    `/engines/${encodeURIComponent(engineId)}/images/save?image=${encodeURIComponent(imageRef)}`
  );
}

/** 导入镜像的进度回调集合 */
export interface ImageImportHandlers {
  /** 请求体（tar）上传进度；不可计算时 total 为 0 */
  onUploadProgress?: (sent: number, total: number) => void;
  /** tar 上传完毕，服务端进入 docker load 解包阶段 */
  onUploadDone?: () => void;
  /** docker load 新产出的输出行（一次可能多条） */
  onLoadOutput?: (lines: string[]) => void;
}

/**
 * 上传镜像 tar 并导入（服务端流式管道进 docker load），全程回报进度。
 *
 * 为什么用 XMLHttpRequest 而不是 fetch：
 * 1) 只有 `upload.onprogress` 能拿到「已上传字节」——fetch 观测不到请求体上传进度
 *    （`ReadableStream` 请求体 + `duplex:"half"` 在 Safari/Firefox 不可用）；
 * 2) 响应体是服务端逐行下发的 NDJSON（见 server/index.ts），XHR 在 readyState=3
 *    阶段即可增量读取 `responseText`，从而实时呈现 `docker load` 的解包进度。
 *
 * 显式声明 application/octet-stream，避免被全局 express.json 中间件按 JSON 解析/缓冲。
 */
export function uploadImageApi(
  engineId: string,
  file: File,
  handlers: ImageImportHandlers = {},
  signal?: AbortSignal
): Promise<{ output: string; images: string[] }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE}/engines/${encodeURIComponent(engineId)}/images/load`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.responseType = "text";

    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    // NDJSON 增量解析：只处理完整行，半行留在 pending 等下一帧（否则行会被腰斩成非法 JSON）
    let consumed = 0;
    let pending = "";
    const drain = () => {
      const text = xhr.responseText || "";
      if (text.length <= consumed) return;
      pending += text.slice(consumed);
      consumed = text.length;
      const parts = pending.split("\n");
      pending = parts.pop() ?? "";
      const lines: string[] = [];
      for (const raw of parts) {
        const s = raw.trim();
        if (!s) continue;
        let msg: any;
        try {
          msg = JSON.parse(s);
        } catch {
          continue; // 非 JSON 行（反代注入等）忽略
        }
        if (msg?.type === "progress" && typeof msg.line === "string") {
          lines.push(msg.line);
        } else if (msg?.type === "done") {
          finish(() =>
            resolve({
              output: msg.output || "导入完成",
              images: Array.isArray(msg.images) ? msg.images : [],
            })
          );
        } else if (msg?.type === "error") {
          finish(() => reject(new ApiError(msg.error || "导入失败")));
        }
      }
      if (lines.length) handlers.onLoadOutput?.(lines);
    };

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) handlers.onUploadProgress?.(e.loaded, e.total);
    };
    xhr.upload.onload = () => {
      handlers.onUploadProgress?.(file.size, file.size);
      handlers.onUploadDone?.();
    };
    xhr.onprogress = drain;
    xhr.onload = () => {
      drain();
      if (settled) return;
      // 鉴权失败发生在路由之前，是普通 JSON 响应（非 NDJSON）
      if (xhr.status === 401) {
        if (typeof window !== "undefined") window.dispatchEvent(new Event("auth:unauthorized"));
        finish(() => reject(new ApiError("会话已失效，请重新登录", undefined, 401)));
        return;
      }
      finish(() => {
        let parsed: any = null;
        try {
          parsed = JSON.parse(xhr.responseText || "");
        } catch {
          /* NDJSON 流整体必然不是合法 JSON，属预期 */
        }
        if (parsed?.error) {
          reject(new ApiError(parsed.error, parsed.code, xhr.status));
          return;
        }
        if (xhr.status >= 400) {
          reject(new ApiError(`导入失败（HTTP ${xhr.status}）`, undefined, xhr.status));
          return;
        }
        reject(new ApiError("导入中断：未收到服务端完成确认"));
      });
    };
    xhr.onerror = () => finish(() => reject(new ApiError("网络错误：上传失败或连接中断")));
    xhr.onabort = () => finish(() => reject(new ApiError("已取消导入")));

    if (signal) {
      if (signal.aborted) {
        xhr.abort();
        return;
      }
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(file);
  });
}

// ============ 数据卷操作 API ============

export function removeVolumeApi(engineId: string, volumeName: string, force?: boolean): Promise<void> {
  return request<void>(`/engines/${engineId}/volumes/${encodeURIComponent(volumeName)}${force ? "?force=true" : ""}`, { method: "DELETE" });
}

export function pruneVolumesApi(engineId: string): Promise<any> {
  return request<any>(`/engines/${engineId}/volumes/prune`, { method: "POST" });
}

export function createVolumeApi(engineId: string, name: string, driver: string): Promise<any> {
  return request<any>(`/engines/${engineId}/volumes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, driver }),
  });
}

// ============ 网络管理 API ============

/** 获取网络列表（含关联容器与其累计收发字节） */
export function fetchNetworksApi(engineId: string): Promise<DockerNetwork[]> {
  return request<DockerNetwork[]>(`/engines/${engineId}/networks`);
}

/** 创建网络 */
export function createNetworkApi(engineId: string, opts: NetworkCreateOptions): Promise<any> {
  return request<any>(`/engines/${engineId}/networks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(opts),
  });
}

/** 编辑网络（后端 = 删除后用相同配置重建，保留原名称） */
export function editNetworkApi(engineId: string, netId: string, opts: NetworkCreateOptions): Promise<any> {
  return request<any>(`/engines/${engineId}/networks/${encodeURIComponent(netId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(opts),
  });
}

/** 删除网络 */
export function removeNetworkApi(engineId: string, netId: string): Promise<void> {
  return request<void>(`/engines/${engineId}/networks/${encodeURIComponent(netId)}`, { method: "DELETE" });
}

/** 创建堆栈（仅写入 compose 文件，不自动启动） */
export function createStackApi(engineId: string, name: string, description: string, composeContent: string): Promise<any> {
  return request<any>(`/engines/${engineId}/stacks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description, composeContent }),
  });
}

/** 从上传的「堆栈备份」zip 初始化一个新堆栈（name 为新堆栈名，避免与现有冲突） */
export async function createStackFromBackupApi(
  engineId: string,
  name: string,
  file: File
): Promise<{ name: string; path: string }> {
  const res = await fetch(`${BASE}/engines/${engineId}/stacks/from-backup?name=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/zip" },
    body: file,
  });
  const json = await res.json().catch(() => ({} as any));
  if (!res.ok || !json.success) {
    throw new Error(json.error || "创建失败");
  }
  return json.data;
}

// ============ 堆栈操作 API ============

/** 堆栈操作（up/down/pull/restart/build） */
export function stackActionApi(engineId: string, stackName: string, action: "up" | "down" | "pull" | "restart" | "build"): Promise<string> {
  return request<string>(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/${action}`, { method: "POST" });
}

/**
 * 堆栈操作（SSE 流式实时进度）：点击操作后立即建立 EventSource，
 * 后端边执行 compose 边推送输出块。steps 支持多步组合（如 ["pull", "up"]）。
 * 返回关闭函数（组件卸载时调用，避免泄漏）。
 */
export function streamStackActions(
  engineId: string,
  stackName: string,
  steps: ("up" | "down" | "pull" | "restart" | "build")[],
  handlers: { onChunk: (text: string) => void; onDone: (output: string) => void; onFail: (detail: string) => void }
): () => void {
  const url = `/api/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/actions/stream?steps=${steps.join(",")}`;
  const es = new EventSource(url);
  // 动作类连接不允许 EventSource 自动重连（重连会重新执行操作），出错即终止并报失败
  let finished = false;
  const finish = (fn: () => void) => {
    if (finished) return;
    finished = true;
    es.close();
    fn();
  };
  es.addEventListener("chunk", (e) => {
    try { handlers.onChunk(JSON.parse((e as MessageEvent).data)); } catch { /* ignore */ }
  });
  es.addEventListener("done", (e) => {
    finish(() => {
      let output = "";
      try { output = JSON.parse((e as MessageEvent).data); } catch { /* ignore */ }
      handlers.onDone(output);
    });
  });
  es.addEventListener("fail", (e) => {
    finish(() => {
      let detail = "操作失败";
      try { detail = JSON.parse((e as MessageEvent).data); } catch { /* ignore */ }
      handlers.onFail(detail);
    });
  });
  // 服务端会话校验失败：EventSource 拿不到 HTTP 状态码，服务端以 200 + unauthorized 事件帧通知，
  // 这里派发 auth:unauthorized 让 App 回登录页（v1.43.11）
  es.addEventListener("unauthorized", () => {
    finish(() => {
      if (typeof window !== "undefined") window.dispatchEvent(new Event("auth:unauthorized"));
      handlers.onFail("会话已过期，请重新登录");
    });
  });
  es.onerror = () => {
    // 服务器正常 end 后 EventSource 也会触发 error；仅在未收到 done/fail 时视为中断
    finish(() => handlers.onFail("连接中断，操作状态未知（请刷新列表确认）"));
  };
  return () => { finished = true; es.close(); };
}

/** 删除堆栈（返回 docker compose down 命令输出） */
export function removeStackApi(engineId: string, stackName: string, removeVolumes?: boolean, removeFiles?: boolean): Promise<string> {
  const params = new URLSearchParams();
  if (removeVolumes) params.set("removeVolumes", "true");
  if (removeFiles === false) params.set("removeFiles", "false");
  const qs = params.toString();
  return request<string>(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}${qs ? `?${qs}` : ""}`, { method: "DELETE" });
}

// ============ 堆栈回收站（v1.53.15）============

/** 回收站条目（与 server/stack-trash.ts#TrashEntry 对齐） */
export interface StackTrashEntry {
  entry: string;
  name: string;
  deletedAt: string;
  hasMeta: boolean;
}

/** 回收站条目列表（request 已解包 json.data，禁止再 .then(r => r.data) 双重解包 → undefined 导致白屏） */
export function listStackTrashApi(engineId: string): Promise<StackTrashEntry[]> {
  return request<StackTrashEntry[]>(`/engines/${engineId}/stack-trash`, { method: "GET" });
}

/** 恢复回收站条目（同名冲突时服务端 409，reject 的 message 含提示） */
export function restoreStackTrashApi(engineId: string, entry: string): Promise<string> {
  return request<string>(`/engines/${engineId}/stack-trash/${encodeURIComponent(entry)}/restore`, { method: "POST" });
}

/** 彻底删除单个回收站条目 */
export function removeStackTrashApi(engineId: string, entry: string): Promise<string> {
  return request<string>(`/engines/${engineId}/stack-trash/${encodeURIComponent(entry)}`, { method: "DELETE" });
}

/** 清空回收站 */
export function emptyStackTrashApi(engineId: string): Promise<string> {
  return request<string>(`/engines/${engineId}/stack-trash/empty`, { method: "POST" });
}

/** 保存堆栈 compose 文件 */
export function saveStackComposeApi(engineId: string, stackName: string, composeContent: string): Promise<void> {
  return request<void>(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/compose`, {
    method: "PUT",
    body: JSON.stringify({ composeContent }),
  });
}

/** 保存堆栈环境变量（原始文本） */
export function saveStackEnvApi(engineId: string, stackName: string, envContent: string): Promise<void> {
  return request<void>(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/env`, {
    method: "PUT",
    body: JSON.stringify({ envContent }),
  });
}

/** 保存堆栈设置；v1.49.0 起返回规范化后的图标引用（URL/data URI 已转存堆栈图库为本地图标） */
export function saveStackSettingsApi(
  engineId: string,
  stackName: string,
  settings: any
): Promise<{ iconUrl?: string; webuiLabels?: any[] } | null> {
  return request(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/settings`, {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

/** 上传堆栈图标（本地图片）→ 存入堆栈图库 icon/ 文件夹；X-Filename 传原始文件名供服务端保留；
 *  updateMeta=false 用于 LABELS 服务图标上传（不更新堆栈级 meta.icon） */
export async function uploadStackIconApi(
  engineId: string,
  stackName: string,
  file: File,
  updateMeta = true
): Promise<string> {
  const qs = updateMeta ? "" : "?updateMeta=0";
  const res = await fetch(`${BASE}/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/icon${qs}`, {
    method: "POST",
    headers: { "Content-Type": file.type || "image/png", "X-Filename": encodeURIComponent(file.name) },
    body: file,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "图标上传失败");
  }
  return json.data.iconUrl as string;
}

/** 列出堆栈图库（icon/ 文件夹）内的本地图标文件名（v1.49.0） */
export function listStackIconsApi(engineId: string, stackName: string): Promise<string[]> {
  return request(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/icons`);
}

// ============ 自定义图标库（v1.50.32；v1.53.1 起目录固定为服务端 <data>/图标，不再自由绑定） ============

/** 列出自定义图标目录：映射（自动匹配用）+ 文件清单（图库下拉用）+ 就绪状态/错误 */
export function listCustomIconsApi(): Promise<import("./custom-icons").CustomIconsPayload> {
  return request("/custom-icons");
}

/** 从链接下载图标写入图标库目录（v1.52.15：导航页 / 堆栈 LABELS / SETTINGS 统一入口）；name = 保存文件名（去扩展名前的键） */
export function downloadCustomIconApi(url: string, name: string): Promise<{ url: string; file: string }> {
  return request("/custom-icons/download", { method: "POST", body: JSON.stringify({ url, name }) });
}

/** 粘贴 SVG 代码 → 服务端保存为 <图标库>/<name>.svg（v1.53.6，与链接下载共用弹窗） */
export function saveSvgIconApi(code: string, name: string): Promise<{ url: string; file: string }> {
  return request("/custom-icons/svg", { method: "POST", body: JSON.stringify({ code, name }) });
}

// ============ 导航页专属图标库（v1.52.4 历史通道；v1.52.15 已统一进 custom-icons，仅保留兼容读取） ============

/** 列出导航图标库（绑定状态 / 目录 / 文件清单 / stem→URL 映射） */
export function listNavIconsApi(): Promise<import("./custom-icons").CustomIconsPayload> {
  return request("/nav-icons");
}

/** 从链接下载图标到导航图标库；name 用作「按项目名匹配」的键 */
export function downloadNavIconApi(url: string, name: string): Promise<{ url: string; file: string }> {
  return request("/nav-icons/download", { method: "POST", body: JSON.stringify({ url, name }) });
}

/** 查询当前访问者的内外网分区（v1.50.36：服务端按请求来源 IP 与配置网段判定） */
export function getNetworkZoneApi(): Promise<{ zone: "intranet" | "internet"; ip: string }> {
  return request("/network-zone");
}

/** 检查堆栈更新 */
export function checkStackUpdatesApi(engineId: string, stackName?: string): Promise<{ stackName: string; containers: { name: string; hasUpdate: boolean }[] }[]> {
  return request(`/engines/${engineId}/stacks/check-updates`, {
    method: "POST",
    body: JSON.stringify({ stackName }),
  });
}

/** 获取更新调度器状态（上次/下次检查时间、统计） */
export function getSchedulerStatusApi(): Promise<SchedulerStatus> {
  return request("/update-scheduler/status");
}

/** 立即触发一次镜像更新检查（全部引擎） */
export function runSchedulerCheckApi(): Promise<SchedulerLastResult> {
  return request("/update-scheduler/check-now", { method: "POST" });
}

/** 检查某引擎镜像的版本更新；ref 传 repo:tag 时只检查该镜像 */
export function checkImageUpdatesApi(engineId: string, ref?: string): Promise<ImageUpdateSummaryView> {
  return request(`/engines/${engineId}/images/check-updates`, {
    method: "POST",
    body: JSON.stringify({ ref }),
  });
}

/** 读取某引擎最近一次镜像更新检查结果（未检查过返回 null） */
export function getImageUpdateStatusApi(engineId: string): Promise<ImageUpdateSummaryView | null> {
  return request(`/engines/${engineId}/images/update-status`);
}

/** 备份堆栈 */
export function backupStackApi(engineId: string, stackName: string): Promise<{ backupName: string }> {
  return request(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/backup`, { method: "POST" });
}

/** 恢复堆栈 */
export function restoreStackApi(engineId: string, stackName: string, backupName: string): Promise<void> {
  return request(`/engines/${engineId}/stacks/${encodeURIComponent(stackName)}/restore`, {
    method: "POST",
    body: JSON.stringify({ backupName }),
  });
}

// ============ 备份文件 API ============

/** 备份文件信息（DATA_DIR/backups 下的 .zip；历史 .tar.gz 仍会列出） */
export interface BackupFileInfo {
  name: string;
  size: number; // 字节
  mtime: string; // ISO 时间
}

/** 备份文件列表（与引擎无关，均为本机备份） */
export function fetchBackupsApi(): Promise<BackupFileInfo[]> {
  return request("/backups");
}

/** 单条权限问题诊断（后端 PermIssue，用于自解释提示与一键复制修复命令） */
export interface PermIssue {
  /** 相对展示路径，如 qinglong/.stack-meta.json */
  relPath: string;
  /** 绝对路径（可直接粘贴进终端） */
  absPath: string;
  code: string; // EACCES / EPERM
  scope: "self" | "parent";
  mode: string; // 八进制权限位，如 "600"
  uid: number;
  gid: number;
  owner: string;
  targetUid: number;
  targetUser: string;
  procUid: number;
  procUser: string;
  /** 人类可读的判定原因 */
  reason: string;
  /** 可直接复制的修复命令 */
  advice: string;
  /** 本次备份是否已自动修复 */
  autoFixed: boolean;
}

/** 立即备份的返回：skipped 为人类可读摘要，skippedDetails 为结构化诊断，fixed 为备份期自动修复项 */
export interface BackupCreateResult {
  backupName: string;
  size: number;
  skipped: string[];
  skippedDetails?: PermIssue[];
  fixed?: PermIssue[];
  /** 唯一的修复入口命令（检查 + 修复一步完成），服务端给出真实绝对路径 */
  fixCommand?: string;
}

/** 立即备份（全量：compose 堆栈 + 设置 + 引擎） */
export function createBackupApi(): Promise<BackupCreateResult> {
  return request("/backups", { method: "POST" });
}

/** 权限体检结果（只读扫描 compose 目录） */
export interface PermCheckResult {
  ok: boolean;
  checked: number;
  issues: PermIssue[];
  targetUid: number;
  targetUser: string;
  composeDir: string;
  /** 唯一的修复入口命令（检查 + 修复一步完成），服务端给出真实绝对路径 */
  fixCommand: string;
}

/** 权限体检（refresh=true 跳过 60s 缓存） */
export function checkPermissionsApi(refresh = false): Promise<PermCheckResult> {
  return request(`/system/permission-check${refresh ? "?refresh=1" : ""}`);
}

/** 从全量备份恢复（覆盖堆栈与设置/引擎文件） */
export function restoreBackupApi(backupName: string): Promise<{ message: string; stacks: number }> {
  return request(`/backups/${encodeURIComponent(backupName)}/restore`, { method: "POST" });
}

/** 上传本地备份文件并直接恢复（无需先存入备份列表；后端校验 zip 与 manifest） */
export async function restoreUploadedBackupApi(file: File): Promise<{ message: string; stacks: number }> {
  const res = await fetch(`${BASE}/backups/restore-upload`, {
    method: "POST",
    headers: { "Content-Type": "application/zip" },
    body: file,
  });
  const json = await res.json().catch(() => ({} as any));
  if (!res.ok || !json.success) {
    throw new Error(json.error || "恢复失败");
  }
  return json.data;
}

/** 删除备份文件 */
export function deleteBackupApi(backupName: string): Promise<void> {
  return request(`/backups/${encodeURIComponent(backupName)}`, { method: "DELETE" });
}

/**
 * 从 Content-Disposition 头解析服务端建议的文件名。
 * 优先取 RFC 5987 的 filename*=UTF-8''（非 ASCII 名），退化到普通 filename=。
 */
function parseContentDispositionFilename(disposition: string | null): string {
  if (!disposition) return "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (star) {
    try {
      return decodeURIComponent(star[1]);
    } catch {
      /* 解析失败则回退到普通 filename */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : "";
}

/** 用 objectURL 触发浏览器下载（与容器 CSV 导出保持同一套写法） */
function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "download";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 立即 revoke 会让部分浏览器来不及读取，延迟释放
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 下载服务端文件为浏览器下载（fetch → Blob → objectURL）。
 *
 * 为何不用 `<a href="/api/...">` 直连：那会让浏览器对 API 地址发起「顶层导航」，
 * 请求失败（401/500、反向代理拦截、iframe 沙箱禁止下载）时用户只会看到“点了没反应”，
 * 拿不到任何错误信息。改走 fetch 后与其它接口共用同一条鉴权链路（credentials: include），
 * 且能读取错误 JSON 抛出可展示的 ApiError。
 */
async function downloadAsBlob(url: string): Promise<string> {
  const res = await fetch(`${BASE}${url}`, { credentials: "include" });
  if (res.status === 401) {
    notifyUnauthorized(url);
    throw new ApiError("未登录或会话已过期", undefined, 401);
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiError(json?.error || `下载失败（HTTP ${res.status}）`, json?.code, res.status);
  }
  const blob = await res.blob();
  const filename = parseContentDispositionFilename(res.headers.get("content-disposition"));
  triggerBlobDownload(blob, filename);
  return filename;
}

/** 下载指定备份文件（返回实际文件名） */
export function downloadBackupApi(backupName: string): Promise<string> {
  return downloadAsBlob(`/backups/${encodeURIComponent(backupName)}/download`);
}

/** 导出全部配置（下载归档，返回实际文件名） */
export function exportConfigApi(): Promise<string> {
  return downloadAsBlob("/backups/export");
}

/** 批量操作堆栈（返回每个堆栈的成功/失败与命令输出） */
export function batchStackActionApi(engineId: string, action: "up" | "down" | "restart" | "pull" | "delete", stackNames: string[]): Promise<{ stackName: string; success: boolean; output?: string; error?: string }[]> {
  return request(`/engines/${engineId}/stacks/batch/${action}`, {
    method: "POST",
    body: JSON.stringify({ stackNames }),
  });
}

/** 活动日志分页返回结构（通知中心已改为持久化事件日志，支持分页） */
export interface ActivityPage {
  items: ActivityLog[];
  total: number;
  hasMore: boolean;
}

/** 分页获取活动日志（通知中心持久化事件日志） */
export function fetchActivitiesPage(engineId: string, limit = 50, offset = 0): Promise<ActivityPage> {
  return request<ActivityPage>(`/engines/${engineId}/activity?limit=${limit}&offset=${offset}`);
}

/** 取活动日志第一页（兼容旧用法，仅返回 items） */
export function fetchEngineActivity(engineId: string): Promise<ActivityLog[]> {
  return fetchActivitiesPage(engineId, 50, 0).then((r) => r.items);
}

// ============ 系统设置 API ============

/** 获取系统设置 */
export function fetchSettings(): Promise<SystemSettings> {
  return request<SystemSettings>("/settings");
}

/** 保存系统设置 */
export function saveSettingsApi(settings: SystemSettings): Promise<SystemSettings> {
  return request<SystemSettings>("/settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

// ============ 导航分区 API（独立通道，v1.52.0 升级为分区→分组→卡片三级结构） ============

/** 获取导航分区（含旧 settings.json / 旧 {groups} 一次性迁移为默认分区） */
export function fetchNavGroups(): Promise<NavZone[]> {
  return request<NavZone[]>("/nav-groups");
}

/** 保存导航分区（归一化后落盘，不借道 /settings） */
export function saveNavGroupsApi(zones: NavZone[]): Promise<NavZone[]> {
  return request<NavZone[]>("/nav-groups", {
    method: "PUT",
    body: JSON.stringify(zones),
  });
}

// ============ 导航页「页面设置」API（整页外观/环境，v1.51.8，独立通道） ============

/** 获取导航页「页面设置」（整页背景/天气/内外网默认模式/白昼） */
export function fetchNavPageSettings(): Promise<NavPageSettings> {
  return request<NavPageSettings>("/nav-page-settings");
}

/** 保存导航页「页面设置」（归一化后落盘，不借道 /settings） */
export function saveNavPageSettingsApi(settings: NavPageSettings): Promise<NavPageSettings> {
  return request<NavPageSettings>("/nav-page-settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

/**
 * 上传导航页背景图（本地图片）→ 返回可访问 URL（/api/nav-assets/<file>）。
 * 以原始二进制 + X-Filename 头上传（复用服务端净化/防穿越逻辑），不走 JSON request 助手。
 */
export async function uploadNavAssetApi(blob: Blob, filename: string): Promise<{ url: string }> {
  const res = await fetch(`${BASE}/nav-assets`, {
    method: "POST",
    headers: {
      "X-Filename": encodeURIComponent(filename || `bg-${Date.now()}.png`),
      "Content-Type": blob.type || "image/png",
    },
    credentials: "include",
    body: blob,
  });
  // ★ 非 JSON 响应（如服务端异常 HTML 错误页）不能笼统报「响应解析失败」，附 HTTP 状态码便于定位
  const json = await res.json().catch(() => ({
    success: false,
    error: `背景图上传失败（HTTP ${res.status}，服务端未返回 JSON）`,
  }));
  if (!res.ok || !json.success) throw new ApiError(json.error || "背景图上传失败");
  if (res.status === 401) notifyUnauthorized("/nav-assets");
  return json.data as { url: string };
}

// ============ 导航页壁纸库（v1.53.18，绑定目录即播放列表） ============

/** 壁纸条目（与 server/wallpapers.ts 的 WallpaperEntry 对齐） */
export interface WallpaperEntry {
  name: string;
  url: string;
  sizeBytes: number;
  mtimeMs: number;
}

/** 天气预报（v1.54.0，服务端代理和风/心知，key 不下发浏览器） */
export function getNavWeatherApi(): Promise<{
  ok: boolean;
  provider: "qweather" | "xinzhi" | "";
  temp?: number;
  text?: string;
  humidity?: number;
  updatedAt?: string;
  error?: string;
}> {
  return request<{ ok: boolean; provider: "qweather" | "xinzhi" | ""; temp?: number; text?: string; humidity?: number; updatedAt?: string; error?: string }>("/nav-weather", { method: "GET" });
}

/** 待办/备忘录（v1.57.0，照搬 FlatNas 待办组件） */
export interface NavTodoEntry { id: string; text: string; done: boolean; createdAt: string; doneAt?: string }

export function getNavTodosApi(): Promise<NavTodoEntry[]> {
  return request<NavTodoEntry[]>("/nav-todos", { method: "GET" });
}

export function saveNavTodosApi(todos: NavTodoEntry[]): Promise<NavTodoEntry[]> {
  return request<NavTodoEntry[]>("/nav-todos", { method: "POST", body: JSON.stringify({ todos }) });
}

/** 访客统计上报（v1.56.0，照搬 FlatNas 页脚访客统计）：导航页挂载调用一次 */
export function recordNavVisitApi(): Promise<{ total: number; today: number }> {
  return request<{ total: number; today: number }>("/nav-visit", { method: "POST" });
}

/** 列出壁纸库（绑定目录全部合格图片，按修改时间倒序） */
export function listNavWallpapersApi(): Promise<{
  dir: string;
  defaultDir: string;
  error: string;
  entries: WallpaperEntry[];
}> {
  return request<{ dir: string; defaultDir: string; error: string; entries: WallpaperEntry[] }>("/nav-wallpapers", { method: "GET" });
}

/** 上传单张壁纸（原始二进制 + X-Filename 头，与 nav-assets 同模式） */
export async function uploadWallpaperApi(blob: Blob, filename: string): Promise<{ url: string; file: string }> {
  const res = await fetch(`${BASE}/nav-wallpapers/upload`, {
    method: "POST",
    headers: {
      "X-Filename": encodeURIComponent(filename || `wallpaper-${Date.now()}.png`),
      "Content-Type": blob.type || "image/png",
    },
    credentials: "include",
    body: blob,
  });
  const json = await res.json().catch(() => ({
    success: false,
    error: `壁纸上传失败（HTTP ${res.status}，服务端未返回 JSON）`,
  }));
  if (!res.ok || !json.success) throw new ApiError(json.error || "壁纸上传失败");
  if (res.status === 401) notifyUnauthorized("/nav-wallpapers");
  return json.data as { url: string; file: string };
}

/** 删除单张壁纸（前端二次确认后调用） */
export function removeWallpaperApi(name: string): Promise<{ file: string }> {
  return request<{ file: string }>(`/nav-wallpapers/${encodeURIComponent(name)}`, { method: "DELETE" });
}

/** 检测服务器上可用的 Compose 命令 */
export function detectComposeModes(): Promise<{ plugin: boolean; standalone: boolean }> {
  return request<{ plugin: boolean; standalone: boolean }>("/compose-modes");
}

/** 提权方式：root 直接执行 / sudo -n 免密 / 无能力 */
export type ElevateMode = "root" | "sudo" | "none";

/** 宿主机 /etc/docker/daemon.json 的内容与读写能力 */
export interface DaemonConfigInfo {
  path: string;
  exists: boolean;
  /** 运行本服务的系统用户 */
  runAs: string;
  isRoot: boolean;
  sudoAvailable: boolean;
  elevate: ElevateMode;
  canRead: boolean;
  canWrite: boolean;
  canRestart: boolean;
  /** daemon.json 中的 registry-mirrors */
  registryMirrors: string[];
  /** 除 registry-mirrors 之外的配置键（写入时原样保留） */
  otherKeys: string[];
  raw: string;
  parseError?: string;
  error?: string;
  /** 无权限时的修复建议 */
  hint?: string;
}

export interface DaemonConfigWriteResult {
  ok: boolean;
  /** 内容是否变化（未变化则无需重启） */
  changed: boolean;
  backupPath?: string;
  content?: string;
  elevate?: ElevateMode;
  output?: string;
  error?: string;
  hint?: string;
}

export interface RestartDockerResult {
  ok: boolean;
  command?: string;
  output: string;
  error?: string;
}

/** 读取宿主机 Docker 守护进程配置（/etc/docker/daemon.json） */
export function fetchDaemonConfig(): Promise<DaemonConfigInfo> {
  return request<DaemonConfigInfo>("/system/daemon-config");
}

/** 重新探测提权能力（配好 sudoers 后无需重启服务） */
export function refreshDaemonPrivileges(): Promise<{
  isRoot: boolean;
  sudo: boolean;
  user: string;
  info: DaemonConfigInfo;
}> {
  return request<{ isRoot: boolean; sudo: boolean; user: string; info: DaemonConfigInfo }>(
    "/system/daemon-config/refresh-privileges",
    { method: "POST" }
  );
}

/** 写入整份 /etc/docker/daemon.json（设置页 JSON 编辑器：内容即文件内容） */
export function saveDaemonConfigContent(content: string): Promise<DaemonConfigWriteResult> {
  return request<DaemonConfigWriteResult>("/system/daemon-config", {
    method: "PUT",
    body: JSON.stringify({ content }),
  });
}

/** 重启宿主机 Docker 服务 */
export function restartDockerApi(): Promise<RestartDockerResult> {
  return request<RestartDockerResult>("/system/docker/restart", { method: "POST" });
}

// ============ 系统更新（OTA） API ============

/** 获取当前应用版本与安装目录 */
export function fetchAppVersion(): Promise<{ version: string; installDir: string }> {
  return request<{ version: string; installDir: string }>("/system/version");
}

/** 检查 GitHub Releases 是否有新版本 */
export function checkUpdateApi(): Promise<import("./types").UpdateInfo> {
  return request<import("./types").UpdateInfo>("/system/update/check");
}

/** 下载并应用更新（替换二进制后进程退出，由 systemd 拉起新版本） */
export function applyUpdateApi(): Promise<{ message: string }> {
  return request<{ message: string }>("/system/update/apply", { method: "POST" });
}

/** 取消正在进行的系统升级（下载 / 解压 / 替换阶段均可；取消后状态回 idle） */
export function cancelUpdateApi(): Promise<{ message: string }> {
  return request<{ message: string }>("/system/update/cancel", { method: "POST" });
}

/** 获取更新进度（前端轮询） */
export function fetchUpdateStatusApi(): Promise<import("./types").UpdateState> {
  return request<import("./types").UpdateState>("/system/update/status");
}

/** 上传本地 zip 更新包（仅保存，不立即执行；进度由手动「更新」按钮触发） */
export interface UploadUpdateHandlers {
  /** 上传进度：已发送字节 / 总字节（来自 XMLHttpRequest.upload.onprogress，fetch 观测不到请求体上传进度） */
  onProgress?: (sent: number, total: number) => void;
}

export function uploadUpdateZipApi(
  file: File,
  handlers: UploadUpdateHandlers = {}
): Promise<{ fileName: string; size: number; uploadedAt: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE}/system/update/upload`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Content-Type", "application/zip");
    // 透传原始文件名（服务端固定重命名为 pending-update.zip，需靠此 Header 保留真实包名用于展示）
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name));

    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    // 上传进度：XHR 可观测请求体发送字节；fetch 不行
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) handlers.onProgress?.(e.loaded, e.total);
    };
    xhr.upload.onload = () => {
      // 发送完毕：拉满到文件总字节（避免个别浏览器 lengthComputable 缺失导致卡 99%）
      handlers.onProgress?.(file.size, file.size);
    };

    xhr.onload = () => {
      if (settled) return;
      // 鉴权失败发生在路由之前，是普通 JSON 响应（非流）
      if (xhr.status === 401) {
        if (typeof window !== "undefined") window.dispatchEvent(new Event("auth:unauthorized"));
        finish(() => reject(new ApiError("会话已失效，请重新登录", undefined, 401)));
        return;
      }
      let data: any = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        /* 非 JSON：走下方失败分支 */
      }
      if (xhr.status < 200 || xhr.status >= 300 || !data?.success) {
        finish(() => reject(new ApiError(data?.error || `更新包上传失败（${xhr.status}）`)));
        return;
      }
      finish(() => resolve(data.data as { fileName: string; size: number; uploadedAt: string }));
    };
    xhr.onerror = () => {
      if (settled) return;
      finish(() => reject(new ApiError("网络错误，更新包上传失败")));
    };

    xhr.send(file);
  });
}

/** 查询已上传、待应用的本地更新包 */
export function fetchPendingUploadApi(): Promise<{ exists: boolean; fileName?: string; size?: number; uploadedAt?: string; ttlMs?: number; expiresAt?: string }> {
  return request<{ exists: boolean; fileName?: string; size?: number; uploadedAt?: string; ttlMs?: number; expiresAt?: string }>("/system/update/local");
}

/** 应用已上传的本地更新包（手动「更新」按钮触发，跳过 GitHub 下载） */
export function applyLocalUpdateApi(): Promise<{ message: string }> {
  return request<{ message: string }>("/system/update/apply-local", { method: "POST" });
}

/** 主动丢弃已上传、待应用的本地更新包（手动「丢弃」或倒计时归零时调用） */
export function discardPendingUploadApi(): Promise<{ message: string }> {
  return request<{ message: string }>("/system/update/local", { method: "DELETE" });
}

// ============ 应用详情 / 应用日志 / 目录镜像（系统设置） ============

/** 应用详情与安装位置：版本 / 运行态 / 各目录路径与占用（只读） */
export function fetchAppInfoApi(): Promise<AppInfo> {
  return request<AppInfo>("/system/app-info");
}

/** 应用日志：文件列表 + 日志目录总占用 + 当前保留策略 */
export function fetchAppLogsApi(): Promise<LogListResult> {
  return request<LogListResult>("/applogs");
}

/** 读取单个日志文件的尾部内容（默认 500 行，最多 5000 行） */
export function fetchAppLogTailApi(name: string, tail = 500): Promise<LogTailResult> {
  return request<LogTailResult>(`/applogs/${encodeURIComponent(name)}?tail=${tail}`);
}

/** 下载单个日志文件（返回实际文件名） */
export function downloadAppLogApi(name: string): Promise<string> {
  return downloadAsBlob(`/applogs/${encodeURIComponent(name)}/download`);
}

/** 打包导出全部日志为 zip（返回实际文件名） */
export function exportAppLogsApi(): Promise<string> {
  return downloadAsBlob("/applogs/export");
}

/** 删除单个日志文件（当天正在写入的日志后端会拒绝） */
export function deleteAppLogApi(name: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/applogs/${encodeURIComponent(name)}`, { method: "DELETE" });
}

/** 按保留策略立即清理一次日志 */
export function pruneAppLogsApi(): Promise<LogPruneResult> {
  return request<LogPruneResult>("/applogs/prune", { method: "POST" });
}

/** 立即执行一次日志打包（忽略间隔；v1.41.6） */
export function packAppLogsApi(): Promise<LogPackResult & { pack?: LogPackConfig; archives?: LogArchiveInfo[] }> {
  return request("/applogs/pack", { method: "POST" });
}

/** 删除单个日志归档包（v1.41.6） */
export function deleteAppLogArchiveApi(
  name: string
): Promise<{ name: string; pack?: LogPackConfig; archives?: LogArchiveInfo[] }> {
  return request(`/applogs/archive/${encodeURIComponent(name)}`, { method: "DELETE" });
}

/** 目录镜像运行态（两个源的配置 / 目标 / 上次同步结果 / 监听是否生效） */
export function fetchMirrorStatusApi(): Promise<MirrorRuntimeState[]> {
  return request<MirrorRuntimeState[]>("/mirror/status");
}

/** 立即全量同步一次目录镜像（不等 1 秒防抖 / 60 秒轮询） */
export function syncMirrorNowApi(): Promise<MirrorRuntimeState[]> {
  return request<MirrorRuntimeState[]>("/mirror/sync", { method: "POST" });
}

/** 通知自检状态：两个通道是否配齐、哪些事件开关没有触发源 */
export function fetchNotifyStatusApi(): Promise<NotifyRuntimeStatus> {
  return request<NotifyRuntimeStatus>("/notify/status");
}

/** 发送测试通知（忽略事件开关与去重，直接走一遍 Webhook / 邮件） */
export function testNotifyApi(): Promise<NotifyTestResult> {
  return request<NotifyTestResult>("/notify/test", { method: "POST" });
}
