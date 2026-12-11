// ============ 基础类型 ============

export type ContainerStatus = "running" | "stopped" | "paused" | "restarting" | "updating";

/** 容器内单条文件/目录条目（容器文件浏览器用） */
export interface ContainerFileEntry {
  name: string;
  /** 容器内绝对路径 */
  path: string;
  size: number;
  /** mtime，ISO 字符串 */
  mtime: string;
  /** 10 位权限串，如 `drwxr-xr-x` */
  mode: string;
  isDir: boolean;
  isSymlink: boolean;
  /** 符号链接目标（仅 isSymlink 时有值） */
  target?: string;
}
export type StackStatus = "running" | "stopped" | "paused" | "restarting" | "partial" | "error" | "updating";
export type RestartPolicy = "always" | "unless-stopped" | "on-failure" | "no";
export type NetworkMode = "bridge" | "host" | "macvlan" | "custom";
export type PullPolicy = "always" | "ifnotpresent";

// ============ 容器相关 ============

export interface PortMapping {
  host: string;
  container: string;
  protocol: "tcp" | "udp";
}

export interface VolumeMapping {
  hostPath: string;
  containerPath: string;
  mode: "rw" | "ro";
  /** 挂载类型：bind = 宿主目录绑定（hostPath 为宿主路径）；volume = 命名卷（hostPath 为卷名）。缺省视为 bind（模板等旧数据） */
  type?: "bind" | "volume";
}

export interface EnvVar {
  key: string;
  value: string;
}

export interface ContainerStats {
  cpuPercent: number;
  memoryUsage: number; // MB
  memoryLimit: number; // MB
  netInput: number; // KB
  netOutput: number; // KB
  blockInput: number; // KB
  blockOutput: number; // KB
}

/** 引擎级资源汇总（仪表盘资源监控，真实数据） */
export interface EngineResourceStats {
  ncpu: number;
  memTotalMB: number;
  runningContainers: number;
  sampledContainers: number;
  cpuPercent: number; // 运行容器 CPU 合计（%）
  cpuMaxPercent: number; // ncpu * 100
  memoryUsageMB: number; // 运行容器内存合计（MB）
  imageDiskMB: number; // 镜像磁盘占用（MB）
  volumeDiskMB: number; // 数据卷磁盘占用（MB）
  netRxKBps: number; // 实时接收速率（KB/s，与上次采样差分）
  netTxKBps: number; // 实时发送速率（KB/s，与上次采样差分）
  blockReadKB: number;
  blockWriteKB: number;
  serverVersion: string;
  /** 各物理核实时使用率（仅本机 socket 引擎可读 /proc/stat；远程引擎为空数组） */
  cpuCores: { name: string; percent: number }[];
  /**
   * 宿主机整机 CPU 使用率（%，/proc/stat 聚合行 `cpu ` 差分，覆盖全部进程含非容器）：
   * 仅本机 socket 引擎有值；远程引擎 / 首采无基线为 null ⇒ 前端回落旧的「单条整体负载」展示。
   */
  hostCpuPercent: number | null;
  /** 已安装内存（MB）：本机引擎取 /proc/meminfo，远程回退 Docker MemTotal */
  memInstalledMB: number;
  /** 宿主机空闲内存（MB）：仅本机引擎有值，否则 0 */
  memFreeMB: number;
  /** 系统占用（MB）= 宿主机已用 - Docker 已用；仅本机引擎有值，否则 0 */
  memSystemMB: number;
  /** 主板最大支持内存（MB）：非 root 通常读不到 DMI → 0（前端显示「—」） */
  memMaxSupportedMB: number;
  /** 宿主机磁盘利用率（仅本机引擎，远程为空数组） */
  disks: DiskStat[];
  /** 逐网口实时速率（仅本机 socket 引擎可读 /proc/net/dev；远程引擎为空数组） */
  netIfaces: NetIfaceStat[];
  /** 显卡实时监测（仅本机 socket 引擎可采集；远程引擎为空数组）。null 字段 = 读不到（无权限/无驱动） */
  gpus: GpuStat[];
  /** 宿主机正常运行时间（秒）：读 /proc/uptime，读不到（远程引擎 / 非 Linux）为 0 → 前端显示「—」 */
  hostUptimeSec: number;
  // ───────── 宿主机库存（系统设置 → 硬件信息页 + 处理器/内存图标 tooltip） ─────────
  /** 主机名称：本机读 os.hostname()，远程回退 docker.info.Name */
  hostName: string;
  /** 发行版本：本机读 /etc/os-release PRETTY_NAME，远程回退 docker.info.OperatingSystem */
  osName: string;
  /** 内核版本：docker.info.KernelVersion（所有引擎可读） */
  kernelVersion: string;
  /** 系统类型/架构：本机 os.arch()（x64→x86_64），远程回退 docker.info.Architecture */
  arch: string;
  /** 主机地址：本机首个非回环 IPv4，远程为 "" */
  hostAddress: string;
  /** 启动时间（秒级时间戳）：本机 = now - uptime，否则 0 */
  bootTimeSec: number;
  /** CPU 型号（本机 /proc/cpuinfo，远程为 ""） */
  cpuModel: string;
  /** CPU 物理核心数（本机 /proc/cpuinfo，远程为 0） */
  cpuPhysicalCores: number;
  /** CPU 逻辑核心数（本机 /proc/cpuinfo，远程 = NCPU） */
  cpuLogicalCores: number;
  /** CPU 频率（MHz，本机 /proc/cpuinfo，远程为 0） */
  cpuMhz: number;
}

/** 资源时间序列单点（服务端 1s 采样，最多保留 5 分钟） */
export interface ResourceSample {
  ts: number;
  memSystemMB: number;
  memDockerMB: number;
  netRxKBps: number;
  netTxKBps: number;
  /** 运行容器 CPU 合计（%），与 EngineResourceStats.cpuPercent 同源 */
  cpuPercent: number;
  /**
   * 宿主机整机 CPU 使用率（%，/proc/stat 聚合行差分）：仅本机 socket 引擎有值；
   * 远程引擎 / 首采无基线时缺省（前端回落旧展示；曲线沿用上一个有效值）。
   */
  hostCpuPercent?: number;
  /**
   * 逐网口速率（KB/s）：键 = 网口名（含 Docker 网桥 docker0 / br-xxxx）。
   * 仅本机 socket 引擎有值；远程引擎缺省（前端回退到合计口径）。
   */
  netIfaces?: Record<string, { rx: number; tx: number }>;
  /**
   * 逐磁盘速率与利用率：键 = 设备名（`sda` / `nvme0n1` …）。
   * `read` / `write` 单位 **MB/s**，`busy` 单位 **%`。
   * 仅本机 socket 引擎有值；远程引擎缺省（磁盘磁贴显示「无曲线」）。
   */
  disks?: Record<string, { read: number; write: number; busy: number }>;
  /**
   * 显卡实时监测：型号 / 核显独显 / 利用率% / 显存 / 温度。
   * 仅本机 socket 引擎有值；远程引擎缺省（显卡磁贴显示「无 GPU」）。
   * 单卡字段为 null 表示读不到（无权限 / 无驱动），前端显示「—」。
   */
  gpus?: GpuStat[];
}

