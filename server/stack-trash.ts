/**
 * 堆栈回收站（v1.53.15）。
 *
 * 删除堆栈不再直接 rmSync，而是把堆栈目录整体移入回收站（rename/mv，原子操作，不复制数据）：
 *   - 本地引擎（socket/tcp）：`COMPOSE_DIR/.trash/<name>__<yyyyMMddHHmmss>/`
 *   - SSH 引擎：远端固定锚 `$HOME/.dsm-stack-trash/<name>__<yyyyMMddHHmmss>/`
 *     （远端堆栈目录散落在各 working_dir，无统一根，故用固定锚；跨目录恢复靠 meta）
 * 每个条目目录内写 `.trash-meta.json`（name / originalPath / deletedAt），恢复时精确移回原路径。
 *
 * 前置语义（用户拍板）：堆栈仍有运行中容器时拒绝删除，提示先关闭（down）；因此回收站内
 * 堆栈无运行容器，恢复 = 纯目录移动，无 orphan 风险。容器/网络清理仍由 removeStack 的
 * compose down 完成（在移入回收站之前执行）。
 *
 * tcp 引擎无 SSH 凭据、无本地文件语义，不支持回收站（维持原删除行为）。
 *
 * 依赖说明：执行通道复用 docker.ts 的 run / sshExec（含 SSH 认证与临时私钥处理）；
 * 两个模块互为 function 声明引用（提升可用），无顶层常量环。
 */
import fs from "node:fs";
import path from "node:path";
import pathPosix from "node:path/posix";
import type { DockerEngine } from "./engines.js";
import { COMPOSE_DIR } from "./paths.js";
import { run, sshExec } from "./docker.js";
import {
  TRASH_META_FILE,
  SSH_TRASH_DIR,
  parseTrashEntry,
  encodeTrashEntry,
  formatTrashTimestamp,
  trashSupported,
} from "./stack-trash-shared.js";

export { parseTrashEntry, encodeTrashEntry, formatTrashTimestamp, trashSupported, SSH_TRASH_DIR };

/** SSH 远端命令单引号转义（与 docker.ts readStackFile 同模式） */
function shq(p: string): string {
  return `'${p.replace(/'/g, `'\\''`)}'`;
}

/** 本地引擎回收站目录 */
function localTrashDir(): string {
  return path.join(COMPOSE_DIR, ".trash");
}

interface TrashMeta {
  name: string;
  originalPath: string;
  deletedAt: string;
}

interface TrashFs {
  /** 目录内条目名列表（含非本功能创建的杂散项，由调用方按条目名规则过滤） */
  listEntries(): string[];
  /** 路径是否存在（目录或文件） */
  exists(p: string): boolean;
  rename(a: string, b: string): void;
  rmRf(p: string): void;
  readMeta(entry: string): TrashMeta | null;
  writeMeta(entry: string, meta: TrashMeta): void;
}

function localFs(trashDir: string): TrashFs {
  return {
    listEntries() {
      if (!fs.existsSync(trashDir)) return [];
      return fs.readdirSync(trashDir).filter((e) => e !== TRASH_META_FILE);
    },
    exists(p) { return fs.existsSync(p); },
    rename(a, b) { fs.renameSync(a, b); },
    rmRf(p) { fs.rmSync(p, { recursive: true, force: true }); },
    readMeta(entry) {
      try {
        const raw = fs.readFileSync(path.join(trashDir, entry, TRASH_META_FILE), "utf-8");
        return JSON.parse(raw);
      } catch { return null; }
    },
    writeMeta(entry, meta) {
      fs.writeFileSync(path.join(trashDir, entry, TRASH_META_FILE), JSON.stringify(meta, null, 2), "utf-8");
    },
  };
}

function sshFs(engine: DockerEngine): TrashFs {
  return {
    listEntries() {
      const out = sshExec(engine, `ls -1A ${SSH_TRASH_DIR} 2>/dev/null || true`).trim();
      return out ? out.split("\n").filter(Boolean) : [];
    },
    exists(p) {
      return sshExec(engine, `test -e ${shq(p)} && echo Y || echo N`).trim() === "Y";
    },
    rename(a, b) { sshExec(engine, `mv ${shq(a)} ${shq(b)}`, { timeout: 30000 }); },
    rmRf(p) { sshExec(engine, `rm -rf ${shq(p)}`, { timeout: 60000 }); },
    readMeta(entry) {
      try {
        const raw = sshExec(engine, `cat ${shq(pathPosix.join(SSH_TRASH_DIR, entry, TRASH_META_FILE))} 2>/dev/null || true`);
        return raw.trim() ? JSON.parse(raw) : null;
      } catch { return null; }
    },
    writeMeta(entry, meta) {
      // 与 docker.ts sshWriteFile 同款 heredoc，避免引号转义问题
      const p = pathPosix.join(SSH_TRASH_DIR, entry, TRASH_META_FILE);
      const escaped = p.replace(/'/g, `'\\''`);
      const heredoc = `cat > '${escaped}' << '__DSM_EOF__'\n${JSON.stringify(meta, null, 2)}\n__DSM_EOF__`;
      sshExec(engine, heredoc, { timeout: 15000 });
    },
  };
}

