import type { DockerImage } from "./types";

/**
 * 镜像按 digest（sha256）分组展示的数据模型（v1.53.10）。
 * daemon 的 RepoTags 可能让同一镜像 ID 对应多个 tag（如 latest + 若干 sha-xxx），
 * transformImages 按 RepoTags 拆行 ⇒ 列表出现多行。分组后默认只显示代表行，展开可见全部。
 */
export interface ImageDigestGroup {
  /** 分组键：完整 sha256（前缀 `sha:`）；无 sha256 的悬空镜像用 `solo:` 独立成组 */
  key: string;
  /** 收起时显示的代表行：优先 latest，否则仓库名:标签字典序最小 */
  representative: DockerImage;
  /** 组内全部行，保持传入（已排序）顺序 */
  images: DockerImage[];
  /** 除代表行外的行，展开时显示 */
  hidden: DockerImage[];
}

/** 选代表行：优先 latest，否则按 `repository:tag` 字典序最小（稳定、可预期） */
function chooseRepresentative(images: DockerImage[]): DockerImage {
  const latest = images.find((img) => img.tag === "latest");
  if (latest) return latest;
  return images.reduce((best, cur) => {
    const a = `${cur.repository}:${cur.tag}`;
    const b = `${best.repository}:${best.tag}`;
    return a < b ? cur : best;
  }, images[0]);
}

/**
 * 按 digest 把镜像行分组。
 * - 同一 sha256（完整）合并为一组，组间顺序 = 组内首次出现顺序（沿用已排序的 filtered）；
 * - 无 sha256 的悬空镜像各自独立成组，避免误合并；
 * - 代表行优先 latest，其余进 hidden。
 * 纯函数、无 React/网络依赖，门禁可直接真实执行。
 */
export function groupImagesByDigest(images: DockerImage[]): ImageDigestGroup[] {
  const buckets = new Map<string, DockerImage[]>();
  const order: string[] = [];
  images.forEach((img, index) => {
    const key = img.sha256
      ? `sha:${img.sha256}`
      : `solo:${index}:${img.id}:${img.repository}:${img.tag}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = [];
      buckets.set(key, bucket);
      order.push(key);
    }
    bucket.push(img);
  });
  return order.map((key) => {
    const list = buckets.get(key)!;
    const representative = chooseRepresentative(list);
    const hidden = list.filter((img) => img !== representative);
    return { key, representative, images: list, hidden };
  });
}
