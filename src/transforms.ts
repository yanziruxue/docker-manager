import type {
  Container,
  ContainerStatus,
  DockerImage,
  DockerVolume,
  Stack,
  StackContainer,
  StackStatus,
  PortMapping,
  VolumeMapping,
} from "./types";

/**
 * 展示用的镜像引用：容器 / 堆栈容器子表里 c.image 可能是完整的 sha256 摘要
 * （`sha256:c554630a4967...`，属 Docker 未打标签时的回退值），直接铺在列表里很长且无意义，
 * 这里统一裁成 12 位短摘要并去掉 `sha256:` 前缀；正常镜像名原样返回。
 */
export function shortImageRef(ref?: string): string {
  if (!ref) return "—";
  return ref.startsWith("sha256:") ? ref.slice(7, 19) : ref;
}

/** 将时间戳转为相对时间描述 */
function timeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  if (diff < 0) return "刚刚";
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds} 秒前`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} 个月前`;
  return `${Math.floor(months / 12)} 年前`;
}

/** 将字节转为人类可读大小 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

/** 把 "1.5 GB" 形态的体积串还原为字节数（表头按大小排序用）；无法解析（如数据卷的"—"）返回 -1 沉底 */
export function parseSizeBytes(s: string): number {
  const m = (s || "").trim().match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i);
  if (!m) return -1;
  const mult: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
  return Math.round(parseFloat(m[1]) * mult[m[2].toUpperCase()]);
}

/** 解析容器运行时间 */
function parseUptime(status: string): string {
  const match = status.match(/^Up (.+)$/);
  if (match) return match[1];
  if (status.startsWith("Exited")) return "已停止";
  return status;
}

