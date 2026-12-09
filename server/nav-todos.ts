import fs from "node:fs";
import { configPath } from "./paths.js";

/**
 * 导航页待办 / 备忘录（v1.57.0，照搬 FlatNas 待办组件）：
 *  - 独立文件 nav-todos.json（0600），数组结构 { id, text, done, createdAt, doneAt }；
 *  - 多端同步口径：每次改动即整体落盘，其他端拉取/轮询可见（本仓库无 WS 广播，按 REST 落盘语义）；
 *  - 上限 200 条，单条文本 500 字，防滥用。
 */

const NAV_TODOS_FILE = configPath("nav-todos.json");
const MAX_TODOS = 200;

export interface NavTodo {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
  doneAt?: string;
}

function normalize(v: any): NavTodo[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: NavTodo[] = [];
  for (const raw of v.slice(0, MAX_TODOS)) {
    if (!raw || typeof raw !== "object") continue;
    const text = String(raw.text ?? "").trim().slice(0, 500);
    if (!text) continue;
    let id = String(raw.id ?? "").slice(0, 60);
    if (!id || seen.has(id)) id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    seen.add(id);
    out.push({
      id,
      text,
      done: raw.done === true,
      createdAt: String(raw.createdAt ?? "").slice(0, 30) || new Date().toISOString(),
      doneAt: raw.done === true ? String(raw.doneAt ?? "").slice(0, 30) || new Date().toISOString() : undefined,
    });
  }
  return out;
}

let cache: NavTodo[] | null = null;

export function getNavTodos(): NavTodo[] {
  if (cache) return cache;
  try {
    if (fs.existsSync(NAV_TODOS_FILE)) cache = normalize(JSON.parse(fs.readFileSync(NAV_TODOS_FILE, "utf-8")));
    else cache = [];
  } catch {
    cache = [];
  }
  return cache;
}

/** 整体保存待办列表（归一化 + 落盘 0600 + 更新缓存），返回规范化后的数据 */
export function saveNavTodos(todos: unknown): NavTodo[] {
  cache = normalize(todos);
  try {
    fs.writeFileSync(NAV_TODOS_FILE, JSON.stringify(cache, null, 2), { mode: 0o600 });
  } catch {
    /* 落盘失败返回内存数据（下次请求重读磁盘可发现） */
  }
  return cache;
}