/** 宿主机磁盘统计（/proc/diskstats 差分） */
export interface DiskStat {
  name: string;
  readMBps: number;
  writeMBps: number;
  busyPct: number;
  active: boolean;
  /** 该盘各分区文件系统类型（远程引擎为空数组） */
  fstypes: string[];
  /** 整盘温度（℃）：读 sysfs hwmon，无需 root；无传感器 / 缺 drivetemp 模块为 null */
  tempC: number | null;
}

/** 单个网口的实时速率（/proc/net/dev 差分；仅本机 socket 引擎有值） */
export interface NetIfaceStat {
  name: string;
  rxKBps: number;
  txKBps: number;
}

/** 显卡实时监测（仪表盘「显卡」磁贴） */
export interface GpuStat {
  /** 展示顺序（0 起） */
  index: number;
  /** 型号（经 pci.ids 解析，或 nvidia-smi 回退） */
  model: string;
  /** 厂商名（Intel / NVIDIA / AMD / …） */
  vendor: string;
  /** 厂商 PCI ID（0x8086 → "8086"） */
  vendorId: string;
  /** 核显 / 独显 / 未知（非 root 服务按厂商粗分，仅作展示提示） */
  type: "integrated" | "discrete" | "unknown";
  /** GPU 利用率（%，0–100）；读不到为 null */
  usagePercent: number | null;
  /** 显存已用（MB）；共享显存或读不到为 null */
  memoryUsedMB: number | null;
  /** 显存总量（MB）；同上 */
  memoryTotalMB: number | null;
  /** 核心温度（℃）；读不到为 null */
  tempC: number | null;
}

/** 网络曲线的可选接口（本机网口 + Docker 网桥虚拟网卡） */
export interface NetInterfaceOption {
  /** 网口名（= /proc/net/dev 的键，前端据此在样本里取数） */
  name: string;
  /** 展示名：Docker 网桥带网络名（如 `iotdb-net (bridge)`），否则就是网口名 */
  label: string;
  kind: "host" | "docker";
}

/** 镜像拉取任务（后台任务系统） */
export interface PullTask {
  id: string;
  engineId: string;
  image: string;
  status: "pulling" | "success" | "error" | "canceled";
  startedAt: number;
  endedAt?: number;
  error?: string;
  /** 各镜像层进度（Downloading / Extracting / Pull complete ...） */
  layers: { id: string; status: string; progress?: string; current?: number; total?: number }[];
  /** 最近输出行（详情弹窗展示） */
  outputTail: string[];
}

/** 自定义彩色标签（系统设置「标签管理」维护的全局标签库条目）。
 * 标签挂载在堆栈编辑器的 LABELS 页每个服务条目上，交叉引用后同步到容器/堆栈列表展示。 */
export interface ResourceTag {
  id: string;
  name: string;
  /** 色板中的 6 位十六进制色值，如 "#ef4444" */
  color: string;
}

export interface Container {
  id: string;
  name: string;
  image: string;
  imageId?: string; // 完整镜像 ID (sha256:...)，用于交叉引用解析镜像名
  status: ContainerStatus;
  ports: PortMapping[];
  /** 持久化目录映射（来自 Docker Mounts：bind = 宿主路径，volume = 命名卷） */
  volumes: VolumeMapping[];
  ip: string;
  uptime: string;
  autoStart: boolean;
  restartPolicy: string; // always / unless-stopped / on-failure / no
  icon?: string;
  stackId?: string; // 所属堆栈
  networkMode: NetworkMode;
  createdAt: string;
  stats?: ContainerStats;
  hasUpdate?: boolean;
  webuiUrl?: string;
  /** LABELS 页配置的 WebUI 端口（v1.50.36）：内网模式用「浏览器地址栏 host + 此端口」拼 WebUI 地址 */
  webuiPort?: string;
  /** LABELS 页配置的 WebUI 协议（v1.65.7，http/https，缺省 http）：内网地址按此协议拼接 */
  webuiScheme?: "http" | "https";
  /** 服务描述（v1.46.3，来自所属堆栈 LABELS 页，按服务名匹配透传） */
  description?: string;
  /** 来自所属堆栈 LABELS 页的彩色标签（完整对象，直接带颜色渲染） */
  tags?: ResourceTag[];
}

// ============ 模板相关 ============

export interface ContainerTemplate {
  id: string;
  name: string;
  icon?: string;
  description: string;
  image: string;
  pullPolicy: PullPolicy;
  networkMode: NetworkMode;
  ports: PortMapping[];
  volumes: VolumeMapping[];
  env: EnvVar[];
  // 高级配置
  puid?: string;
  pgid?: string;
  memoryLimit?: number; // MB
  cpuLimit?: number;
  cpuShares?: number;
  restartPolicy: RestartPolicy;
  extraHosts?: string[];
  shmSize?: string;
  devices?: string[];
  privileged?: boolean;
  extraArgs?: string;
  category: string;
  createdAt: string;
}

export interface StackTemplate {
  id: string;
  name: string;
  icon?: string;
  description: string;
  composeContent: string;
  envContent: string;
  category: string;
  createdAt: string;
}

// ============ 堆栈相关 ============

export interface StackContainer {
  name: string;
  /** 真实容器短 id（12 位，v1.43.29 起后端带出；容器页「堆栈」列精确匹配用） */
  containerId?: string;
  /** 真实容器名（compose container_name 自定义时 ≠ 服务名） */
  containerName?: string;
  image: string;
  tag: string;
  status: ContainerStatus;
  network: string;
  ip: string;
  ports: string; // 合并格式：宿主机端口:容器端口/协议（如 8807:8080/tcp），逗号分隔多条
  hasUpdate: boolean;
  sha256?: string;
  isPinned?: boolean; // @sha256 引用
}

export interface StackWebUILabel {
  serviceName: string;
  /** 服务描述（v1.44.1，LABELS 页展示；随 webuiLabels 全量落盘 meta） */
  description?: string;
  iconUrl: string;
  /** WebUI 协议（v1.65.7，LABELS 页与端口同排下拉；缺省按 http 处理，历史 label 无该字段亦回落 http） */
  webuiScheme?: "http" | "https";
  webuiPort: string;
  webuiUrl: string;
  defaultShell: string;
  /** 该服务（对应实际容器）挂载的彩色标签（来自全局标签库的快照对象） */
  tags?: ResourceTag[];
}

export interface StackSettings {
  name: string;
  description: string;
  iconUrl: string;
  defaultProfiles: string[];
  externalComposePath: string;
  externalEnvPath: string;
  autoStart: boolean;
  forceRecreate: boolean;
  dockerTimeout: number;
  stopTimeout: number;
  autoUpdateEnabled: boolean;
  autoUpdateMode: "notify" | "auto";
  /** 堆栈级标签（编辑堆栈 → SETTINGS 页选择，与容器/标签库共用同一套标签）；存于 .stack-meta.json 顶层 */
  tags?: ResourceTag[];
  /**
   * v1.65.3 备注（编辑堆栈 → SETTINGS 页，多行纯文本）：
   * 只写 .stack-meta.json 的 settings 子对象，不进 compose / 不影响启动；用于维护窗口、依赖关系、迁移备忘等。
   */
  remark?: string;
}

