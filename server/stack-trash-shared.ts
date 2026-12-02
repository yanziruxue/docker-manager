/**
 * 堆栈回收站纯函数（v1.53.15）——零依赖模块。
 * 从 stack-trash.ts 拆出，供门禁 esbuild 真实执行
 * （stack-trash.ts 主模块依赖 docker.ts → ssh2 原生链，无法打包）。
 */

/** 条目内 meta 文件名 */
export const TRASH_META_FILE = ".trash-meta.json";
/** SSH 引擎远端回收站固定锚（$HOME 下） */
export const SSH_TRASH_DIR = "$HOME/.dsm-stack-trash";

/**
 * 条目名编解码：`<name>__<yyyyMMddHHmmss>` → { name, timestamp }；不匹配返回 null。
 * 堆栈名可含下划线/横线（compose project 名规范），用「最后一段 14 位数字」语义解析。
 */
export function parseTrashEntry(entry: string): { name: string; timestamp: string } | null {
  const m = /^(.+)__(\d{14})$/.exec(entry);
  if (!m) return null;
  return { name: m[1], timestamp: m[2] };
}

/** 反向：堆栈名 + 时间戳 → 条目名 */
export function encodeTrashEntry(name: string, timestamp: string): string {
  return `${name}__${timestamp}`;
}

/** 时间戳 yyyyMMddHHmmss → 本地时间字符串（展示用），非法返回原样 */
export function formatTrashTimestamp(ts: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(ts);
  if (!m) return ts;
  return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}`;
}

/** 引擎是否支持回收站（socket/ssh 支持；tcp 无文件通道，维持旧删除行为） */
export function trashSupported(engine: { connectionType: string }): boolean {
  return engine.connectionType === "socket" || engine.connectionType === "ssh";
}
