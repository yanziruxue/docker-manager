/**
 * 导航页小部件集（v1.54.0，照搬 Infinity 新标签页 / FlatNas）：
 * - NavSearchBar：顶部搜索栏，引擎平铺切换（点击即切），回车/按钮跳转；输入实时回调 onQuery 供卡片过滤（#1/#2）。
 * - NavClock：时钟/日期部件（#6），每秒刷新，大字时间 + 日期星期。
 * - NavWeatherWidget：天气预报部件（#7），调 /api/nav-weather 服务端代理（和风/心知），挂载拉取 + 每 30 分钟刷新。
 * - NavCountdowns：倒计时/正计时部件（#11），数据来自页面设置 countdowns 列表。
 *
 * 部件卡片视觉与卡片墙一致（白底毛玻璃圆角），横向 flex-wrap 排布；各部件独立渲染，NavPage 负责开关与布局。
 */
import { useEffect, useState } from "react";
import { CloudSun, Search } from "lucide-react";
import type { NavCountdown, NavSearchEngine } from "../types";
import { getNavWeatherApi } from "../api";

/** 内置默认引擎（settings.searchEngines 为空时回落） */
export const DEFAULT_SEARCH_ENGINES: NavSearchEngine[] = [
  { id: "baidu", name: "百度", url: "https://www.baidu.com/s?wd=%s" },
  { id: "bing", name: "必应", url: "https://www.bing.com/search?q=%s" },
  { id: "google", name: "Google", url: "https://www.google.com/search?q=%s" },
];

/** 顶部搜索栏（#1）：引擎平铺切换 + 输入框；回车或点放大镜跳转；输入实时回调 onQuery（#2 卡片过滤） */
export function NavSearchBar({ engines, onQuery, editMode }: { engines: NavSearchEngine[]; onQuery: (q: string) => void; editMode?: boolean }) {
  const list = engines.length ? engines : DEFAULT_SEARCH_ENGINES;
  const [engineId, setEngineId] = useState(list[0]?.id || "");
  const [q, setQ] = useState("");
  // 引擎列表变化（保存设置后）时校正选中项
  useEffect(() => {
    if (!list.some((e) => e.id === engineId)) setEngineId(list[0]?.id || "");
  }, [list, engineId]);
  const engine = list.find((e) => e.id === engineId) || list[0];
  const submit = () => {
    const s = q.trim();
    if (!s || !engine) return;
    window.open(engine.url.replace("%s", encodeURIComponent(s)), "_blank", "noopener");
  };
  return (
    <div className="flex items-center gap-2 flex-wrap mb-4">
      {list.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => setEngineId(e.id)}
          className={`px-3 py-1 rounded-full text-[12px] font-medium transition-all ${
            e.id === engine?.id ? "bg-white/85 text-fuchsia-600 shadow-sm" : "bg-white/55 text-slate-600 hover:bg-white/80"
          }`}
          title={`切换到 ${e.name}`}
        >
          {e.name}
        </button>
      ))}
      <div className="flex items-center flex-1 min-w-[220px] max-w-xl bg-white/85 rounded-full px-3 py-1.5 shadow-sm backdrop-blur-sm">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); onQuery(e.target.value); }}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          placeholder={editMode ? "搜索跳转（编辑态不过滤卡片）" : "搜索网页，或输入文字过滤下方卡片…"}
          className="flex-1 min-w-0 bg-transparent outline-none text-[13px] text-slate-700 placeholder:text-slate-400"
        />
        <button type="button" onClick={submit} className="p-1 text-fuchsia-600 hover:text-fuchsia-700 flex-shrink-0" title="搜索">
          <Search size={15} />
        </button>
      </div>
    </div>
  );
}

/** 时钟/日期部件（#6）：大字 HH:MM + 秒 + 日期/星期/农历忽略（保持轻量） */
export function NavClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const week = ["日", "一", "二", "三", "四", "五", "六"][now.getDay()];
  const date = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;
  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl px-5 py-3 shadow-sm flex items-baseline gap-3" title={date}>
      <span className="text-3xl font-bold text-slate-800 tabular-nums">{hh}:{mm}</span>
      <span className="text-lg text-slate-400 tabular-nums">{ss}</span>
      <span className="text-[12px] text-slate-500">{date} 周{week}</span>
    </div>
  );
}

interface WeatherData {
  ok: boolean;
  provider: "qweather" | "xinzhi" | "";
  temp?: number;
  text?: string;
  humidity?: number;
  error?: string;
}

/** 天气预报部件（#7）：挂载拉取 + 每 30 分钟刷新；未配置/失败显示提示态 */
export function NavWeatherWidget() {
  const [w, setW] = useState<WeatherData | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => getNavWeatherApi().then((r) => alive && setW(r)).catch(() => alive && setW({ ok: false, provider: "", error: "天气服务不可用" }));
    load();
    const t = setInterval(load, 30 * 60 * 1000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl px-5 py-3 shadow-sm flex items-center gap-3" title={w && !w.ok ? w.error : "天气预报（服务端代理）"}>
      <CloudSun size={26} className="text-amber-500 flex-shrink-0" />
      {w?.ok ? (
        <>
          <span className="text-2xl font-bold text-slate-800 tabular-nums">{w.temp}℃</span>
          <span className="text-[13px] text-slate-600">{w.text}{w.humidity !== undefined && !isNaN(w.humidity) ? ` · 湿度${w.humidity}%` : ""}</span>
        </>
      ) : (
        <span className="text-[12px] text-slate-400">{w && !w.ok ? w.error : "天气加载中…"}</span>
      )}
    </div>
  );
}

/** 今天 0 点（本地时区），倒计时按整天数计算 */
function todayMidnight(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** 单个倒计时/正计时天数差：countdown = 距目标剩余（未来为正）；countup = 自目标已过 */
export function countdownDays(date: string, mode: "countdown" | "countup"): number {
  const target = new Date(`${date}T00:00:00`).getTime();
  if (isNaN(target)) return NaN;
  const diff = Math.round((target - todayMidnight()) / 86400000);
  return mode === "countup" ? -diff : diff;
}

/** 倒计时/正计时部件组（#11）：每项一张小卡（标题 + D-N / 已过 N 天） */
export function NavCountdowns({ items }: { items: NavCountdown[] }) {
  return (
    <>
      {items.map((c) => {
        const days = countdownDays(c.date, c.mode);
        const label = isNaN(days)
          ? "日期无效"
          : c.mode === "countup"
            ? days >= 0
              ? `第 ${days + 1} 天`
              : `还有 ${-days} 天`
            : days > 0
              ? `D-${days}`
              : days === 0
                ? "就是今天"
                : `已过 ${-days} 天`;
        return (
          <div key={c.id} className="bg-white/70 backdrop-blur-md rounded-2xl px-5 py-3 shadow-sm flex flex-col justify-center min-w-[120px]" title={`${c.title}（${c.date}）`}>
            <span className="text-[12px] text-slate-500 truncate">{c.title}</span>
            <span className="text-xl font-bold text-fuchsia-600 tabular-nums">{label}</span>
          </div>
        );
      })}
    </>
  );
}