export interface Stack {
  id: string;
  name: string;
  status: StackStatus;
  totalContainers: number;
  runningContainers: number;
  uptime: string;
  description: string;
  composeFilePath: string;
  autoStart: boolean;
  restartPolicy?: string;
  icon?: string;
  containers: StackContainer[];
  hasBuild: boolean; // 是否检测到 build: 字段
  hasUpdate: boolean;
  locked: boolean; // 是否正在执行操作
  isIndirect: boolean; // 间接堆栈
  isGitSource: boolean;
  profiles: string[];
  settings: StackSettings;
  envContent: string;
  webuiLabels: StackWebUILabel[];
  composeContent: string;
}

// ============ 镜像相关 ============

export interface DockerImage {
  id: string;
  repository: string;
  tag: string;
  size: string;
  createdAt: string;
  /** 创建时间原始毫秒时间戳（表头排序用；createdAt 为相对时间展示串不可排） */
  createdTs: number;
  associatedContainers: string[]; // 关联容器名称列表
  associatedCount: number;        // 关联容器数量
  isDangling: boolean;
  sha256: string;
}

/** 镜像锁定记录（服务端持久化于 config/image-locks.json） */
export interface ImageLock {
  /** 镜像 sha256（不含 `sha256:` 前缀） */
  id: string;
  /** `repo:tag`；悬空镜像为空字符串 */
  ref: string;
  /** 加锁时间戳（ms） */
  at: number;
}

/** 单个镜像的版本更新检查明细（后端 checkAllImageUpdates） */
export interface ImageUpdateDetail {
  engineId: string;
  image: string;        // repo:tag
  refs?: string[];      // 同一 digest 上的全部 repo:tag（多 tag 镜像逐行匹配用）
  hasUpdate: boolean;
  currentSha: string;   // 本地 RepoDigest 的 sha256
  latestSha: string;    // 远程 registry manifest digest 的 sha256
}

/** 某引擎镜像更新检查结果（手动检查返回 / 缓存读取） */
export interface ImageUpdateSummaryView {
  engineId: string;
  checked: number;
  updates: number;
  details: ImageUpdateDetail[];
  at: string; // ISO
}

/** 镜像管理页使用的检查结果视图：按 repo:tag 摊平，便于表格逐行匹配 */
export interface ImageUpdateStatusView {
  at: string;
  checked: number;
  updates: number;
  byRef: Record<string, boolean>;
}

// ============ 数据卷相关 ============

export interface DockerVolume {
  id: string;
  name: string;
  driver: string; // local, nfs, etc.
  mountpoint: string;
  size: string;
  createdAt: string;
  /** 创建时间毫秒时间戳（表头排序用；解析失败为 0） */
  createdTs: number;
  associatedContainers: string[];
  labels?: { key: string; value: string }[];
  options?: { key: string; value: string }[];
  inUse: boolean;
}

// ============ 网络相关 ============

/** 网络下挂载的容器（含其在此网络内的 IP） */
export interface DockerNetworkContainer {
  id: string;
  name: string;
  ipv4?: string;
  ipv6?: string;
}

/** 单个 Docker 网络（含关联的容器与其累计收发字节） */
export interface DockerNetwork {
  id: string;
  name: string;
  driver: string; // bridge / overlay / macvlan / host / null ...
  scope: string; // local / swarm / global
  enableIPv6: boolean;
  internal: boolean; // 是否仅内部通信（不可访问外网）
  attachable: boolean;
  ingress: boolean; // 是否为 swarm 入口网络
  subnet?: string;
  gateway?: string;
  ipv6Subnet?: string;
  ipv6Gateway?: string;
  /** 关联容器（网络 ↔ 容器映射） */
  containers: DockerNetworkContainer[];
  /** 下行（接收）累计字节：关联容器在此网络上的 RxBytes 之和 */
  rxBytes: number;
  /** 上行（发送）累计字节：关联容器在此网络上的 TxBytes 之和 */
  txBytes: number;
  created: string;
  options: { key: string; value: string }[];
  labels: { key: string; value: string }[];
}

/** 创建 / 编辑网络的入参（Docker 不支持原地编辑，编辑 = 删除后用相同配置重建） */
export interface NetworkCreateOptions {
  name: string;
  driver?: string;
  subnet?: string;
  gateway?: string;
  options?: Record<string, string>;
  labels?: Record<string, string>;
}

// ============ 系统设置 ============

/** 单个 Docker Engine 连接 */
export interface DockerEngine {
  id: string;
  name: string; // 用户自定义名称
  connectionType: "socket" | "tcp" | "ssh";
  socketPath: string;
  tcpAddress: string;
  // SSH 连接参数
  sshHost: string;
  sshPort: number;
  sshUsername: string;
  sshAuthType: "password" | "key";
  sshPassword: string;
  sshKey: string;
  sshPassphrase: string;
  status: "connected" | "disconnected" | "error";
  dockerVersion?: string; // 连接成功后获取，如 "v24.0.7"
  errorMessage?: string; // 连接失败时的错误信息
}

export interface DockerConfig {
  engines: DockerEngine[];
  activeEngineId: string; // 当前选中的引擎
  defaultRestartPolicy: RestartPolicy;
  defaultNetworkMode: NetworkMode;
  pollingInterval: number; // seconds
  // 默认环境变量（全局）
  puid: string;
  pgid: string;
  tz: string;
  // 存储路径
  composeStoragePath: string; // docker-compose.yml 默认存储目录
  // Compose 命令模式: "auto" | "plugin" | "standalone"
  composeMode: "auto" | "plugin" | "standalone";
  // 菜单显示语言: "en" | "zh"
  menuLanguage: "en" | "zh";
  // 日志级别: "debug" | "info" | "warn" | "error"
  logLevel: "debug" | "info" | "warn" | "error";
  // 镜像加速源列表，与宿主机 /etc/docker/daemon.json 的 registry-mirrors 双向同步
  registryMirrors: string[];
  // 拉取时是否把镜像名改写为 <加速源>/<仓库>（旧版兼容开关，默认 false，改由 daemon.json 生效）
  rewriteImageNames?: boolean;
}

export interface RegistryConfig {
  id: string;
  name: string;
  url: string;
  username: string;
  password: string;
  isMirror: boolean;
}

/**
 * 密钥字段的「清除」哨兵值 —— ⚠️ 必须与后端 `server/settings.ts` 的 `SECRET_CLEAR` 完全一致
 *（`scripts/check-secrets.ts` 有跨文件断言）。
 *
 * 契约（提交设置时该字段的三种取值）：
 *   - `""`            ⇒ 保持原值不变（前端拿不到明文，留空即「不改」）
 *   - `SECRET_CLEAR`  ⇒ 清空该密钥
 *   - 其它字符串      ⇒ 作为新明文提交（后端落盘前会用 AES-256-GCM 加密）
 */
export const SECRET_CLEAR = "__CLEAR__";

