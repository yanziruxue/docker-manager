/**
 * 导航页壁纸库（v1.53.18）—— 壁纸文件夹本地轮播 + 设置中心「图像管理」。
 *
 * 目录语义与图标库一致（复用 custom-icons 的 resolveCustomIconDir 校验）：
 * - 默认 <data>/壁纸（paths.ts 启动即建、沙箱白名单内天然可写，EROFS 默认安全）；
 * - 支持绑定运行本服务机器上的**绝对路径**（nav-page-settings.json → wallpaperDir，空 = 默认）。
 *
 * 轮播设计：**绑定目录即播放列表**（不落盘显式清单）——目录内全部合格图片按
 * 修改时间倒序为顺序播放序；「随机」由前端运行时抽取。删图/传图即时生效。
 *
 * 安全边界：绝对路径 + 拒绝 .. + realpath 落在绑定目录内 + 单段文件名 +
 * 扩展名白名单 + 20MB 上限；上传/删除为仅有的写操作（可写探测 + EROFS 人话提示）。
 */
import fs from "node:fs";
import path from "node:path";
import { probeIconDirWritable, resolveCustomIconDir } from "./custom-icons.js";

/** 壁纸扩展名白名单（照片向：不做 svg/ico） */
export const WALLPAPER_FILE_RE = /\.(png|jpe?g|gif|webp|bmp|avif)$/i;
/** 单张壁纸体积上限（20MB，与 nav-assets 背景上传一致） */
export const WALLPAPER_MAX_BYTES = 20 * 1024 * 1024;

export interface WallpaperEntry {
  /** 原始文件名 */
  name: string;
  /** 同源取图 URL */
  url: string;
  /** 字节大小 */
  sizeBytes: number;
  /** 修改时间 ms（顺序轮播按此倒序 = 新图优先） */
  mtimeMs: number;
}

/** 内容类型映射（取图响应头用） */
const WALLPAPER_CT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".avif": "image/avif",
};

/** 按扩展名取 Content-Type（白名单外返回空串） */
export function wallpaperContentType(ext: string): string {
  return WALLPAPER_CT[ext.toLowerCase()] || "";
}

/**
 * 解析壁纸绑定目录：入参为空回落默认目录（两者都过同一套校验）。
 * 复用 resolveCustomIconDir：绝对路径 + 拒绝 .. + realpath + 目录 + 可读探测。
 */
export function resolveWallpaperDir(raw: unknown, defaultDir: string): { dir: string; error: string } {
  const p = String(raw ?? "").trim();
  return resolveCustomIconDir(p || defaultDir);
}

/** 枚举目录内的壁纸（普通文件 + 白名单 + 20MB 内 + 可读），按修改时间倒序 */
export function listWallpaperEntries(dir: string): WallpaperEntry[] {
  if (!dir) return [];
  const out: WallpaperEntry[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isFile() || !WALLPAPER_FILE_RE.test(ent.name)) continue;
    const full = path.join(dir, ent.name);
    let st: fs.Stats;
    try {
      st = fs.statSync(full);
    } catch {
      continue;
    }
    if (st.size <= 0 || st.size > WALLPAPER_MAX_BYTES) continue;
    try {
      fs.accessSync(full, fs.constants.R_OK);
    } catch {
      continue;
    }
    out.push({
      name: ent.name,
      url: `/api/nav-wallpapers/${encodeURIComponent(ent.name)}`,
      sizeBytes: st.size,
      mtimeMs: st.mtimeMs,
    });
  }
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name, "zh"));
}

/** 文件名净化：保留中文/字母/数字，剔除路径分隔符与控制字符（与图标库同规则） */
export function wallpaperFilename(rawName: string, fallbackExt: string): string {
  const base =
    String(rawName || "")
      .trim()
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
      .replace(/^\.+/, "")
      .slice(0, 80) || "wallpaper";
  const ext = WALLPAPER_FILE_RE.test(base) ? "" : fallbackExt;
  return `${base}${ext}`.slice(-100);
}

/** 重名不覆盖：a.png → a-2.png（轮播目录内多壁纸共存） */
export function dedupeWallpaperFile(dir: string, name: string): string {
  if (!fs.existsSync(path.join(dir, name))) return name;
  const ext = path.extname(name);
  const stem = name.slice(0, -ext.length);
  for (let i = 2; i < 1000; i++) {
    const c = `${stem}-${i}${ext}`;
    if (!fs.existsSync(path.join(dir, c))) return c;
  }
  return `${stem}-${Date.now()}${ext}`;
}

/** 由 Content-Type 推断扩展名（白名单外返回空串 → 调用方报错） */
export function wallpaperExtFromContentType(contentType: string): string {
  for (const [ext, ct] of Object.entries(WALLPAPER_CT)) {
    if (ct === contentType) return ext;
  }
  return "";
}

/**
 * 壁纸写入统一收口（上传共用）：可写探测 → 防穿越 → 写入（EROFS 等给中文提示）。
 * 与图标库 writeIconFile 同规则；壁纸目录独立成文件故不改动 custom-icons.ts 不变量。
 */
export function writeWallpaperFile(dir: string, file: string, buf: Buffer): { url: string; file: string } {
  const w = probeIconDirWritable(dir);
  if (!w.writable) {
    throw new Error(`${w.error}；请将该目录改为读写挂载，或在设置中心换一个可写的壁纸目录`);
  }
  const real = fs.realpathSync(dir);
  if (!path.resolve(real, file).startsWith(real + path.sep)) throw new Error("壁纸目录异常");
  try {
    fs.writeFileSync(path.join(real, file), buf);
  } catch (e: any) {
    const code = String(e?.code || "");
    if (code === "EROFS") throw new Error(`写入失败：目录是只读挂载（EROFS），请换一个可写的壁纸目录`);
    throw e;
  }
  return { url: `/api/nav-wallpapers/${encodeURIComponent(file)}`, file };
}

/**
 * 取图/删除请求的路径校验，返回可安全操作的文件绝对路径。
 * 拒绝：路径穿越、子目录、非白名单扩展名、符号链接指向目录外、超体积文件。
 */
export function resolveWallpaperFile(dir: string, rawFile: unknown): { file: string; error: string } {
  const raw = String(rawFile ?? "");
  const base = path.basename(raw);
  if (!raw || base !== raw || base.includes("/") || base.includes("\\") || !WALLPAPER_FILE_RE.test(base)) {
    return { file: "", error: "非法壁纸文件名" };
  }
  if (!dir) return { file: "", error: "未绑定壁纸目录" };
  try {
    const real = fs.realpathSync(path.join(dir, base));
    const prefix = dir.endsWith(path.sep) ? dir : dir + path.sep;
    // realpath 必须落在绑定目录内（防符号链接越界）；大小写归一避免 Windows 盘符差异误判
    if (!real.toLowerCase().startsWith(prefix.toLowerCase())) {
      return { file: "", error: "壁纸文件越界" };
    }
    const st = fs.statSync(real);
    if (!st.isFile() || st.size > WALLPAPER_MAX_BYTES) return { file: "", error: "壁纸文件不可用" };
    return { file: real, error: "" };
  } catch {
    return { file: "", error: "壁纸文件不存在" };
  }
}
