import fs from "node:fs";
import { configPath } from "./paths.js";

/**
 * 导航分组独立持久化（v1.51.2，label 分支解耦）。
 *
 * 设计原则（用户铁律）：导航页的配置与设置全部收口在本页自己的管理页里，
 * 与 main 主支的 `settings.json` / `SystemSettings` 完全分离——label 分支只作为 main 主支的功能扩展，
 * 不得污染 main 核心逻辑与落盘 schema。因此本模块拥有**独立文件** + **独立路由** + **独立客户端 API**，
 * 永不借道 `/api/settings` 与 `SystemSettings`。
 *
 * v1.52.0 结构升级为三级：分区(zones) → 分组(groups) → 应用(apps)。
 * 文件形状由 `{ groups: [...] }` 升级为 `{ zones: [...] }`，并保留向后兼容迁移：
 * 旧版 `{ groups }` 自动包裹进一个默认分区「默认分区」，已配置的导航不丢失。
 * v1.52.9 不变量：每个分区至少存在一个分组；空组分区归一化时自动补一个与分区同名的默认分组。
 */

const NAV_GROUPS_FILE = configPath("nav-groups.json");
const SETTINGS_FILE = configPath("settings.json");

/** v1.51.9 分组外观枚举白名单（参照 FlatNas）；非法值一律回落默认，避免前端注入任意字符串 */
const CARD_STYLES = ["solid", "glass", "flat", "outline", "transparent"] as const;
const ICON_SHAPES = [
  "rounded", "circle", "square", "leaf", "diamond",
  "pentagon", "hexagon", "octagon", "none", "hidden",
] as const;

const str = (x: unknown, cap: number): string => String(x ?? "").trim().slice(0, cap);
const genId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** 数值钳制：非有限数或越界回落默认 */
const num = (x: unknown, min: number, max: number, dflt: number): number => {
  const n = typeof x === "number" && isFinite(x) ? x : NaN;
  if (isNaN(n)) return dflt;
  return Math.min(max, Math.max(min, Math.round(n)));
};
/** 枚举白名单：只接受合法值，其余回落默认（含旧数据缺字段） */
const pick = <T extends string>(x: unknown, allowed: readonly T[], dflt: T): T => {
  const s = String(x ?? "");
  return allowed.includes(s as T) ? (s as T) : dflt;
};
/** 备链数组钳制 */
const backups = (raw: unknown, cap: number, each: number): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 10).map((x) => str(x, each)).filter(Boolean).slice(0, cap);
};

/** 网格坐标（v1.54.0 整数格；v1.57.0 x/w 支持半格步进 0.5）：四值齐备且 x/y 非负才有效，否则 undefined */
function pickGrid(raw: unknown): { x: number; y: number; w: number; h: number } | undefined {
  const g = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!g) return undefined;
  // 半格解析：0.5 步进吸附 + 范围钳制；y/h 仍为整数格
  const half = (v: unknown, max: number): number => {
    const n = typeof v === "number" && isFinite(v) ? v : NaN;
    if (isNaN(n)) return -1;
    const r = Math.round(n * 2) / 2;
    return r < 0 || r > max ? -1 : r;
  };
  const x = half(g.x, 999);
  const y = num(g.y, 0, 999, -1);
  const w = half(g.w, 12);
  const h = num(g.h, 1, 99, -1);
  if (x < 0 || y < 0 || w < 0.5 || h < 1) return undefined;
  return { x, y, w, h };
}

/** 卡片背景三件套（v1.54.0/1.55.0，卡片级与组级共用）：bgImage/bgBlur/bgMask */
function pickCardBg(src: Record<string, unknown>): { bgImage?: string; bgBlur?: number; bgMask?: number } {
  const out: { bgImage?: string; bgBlur?: number; bgMask?: number } = {};
  const img = str(src.bgImage, 2000);
  if (img) out.bgImage = img;
  const blur = num(src.bgBlur, 0, 40, 0);
  if (blur > 0) out.bgBlur = blur;
  const mask = num(src.bgMask, 0, 90, 0);
  if (mask > 0) out.bgMask = mask;
  return out;
}