/** 转换容器列表 */
export function transformContainers(raw: any[]): Container[] {
  return raw.map((c) => {
    const stateMap: Record<string, ContainerStatus> = {
      running: "running",
      exited: "stopped",
      paused: "paused",
      restarting: "restarting",
      created: "stopped",
      dead: "stopped",
    };

    // 端口映射：去掉 IP 前缀（0.0.0.0/:: 会产生重复条目），按 host:container/protocol 去重合并
    // 显示格式：宿主机端口:容器端口/协议（如 8807:8080/tcp）
    // 无宿主机映射（PublicPort 为空）的条目不显示
    const portMap = new Map<string, PortMapping>();
    for (const p of c.Ports || []) {
      if (!p.PublicPort || !p.PrivatePort) continue;
      const entry: PortMapping = {
        host: String(p.PublicPort),
        container: String(p.PrivatePort),
        protocol: (p.Type || "tcp") as "tcp" | "udp",
      };
      const key = `${entry.host}:${entry.container}/${entry.protocol}`;
      if (!portMap.has(key)) {
        portMap.set(key, entry);
      }
    }
    const ports: PortMapping[] = Array.from(portMap.values());

    // 持久化目录映射：来自 Docker Mounts（bind = 宿主路径绑定，volume = 命名卷，hostPath 存卷名）
    const volumes: VolumeMapping[] = (c.Mounts || [])
      .filter((m: any) => m.Type === "bind" || m.Type === "volume")
      .map((m: any) => ({
        hostPath: m.Type === "volume" ? m.Name || m.Source || "" : m.Source || "",
        containerPath: m.Destination || "",
        mode: (m.RW === false || m.Mode === "ro" ? "ro" : "rw") as "rw" | "ro",
        type: m.Type as "bind" | "volume",
      }));

    const name = (c.Names?.[0] || "").replace(/^\//, "");
    const networks = c.NetworkSettings?.Networks || {};
    const networkKeys = Object.keys(networks);
    const ip = networkKeys.length > 0 ? networks[networkKeys[0]]?.IPAddress || "" : "";
    const networkMode = (networkKeys[0] || "bridge") as Container["networkMode"];

    return {
      id: c.Id?.slice(0, 12) || "",
      name,
      image: c.Image || "",
      imageId: c.ImageID || "",
      status: stateMap[c.State] || "stopped",
      ports,
      volumes,
      ip,
      uptime: parseUptime(c.Status || ""),
      autoStart: c.restartPolicy !== "no" && c.restartPolicy !== "—",
      restartPolicy: c.restartPolicy || "—",
      networkMode: (networkMode as any) || "bridge",
      createdAt: c.Created ? new Date(c.Created * 1000).toLocaleString("zh-CN") : "",
    };
  });
}

/** 转换镜像列表：与 docker images 口径一致，每个标签一行（同 ID 多标签会重复出现） */
/**
 * 仓库名隐藏 registry 地址前缀（v1.42.15，系统设置 → 列显隐 → 镜像管理 控制）。
 * 判定沿用 Docker 自身规则：`/` 前首段含「.」或「:」、或为 `localhost` ⇒ 视为 registry 主机名并剥掉。
 *   docker.1panel.live/gitea/gitea ⇒ gitea/gitea
 *   registry:5000/foo/bar         ⇒ foo/bar
 *   localhost/foo                 ⇒ foo
 *   gitea/gitea / nginx / library/nginx ⇒ 原样（无主机名）
 * 悬空镜像 `<none>`、空串、剥完为空（如裸 `localhost/`）时原样返回，绝不显示空仓库名。
 * （v1.49.4 自 Images.tsx 迁入：transformImages 去重也需要同一套剥前缀逻辑，单一来源）
 */
export function stripRegistryHost(repo: string): string {
  const raw = repo?.trim() || "";
  if (!raw || raw === "<none>") return raw;
  const slash = raw.indexOf("/");
  if (slash <= 0) return raw; // 无斜杠或斜杠开头 ⇒ 无主机名可剥
  const head = raw.slice(0, slash);
  const isHost = head === "localhost" || head.includes(".") || head.includes(":");
  if (!isHost) return raw;
  const rest = raw.slice(slash + 1);
  return rest ? rest : raw;
}

/**
 * 仓库名剥掉 Docker Hub 官方命名空间前缀 library/（v1.50.3，系统设置 → 列显隐 → 镜像管理 控制）。
 * 仅当首段恰为 `library` 且其后还有内容时剥掉，绝不显示空仓库名：
 *   library/nginx ⇒ nginx；docker.io/library/nginx ⇒ docker.io/nginx（先剥 registry 再剥 library）；
 *   gitea/library、library ⇒ 原样（首段不是 library / 裸命名空间无剩余）；<none> 原样。
 */
export function stripLibraryPrefix(repo: string): string {
  const raw = repo?.trim() || "";
  if (!raw.startsWith("library/")) return raw;
  const rest = raw.slice("library/".length);
  return rest ? rest : raw;
}

export function transformImages(raw: any[]): DockerImage[] {
  const out: DockerImage[] = [];
  // 去重：daemon 的 /images/json 在多源拉取/镜像加速器场景可能返回重复条目或 RepoTags 内重复串，
  // 按 sha256+repository+tag 去重（key 含 sha256 ⇒ 同 tag 不同镜像 ID 的合法场景仍保留）。
  // v1.49.4：repository 用剥掉 registry 前缀后的显示名参与去重 —— 同一镜像 Id 在多个 registry
  // 有同名 tag 时（如内网 Gitea + ghcr.io 双源 retag），显示名完全相同却成多行 ⇒ 按显示名收敛为一行。
  const seen = new Set<string>();
  for (const img of raw) {
    const fullSha = (img.Id || "").replace("sha256:", "");
    const id = fullSha.slice(0, 12);
    const size = formatBytes(img.Size || 0);
    const createdAt = img.Created ? timeAgo(img.Created * 1000) : "";
    const tags: string[] = img.RepoTags?.length ? img.RepoTags : ["<none>:<none>"];
    for (const repoTag of tags) {
      // 仓库名可能含 registry 端口/路径（如 docker.lms.run/postgres），从右侧切最后一个冒号
      const idx = repoTag.lastIndexOf(":");
      let repository = idx > 0 ? repoTag.slice(0, idx) : repoTag;
      const tag = idx > 0 ? repoTag.slice(idx + 1) : "<none>";
      // 官方镜像补全 library/ 命名空间：Docker API 的 RepoTags 默认省略 library/
      //（如 node:22-alpine 实为 docker.io/library/node:22-alpine）。按用户要求保留命名空间、只省略
      // docker.io 注册表，故在此补回 library/，使其与官方镜像完整引用一致。hideRegistryPrefix 仅
      // strip registry 主机名，不会误伤 library/xxx。<none>、scratch 及已含 / 的第三方仓库名不处理。
      if (repository !== "<none>" && !repository.includes("/") && repository !== "scratch") {
        repository = `library/${repository}`;
      }
      const dedupeKey = `${fullSha}|${stripRegistryHost(repository)}|${tag}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      const isDangling = repository === "<none>" && tag === "<none>";
      out.push({
        id,
        repository,
        tag,
        size,
        createdAt,
        createdTs: (img.Created || 0) * 1000,
        associatedContainers: [],
        associatedCount: img.Containers || 0,
        isDangling,
        sha256: fullSha,
      });
    }
  }
  return out;
}

/** 转换数据卷列表 */
export function transformVolumes(raw: any): DockerVolume[] {
  const volumes = raw.Volumes || [];
  return volumes.map((v: any) => {
    // Docker API 返回 UsageData: { Size: 字节数, RefCount: 引用容器数 }
    const usageData = v.UsageData;
    let sizeStr = "—";
    if (usageData && typeof usageData.Size === "number" && usageData.Size >= 0) {
      sizeStr = formatBytes(usageData.Size);
    }
    return {
      id: v.Name?.slice(0, 12) || "",
      name: v.Name || "",
      driver: v.Driver || "local",
      mountpoint: v.Mountpoint || "",
      size: sizeStr,
      createdAt: v.CreatedAt || "",
      createdTs: Date.parse(v.CreatedAt || "") || 0,
      // 后端 getVolumes 按容器 Mounts 回填的关联容器名（v1.15.3 起有值；此前恒为空数组）
      associatedContainers: Array.isArray(v.UsedBy) ? v.UsedBy : [],
      labels: (v.Labels && Object.keys(v.Labels).length > 0)
        ? Object.entries(v.Labels).map(([k, val]) => ({ key: k, value: String(val) }))
        : undefined,
      options: (v.Options && Object.keys(v.Options).length > 0)
        ? Object.entries(v.Options).map(([k, val]) => ({ key: k, value: String(val) }))
        : undefined,
      // Docker API 卷列表本身无 InUse 字段，由后端按容器 Mounts 判定后回填（v1.15.3）。
      // 旧写法 `v.InUse !== false` 在字段缺失（undefined）时恒为 true，导致所有卷显示「使用中」、未关联计数恒 0
      inUse: v.InUse === true,
    };
  });
}

/** v1.50.28：堆栈内容器状态映射，与 transformContainers 的 stateMap 对齐（透传 restarting） */
const STACK_CONTAINER_STATUS_MAP: Record<string, ContainerStatus> = {
  running: "running",
  paused: "paused",
  restarting: "restarting",
  stopped: "stopped",
};

/** 转换堆栈列表 */
export function transformStacks(raw: any[]): Stack[] {
  return raw.map((s) => {
    const statusMap: Record<string, StackStatus> = {
      running: "running",
      stopped: "stopped",
      paused: "paused",
      // v1.50.28：无运行容器但有重启中容器时，堆栈状态为「重启中」
      restarting: "restarting",
      partial: "partial",
    };

    const containers: StackContainer[] = (s.containers || []).map((c: any) => ({
      name: c.name || "",
      // 真实容器标识透传（v1.43.29）：交叉引用按 Id/真实名精确匹配
      containerId: c.containerId || undefined,
      containerName: c.containerName || undefined,
      image: c.image || "",
      tag: c.tag || "latest",
      // v1.50.26 透传 paused；v1.50.28 透传 restarting，此前前端二次一刀切会把它变回 stopped
      status: STACK_CONTAINER_STATUS_MAP[c.status] || "stopped",
      network: c.network || "bridge",
      ip: c.ip || "—",
      ports: c.ports || "—",
      hasUpdate: c.hasUpdate || false,
    }));

    return {
      id: s.id || s.name,
      name: s.name || "",
      status: statusMap[s.status] || "stopped",
      totalContainers: s.totalContainers || 0,
      runningContainers: s.runningContainers || 0,
      uptime: s.uptime || "—",
      description: s.description || "",
      composeFilePath: s.composeFilePath || "",
      autoStart: s.settings?.autoStart ?? false,
      containers,
      hasBuild: s.hasBuild ?? false,
      hasUpdate: s.hasUpdate ?? false,
      locked: false,
      isIndirect: false,
      isGitSource: false,
      profiles: s.profiles || [],
      icon: s.icon || "",
      settings: {
        name: s.name || "",
        description: s.description || "",
        iconUrl: s.icon || "",
        defaultProfiles: s.settings?.defaultProfiles || [],
        externalComposePath: s.settings?.externalComposePath || "",
        externalEnvPath: s.settings?.externalEnvPath || "",
        autoStart: s.settings?.autoStart ?? false,
        forceRecreate: s.settings?.forceRecreate ?? false,
        dockerTimeout: s.settings?.dockerTimeout ?? 60,
        stopTimeout: s.settings?.stopTimeout ?? 30,
        autoUpdateEnabled: s.settings?.autoUpdateEnabled ?? false,
        autoUpdateMode: s.settings?.autoUpdateMode || "notify" as const,
        tags: (s as any).tags || [],
        // v1.65.3 备注：走 settings 白名单重建，漏加会静默丢字段
        remark: s.settings?.remark || "",
      },
      envContent: s.envContent || "",
      webuiLabels: s.webuiLabels || [],
      composeContent: s.composeContent || "",
    };
  });
}

/** 转换活动日志 */
export function transformActivityLogs(raw: any[]): any[] {
  return raw.map((a) => ({
    id: a.id || "",
    timestamp: a.timestamp || "",
    type: a.type || "info",
    message: a.message || "",
  }));
}

/** 转换容器日志（原始字符串数组 → LogEntry 格式） */
export function transformLogs(rawLines: string[]): { timestamp: string; level: string; message: string }[] {
  const logs: { timestamp: string; level: string; message: string }[] = [];
  for (const line of rawLines) {
    // Docker 日志格式：2019-01-01T00:00:00.000000000Z message
    // 或者带 8 字节 header 的格式
    let text = line;
    // 去掉前 8 字节的 Docker stream header（如果有）
    if (text.charCodeAt(0) < 32 && text.length > 8) {
      text = text.substring(8);
    }
    // 尝试匹配时间戳前缀
    const tsMatch = text.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)\s+(.*)$/);
    let timestamp = "";
    let message = text;
    if (tsMatch) {
      timestamp = tsMatch[1].replace("T", " ").replace(/Z$/, "").substring(0, 19);
      message = tsMatch[2];
    }
    // 简单的日志级别检测
    const lower = message.toLowerCase();
    let level = "info";
    if (lower.includes("error") || lower.includes("fatal") || lower.includes("exception")) level = "error";
    else if (lower.includes("warn") || lower.includes("warning")) level = "warn";
    else if (lower.includes("debug") || lower.includes("trace")) level = "debug";

    logs.push({ timestamp, level, message });
  }
  return logs;
}
