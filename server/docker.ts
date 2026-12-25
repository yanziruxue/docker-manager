import Docker from "dockerode";
import https from "node:https";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pathPosix from "node:path/posix";
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import type { DockerEngine } from "./engines.js";
import { COMPOSE_DIR } from "./paths.js";
import { getSettings } from "./settings.js";
import { getImageLocks, isImageLocked, pruneStaleLocks, normalizeId, type ImageLock } from "./image-locks.js";
import { moveToTrash, countRunningStackContainers } from "./stack-trash.js";
import { notify, markManualContainerOp, markManualStackOp } from "./notify.js";
import { resolveBackupDir, backupFilePath, runTar, copyTree, BACKUP_NAME_PREFIX, tsCompact } from "./backup.js";
import { zipDirectory, extractZip } from "./zip.js";
import { collectGpuStats, type GpuStat } from "./telemetry.js";
import { demuxDockerLogStream } from "./log-demux.js";
import { removePruneCandidates, describeImageRemoveError, type PruneCandidate, type PruneFailure } from "./image-prune.js";
// v1.53.7：冲突分类迁到 image-prune.ts（可独立门禁测试），保持原导出路径不变
export { classifyImageRemoveError } from "./image-prune.js";

/**
 * 拼接路径：SSH 引擎用 POSIX 路径（远程 Linux），本地引擎用系统路径
 */
function joinPath(engine: DockerEngine, ...segments: string[]): string {
  if (engine.connectionType === "ssh") return pathPosix.join(...segments);
  return path.join(...segments);
}

/** 同步执行命令，避免 execSync 在 Windows 上 /bin/sh ENOENT */
/** 同步执行本地命令，返回 stdout（stack-trash.ts 复用） */
export function run(cmd: string, args: string[], options: { cwd?: string; timeout?: number; env?: NodeJS.ProcessEnv; input?: string } = {}): string {
  const result = spawnSync(cmd, args, {
    ...options,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
    shell: true,
    env: { ...dockerCliEnv(), ...options.env },
  });
  if (result.error) {
    throw Object.assign(new Error(`${cmd} ${args.join(" ")} 执行失败：${result.error.message}`), { stderr: result.error.message });
  }
  if (result.status !== 0) {
    const err = new Error(`${cmd} ${args.join(" ")} 退出码 ${result.status}：${(result.stderr || "").trim()}`);
    (err as any).stderr = result.stderr || "";
    throw err;
  }
  return (result.stdout || "").trim();
}

/**
 * 执行命令并返回 **stdout + stderr 合并** 的完整输出。
 *
 * `docker compose up/down/pull/build` 的进度信息几乎全部写入 stderr，
 * 只取 stdout（见 `run()`）会让前端的「命令输出弹窗」几乎空白，
 * 因此需要单独的合并版本给堆栈操作使用。
 *
 * 失败时抛出的 Error 上附加 `output` 字段，携带已产生的合并输出，
 * 便于前端把失败详情原样展示在同一个输出弹窗里。
 */
function runCombined(
  cmd: string,
  args: string[],
  options: { cwd?: string; timeout?: number; env?: NodeJS.ProcessEnv; input?: string } = {}
): string {
  const result = spawnSync(cmd, args, {
    ...options,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
    shell: true,
    env: { ...dockerCliEnv(), ...options.env },
  });
  const merged = [result.stdout || "", result.stderr || ""]
    .map((s) => s.replace(/\r/g, "").trim())
    .filter(Boolean)
    .join("\n");
  if (result.error) {
    throw Object.assign(new Error(`${cmd} ${args.join(" ")} 执行失败：${result.error.message}`), {
      stderr: result.error.message,
      output: merged || result.error.message,
    });
  }
  if (result.status !== 0) {
    throw Object.assign(new Error(`${cmd} ${args.join(" ")} 退出码 ${result.status}`), {
      stderr: result.stderr || "",
      output: merged || `退出码 ${result.status}`,
    });
  }
  return merged;
}

/**
 * docker CLI 环境隔离：DOCKER_CONFIG 未设置时指向临时可写目录，
 * 避免 ~/.docker/config.json 权限问题（如 systemd ProtectHome 屏蔽 /home）
 * 让 compose 插件加载失败 / 干扰检测。docker CLI 对不存在的配置目录会静默忽略。
 */
function dockerCliEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (!env.DOCKER_CONFIG) {
    try {
      const dir = path.join(os.tmpdir(), "dockermanagementyanzi-docker-config");
      fs.mkdirSync(dir, { recursive: true });
      env.DOCKER_CONFIG = dir;
    } catch {
      /* 创建失败则退回默认行为 */
    }
  }
  return env;
}

/**
 * compose 可用性判定：退出码 0 直接可用；
 * 非 0 时若输出中仍出现版本号（如 stderr 仅有 config.json 权限 WARNING），也视为可用
 */
function isComposeVersionOk(result: { status: number | null; stdout?: string; stderr?: string }): boolean {
  if (result.status === 0) return true;
  const out = `${result.stdout || ""}\n${result.stderr || ""}`;
  return /Docker Compose version|docker compose version/i.test(out);
}

/**
 * Docker Compose 命令检测（缓存）
 * 支持 3 种模式（由 settings.json 中 docker.composeMode 控制）：
 *   "auto"       — 自动检测：docker compose > docker-compose > docker compose
 *   "plugin"     — 强制使用 docker compose（Docker Compose 插件）
 *   "standalone" — 强制使用 docker-compose（独立二进制）
 */
let _composeMode: { cmd: string; baseArgs: string[] } | null = null;

/** 检测服务器上实际可用的 compose 模式（用于设置页展示） */
export function detectComposeModes(): { plugin: boolean; standalone: boolean } {
  const env = dockerCliEnv();
  const plugin = spawnSync("docker", ["compose", "version"], { encoding: "utf-8", stdio: "pipe", shell: true, env });
  const standalone = spawnSync("docker-compose", ["version"], { encoding: "utf-8", stdio: "pipe", shell: true, env });
  return { plugin: isComposeVersionOk(plugin), standalone: isComposeVersionOk(standalone) };
}

export function getComposeCmd(): { cmd: string; baseArgs: string[] } {
  const settings = getSettings();
  const mode = settings.docker?.composeMode || "auto";

  // 强制模式：不缓存，每次都走对应的命令
  if (mode === "plugin") {
    return { cmd: "docker", baseArgs: ["compose"] };
  }
  if (mode === "standalone") {
    return { cmd: "docker-compose", baseArgs: [] };
  }

  // 自动模式：检测结果缓存
  if (!_composeMode) {
    const env = dockerCliEnv();
    const plugin = spawnSync("docker", ["compose", "version"], { encoding: "utf-8", stdio: "pipe", shell: true, env });
    if (isComposeVersionOk(plugin)) {
      _composeMode = { cmd: "docker", baseArgs: ["compose"] };
      console.log(`🔧 Compose: docker compose（自动检测 → 插件模式）`);
    } else {
      const standalone = spawnSync("docker-compose", ["version"], { encoding: "utf-8", stdio: "pipe", shell: true, env });
      if (isComposeVersionOk(standalone)) {
        _composeMode = { cmd: "docker-compose", baseArgs: [] };
        console.log(`🔧 Compose: docker-compose（自动检测 → 独立模式）`);
      } else {
        _composeMode = { cmd: "docker", baseArgs: ["compose"] };
        console.warn(`⚠️  Compose: 未检测到可用命令，回退到 docker compose（插件模式）`);
      }
    }
  }
  return _composeMode!;
}

/**
 * 构建 SSH 连接参数数组（用于 spawnSync ssh 命令）
 * 返回 args 数组（不含 'ssh'），如 ["-p", "22", "user@host"]
 */
function buildSshArgs(engine: DockerEngine): string[] {
  const args: string[] = [];
  if (engine.sshPort && engine.sshPort !== 22) {
    args.push("-p", String(engine.sshPort));
  }
  // 禁用严格主机密钥检查，方便家庭 NAS 场景
  args.push("-o", "StrictHostKeyChecking=no", "-o", "UserKnownHostsFile=/dev/null");
  // 禁用交互式提示
  args.push("-o", "BatchMode=yes");
  if (engine.sshAuthType === "key" && engine.sshKey) {
    // 私钥内容需要写入临时文件，然后通过 -i 引用
    const os = require("node:os");
    const keyPath = path.join(os.tmpdir(), `dsm-ssh-key-${engine.id}-${Date.now()}`);
    try {
      fs.writeFileSync(keyPath, engine.sshKey, { mode: 0o600 });
      args.push("-i", keyPath);
      // 60 秒后自动清理临时私钥
      setTimeout(() => { try { fs.unlinkSync(keyPath); } catch { /* ignore */ } }, 60000);
    } catch (e) {
      console.warn("写入临时 SSH 私钥失败：", e);
    }
  }
  args.push(`${engine.sshUsername}@${engine.sshHost}`);
  return args;
}

/**
 * 通过 SSH 远程执行命令，返回 stdout（stack-trash.ts 复用）
 */
export function sshExec(engine: DockerEngine, remoteCmd: string, options: { timeout?: number } = {}): string {
  const sshArgs = buildSshArgs(engine);
  // 用 sh -c 包裹，确保远端 shell 解释管道/通配符等
  return run("ssh", [...sshArgs, "sh", "-c", remoteCmd], { timeout: options.timeout || 10000 });
}

/**
 * 通过 SSH 远程写入文件（用 stdin 传递内容）
 */
function sshWriteFile(engine: DockerEngine, remotePath: string, content: string): void {
  const sshArgs = buildSshArgs(engine);
  // 用 cat > FILE <<'EOF'\n...\nEOF 方式写入，避免引号转义问题
  const escapedPath = remotePath.replace(/'/g, `'\\''`);
  const heredoc = `cat > '${escapedPath}' << '__DSM_EOF__'\n${content}\n__DSM_EOF__`;
  run("ssh", [...sshArgs, "sh", "-c", heredoc], { timeout: 15000 });
}

/**
 * 读取文件内容（兼容本地 socket 和远程 SSH 引擎）
 * TCP 引擎无 SSH 凭据，无法读取远程文件，返回空字符串
 */
function readStackFile(engine: DockerEngine, filePath: string): string {
  if (!filePath) return "";
  // 优先检查本地文件系统（本地创建的堆栈文件在本地磁盘上）
  try {
    if (fs.existsSync(filePath)) return fs.readFileSync(filePath, "utf-8");
  } catch (e: any) {
    console.warn(`读取本地文件失败 ${filePath}：${e.message}`);
  }
  // 本地不存在且为 SSH 引擎，尝试远程读取
  if (engine.connectionType === "ssh") {
    try {
      const exists = sshExec(engine, `test -f '${filePath.replace(/'/g, `'\\''`)}' && echo Y || echo N`);
      if (exists.trim() !== "Y") return "";
      return sshExec(engine, `cat '${filePath.replace(/'/g, `'\\''`)}'`);
    } catch (e: any) {
      console.warn(`远程读取文件失败 ${filePath}：${e.message}`);
      return "";
    }
  }
  return "";
}

/**
 * 检查文件是否存在（兼容本地 socket 和远程 SSH 引擎）
 */
function fileExists(engine: DockerEngine, filePath: string): boolean {
  if (!filePath) return false;
  // 优先检查本地文件系统
  try { if (fs.existsSync(filePath)) return true; } catch { /* ignore */ }
  // 本地不存在且为 SSH 引擎，检查远程
  if (engine.connectionType === "ssh") {
    try {
      const r = sshExec(engine, `test -f '${filePath.replace(/'/g, `'\\''`)}' && echo Y || echo N`);
      return r.trim() === "Y";
    } catch { return false; }
  }
  return false;
}

/**
 * 写入文件内容（兼容本地 socket 和远程 SSH 引擎）
 */
function writeStackFile(engine: DockerEngine, filePath: string, content: string): void {
  // 优先检查本地：文件本身或其父目录在本地存在 → 本地写入
  const parentDir = path.dirname(filePath);
  if (fs.existsSync(filePath) || fs.existsSync(parentDir)) {
    fs.writeFileSync(filePath, content, "utf-8");
    return;
  }
  // 本地不存在且为 SSH 引擎 → 远程写入
  if (engine.connectionType === "ssh") {
    sshWriteFile(engine, filePath, content);
    return;
  }
  // socket/TCP 回退：尝试本地写入
  fs.writeFileSync(filePath, content, "utf-8");
}

export interface EngineConnection {
  success: boolean;
  status: "connected" | "disconnected" | "error";
  dockerVersion?: string;
  error?: string;
}

/**
 * 解析 TCP 地址，提取 host / port / protocol
 * 支持格式: tcp://1.2.3.4, tcp://1.2.3.4:2375, https://1.2.3.4:2376, 1.2.3.4:2375
 * 
 * 协议自动检测：
 * - 显式指定 https:// → 使用 HTTPS
 * - 端口 2376 → 自动 HTTPS（Docker TLS 默认端口）
 * - 端口 2375 或未指定 → HTTP
 */
function parseTcpAddress(tcpAddress: string): { host: string; port: number; protocol: "http" | "https" } {
  let cleaned = tcpAddress.replace(/^(tcp|https?):\/\//i, "");

  // 从原始地址检测协议
  let protocol: "http" | "https" = "http";
  if (/^https/i.test(tcpAddress)) {
    protocol = "https";
  }

  const hostPortMatch = cleaned.match(/^([^:]+):(\d+)$/);
  let host: string;
  let port: number;

  if (hostPortMatch) {
    host = hostPortMatch[1];
    port = parseInt(hostPortMatch[2], 10);
    // 端口 2376 是 Docker TLS 默认端口，自动使用 HTTPS
    if (!/^https/i.test(tcpAddress) && port === 2376) {
      protocol = "https";
    }
  } else {
    host = cleaned;
    port = 2375; // Docker API 默认 HTTP 端口
  }

  return { host, port, protocol };
}

/**
 * 构建 Docker 连接选项
 */
function buildOptions(engine: {
  connectionType: "socket" | "tcp" | "ssh";
  socketPath: string;
  tcpAddress: string;
  sshHost: string;
  sshPort: number;
  sshUsername: string;
  sshAuthType: "password" | "key";
  sshPassword: string;
  sshKey: string;
  sshPassphrase: string;
}): Docker.DockerOptions {
  if (engine.connectionType === "socket") {
    return { socketPath: engine.socketPath };
  }

  if (engine.connectionType === "ssh") {
    const sshOptions: Docker.DockerOptions = {
      protocol: "ssh",
      host: engine.sshHost,
      port: engine.sshPort || 22,
      username: engine.sshUsername,
    };
    if (engine.sshAuthType === "key") {
      (sshOptions as any).privateKey = engine.sshKey;
      if (engine.sshPassphrase) {
        (sshOptions as any).passphrase = engine.sshPassphrase;
      }
    } else {
      (sshOptions as any).password = engine.sshPassword;
    }
    return sshOptions;
  }

  // TCP
  const { host, port, protocol } = parseTcpAddress(engine.tcpAddress);
  const options: Docker.DockerOptions = { host, port, protocol };

  // HTTPS 连接：允许自签名证书（家庭 NAS / 内网常见）
  if (protocol === "https") {
    (options as any).agent = new https.Agent({ rejectUnauthorized: false });
  }

  return options;
}

/**
 * 将技术错误转换为用户友好的提示
 */
function friendlyError(err: any): string {
  const msg: string = err.message || "连接失败";
  if (msg.includes("ECONNRESET")) {
    return "连接被重置 — Docker 可能配置了 TLS 双向认证（需要客户端证书），或该端口不是 Docker API";
  }
  if (msg.includes("ECONNREFUSED")) {
    return "连接被拒绝 — 请确认 Docker 已开启 TCP 远程访问（-H tcp://0.0.0.0:2375）";
  }
  if (msg.includes("ENOTFOUND") || msg.includes("EAI_AGAIN")) {
    return "无法解析地址 — 请检查 IP 是否正确";
  }
  if (msg.includes("ETIMEDOUT") || msg.includes("超时")) {
    return "连接超时 — 请检查网络连通性和防火墙规则";
  }
  if (msg.includes("self-signed") || msg.includes("SSL") || msg.includes("CERT") || msg.includes("UNABLE_TO_VERIFY")) {
    return "TLS 证书验证失败 — 已尝试自签名模式，如仍失败可能证书不受信任";
  }
  if (msg.includes("authentication") || msg.includes("Auth fail") || msg.includes("Permission denied")) {
    return "SSH 认证失败 — 请检查用户名、密码或私钥是否正确";
  }
  if (msg.includes("All configured authentication methods failed")) {
    return "SSH 认证失败 — 所有认证方式均被拒绝";
  }
  return msg;
}

/**
 * 尝试连接 Docker 引擎并获取基本信息
 */
export async function connectDocker(engine: {
  connectionType: "socket" | "tcp" | "ssh";
  socketPath: string;
  tcpAddress: string;
  sshHost: string;
  sshPort: number;
  sshUsername: string;
  sshAuthType: "password" | "key";
  sshPassword: string;
  sshKey: string;
  sshPassphrase: string;
}): Promise<EngineConnection> {
  try {
    const options = buildOptions(engine);
    const docker = new Docker(options);

    // SSH 连接给 15 秒超时（建立隧道需要时间）
    const timeout = engine.connectionType === "ssh" ? 15000 : 10000;
    const info = await Promise.race([
      docker.info(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("连接超时（" + timeout / 1000 + " 秒），请检查地址和端口是否正确")), timeout)),
    ]);

    return {
      success: true,
      status: "connected",
      dockerVersion: `v${info.ServerVersion || "unknown"}`,
    };
  } catch (err: any) {
    return {
      success: false,
      status: "error",
      error: friendlyError(err),
    };
  }
}

/**
 * 简单 ping，快速检测连接状态
 */
export async function pingDocker(engine: {
  connectionType: "socket" | "tcp" | "ssh";
  socketPath: string;
  tcpAddress: string;
  sshHost: string;
  sshPort: number;
  sshUsername: string;
  sshAuthType: "password" | "key";
  sshPassword: string;
  sshKey: string;
  sshPassphrase: string;
}): Promise<{ alive: boolean; error?: string }> {
  try {
    const options = buildOptions(engine);
    const docker = new Docker(options);
    const timeout = engine.connectionType === "ssh" ? 6000 : 3000;
    await Promise.race([
      docker.ping(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("超时")), timeout)),
    ]);
    return { alive: true };
  } catch (err: any) {
    return { alive: false, error: friendlyError(err) };
  }
}

/**
 * 获取 Docker 实例（内部使用）
 */
function getDocker(engine: DockerEngine): Docker {
  return new Docker(buildOptions(engine));
}

/** 带超时的执行 */
async function withTimeout<T>(fn: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    fn,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("请求超时")), ms)),
  ]);
}

/**
 * 获取引擎系统信息
 */
export async function getEngineInfo(engine: DockerEngine): Promise<any> {
  const docker = getDocker(engine);
  const info = await withTimeout(docker.info(), 10000);
  return info;
}

/**
 * 获取容器列表（含 restart policy）
 */
export async function getContainers(engine: DockerEngine): Promise<any[]> {
  const docker = getDocker(engine);
  const containers = await withTimeout(docker.listContainers({ all: true }), 10000);

  // 并行获取每个容器的 inspect 数据（提取 RestartPolicy）
  const enhanced = await Promise.all(
    containers.map(async (c: any) => {
      try {
        const inspect = await withTimeout(docker.getContainer(c.Id).inspect(), 5000);
        return {
          ...c,
          restartPolicy: inspect?.HostConfig?.RestartPolicy?.Name || "no",
        };
      } catch {
        return { ...c, restartPolicy: "—" };
      }
    })
  );

  return enhanced;
}

/**
 * 获取镜像列表
 */
export async function getImages(engine: DockerEngine): Promise<any[]> {
  const docker = getDocker(engine);
  const images = await withTimeout(docker.listImages(), 10000);
  return images;
}

/* ==================== 镜像拉取任务系统 ==================== */

/** 拉取任务状态 */
export type PullTaskStatus = "pulling" | "success" | "error" | "canceled";

/** 单个镜像层的下载/解压进度 */
export interface PullLayerInfo {
  id: string;          // 层 ID（如 a1b2c3d4）
  status: string;      // Downloading / Extracting / Pull complete / Already exists ...
  progress?: string;   // 原始进度文本（如 [==> ] 12.3MB/45.6MB）
  current?: number;    // 已下载字节
  total?: number;      // 总字节
}

/** 对外暴露的拉取任务信息（不含内部 stream 引用） */
export interface PullTaskInfo {
  id: string;
  engineId: string;
  image: string;
  status: PullTaskStatus;
  startedAt: number;
  endedAt?: number;
  error?: string;
  layers: PullLayerInfo[];
  /** 最近 N 条格式化输出行（供详情弹窗展示） */
  outputTail: string[];
}

/** 内部任务对象：额外持有进度流/子进程引用，用于取消 */
interface PullTaskInternal extends PullTaskInfo {
  stream: any | null;
  /** 本地 CLI 拉取路径的子进程引用，用于取消 */
  child: ChildProcess | null;
  layerMap: Map<string, PullLayerInfo>;
  /** 输出行缓冲：layerId 相同的进度行原地覆盖（同层只保留最新一行） */
  outputLines: { layerId?: string; text: string }[];
}

/** 内存任务表：重启后丢失（可接受，拉取是短任务） */
const pullTasks = new Map<string, PullTaskInternal>();
const PULL_OUTPUT_LIMIT = 200;   // 输出行缓冲上限
const PULL_TASK_TTL = 30 * 60 * 1000; // 已结束任务保留 30 分钟

/** 定时清理已结束的任务，防止内存增长 */
function cleanupFinishedPullTasks(): void {
  const now = Date.now();
  for (const [id, task] of pullTasks) {
    if (task.endedAt && now - task.endedAt > PULL_TASK_TTL) pullTasks.delete(id);
  }
}

/**
 * 追加一行输出（带缓冲上限）。
 * 带 layerId 的进度行原地覆盖同层旧行：docker CLI / compose 每次刷新都重打整行，
 * 不去重的话 outputTail 会被同一层的几百条重复行刷屏（大小原地变化才符合直觉）。
 */
function pushOutput(task: PullTaskInternal, line: string, layerId?: string): void {
  if (layerId) {
    for (let i = task.outputLines.length - 1; i >= 0; i--) {
      if (task.outputLines[i].layerId === layerId) {
        task.outputLines[i].text = line;
        task.outputTail = task.outputLines.slice(-60).map((l) => l.text);
        return;
      }
    }
  }
  task.outputLines.push({ layerId, text: line });
  if (task.outputLines.length > PULL_OUTPUT_LIMIT) task.outputLines.shift();
  task.outputTail = task.outputLines.slice(-60).map((l) => l.text);
}

/**
 * 启动镜像拉取任务（后台异步执行，不阻塞请求）
 * 返回任务信息，前端通过轮询获取进度
 *
 * 路径选择：本地 socket 引擎走 `docker pull` CLI 子进程（实测在该环境下
 * CLI 路径 100% 成功而 API 路径会命中 daemon 的 registry 回退超时），
 * 远程 SSH/TCP 引擎保留 dockerode API 路径。
 */