/** 归一化单个分组（v1.52.3 起分组为纯分类容器；v1.54.0 卡片带 grid/embed/背景；v1.55.0 组级标题色/自动隐藏/组级背景） */
function normalizeNavGroup(g: any): Record<string, unknown> | null {
  if (!g || typeof g !== "object") return null;
  const name = str(g.name, 40);
  if (!name) return null;
  const rawApps = Array.isArray(g.apps) ? g.apps : [];
  const apps = rawApps.slice(0, 200).map((a: any) => {
    const an = (!a || typeof a !== "object") ? {} : a;
    return {
      id: str(an.id, 40) || genId(),
      name: str(an.name, 60) || "未命名",
      icon: str(an.icon, 300),
      iconColor: str(an.iconColor, 32),
      url: str(an.url, 500),
      lanUrl: str(an.lanUrl, 300),
      remark: str(an.remark, 200),
      description: str(an.description, 200),
      // v1.51.7：类型 + 卡片增强字段（全部可选，缺省回落）
      kind: an.kind === "ext" ? "ext" : "self",
      titleColor: str(an.titleColor, 32),
      urlBackups: backups(an.urlBackups, 10, 500),
      lanBackups: backups(an.lanBackups, 10, 300),
      isPublic: Boolean(an.isPublic),
      iconZoom: num(an.iconZoom, 50, 200, 100),
      // v1.54.0：网格坐标 / iframe 嵌入 / 卡片背景三件套（★ 必须保留，否则落盘后刷新即丢）
      grid: pickGrid(an.grid),
      embed: Boolean(an.embed),
      ...pickCardBg(an),
    };
  });
  const gOut: Record<string, unknown> = {
    id: str(g.id, 40) || genId(),
    name,
    icon: str(g.icon, 300),
    apps,
    // v1.55.0：组级增强（照搬 FlatNas 分组设置）
    titleColor: str(g.titleColor, 32),
    autoHideTitle: Boolean(g.autoHideTitle),
    ...pickCardBg(g),
  };
  return gOut;
}

/**
 * 分区外观提升（v1.52.3）：外观参数统一上移到分区级。
 * 取值优先级：分区自身字段 > 首个分组的遗留外观字段（旧数据样式挂在 group 上，迁移时提升）> 默认值。
 * 这样旧 nav-groups.json（样式在 group 上）GET 即干净、渲染不丢。
 */
function zoneAppearanceFromRaw(z: any): Record<string, unknown> {
  const g0 = Array.isArray(z?.groups) && z.groups.length > 0 ? z.groups[0] : undefined;
  return {
    cardLayout: z?.cardLayout === "horizontal" || g0?.cardLayout === "horizontal" ? "horizontal" : "vertical",
    cardSize: num(z?.cardSize ?? g0?.cardSize, 60, 240, 120),
    gridGap: num(z?.gridGap ?? g0?.gridGap, 0, 60, 24),
    // v1.61.0：图标默认 48（对齐 FlatNas appConfig.iconSize；原 2/3 比例 80 偏大）
    iconSize: num(z?.iconSize ?? g0?.iconSize, 16, 200, 48),
    // v1.62.0：卡片背景板大小 %（60–100，默认 100=铺满）——本项目扩展字段
    cardBgScale: num(z?.cardBgScale ?? g0?.cardBgScale, 60, 100, 100),
    cardStyle: pick(z?.cardStyle ?? g0?.cardStyle, CARD_STYLES, "solid"),
    iconShape: pick(z?.iconShape ?? g0?.iconShape, ICON_SHAPES, "rounded"),
    // v1.52.4：分区级间距（0–120），旧数据缺字段回落为改动前的视觉值
    zoneFirstGroupGap: num(z?.zoneFirstGroupGap, 0, 120, 20),
    groupCardGapTop: num(z?.groupCardGapTop, 0, 120, 20),
    groupCardGapBottom: num(z?.groupCardGapBottom, 0, 120, 32),
  };
}

/**
 * 导航分区归一化（v1.52.0）：宽容解析用户 / 旧版数据——
 * 字段全做 trim + 长度钳制、非法条目丢弃、id 缺失补生成；整体条数设上限防配置膨胀。
 * v1.52.3：外观字段提升到分区级（zoneAppearanceFromRaw）。
 */
function normalizeNavZones(v: any): Array<Record<string, unknown>> {
  if (!Array.isArray(v)) return [];
  const out: Array<Record<string, unknown>> = [];
  for (const z of v.slice(0, 50)) {
    if (!z || typeof z !== "object") continue;
    const name = str(z.name, 40);
    if (!name) continue;
    const rawGroups = Array.isArray(z.groups) ? z.groups : [];
    const groups = (rawGroups.slice(0, 50) as any[])
      .map((g: any) => normalizeNavGroup(g))
      .filter((g: any): g is Record<string, unknown> => !!g);
    // v1.52.9：分区下至少一个分组——旧数据 / 直接 PUT 的空组分区自动补一个同名默认分组（幂等）
    // 读取(get)只归一化内存结构不改写文件；下次保存(save)时规范化结果自然落盘。
    if (groups.length === 0) {
      groups.push({ id: genId(), name, icon: "", apps: [] });
    }
    out.push({
      id: str(z.id, 40) || genId(),
      name,
      groups,
      ...zoneAppearanceFromRaw(z),
    });
  }
  return out;
}

/** 把任意旧结构（{groups} 或 settings.nav.groups）包裹为单一默认分区 */
function wrapLegacyAsZone(groupsRaw: any): Array<Record<string, unknown>> {
  const rawGroups = Array.isArray(groupsRaw) ? groupsRaw : [];
  const groups = rawGroups
    .map(normalizeNavGroup)
    .filter((g): g is Record<string, unknown> => !!g);
  if (groups.length === 0) return [];
  // 旧数据样式挂在 group 上，迁移时提升到分区级（取首个分组的外观）
  return [{ id: genId(), name: "默认分区", groups, ...zoneAppearanceFromRaw({ groups: rawGroups }) }];
}

