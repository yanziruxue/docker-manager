/**
 * 导航页小部件集（v1.54.0，照搬 Infinity 新标签页 / FlatNas）：
 * - NavSearchBar：顶部搜索栏，引擎平铺切换（点击即切），回车/按钮跳转；输入实时回调 onQuery 供卡片过滤（#1/#2）。
 * - NavClock：时钟/日期部件（#6），每秒刷新，大字时间 + 日期星期。
 * - NavWeatherWidget：天气预报部件（#7），调 /api/nav-weather 服务端代理（和风/心知），挂载拉取 + 每 30 分钟刷新。
 * - NavCountdowns：倒计时/正计时部件（#11），数据来自页面设置 countdowns 列表。
 * - NavCalculator：计算器部件（v1.56.0 #6，照搬 FlatNas 计算器）：纯前端加减乘除 + 百分比/取反/清空。
 * - NavQuote：每日一言部件（v1.56.0 #7）：内置精选语录库按日期轮换，不依赖外部接口。
 *
 * 部件卡片视觉与卡片墙一致（白底毛玻璃圆角），横向 flex-wrap 排布；各部件独立渲染，NavPage 负责开关与布局。
 */
import { useEffect, useState } from "react";
import { CloudSun, Plus, Quote, Search, X } from "lucide-react";
import type { NavCountdown, NavSearchEngine } from "../types";
import { getNavTodosApi, getNavWeatherApi, saveNavTodosApi, type NavTodoEntry } from "../api";
import { dayInfo } from "../utils/lunar";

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
  // v1.58.0 视觉对齐 FlatNas 搜索栏（GridPanel 2820）：居中胶囊 mx-auto rounded-full bg-white/90
  // backdrop-blur-md border-white/40 p-1 shadow-lg hover:shadow-xl；引擎为胶囊内圆片按钮
  return (
    <div className="flex justify-center mb-4">
      <div className="flex items-center gap-1 max-w-2xl w-full shadow-lg hover:shadow-xl transition-shadow rounded-full bg-white/90 backdrop-blur-md border border-white/40 p-1 pr-2">
        {list.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => setEngineId(e.id)}
            className={`px-2.5 py-1 rounded-full text-[12px] font-medium transition-all flex-shrink-0 ${
              e.id === engine?.id ? "bg-fuchsia-500 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100"
            }`}
            title={`切换到 ${e.name}`}
          >
            {e.name}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); onQuery(e.target.value); }}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          placeholder={editMode ? "搜索跳转（编辑态不过滤卡片）" : "搜索网页，或输入文字过滤下方卡片…"}
          className="flex-1 min-w-0 bg-transparent outline-none text-[13px] text-slate-700 placeholder:text-slate-400 px-2"
        />
        <button
          type="button"
          onClick={submit}
          className="w-8 h-8 rounded-full bg-fuchsia-500 text-white flex items-center justify-center hover:bg-fuchsia-600 flex-shrink-0 shadow-sm"
          title="搜索"
        >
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

// ============ v1.56.0 照搬 FlatNas：计算器 / 每日一言 ============

/** 计算器按键布局（4 列 × 5 行，与 FlatNas 计算器一致的经典布局） */
const CALC_KEYS: string[][] = [
  ["C", "±", "%", "÷"],
  ["7", "8", "9", "×"],
  ["4", "5", "6", "-"],
  ["1", "2", "3", "+"],
  ["0", ".", "⌫", "="],
];