export function startImagePull(engine: DockerEngine, image: string): PullTaskInfo {
  cleanupFinishedPullTasks();
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  // 生成候选镜像名列表：每个加速源改写后的镜像（按数组顺序=优先级）+ 原镜像名兜底
  const candidates = buildPullCandidates(image);

  const task: PullTaskInternal = {
    id,
    engineId: engine.id,
    image,
    status: "pulling",
    startedAt: Date.now(),
    layers: [],
    outputTail: [],
    stream: null,
    child: null,
    layerMap: new Map(),
    outputLines: [],
  };
  pullTasks.set(id, task);

  if (engine.connectionType === "socket") {
    startCliPull(task, engine, candidates, image);
  } else {
    // SSH/TCP 远程引擎：走远程 docker CLI 拉取，让远程 daemon 套用其 registry-mirrors。
    // 背景：dockerode API 的 /images/create 不会套用 daemon 的 registry-mirrors，
    // 在被墙网络里会直连 registry-1.docker.io 超时；而远程 `docker pull` CLI 会正常用加速源。
    startRemoteCliPull(task, engine, candidates, image);
  }

  return toPublicInfo(task);
}

/**
 * 按系统设置「镜像加速源」生成拉取候选镜像名列表。
 *
 * 数组顺序即拉取优先级：前面的源先试，失败自动尝试下一个，
 * 最后以原镜像名兜底（走 daemon 自身 registry-mirrors 的回退链）。
 * 未配置任何加速源（或关闭改写）时，返回 [原镜像名]（等价于不改写）。
 *
 * v1.5.0 起仅在 `docker.rewriteImageNames === true` 时改写镜像名：加速源默认只写入
 * /etc/docker/daemon.json 由守护进程生效；把「仅代理私有仓库 / fnnas 类」的源用于
 * 镜像名改写会 404，因此改写降级为显式开关（旧配置迁移时自动置 true 保持原行为）。
 */
export function buildPullCandidates(image: string): string[] {
  const raw = (image || "").trim();
  let mirrors: string[] = [];
  try {
    const d = getSettings()?.docker;
    if (d?.rewriteImageNames === true && Array.isArray(d?.registryMirrors)) {
      mirrors = (d.registryMirrors as unknown[]).map((x) => String(x || "").trim()).filter(Boolean);
    }
  } catch { /* 设置未就绪时忽略 */ }
  if (mirrors.length === 0) return [raw];
  // 去重（保留顺序），并去掉协议头与结尾斜杠，统一成裸域名
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const mm of mirrors) {
    const c = mm.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    if (c && !seen.has(c)) { seen.add(c); cleaned.push(c); }
  }
  const candidates = cleaned.map((m) => rewriteOne(raw, m));
  // 原镜像名兜底（走 daemon 自身回退链）；避免与改写结果重复
  if (!candidates.includes(raw)) candidates.push(raw);
  return candidates;
}

/**
 * 把单个镜像名改写为 `<mirror>/<repo>`（library 命名空间补齐）。
 * 已自带 registry（首段含 `.` / `:` 或为 localhost）的镜像原样返回。
 */
export function rewriteOne(image: string, mirror: string): string {
  const raw = (image || "").trim();
  const atIdx = raw.indexOf("@");
  const namePart = atIdx >= 0 ? raw.slice(0, atIdx) : raw; // 去掉 digest 部分再判断
  const slashIdx = namePart.indexOf("/");
  if (slashIdx > 0) {
    const first = namePart.slice(0, slashIdx);
    if (first.includes(".") || first.includes(":") || first === "localhost") return raw;
  }
  const repo = slashIdx > 0 ? namePart : `library/${namePart}`;
  return raw.replace(namePart, `${mirror}/${repo}`);
}


/**
 * 本地 socket 引擎：spawn `docker pull` 子进程拉取。
 * CLI 输出按 \r/\n 分行解析，恢复层状态与字节进度（与 API 路径的
 * PullLayerInfo 结构一致，前端无感知差异）。
 */
/**
 * 拉取成功统一收尾：置成功状态 + 输出进度 + 发「更新完成」通知。
 *
 * ★ 三条拉取路径（本地 CLI / 远程 CLI / dockerode API）原本各自内联同样的三行，
 *   任何新增路径都可能漏发通知或重复发 ⇒ 统一收口到本函数。
 *   通知是旁路：try/catch 吞掉异常，绝不影响拉取结果。
 */
function finishPullSuccess(task: PullTaskInternal, engine: DockerEngine, originalImage: string): void {
  task.status = "success";
  task.endedAt = Date.now();
  pushOutput(task, `✓ 拉取完成: ${originalImage}`);
  try {
    notify({
      event: "updateComplete",
      title: `镜像已更新：${originalImage}`,
      summary: `镜像 ${originalImage} 拉取完成，本地已是最新版本。`,
      lines: [`引擎：${engine.name}`],
      level: "info",
      // 同一镜像 10 分钟内重复拉取只通知一次
      dedupKey: `pull:${engine.id}:${originalImage}`,
      engineId: engine.id,
    });
  } catch {
    /* 通知失败不影响拉取结果 */
  }
}

function startCliPull(task: PullTaskInternal, engine: DockerEngine, candidates: string[], originalImage: string): void {
  if (candidates.length === 0) {
    task.status = "error";
    task.endedAt = Date.now();
    task.error = "无可用拉取源";
    pushOutput(task, `✗ ${task.error}`);
    return;
  }
  const [pullImage, ...rest] = candidates;
  const env = dockerCliEnv();
  // CLI 需显式指向引擎配置的 socket（默认 /var/run/docker.sock 之外的路径尤其必要）
  env.DOCKER_HOST = `unix://${engine.socketPath}`;

  pushOutput(task, `$ docker pull ${pullImage}`);

  const child = spawn("docker", ["pull", pullImage], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32", // Windows 开发机需 shell 解析 docker.exe
  });
  task.child = child;

  let buf = "";
  const consume = (chunk: string) => {
    buf += chunk;
    // docker CLI 用 \r 原地刷新进度行，\r/\n 都视为行边界
    const parts = buf.split(/\r\n|\r|\n/);
    buf = parts.pop() || "";
    for (const line of parts) {
      const trimmed = line.trim();
      if (trimmed) handleCliPullLine(task, trimmed);
    }
  };
  child.stdout?.setEncoding("utf-8");
  child.stdout?.on("data", consume);

  const stderrLines: string[] = [];
  child.stderr?.setEncoding("utf-8");
  child.stderr?.on("data", (c: string) => {
    for (const line of String(c).split(/\r\n|\r|\n/)) {
      if (line.trim()) stderrLines.push(line.trim());
    }
    if (stderrLines.length > 10) stderrLines.splice(0, stderrLines.length - 10);
  });

  child.on("error", (err) => {
    task.child = null;
    task.endedAt = Date.now();
    if (task.status === "canceled") return;
    task.status = "error";
    task.error = `无法启动 docker 命令: ${err.message}`;
    pushOutput(task, `✗ ${task.error}`);
  });

  child.on("close", (code, signal) => {
    task.child = null;
    if (task.status === "canceled") return; // 已被用户取消
    if (code === 0) {
      finishPullSuccess(task, engine, originalImage);
    } else {
      const errText = stderrLines.join(" ") || `docker pull 异常退出（code=${code ?? signal}）`;
      if (rest.length > 0) {
        // 当前源失败，自动尝试下一个源（按数组顺序=优先级）
        pushOutput(task, `⚠ 源 ${pullImage} 拉取失败（${errText.split(/\r\n|\r|\n/)[0] || errText}），尝试下一个源: ${rest[0]}`);
        startCliPull(task, engine, rest, originalImage);
        return;
      }
      task.status = "error";
      task.endedAt = Date.now();
      task.error = errText;
      pushOutput(task, `✗ 拉取失败: ${task.error}`);
    }
  });
}

/**
 * SSH/TCP 远程引擎：通过远程 `docker` CLI 拉取，让远程 daemon 套用其 registry-mirrors。
 *
 * 背景：dockerode API 的 /images/create 不会套用 daemon 的 registry-mirrors，
 * 在被墙网络里会直连 registry-1.docker.io 超时；而远程 `docker pull` CLI 会正常用加速源。
 * - SSH：拼 `ssh [...opts] user@host "docker pull '<img>'"` 在远程执行（key 认证写临时私钥文件，
 *   password 认证用 sshpass 包裹；无 sshpass 时回退 dockerode API）。
 * - TCP：本地 `docker -H tcp://addr pull '<img>'`，由远程 daemon 套用加速源（TLS 自签名放行）。
 */
