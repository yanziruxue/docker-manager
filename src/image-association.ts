import type { DockerImage } from "./types";
import { stripLibraryPrefix, stripRegistryHost } from "./transforms";

/**
 * 镜像 ↔ 容器「关联」精确判定（v1.53.11）。
 *
 * 背景：旧逻辑 `c.image.includes(img.repository)` 只比仓库名、不比 tag，导致同一仓库下
 * 升级前后的所有 tag（如 xxx:1.1.1 与 xxx:1.2.1）都被标成「被关联」，实际容器只跑其中一个 digest。
 *
 * 判定口径（优先级从高到低）：
 *   ① ID/digest：容器 imageId（去 sha256: 前缀）与镜像完整 sha256 / 12 位短 id 前缀匹配 → 命中。
 *      这是最可靠的信号，天然只命中容器实际运行的那个 digest；一旦容器带 imageId 且能解析，
 *      名称兜底不得越权反转结论（多 tag 同 digest 时兄弟 tag 也命中属预期：同一份镜像多个名字）。
 *   ② 名称精确：把容器 image 与 `img.repository:tag` 都规范化（剥 registry/library 前缀、空 tag 补
 *      latest）后精确相等 → 命中。仅在容器无 imageId 或 imageId 无法与任何镜像对应时作为兜底。
 *
 * 纯函数、无 React/网络依赖，门禁可直接真实执行。
 */

/** 把镜像引用规范化为可比对的 `仓库:标签`：剥 registry 与 library 前缀，空/无 tag 补 latest */
export function normalizeImageRef(ref: string): string {
  const raw = (ref || "").trim();
  if (!raw || raw === "<none>:<none>" || raw === "<none>") return "";
  // 从右侧最后一个冒号切 tag；但 `host:5000/repo` 这种 registry 端口冒号不能当 tag 分隔
  const slash = raw.lastIndexOf("/");
  const colon = raw.lastIndexOf(":");
  const hasTag = colon > slash && colon > 0;
  const repo = hasTag ? raw.slice(0, colon) : raw;
  const tag = hasTag ? raw.slice(colon + 1) : "latest";
  if (!repo || repo === "<none>") return "";
  return `${stripLibraryPrefix(stripRegistryHost(repo))}:${tag || "latest"}`;
}

/** 容器 imageId 是否与镜像 digest 对应（去 sha256: 前缀后做前缀匹配，兼容 12 位短 id） */
function imageIdMatches(imageId: string | undefined, img: DockerImage): boolean {
  if (!imageId) return false;
  const raw = imageId.replace(/^sha256:/, "").toLowerCase();
  if (!raw) return false;
  // 完整 sha256 匹配，或镜像短 id（12 位）匹配容器 imageId 前缀
  if (img.sha256 && img.sha256.toLowerCase() === raw) return true;
  if (img.id && raw.startsWith(img.id.toLowerCase())) return true;
  return false;
}

/**
 * 判定容器 c 是否真正关联到镜像 img。
 * 先算 digest 命中；若有任一镜像能被该容器 imageId 命中，则容器带可靠 digest，
 * 此时名称兜底只允许「同 digest 的兄弟 tag」（由调用方按 img 逐个判断，此处 name 仅对无 imageId 容器生效）。
 * 为了保持纯函数无全局状态，采用：digest 命中 OR（容器无 imageId 且名称精确相等）。
 */
export function containerMatchesImage(
  c: { image?: string; imageId?: string },
  img: DockerImage,
): boolean {
  // ① digest 命中（最可靠，直接区分升级前后不同 digest）
  if (imageIdMatches(c.imageId, img)) return true;
  // ② 名称兜底：仅当容器没有可解析的 imageId 时才启用，避免旧 tag 名称越权命中
  if (c.imageId && c.imageId.replace(/^sha256:/, "").length > 0) return false;
  const containerRef = normalizeImageRef(c.image || "");
  const imageRef = normalizeImageRef(`${img.repository}:${img.tag}`);
  return !!containerRef && containerRef === imageRef;
}