/**
 * v1.61.x 外观布局版本标记：文件里缺该字段视为旧版（0），首次读取时执行一次性布局迁移。
 * 迁移后写回当前版本号，后续用户自定义不再被覆盖（幂等且每版本只跑一次）。
 *
 * v1.61.0 → 1：旧 2/3 比例 / 间距 16 升级为 FlatNas 默认比例
 * v1.61.2 → 2：**统一重置为 FlatNas appConfig 默认**（用户明确要求「直接写死默认、装上即生效」）——
 *              存量分区里残留的自定义小尺寸（cardSize 60~90 / gridGap 4~8）会让卡片挤成一团、
 *              居中后两侧大片留白，与 FlatNas 默认观感差距明显，故一次性拉到 120 / 24 / 48。
 */
const APPEARANCE_VERSION = 2;

/**
 * v1.61.2 布局迁移：整组重置为 FlatNas appConfig 默认值。
 *
 * 对应 FlatNas 默认：cardLayout=vertical / cardSize=120 / gridGap=24 / iconSize=48（卡宽 ×0.4）/
 * cardStyle=solid（showCardBackground=true）/ iconShape=rounded / 组间距 20/20/32。
 * 迁移只在文件版本 < APPEARANCE_VERSION 时执行一次，落盘后不再改动用户后续调整。
 */
function migrateZoneAppearance(z: Record<string, unknown>): Record<string, unknown> {
  return {
    ...z,
    cardLayout: "vertical",
    cardSize: 120,
    gridGap: 24,
    iconSize: 48,
    cardStyle: "solid",
    iconShape: "rounded",
    zoneFirstGroupGap: 20,
    groupCardGapTop: 20,
    groupCardGapBottom: 32,
  };
}

function writeNavGroupsFile(zones: Array<Record<string, unknown>>): void {
  fs.writeFileSync(
    NAV_GROUPS_FILE,
    JSON.stringify({ appearanceVersion: APPEARANCE_VERSION, zones }, null, 2),
    { mode: 0o600 },
  );
}

/**
 * 一次性迁移：从旧 `settings.json.nav.groups` 迁到独立文件，并清除旧键。
 * 返回归一化后的分区（可能为空数组）。任何异常都安全降级为空，绝不抛给调用方。
 */
function migrateFromSettings(): Array<Record<string, unknown>> {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return [];
    const raw = fs.readFileSync(SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    const oldGroups = parsed?.nav?.groups;
    const zones = wrapLegacyAsZone(oldGroups);
    // 清除旧 nav 键，保持 main 落盘文件干净（仅当确有 nav 段时改写，避免无谓变更）
    if (parsed && typeof parsed === "object" && "nav" in parsed) {
      delete parsed.nav;
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(parsed, null, 2), { mode: 0o600 });
    }
    return zones;
  } catch {
    return [];
  }
}

let cache: Array<Record<string, unknown>> | null = null;

/** 读取导航分区（含一次性迁移；结果带内存缓存，避免每次请求重读磁盘） */
export function getNavGroups(): Array<Record<string, unknown>> {
  if (cache) return cache;
  try {
    if (fs.existsSync(NAV_GROUPS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(NAV_GROUPS_FILE, "utf-8"));
      // 新结构 {zones} 直接归一化；旧结构 {groups} 包裹为单一默认分区（数据不丢）；其它回落空
      let raw: unknown[] = [];
      if (Array.isArray(parsed?.zones)) raw = parsed.zones;
      else if (Array.isArray(parsed?.groups)) raw = wrapLegacyAsZone(parsed.groups);
      cache = normalizeNavZones(raw);
      // v1.61.0：旧文件（无 appearanceVersion 或低于当前版本）执行一次性布局迁移并立即落盘。
      // 迁移只改「仍是旧默认」的字段，跑完后文件带上 appearanceVersion=1，此后不再触发。
      if (Number(parsed?.appearanceVersion ?? 0) < APPEARANCE_VERSION) {
        cache = cache.map(migrateZoneAppearance);
        writeNavGroupsFile(cache);
      }
    } else {
      cache = migrateFromSettings();
      // 落盘迁移结果（即使为空也写，标记已迁移，避免下次重复读 settings）
      writeNavGroupsFile(cache);
    }
  } catch {
    cache = [];
  }
  return cache;
}

/** 保存导航分区：归一化 + 落盘（0600）+ 更新缓存，返回规范化后的数据 */
export function saveNavGroups(zones: any): Array<Record<string, unknown>> {
  const norm = normalizeNavZones(zones);
  writeNavGroupsFile(norm);
  cache = norm;
  return norm;
}