function startRemoteCliPull(task: PullTaskInternal, engine: DockerEngine, candidates: string[], originalImage: string): void {
  if (candidates.length === 0) {
    task.status = "error";
    task.endedAt = Date.now();
    task.error = "无可用拉取源";
    pushOutput(task, `✗ ${task.error}`);
    return;
  }
  const [pullImage, ...rest] = candidates;
  let command: string;
  let args: string[];
  let env = dockerCliEnv();
  let tmpKeyPath: string | null = null;

  // 远程 docker pull 命令（单引号包裹镜像名，转义内部单引号）
  const safeImg = pullImage.replace(/'/g, "'\\''");
  const remotePull = `docker pull '${safeImg}'`;

  if (engine.connectionType === "ssh") {
    const port = engine.sshPort || 22;
    const remote = `${engine.sshUsername}@${engine.sshHost}`;
    const sshBase = [
      "-p", String(port),
      "-o", "StrictHostKeyChecking=no",
      "-o", "UserKnownHostsFile=/dev/null",
      "-o", "LogLevel=ERROR",
    ];
    if (engine.sshAuthType === "key" && engine.sshKey) {
      const kp = path.join(os.tmpdir(), `dmk_${Date.now()}_${Math.random().toString(36).slice(2)}`);
      try { fs.writeFileSync(kp, engine.sshKey, { mode: 0o600 }); tmpKeyPath = kp; } catch { tmpKeyPath = null; }
      if (tmpKeyPath) sshBase.unshift("-i", tmpKeyPath);
    }
    command = "ssh";
    args = [...sshBase, remote, remotePull];
  } else {
    // TCP：本地 docker CLI 通过 tcp 连远程 daemon
    command = "docker";
    env.DOCKER_HOST = `tcp://${engine.tcpAddress}`;
    if (/^https:\/\//i.test(engine.tcpAddress)) env.DOCKER_TLS_VERIFY = "1";
    args = ["pull", pullImage];
  }

  // password 认证用 sshpass 包裹；缺失则回退 dockerode API（仅尝试原镜像名一次）
  if (engine.connectionType === "ssh" && engine.sshAuthType === "password" && engine.sshPassword) {
    let hasSshpass = false;
    try { hasSshpass = spawnSync("sshpass", ["-V"], { encoding: "utf-8" }).stdout?.length > 0; } catch { hasSshpass = false; }
    if (hasSshpass) {
      args = ["-p", engine.sshPassword, command, ...args];
      command = "sshpass";
    } else {
      pushOutput(task, "⚠ 未找到 sshpass，password 认证无法走远程 CLI，回退 API 拉取（远程 daemon 若不套加速源可能超时）");
      cleanupTmpKey(tmpKeyPath);
      startApiPull(task, engine, originalImage, originalImage);
      return;
    }
  }

  const cleanup = () => cleanupTmpKey(tmpKeyPath);

  pushOutput(task, `$ ${command === "sshpass" ? "sshpass -p *** ssh" : command} ... ${remotePull}`);

  const child = spawn(command, args, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });
  task.child = child;

  let buf = "";
  const consume = (chunk: string) => {
    buf += chunk;
    const parts = buf.split(/\r\n|\r|\n/);
    buf = parts.pop() || "";
    for (const line of parts) {
      const trimmed = line.trim();
      if (trimmed) handleCliPullLine(task, trimmed);
    }
  };
  child.stdout?.setEncoding("utf-8");
  child.stdout?.on("data", consume);

  const stderrLines: string[] = [];
  child.stderr?.setEncoding("utf-8");
  child.stderr?.on("data", (c: string) => {
    for (const line of String(c).split(/\r\n|\r|\n/)) {
      if (line.trim()) stderrLines.push(line.trim());
    }
    if (stderrLines.length > 10) stderrLines.splice(0, stderrLines.length - 10);
  });

  child.on("error", (err) => {
    task.child = null;
    cleanup();
    if (task.status === "canceled") return;
    task.status = "error";
    task.endedAt = Date.now();
    task.error = `无法启动 ${command} 命令: ${err.message}`;
    pushOutput(task, `✗ ${task.error}`);
  });

  child.on("close", (code, signal) => {
    task.child = null;
    cleanup();
    if (task.status === "canceled") return; // 已被用户取消
    if (code === 0) {
      finishPullSuccess(task, engine, originalImage);
    } else {
      const errText = stderrLines.join(" ") || `远程 docker pull 异常退出（code=${code ?? signal}）`;
      if (rest.length > 0) {
        // 当前源失败，自动尝试下一个源（按数组顺序=优先级）
        pushOutput(task, `⚠ 源 ${pullImage} 拉取失败（${errText.split(/\r\n|\r|\n/)[0] || errText}），尝试下一个源: ${rest[0]}`);
        startRemoteCliPull(task, engine, rest, originalImage);
        return;
      }
      task.status = "error";
      task.endedAt = Date.now();
      task.error = errText;
      pushOutput(task, `✗ 拉取失败: ${task.error}`);
    }
  });
}

/** 安全删除临时私钥文件 */
function cleanupTmpKey(p: string | null): void {
  if (!p) return;
  try { fs.unlinkSync(p); } catch { /* ignore */ }
}

/** 解析 docker CLI 字节数（如 "1.5MB"、"299MB"、"12kB"）为字节数 */
function parseCliSize(s: string): number | undefined {
  const m = s.trim().match(/^([\d.]+)\s*([kKmMgGtT]?)[bB]$/);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  if (Number.isNaN(n)) return undefined;
  const unit = m[2].toLowerCase();
  const mult = unit === "k" ? 1024 : unit === "m" ? 1024 ** 2 : unit === "g" ? 1024 ** 3 : unit === "t" ? 1024 ** 4 : 1;
  return Math.round(n * mult);
}

/**
 * 解析 docker pull 的单行输出并更新任务状态。
 * 层行格式：`085992e40cc3: Downloading [===>  ]  10.5MB/299MB`
 * 非层行（Pulling from / Digest / Status）只进 outputTail。
 */
function handleCliPullLine(task: PullTaskInternal, line: string): void {
  // 先识别层行：层进度行走「同层原地覆盖」，非层行（Pulling from / Digest / Status）只追加
  const m = line.match(/^([0-9a-f]{7,64}): (.+)$/);
  pushOutput(task, line, m ? m[1] : undefined);
  if (!m) return;

  const layerId = m[1];
  const rest = m[2];

  let status = rest;
  let progress: string | undefined;
  let current: number | undefined;
  let total: number | undefined;

  // 进度段：`10.5MB/299MB`（也可能只有进度没有方括号条）
  const pm = rest.match(/(\d+(?:\.\d+)?)\s*([kKmMgGtT]?B)\s*\/\s*(\d+(?:\.\d+)?)\s*([kKmMgGtT]?B)/);
  if (pm) {
    progress = `${pm[1]}${pm[2]}/${pm[3]}${pm[4]}`;
    current = parseCliSize(`${pm[1]}${pm[2]}`);
    total = parseCliSize(`${pm[3]}${pm[4]}`);
    status = rest.slice(0, pm.index ?? 0).replace(/\[[=>\s.]*\]\s*$/, "").trim();
  } else {
    status = rest.replace(/\[[=>\s.]*\]/, "").trim();
  }
  if (!status) status = "progress";

  const layer: PullLayerInfo = task.layerMap.get(layerId) || { id: layerId, status: "" };
  layer.status = status;
  if (progress) layer.progress = progress;
  if (current != null) layer.current = current;
  if (total != null) layer.total = total;
  task.layerMap.set(layerId, layer);
  task.layers = Array.from(task.layerMap.values());
}

/** 远程 SSH/TCP 引擎：dockerode API 拉取（无 sshpass 时的兜底路径，仅拉取一次） */
function startApiPull(task: PullTaskInternal, engine: DockerEngine, pullImage: string, originalImage: string): void {
  const docker = getDocker(engine);
  // dockerode pull：回调拿到进度流，followProgress 逐事件推进
  docker.pull(pullImage, (err: any, stream: any) => {
    if (err || !stream) {
      const errMsg = err?.message || `拉取 ${pullImage} 失败：无法建立进度流`;
      task.status = "error";
      task.endedAt = Date.now();
      task.error = errMsg;
      pushOutput(task, `✗ ${task.error}`);
      return;
    }
    task.stream = stream;
    pushOutput(task, `$ docker pull ${pullImage}`);

    docker.modem.followProgress(
      stream,
      // 完成回调
      (finErr: any, _output: any) => {
        task.stream = null;
        if (task.status === "canceled") return; // 已被用户取消
        if (finErr) {
          const errMsg = finErr.message || String(finErr);
          task.status = "error";
          task.endedAt = Date.now();
          task.error = errMsg;
          pushOutput(task, `✗ 拉取失败: ${task.error}`);
        } else {
          finishPullSuccess(task, engine, originalImage);
        }
      },
      // 进度回调：evt = { id, status, progress, progressDetail: { current, total } }
      (evt: any) => {
        if (!evt) return;
        const line = [evt.id, evt.status, evt.progress].filter(Boolean).join(" ");
        pushOutput(task, line, evt.id || undefined);
        if (evt.id) {
          // 按层 ID 聚合状态
          const layer: PullLayerInfo = task.layerMap.get(evt.id) || { id: evt.id, status: "" };
          layer.status = evt.status || layer.status;
          if (evt.progress) layer.progress = evt.progress;
          if (evt.progressDetail?.current != null) layer.current = evt.progressDetail.current;
          if (evt.progressDetail?.total != null) layer.total = evt.progressDetail.total;
          task.layerMap.set(evt.id, layer);
          task.layers = Array.from(task.layerMap.values());
        }
      }
    );
  });
}

/** 取消拉取任务：销毁进度流 / 终止 CLI 子进程 */
export function cancelImagePull(taskId: string): PullTaskInfo {
  const task = pullTasks.get(taskId);
  if (!task) throw new Error(`拉取任务不存在: ${taskId}`);
  if (task.status !== "pulling") return toPublicInfo(task); // 已结束的任务无需取消
  try { task.stream?.destroy?.(); } catch { /* 忽略销毁异常 */ }
  try { task.child?.kill("SIGTERM"); } catch { /* 忽略终止异常 */ }
  task.status = "canceled";
  task.endedAt = Date.now();
  pushOutput(task, `✗ 已取消拉取: ${task.image}`);
  return toPublicInfo(task);
}

/**
 * 手动清理单个拉取任务 —— 与「30 分钟 TTL 惰性清理」并列的第二种清理方式。
 * 直接从内存任务表移除，前端轮询一次即消失（前后端同时清理）。
 * 若任务仍在进行中，先中止进度流 / CLI 子进程，避免留下孤儿进程与后续输出。
 */
export function removePullTask(taskId: string): void {
  const task = pullTasks.get(taskId);
  if (!task) throw new Error(`拉取任务不存在: ${taskId}`);
  if (task.status === "pulling") {
    try { task.stream?.destroy?.(); } catch { /* 忽略销毁异常 */ }
    try { task.child?.kill("SIGTERM"); } catch { /* 忽略终止异常 */ }
    task.status = "canceled";
    task.endedAt = Date.now();
  }
  pullTasks.delete(taskId);
}

/** 获取单个任务信息 */
export function getPullTask(taskId: string): PullTaskInfo {
  const task = pullTasks.get(taskId);
  if (!task) throw new Error(`拉取任务不存在: ${taskId}`);
  return toPublicInfo(task);
}

/** 获取指定引擎的全部拉取任务（按启动时间倒序） */
export function listPullTasks(engineId: string): PullTaskInfo[] {
  cleanupFinishedPullTasks();
  return Array.from(pullTasks.values())
    .filter((t) => !engineId || t.engineId === engineId)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map(toPublicInfo);
}

/** 剥离内部引用，返回可序列化的任务信息 */
function toPublicInfo(task: PullTaskInternal): PullTaskInfo {
  return {
    id: task.id,
    engineId: task.engineId,
    image: task.image,
    status: task.status,
    startedAt: task.startedAt,
    endedAt: task.endedAt,
    error: task.error,
    layers: task.layers,
    outputTail: task.outputTail,
  };
}

// ============ 镜像导出（save）/ 导入（load） ============

/** 单引号包裹 shell 参数（用于拼远程 SSH 命令串，内部单引号转义为 '\''） */
function shellQuote(s: string): string {
  return `'${String(s).replace(/'/g, "'\\''")}'`;
}

/**
 * 生成「在指定引擎上执行一条 docker 子命令」的调用方式。
 *
 * 三种连接方式统一收敛到这里，避免 save/load 各写一套分支：
 * - socket：本地 docker CLI，DOCKER_HOST 指向引擎 socket
 * - tcp：本地 docker CLI，DOCKER_HOST=tcp://…（https 时开 TLS 校验）
 * - ssh：远程 `docker …`；key 认证写临时私钥并加 BatchMode，
 *   password 认证用 sshpass 喂密码（缺 sshpass 直接报错，不做无声回退）
 *
 * 返回值 cleanup 用于清理临时私钥等资源；shell 字段决定 spawn 是否走 shell。
 */
function buildEngineDockerCmd(
  engine: DockerEngine,
  dockerArgs: string[],
): { cmd: string; args: string[]; env: NodeJS.ProcessEnv; shell: boolean; cleanup: () => void } {
  const env = dockerCliEnv();
  const noop = () => { /* 无资源需清理 */ };

  if (engine.connectionType === "socket") {
    env.DOCKER_HOST = `unix://${engine.socketPath}`;
    return { cmd: "docker", args: dockerArgs, env, shell: process.platform === "win32", cleanup: noop };
  }
  if (engine.connectionType === "tcp") {
    const tls = /^https:\/\//i.test(engine.tcpAddress);
    env.DOCKER_HOST = tls ? engine.tcpAddress : `tcp://${engine.tcpAddress}`;
    if (tls) env.DOCKER_TLS_VERIFY = "1";
    return { cmd: "docker", args: dockerArgs, env, shell: process.platform === "win32", cleanup: noop };
  }

  // SSH：远程命令串（每个参数单独引号包裹，避免镜像名里的特殊字符被远程 shell 解释）
  const remoteCmd = ["docker", ...dockerArgs].map(shellQuote).join(" ");
  const sshBase: string[] = [
    "-p", String(engine.sshPort || 22),
    "-o", "StrictHostKeyChecking=no",
    "-o", "UserKnownHostsFile=/dev/null",
    "-o", "LogLevel=ERROR",
  ];

  let tmpKeyPath: string | null = null;
  const cleanup = () => {
    if (tmpKeyPath) {
      try { fs.unlinkSync(tmpKeyPath); } catch { /* 已删除或不可删 */ }
      tmpKeyPath = null;
    }
  };

  if (engine.sshAuthType === "key" && engine.sshKey) {
    const kp = path.join(os.tmpdir(), `dmk_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    try {
      fs.writeFileSync(kp, engine.sshKey, { mode: 0o600 });
      tmpKeyPath = kp;
      sshBase.unshift("-i", kp);
    } catch { tmpKeyPath = null; }
    // key 认证禁交互，避免私钥不可用时卡在密码提示
    sshBase.push("-o", "BatchMode=yes");
  }

  const remote = `${engine.sshUsername}@${engine.sshHost}`;

  if (engine.sshAuthType === "password" && engine.sshPassword) {
    let hasSshpass = false;
    try { hasSshpass = (spawnSync("sshpass", ["-V"], { encoding: "utf-8" }).stdout || "").length > 0; } catch { hasSshpass = false; }
    if (!hasSshpass) {
      cleanup();
      throw new Error("未找到 sshpass，password 认证的 SSH 引擎暂不支持镜像导入/导出，请改用密钥认证");
    }
    return { cmd: "sshpass", args: ["-p", engine.sshPassword, "ssh", ...sshBase, remote, remoteCmd], env, shell: false, cleanup };
  }
  return { cmd: "ssh", args: [...sshBase, remote, remoteCmd], env, shell: false, cleanup };
}

/** spawn 参数：SSH 走数组直传，本地/TCP 在 Windows 下需要 shell 解析 docker.exe */
function spawnOptsFor(engine: DockerEngine, inv: { env: NodeJS.ProcessEnv; shell: boolean }) {
  return { env: inv.env, stdio: ["pipe", "pipe", "pipe"] as ["pipe", "pipe", "pipe"], shell: inv.shell };
}

/**
 * 导出镜像为 tar 文件（供下载）。
 *
 * 为什么先落地临时文件、不直接 `docker save | res`：
 * 直接流式下发时响应头已发出，`docker save` 失败（镜像不存在等）只能表现为
 * 「下载到一半中断」，前端拿不到任何错误信息。落地后失败可回 JSON 错误。
 *
 * 统一用 stdout 重定向而不是 `docker save -o <file>`：SSH 引擎下 `-o` 是**远程**路径，
 * 文件会写到远端机器上，本地拿不到。
 */
export async function saveImageToFile(
  engine: DockerEngine,
  imageRef: string,
): Promise<{ path: string; size: number; cleanup: () => void }> {
  const tmpPath = path.join(os.tmpdir(), `dm-image-save-${Date.now()}-${Math.random().toString(36).slice(2)}.tar`);
  const cleanup = () => { try { fs.unlinkSync(tmpPath); } catch { /* 已删除或不存在 */ } };

  const inv = buildEngineDockerCmd(engine, ["save", imageRef]);

  const child = spawn(inv.cmd, inv.args, spawnOptsFor(engine, inv));
  const out = fs.createWriteStream(tmpPath);

  let stderr = "";
  child.stderr?.setEncoding("utf-8");
  child.stderr?.on("data", (c: string) => { stderr = (stderr + c).slice(-4000); });
  child.stdout?.pipe(out);
  // 子进程提前退出（EPIPE）时忽略写流错误，最终以退出码为准
  child.stdin?.on("error", () => { /* ignore */ });

  const exited = new Promise<number | null>((resolve, reject) => {
    child.on("error", (e) => reject(new Error(`无法启动 docker 命令: ${e.message}`)));
    child.on("close", (code) => resolve(code));
  });
  const flushed = new Promise<void>((resolve, reject) => {
    out.on("error", (e) => reject(new Error(`写入临时文件失败: ${e.message}`)));
    out.on("finish", () => resolve());
    out.on("close", () => resolve());
  });

  let code: number | null = null;
  try {
    [code] = await Promise.all([exited, flushed]);
  } catch (e: any) {
    try { child.kill("SIGTERM"); } catch { /* 已退出 */ }
    out.destroy();
    cleanup();
    inv.cleanup();
    throw e;
  }
  inv.cleanup();

  if (code !== 0) {
    cleanup();
    throw new Error(`docker save 失败（退出码 ${code ?? "未知"}）：${stderr.trim() || "无输出"}`);
  }
  const size = fs.existsSync(tmpPath) ? fs.statSync(tmpPath).size : 0;
  if (size === 0) {
    cleanup();
    throw new Error("导出失败：docker save 未产出任何数据");
  }
  return { path: tmpPath, size, cleanup };
}

/**
 * 把「命令输出流」切成行并逐行回调。
 *
 * docker load / save 的进度输出同时使用 `\n`（分层完成）与 `\r`（原地刷新进度条），
 * 两种分隔符都要按行切开；跨 chunk 的半行留在 carry 里等下一块（否则行会被腰斩）。
 * 连续重复行（`\r` 原地刷新会产生大量同内容行）直接丢弃，避免污染进度流。
 */
function createLineSplitter(onLine: (line: string) => void) {
  let carry = "";
  let last = "";
  return (chunk: string) => {
    carry += chunk;
    const parts = carry.split(/\r\n|\r|\n/);
    carry = parts.pop() ?? "";
    for (const raw of parts) {
      const line = raw.trim();
      if (!line || line === last) continue;
      last = line;
      onLine(line);
    }
  };
}

/**
 * 从可读流导入镜像（上传 tar → 管道进 `docker load` 的 stdin）。
 *
 * 不用 express.raw 缓冲请求体：镜像 tar 动辄数百 MB~数 GB，全量进内存会打爆服务端。
 * 客户端中途断开时主动结束子进程，避免 `docker load` 一直等 stdin。
 *
 * onOutputLine：docker load 每产出一行输出就回调一次（供路由侧流式下发给前端做进度展示）。
 * stdout / stderr 都接——不同 docker 版本把 `Loading layer` 进度与 `Loaded image` 结果
 * 分别写在两个流上，只接一个会漏进度。
 */
export async function loadImageFromStream(
  engine: DockerEngine,
  input: NodeJS.ReadableStream,
  onOutputLine?: (line: string) => void,
): Promise<{ output: string; images: string[] }> {
  const inv = buildEngineDockerCmd(engine, ["load"]);
  try {
    return await new Promise<{ output: string; images: string[] }>((resolve, reject) => {
      const child = spawn(inv.cmd, inv.args, spawnOptsFor(engine, inv));
      let stdout = "";
      let stderr = "";
      // 进度行直通前端；设上限防止极端输出把响应流淹掉（收尾结果仍以完整 stdout/stderr 为准）
      let emitted = 0;
      const emit = (line: string) => {
        if (!onOutputLine || emitted >= 2000) return;
        emitted++;
        onOutputLine(line);
      };
      const splitOut = createLineSplitter(emit);
      const splitErr = createLineSplitter(emit);

      child.stdout?.setEncoding("utf-8");
      child.stdout?.on("data", (c: string) => { stdout = (stdout + c).slice(-8000); splitOut(c); });
      child.stderr?.setEncoding("utf-8");
      child.stderr?.on("data", (c: string) => { stderr = (stderr + c).slice(-8000); splitErr(c); });

      let inputEnded = false;
      input.on("end", () => { inputEnded = true; });
      input.on("close", () => {
        // 非正常结束（客户端断开/超时）→ 结束子进程，避免其一直等 stdin
        if (!inputEnded) { try { child.kill("SIGTERM"); } catch { /* 已退出 */ } }
      });
      input.on("error", (e: Error) => {
        try { child.kill("SIGTERM"); } catch { /* 已退出 */ }
        reject(new Error(`读取上传数据失败: ${e.message}`));
      });
      // 子进程提前退出会导致 stdin EPIPE，属预期，等 close 里按退出码判定
      child.stdin?.on("error", () => { /* ignore */ });
      input.pipe(child.stdin!);

      child.on("error", (e) => reject(new Error(`无法启动 docker 命令: ${e.message}`)));
      child.on("close", (code) => {
        const merged = [stdout, stderr].map((s) => s.trim()).filter(Boolean).join("\n");
        if (code === 0) {
          const images = (stdout.match(/Loaded image[^\n]*/g) || []).map((l) => l.trim());
          resolve({ output: merged || "导入完成", images });
        } else {
          reject(new Error(`docker load 失败（退出码 ${code ?? "未知"}）：${stderr.trim() || stdout.trim() || "无输出"}（请确认上传的是 docker save 导出的 tar）`));
        }
      });
    });
  } finally {
    inv.cleanup();
  }
}

/**
 * 容器内文件管理（参考 1panel 的容器文件浏览器）。
 *
 * 设计约束：
 * - `docker exec` 必须容器处于 running 状态，因此所有操作前先 assertContainerRunning。
 * - 三态引擎（socket / tcp / ssh）统一走 `buildEngineDockerCmd` + `spawn`，不依赖 dockerode
 *   （dockerode 连不上 SSH 引擎）。脚本路径一律作为 `sh -c` 的位置参数 `$1`/`$2` 传入，
 *   避免把容器路径写进单引号脚本里造成引号冲突。
 * - 读文件用 `cat` 透传 stdout（二进制安全）；写文件用 `cat > path` 把 Buffer 喂进 stdin。
 */

export interface ContainerFileEntry {
  name: string;
  /** 容器内绝对路径 */
  path: string;
  /** 字节数；符号链接取链接本身长度 */
  size: number;
  /** mtime，ISO 字符串（由 stat 的 epoch 秒转换） */
  mtime: string;
  /** 10 位权限串，如 `drwxr-xr-x` / `-rw-r--r--` */
  mode: string;
  isDir: boolean;
  isSymlink: boolean;
  /** 符号链接目标（仅 isSymlink 时有值） */
  target?: string;
}

interface ExecCaptureOptions {
  /** 需要写入容器 stdin 的内容（如写文件）；有值会自动加 `-i` 并喂入 */
  input?: Buffer;
  timeoutMs?: number;
  /** 作为 `sh -c <script>` 之后的位置参数传入（脚本内用 `$1`/`$2` 引用） */
  scriptArgs?: string[];
  /**
   * stdout 累计上限（字节）。超限立即 SIGKILL 并 reject。
   * 打包下载大目录可能产生 GB 级 stdout，全量驻留内存会打爆进程。
   */
  maxBytes?: number;
}

interface ExecCaptureResult {
  stdout: Buffer;
  stderr: string;
  exitCode: number | null;
}

/**
 * 在容器内执行一条 `sh -c <script>`（经由 docker exec），收集 stdout（Buffer，二进制安全）/
 * stderr / 退出码。读取类操作不传 input（自动关闭 stdin 让 shell 拿到 EOF）；写入类传入
 * input（自动加 `-i`）。脚本里的容器路径一律通过 scriptArgs 以位置参数传入，杜绝引号冲突。
 */
function execInContainer(
  engine: DockerEngine,
  containerId: string,
  script: string,
  opts: ExecCaptureOptions = {},
): Promise<ExecCaptureResult> {
  const args = ["exec", ...(opts.input ? ["-i"] : []), containerId, "sh", "-c", script, ...(opts.scriptArgs ?? [])];
  const inv = buildEngineDockerCmd(engine, args);
  return new Promise<ExecCaptureResult>((resolve, reject) => {
    const child = spawn(inv.cmd, inv.args, spawnOptsFor(engine, inv));
    const chunks: Buffer[] = [];
    let stderr = "";
    let totalOut = 0;
    let overflow = false;
    child.stdout?.on("data", (c: Buffer) => {
      if (overflow) return;
      totalOut += c.length;
      if (opts.maxBytes && totalOut > opts.maxBytes) {
        overflow = true;
        try { child.kill("SIGKILL"); } catch { /* 已退出 */ }
        return;
      }
      chunks.push(c);
    });
    child.stderr?.setEncoding("utf-8");
    child.stderr?.on("data", (c: string) => { stderr = (stderr + c).slice(-4000); });
    child.on("error", (e) => reject(new Error(`无法启动 docker 命令: ${e.message}`)));
    // 读取类操作没有 stdin 输入，立即关闭让容器内 shell 收到 EOF，否则会挂起等待输入
    if (opts.input) {
      try { child.stdin!.write(opts.input); } catch { /* 已关闭 */ }
    }
    try { child.stdin?.end(); } catch { /* 已关闭 */ }
    const timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch { /* 已退出 */ } }, opts.timeoutMs ?? 20000);
    child.on("close", (code) => {
      clearTimeout(timer);
      inv.cleanup();
      if (overflow) {
        const capMB = Math.round((opts.maxBytes ?? 0) / 1024 / 1024);
        reject(new Error(`打包结果超过 ${capMB} MB 上限已中止，请改用更小的目录，或到容器内直接导出`));
        return;
      }
      resolve({ stdout: Buffer.concat(chunks), stderr: stderr.trim(), exitCode: code });
    });
  });
}

/** 容器文件操作前置：仅运行中容器可用。docker exec 一个 `true`，非 0 退出即视为未运行。 */
export async function assertContainerRunning(engine: DockerEngine, containerId: string): Promise<void> {
  const r = await execInContainer(engine, containerId, "true", { timeoutMs: 8000 });
  if (r.exitCode !== 0) {
    const msg = r.stderr || `docker exec 退出码 ${r.exitCode}`;
    if (/not running/i.test(msg)) throw new Error("容器未运行，文件管理需要运行中的容器");
    throw new Error(`容器未运行或无法执行命令：${msg}`);
  }
}

/** 归一化容器内路径：统一 POSIX、解析 `..`、确保以 `/` 开头。容器路径无法逃逸容器本身。 */
export function normalizeContainerPath(p: string): string {
  return pathPosix.resolve("/", p || "/");
}

/**
 * 解析 `ls`/`stat` 产出的 `权限|大小|epoch|名称|链接目标` 行（每行一条）。
 * 符号链接的 size 取链接本身长度、target 取 `readlink` 结果。
 */
function parseContainerFileList(stdout: string, baseDir: string): ContainerFileEntry[] {
  const entries: ContainerFileEntry[] = [];
  for (const raw of stdout.split("\n")) {
    const line = raw.replace(/\r/g, "");
    if (!line) continue;
    const parts = line.split("|");
    if (parts.length < 5) continue;
    const [mode, sizeStr, mtimeStr, name, target = ""] = parts;
    if (!name || name === "." || name === "..") continue;
    const isSymlink = mode.charAt(0) === "l";
    const isDir = mode.charAt(0) === "d";
    const size = Number.parseInt(sizeStr, 10);
    const mtimeEpoch = Number.parseInt(mtimeStr, 10);
    entries.push({
      name,
      path: pathPosix.join(baseDir, name),
      size: Number.isFinite(size) ? size : 0,
      mtime: Number.isFinite(mtimeEpoch) ? new Date(mtimeEpoch * 1000).toISOString() : "",
      mode: mode || "",
      isDir,
      isSymlink,
      target: isSymlink && target ? target : undefined,
    });
  }
  return entries;
}

/**
 * 列出容器内某目录的内容。脚本用 `ls -1a` 取条目、`stat -c` 取每条的权限/大小/mtime、
 * 符号链接额外 `readlink` 取目标；GNU coreutils 与 busybox 的 stat 均支持该格式。
 */
export async function listContainerFiles(
  engine: DockerEngine,
  containerId: string,
  dir: string,
): Promise<ContainerFileEntry[]> {
  await assertContainerRunning(engine, containerId);
  const baseDir = normalizeContainerPath(dir);
  const script = [
    `cd "$1" 2>/dev/null || exit 2`,
    `ls -1a 2>/dev/null | while IFS= read -r n; do`,
    `  [ "$n" = "." ] && continue`,
    `  [ "$n" = ".." ] && continue`,
    `  [ -z "$n" ] && continue`,
    `  A=$(stat -c '%A' "$n" 2>/dev/null) || continue`,
    `  S=$(stat -c '%s' "$n" 2>/dev/null)`,
    `  Y=$(stat -c '%Y' "$n" 2>/dev/null)`,
    `  if [ -L "$n" ]; then T=$(readlink "$n"); else T=""; fi`,
    `  printf '%s|%s|%s|%s|%s\\n' "$A" "$S" "$Y" "$n" "$T"`,
    `done`,
  ].join("\n");
  const r = await execInContainer(engine, containerId, script, { scriptArgs: ["_", baseDir], timeoutMs: 20000 });
  if (r.exitCode === 2) throw new Error(`目录不存在或无权限：${baseDir}`);
  if (r.exitCode !== 0) throw new Error(`列出目录失败：${r.stderr || "未知错误"}`);
  return parseContainerFileList(r.stdout.toString("utf-8"), baseDir);
}

/** 读取容器内文件内容为 Buffer（二进制安全）。查看/下载共用。 */
export async function readContainerFile(
  engine: DockerEngine,
  containerId: string,
  filePath: string,
): Promise<Buffer> {
  await assertContainerRunning(engine, containerId);
  const p = normalizeContainerPath(filePath);
  const script = `cat -- "$1"`;
  const r = await execInContainer(engine, containerId, script, { scriptArgs: ["_", p], timeoutMs: 30000 });
  if (r.exitCode !== 0) throw new Error(`读取文件失败：${r.stderr || "未知错误"}`);
  return r.stdout;
}

/** 打包下载的体积上限（256 MB）：兼顾浏览器下载体验与进程内存 */
export const ARCHIVE_MAX_BYTES = 256 * 1024 * 1024;

/**
 * 把容器内路径（目录或文件）打包成 tar.gz，返回完整字节。
 *
 * 选 tar.gz 而非 zip：容器镜像里 `tar` 几乎必然存在（busybox / alpine 内置），
 * 而 `zip` 在新版 busybox 中已被移除、普通镜像也常不装 —— tar 是唯一可靠的选择。
 * `-C <父目录> <名>` 让归档内只含目标本身（不带父级路径），解压即得同名条目。
 *
 * 入参校验放在容器探活**之前**：非法路径（根目录 / 空）当场报错，
 * 不必先为一次注定失败的请求付一次 docker exec 往返。
 */
export async function archiveContainerPath(
  engine: DockerEngine,
  containerId: string,
  targetPath: string,
): Promise<Buffer> {
  const abs = normalizeContainerPath(targetPath);
  if (abs === "/") throw new Error("不能打包容器根目录，请先进入目标目录后再打包");
  const parent = pathPosix.dirname(abs);
  const base = pathPosix.basename(abs);
  if (!base || base === "." || base === "..") throw new Error("路径无效，无法打包");
  await assertContainerRunning(engine, containerId);
  const script = `tar czf - -C "$1" "$2"`;
  const r = await execInContainer(engine, containerId, script, {
    // 第一个元素是 $0 占位符（与既有调用一致），$1=父目录、$2=目标名
    scriptArgs: ["_", parent || "/", base],
    timeoutMs: 120000,
    maxBytes: ARCHIVE_MAX_BYTES,
  });
  if (r.exitCode !== 0) {
    throw new Error(`打包失败：${r.stderr || `tar 退出码 ${r.exitCode}`}`);
  }
  return r.stdout;
}

/** 把 Buffer 写入容器内文件（覆盖写）。 */
export async function writeContainerFile(
  engine: DockerEngine,
  containerId: string,
  filePath: string,
  content: Buffer,
): Promise<void> {
  await assertContainerRunning(engine, containerId);
  const p = normalizeContainerPath(filePath);
  const script = `cat > "$1"`;
  const r = await execInContainer(engine, containerId, script, { input: content, scriptArgs: ["_", p], timeoutMs: 30000 });
  if (r.exitCode !== 0) throw new Error(`写入文件失败：${r.stderr || "未知错误"}`);
}

/** 在容器内新建空文件或目录。 */
export async function createContainerEntry(
  engine: DockerEngine,
  containerId: string,
  targetPath: string,
  type: "file" | "dir",
): Promise<void> {
  await assertContainerRunning(engine, containerId);
  const p = normalizeContainerPath(targetPath);
  const script = type === "dir" ? `mkdir -p -- "$1"` : `touch -- "$1"`;
  const r = await execInContainer(engine, containerId, script, { scriptArgs: ["_", p], timeoutMs: 15000 });
  if (r.exitCode !== 0) throw new Error(`创建${type === "dir" ? "目录" : "文件"}失败：${r.stderr || "未知错误"}`);
}

/** exec 失败 stderr 转译：bind mount 挂载点在容器内 mv/rm 必然 EBUSY（内核限制），转成可操作的人话 */
function translatePathExecError(op: string, stderr: string): string {
  const s = (stderr || "").toLowerCase();
  if (s.includes("resource busy") || s.includes("device or resource busy") || s.includes("ebusy")) {
    return `${op}失败：该路径是容器的挂载点（bind mount），内核不允许在容器内${op}它。请在宿主机上对源路径${op}，或修改容器的挂载配置后重建容器。`;
  }
  return `${op}失败：${stderr || "未知错误"}`;
}

/** 重命名/移动容器内路径（oldPath -> newPath，均容器内绝对路径）。 */
export async function renameContainerPath(
  engine: DockerEngine,
  containerId: string,
  oldPath: string,
  newPath: string,
): Promise<void> {
  await assertContainerRunning(engine, containerId);
  const a = normalizeContainerPath(oldPath);
  const b = normalizeContainerPath(newPath);
  const script = `mv -- "$1" "$2"`;
  const r = await execInContainer(engine, containerId, script, { scriptArgs: ["_", a, b], timeoutMs: 15000 });
  if (r.exitCode !== 0) throw new Error(translatePathExecError("重命名", r.stderr));
}

/** 删除容器内路径（递归）。UI 层需二次确认。 */
export async function removeContainerPath(
  engine: DockerEngine,
  containerId: string,
  targetPath: string,
): Promise<void> {
  await assertContainerRunning(engine, containerId);
  const p = normalizeContainerPath(targetPath);
  const script = `rm -rf -- "$1"`;
  const r = await execInContainer(engine, containerId, script, { scriptArgs: ["_", p], timeoutMs: 20000 });
  if (r.exitCode !== 0) throw new Error(translatePathExecError("删除", r.stderr));
}

/** 修改容器内路径权限（mode 透传，如 `644` / `u+x`）。 */
export async function chmodContainerPath(
  engine: DockerEngine,
  containerId: string,
  targetPath: string,
  mode: string,
): Promise<void> {
  await assertContainerRunning(engine, containerId);
  const p = normalizeContainerPath(targetPath);
  const safeMode = String(mode).replace(/[^0-7ugoa,+-]/g, "");
  if (!safeMode) throw new Error("权限格式非法");
  const script = `chmod ${safeMode} -- "$1"`;
  const r = await execInContainer(engine, containerId, script, { scriptArgs: ["_", p], timeoutMs: 15000 });
  if (r.exitCode !== 0) throw new Error(`修改权限失败：${r.stderr || "未知错误"}`);
}

/**
 * 获取数据卷列表
 * Docker API v1.42+ 弃用了 /volumes?size（新版直接报错），UsageData.Size 不再返回，
 * 因此列表本身不查大小，改由 attachVolumeSizes 走 CLI `docker system df -v` 回填。
 */
export async function getVolumes(engine: DockerEngine): Promise<any> {
  const docker = getDocker(engine);
  // Docker API 的 /volumes 列表不返回 InUse 字段，需按容器 Mounts 自行判定：
  // 并行拉一次容器列表（含停止），建「卷名 -> 关联容器名」映射，回填 InUse / UsedBy
  const [result, containers] = await Promise.all([
    withTimeout(docker.listVolumes(), 10000),
    withTimeout(docker.listContainers({ all: true }), 10000).catch(() => [] as any[]),
  ]);
  const volumes: any[] = result?.Volumes || [];
  const volumeContainers = new Map<string, string[]>();
  for (const c of containers) {
    for (const m of c.Mounts || []) {
      if (!m.Name) continue; // 只关注命名卷（bind mount 无 Name）
      const arr = volumeContainers.get(m.Name) || [];
      arr.push(c.Names?.[0]?.replace(/^\//, "") || c.Id?.slice(0, 12) || "");
      volumeContainers.set(m.Name, arr);
    }
  }
  if (volumes.length > 0) {
    const sizes = getVolumeSizes(engine);
    for (const v of volumes) {
      v.InUse = volumeContainers.has(v.Name);
      if (v.InUse) v.UsedBy = volumeContainers.get(v.Name);
      const bytes = sizes.get(v.Name);
      if (typeof bytes === "number" && bytes >= 0) {
        v.UsageData = { Size: bytes, RefCount: v.UsageData?.RefCount ?? (v.InUse ? 1 : 0) };
      }
    }
  }
  return result;
}

/** 卷大小缓存：engineId -> { at, sizes }。`docker system df -v` 要对每个卷跑 du，量大时偏慢，
 *  60 秒内重复刷新（切页 / 多端打开）直接用缓存，避免每次都触发全量统计。 */
const volumeSizeCache = new Map<string, { at: number; sizes: Map<string, number> }>();
const VOLUME_SIZE_CACHE_TTL_MS = 60_000;

function getVolumeSizes(engine: DockerEngine): Map<string, number> {
  const cached = volumeSizeCache.get(engine.id);
  if (cached && Date.now() - cached.at < VOLUME_SIZE_CACHE_TTL_MS) return cached.sizes;
  const sizes = getVolumeSizesViaCli(engine) || new Map<string, number>();
  volumeSizeCache.set(engine.id, { at: Date.now(), sizes });
  return sizes;
}

/** 通过 `docker system df -v` 解析「Local Volumes space usage」表格，返回卷名 -> 字节数。
 *  与镜像拉取铁律一致：SSH 引擎跑远程 CLI，TCP 引擎本地 CLI + DOCKER_HOST，socket 引擎本地 CLI。
 *  失败（CLI 缺失 / 超时）不抛出，仅返回 null，前端大小列显示「—」。 */
function getVolumeSizesViaCli(engine: DockerEngine): Map<string, number> | null {
  let out: string;
  try {
    if (engine.connectionType === "ssh") {
      out = sshExec(engine, "docker system df -v", { timeout: 30000 });
    } else {
      const env: NodeJS.ProcessEnv = {};
      if (engine.connectionType === "tcp") {
        env.DOCKER_HOST = `tcp://${engine.tcpAddress}`;
        if (/^https:\/\//i.test(engine.tcpAddress)) env.DOCKER_TLS_VERIFY = "1";
      }
      out = run("docker", ["system", "df", "-v"], { env, timeout: 30000 });
    }
  } catch (e: any) {
    console.warn(`获取卷大小失败（大小列将显示为 —）：${e.message}`);
    return null;
  }

  const sizes = new Map<string, number>();
  let inVolumeSection = false;
  for (const raw of out.split("\n")) {
    const line = raw.replace(/\r/g, "").trim();
    if (/^VOLUME NAME\s+LINKS\s+SIZE/.test(line)) { inVolumeSection = true; continue; }
    if (!inVolumeSection) continue;
    if (!line) { inVolumeSection = false; continue; } // 空行 = 表格段落结束
    // 卷名不含空格，行尾两个字段固定为 LINKS(整数) 和 SIZE(如 12.3MB / 0B)
    const m = line.match(/^(.+?)\s+(\d+)\s+([\d.]+)\s*([kKMGTP]?B)$/);
    if (m) sizes.set(m[1].trim(), parseDockerSizeToBytes(m[3], m[4]));
  }
  return sizes.size > 0 ? sizes : null;
}

/**
 * 获取堆栈列表（多数据源合并：容器标签 + 本地 compose 文件扫描）
 * 解决 docker compose down 后容器被移除导致堆栈"消失"的问题
 */
export async function getStacks(engine: DockerEngine): Promise<any[]> {
  const docker = getDocker(engine);
  const containers = await withTimeout(docker.listContainers({ all: true }), 10000);

  // 按项目名分组 — 只收录同时有 compose project 和 service 标签的容器
  // 且排除 exited/dead 的无主容器（避免幽灵容器如 "thirsty_ritchie" 等 Docker 自动生成名）
  const projectMap = new Map<string, any[]>();
  for (const c of containers) {
    const labels = c.Labels || {};
    const project = labels["com.docker.compose.project"];
    const service = labels["com.docker.compose.service"];
    if (!project || !service) continue;
    if (!projectMap.has(project)) projectMap.set(project, []);
    projectMap.get(project)!.push(c);
  }

  const stacks: any[] = [];
  const seenProjects = new Set<string>();
  // v1.50.28：堆栈内容器状态映射，与前端 transformContainers 的 stateMap 对齐。
  // 此前 running/paused 之外一律 stopped，Docker 的 restarting 被吞掉，子表永远看不到「重启中」
  const stackContainerStateMap: Record<string, string> = {
    running: "running",
    paused: "paused",
    restarting: "restarting",
  };

  for (const [projectName, projectContainers] of projectMap) {
    seenProjects.add(projectName);
    const labels = projectContainers[0]?.Labels || {};
    const composeFile = labels["com.docker.compose.project.config_files"] || "";
    const workingDir = labels["com.docker.compose.project.working_dir"] || "";

    const running = projectContainers.filter((c) => c.State === "running").length;
    // v1.50.26：Docker 的 paused 是独立 State；全部/部分容器暂停且无运行容器时，
    // 堆栈状态应为「已暂停」而非「已停止」（此前 running===0 一律判 stopped）
    const paused = projectContainers.filter((c) => c.State === "paused").length;
    // v1.50.28：restarting 是 Docker 的独立 State；无运行容器但有重启中容器时，
    // 堆栈状态应为「重启中」而非「已停止」（重启中是活跃过渡态，优先级高于 paused）
    const restarting = projectContainers.filter((c) => c.State === "restarting").length;
    const total = projectContainers.length;
    let status: string;
    if (running === total) status = "running";
    else if (running === 0 && restarting > 0) status = "restarting";
    else if (running === 0 && paused > 0) status = "paused";
    else if (running === 0) status = "stopped";
    else status = "partial";

    // v1.65.15：uptime 基准从「最早创建时间 Created」改为「最早本次启动时间 StartedAt」——
    // Created 在电脑/容器重启后不变，导致堆栈运行时长持续累加不重置；
    // StartedAt 需逐容器 inspect（listContainers 不返回），对 running 容器并行取（3s 超时兜底 Created）
    const runningList = projectContainers.filter((c) => c.State === "running");
    const startedTimes = await Promise.all(
      runningList.map(async (c) => {
        try {
          const inspect = await withTimeout(docker.getContainer(c.Id).inspect(), 3000);
          const t = inspect?.State?.StartedAt ? Date.parse(inspect.State.StartedAt) : 0;
          if (t > 0) return t;
        } catch {
          /* inspect 失败兜底 Created */
        }
        return (c.Created || 0) * 1000;
      })
    );
    const validStarts = startedTimes.filter((t) => t > 0);
    const oldestStart = validStarts.length > 0 ? Math.min(...validStarts) : 0;

    // 读取 compose 文件内容（支持远程 SSH 引擎）
    const composeContent = readStackFile(engine, composeFile);

    // 读取 .env 文件内容
    const envPath = workingDir ? joinPath(engine, workingDir, ".env") : "";
    const envContent = readStackFile(engine, envPath);

    const stackContainers = projectContainers.map((c) => {
      const cLabels = c.Labels || {};
      // service 标签已在筛选阶段保证存在，无需回退到 docker 自动生成名
      const serviceName = cLabels["com.docker.compose.service"];
      const repoTag = c.Image || "";
      const [image, tag] = repoTag.includes(":") ? repoTag.split(/:(.+)/) : [repoTag, "latest"];
      const networks = c.NetworkSettings?.Networks || {};
      const netKeys = Object.keys(networks);
      const ip = netKeys.length > 0 ? networks[netKeys[0]]?.IPAddress || "" : "";

      // 端口映射合并显示：宿主机端口:容器端口/协议（如 8807:8080/tcp）
      // 无宿主机映射的条目不显示；按完整映射去重（0.0.0.0/:: 绑定会产生重复条目）
      const portSet = new Set<string>();
      for (const p of c.Ports || []) {
        if (!p.PublicPort || !p.PrivatePort) continue;
        portSet.add(`${p.PublicPort}:${p.PrivatePort}/${p.Type || "tcp"}`);
      }
      const ports = Array.from(portSet).join(", ");

      return {
        name: serviceName,
        // 真实容器标识（v1.43.29）：compose 允许 container_name 自定义容器名
        // （如 safeline 项目服务 detect → 容器 safeline-detector），仅靠服务名
        // 推断会让容器页「堆栈」列匹配失败；带出短 id 与真实容器名供前端精确匹配
        containerId: (c.Id || "").slice(0, 12),
        containerName: (c.Names?.[0] || "").replace(/^\//, ""),
        image: image,
        tag: tag,
        // v1.50.26：保留 paused 状态；v1.50.28：透传 restarting（Docker 重启过程中的独立 State），
        // 此前两者之外一律被吞成 stopped，导致子表显示「已停止」
        status: stackContainerStateMap[c.State] || "stopped",
        network: netKeys[0] || "bridge",
        ip: ip || "—",
        ports: ports || "—",
        hasUpdate: false,
      };
    });

    stacks.push({
      id: projectName,
      name: projectName,
      status,
      totalContainers: total,
      runningContainers: running,
      uptime: oldestStart ? formatUptime(oldestStart) : "—",
      composeFilePath: composeFile,
      composeContent,
      envContent,
      workingDir,
      containers: stackContainers,
    });
  }

  // 补充扫描本地 stacks 目录：本地目录优先于容器标签
  // 即便堆栈有运行容器（config_files 标签可能指向旧路径），
  // 只要本地 COMPOSE_DIR/<name>/ 下存在 compose 文件，就用本地路径+内容覆盖
  const stacksDir = COMPOSE_DIR;
  if (fs.existsSync(stacksDir)) {
    const entries = fs.readdirSync(stacksDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const name = entry.name;

      const dirPath = path.join(stacksDir, name);
      // 本地扫描兼容 .yaml 和 .yml 四种文件名（与 saveStackCompose 对齐）
      const localComposeNames = ["compose.yaml", "docker-compose.yaml", "compose.yml", "docker-compose.yml"];
      let composeFilePath = "";
      for (const fname of localComposeNames) {
        const p = path.join(dirPath, fname);
        if (fs.existsSync(p)) { composeFilePath = p; break; }
      }

      // 读取元信息（描述、图标、WebUI Labels、Settings）
      // 规范布局：name / description 为纯文本元文件；.stack-meta.json 仅存 icon/settings 等扩展字段
      const metaPath = path.join(dirPath, ".stack-meta.json");
      let hasMeta = false;
      let metaDescription = "";
      let metaIcon = "";
      let metaWebuiLabels: any[] = [];
      let metaSettings: any = {};
      let metaTags: any[] = [];
      if (fs.existsSync(metaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
          hasMeta = true;
          metaDescription = meta.description || "";
          metaIcon = meta.icon || "";
          metaWebuiLabels = meta.webuiLabels || [];
          metaSettings = meta.settings || {};
          metaTags = meta.tags || [];
        } catch { /* ignore */ }
      }
      // description 元文件优先（统一规范）
      const descFile = path.join(dirPath, "description");
      if (fs.existsSync(descFile)) {
        const text = fs.readFileSync(descFile, "utf-8").trim();
        if (text) metaDescription = text;
      }
      // 图标：目录内 icon.* 文件存在即视为有图标（v1.49.0：仅当 meta 无新式图库 URL 时回退，避免覆盖图库选择）
      const hasIconFile = fs.readdirSync(dirPath).some((f) => /^icon\.(png|jpe?g|gif|svg|webp|ico)$/i.test(f));
      if (hasIconFile && (!metaIcon || /^\/api\/stack-icons\/[^/]+$/.test(metaIcon))) {
        metaIcon = `/api/stack-icons/${encodeURIComponent(name)}`;
      }

      // 既没有 compose 文件、meta 文件，也没有 description 元文件：认为是残留空目录，跳过
      if (!composeFilePath && !hasMeta && !metaDescription) continue;

      // 读取 compose 和 .env 文件内容（兼容 SSH 引擎）
      const composeContent = composeFilePath ? readStackFile(engine, composeFilePath) : "";
      const envPath = path.join(dirPath, ".env");
      const envContent = readStackFile(engine, envPath);
      const description = metaDescription;
      const icon = metaIcon;
      const webuiLabels = metaWebuiLabels;
      const settings = metaSettings;

      const existingIndex = stacks.findIndex((s) => s.name === name);
      if (existingIndex >= 0) {
        // 已有容器数据的条目：覆盖 composeFilePath / composeContent / envContent / workingDir / 元数据
        // 保留来自容器标签的 status / totalContainers / runningContainers / containers / uptime
        stacks[existingIndex] = {
          ...stacks[existingIndex],
          composeFilePath,
          composeContent,
          envContent,
          workingDir: dirPath,
          description: description || stacks[existingIndex].description,
          icon: icon || stacks[existingIndex].icon,
          webuiLabels: webuiLabels.length > 0 ? webuiLabels : stacks[existingIndex].webuiLabels,
          settings: { ...stacks[existingIndex].settings, ...settings },
          tags: metaTags,
        };
      } else {
        // 没有容器数据 — 文件系统补充（堆栈已 down 或仅有 meta 的空记录）
        stacks.push({
          id: name,
          name,
          description,
          icon,
          status: "stopped",
          totalContainers: 0,
          runningContainers: 0,
          uptime: "—",
          composeFilePath,
          composeContent,
          workingDir: dirPath,
          containers: [],
          hasBuild: false,
          hasUpdate: false,
          webuiLabels,
          envContent,
          settings: {
            autoStart: false,
            forceRecreate: false,
            timeout: 60,
            autoUpdate: false,
            ...settings,
          },
          tags: metaTags,
          backupCount: 0,
        });
      }
    }
  }

  return stacks;
}

// ============ 堆栈操作 ============

/**
 * 创建堆栈：仅写入 compose 文件，不自动启动
 */
export async function createStack(
  _engine: DockerEngine,
  name: string,
  description: string,
  composeContent: string
): Promise<{ name: string; path: string }> {
  // 校验名称（仅允许字母、数字、横线、下划线）
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    throw new Error("堆栈名称只能包含字母、数字、横线和下划线");
  }

  // 创建堆栈目录
  const stacksDir = COMPOSE_DIR;
  const stackDir = path.join(stacksDir, name);
  if (!fs.existsSync(stacksDir)) {
    fs.mkdirSync(stacksDir, { recursive: true });
  }

  // 目录已存在时：检查是否已有 compose 文件
  // 只有真正存在 compose 文件才视为重复；若只有空目录或残留 meta，允许重新写入
  const localComposeNames = ["compose.yaml", "docker-compose.yaml", "compose.yml", "docker-compose.yml"];
  let existingCompose = "";
  if (fs.existsSync(stackDir)) {
    for (const fname of localComposeNames) {
      const p = path.join(stackDir, fname);
      if (fs.existsSync(p)) { existingCompose = p; break; }
    }
    if (existingCompose) {
      throw new Error(`堆栈 "${name}" 已存在`);
    }
  }

  fs.mkdirSync(stackDir, { recursive: true });

  // 统一规范布局：docker-compose.yaml（核心编排）+ name（展示名）+ description（描述）
  const composeFile = path.join(stackDir, "docker-compose.yaml");
  fs.writeFileSync(composeFile, composeContent, "utf-8");

  fs.writeFileSync(path.join(stackDir, "name"), name, "utf-8");
  fs.writeFileSync(path.join(stackDir, "description"), description || "", "utf-8");

  return { name, path: composeFile };
}

/**
 * 根据堆栈名查找堆栈目录
 * 先查 COMPOSE_DIR/<name>，再通过运行中容器的 working_dir 查找
 */
function findStackDir(engine: DockerEngine, stackName: string): string {
  const stacksDir = COMPOSE_DIR;
  const localDir = path.join(stacksDir, stackName);

  // 优先查本地管理目录
  if (fs.existsSync(localDir)) return localDir;

  // 通过容器标签查找 working_dir（远程 Docker 主机上的真实路径）
  try {
    const result = run("docker", [
      "ps", "-a",
      "--filter", `label=com.docker.compose.project=${stackName}`,
      "--format", '{{.Label "com.docker.compose.project.working_dir"}}',
    ]);
    if (result) {
      // 本地连接：检查路径是否在本地存在
      // 远程连接：直接返回远程路径（不能本地 fs.existsSync 检查）
      if (engine.connectionType === "ssh") return result.trim();
      if (fs.existsSync(result)) return result;
    }
  } catch { /* ignore */ }

  // 最后回退到默认路径
  return localDir;
}

/**
 * 堆栈操作：up / down / pull / restart / build
 */
export async function stackAction(
  engine: DockerEngine,
  stackName: string,
  action: "up" | "down" | "pull" | "restart" | "build"
): Promise<string> {
  const cwd = findStackDir(engine, stackName);
  const { cmd: composeCmd, baseArgs: composeBase } = getComposeCmd();

  /**
   * 执行单步 compose 命令，输出前加上命令行标头（形如 `$ docker compose up -d`），
   * 这样多步操作（restart = down + up）在前端弹窗里能清楚区分各步输出。
   * 失败时抛出的 Error 同时把标头 + 输出写进 message 和 output，供前端原样展示。
   */
  const step = (stepArgs: string[], timeout: number): string => {
    const full = [...composeBase, ...stepArgs];
    const header = `$ ${composeCmd} ${full.join(" ")}`;
    try {
      const out = runCombined(composeCmd, full, { cwd, timeout });
      return `${header}\n${out || "(无输出)"}`;
    } catch (err: any) {
      const detail = (err.output || err.stderr || err.message || "").toString().slice(0, 8000);
      const text = `${header}\n${detail}`.trim();
      throw Object.assign(new Error(text), { output: text });
    }
  };

  if (action === "restart") {
    // restart = down + up（分两步执行，因为 spawnSync 不支持 &&）
    const downOut = step(["down"], 60000);
    const upOut = step(["up", "-d"], 300000);
    // v1.48.1：手动堆栈操作打标——巡检不再对属于该 compose 目录的容器发「容器已停止」通知
    markManualStackOp(engine.id, cwd);
    return `${downOut}\n\n${upOut}`;
  }
  const out = step(getComposeArgs(action), 300000);
  markManualStackOp(engine.id, cwd);
  return out;
}

function getComposeArgs(action: string): string[] {
  switch (action) {
    case "up": return ["up", "-d"];
    case "down": return ["down"];
    case "pull": return ["pull"];
    case "build": return ["build", "--pull"];
    default: return [action];
  }
}

/**
 * 堆栈操作（流式版本）：供 SSE 实时进度弹窗使用。
 *
 * 与 `stackAction` 的区别：
 * - 用异步 `spawn` 代替 `spawnSync`（不阻塞事件循环，SSE 才能边执行边推送）；
 * - stdout/stderr 每产出一块就通过 `onChunk` 实时回调（compose 进度几乎全在 stderr）；
 * - 支持一次执行多个动作（如 强制更新 = pull + up），每步输出前加 `$ 命令` 标头，
 *   与 `stackAction` 的多步格式保持一致；
 * - restart 同样拆为 down + up 两步执行。
 *
 * 拉取可见性：up / pull / build 步骤如果产生镜像层下载进度，会自动注册一个
 * 合成拉取任务（复用镜像拉取任务系统），用户点「后台运行」后到镜像管理页
 * 仍能看到实时拉取进度。
 *
 * 全部步骤成功时 resolve 完整合并输出；任一步失败时 reject，
 * Error.output 携带「已推送的全部输出」（与 stackAction 的失败语义一致）。
 */

/** compose 非 tty 进度行：`b1d7b6c24718 Downloading 1.049MB/299MB`（层 ID + 状态 + 进度） */
const COMPOSE_LAYER_LINE_RE = /(?:#?\d+\s+)?([0-9a-f]{7,64})\s+(Downloading|Extracting|Pull complete|Already exists|Download complete|Verifying|Waiting|Retrying)\b/;

/**
 * 为堆栈 compose up/pull 注册合成拉取任务（懒创建：首次出现层进度行时才建，
 * 避免每个普通 up 都在镜像页留任务条）。之后层进度经 handleCliPullLine 聚合，
 * 与镜像页原生拉取任务共用同一套展示/轮询/超时清理。
 */
function ensureStackPullTask(engineId: string, stackName: string, stepArgs: string[], cache: { task?: PullTaskInternal }): PullTaskInternal {
  if (cache.task) return cache.task;
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const task: PullTaskInternal = {
    id,
    engineId,
    image: `${stackName}（compose ${stepArgs.join(" ")}）`,
    status: "pulling",
    startedAt: Date.now(),
    layers: [],
    outputTail: [],
    stream: null,
    child: null,
    layerMap: new Map(),
    outputLines: [],
  };
  pullTasks.set(id, task);
  pushOutput(task, `$ docker compose ${stepArgs.join(" ")}`);
  cache.task = task;
  return task;
}

export async function stackActionStream(
  engine: DockerEngine,
  stackName: string,
  actions: ("up" | "down" | "pull" | "restart" | "build")[],
  onChunk: (text: string) => void
): Promise<string> {
  const cwd = findStackDir(engine, stackName);
  const { cmd: composeCmd, baseArgs: composeBase } = getComposeCmd();
  const chunks: string[] = [];

  // —— 拉取进度去重缓冲：同一镜像层只保留最新一行（仅大小变化），避免 compose 进度逐帧刷屏 ——
  // 跨步骤共享：一次操作的多步（如 强制更新 = pull + up）输出汇聚到同一份去重快照。
  const displayLines: string[] = [];
  let lineBuf = "";
  const layerIdOf = (s: string): string | undefined => {
    const m = s.match(COMPOSE_LAYER_LINE_RE);
    if (m) return m[1];
    const m2 = s.match(/^([0-9a-f]{7,64}):/);
    return m2 ? m2[1] : undefined;
  };
  const appendDisplayLine = (raw: string): void => {
    const line = raw.trim();
    if (!line) return;
    const id = layerIdOf(line);
    if (id) {
      for (let i = displayLines.length - 1; i >= 0; i--) {
        if (layerIdOf(displayLines[i]) === id) { displayLines[i] = line; return; }
      }
      displayLines.push(line);
    } else {
      displayLines.push(line);
    }
  };

  /** 异步执行单步 compose 命令，输出逐块推送 */
  const runStep = (stepArgs: string[], timeout: number, pullSink?: { cache: { task?: PullTaskInternal } }): Promise<string> =>
    new Promise((resolve, reject) => {
      const full = [...composeBase, ...stepArgs];
      const header = `$ ${composeCmd} ${full.join(" ")}`;
      appendDisplayLine(header);
      onChunk(displayLines.join("\n"));
      const child = spawn(composeCmd, full, {
        cwd,
        timeout,
        shell: true,
        env: { ...dockerCliEnv() },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let merged = "";
      const onData = (buf: Buffer) => {
        const text = buf.toString("utf-8");
        merged += text.replace(/\r/g, "");
        // 按 \r/\n 切帧（\r 是 compose 进度行原地刷新边界，避免两帧粘连成一行）
        lineBuf += text;
        const parts = lineBuf.split(/\r\n|\r|\n/);
        lineBuf = parts.pop() || "";
        for (const p of parts) {
          const line = p.trim();
          if (!line) continue;
          // 同一层 id 原地覆盖：只更新大小，不持续追加新行
          appendDisplayLine(line);
          // 含拉取语义的步骤：把层进度行喂给合成拉取任务（镜像管理页可见）
          if (pullSink) {
            const m = line.match(COMPOSE_LAYER_LINE_RE);
            if (m) {
              const task = ensureStackPullTask(engine.id, stackName, stepArgs, pullSink.cache);
              // 归一化成 handleCliPullLine 认识的 `id: status ...` 格式
              handleCliPullLine(task, line.replace(/^.*?([0-9a-f]{7,64})\s+/, "$1: "));
            }
          }
        }
        // 推送聚合后的完整快照（前端覆盖式显示，不再逐帧累积刷屏）
        onChunk(displayLines.join("\n"));
      };
      child.stdout?.on("data", onData);
      child.stderr?.on("data", onData);
      child.on("error", (err) => {
        const text = `${header}\n${err.message}`;
        if (pullSink?.cache.task) {
          pullSink.cache.task.status = "error";
          pullSink.cache.task.endedAt = Date.now();
          pullSink.cache.task.error = err.message;
          pushOutput(pullSink.cache.task, `✗ ${err.message}`);
        }
        reject(Object.assign(new Error(text), { output: text }));
      });
      child.on("close", (code, signal) => {
        if (pullSink?.cache.task) {
          const t = pullSink.cache.task;
          t.endedAt = Date.now();
          if (code === 0) {
            t.status = "success";
            pushOutput(t, `✓ 完成: ${stackName}`);
          } else if (t.status === "pulling") {
            t.status = "error";
            t.error = signal ? `执行超时被终止（${signal}）` : `退出码 ${code}`;
            pushOutput(t, `✗ ${t.error}`);
          }
        }
        if (code === 0) {
          const out = merged.trim() || "(无输出)";
          chunks.push(`${header}\n${out}`);
          resolve(out);
        } else {
          // signal 非空 = 被 timeout 杀掉（compose 执行超时），提示比 code=null 更明确
          const reason = signal ? `执行超时被终止（${signal}）` : `退出码 ${code}`;
          const text = `${header}\n${merged.trim() || reason}`;
          reject(Object.assign(new Error(text), { output: text }));
        }
      });
    });

  // 展开动作序列：restart = down + up；down 超时 60s，其余 300s（与 stackAction 一致）
  const expanded: string[][] = [];
  for (const a of actions) {
    if (a === "restart") {
      expanded.push(["down"], ["up", "-d"]);
    } else {
      expanded.push(getComposeArgs(a));
    }
  }
  // up / pull / build 共用一个合成任务缓存（同一次操作的多步汇聚到一个任务条）
  const pullSink = { cache: {} as { task?: PullTaskInternal } };
  for (const stepArgs of expanded) {
    const pulls = stepArgs.includes("pull") || stepArgs.includes("up") || stepArgs.includes("build");
    await runStep(stepArgs, stepArgs[0] === "down" ? 60000 : 300000, pulls ? pullSink : undefined);
  }
  // v1.48.1：手动堆栈操作（流式路径）打标——巡检不再对属于该 compose 目录的容器发停止通知
  markManualStackOp(engine.id, cwd);
  return chunks.join("\n\n");
}

/**
 * 删除堆栈（v1.53.15 起进回收站）：
 * 1. 前置检查——堆栈仍有运行中容器时拒绝（提示先 down，用户拍板语义）；
 * 2. docker compose down（可选 -v，清理容器/网络，失败不阻断）；
 * 3. 堆栈目录移入回收站（socket/ssh 引擎），不再直接 rmSync。
 */
export async function removeStack(
  engine: DockerEngine,
  stackName: string,
  removeVolumes: boolean = false,
  removeFiles: boolean = true
): Promise<string> {
  // 前置检查：运行中容器 > 0 时拒绝删除（回收站内堆栈必须无运行容器）
  if (removeFiles) {
    const runningCount = countRunningStackContainers(engine, stackName);
    if (runningCount > 0) {
      throw new Error(`堆栈「${stackName}」仍有 ${runningCount} 个运行中容器，请先关闭堆栈（down）再删除`);
    }
  }

  const cwd = findStackDir(engine, stackName);
  const { cmd: composeCmd, baseArgs: composeBase } = getComposeCmd();

  const chunks: string[] = [];

  // 执行 docker compose down（捕获完整输出，失败不阻断删除）
  try {
    const downArgs = removeVolumes ? [...composeBase, "down", "-v"] : [...composeBase, "down"];
    const header = `$ ${composeCmd} ${downArgs.join(" ")}`;
    const out = runCombined(composeCmd, downArgs, { cwd, timeout: 60000 });
    chunks.push(`${header}\n${out || "(无输出)"}`);
  } catch (err: any) {
    const detail = (err.output || err.stderr || err.message || "").toString().slice(0, 8000);
    chunks.push(`compose down 警告：${detail}`);
    // down 失败不阻断删除（可能容器已被手动删除）
    console.warn(`compose down 警告：${detail.slice(0, 200)}`);
  }

  // 移入回收站（v1.53.15：不再 rmSync；tcp 引擎无文件通道，维持原删除行为）
  if (removeFiles && fs.existsSync(cwd)) {
    if (engine.connectionType === "tcp") {
      try {
        fs.rmSync(cwd, { recursive: true, force: true });
        chunks.push("已删除堆栈目录（tcp 引擎不支持回收站）");
      } catch (e: any) {
        chunks.push(`删除目录失败：${(e as Error).message || e}`);
      }
    } else {
      chunks.push(moveToTrash(engine, stackName, cwd));
    }
  }

  // v1.48.1：手动删除堆栈打标（down 失败也可能残留容器，同样抑制通知）
  markManualStackOp(engine.id, cwd);
  return chunks.join("\n");
}

/**
 * 保存堆栈 compose 文件内容
 */
export async function saveStackCompose(
  engine: DockerEngine,
  stackName: string,
  composeContent: string
): Promise<void> {
  const cwd = findStackDir(engine, stackName);

  // 查找已存在的 compose 文件名（兼容远程）
  const composeNames = ["compose.yaml", "docker-compose.yaml", "compose.yml", "docker-compose.yml"];
  let composeFile = "";
  for (const name of composeNames) {
    const p = joinPath(engine, cwd, name);
    if (fileExists(engine, p)) { composeFile = p; break; }
  }
  if (!composeFile) composeFile = joinPath(engine, cwd, "docker-compose.yaml");

  writeStackFile(engine, composeFile, composeContent);
}

/**
 * 保存堆栈环境变量文件（原始文本）
 */
export async function saveStackEnv(
  engine: DockerEngine,
  stackName: string,
  envContent: string
): Promise<void> {
  const cwd = findStackDir(engine, stackName);
  const envFile = joinPath(engine, cwd, ".env");
  writeStackFile(engine, envFile, envContent);
}

/**
 * 保存堆栈设置
 */
export async function saveStackSettings(
  engine: DockerEngine,
  stackName: string,
  settings: any
): Promise<void> {
  let cwd = findStackDir(engine, stackName);

  // 处理堆栈重命名：如果 settings.name 与当前名称不同，重命名目录
  const newName = settings.name;
  if (newName && newName !== stackName && engine.connectionType !== "ssh") {
    const stacksDir = COMPOSE_DIR;
    const oldDir = path.join(stacksDir, stackName);
    const newDir = path.join(stacksDir, newName);

    // 只重命名本地管理目录下的堆栈
    if (fs.existsSync(oldDir) && !fs.existsSync(newDir)) {
      fs.renameSync(oldDir, newDir);
      cwd = newDir;
      // 同步更新 name 元文件（展示名 = 目录名）
      try { writeStackFile(engine, joinPath(engine, newDir, "name"), newName); } catch { /* ignore */ }
    }
  }

  const metaFile = joinPath(engine, cwd, ".stack-meta.json");

  // 保留已有的元数据
  let existing: any = {};
  if (fileExists(engine, metaFile)) {
    const raw = readStackFile(engine, metaFile);
    try { existing = JSON.parse(raw); } catch { /* ignore */ }
  }

  // v1.65.3：getStacks 从 meta.settings 子对象读设置，而历史实现只把设置摊平写顶层
  // → 保存后刷新即丢（备注/超时/自动更新等全回到默认）。改为双写：顶层保留（兼容旧读取与人工查看），
  // settings 子对象同步（前端回读真源）。webuiLabels 属 LABELS 页字段，不进 settings。
  const settingFields: any = { ...(settings || {}) };
  delete settingFields.webuiLabels;
  const prevSettings: any = existing && typeof existing.settings === "object" && existing.settings ? existing.settings : {};
  const updated = {
    ...existing,
    ...settings,
    settings: { ...prevSettings, ...settingFields },
    updatedAt: new Date().toISOString(),
  };
  // iconUrl 与 icon 字段同步：getStacks 读取 meta.icon，设置表单写入 settings.iconUrl
  if (settings.iconUrl !== undefined) updated.icon = settings.iconUrl;
  if (settings.description !== undefined) updated.description = settings.description;
  writeStackFile(engine, metaFile, JSON.stringify(updated, null, 2));

  // description 元文件同步（统一规范：name/description 为纯文本元文件）
  if (settings.description !== undefined) {
    try { writeStackFile(engine, joinPath(engine, cwd, "description"), String(settings.description)); } catch { /* ignore */ }
  }
  // name 元文件兜底（目录内尚无该文件时补齐）
  try {
    const nameFile = joinPath(engine, cwd, "name");
    if (!fileExists(engine, nameFile)) writeStackFile(engine, nameFile, stackName);
  } catch { /* ignore */ }
}

/**
 * 检查堆栈内容器的镜像更新（SHA-256 比较）
 */
export async function checkStackUpdates(
  engine: DockerEngine,
  stackName?: string
): Promise<{ stackName: string; containers: { name: string; hasUpdate: boolean; currentSha: string; latestSha: string }[] }[]> {
  const docker = getDocker(engine);
  const stacks = await getStacks(engine);
  const targetStacks = stackName ? stacks.filter((s) => s.name === stackName) : stacks;

  const results: any[] = [];
  for (const stack of targetStacks) {
    const containers = await Promise.all(
      (stack.containers || []).map(async (c: any) => {
        try {
          // 获取本地镜像
          const localImage = docker.getImage(`${c.image}:${c.tag}`);
          const localInspect = await withTimeout(localImage.inspect(), 5000);
          const currentSha = localInspect.RepoDigests?.[0]?.split("@")[1] || localInspect.Id?.replace("sha256:", "") || "";

          // 拉取远程 manifest 比较
          let latestSha = currentSha;
          try {
            const res = await fetch(`https://registry-1.docker.io/v2/library/${c.image}/manifests/${c.tag}`, {
              headers: { Accept: "application/vnd.docker.distribution.manifest.v2+json" },
            });
            if (res.ok) {
              latestSha = res.headers.get("docker-content-digest")?.replace("sha256:", "") || currentSha;
            }
          } catch { /* 网络不可达时跳过 */ }

          return {
            name: c.name,
            hasUpdate: currentSha !== latestSha && latestSha !== "",
            currentSha,
            latestSha,
          };
        } catch {
          return { name: c.name, hasUpdate: false, currentSha: "", latestSha: "" };
        }
      })
    );
    results.push({ stackName: stack.name, containers });
  }

  return results;
}

/**
 * 备份堆栈（压缩包）
 */
export async function backupStack(
  engine: DockerEngine,
  stackName: string
): Promise<string> {
  const cwd = findStackDir(engine, stackName);
  if (!fs.existsSync(cwd)) {
    if (engine.connectionType === "ssh" || engine.connectionType === "tcp") {
      throw new Error(`远程引擎（${engine.connectionType}）暂不支持备份：堆栈目录不在本机（${cwd}）`);
    }
    throw new Error(`堆栈目录不存在: ${cwd}`);
  }

  const backupsDir = resolveBackupDir();

  // 命名规则（v1.41.5）：dockermanagementyanzi_<堆栈名>_YYYYMMDD_HHMMSS.zip
  const backupName = `${BACKUP_NAME_PREFIX}_${stackName}_${tsCompact()}.zip`;

  // 归档内以「堆栈名」为顶层目录（与旧 tar 行为的 <stackName>/... 保持一致），
  // 恢复时解压回 COMPOSE_DIR 即得 COMPOSE_DIR/<stackName>/...
  zipDirectory(cwd, path.join(backupsDir, backupName), stackName);

  return backupName;
}

/**
 * 恢复堆栈（从备份压缩包）
 */
export async function restoreStack(
  engine: DockerEngine,
  backupName: string
): Promise<void> {
  // 与 backupStack 共用同一套目录解析（尊重 settings.backup.backupPath），并防路径穿越
  const archive = backupFilePath(backupName);

  const stacksDir = COMPOSE_DIR;
  if (!fs.existsSync(stacksDir)) fs.mkdirSync(stacksDir, { recursive: true });

  if (/\.tar\.gz$/i.test(backupName)) {
    // 历史 tar.gz 堆栈备份：仍可恢复
    runTar(["-xzf", path.basename(archive), "-C", stacksDir], "堆栈恢复", path.dirname(archive));
  } else {
    extractZip(archive, stacksDir);
  }
}

/**
 * 从上传的「堆栈备份」zip 初始化一个新堆栈。
 * 堆栈备份包以 `<stackName>/` 为顶层目录（与 backupStack 结构一致）；
 * 解包后把内部堆栈目录整体复制到 COMPOSE_DIR/<targetName>/（含 env、图标、name/description 等），
 * 默认用上传方内部目录名作为堆栈名，调用方可指定新名称（避免与现有堆栈冲突）。
 */
export async function createStackFromBackup(
  _engine: DockerEngine,
  buf: Buffer,
  targetName: string
): Promise<{ name: string; path: string }> {
  // 阈值只需拦住「请求体完全为空」。小堆栈（仅 compose）的备份 zip 仅约 400B，
  // 旧值 1024 会把这种合法备份误判为无效（真实故障：几百字节的堆栈备份被拒）。
  // ZIP 理论最小 22B（空归档 EOCD）；其后仍有 PK 魔数与 extractZip 的结构 / CRC 校验兜底。
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error("未收到有效的堆栈备份文件");
  }
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error("文件不是 zip 压缩包（应以 PK 开头）");
  }
  const name = (targetName || "").trim();
  if (!name) {
    throw new Error("请填写新堆栈名称");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    throw new Error("堆栈名称只能包含字母、数字、横线和下划线");
  }

  const tmpZip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "dsm-stackup-")), `stack-${Date.now()}.zip`);
  fs.writeFileSync(tmpZip, buf);
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), "dsm-stackup-stage-"));
  try {
    extractZip(tmpZip, staging);

    // 定位内部堆栈目录：优先唯一子目录；多目录时匹配目标名；再退化为扁平备份（compose 在根）
    const entries = fs.readdirSync(staging, { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory());
    const composeNames = ["docker-compose.yaml", "compose.yaml", "docker-compose.yml", "compose.yml"];
    let innerDir: string | null = null;
    if (dirs.length === 1) {
      innerDir = path.join(staging, dirs[0].name);
    } else if (dirs.length > 1) {
      const hit = dirs.find((d) => d.name === name);
      if (hit) innerDir = path.join(staging, hit.name);
    }
    if (!innerDir) {
      const flatCompose = composeNames.map((f) => path.join(staging, f)).find((p) => fs.existsSync(p));
      if (flatCompose) innerDir = staging;
    }
    if (!innerDir) {
      throw new Error(
        dirs.length === 0
          ? "备份包内未找到堆栈目录"
          : "备份包含多个堆栈目录，无法确定目标，请用与目标名称一致的条目"
      );
    }

    // 读取 compose 内容
    const composeFile = composeNames.map((f) => path.join(innerDir as string, f)).find((p) => fs.existsSync(p));
    if (!composeFile) {
      throw new Error("备份包内未找到 compose 文件");
    }
    const composeContent = fs.readFileSync(composeFile, "utf-8");

    // 目标目录重复检查（与 createStack 一致：仅当已存在 compose 文件才视为重复）
    const stackDir = path.join(COMPOSE_DIR, name);
    if (fs.existsSync(stackDir)) {
      for (const fname of composeNames) {
        if (fs.existsSync(path.join(stackDir, fname))) {
          throw new Error(`堆栈 "${name}" 已存在`);
        }
      }
    }

    // 复制整个内部堆栈目录（含 env、图标、name/description 等）到目标目录
    fs.mkdirSync(stackDir, { recursive: true });
    copyTree(innerDir, stackDir, () => {}, false);

    // 兜底：确保核心文件存在（copyTree 已覆盖，这里仅保险）
    fs.writeFileSync(path.join(stackDir, "docker-compose.yaml"), composeContent, "utf-8");
    if (!fs.existsSync(path.join(stackDir, "name"))) {
      fs.writeFileSync(path.join(stackDir, "name"), name, "utf-8");
    }
    if (!fs.existsSync(path.join(stackDir, "description"))) {
      fs.writeFileSync(path.join(stackDir, "description"), "", "utf-8");
    }

    return { name, path: path.join(stackDir, "docker-compose.yaml") };
  } finally {
    try {
      fs.rmSync(path.dirname(tmpZip), { recursive: true, force: true });
    } catch {
      /* 忽略清理失败 */
    }
    try {
      fs.rmSync(staging, { recursive: true, force: true });
    } catch {
      /* 忽略清理失败 */
    }
  }
}