/** 计算器部件：display + 4×5 键盘；连按运算符自动结算，等号完成一轮后新输入重开 */
export function NavCalculator() {
  const [display, setDisplay] = useState("0");
  const [acc, setAcc] = useState<number | null>(null); // 已累计值
  const [op, setOp] = useState<"" | "+" | "-" | "×" | "÷">(""); // 待应用运算符
  const [fresh, setFresh] = useState(true); // 上一动作是等号/运算符，下一输入应重开

  const apply = (a: number, b: number, o: string): number => {
    if (o === "+") return a + b;
    if (o === "-") return a - b;
    if (o === "×") return a * b;
    if (o === "÷") return b === 0 ? NaN : a / b;
    return b;
  };
  const fmt = (n: number): string => {
    if (!isFinite(n)) return "错误";
    const s = String(Math.round(n * 1e10) / 1e10);
    return s.length > 14 ? n.toExponential(6) : s;
  };
  const press = (k: string) => {
    if (k === "C") { setDisplay("0"); setAcc(null); setOp(""); setFresh(true); return; }
    if (k === "±") { setDisplay((d) => (d === "0" || d === "错误" ? d : d.startsWith("-") ? d.slice(1) : `-${d}`)); return; }
    if (k === "%") { setDisplay((d) => fmt(parseFloat(d) / 100)); setFresh(false); return; }
    if (k === "⌫") { setDisplay((d) => (d.length <= 1 || d === "错误" ? "0" : d.slice(0, -1).replace(/^-$/, "0"))); return; }
    if (k === "+" || k === "-" || k === "×" || k === "÷") {
      const cur = parseFloat(display) || 0;
      setAcc((prev) => (prev === null || op === "" ? cur : apply(prev, cur, op)));
      if (acc !== null && op !== "") setDisplay(fmt(apply(acc, cur, op)));
      setOp(k); setFresh(true); return;
    }
    if (k === "=") {
      if (op !== "" && acc !== null) {
        const cur = parseFloat(display) || 0;
        setDisplay(fmt(apply(acc, cur, op)));
        setAcc(null); setOp(""); setFresh(true);
      }
      return;
    }
    // 数字 / 小数点
    setDisplay((d) => {
      const base = fresh || d === "错误" ? "0" : d;
      if (k === ".") return base.includes(".") ? base : `${base}.`;
      const n = base === "0" ? k : base + k;
      return n.length > 14 ? base : n;
    });
    setFresh(false);
  };
  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl p-3 shadow-sm w-[220px]" title="计算器（FlatNas 小组件）">
      <div className="text-right text-2xl font-bold text-slate-800 tabular-nums truncate mb-2 px-1" title={display}>{display}</div>
      <div className="grid grid-cols-4 gap-1.5">
        {CALC_KEYS.flat().map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            className={`h-9 rounded-lg text-[14px] font-medium transition-colors ${
              k === "=" ? "bg-fuchsia-500 text-white hover:bg-fuchsia-600"
                : ["+", "-", "×", "÷"].includes(k) ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                  : k === "C" || k === "±" || k === "%" || k === "⌫" ? "bg-slate-100 text-slate-500 hover:bg-slate-200"
                    : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-100"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 内置每日一言语录库（精选励志/生活向，40 条按日期轮换；不依赖外部接口） */
const QUOTES: { t: string; a: string }[] = [
  { t: "路虽远，行则将至；事虽难，做则必成。", a: "《荀子》" },
  { t: "不积跬步，无以至千里。", a: "《荀子》" },
  { t: "学而不思则罔，思而不学则殆。", a: "《论语》" },
  { t: "知之者不如好之者，好之者不如乐之者。", a: "《论语》" },
  { t: "博学之，审问之，慎思之，明辨之，笃行之。", a: "《中庸》" },
  { t: "天行健，君子以自强不息。", a: "《周易》" },
  { t: "千里之行，始于足下。", a: "《道德经》" },
  { t: "胜人者有力，自胜者强。", a: "《道德经》" },
  { t: "业精于勤，荒于嬉；行成于思，毁于随。", a: "韩愈" },
  { t: "沉舟侧畔千帆过，病树前头万木春。", a: "刘禹锡" },
  { t: "长风破浪会有时，直挂云帆济沧海。", a: "李白" },
  { t: "会当凌绝顶，一览众山小。", a: "杜甫" },
  { t: "不畏浮云遮望眼，自缘身在最高层。", a: "王安石" },
  { t: "纸上得来终觉浅，绝知此事要躬行。", a: "陆游" },
  { t: "问渠那得清如许？为有源头活水来。", a: "朱熹" },
  { t: "宝剑锋从磨砺出，梅花香自苦寒来。", a: "《警世贤文》" },
  { t: "千淘万漉虽辛苦，吹尽狂沙始到金。", a: "刘禹锡" },
  { t: "苟利国家生死以，岂因祸福避趋之。", a: "林则徐" },
  { t: "海纳百川，有容乃大；壁立千仞，无欲则刚。", a: "林则徐" },
  { t: "生活就像海洋，只有意志坚强的人，才能到达彼岸。", a: "马克思" },
  { t: "天才就是百分之一的灵感加百分之九十九的汗水。", a: "爱迪生" },
  { t: "简单是最复杂的事情，因为它需要最大的勇气。", a: "约翰·沃尔夫冈" },
  { t: "种一棵树最好的时间是十年前，其次是现在。", a: "谚语" },
  { t: "你若盛开，蝴蝶自来；你若精彩，天自安排。", a: "谚语" },
  { t: "把简单的事做好就是不简单，把平凡的事做好就是不平凡。", a: "张瑞敏" },
  { t: "所谓成长，就是逼着你一个人踉踉跄跄地受伤，跌跌撞撞地坚强。", a: "佚名" },
  { t: "不是每一次努力都会有收获，但每一次收获都必须努力。", a: "佚名" },
  { t: "真正的强大，是学会与自己和解。", a: "佚名" },
  { t: "慢慢来，比较快。", a: "佚名" },
  { t: "星光不问赶路人，时光不负有心人。", a: "佚名" },
  { t: "凡是过往，皆为序章。", a: "莎士比亚" },
  { t: "工欲善其事，必先利其器。", a: "《论语》" },
  { t: "静水流深，沧笙踏歌。", a: "佚名" },
  { t: "三军可夺帅也，匹夫不可夺志也。", a: "《论语》" },
  { t: "穷则独善其身，达则兼济天下。", a: "《孟子》" },
  { t: "生于忧患，死于安乐。", a: "《孟子》" },
  { t: "锲而舍之，朽木不折；锲而不舍，金石可镂。", a: "《荀子》" },
  { t: "有志者，事竟成。", a: "《后汉书》" },
  { t: "老骥伏枥，志在千里；烈士暮年，壮心不已。", a: "曹操" },
  { t: "非淡泊无以明志，非宁静无以致远。", a: "诸葛亮" },
];

/** 每日一言部件：按「当天日期字符串」哈希取语录，同一天稳定显示同一条，次日自动轮换 */
export function NavQuote() {
  const d = new Date();
  const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const q = QUOTES[h % QUOTES.length];
  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl px-5 py-3 shadow-sm max-w-[360px] flex items-center gap-3" title="每日一言（按日期轮换）">
      <Quote size={20} className="text-fuchsia-400 flex-shrink-0" />
      <div className="min-w-0">
        <p className="text-[13px] text-slate-700 leading-snug">{q.t}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">—— {q.a}</p>
      </div>
    </div>
  );
}

// ============ v1.57.0 批次二：日历 / 待办备忘录 ============

const WEEK_LABELS = ["日", "一", "二", "三", "四", "五", "六"];

/** 日历部件（照搬 FlatNas 日历）：紧凑条 / 月视图两种视图；农历 + 节气 + 传统节日与公历节日 */
export function NavCalendar() {
  const today = new Date();
  const [view, setView] = useState<"bar" | "month">("bar");
  // 月视图游标（年月），默认当月
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDow = new Date(year, month, 1).getDay(); // 0=周日
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const info = dayInfo(today);
  const todayLunar = info.lunar;
  const todayTag = info.fest || info.term || todayLunar?.dayName || "";
  // 月视图单元格：前置空位 + 每日
  const cells: (Date | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];
  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl px-4 py-3 shadow-sm w-[252px]" title="日历（农历/节气/节日）">
      {view === "bar" ? (
        <button type="button" onClick={() => setView("month")} className="w-full text-left" title="点击展开月视图">
          <p className="text-[12px] text-slate-500">{today.getFullYear()}年{today.getMonth() + 1}月{today.getDate()}日 周{WEEK_LABELS[today.getDay()]}</p>
          <p className="text-[15px] font-semibold text-slate-800">
            {todayLunar ? `${todayLunar.yearName} ${todayLunar.dayName}` : "农历不可用"}
            <span className="ml-2 text-[12px] font-normal text-fuchsia-500">{todayTag}</span>
          </p>
        </button>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => setCursor(new Date(year, month - 1, 1))} className="px-2 py-0.5 text-slate-500 hover:text-rose-600 text-sm" title="上个月">‹</button>
            <button type="button" onClick={() => setView("bar")} className="text-[13px] font-semibold text-slate-700 hover:text-rose-600" title="收起为紧凑条">
              {year}年{month + 1}月
            </button>
            <button type="button" onClick={() => setCursor(new Date(year, month + 1, 1))} className="px-2 py-0.5 text-slate-500 hover:text-rose-600 text-sm" title="下个月">›</button>
          </div>
          <div className="grid grid-cols-7 gap-y-0.5 text-center">
            {WEEK_LABELS.map((w) => (
              <span key={w} className="text-[11px] text-slate-400">{w}</span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const di = dayInfo(d);
              const isToday = d.toDateString() === today.toDateString();
              const tag = di.fest || di.term || di.lunar?.dayName || "";
              return (
                <span
                  key={d.getTime()}
                  className={`text-[11px] leading-tight rounded-md px-0.5 py-0.5 truncate ${
                    isToday ? "bg-fuchsia-500 text-white font-semibold"
                      : di.fest ? "text-rose-500 font-medium"
                        : di.weekend ? "text-rose-400" : "text-slate-600"
                  }`}
                  title={`${d.getDate()}日${di.lunar ? ` · 农历${di.lunar.monthName}${di.lunar.dayName}` : ""}${di.term ? ` · ${di.term}` : ""}${di.fest ? ` · ${di.fest}` : ""}`}
                >
                  {tag}
                </span>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 leading-tight">
            格内显示农历日 / 节气 / 节日（优先级：节日 &gt; 节气 &gt; 农历）；法定调休安排以官方公告为准。
          </p>
        </div>
      )}
    </div>
  );
}

/** 待办/备忘录部件（照搬 FlatNas 待办）：服务端落盘（/api/nav-todos），改动即存 + 15 秒轮询多端一致 */
export function NavTodos() {
  const [items, setItems] = useState<NavTodoEntry[]>([]);
  const [input, setInput] = useState("");
  const [loaded, setLoaded] = useState(false);
  const load = () => getNavTodosApi()
    .then((r) => { setItems(r || []); setLoaded(true); })
    .catch(() => setLoaded(true));
  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  const persist = (next: NavTodoEntry[]) => {
    setItems(next);
    saveNavTodosApi(next).catch(() => { /* 保存失败下次轮询/操作重试 */ });
  };
  const add = () => {
    const text = input.trim();
    if (!text) return;
    persist([...items, { id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, text, done: false, createdAt: new Date().toISOString() }]);
    setInput("");
  };
  const toggle = (id: string) =>
    persist(items.map((t) => (t.id === id ? { ...t, done: !t.done, doneAt: !t.done ? new Date().toISOString() : undefined } : t)));
  const remove = (id: string) => persist(items.filter((t) => t.id !== id));
  const doneCount = items.filter((t) => t.done).length;
  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl px-4 py-3 shadow-sm w-[260px]" title="待办 / 备忘录（服务端落盘，多端一致）">
      <div className="flex items-center gap-1.5 mb-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="记点什么，回车添加…"
          maxLength={500}
          className="flex-1 min-w-0 px-2 py-1 text-[12px] bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-rose-300"
        />
        <button
          type="button"
          onClick={add}
          disabled={!input.trim()}
          className="px-2 py-1 text-[12px] text-white bg-rose-500 rounded-lg hover:bg-rose-600 disabled:opacity-40 flex-shrink-0"
          title="添加待办"
        >
          <Plus size={13} />
        </button>
      </div>
      <div className="max-h-[168px] overflow-y-auto space-y-1">
        {!loaded ? (
          <p className="text-[11px] text-slate-400 py-2">待办加载中…</p>
        ) : items.length === 0 ? (
          <p className="text-[11px] text-slate-400 py-2">还没有待办，随手记一条吧</p>
        ) : (
          items.map((t) => (
            <div key={t.id} className="flex items-center gap-1.5 group/td">
              <button
                type="button"
                onClick={() => toggle(t.id)}
                className={`w-3.5 h-3.5 rounded-full border flex-shrink-0 flex items-center justify-center ${
                  t.done ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-rose-400"
                }`}
                title={t.done ? "标记为未完成" : "标记为已完成"}
              >
                {t.done && <span className="text-white text-[9px] leading-none">✓</span>}
              </button>
              <span
                className={`flex-1 min-w-0 text-[12px] truncate ${t.done ? "text-slate-400 line-through" : "text-slate-700"}`}
                title={t.text}
              >
                {t.text}
              </span>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="p-0.5 text-slate-300 hover:text-red-500 opacity-0 group-hover/td:opacity-100 transition-opacity flex-shrink-0"
                title="删除待办"
              >
                <X size={12} />
              </button>
            </div>
          ))
        )}
      </div>
      {loaded && items.length > 0 && (
        <p className="text-[10px] text-slate-400 mt-1.5">共 {items.length} 条 · 已完成 {doneCount}</p>
      )}
    </div>
  );
}
