import fs from "node:fs";
import { configPath } from "./paths.js";

/**
 * 导航页访客统计（v1.56.0，照搬 FlatNas 页脚访客统计）：
 *  - 总访问量 / 今日访问量：服务端计数，落盘 nav-stats.json（0600）；
 *  - 今日按本地日期（YYYY-MM-DD）滚动，跨天自动清零今日计数；
 *  - 当前在线时长为前端页面停留时间（纯前端计算，不落盘）。
 * 独立文件 + 独立路由，与 settings.json / nav-* 其他配置零耦合。
 */

const NAV_STATS_FILE = configPath("nav-stats.json");

interface NavStats {
  /** 累计访问量 */
  total: number;
  /** 今日计数所属日期（YYYY-MM-DD，本地时区） */
  todayDate: string;
  /** 今日访问量 */
  todayCount: number;
}

function todayStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function load(): NavStats {
  try {
    if (fs.existsSync(NAV_STATS_FILE)) {
      const o = JSON.parse(fs.readFileSync(NAV_STATS_FILE, "utf-8"));
      if (o && typeof o === "object") {
        return {
          total: typeof o.total === "number" && isFinite(o.total) && o.total >= 0 ? Math.floor(o.total) : 0,
          todayDate: typeof o.todayDate === "string" ? o.todayDate : "",
          todayCount: typeof o.todayCount === "number" && isFinite(o.todayCount) && o.todayCount >= 0 ? Math.floor(o.todayCount) : 0,
        };
      }
    }
  } catch {
    /* 损坏文件按零起步重建 */
  }
  return { total: 0, todayDate: "", todayCount: 0 };
}

function save(s: NavStats): void {
  try {
    fs.writeFileSync(NAV_STATS_FILE, JSON.stringify(s, null, 2), { mode: 0o600 });
  } catch {
    /* 落盘失败不影响响应（计数允许偶尔丢失） */
  }
}

/** 记录一次访问：跨天滚动清零今日计数；返回 { total, today } 供页脚展示 */
export function recordNavVisit(): { total: number; today: number } {
  const s = load();
  const today = todayStr();
  if (s.todayDate !== today) {
    s.todayDate = today;
    s.todayCount = 0;
  }
  s.total += 1;
  s.todayCount += 1;
  save(s);
  return { total: s.total, today: s.todayCount };
}