/** 取引擎对应的回收站文件操作通道 */
function trashFs(engine: DockerEngine): TrashFs {
  return engine.connectionType === "ssh" ? sshFs(engine) : localFs(localTrashDir());
}

/** 条目完整路径（SSH 用远端锚，本地用 COMPOSE_DIR/.trash） */
function entryPath(engine: DockerEngine, entry: string): string {
  return engine.connectionType === "ssh"
    ? pathPosix.join(SSH_TRASH_DIR, entry)
    : path.join(localTrashDir(), entry);
}

/** 回收站条目（API 返回形态） */
export interface TrashEntry {
  /** 条目目录名（<name>__<ts>） */
  entry: string;
  /** 原堆栈名 */
  name: string;
  /** 删除时间（本地时间字符串，展示用） */
  deletedAt: string;
  /** meta 是否完整（缺失时恢复将回退默认位置） */
  hasMeta: boolean;
}

/** 列出回收站条目（按删除时间倒序） */
export function listTrashEntries(engine: DockerEngine): TrashEntry[] {
  if (!trashSupported(engine)) return [];
  const f = trashFs(engine);
  const entries: TrashEntry[] = [];
  for (const e of f.listEntries()) {
    const parsed = parseTrashEntry(e);
    if (!parsed) continue;
    const meta = f.readMeta(e);
    entries.push({
      entry: e,
      name: meta?.name || parsed.name,
      deletedAt: formatTrashTimestamp(parsed.timestamp),
      hasMeta: !!meta?.originalPath,
    });
  }
  entries.sort((a, b) => (a.entry < b.entry ? 1 : -1));
  return entries;
}

/**
 * 把堆栈目录移入回收站（removeStack 在 compose down 之后调用）。
 * 返回给用户看的输出文本。目录不存在时静默跳过（与旧 removeFiles 行为一致）。
 * 失败时返回诊断信息，堆栈目录保留原位（不静默吞掉数据）。
 */