export interface NotificationConfig {
  webhookEnabled: boolean;
  webhookUrl: string;
  /**
   * ⚠️ HMAC-SHA256 签名密钥。**只写不读**：`GET /api/settings` 永远返回空串，
   * 是否已设置看 `webhookSecretSet`。
   */
  webhookSecret: string;
  /** 服务端是否已存有该密钥（脱敏响应里给出） */
  webhookSecretSet?: boolean;
  emailEnabled: boolean;
  emailSmtp: string;
  emailPort: number;
  emailUser: string;
  /** ⚠️ SMTP 密码。同样**只写不读**，落盘为 AES-256-GCM 密文；是否已设置看 `emailPasswordSet` */
  emailPassword: string;
  /** 服务端是否已存有该密码（脱敏响应里给出） */
  emailPasswordSet?: boolean;
  /** 发件人；留空则用 emailUser */
  emailFrom: string;
  /** 收件人，多个用逗号或分号分隔 */
  emailTo: string;
  events: {
    containerDown: boolean;
    updateAvailable: boolean;
    updateComplete: boolean;
    /** ⚠️ 本项目没有镜像构建功能，此开关暂无触发源 */
    buildFailed: boolean;
  };
}

/** 密钥来源：环境变量 / 配置文件 / 未设置 */
export type SecretSource = "env" | "file" | "none";

/** 通知自检状态（GET /api/notify/status） */
export interface NotifyRuntimeStatus {
  webhookConfigured: boolean;
  webhookSigned: boolean;
  emailConfigured: boolean;
  /** 有开关但无触发源的事件键 */
  eventsWithoutSource: string[];
  /** 密钥各自来自哪里（`env` 表示被环境变量覆盖，界面上应显示为只读） */
  secretSource: { smtpPassword: SecretSource; webhookSecret: SecretSource };
  /** 磁盘上的密钥是否已是密文（AES-256-GCM） */
  secretsEncrypted: boolean;
}

/** 发送测试通知的结果（POST /api/notify/test） */
export interface NotifyTestResult {
  webhook: "skipped" | "sent" | "failed";
  email: "skipped" | "sent" | "failed";
  errors: string[];
}

// ============ 备份配置 ============

/** 周备份配置 */
export interface WeeklyBackupConfig {
  day: string; // 星期几，如 "Sunday"
  time: string; // 执行时间，如 "23:10"
  retention: number; // 保留份数，4-8
}

/** 月备份配置 */
export interface MonthlyBackupConfig {
  dayOfMonth: number; // 每月几号执行，0 = 最后一天
  time: string;
  retention: number; // 保留份数，6-12
}

/** 年备份配置（永久保存） */
export interface YearlyBackupConfig {
  date: string; // 日期，如 "12-31"
  time: string;
  // 年备份永久保存，不自动删除
}

export interface BackupConfig {
  autoBackupEnabled: boolean;
  /** @deprecated v1.18.2 起备份目录固定为 `<data>/backups`，此项不再生效（保留仅为兼容旧配置） */
  backupPath?: string;
  lastBackup: string;
  /** 备份遇 EACCES 时自动补属主读位后重试（只补 u+r，不改动其他权限位与归属） */
  autoFixReadPerm?: boolean;
  // 三级备份策略（周 / 月 / 年），由 autoBackupEnabled 总开关统一控制
  weekly: WeeklyBackupConfig;
  monthly: MonthlyBackupConfig;
  yearly: YearlyBackupConfig;
}

export interface PathFavorite {
  id: string;
  name: string;
  path: string;
}

export interface UpdateSchedulerConfig {
  enabled: boolean;
  /** 检查频率模式：每天 / 每周 / 每月（不使用 Cron 表达式） */
  mode: "daily" | "weekly" | "monthly";
  /** 检查时刻（24 小时制） */
  hour: number;
  minute: number;
  /** 每周模式下的星期几：0=周日 … 6=周六 */
  dayOfWeek: number;
  /** 每月模式下的日期：1-31 */
  dayOfMonth: number;
  /** 检查到更新后是否自动拉取镜像 */
  autoPull: boolean;
}

/** 单个引擎的检查结果（更新调度器状态用） */
export interface SchedulerEngineResult {
  engineId: string;
  name: string;
  checked: number;
  updates: number;
  skipped?: boolean;
  error?: string;
}

/** 最近一次检查汇总 */
export interface SchedulerLastResult {
  checked: number;
  updates: number;
  byEngine: SchedulerEngineResult[];
  at: string;
}

/** 更新调度器实时状态 */
export interface SchedulerStatus {
  enabled: boolean;
  running: boolean;
  lastCheck: string | null;
  lastResult: SchedulerLastResult | null;
  nextCheck: string | null;
  config: UpdateSchedulerConfig;
}

export interface UserConfig {
  /** 登录用户名（历史字段：已由鉴权账户体系接管，保留仅为兼容旧配置，不再展示/编辑） */
  username?: string;
  sessionTimeout: number; // minutes
}

/** 系统更新（OTA）配置 */
export interface UpdateConfig {
  /** 是否自动检查更新（仓库地址已固定写死在后端，无需配置） */
  autoCheck: boolean;
  /** 自动更新：自动检查到新版本后自动下载并应用（仅 autoCheck 开启时可启用） */
  autoUpdate: boolean;
  /** 忽略的版本号：等于该版本时不显示更新提示（空 = 不忽略） */
  ignoredVersion: string;
}

/** 页面设置（系统设置 → 页面设置 维护） */
export interface ModalConfig {
  /** 操作结果弹窗自动关闭延迟（秒）；0 = 不自动关闭 */
  autoCloseDelay: number;
  /**
   * 列表页锁定表头（v1.53.13 起默认开启）：容器/堆栈/镜像/数据卷/网络 五个列表页滚动时表头吸顶。
   * true（默认）= 表头 sticky 固定在内容区顶部；显式 false = 用户主动关闭，表头随页面滚动。
   * 设置中心 → 页面设置 切换，服务端归一化仅显式 false 关闭，缺失/非法回落默认开启。
   */
  lockTableHeader?: boolean;
  /**
   * 登录后默认显示的页面（v1.42.9）：navigation / dashboard / containers / stacks /
   * images / volumes / networks / notifications / settings。空串或非法值回落为 "dashboard"。
   */
  defaultPage: PageKey;
  /**
   * 容器详情视图样式：
   * - `drawer` = 半页面（右侧抽屉，覆盖约半屏，列表仍可见；默认）
   * - `modal`  = 居中弹窗（原有样式）
   */
  containerDetailStyle: "drawer" | "modal";
  /**
   * 引擎切换超时时间（秒，v1.46.0）：切换 Docker Engine 后若在该时限内
   * 核心数据（容器列表）未加载成功，自动回退到原引擎并提示。默认 30。
   */
  engineSwitchTimeout: number;
  /**
   * 内外网自动切换（v1.50.36）：内网网段 CIDR 原始串（逗号/分号/回车分隔）。
   * 留空 = 默认网段集（RFC1918 三段 + 回环 + 链路本地 + IPv6 私网）。
   * 容器管理页 WebUI 按访问来源分派：内网 = 浏览器地址栏 + LABELS 端口；外网 = LABELS URL。
   */
  intranetCidrs: string;
  /**
   * 网络曲线**默认网卡**（v1.41.6）：仪表盘「网络」磁贴进页面时展示哪个网卡。
   * - `""`（默认）= **自动选第一个物理网卡**（`kind === "host"`，跳过 lo / veth）；
   * - 其他非空值 = 指定网卡名（`eth0` / `docker0` / `br-xxxx`）。
   *
   * ★ v1.42.10 起**移除「全部（容器合计）」**（原哨兵 `"__all__"` 已废弃）：
   *   磁贴下拉只按「物理网卡 / 虚拟网卡」分组，始终展示某个真实网卡；
   *   仅远程引擎读不到 /proc/net/dev 时才回落容器合计口径。
   * ★ 用户在磁贴下拉里手动选过的网卡存在 localStorage，**优先级高于本设置**。
   */
  defaultNetIface: string;
  /**
   * **v1.53.2 起已废弃**——「堆栈图标双击」设置卡片已移除，双击堆栈图标打开
   * 编辑弹窗固定常开（Stacks.tsx 不再读取此字段）。保留仅为兼容旧 settings.json。
   */
  doubleClickIconEditStack?: boolean;
  /**
   * 自定义图标库目录（v1.50.32）：**v1.53.1 起已废弃**——图标库目录固定为
   * 服务端 <data>/图标（ICON_LIB_DIR），此字段不再被消费（保留仅为兼容旧 settings.json）。
   */
  iconDir?: string;
  /**
   * 页面显示控制（v1.51.4）：被隐藏的一级页面 key 列表；顶栏不渲染这些页签，
   * 且不能作为登录默认页。合法值见 PageKey；非法/未知 key 在服务端归一化时丢弃。
   * 默认 `["navigation"]` —— 导航页作为「可选功能扩展」默认隐藏，保持 main 默认体验不变。
   * 设置中心（settings）固定不可隐藏，确保随时可改回。
   */
  hiddenPages: PageKey[];
}