// 说明：备份文件列表 / 删除 / 全量备份 / 恢复 / 导出 已统一迁移到 server/backup.ts，
// 此处仅保留“堆栈级”备份与恢复（依赖 findStackDir 定位堆栈目录）。

// ============ 容器操作 ============

export async function containerAction(engine: DockerEngine, containerId: string, action: "start" | "stop" | "restart" | "pause" | "unpause"): Promise<void> {
  const docker = getDocker(engine);
  const container = docker.getContainer(containerId);
  switch (action) {
    case "start": await withTimeout(container.start(), 15000); break;
    case "stop": await withTimeout(container.stop(), 15000); break;
    case "restart": await withTimeout(container.restart(), 20000); break;
    case "pause": await withTimeout(container.pause(), 10000); break;
    case "unpause": await withTimeout(container.unpause(), 10000); break;
  }
  // v1.48.1：手动操作打标——巡检 15 分钟内不再对它发「容器已停止」通知
  markManualContainerOp(engine.id, containerId);
}

export async function removeContainer(engine: DockerEngine, containerId: string, force: boolean = false): Promise<void> {
  const docker = getDocker(engine);
  const container = docker.getContainer(containerId);
  await withTimeout(container.remove({ force, v: false }), 15000);
  // v1.48.1：手动删除打标（删除后容器若短暂残留非运行态，不触发通知）
  markManualContainerOp(engine.id, containerId);
}