export function moveToTrash(engine: DockerEngine, stackName: string, stackDir: string): string {
  const f = trashFs(engine);
  try {
    if (!f.exists(stackDir)) return "堆栈目录不存在，跳过移入回收站";
    if (engine.connectionType === "socket" || engine.connectionType === "tcp") {
      fs.mkdirSync(localTrashDir(), { recursive: true });
    } else {
      sshExec(engine, `mkdir -p ${SSH_TRASH_DIR}`);
    }
    const ts = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${ts.getFullYear()}${pad(ts.getMonth() + 1)}${pad(ts.getDate())}${pad(ts.getHours())}${pad(ts.getMinutes())}${pad(ts.getSeconds())}`;
    let entry = encodeTrashEntry(stackName, stamp);
    // 同一秒重复删除防撞：时间戳后追加 02/03/…直到不冲突（追加后仍满足 __<数字> 解析规则）
    for (let i = 2; f.exists(entryPath(engine, entry)) && i < 100; i++) {
      entry = encodeTrashEntry(stackName, `${stamp}${String(i).padStart(2, "0")}`);
    }
    const dest = entryPath(engine, entry);
    f.rename(stackDir, dest);
    f.writeMeta(entry, { name: stackName, originalPath: stackDir, deletedAt: new Date().toISOString() });
    return `已移入回收站：${entry}`;
  } catch (e: any) {
    return `移入回收站失败：${(e as Error).message || e}（堆栈目录保留在原位：${stackDir}）`;
  }
}

/**
 * 恢复回收站条目到原路径。
 * 冲突（原路径已存在）抛错，由路由层返回提示，前端引导用户处理同名堆栈后再恢复。
 */
export function restoreTrashEntry(engine: DockerEngine, entry: string): string {
  const parsed = parseTrashEntry(entry);
  if (!parsed) throw new Error(`回收站条目名非法：${entry}`);
  const f = trashFs(engine);
  const meta = f.readMeta(entry);
  // meta 缺失回退：本地引擎恢复到 COMPOSE_DIR/<name>；SSH 引擎无锚，要求 meta
  const dest = engine.connectionType === "ssh"
    ? (meta?.originalPath || "")
    : (meta?.originalPath || path.join(COMPOSE_DIR, parsed.name));
  if (!dest) throw new Error("回收站条目缺少元数据（originalPath），无法确定恢复位置");
  if (f.exists(dest)) throw new Error(`恢复目标已存在：${dest}（已存在同名堆栈，请先处理后再恢复）`);
  const src = entryPath(engine, entry);
  if (!f.exists(src)) throw new Error(`回收站条目不存在：${entry}`);
  f.rename(src, dest);
  return `已恢复到：${dest}`;
}

/** 彻底删除单个回收站条目（rm -rf，不可恢复；前端二次确认） */
export function removeTrashEntry(engine: DockerEngine, entry: string): string {
  const parsed = parseTrashEntry(entry);
  if (!parsed) throw new Error(`回收站条目名非法：${entry}`);
  const f = trashFs(engine);
  const target = entryPath(engine, entry);
  if (!f.exists(target)) throw new Error(`回收站条目不存在：${entry}`);
  f.rmRf(target);
  return `已彻底删除：${entry}`;
}

/** 清空回收站（rm -rf 全部条目，不可恢复；前端二次确认） */
export function emptyTrash(engine: DockerEngine): string {
  const f = trashFs(engine);
  const entries = f.listEntries().filter((e) => parseTrashEntry(e) !== null);
  if (!entries.length) return "回收站已为空";
  for (const e of entries) {
    f.rmRf(entryPath(engine, e));
  }
  return `已清空回收站（${entries.length} 项）`;
}

/**
 * 统计堆栈运行中容器数（删除到回收站的前置检查；>0 时拒绝删除并提示先 down）。
 * 本地 socket/tcp 走 docker CLI；SSH 引擎远端执行 docker CLI。
 * docker 不可达时不阻断删除（与 compose down 失败不阻断同策略）。
 */
export function countRunningStackContainers(engine: DockerEngine, stackName: string): number {
  try {
    const out = engine.connectionType === "ssh"
      ? sshExec(engine, `docker ps -q --filter 'label=com.docker.compose.project=${stackName}' --filter 'status=running'`)
      : run("docker", ["ps", "-q", "--filter", `label=com.docker.compose.project=${stackName}`, "--filter", "status=running"]);
    return out.split("\n").filter((l) => l.trim()).length;
  } catch {
    return 0;
  }
}
