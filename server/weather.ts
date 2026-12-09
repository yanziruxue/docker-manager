/**
 * 天气预报代理（v1.54.0，照搬 FlatNas 天气小组件）。
 *
 * 设计：
 * - provider 白名单：qweather（和风）/ xinzhi（心知）；key/location 存 nav-page-settings.weatherCfg，
 *   由服务端代理转发（前端不直连，key 不下发到浏览器）。
 * - 内存缓存 30 分钟（同一 provider+key+location 组合），减少对上游 API 的配额消耗。
 * - 网络失败 / key 无效返回 ok:false + 人话 error，前端部件显示提示态。
 */
import { getNavPageSettings } from "./nav-page-settings.js";

/** 缓存条目：结果 + 过期时间戳 */
interface WeatherCacheEntry {
  data: WeatherResult;
  expiresAt: number;
}

/** 统一返回形态（前端部件消费） */
export interface WeatherResult {
  ok: boolean;
  provider: "qweather" | "xinzhi" | "";
  /** 温度 ℃（整数） */
  temp?: number;
  /** 天气现象文字（晴/多云/小雨…） */
  text?: string;
  /** 湿度 %（和风有，心知 v3 实时无则缺省） */
  humidity?: number;
  /** 数据时间（ISO 或上游原文） */
  updatedAt?: string;
  error?: string;
}

const CACHE_MS = 30 * 60 * 1000;
const cache = new Map<string, WeatherCacheEntry>();

/** 缓存键：provider + key + location（key 参与键但不落日志） */
function cacheKey(provider: string, key: string, location: string): string {
  return `${provider}|${key}|${location}`;
}

/** 和风天气实时：GET /v7/weather/now */
async function fetchQWeather(key: string, location: string): Promise<WeatherResult> {
  const url = `https://api.qweather.com/v7/weather/now?location=${encodeURIComponent(location)}&key=${encodeURIComponent(key)}&lang=zh`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const j: any = await resp.json().catch(() => null);
  if (!j) return { ok: false, provider: "qweather", error: "和风天气返回格式异常" };
  // 和风业务码：200 成功；401/403 key 无效；404 位置不存在
  if (j.code && j.code !== "200") {
    const msg = j.code === "401" || j.code === "403" ? "API Key 无效或未开通权限" : j.code === "404" ? "位置不存在（检查 LocationID / 经纬度）" : `和风错误码 ${j.code}`;
    return { ok: false, provider: "qweather", error: msg };
  }
  const now = j.now || {};
  return {
    ok: true,
    provider: "qweather",
    temp: Number(now.temp),
    text: String(now.text || ""),
    humidity: now.humidity !== undefined ? Number(now.humidity) : undefined,
    updatedAt: j.updateTime || new Date().toISOString(),
  };
}

/** 心知天气实时：GET /v3/weather/now.json */
async function fetchXinzhi(key: string, location: string): Promise<WeatherResult> {
  const url = `https://api.seniverse.com/v3/weather/now.json?key=${encodeURIComponent(key)}&location=${encodeURIComponent(location)}&language=zh-Hans`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const j: any = await resp.json().catch(() => null);
  const r = j?.results?.[0];
  if (!r?.now) {
    const msg = j?.status_code ? `心知错误码 ${j.status_code}` : "心知天气返回格式异常";
    return { ok: false, provider: "xinzhi", error: msg };
  }
  return {
    ok: true,
    provider: "xinzhi",
    temp: Number(r.now.temperature),
    text: String(r.now.text || ""),
    updatedAt: j.update_time || new Date().toISOString(),
  };
}

/** 拉取天气（带缓存）；配置缺失返回提示态 */
export async function getNavWeather(): Promise<WeatherResult> {
  const cfg = (getNavPageSettings() as any).weatherCfg as
    | { provider: "qweather" | "xinzhi"; key: string; location: string }
    | undefined;
  if (!cfg?.key || !cfg?.location) {
    return { ok: false, provider: "", error: "未配置天气数据源（页面设置 → 天气预报）" };
  }
  const ck = cacheKey(cfg.provider, cfg.key, cfg.location);
  const hit = cache.get(ck);
  const now = Date.now();
  if (hit && hit.expiresAt > now) return hit.data;
  try {
    const data = cfg.provider === "qweather" ? await fetchQWeather(cfg.key, cfg.location) : await fetchXinzhi(cfg.key, cfg.location);
    cache.set(ck, { data, expiresAt: now + CACHE_MS });
    return data;
  } catch (e: any) {
    const data: WeatherResult = { ok: false, provider: cfg.provider, error: `天气服务请求失败：${e?.message || "网络异常"}` };
    // 失败也短缓存 2 分钟，避免上游抖动时前端每次渲染都打上游
    cache.set(ck, { data, expiresAt: now + 2 * 60 * 1000 });
    return data;
  }
}