// ============ 镜像操作 ============

export async function removeImage(engine: DockerEngine, imageId: string, force: boolean = false): Promise<void> {
  const docker = getDocker(engine);
  const image = docker.getImage(imageId);
  await withTimeout(image.remove({ force }), 15000);
}

/**
 * 清理结果：`Locked` 为本次被锁定跳过、未参与清理的镜像数（供前端提示）。
 * v1.53.7：有锁定分支额外回传候选数 / 使用中跳过数 / 删除失败明细，
 * 让前端区分「真的没有可删镜像」与「有候选但 Docker 拒绝删除」。
 */
export interface PruneImagesResult {
  ImagesDeleted: any[];
  SpaceReclaimed: number;
  Locked: number;
  /** 枚举到的可删候选数（仅「有锁定」分支回传） */
  Candidates?: number;
  /** 因被容器引用而跳过的镜像数 */
  Used?: number;
  /** 删除失败明细（人话原因） */
  Failed?: PruneFailure[];
}

/**
 * 清理镜像。
 * - `all !== true`：仅清悬空（`docker image prune`），**不受锁定影响**。
 * - `all === true`：清所有未被容器引用的镜像，**锁定项会被跳过**。
 *
 * Docker 的 `image prune -a` 不支持排除指定镜像（`--filter` 无 label 反选），所以
 * 「存在锁定」时必须自行枚举候选集并逐个删除；「无锁定」时仍走原生 prune，
 * 既保证零回归，`SpaceReclaimed` 也仍是 Docker 的精确统计。
 */
export async function pruneImages(
  engine: DockerEngine,
  opts?: { all?: boolean }
): Promise<PruneImagesResult> {
  // 远程 SSH 引擎走远程 docker CLI（与镜像拉取铁律一致：远程引擎不依赖 dockerode 直连，
  // dockerode 经 SSH 隧道调用 prune 行为不可靠，易出现「点了没反应」的观感）
  const all = opts?.all === true;
  if (engine.connectionType === "ssh") {
    return pruneImagesViaCli(engine, all, all ? getImageLocks(engine.id) : []);
  }
  const docker = getDocker(engine);
  if (!all) {
    const r = await withTimeout(docker.pruneImages(), 15000);
    return { ImagesDeleted: r?.ImagesDeleted || [], SpaceReclaimed: r?.SpaceReclaimed || 0, Locked: 0 };
  }
  const locks = getImageLocks(engine.id);
  if (locks.length === 0) {
    // 清理未使用：等价于 `docker image prune -a`，删除所有未被容器引用的镜像（含非悬空）。
    // Docker API 一次只能按 dangling 过滤，故分两次：悬空 + 未被引用的非悬空，合并结果。
    const r1 = await withTimeout(docker.pruneImages({ filters: { dangling: ["true"] } }), 15000);
    const r2 = await withTimeout(docker.pruneImages({ filters: { dangling: ["false"] } }), 15000);
    return {
      ImagesDeleted: [...(r1?.ImagesDeleted || []), ...(r2?.ImagesDeleted || [])],
      SpaceReclaimed: (r1?.SpaceReclaimed || 0) + (r2?.SpaceReclaimed || 0),
      Locked: 0,
    };
  }
  return pruneImagesKeepLocked(docker, engine, locks);
}