/** 列可见性默认配置 */
/**
 * 列显隐默认值。
 * ★ v1.38.1 起**不再由系统设置控制**：默认全为空 ⇒ 各表格回落为「**全部列可见**」；
 *   各页面/弹窗自带的列控件仍可手动勾选（如容器页、容器子表弹窗）。
 * 字段全部可选 —— 缺省即该表格显示全部列。
 */
export interface ColumnVisibility {
  containers?: string[]; // 容器管理页面可见列
  images?: string[];     // 镜像管理页面可见列
  volumes?: string[];    // 数据卷管理页面可见列
  stackList?: string[];  // 堆栈管理页面（主表格）可见列
  stacks?: string[];     // 容器子表可见列（与 stackList 完全独立）
}

/** Compose 一键填入模板项 */
export interface ComposeTemplate {
  /** 模板内容（可多行 compose 文本；填入时会自动按目标层级重新缩进，无需手工对齐） */
  content: string;
  /**
   * 填入位置：
   * - services = services 下第一个服务内部（缩进 4 空格，随文档实际缩进自适应）
   * - environment = 第一个服务的 environment 下（缩进 6 空格）
   * - volumes = 第一个服务的 volumes 下（缩进 6 空格）
   * - cursor = 插入到编辑器光标（鼠标指针）所在行的下一行
   * - end = 追加到 compose 文本最后一行
   */
  insert: ComposeInsertPosition;
}

/** 一键填入模板的填入位置 */
export type ComposeInsertPosition =
  | "services"
  | "environment"
  | "volumes"
  | "cursor"
  | "end";

/** Compose 模板设置（系统设置 → 编辑堆栈 维护） */
export interface ComposeConfig {
  /** 一键填入模板项 */
  templates: ComposeTemplate[];
  /** 编辑堆栈 LABELS 页是否自动识别 ports 提取 WebUI 端口/URL（默认开启） */
  autoDetectWebui: boolean;
}

// ============ 系统更新（OTA）类型 ============

/** 更新阶段 */
export type UpdatePhase = "idle" | "downloading" | "extracting" | "replacing" | "done" | "error";

/** 更新信息来源：gitea = 自建 Gitea（优先），github = GitHub Releases（保底） */
export type UpdateSource = "gitea" | "github";

/** 更新检查返回的最新版本信息（自建 Gitea 优先，GitHub 保底） */
export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  /** 本条信息来自哪个源（决定下载候选与展示） */
  source?: UpdateSource;
  releaseName: string;
  releaseNotes: string;
  publishedAt: string;
  assetName: string;
  assetSize: number;
  downloadUrl: string;
  htmlUrl: string;
}

/** 更新进度（前端轮询） */
export interface UpdateState {
  phase: UpdatePhase;
  message: string;
  percent: number;
  error?: string;
  /** 已下载字节数（仅 downloading 阶段有意义） */
  bytesReceived?: number;
  /** 总字节数，Content-Length 缺失时为 0 */
  bytesTotal?: number;
  /** 当前下载速度，字节/秒 */
  speedBps?: number;
  /** 预计剩余秒数；未测出时为 null */
  etaSeconds?: number | null;
}

export interface SystemSettings {
  docker: DockerConfig;
  notifications: NotificationConfig;
  backup: BackupConfig;
  pathFavorites: PathFavorite[];
  updateScheduler: UpdateSchedulerConfig;
  user: UserConfig;
  update: UpdateConfig;
  columnVisibility: ColumnVisibility;
  /** 全局彩色标签库（系统设置 → 标签管理维护） */
  tags: ResourceTag[];
  /** 页面设置（自动关闭延迟、容器详情视图、默认显示页面等） */
  modal: ModalConfig;
  /** 镜像管理页显示选项（系统设置 → 列显隐 → 镜像管理 维护） */
  imagesDisplay: ImagesDisplayConfig;
  /** Compose 模板（一键填入项） */
  compose: ComposeConfig;
  /**
   * 安装量 / 活跃度上报开关（系统设置 → 硬件信息）。
   * 默认开启；关闭后不再向远端发送任何数据。仅上报本机设备信息，用于安装数量统计。
   */
  telemetry: TelemetryConfig;
  /** 目录镜像（系统设置 → 目录镜像）：备份 / Compose 目录单向真镜像到另一个路径 */
  mirror: MirrorConfig;
  /** 应用日志保留策略（系统设置 → 应用日志） */
  logRetention: LogRetentionConfig;
  /** 默认值版本号：服务端据此判断是否需要把老配置重置为新默认值 */
  defaultsVersion?: number;
}

/** 导航应用类型（v1.51.7）：self=自托管（含内外网地址/备用/公开，走内外网分区）；ext=非自托管（外链，直接打开） */
export type NavAppKind = "self" | "ext";

/** 卡片样式预设（v1.51.9，参照 FlatNas 分组设置「卡片外观」：背景色/透明度/显示状态/圆角） */
export type NavCardStyle = "solid" | "glass" | "flat" | "outline" | "transparent";
/** 图标形状（v1.51.9，参照 FlatNas iconShape 枚举全量） */
export type NavIconShape =
  | "rounded"
  | "circle"
  | "square"
  | "leaf"
  | "diamond"
  | "pentagon"
  | "hexagon"
  | "octagon"
  | "none"
  | "hidden";

/** 导航应用卡片（v1.51.0）：url = 外网/统一地址；lanUrl = 内网地址（支持 `:端口` / `host:端口` 简写）。
 * v1.51.7 扩展 kind / titleColor / 备用地址 / 公开 / 图标缩放，全部可选且向后兼容。 */