/** 取镜像层总占用（`/system/df` 的 LayersSize，字节）；失败返回 null */
async function imageLayersSize(docker: Docker): Promise<number | null> {
  try {
    const df: any = await withTimeout(docker.df(), 15000);
    const n = df?.LayersSize;
    return typeof n === "number" && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

/** 从 dockerode 镜像对象提取归一化 ID 与有效的 repo:tag 列表 */
function imageRefsOf(img: any): { id: string; repoTags: string[] } {
  const repoTags: string[] = (img?.RepoTags || []).filter(
    (t: string) => !!t && t !== "<none>:<none>"
  );
  return { id: normalizeId(img?.Id || ""), repoTags };
}

/**
 * 有锁定时的清理（socket / tcp）：
 * 枚举「未被任何容器引用」的镜像 → 排除锁定项 → 逐个删除。
 * v1.53.7：删除必须带 force（多 RepoTag 镜像否则 409），逐轮重试直到无进展，
 * 失败原因随结果回传，不再静默吞异常。
 */
async function pruneImagesKeepLocked(
  docker: Docker,
  engine: DockerEngine,
  locks: ImageLock[]
): Promise<PruneImagesResult> {
  const [rawContainers, rawImages] = await Promise.all([
    withTimeout(docker.listContainers({ all: true }), 15000).catch(() => [] as any[]),
    withTimeout(docker.listImages(), 15000),
  ]);

  // 「使用中」的唯一判据＝有容器引用该镜像 ID（与 `docker image prune -a` 的语义一致，
  // 运行中与已停止的容器都算引用）。
  const usedIds = new Set<string>();
  for (const c of rawContainers || []) {
    const id = normalizeId(c?.ImageID || "");
    if (id) usedIds.add(id);
  }

  // 顺手清掉已不存在的锁定（镜像可能已被手动删除），再据此过滤
  const allImages = (rawImages || []).map(imageRefsOf);
  pruneStaleLocks(engine.id, allImages);

  const candidates: PruneCandidate[] = [];
  let lockedCount = 0;
  let usedCount = 0;
  for (let i = 0; i < allImages.length; i++) {
    const { id, repoTags } = allImages[i];
    if (!id) continue;
    if (usedIds.has(id)) {
      usedCount++;
      continue;
    }
    if (isImageLocked(locks, { id, repoTags })) {
      lockedCount++;
      continue;
    }
    candidates.push({ id, repoTags, size: Number((rawImages as any[])[i]?.Size) || 0 });
  }

  if (candidates.length === 0) {
    return {
      ImagesDeleted: [], SpaceReclaimed: 0, Locked: lockedCount,
      Candidates: 0, Used: usedCount, Failed: [],
    };
  }

  const before = await imageLayersSize(docker);
  // v1.53.7：必须 force —— 多 RepoTag 镜像不带 force 会被 Docker 以 409「must be forced」拒绝，
  // 旧实现静默吞异常后返回空结果，前端误报「无需清理 / 释放空间 0 B」。
  const outcome = await removePruneCandidates(candidates, async (id) => {
    await withTimeout(docker.getImage(id).remove({ force: true }), 20000);
  });

  const after = before !== null ? await imageLayersSize(docker) : null;
  const reclaimed =
    before !== null && after !== null && before >= after ? before - after : outcome.fallbackBytes;
  return {
    ImagesDeleted: outcome.deleted,
    SpaceReclaimed: reclaimed,
    Locked: lockedCount,
    Candidates: candidates.length,
    Used: usedCount,
    Failed: outcome.failures,
  };
}

/** SSH 远程引擎：通过 `docker image prune` 清理镜像，并解析输出来适配前端格式。
 *  all=false 仅清理悬空（默认），all=true 清理所有未被容器引用的镜像（等价于 -a）。
 *  locks 非空时改走逐个 `docker rmi`，以便跳过锁定项。 */
function pruneImagesViaCli(
  engine: DockerEngine,
  all = false,
  locks: ImageLock[] = []
): PruneImagesResult {
  if (!all) {
    return { ...parseImagePruneOutput(sshExec(engine, "docker image prune -f 2>&1", { timeout: 120000 })), Locked: 0 };
  }
  if (locks.length === 0) {
    return { ...parseImagePruneOutput(sshExec(engine, "docker image prune -a -f 2>&1", { timeout: 120000 })), Locked: 0 };
  }
  return pruneImagesCliKeepLocked(engine, locks);
}

/** 解析 `docker image prune` 的文本输出 */
function parseImagePruneOutput(out: string): { ImagesDeleted: any[]; SpaceReclaimed: number } {
  const deleted: any[] = [];
  let space = 0;
  for (const rawLine of out.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("deleted:")) {
      deleted.push({ Deleted: line.slice("deleted:".length).trim() });
    } else if (line.startsWith("Total reclaimed space:")) {
      const m = line.match(/([\d.]+)\s*(\w+)/);
      if (m) space = parseDockerSizeToBytes(m[1], m[2]);
    }
  }
  return { ImagesDeleted: deleted, SpaceReclaimed: space };
}

/** 取远端 IMAGES 占用（`docker system df`，字节）；失败返回 null */
function sshImagesDfSize(engine: DockerEngine): number | null {
  try {
    const out = sshExec(engine, "docker system df --format '{{.Type}}|{{.Size}}' 2>/dev/null", {
      timeout: 30000,
    });
    for (const line of out.split("\n")) {
      const [type, size] = line.trim().split("|");
      if ((type || "").toLowerCase().startsWith("image")) {
        const m = (size || "").match(/([\d.]+)\s*(\w+)/);
        if (m) return parseDockerSizeToBytes(m[1], m[2]);
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** 有锁定时（SSH）：枚举未使用镜像 → 排除锁定 → `docker rmi -f`（Docker 自身按依赖顺序处理） */
function pruneImagesCliKeepLocked(engine: DockerEngine, locks: ImageLock[]): PruneImagesResult {
  const usedRaw = sshExec(
    engine,
    "docker ps -aq | xargs -r docker inspect --format '{{.Image}}' 2>/dev/null || true",
    { timeout: 30000 }
  );
  const usedIds = new Set(usedRaw.split("\n").map((l) => normalizeId(l)).filter(Boolean));

  const listRaw = sshExec(
    engine,
    "docker images --no-trunc --format '{{.ID}}|{{.Repository}}|{{.Tag}}' 2>/dev/null",
    { timeout: 30000 }
  );
  // v1.53.7：docker images 按 tag 逐行输出，同 ID 多 tag 必须先合并再判锁定；
  // 否则 force 删除该 ID 会连带移除被锁定的兄弟 tag。
  const grouped = new Map<string, { id: string; refs: string[] }>();
  for (const line of listRaw.split("\n")) {
    const [rawId, repo, tag] = line.trim().split("|");
    const id = normalizeId(rawId || "");
    if (!id) continue;
    const dangling = !repo || repo === "<none>" || tag === "<none>";
    const ref = dangling ? "" : `${repo}:${tag}`;
    const g = grouped.get(id) || { id, refs: [] };
    if (ref && !g.refs.includes(ref)) g.refs.push(ref);
    grouped.set(id, g);
  }

  const candidates: { id: string; ref: string }[] = [];
  let lockedCount = 0;
  let usedCount = 0;
  for (const g of grouped.values()) {
    if (usedIds.has(g.id)) {
      usedCount++;
      continue;
    }
    if (isImageLocked(locks, { id: g.id, repoTags: g.refs })) {
      lockedCount++;
      continue;
    }
    candidates.push({ id: g.id, ref: g.refs[0] || "" });
  }
  if (candidates.length === 0) {
    return {
      ImagesDeleted: [], SpaceReclaimed: 0, Locked: lockedCount,
      Candidates: 0, Used: usedCount, Failed: [],
    };
  }

  const before = sshImagesDfSize(engine);
  // -f 必须：多 RepoTag 镜像不带 force 会被 409「must be forced」拒绝（v1.53.7）
  const out = sshExec(
    engine,
    `docker rmi -f ${candidates.map((c) => c.id).join(" ")} 2>&1 || true`,
    { timeout: 300000 }
  );
  const removed: any[] = [];
  const errLines: string[] = [];
  for (const rawLine of out.split("\n")) {
    const line = rawLine.trim();
    const untagged = line.match(/^Untagged:\s*(\S+)/);
    const deleted = line.match(/^Deleted:\s*(\S+)/);
    if (untagged) removed.push({ Untagged: untagged[1] });
    else if (deleted) removed.push({ Deleted: deleted[1] });
    else if (/^(Error|conflict:)/i.test(line)) errLines.push(line);
  }
  const failures: PruneFailure[] = [];
  // 一条都没成功（依赖顺序 / 冲突）→ 逐个兜底重试并保留失败原因
  if (removed.length === 0) {
    for (const cand of candidates) {
      const ref = cand.ref || `sha256:${cand.id}`;
      try {
        const one = sshExec(engine, `docker rmi -f ${cand.id} 2>&1 || true`, { timeout: 120000 });
        const u = one.match(/^Untagged:\s*(\S+)/m);
        const d = one.match(/^Deleted:\s*(\S+)/m);
        if (u) removed.push({ Untagged: u[1] });
        else if (d) removed.push({ Deleted: d[1] });
        else {
          const errLine = one.split("\n").map((l) => l.trim()).find((l) => /^(Error|conflict:)/i.test(l)) || "";
          failures.push({
            ref,
            reason: describeImageRemoveError({ message: errLine || "删除未返回 Untagged/Deleted" }),
          });
        }
      } catch (e) {
        failures.push({ ref, reason: describeImageRemoveError(e) });
      }
    }
  } else if (errLines.length > 0) {
    failures.push({ ref: "部分镜像", reason: describeImageRemoveError({ message: errLines[0] }) });
  }

  const after = before !== null ? sshImagesDfSize(engine) : null;
  const reclaimed = before !== null && after !== null && before >= after ? before - after : 0;
  return {
    ImagesDeleted: removed, SpaceReclaimed: reclaimed, Locked: lockedCount,
    Candidates: candidates.length, Used: usedCount, Failed: failures,
  };
}

/** 解析 docker 输出的容量（如 1.234GB / 512.3MB / 0B）为字节数 */
function parseDockerSizeToBytes(val: string, unit: string): number {
  const n = parseFloat(val);
  if (isNaN(n)) return 0;
  switch (unit.toUpperCase()) {
    case "B": return n;
    case "KB": return n * 1024;
    case "MB": return n * 1024 * 1024;
    case "GB": return n * 1024 * 1024 * 1024;
    case "TB": return n * 1024 * 1024 * 1024 * 1024;
    default: return 0;
  }
}

// ============ 数据卷操作 ============

export async function removeVolume(engine: DockerEngine, volumeName: string, force: boolean = false): Promise<void> {
  const docker = getDocker(engine);
  const volume = docker.getVolume(volumeName);
  await withTimeout(volume.remove({ force }), 10000);
}

export async function pruneVolumes(engine: DockerEngine): Promise<any> {
  const docker = getDocker(engine);
  return await withTimeout(docker.pruneVolumes(), 15000);
}

export async function createVolume(engine: DockerEngine, name: string, driver: string): Promise<any> {
  const docker = getDocker(engine);
  return await withTimeout(docker.createVolume({ Name: name, Driver: driver }), 10000);
}

// ============ 网络管理 ============

export interface DockerNetworkContainerInfo {
  id: string;
  name: string;
  ipv4?: string;
  ipv6?: string;
}

export interface DockerNetworkInfo {
  id: string;
  name: string;
  driver: string;
  scope: string;
  enableIPv6: boolean;
  internal: boolean;
  attachable: boolean;
  ingress: boolean;
  subnet?: string;
  gateway?: string;
  ipv6Subnet?: string;
  ipv6Gateway?: string;
  containers: DockerNetworkContainerInfo[];
  /** 下行（接收）累计字节：关联容器在此网络上的 RxBytes 之和 */
  rxBytes: number;
  /** 上行（发送）累计字节：关联容器在此网络上的 TxBytes 之和 */
  txBytes: number;
  created: string;
  options: { key: string; value: string }[];
  labels: { key: string; value: string }[];
}

export interface NetworkCreateOptions {
  name: string;
  driver?: string;
  subnet?: string;
  gateway?: string;
  options?: Record<string, string>;
  labels?: Record<string, string>;
}

/**
 * 列出网络：列表 + 逐个 inspect。Docker network inspect 的 Containers 项自带
 * RxBytes / TxBytes（该容器在此网络上的累计收发），直接累加即可得到「网络级」上行/下行；
 * 无需额外拉容器 stats（避免 N 次采样）。单个 inspect 失败不影响其余网络。
 */
export async function getNetworks(engine: DockerEngine): Promise<DockerNetworkInfo[]> {
  const docker = getDocker(engine);
  const list = (await withTimeout(docker.listNetworks(), 10000)) || [];
  const networks = await Promise.all(
    (list as any[]).map(async (n: any): Promise<DockerNetworkInfo> => {
      const fallback: DockerNetworkInfo = {
        id: n.Id,
        name: n.Name,
        driver: n.Driver || "",
        scope: n.Scope || "",
        enableIPv6: false,
        internal: false,
        attachable: false,
        ingress: false,
        containers: [],
        rxBytes: 0,
        txBytes: 0,
        created: "",
        options: [],
        labels: [],
      };
      try {
        const info = await withTimeout(docker.getNetwork(n.Id).inspect(), 10000);
        const ipam = info.IPAM?.Config || [];
        const v4 = ipam.find((c: any) => c.Subnet && !String(c.Subnet).includes(":")) || ipam[0] || {};
        const v6 = ipam.find((c: any) => c.Subnet && String(c.Subnet).includes(":")) || {};
        const containersMap = info.Containers || {};
        const containers: DockerNetworkContainerInfo[] = [];
        let rx = 0;
        let tx = 0;
        for (const cid of Object.keys(containersMap)) {
          const c: any = containersMap[cid];
          rx += Number(c.RxBytes) || 0;
          tx += Number(c.TxBytes) || 0;
          containers.push({
            id: cid,
            name: c.Name || cid.slice(0, 12),
            ipv4: c.IPv4Address && c.IPv4Address !== "" ? c.IPv4Address : undefined,
            ipv6: c.IPv6Address && c.IPv6Address !== "" ? c.IPv6Address : undefined,
          });
        }
        return {
          id: info.Id,
          name: info.Name,
          driver: info.Driver,
          scope: info.Scope,
          enableIPv6: !!info.EnableIPv6,
          internal: !!info.Internal,
          attachable: !!info.Attachable,
          ingress: !!info.Ingress,
          subnet: v4.Subnet,
          gateway: v4.Gateway,
          ipv6Subnet: v6.Subnet,
          ipv6Gateway: v6.Gateway,
          containers,
          rxBytes: rx,
          txBytes: tx,
          created: info.Created,
          options: Object.entries(info.Options || {}).map(([key, value]) => ({ key, value: String(value) })),
          labels: Object.entries(info.Labels || {}).map(([key, value]) => ({ key, value: String(value) })),
        };
      } catch {
        return fallback;
      }
    })
  );
  return networks;
}

/** 创建网络（CheckDuplicate 避免重名覆盖已有网络） */
export async function createNetwork(engine: DockerEngine, opts: NetworkCreateOptions): Promise<any> {
  const docker = getDocker(engine);
  const ipam: any = { Driver: "default", Config: [] as any[] };
  if (opts.subnet) {
    ipam.Config.push({ Subnet: opts.subnet, ...(opts.gateway ? { Gateway: opts.gateway } : {}) });
  }
  return await withTimeout(
    docker.createNetwork({
      Name: opts.name,
      Driver: opts.driver || "bridge",
      CheckDuplicate: true,
      IPAM: ipam.Config.length > 0 ? ipam : undefined,
      Options: opts.options || {},
      Labels: opts.labels || {},
    }),
    10000
  );
}

/** 删除网络 */
export async function removeNetwork(engine: DockerEngine, id: string): Promise<void> {
  const docker = getDocker(engine);
  await withTimeout(docker.getNetwork(id).remove(), 10000);
}

/**
 * 编辑网络：Docker 不支持原地修改（名称、子网、驱动均不可变），实现为
 * 删除后用相同配置重建。opts 必须包含期望的最终 name（可与原名相同）。
 */
export async function editNetwork(engine: DockerEngine, id: string, opts: NetworkCreateOptions): Promise<any> {
  const docker = getDocker(engine);
  await withTimeout(docker.getNetwork(id).remove(), 10000);
  return await createNetwork(engine, opts);
}

function formatUptime(startMs: number): string {
  const diff = Date.now() - startMs;
  if (diff < 0) return "—";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  if (days > 0) return `${days}天 ${hours}小时`;
  const minutes = Math.floor((diff % 3600000) / 60000);
  if (hours > 0) return `${hours}小时 ${minutes}分钟`;
  return `${minutes}分钟`;
}

/**
 * 获取容器日志
 */
export async function getContainerLogs(engine: DockerEngine, containerId: string, tail: number = 200): Promise<string[]> {
  const docker = getDocker(engine);
  const container = docker.getContainer(containerId);

  // dockerode logs 返回的是 stream，用 callback 方式获取
  // v1.50.30：统一收集为 Buffer，交给 demuxDockerLogStream 在字节层剥离 8 字节帧头
  const raw: Buffer = await new Promise<Buffer>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("获取日志超时")), 10000);

    container.logs({
      stdout: true,
      stderr: true,
      tail: tail,
      timestamps: true,
    }, (err: any, stream: any) => {
      clearTimeout(timeout);
      if (err) {
        reject(err);
        return;
      }

      // stream 可能是 Readable stream 或直接是字符串/Buffer
      if (typeof stream === "string" || Buffer.isBuffer(stream)) {
        resolve(Buffer.isBuffer(stream) ? stream : Buffer.from(stream, "utf-8"));
        return;
      }

      // 处理 stream
      if (stream && typeof stream.on === "function") {
        const chunks: Buffer[] = [];
        stream.on("data", (chunk: any) => {
          if (Buffer.isBuffer(chunk)) chunks.push(chunk);
          else if (typeof chunk === "string") chunks.push(Buffer.from(chunk));
        });
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", (e: any) => reject(e));
        // 安全超时
        setTimeout(() => resolve(Buffer.concat(chunks)), 8000);
      } else if (stream) {
        resolve(Buffer.from(String(stream), "utf-8"));
      } else {
        resolve(Buffer.alloc(0));
      }
    });
  });

  // 非 TTY 容器每条日志帧带 8 字节 multiplex header；TTY 容器由 demux 自动识别为 raw stream
  return demuxDockerLogStream(raw).split("\n").filter((l) => l.trim());
}

/**
 * 获取容器 stats
 */
export async function getContainerStats(engine: DockerEngine, containerId: string): Promise<any> {
  const docker = getDocker(engine);
  const container = docker.getContainer(containerId);

  const stats: any = await withTimeout(
    new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("获取 stats 超时")), 8000);
      container.stats({ stream: false }, (err: any, data: any) => {
        clearTimeout(t);
        if (err) reject(err);
        else resolve(data);
      });
    }),
    8000
  );

  // 计算 CPU 使用率
  let cpuPercent = 0;
  const cpuStats = stats.cpu_stats || {};
  const preCpuStats = stats.precpu_stats || {};
  const cpuDelta = (cpuStats.cpu_usage?.total_usage || 0) - (preCpuStats.cpu_usage?.total_usage || 0);
  const systemDelta = (cpuStats.system_cpu_usage || 0) - (preCpuStats.system_cpu_usage || 0);
  const cpuCount = cpuStats.online_cpus || cpuStats.cpu_usage?.percpu_usage?.length || 1;
  if (systemDelta > 0 && cpuDelta > 0) {
    cpuPercent = (cpuDelta / systemDelta) * cpuCount * 100;
  }

  // 内存
  const memStats = stats.memory_stats || {};
  const memoryUsage = memStats.usage || 0;
  const memoryLimit = memStats.limit || 1;

  // 网络 I/O（累加所有接口）
  let netInput = 0;
  let netOutput = 0;
  const networks = stats.networks || {};
  for (const iface of Object.values(networks) as any[]) {
    netInput += iface.rx_bytes || 0;
    netOutput += iface.tx_bytes || 0;
  }

  // 磁盘 I/O
  let blockInput = 0;
  let blockOutput = 0;
  const blkio = stats.blkio_stats?.io_service_bytes_recursive || [];
  for (const entry of blkio) {
    if (entry.op === "Read") blockInput += entry.value || 0;
    if (entry.op === "Write") blockOutput += entry.value || 0;
  }

  return {
    cpuPercent: Math.round(cpuPercent * 100) / 100,
    // 内存保留 1 位小数（v1.50.4）：单位最小颗粒 MB，轻量容器（<0.5MB）不再被取整显示成 0 MB
    memoryUsage: Math.round((memoryUsage / 1024 / 1024) * 10) / 10, // MB（1 位小数）
    memoryLimit: Math.round(memoryLimit / 1024 / 1024), // MB
    netInput: Math.round(netInput / 1024), // KB
    netOutput: Math.round(netOutput / 1024), // KB
    blockInput: Math.round(blockInput / 1024), // KB
    blockOutput: Math.round(blockOutput / 1024), // KB
  };
}
/**
 * 全部运行容器的资源监控明细（仪表盘「容器资源监控」对比卡片）。
 * 与 getEngineResourceStats 同款并发采样（Promise.allSettled，单个失败丢弃不影响整体），
 * 但不做合计而是逐容器回传快照；网络/磁盘仍为累计值，速率由前端差分计算。
 */
export async function getAllContainerStats(engine: DockerEngine): Promise<any[]> {
  const docker = getDocker(engine);
  const running = await withTimeout(docker.listContainers({ all: false }), 10000).catch(() => [] as any[]);
  if (!running.length) return [];

  const results = await Promise.allSettled(
    (running as any[]).map(async (c) => {
      const s = await getContainerStats(engine, c.Id);
      return {
        id: c.Id as string,
        name: Array.isArray(c.Names) && c.Names[0] ? String(c.Names[0]).replace(/^\//, "") : String(c.Id).slice(0, 12),
        cpuPercent: s.cpuPercent || 0,
        memoryUsage: s.memoryUsage || 0,
        memoryLimit: s.memoryLimit || 0,
        netInput: s.netInput || 0,
        netOutput: s.netOutput || 0,
        blockInput: s.blockInput || 0,
        blockOutput: s.blockOutput || 0,
      };
    })
  );
  return results
    .filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled")
    .map((r) => r.value);
}

/**
 * 引擎级资源汇总（仪表盘资源监控）
 * - info：NCPU / MemTotal（宿主机规格，作为 CPU/内存上限）
 * - df：镜像 + 数据卷 + 容器的磁盘占用
 * - 逐个运行容器 stats（stream=false 一次性采样）汇总 CPU/内存/网络/块设备
 * - 网络 I/O 为实时速率：保留上次采样快照（按引擎），差分除以间隔秒数；
 *   首次采样无基线时为 0，容器重启计数器回卷导致差分为负时钳为 0
 */
interface NetSnapshot {
  ts: number;
  rxKB: number;
  txKB: number;
}
const lastNetSnapshot = new Map<string, NetSnapshot>();

/**
 * 宿主机 CPU 快照（仅「本机 socket 引擎」有意义，供仪表盘 CPU 磁贴两段口径）。
 * - cores：各物理核使用率（与上次采样差分），首采无基线 → 各核 0
 * - hostPercent：整机聚合行（`cpu `）差分使用率（0–100%），首采无基线 → null
 * /proc/stat 是自开机以来的累计值，必须与上次采样差分；聚合行与逐核行**同一次读取**，
 * 避免两次读把时间基准挪到帧中间（与 `sampleHostDisks` 不复用是一个坑）。
 * 远程引擎（tcp/ssh）读不到对端 /proc/stat ⇒ cores 为空、hostPercent 为 null，
 * 前端据此回退为旧的「单条整体负载」展示。
 */
interface CpuCoreSnapshot {
  total: number;
  busy: number;
}
const lastCpuSnapshot = new Map<string, { ts: number; cores: Map<string, CpuCoreSnapshot>; total: CpuCoreSnapshot | null }>();

function sampleHostCpu(engineId: string): { cores: { name: string; percent: number }[]; hostPercent: number | null } {
  let text = "";
  try {
    text = fs.readFileSync("/proc/stat", "utf8");
  } catch {
    return { cores: [], hostPercent: null };
  }
  const cur = new Map<string, CpuCoreSnapshot>();
  let agg: CpuCoreSnapshot | null = null;
  for (const line of text.split("\n")) {
    // 聚合行「cpu 」与逐核行「cpuN 」都要：整机负荷用聚合行，各核横条用逐核行
    if (!/^cpu(\d+\s|\s)/.test(line)) continue;
    const parts = line.trim().split(/\s+/);
    const nums = parts.slice(1).map((n) => Number(n) || 0);
    const total = nums.reduce((a, b) => a + b, 0);
    const idle = (nums[3] || 0) + (nums[4] || 0); // idle + iowait
    const snap: CpuCoreSnapshot = { total, busy: total - idle };
    if (parts[0] === "cpu") agg = snap;
    else cur.set(parts[0], snap);
  }
  if (cur.size === 0 && !agg) return { cores: [], hostPercent: null };
  const prev = lastCpuSnapshot.get(engineId);
  const out: { name: string; percent: number }[] = [];
  let idx = 0;
  for (const [key, c] of cur) {
    let percent = 0;
    if (prev) {
      const p = prev.cores.get(key);
      if (p) {
        const dTotal = c.total - p.total;
        const dBusy = c.busy - p.busy;
        if (dTotal > 0) percent = Math.max(0, Math.min(100, (dBusy / dTotal) * 100));
      }
    }
    out.push({ name: `核心${idx + 1}`, percent: Math.round(percent * 10) / 10 });
    idx++;
  }
  // 整机聚合行：同样差分；首采无基线 → null（前端回落旧的单条展示）
  let hostPercent: number | null = null;
  if (agg && prev?.total) {
    const dTotal = agg.total - prev.total.total;
    const dBusy = agg.busy - prev.total.busy;
    if (dTotal > 0) {
      hostPercent = Math.round(Math.max(0, Math.min(100, (dBusy / dTotal) * 100)) * 10) / 10;
    }
  }
  lastCpuSnapshot.set(engineId, { ts: Date.now(), cores: cur, total: agg });
  return { cores: out, hostPercent };
}

/* ============ 宿主机内存 / 磁盘 / 资源时间序列（仅本机 socket 引擎可取真实值） ============ */

/** 读取 /proc/meminfo，返回 MB（读不到返回 null） */
function readHostMemMB(): { total: number; available: number } | null {
  try {
    const text = fs.readFileSync("/proc/meminfo", "utf8");
    const pick = (key: string) => {
      const m = text.match(new RegExp("^" + key + ":\\s+(\\d+)", "m"));
      return m ? Number(m[1]) / 1024 : 0; // kB → MB
    };
    const total = pick("MemTotal");
    if (!total) return null;
    const available = pick("MemAvailable") || pick("MemFree");
    return { total, available };
  } catch {
    return null;
  }
}

/** 主板「最大支持内存」（MB）：读 SMBIOS DMI Type 16（Maximum Capacity），读不到返回 0（非 root 通常 0400 读不到） */
let cachedMaxMemMB = -1;
function readMaxSupportedMemMB(): number {
  if (cachedMaxMemMB >= 0) return cachedMaxMemMB;
  cachedMaxMemMB = 0;
  try {
    const buf = fs.readFileSync("/sys/firmware/dmi/tables/DMI");
    let off = 0;
    while (off + 4 <= buf.length) {
      const type = buf[off];
      const len = buf[off + 1];
      if (len < 4) break;
      if (type === 16 && off + 0x0b <= buf.length) {
        const capKB = buf.readUInt32LE(off + 0x07); // DWORD，单位 KB；0x80000000/0xFFFFFFFF = 未知
        if (capKB && capKB !== 0x80000000 && capKB !== 0xffffffff) {
          cachedMaxMemMB = Math.round(capKB / 1024);
          break;
        }
      }
      let p = off + len; // 跳到下一个结构（跳过字符串区，以 0x0000 结束）
      while (p + 1 < buf.length && !(buf[p] === 0 && buf[p + 1] === 0)) p++;
      off = p + 2;
    }
  } catch {
    cachedMaxMemMB = 0;
  }
  return cachedMaxMemMB;
}

/** 资源时间序列单点（SSE 1s 一采 → 1s≈1 点） */
export interface ResourceSample {
  ts: number;
  memSystemMB: number; // 系统占用（宿主机已用 - Docker 已用）
  memDockerMB: number; // Docker 容器合计
  netRxKBps: number;
  netTxKBps: number;
  /** 运行容器 CPU 合计（%），与 stats.cpuPercent 同源，供仪表盘「整体负载曲线」 */
  cpuPercent: number;
  /**
   * 宿主机整机 CPU 使用率（%，/proc/stat 聚合行 `cpu ` 差分）：仅本机 socket 引擎有值；
   * 远程引擎 / 首采无基线为 undefined（前端回落旧展示；曲线沿用上一个有效值）。
   */
  hostCpuPercent?: number;
  /**
   * 逐网口速率（KB/s）：键 = 网口名（含 Docker 网桥 docker0 / br-xxxx）。
   * 仅本机 socket 引擎可读 /proc/net/dev；远程引擎为 undefined（前端回退到合计口径）。
   */
  netIfaces?: Record<string, { rx: number; tx: number }>;
  /**
   * 逐磁盘速率与利用率：键 = 设备名（`sda` / `nvme0n1` …）。
   * `read` / `write` 单位 **MB/s**，`busy` 单位 **%`。
   * 仅本机 socket 引擎可读 /proc/diskstats；远程引擎为 undefined（前端退化为「无曲线」）。
   *
   * ⚠️ 这份数据**必须复用** `getEngineResourceStats` 同一帧里已经算好的 `disks`，
   * 绝不能在这里再调一次 `sampleHostDisks()` —— 它会写差分快照，把时间基准挪到帧中间，
   * 导致下一帧速率虚高（与 `listNetInterfaces` 不复用 `sampleHostNetIfaces` 是同一个坑）。
   */
  disks?: Record<string, { read: number; write: number; busy: number }>;
  /**
   * 显卡实时监测：型号 / 核显独显 / 利用率% / 显存 / 温度。
   * 仅本机 socket 引擎可采集（非 root 服务按厂商粗分核显独显、N 卡走 nvidia-smi、
   * A/I 卡走 sysfs 尽力探测）；远程引擎为 undefined（前端显示「无 GPU」）。
   * 字段为 null 表示读不到（无权限 / 无驱动），前端显示「—」。
   */
  gpus?: GpuStat[];
}

const RESOURCE_HISTORY_MAX = 300; // 5 分钟 @1s
const resourceHistory = new Map<string, ResourceSample[]>();

function recordResourceSample(engineId: string, s: ResourceSample): void {
  let arr = resourceHistory.get(engineId);
  if (!arr) {
    arr = [];
    resourceHistory.set(engineId, arr);
  }
  arr.push(s);
  if (arr.length > RESOURCE_HISTORY_MAX) arr.splice(0, arr.length - RESOURCE_HISTORY_MAX);
}

/** 取某引擎最近 maxPoints 条历史样本（按时间升序） */
export function getResourceHistory(engineId: string, maxPoints = RESOURCE_HISTORY_MAX): ResourceSample[] {
  const arr = resourceHistory.get(engineId) || [];
  return arr.length > maxPoints ? arr.slice(arr.length - maxPoints) : arr.slice();
}

/** 宿主机正常运行时间（秒）：读 /proc/uptime（首列）；读不到返回 0（远程引擎 / 非 Linux） */
function readHostUptimeSec(): number {
  try {
    const text = fs.readFileSync("/proc/uptime", "utf8");
    const sec = Number(text.trim().split(/\s+/)[0]);
    return Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0;
  } catch {
    return 0;
  }
}

/** 宿主机 CPU 型号信息（仅本机 socket 引擎可读 /proc/cpuinfo，否则 null） */
function readHostCpuInfo(): { model: string; physicalCores: number; logicalCores: number; mhz: number } | null {
  try {
    const text = fs.readFileSync("/proc/cpuinfo", "utf8");
    let model = "";
    let physicalCores = 0;
    let mhz = 0;
    let logical = 0;
    for (const line of text.split("\n")) {
      const t = line.trim();
      if (t.startsWith("processor")) logical++;
      else if (!model && /^model name\s*:\s*(.+)$/.test(t)) model = t.replace(/^model name\s*:\s*/, "").trim();
      else if (/^cpu cores\s*:\s*(\d+)$/.test(t)) physicalCores = Number(t.replace(/^cpu cores\s*:\s*/, "").trim()) || 0;
      else if (/^cpu MHz\s*:\s*([\d.]+)$/.test(t)) {
        const v = Number(t.replace(/^cpu MHz\s*:\s*/, "").trim());
        if (!mhz) mhz = Math.round(v);
      }
    }
    if (!logical) return null;
    return { model: model || "未知", physicalCores: physicalCores || logical, logicalCores: logical, mhz };
  } catch {
    return null;
  }
}

/** 发行版名称（/etc/os-release 的 PRETTY_NAME；读不到返回 ""） */
function readOsReleasePretty(): string {
  try {
    const text = fs.readFileSync("/etc/os-release", "utf8");
    const m = text.match(/^PRETTY_NAME="?([^"\n]+)"?/m);
    return m ? m[1].trim() : "";
  } catch {
    return "";
  }
}

/** 宿主机首个非回环 IPv4 地址（仅本机引擎；读不到返回 ""） */
function readHostAddress(): string {
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const ni of ifaces[name] || []) {
        if (ni.family === "IPv4" && !ni.internal) return ni.address;
      }
    }
  } catch {
    /* ignore */
  }
  return "";
}

/**
 * 各磁盘分区的文件系统类型：解析 /proc/mounts（源形如 /dev/sda1），
 * 取「设备名去尾部数字」作为整盘键（sda1→sda、nvme0n1p1→nvme0n1），
 * 汇总该盘所有分区的 fstype。仅本机引擎可读；远程返回空 Map。
 */
function readDiskFstypes(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  try {
    const text = fs.readFileSync("/proc/mounts", "utf8");
    for (const line of text.split("\n")) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 3) continue;
      const src = parts[0];
      const fstype = parts[2];
      const m = src.match(/^\/dev\/([a-z]+)(\d+)$/); // sdXn / hdXn / vdXn
      const m2 = src.match(/^\/dev\/(nvme\d+n\d+)p\d+$/); // nvme0n1pN
      const base = m ? m[1] : m2 ? m2[1] : null;
      if (!base) continue;
      const arr = out.get(base) || [];
      if (!arr.includes(fstype)) arr.push(fstype);
      out.set(base, arr);
    }
  } catch {
    /* ignore */
  }
  return out;
}

/** 宿主机磁盘统计（/proc/diskstats 差分算利用率；仅 socket 引擎） */
export interface DiskStat {
  name: string;
  readMBps: number;
  writeMBps: number;
  busyPct: number; // 利用率（ms doing I/O / 间隔）
  active: boolean;
  /** 该盘各分区文件系统类型（解析 /proc/mounts；远程引擎为空数组） */
  fstypes: string[];
  /** 整盘温度（℃）：读 sysfs hwmon，**无需 root**；读不到为 null（无传感器 / 缺 drivetemp 模块） */
  tempC: number | null;
}

/**
 * 读整盘温度（℃）——走 sysfs hwmon，**不需要 root**（hwmon 文件是 0444 世界可读）。
 *  - SATA/HDD：需内核加载 `drivetemp` 模块，节点在 `/sys/block/<dev>/device/hwmon/hwmonN/`；
 *  - NVMe：nvme 驱动自带 hwmon（`/sys/class/nvme/nvme0/hwmon0/`），无需额外模块；
 *  - mmcblk / 虚拟盘通常没有温度传感器 ⇒ null（界面显示「—」）。
 */
function readDiskTempC(devName: string): number | null {
  const scan = (dir: string): number | null => {
    try {
      for (const entry of fs.readdirSync(dir)) {
        if (!entry.startsWith("hwmon")) continue;
        const milli = Number(fs.readFileSync(path.join(dir, entry, "temp1_input"), "utf8").trim());
        if (Number.isFinite(milli) && milli > 0) return Math.round(milli / 1000);
      }
    } catch {
      /* 目录不存在 / 无权限：静默降级 */
    }
    return null;
  };
  // ① hwmon 挂在盘设备下（drivetemp / nvme 的常见形态）
  const underDev = scan(path.join("/sys/block", devName, "device", "hwmon"));
  if (underDev !== null) return underDev;
  // ② hwmon 直接在块设备目录下（少数 mmc / 虚拟盘）
  const underBlk = scan(path.join("/sys/block", devName, "hwmon"));
  if (underBlk !== null) return underBlk;
  // ③ NVMe 控制器：nvme0n1 → /sys/class/nvme/nvme0/hwmon0
  const m = devName.match(/^(nvme\d+)n\d+$/);
  return m ? scan(path.join("/sys/class/nvme", m[1])) : null;
}
interface DiskSnapshot {
  ts: number;
  devs: Map<string, { sectorsRead: number; sectorsWritten: number; busyMs: number }>;
}
const lastDiskSnapshot = new Map<string, DiskSnapshot>();
const DISK_WHOLE = /^(sd[a-z]+|hd[a-z]+|vd[a-z]+|nvme\d+n\d+|mmcblk\d+)$/;