export interface NavAppItem {
  id: string;
  name: string;
  /** 图标：自定义图标库名称（查 map 得 URL）或完整 URL（http(s)/data:/api/） */
  icon?: string;
  /** 图标底色（Hex，仅首字母色块时生效） */
  iconColor?: string;
  url?: string;
  lanUrl?: string;
  /** 备注（v1.51.9 起语义收窄为 hover 提示；卡片副标题改用 description，缺省回落本字段） */
  remark?: string;
  /** 描述（v1.51.9）：卡片上显示的副标题文字；水平布局按行显示 */
  description?: string;
  /** 类型：self=自托管；ext=非自托管外链（点击直接打开 url）。
   *  缺省按 self 处理（v1.51.7 起，兼容旧数据）；但 v1.53.5 起「添加新项目」弹窗默认不勾选，新建保存为 ext。 */
  kind?: NavAppKind;
  /** 标题颜色（卡片名称文字色，Hex；v1.51.7） */
  titleColor?: string;
  /** 外网备用地址（自托管，按序回退；v1.51.7） */
  urlBackups?: string[];
  /** 内网备用地址（自托管，按序回退；v1.51.7） */
  lanBackups?: string[];
  /** 是否公开（自托管，预留：匿名可见；v1.51.7） */
  isPublic?: boolean;
  /** 图标缩放%（自托管图标区，默认 100，范围 50–200；v1.51.7） */
  iconZoom?: number;
  /** 网格坐标（v1.54.0 网格自由布局）：缺省 = 渲染时按组内序号自动分配（兼容迁移旧流式数据） */
  grid?: NavAppGrid;
  /** 卡片形态 = iframe 网页嵌入（v1.54.0，照搬 FlatNas iframe 组件）：true 时卡片内容渲染 <iframe sandbox> */
  embed?: boolean;
  /** 卡片自定义背景图 URL（v1.54.0，照搬 FlatNas 卡片背景；http(s)/data:/api/） */
  bgImage?: string;
  /** 卡片背景模糊 px（v1.54.0，默认 0） */
  bgBlur?: number;
  /** 卡片背景遮罩浓度 %（v1.54.0，0~90，默认 0；黑色半透明覆盖层，提升文字可读性） */
  bgMask?: number;
}

/**
 * 导航分组（分区下的一项分类区块；apps 为该组卡片墙内容）。
 * v1.52.3 起分组仅为「分类容器」——名称 + 卡片墙，不再承载任何外观参数；
 * 布局/间距/大小/图标大小/卡片样式/图标形状等外观统一上移到「分区」（NavZone）。
 */
export interface NavGroup {
  id: string;
  name: string;
  /** 组图标（可选，同 NavAppItem.icon 规则） */
  icon?: string;
  apps: NavAppItem[];
  /** 组标题文字色（v1.55.0，照搬 FlatNas titleColor；Hex，缺省白色） */
  titleColor?: string;
  /** 自动隐藏标题（v1.55.0，照搬 FlatNas autoHideTitle）：非编辑态悬停分组区域才显示组名 */
  autoHideTitle?: boolean;
  /** 组级卡片背景图（v1.55.0，照搬 FlatNas 组级背景；应用为组内所有卡片默认背景，卡片级自带背景优先） */
  bgImage?: string;
  /** 组级卡片背景模糊 px（v1.55.0，默认 0） */
  bgBlur?: number;
  /** 组级卡片背景遮罩浓度 %（v1.55.0，0~90，默认 0） */
  bgMask?: number;
}

/**
 * 导航分区（v1.52.0 三级结构顶层；v1.52.3 起承载外观配置）：
 * 分区下含若干「分组」，分组下含应用卡片。
 * 外观参数（布局/间距/大小/图标大小/卡片样式/图标形状）参照 FlatNas，统一在分区级配置，
 * 该分区下所有分组卡片共享同一套外观。
 */
export interface NavZone {
  id: string;
  name: string;
  /** 分区下的分组（纯分类容器：名称 + 卡片墙） */
  groups: NavGroup[];
  /** 卡片布局（v1.52.3，参照 FlatNas）：vertical=图标在上（默认）；horizontal=图标在左、文字在右 */
  cardLayout?: "vertical" | "horizontal";
  /** 卡片宽度 px（v1.52.3，参照 FlatNas cardSize，默认 120） */
  cardSize?: number;
  /** 卡片间距 px（v1.52.3，参照 FlatNas gridGap，默认 16） */
  gridGap?: number;
  /** 图标尺寸 px（v1.52.3，参照 FlatNas iconSize，默认 48） */
  iconSize?: number;
  /**
   * 卡片背景大小 %（v1.62.0，本项目对 FlatNas 的扩展，60–100，默认 100）。
   * 背景板（白底/描边/阴影/自定义背景图）占卡片占位的百分比：小于 100 时向内收缩居中，
   * 卡片占位（网格格宽 / 换行间距）不变 —— 用于在同一网格密度下把卡片视觉做「小」。
   */
  cardBgScale?: number;
  /** 卡片样式预设（v1.52.3，参照 FlatNas）：默认 solid=白底实色卡片 */
  cardStyle?: NavCardStyle;
  /** 图标形状（v1.52.3，参照 FlatNas iconShape）：默认 rounded=圆角矩形 */
  iconShape?: NavIconShape;
  /** 首个分组标题距分区标签条的距离 px（v1.52.4，仅作用于该分区第一个分组，默认 20） */
  zoneFirstGroupGap?: number;
  /** 分组标题与项目卡片的上间距 px（v1.52.4，分区级，作用于所有分组，默认 20） */
  groupCardGapTop?: number;
  /** 项目卡片与下一个分组的下间距 px（v1.52.4，分区级，作用于所有分组，默认 32） */
  groupCardGapBottom?: number;
}

export interface NavConfig {
  /** v1.52.0 起顶层为分区；旧版 { groups } 由服务端自动包裹为单一默认分区 */
  zones: NavZone[];
}

/**
 * 导航页「页面设置」（整页外观/环境，v1.51.8）：与分组卡片设置（v1.51.7）解耦——
 * 分组设置管「某分组的卡片布局/尺寸/间距/图标大小」；本设置管「整页背景/天气/内外网默认模式/白昼」。
 * 全部字段可选 + 缺省回落，向后兼容（旧 nav-page-settings.json 缺字段不报错）。
 */
/** 白昼模式：auto=跟随系统；light=强制白昼；dark=强制夜间 */
export type NavTheme = "auto" | "light" | "dark";
/** 内外网默认访问模式（v1.51.8）：覆盖单卡自动判定；auto=按访问 IP 自动分区；lan=强制内网；wan=强制外网 */
export type NavNetworkMode = "auto" | "lan" | "wan";
/** 环境天气效果（v1.51.8，参照 FlatNas）：不依赖外部天气 API，纯前端 canvas 粒子 */
export type NavWeather = "none" | "rain" | "snow" | "sakura" | "leaves";

/** 背景模式（v1.53.18）：single=单图（bgImage，默认）；rotate=壁纸轮播（绑定目录即播放列表） */
export type NavBgMode = "single" | "rotate";

/** 顶部搜索栏搜索引擎（v1.54.0）：url 模板含 %s 占位符（如 https://www.baidu.com/s?wd=%s） */
export interface NavSearchEngine {
  id: string;
  name: string;
  /** 搜索 URL 模板，必须含 %s */
  url: string;
}