function sampleHostDisks(engineId: string): DiskStat[] {
  let text = "";
  try {
    text = fs.readFileSync("/proc/diskstats", "utf8");
  } catch {
    return [];
  }
  const cur = new Map<string, { sectorsRead: number; sectorsWritten: number; busyMs: number }>();
  for (const line of text.split("\n")) {
    const p = line.trim().split(/\s+/);
    if (p.length < 14) continue;
    const name = p[2];
    if (!DISK_WHOLE.test(name)) continue; // 只取整盘，排除分区 / loop / dm / md
    cur.set(name, {
      sectorsRead: Number(p[5]) || 0,
      sectorsWritten: Number(p[9]) || 0,
      busyMs: Number(p[12]) || 0, // ms doing I/O
    });
  }
  if (cur.size === 0) return [];
  const now = Date.now();
  const prev = lastDiskSnapshot.get(engineId);
  const dtMs = prev ? now - prev.ts : 0;
  const out: DiskStat[] = [];
  for (const [name, c] of cur) {
    let busyPct = 0;
    let readMBps = 0;
    let writeMBps = 0;
    if (prev && dtMs > 0) {
      const p = prev.devs.get(name);
      if (p) {
        const dSecR = Math.max(0, c.sectorsRead - p.sectorsRead);
        const dSecW = Math.max(0, c.sectorsWritten - p.sectorsWritten);
        const dBusy = Math.max(0, c.busyMs - p.busyMs);
        readMBps = (dSecR * 512) / (dtMs * 1000); // 512B/扇区 → MB/s
        writeMBps = (dSecW * 512) / (dtMs * 1000);
        busyPct = Math.min(100, (dBusy / dtMs) * 100);
      }
    }
    out.push({
      name,
      readMBps: Math.round(readMBps * 10) / 10,
      writeMBps: Math.round(writeMBps * 10) / 10,
      busyPct: Math.round(busyPct * 10) / 10,
      active: busyPct > 1 || readMBps > 0.05 || writeMBps > 0.05,
      fstypes: [], // 在 getEngineResourceStats 里按 /proc/mounts 回填
      tempC: readDiskTempC(name), // sysfs hwmon，无需 root；无传感器为 null
    });
  }
  lastDiskSnapshot.set(engineId, { ts: now, devs: cur });
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** 整盘设备名列表（/sys/block 过滤整盘，排除分区 / loop / dm / md） */
function listWholeDisks(): string[] {
  try {
    return fs
      .readdirSync("/sys/block")
      .filter((n) => DISK_WHOLE.test(n))
      .sort();
  } catch {
    return [];
  }
}

/**
 * CPU 温度（℃）：遍历 /sys/class/hwmon 匹配 CPU 温度芯片（Intel `coretemp` / AMD `k10temp` /
 * Ryzen 第三方 `zenpower`），读 `temp1_input`（Package / Tctl）。hwmon 是 0444 **无需 root**；
 * 匹配不到时回退 `/sys/class/thermal` 的 `x86_pkg_temp`。
 */
function readCpuTempC(): { source: string; tempC: number } | null {
  const CPU_CHIPS = ["coretemp", "k10temp", "zenpower", "cpu_thermal", "cpu-thermal"];
  try {
    const base = "/sys/class/hwmon";
    const hits: { prio: number; source: string; tempC: number }[] = [];
    for (const hn of fs.readdirSync(base)) {
      if (!hn.startsWith("hwmon")) continue;
      let chip = "";
      try {
        chip = fs.readFileSync(path.join(base, hn, "name"), "utf8").trim();
      } catch {
        continue;
      }
      const prio = CPU_CHIPS.findIndex((c) => chip === c || chip.startsWith(c));
      if (prio < 0) continue;
      try {
        const milli = Number(fs.readFileSync(path.join(base, hn, "temp1_input"), "utf8").trim());
        if (!Number.isFinite(milli) || milli <= 0) continue;
        let label = "";
        try {
          label = fs.readFileSync(path.join(base, hn, "temp1_label"), "utf8").trim();
        } catch {
          /* 部分芯片无 label */
        }
        hits.push({ prio, source: label ? `${chip} ${label}` : chip, tempC: Math.round(milli / 1000) });
      } catch {
        /* 该芯片无 temp1_input */
      }
    }
    if (hits.length > 0) {
      hits.sort((a, b) => a.prio - b.prio);
      return { source: hits[0].source, tempC: hits[0].tempC };
    }
  } catch {
    /* /sys/class/hwmon 不可读 */
  }
  // 回退：thermal zone（x86_pkg_temp / cpu-thermal）
  try {
    const base = "/sys/class/thermal";
    for (const z of fs.readdirSync(base)) {
      if (!z.startsWith("thermal_zone")) continue;
      let type = "";
      try {
        type = fs.readFileSync(path.join(base, z, "type"), "utf8").trim();
      } catch {
        continue;
      }
      if (!/x86_pkg_temp|cpu/i.test(type)) continue;
      const milli = Number(fs.readFileSync(path.join(base, z, "temp"), "utf8").trim());
      if (Number.isFinite(milli) && milli > 0) return { source: type, tempC: Math.round(milli / 1000) };
    }
  } catch {
    /* 无 /sys/class/thermal */
  }
  return null;
}

/** `drivetemp` 内核模块是否已加载（SATA 盘温度依赖它；NVMe 自带 hwmon 不需要） */
function isDrivetempLoaded(): boolean {
  if (fs.existsSync("/sys/module/drivetemp")) return true;
  try {
    for (const hn of fs.readdirSync("/sys/class/hwmon")) {
      if (!hn.startsWith("hwmon")) continue;
      if (fs.readFileSync(path.join("/sys/class/hwmon", hn, "name"), "utf8").trim() === "drivetemp") return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/** 本机温度快照（「硬件信息」页温度卡片用；全部读 sysfs，**无需 root**） */
export interface ThermalStatus {
  /** CPU 温度；识别不到传感器为 null */
  cpu: { source: string; tempC: number } | null;
  /** 各整盘温度；tempC 为 null 表示该盘无温度传感器 */
  disks: { name: string; tempC: number | null }[];
  /** `drivetemp` 内核模块是否已加载 */
  drivetempLoaded: boolean;
  /** 没有温度的 SATA 盘（非空 ⇒ 提示加载 drivetemp） */
  sataWithoutTemp: string[];
}

export function getThermalStatus(): ThermalStatus {
  const disks = listWholeDisks().map((name) => ({ name, tempC: readDiskTempC(name) }));
  return {
    cpu: readCpuTempC(),
    disks,
    drivetempLoaded: isDrivetempLoaded(),
    sataWithoutTemp: disks.filter((d) => /^sd[a-z]+$/.test(d.name) && d.tempC === null).map((d) => d.name),
  };
}

/** 单个网口的实时速率（/proc/net/dev 差分；仅 socket 引擎） */
export interface NetIfaceStat {
  name: string;
  rxKBps: number;
  txKBps: number;
}

/** 网络曲线可选接口（网口 + Docker 网桥虚拟网卡） */
export interface NetIfaceOption {
  /** 网口名（= /proc/net/dev 的键，前端据此在样本里取数） */
  name: string;
  /** 展示名：Docker 网桥会带上网络名，如 `iotdb-net (bridge)`；否则就是网口名 */
  label: string;
  kind: "host" | "docker";
}

interface NetIfaceSnapshot {
  ts: number;
  bytes: Map<string, { rx: number; tx: number }>;
}
const lastNetIfaceSnapshot = new Map<string, NetIfaceSnapshot>();

/**
 * 是否把该接口列进选择器：`lo` 无意义；`veth*` 是每个容器一对的管道端口，
 * 数量多且没有稳定可读的标签，排除。
 */
function isExposedNetIface(name: string): boolean {
  return name !== "lo" && !name.startsWith("veth");
}

/**
 * 解析 /proc/net/dev → Map(网口名 → 自开机累计字节)。
 * 冒号后依次是：rx bytes packets errs drop fifo frame compressed multicast | tx bytes packets …
 * 读不到（非 Linux / 权限不足）返回空 Map。
 */
function readNetDevBytes(): Map<string, { rx: number; tx: number }> {
  const cur = new Map<string, { rx: number; tx: number }>();
  let text = "";
  try {
    text = fs.readFileSync("/proc/net/dev", "utf8");
  } catch {
    return cur;
  }
  for (const line of text.split("\n")) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const name = line.slice(0, colon).trim();
    if (!name || !isExposedNetIface(name)) continue;
    const cols = line.slice(colon + 1).trim().split(/\s+/);
    cur.set(name, { rx: Number(cols[0]) || 0, tx: Number(cols[8]) || 0 });
  }
  return cur;
}

/**
 * 逐网口实时速率：与上次采样差分。
 * 既覆盖物理网口（eth0 / enp1s0 / bond0…），也覆盖 Docker 在本机建的网桥虚拟网卡（docker0 / br-xxxx）。
 * 远程引擎（tcp/ssh）读不到对端 /proc/net/dev，返回空数组。
 */
function sampleHostNetIfaces(engineId: string): NetIfaceStat[] {
  const cur = readNetDevBytes();
  if (cur.size === 0) return [];

  const now = Date.now();
  const prev = lastNetIfaceSnapshot.get(engineId);
  const dtMs = prev ? now - prev.ts : 0;
  const out: NetIfaceStat[] = [];
  for (const [name, c] of cur) {
    let rxKBps = 0;
    let txKBps = 0;
    if (prev && dtMs > 0) {
      const p = prev.bytes.get(name);
      if (p) {
        rxKBps = Math.max(0, c.rx - p.rx) / 1024 / (dtMs / 1000);
        txKBps = Math.max(0, c.tx - p.tx) / 1024 / (dtMs / 1000);
      }
    }
    out.push({
      name,
      rxKBps: Math.round(rxKBps * 10) / 10,
      txKBps: Math.round(txKBps * 10) / 10,
    });
  }
  lastNetIfaceSnapshot.set(engineId, { ts: now, bytes: cur });
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * 列出网络曲线可选的接口。
 * 数据源是 /proc/net/dev（仅本机 socket 引擎），再用 listNetworks 把
 * `docker0` / `br-<网络 ID 前 12 位>` 这类网桥映射回 Docker 网络名 —— 也就是「网络管理」页里那些网络。
 * 注意：只有 **bridge 驱动**会在本机留下网桥接口；overlay / macvlan / host 网络不产生独立网口，故不在列表中。
 */
export async function listNetInterfaces(engine: DockerEngine): Promise<NetIfaceOption[]> {
  // 只取网口名：这里刻意不调 sampleHostNetIfaces，避免把差分快照的时间基准
  // 挪到 SSE 采样间隔中间（会让下一帧速率虚高）。
  const names = Array.from(readNetDevBytes().keys()).sort((a, b) => a.localeCompare(b));
  if (names.length === 0) return [];

  const bridges = new Map<string, string>();
  try {
    const docker = getDocker(engine);
    const list = ((await withTimeout(docker.listNetworks(), 10000)) || []) as any[];
    for (const n of list) {
      if (!n || n.Driver !== "bridge" || !n.Id) continue;
      // 默认 bridge 网络落在 docker0，其余用户自定义 bridge 网络是 br-<id 前 12 位>
      const ifaceName = n.Name === "bridge" ? "docker0" : `br-${String(n.Id).slice(0, 12)}`;
      bridges.set(ifaceName, `${n.Name} (bridge)`);
    }
  } catch {
    // 拿不到网络列表就退回裸网口名（不影响物理网口）
  }

  return names.map((name) => {
    const label = bridges.get(name);
    return { name, label: label || name, kind: label ? ("docker" as const) : ("host" as const) };
  });
}

export async function getEngineResourceStats(engine: DockerEngine): Promise<any> {
  const docker = getDocker(engine);

  const [info, df, running] = await Promise.all([
    withTimeout(docker.info(), 10000),
    withTimeout(docker.df(), 10000).catch(() => null),
    withTimeout(docker.listContainers({ all: false }), 10000).catch(() => [] as any[]),
  ]);

  // 并发采样每个运行容器的 stats，单个失败不影响整体
  const statResults = await Promise.allSettled(
    (running as any[]).map((c) => getContainerStats(engine, c.Id))
  );

  let cpuPercent = 0;
  let memoryUsageMB = 0;
  let netRxKB = 0;
  let netTxKB = 0;
  let blockReadKB = 0;
  let blockWriteKB = 0;
  let sampled = 0;
  for (const r of statResults) {
    if (r.status !== "fulfilled") continue;
    const s = r.value;
    sampled++;
    cpuPercent += s.cpuPercent || 0;
    memoryUsageMB += s.memoryUsage || 0;
    netRxKB += s.netInput || 0;
    netTxKB += s.netOutput || 0;
    blockReadKB += s.blockInput || 0;
    blockWriteKB += s.blockOutput || 0;
  }

  // Docker 磁盘占用：镜像与数据卷分开统计（df 的 Containers.Size 已含在镜像里，避免重复计）
  let imageDiskBytes = 0;
  let volumeDiskBytes = 0;
  if (df) {
    for (const img of df.Images || []) imageDiskBytes += img.Size || 0;
    for (const vol of df.Volumes || []) volumeDiskBytes += vol.UsageData?.Size || 0;
  }
  // /system/df 拿不到卷大小时（部分版本 UsageData 为空），回退 CLI system df -v（带 60s 缓存）
  if (volumeDiskBytes === 0 && (df?.Volumes?.length ?? 0) > 0) {
    for (const bytes of getVolumeSizes(engine).values()) volumeDiskBytes += bytes;
  }

  const ncpu = info.NCPU || info.CPUs || 1;
  const memTotalMB = Math.round((info.MemTotal || 0) / 1024 / 1024);

  // 网络 I/O 实时速率：与上次采样快照差分（SSE 1s 一采，REST 请求同样受益）
  const now = Date.now();
  const prev = lastNetSnapshot.get(engine.id);
  let netRxKBps = 0;
  let netTxKBps = 0;
  if (prev && now > prev.ts) {
    const secs = (now - prev.ts) / 1000;
    netRxKBps = Math.max(0, (netRxKB - prev.rxKB) / secs);
    netTxKBps = Math.max(0, (netTxKB - prev.txKB) / secs);
  }
  lastNetSnapshot.set(engine.id, { ts: now, rxKB: netRxKB, txKB: netTxKB });

  const isLocal = engine.connectionType === "socket";
  // 各核 CPU 使用率 + 宿主机整机负荷：仅本机 socket 引擎可读 /proc/stat；远程引擎为空 / null
  const hostCpu = isLocal ? sampleHostCpu(engine.id) : { cores: [] as { name: string; percent: number }[], hostPercent: null as number | null };
  const cpuCores = hostCpu.cores;
  // 宿主机整机 CPU%（/proc/stat 聚合行差分）：仅本机引擎有值；远程引擎为 null ⇒ 前端回落旧展示
  const hostCpuPercent = hostCpu.hostPercent;
  // 宿主机磁盘利用率：仅本机引擎可读 /proc/diskstats
  const disks = isLocal ? sampleHostDisks(engine.id) : [];
  // 各网口实时速率：仅本机 socket 引擎可读 /proc/net/dev（同时覆盖物理网口与 Docker 网桥虚拟网卡）
  const netIfaces = isLocal ? sampleHostNetIfaces(engine.id) : [];
  const netIfacesMap: Record<string, { rx: number; tx: number }> = {};
  for (const n of netIfaces) netIfacesMap[n.name] = { rx: n.rxKBps, tx: n.txKBps };

  // 宿主机内存：/proc/meminfo 给出已安装/可用；系统占用 = 宿主机已用 - Docker 已用
  let memInstalledMB = memTotalMB;
  let memFreeMB = 0;
  let memSystemMB = 0;
  if (isLocal) {
    const hm = readHostMemMB();
    if (hm) {
      memInstalledMB = Math.round(hm.total);
      memFreeMB = Math.round(hm.available);
      memSystemMB = Math.max(0, Math.round(hm.total - hm.available - memoryUsageMB));
    }
  }
  const memMaxSupportedMB = isLocal ? readMaxSupportedMemMB() : 0;
  // 显卡实时监测：仅本机 socket 引擎可读宿主硬件（远程引擎为 []）
  const gpus = isLocal ? collectGpuStats() : [];
  // 宿主机正常运行时间：仅本机引擎可读 /proc/uptime
  const hostUptimeSec = isLocal ? readHostUptimeSec() : 0;

  // 宿主机库存信息（名称 / 发行版 / 内核 / 架构 / 地址 / 启动时间 / CPU 型号）
  // 本机 socket 引擎可读 /proc 与 os.*，远程引擎仅 docker.info 能提供的字段有效
  let hostName = "";
  let osName = "";
  let arch = "";
  let hostAddress = "";
  let bootTimeSec = 0;
  let cpuModel = "";
  let cpuPhysicalCores = 0;
  let cpuLogicalCores = 0;
  let cpuMhz = 0;
  if (isLocal) {
    hostName = os.hostname();
    osName = readOsReleasePretty();
    arch = os.arch() === "x64" ? "x86_64" : os.arch();
    hostAddress = readHostAddress();
    bootTimeSec = hostUptimeSec > 0 ? Math.round((Date.now() - hostUptimeSec * 1000) / 1000) : 0;
    const ci = readHostCpuInfo();
    if (ci) {
      cpuModel = ci.model;
      cpuPhysicalCores = ci.physicalCores;
      cpuLogicalCores = ci.logicalCores;
      cpuMhz = ci.mhz;
    }
    if (disks.length > 0) {
      const fstypes = readDiskFstypes();
      for (const d of disks) d.fstypes = fstypes.get(d.name) || [];
    }
  } else {
    hostName = info.Name || "";
    osName = info.OperatingSystem || "";
    arch = info.Architecture || "";
    cpuLogicalCores = ncpu;
  }

  const round1 = (n: number) => Math.round(n * 10) / 10;
  // 逐磁盘速率快照：**只搬运上面本帧已算好的 `disks`**，不再读一次 /proc/diskstats
  //（再读一次会写差分快照、把时间基准挪到帧中间 → 下一帧速率虚高）
  const disksMap: Record<string, { read: number; write: number; busy: number }> = {};
  for (const d of disks) disksMap[d.name] = { read: d.readMBps, write: d.writeMBps, busy: d.busyPct };

  // 记录时间序列样本（供仪表盘处理器 / 内存 / 网络 / 磁盘折线图）
  recordResourceSample(engine.id, {
    ts: now,
    memSystemMB,
    memDockerMB: Math.round(memoryUsageMB),
    netRxKBps: round1(netRxKBps),
    netTxKBps: round1(netTxKBps),
    cpuPercent: Math.round(cpuPercent * 100) / 100,
    // 宿主机整机 CPU%：仅本机引擎有值（远程 / 首采无基线为 undefined，前端回落旧展示）
    hostCpuPercent: hostCpuPercent ?? undefined,
    // 逐网口速率只在有值时带上：远程引擎保持 undefined（前端回退到合计口径）
    netIfaces: netIfaces.length > 0 ? netIfacesMap : undefined,
    // 逐磁盘速率同理：远程引擎保持 undefined（前端显示「无曲线」）
    disks: disks.length > 0 ? disksMap : undefined,
    // 显卡监测：仅本机引擎有值（远程引擎保持 undefined）
    gpus: gpus.length > 0 ? gpus : undefined,
  });

  return {
    ncpu,
    memTotalMB,
    memInstalledMB,
    memFreeMB,
    memSystemMB,
    memMaxSupportedMB,
    runningContainers: (running as any[]).length,
    sampledContainers: sampled,
    cpuCores,
    /** 宿主机整机 CPU 使用率（%，/proc/stat 聚合行 `cpu ` 差分）：仅本机 socket 引擎有值；远程引擎 / 首采无基线为 null */
    hostCpuPercent,
    disks,
    /** 显卡实时监测：仅本机 socket 引擎可采集；远程引擎为空数组 */
    gpus,
    cpuPercent: Math.round(cpuPercent * 100) / 100,
    cpuMaxPercent: ncpu * 100,
    memoryUsageMB,
    imageDiskMB: Math.round(imageDiskBytes / 1024 / 1024),
    volumeDiskMB: Math.round(volumeDiskBytes / 1024 / 1024),
    netRxKBps: Math.round(netRxKBps * 10) / 10,
    netTxKBps: Math.round(netTxKBps * 10) / 10,
    /** 逐网口实时速率（本机 socket 引擎；远程引擎为空数组） */
    netIfaces,
    /** 宿主机正常运行时间（秒）：本机引擎读 /proc/uptime，否则 0 */
    hostUptimeSec,
    // 宿主机库存（仪表盘「系统概览」+ 处理器/内存图标 tooltip 用）
    hostName,
    osName,
    kernelVersion: info.KernelVersion || "",
    arch,
    hostAddress,
    bootTimeSec,
    cpuModel,
    cpuPhysicalCores,
    cpuLogicalCores,
    cpuMhz,
    blockReadKB: Math.round(blockReadKB),
    blockWriteKB: Math.round(blockWriteKB),
    serverVersion: info.ServerVersion || "",
  };
}

/**
 * 探测容器内 shell 是否真实存在。
 * container.exec() 创建时不校验二进制存在性（必然成功），OCI "exec failed" 错误
 * 在 start 之后的流里异步出现 —— 因此必须用 `exit 0` 探针 + 退出码判定。
 */
async function probeShellExists(container: any, shell: string): Promise<boolean> {
  let probe: any = null;
  try {
    probe = await withTimeout(
      container.exec({
        Cmd: [shell, "-c", "exit 0"],
        AttachStdout: true,
        AttachStderr: true,
        User: "root",
      }),
      5000
    );
    const stream = await withTimeout(
      new Promise((resolve, reject) => {
        probe.start({ hijack: true, stdin: false }, (err: any, s: any) => {
          if (err) reject(err);
          else resolve(s);
        });
      }),
      5000
    );
    // 探针进程立即退出：等流结束（3s 兜底）后查退出码
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      (stream as any)?.on?.("end", done);
      (stream as any)?.on?.("close", done);
      setTimeout(done, 3000);
    });
    const info = await withTimeout(
      new Promise((resolve, reject) => {
        probe.inspect((err: any, d: any) => (err ? reject(err) : resolve(d)));
      }),
      5000
    );
    return (info as any)?.ExitCode === 0;
  } catch {
    return false;
  } finally {
    try { (probe as any)?.abort?.(); } catch { /* ignore */ }
  }
}

/**
 * 在容器中创建 exec 并返回可交互的 stream。
 * @param preferredShell 首选 shell（LABELS 配置的默认 Shell，经 WS 传入）；须为容器内绝对路径格式
 */
export async function attachContainerTerminal(
  engine: DockerEngine,
  containerId: string,
  preferredShell?: string
): Promise<{ stream: any; execId: string; cleanup: () => void }> {
  const docker = getDocker(engine);
  const container = docker.getContainer(containerId);

  // 候选 shell：LABELS 配置优先 → 镜像默认 shell（Alpine=/bin/sh、Debian=/bin/bash）→ 常见 shell 兜底去重
  const candidates: string[] = [];
  // 安全：只接受容器内绝对路径格式的 shell（防注入任意 Cmd）
  if (preferredShell && /^\/[A-Za-z0-9/._-]+$/.test(preferredShell)) {
    candidates.push(preferredShell);
  }
  try {
    const info = await withTimeout(container.inspect(), 5000);
    const imageName = info?.Config?.Image;
    if (imageName) {
      const img = await withTimeout(docker.getImage(imageName).inspect(), 5000) as any;
      const s = img?.Config?.Shell?.[0];
      if (s && !candidates.includes(s)) candidates.push(s);
    }
  } catch { /* 镜像 inspect 失败不影响回退链 */ }
  for (const s of ["/bin/bash", "/bin/sh", "/bin/ash"]) {
    if (!candidates.includes(s)) candidates.push(s);
  }

  // 逐个真实探测（exit 0 探针），选第一个存在的 shell
  let shell: string | null = null;
  for (const cand of candidates) {
    if (await probeShellExists(container, cand)) {
      shell = cand;
      break;
    }
  }
  if (!shell) {
    throw new Error("容器内没有可用的 shell（/bin/bash、/bin/sh、/bin/ash 均不存在，可能基于 distroless 镜像）");
  }

  const exec = await withTimeout(
    container.exec({
      Cmd: [shell],
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      Tty: true,
      User: "root",
    }),
    5000
  );

  const stream = await withTimeout(
    new Promise((resolve, reject) => {
      exec.start(
        { hijack: true, stdin: true, Tty: true },
        (err: any, s: any) => {
          if (err) reject(err);
          else resolve(s);
        }
      );
    }),
    10000
  );

  return {
    stream,
    execId: exec.id,
    cleanup: () => {
      try { (stream as any)?.destroy?.(); } catch { /* ignore */ }
      try { (exec as any)?.abort?.(); } catch { /* ignore */ }
    },
  };
}

/**
 * 调整 exec 终端大小
 */
export async function resizeContainerTerminal(
  engine: DockerEngine,
  containerId: string,
  execId: string,
  w: number,
  h: number
): Promise<void> {
  const docker = getDocker(engine);
  const exec = docker.getExec(execId);
  await withTimeout(
    new Promise((resolve, reject) => {
      exec.resize({ h, w }, (err: any) => {
        if (err) reject(err);
        else resolve(undefined);
      });
    }),
    5000
  );
}

/* ==================== 镜像版本检查（更新调度器用） ==================== */

/** 单个镜像的更新检查结果 */
export interface ImageUpdateDetail {
  engineId: string;
  image: string;       // repo:tag（用于自动拉取）
  refs?: string[];     // 该 digest 上的全部 repo:tag（多 tag 镜像逐行匹配用）
  hasUpdate: boolean;
  currentSha: string;  // 本地 RepoDigest 的 sha256
  latestSha: string;   // 远程 registry manifest digest 的 sha256
}

export interface ImageUpdateSummary {
  engineId: string;
  checked: number;
  updates: number;
  details: ImageUpdateDetail[];
}

/**
 * 解析镜像引用，返回 registry / repo / tag。
 * 支持：nginx、library/nginx、user/repo:v1、registry.example.com:5000/foo/bar:tag、quay.io/foo/bar。
 */
function parseImageRef(ref: string): { registry: string; repo: string; tag: string } {
  let registry = "docker.io";
  let rest = ref;
  const slashIdx = ref.indexOf("/");
  if (slashIdx >= 0) {
    const firstSeg = ref.slice(0, slashIdx);
    // 含 '.' 或 ':' 或 localhost 视为 registry 主机
    if (firstSeg.includes(".") || firstSeg.includes(":") || firstSeg === "localhost") {
      registry = firstSeg;
      rest = ref.slice(slashIdx + 1);
    }
  }
  // tag：最后一个 ':'（且仅当其后不含 '/'）
  let tag = "latest";
  const lastColon = rest.lastIndexOf(":");
  const lastSlash = rest.lastIndexOf("/");
  if (lastColon > lastSlash) {
    tag = rest.slice(lastColon + 1);
    rest = rest.slice(0, lastColon);
  }
  let repo = rest;
  // docker.io 官方镜像（单段）补全 library/
  if (registry === "docker.io" && !repo.includes("/")) {
    repo = `library/${repo}`;
  }
  return { registry, repo, tag };
}

/**
 * 从 RepoDigests 项（如 registry/name@sha256:xxx）解析出 registry / repo（不含 tag / digest）。
 */
function parseDigestRef(full: string): { registry: string; repo: string } {
  const namePart = full.split("@")[0];
  let registry = "docker.io";
  const slashIdx = namePart.indexOf("/");
  if (slashIdx >= 0) {
    const firstSeg = namePart.slice(0, slashIdx);
    if (firstSeg.includes(".") || firstSeg.includes(":") || firstSeg === "localhost") {
      registry = firstSeg;
      return { registry, repo: namePart.slice(slashIdx + 1) };
    }
  }
  // 无 registry 前缀：docker.io，单段补 library/
  const repo = namePart.includes("/") ? namePart : `library/${namePart}`;
  return { registry: "docker.io", repo };
}

/**
 * 抓取远程镜像 manifest 的 digest（sha256）。
 * - Docker Hub：先取匿名 token 再拉 manifest。
 * - 其他 registry：匿名尝试，遇 401 时按 WWW-Authenticate 取 token 重试，失败则跳过。
 * 网络不可达 / 超时 / 401 无法解决时返回 ""（调用方跳过该镜像）。
 */
async function fetchRemoteDigest(registry: string, repo: string, tag: string): Promise<string> {
  const accept = "application/vnd.docker.distribution.manifest.v2+json";
  const tryGet = async (authHeader?: string): Promise<{ status: number; digest?: string; auth?: string }> => {
    const headers: Record<string, string> = { Accept: accept };
    if (authHeader) headers["Authorization"] = authHeader;
    try {
      const res = await withTimeout(
        fetch(`https://${registry}/v2/${repo}/manifests/${tag}`, { headers, redirect: "follow" }),
        8000
      );
      const digest = res.headers.get("docker-content-digest")?.replace("sha256:", "") || "";
      const auth = res.headers.get("www-authenticate") || undefined;
      return { status: res.status, digest, auth };
    } catch {
      return { status: 0 };
    }
  };

  if (registry === "docker.io") {
    try {
      const tokenRes = await withTimeout(
        fetch(`https://auth.docker.io/token?service=registry.docker.io&scope=repository:${repo}:pull`, { redirect: "follow" }),
        8000
      );
      const token = (await tokenRes.json())?.token || "";
      const r = await tryGet(token ? `Bearer ${token}` : undefined);
      return r.digest || "";
    } catch {
      return "";
    }
  }

  // 其他 registry：匿名优先
  const first = await tryGet();
  if (first.digest) return first.digest;
  if (first.status === 401 && first.auth) {
    // 解析 WWW-Authenticate: Bearer realm="...",service="...",scope="..."
    const m = first.auth.match(/Bearer\s+realm="([^"]+)"(?:,\s*service="([^"]*)")?(?:,\s*scope="([^"]*)")?/i);
    if (m) {
      const realm = m[1];
      const q = new URLSearchParams();
      if (m[2]) q.set("service", m[2]);
      if (m[3]) q.set("scope", m[3]);
      try {
        const tokenRes = await withTimeout(fetch(`${realm}?${q.toString()}`, { redirect: "follow" }), 8000);
        const token = (await tokenRes.json())?.token || "";
        const r = await tryGet(token ? `Bearer ${token}` : undefined);
        return r.digest || "";
      } catch {
        return "";
      }
    }
  }
  return "";
}

/**
 * 检查某引擎全部镜像的版本更新（基于 RepoDigest 与远程 registry manifest digest 比较）。
 * 仅检查从 registry 拉取的镜像（含 RepoDigests）；本地构建镜像跳过。
 * 多 tag 指向同一 digest 的去重，避免重复请求。
 * `onlyRef` 传入 repo:tag 时只检查该镜像（镜像管理页单条「检查更新」）。
 */
export async function checkAllImageUpdates(engine: DockerEngine, onlyRef?: string): Promise<ImageUpdateSummary> {
  const docker = getDocker(engine);
  const images = await withTimeout(docker.listImages(), 10000);
  const details: ImageUpdateDetail[] = [];
  const seen = new Set<string>(); // 按 RepoDigests[0] 去重
  let checked = 0;
  let updates = 0;

  for (const img of images) {
    const repoDigests: string[] = img.RepoDigests || [];
    const repoTags: string[] = img.RepoTags || [];
    if (repoDigests.length === 0 || repoTags.length === 0) continue; // 本地构建，无 registry digest
    if (onlyRef && !repoTags.includes(onlyRef)) continue; // 单镜像检查：跳过其余镜像
    const digestKey = repoDigests[0];
    if (seen.has(digestKey)) continue;
    seen.add(digestKey);

    const localSha = digestKey.split("@")[1]?.replace("sha256:", "") || "";
    const { registry, repo } = parseDigestRef(digestKey);
    const ref = repoTags[0]; // repo:tag
    const { tag } = parseImageRef(ref);

    try {
      const latestSha = await fetchRemoteDigest(registry, repo, tag);
      const hasUpdate = !!latestSha && latestSha !== localSha;
      checked++;
      if (hasUpdate) updates++;
      details.push({ engineId: engine.id, image: ref, refs: repoTags, hasUpdate, currentSha: localSha, latestSha });
    } catch {
      // 单镜像网络异常不影响整体
    }
  }

  return { engineId: engine.id, checked, updates, details };
}