/** 天气预报数据源配置（v1.54.0，照搬 FlatNas 天气小组件；key 服务端代理转发，前端不直连） */
export interface NavWeatherCfg {
  /** qweather=和风天气；xinzhi=心知天气 */
  provider: "qweather" | "xinzhi";
  /** API Key（和风 Web API key / 心知私钥） */
  key: string;
  /** 位置：和风 = LocationID 或 经度,纬度（逗号分隔）；心知 = 城市拼音/汉字 或 经度,纬度 */
  location: string;
}

/** 倒计时 / 正计时部件（v1.54.0）：mode=countdown 距 date 剩余天数；countup = date 起已过天数 */
export interface NavCountdown {
  id: string;
  title: string;
  /** 目标日期 YYYY-MM-DD */
  date: string;
  mode: "countdown" | "countup";
}

/** 卡片网格坐标（v1.54.0 网格自由布局）：单位 = 网格格；x/y 左上角，w/h 跨格数（≥1） */
export interface NavAppGrid {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NavPageSettings {
  /** 背景图片：URL（http(s)/data:/api/）或留空=无（回落默认渐变）；bgMode=single 时生效 */
  bgImage?: string;
  /** 背景模糊 px（0=不模糊）；仅当 bgImage 存在时生效 */
  bgBlur?: number;
  /** 背景模式（v1.53.18）：缺省 = single（旧数据零影响） */
  bgMode?: NavBgMode;
  /** 轮播间隔秒（v1.53.18，10~86400，默认 300）；仅 bgMode=rotate 时生效 */
  bgRotateSec?: number;
  /** 随机轮播（v1.53.18，默认 false 顺序播放）；仅 bgMode=rotate 时生效 */
  bgRotateRandom?: boolean;
  /** 顶部搜索栏开关（v1.54.0，默认关） */
  searchBarEnabled?: boolean;
  /** 搜索引擎列表（v1.54.0；空回落内置默认引擎组） */
  searchEngines?: NavSearchEngine[];
  /** 时钟/日期部件开关（v1.54.0，默认关） */
  clockEnabled?: boolean;
  /** 天气预报配置（v1.54.0；key/location 齐备时导航页渲染天气部件） */
  weatherCfg?: NavWeatherCfg;
  /** 倒计时/正计时列表（v1.54.0，照搬 FlatNas 倒计时部件） */
  countdowns?: NavCountdown[];
  /** v1.56.0 WEB 端展现方式：one=一栏页（默认，现有行为）；paged=按组分页（每个分组一页，翻页切换） */
  pageView?: "one" | "paged";
  /** v1.56.0 禁止翻页（仅 paged 模式生效：隐藏翻页控件与键盘翻页，锁定当前页） */
  pagingDisabled?: boolean;
  /** v1.56.0 计算器部件开关（默认关） */
  calculatorEnabled?: boolean;
  /** v1.56.0 每日一言部件开关（默认关；内置语录库按日期轮换，不依赖外部接口） */
  quoteEnabled?: boolean;
  /** v1.56.0 白昼模式背景遮罩（FlatNas 语义）：开启后按时间段调整遮罩浓度（白天 6:00–18:00 / 夜间 18:00–6:00） */
  dayNightMask?: { enabled: boolean; day?: number; night?: number };
  /** v1.56.0 天气联动环境效果：true 且天气服务返回雨/雪时自动显示对应效果（手动 weather 优先） */
  weatherAutoEffect?: boolean;
  /** v1.56.0 访客统计页脚开关（默认关；总访问/今日访问走服务端计数，在线时长为页面停留时间） */
  visitorStatsEnabled?: boolean;
  /** v1.57.0 日历部件开关（默认关；农历/节气/传统节日，月视图） */
  calendarEnabled?: boolean;
  /** v1.57.0 待办/备忘录部件开关（默认关；数据服务端落盘，多端拉取一致） */
  todoEnabled?: boolean;
  /** v1.58.0 纯色背景色（FlatNas solidBackgroundColor）：设置后且无壁纸时整页纯色（优先级 壁纸 > 纯色 > 默认渐变） */
  solidBgColor?: string;
  /** v1.58.0 卡片悬停效果四档（FlatNas hoverEffect）：scale=缩放（默认）/lift=上浮/glow=发光/none=无 */
  hoverEffect?: "none" | "scale" | "lift" | "glow";
  /** v1.58.0 顶栏布局（FlatNas 标准/反转）：reversed = 分区标签条与工具条左右互换 */
  topBarLayout?: "standard" | "reversed";
  /** v1.60.0 移动端壁纸 URL（FlatNas mobileBackground 双端独立）：设置后桌面壁纸在 md 以下隐藏 */
  mobileBgImage?: string;
  /** v1.60.0 移动端壁纸模糊 px（FlatNas mobileBackgroundBlur） */
  mobileBgBlur?: number;
  /**
   * v1.64.0 左侧「小组件」栏宽度百分比（15–50，默认 33）。
   * 导航页改为左右分栏：左栏小组件 / 右栏卡片书签，比例在页面设置里可调。
   */
  widgetColRatio?: number;
  /**
   * v1.65.0 导航页顶栏自动收起（默认开）：进入导航页时顶部应用顶栏（导航/容器管理/…）
   * 向上收起，整页铺满；鼠标触顶或点顶部小把手滑出，移开自动收回。仅对导航页生效。
   */
  topBarAutoHide?: boolean;
  /** 环境天气效果 */
  weather?: NavWeather;
  /** 白昼模式 */
  theme?: NavTheme;
  /** 内外网默认访问模式（覆盖单卡自动判定） */
  navNetworkMode?: NavNetworkMode;
}

/** 安装量 / 活跃度上报配置（系统设置 → 硬件信息） */
export interface TelemetryConfig {
  /** 是否上传安装数量统计（默认 true；关闭后不再向远端发送任何数据） */
  enabled: boolean;
}

/**
 * 镜像管理页显示选项（系统设置 → 列显隐 → 镜像管理 的开关，v1.42.15 新增）。
 * 与列可见性（columnVisibility.images 数组）相互独立：那个管「整列显隐」，这个管「列内文案形态」。
 */
export interface ImagesDisplayConfig {
  /**
   * 仓库名隐藏 registry 地址前缀（**默认 true**）：
   * `docker.1panel.live/gitea/gitea` ⇒ 显示 `gitea/gitea`。
   * 判定沿用 Docker 自身规则——`/` 首段含 `.` / `:` 或为 `localhost` 即视为 registry 主机名；
   * `gitea/gitea`、`nginx`、`library/nginx` 等无主机名的仓库名原样显示。
   * 悬空镜像 `<none>` 与空串不受影响；鼠标悬停被缩短的仓库名仍可看到完整地址。
   */
  hideRegistryPrefix: boolean;
  /**
   * 仓库名剥掉 Docker Hub 官方命名空间前缀 library/（**默认 true**，v1.50.3）：
   * `library/nginx` ⇒ 显示 `nginx`；`docker.io/library/nginx` 先剥 registry 再剥 library ⇒ `nginx`。
   * 仅首段恰为 `library` 时剥（`gitea/library`、裸 `library` 原样）；悬停仍可见完整原始名。
   */
  hideLibraryPrefix: boolean;
}

// ============ 应用详情 / 应用日志 / 目录镜像 ============

/** 目录镜像的单个目标（备份 或 Compose） */
export interface MirrorTargetConfig {
  enabled: boolean;
  /** 目标根路径（**绝对路径**）；留空即视为关闭 */
  target: string;
}

/**
 * 目录镜像配置（系统设置 → 目录镜像）。
 * 语义为**真镜像**：源目录里删除的文件 / 目录会同步从目标删除。
 */
export interface MirrorConfig {
  backups: MirrorTargetConfig;
  compose: MirrorTargetConfig;
}

/** 应用日志保留策略（系统设置 → 应用日志） */
/** 日志频道：各自独立文件（`<channel>-YYYY-MM-DD.log`）与独立保留策略 */
export type LogChannel = "app" | "notify" | "oplog";

/** 频道顺序（即界面展示顺序） */
export const LOG_CHANNELS: LogChannel[] = ["app", "notify", "oplog"];

/** 频道中文名 */
export const LOG_CHANNEL_LABELS: Record<LogChannel, string> = {
  app: "应用日志",
  notify: "通知日志",
  oplog: "操作记录",
};

/**
 * 单个频道的保留策略**覆盖**（v1.38.0）。
 * ⚠️ 字段缺失 ⇒ **继承顶层**（顶层三项就是「应用日志」的策略）；显式写过才覆盖。
 */
export interface LogRetentionOverride {
  enabled?: boolean;
  maxDays?: number;
  maxTotalMB?: number;
}

export interface LogRetentionConfig {
  /** 顶层三项 ＝ 应用日志的策略，同时是通知 / 操作记录的继承来源 */
  enabled: boolean;
  /** 保留天数；0 = 不限 */
  maxDays: number;
  /** 日志目录总大小上限（MB）；0 = 不限 */
  maxTotalMB: number;
  /** 通知日志的覆盖（缺字段继承顶层） */
  notify?: LogRetentionOverride;
  /** 操作记录的覆盖（缺字段继承顶层） */
  oplog?: LogRetentionOverride;
  /** ★ 每周打包开关（v1.41.6；顶层独有，**不参与频道继承** —— 归档包不分频道） */
  packEnabled?: boolean;
  /** ★ 每周打包的滚动间隔天数（v1.41.6；默认 7） */
  packIntervalDays?: number;
}

/** 单个频道的运行态汇总（GET /api/applogs 的 channels[]） */
export interface LogChannelStat {
  channel: LogChannel;
  label: string;
  /** **已合并**该频道覆盖后的生效策略 */
  retention: LogRetentionConfig;
  totalBytes: number;
  fileCount: number;
}

/** 应用详情里的单个目录（GET /api/system/app-info） */
export interface AppDirInfo {
  key: string;
  label: string;
  /** 该目录来源说明（哪个环境变量可覆盖等） */
  note: string;
  path: string;
  exists: boolean;
  files: number;
  sizeBytes: number;
  /** 条目超过统计上限被截断（占用值仅代表已统计部分） */
  truncated: boolean;
}

/** 应用详情（GET /api/system/app-info） */
export interface AppInfo {
  version: string;
  /** 运行形态：sea-linux-x64 / dev */
  channel: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  /** 运行用户 */
  user: string;
  pid: number;
  startedAt: string;
  uptimeSeconds: number;
  cwd: string;
  engineName: string;
  engineConnection: string;
  engineCount: number;
  dirs: AppDirInfo[];
}

/** 日志文件条目（GET /api/applogs） */
export interface LogFileInfo {
  name: string;
  /** 所属频道（应用日志 / 通知日志 / 操作记录） */
  channel: LogChannel;
  sizeBytes: number;
  mtime: string;
  mtimeMs: number;
  /** 是否为「今天」的日志（正在被写入，不可删除） */
  current: boolean;
}

/** 日志列表响应 */
export interface LogListResult {
  files: LogFileInfo[];
  /** ★ 含归档包（v1.41.6）——容量上限统计口径就是「散文件 + 压缩包」 */
  totalBytes: number;
  /** 向后兼容：顶层仍指「应用日志」的策略 */
  retention: LogRetentionConfig;
  /** 三分频道的汇总与生效策略（v1.38.0） */
  channels?: LogChannelStat[];
  /** 每周打包状态（v1.41.6） */
  pack?: LogPackConfig;
  /** 已归档的压缩包列表（v1.41.6） */
  archives?: LogArchiveInfo[];
}

/** 每周打包状态（v1.41.6） */
export interface LogPackConfig {
  enabled: boolean;
  /** 滚动间隔（天），默认 7 */
  intervalDays: number;
  /** 上次打包时间（毫秒；0 = 从未打包） */
  lastPackAt: number;
  /** 当前总占用（散文件 + 归档包，字节） */
  totalBytes: number;
  /** 归档包数量 */
  archiveCount: number;
  /** 下次可打包时间（ISO；null = 未启用） */
  nextPackAt: string | null;
}

/** 日志归档包（v1.41.6） */
export interface LogArchiveInfo {
  name: string;
  sizeBytes: number;
  mtime: string;
}

/** 日志打包结果（POST /api/applogs/pack） */
export interface LogPackResult {
  packed: boolean;
  archiveName: string;
  archivedFiles: string[];
  sourceBytes: number;
  archiveBytes: number;
  /** 未打包的原因 */
  reason: string;
}

/** 日志尾部读取结果（GET /api/applogs/:name?tail=N） */
export interface LogTailResult {
  name: string;
  sizeBytes: number;
  mtime: string;
  lines: string[];
  /** 只读了文件末尾一段，前面还有内容未包含 */
  headTruncated: boolean;
}

/** 日志清理结果（POST /api/applogs/prune） */
export interface LogPruneResult {
  removed: string[];
  freedBytes: number;
  skipped: boolean;
}

/** 镜像运行态（GET /api/mirror/status） */
export interface MirrorRuntimeState {
  key: "backups" | "compose";
  label: string;
  /** 源目录（权威来源） */
  source: string;
  /** 配置里是否开启 */
  enabled: boolean;
  /** 目标路径（空 = 未配置） */
  target: string;
  /** 目标路径是否合法可写 */
  valid: boolean;
  invalidReason: string;
  /** 递归目录监听是否生效（false ⇒ 仅靠 60 秒轮询兜底） */
  watcherActive: boolean;
  syncing: boolean;
  lastSyncAt: string | null;
  lastDurationMs: number;
  lastError: string | null;
  copied: number;
  deleted: number;
  sourceFiles: number;
  targetFiles: number;
}

// ============ UI 类型 ============

export type PageKey =
  | "navigation"
  | "dashboard"
  | "containers"
  | "stacks"
  | "images"
  | "volumes"
  | "networks"
  | "notifications"
  | "settings";

export interface LogEntry {
  timestamp: string;
  level: "info" | "warn" | "error" | "debug";
  message: string;
}

export interface ContextMenuItem {
  label: string;
  icon?: string;
  action?: () => void;
  separator?: boolean;
  disabled?: boolean;
  danger?: boolean;
  submenu?: ContextMenuItem[];
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
  read?: boolean;
}
