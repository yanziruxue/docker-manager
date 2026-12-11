/**
 * 堆栈列表排序（v1.65.5）—— 纯函数，供 Stacks 页面与门禁共用（门禁直接编译本文件跑真实排序）。
 *
 * 默认排序原则：先看状态（谁在跑谁靠前），同状态内按堆栈名称升序。
 * 名称比较走 localeCompare("zh", { numeric: true })：中文按拼音、英文按字母、
 * 数字按自然序（stack2 排在 stack10 前），比裸 ASCII 比较更符合直觉。
 */

export type StackSortKey = "name" | "status" | "tags" | "containers";

/**
 * 状态权重（越小越靠前）：运行中 > 重启中 > 执行中 > 部分运行 > 已暂停 > 已停止 > 异常。
 * 未登记的状态落到 99（排在最后），避免新增状态时被误插到运行中前面。
 */
export const STACK_STATUS_RANK: Record<string, number> = {
  running: 0,
  restarting: 1,
  updating: 2,
  partial: 3,
  paused: 4,
  stopped: 5,
  error: 6,
};

/** 名称升序：中文按拼音、英文按字母、数字按自然序 */
export function compareStackName(a: string, b: string): number {
  return String(a).localeCompare(String(b), "zh", { numeric: true });
}

export interface StackSortAccessors<T> {
  /** 标签列聚合文本（已小写、空格连接） */
  tagsText: (s: T) => string;
  /** 标签个数（文本相同时的比较键） */
  tagCount: (s: T) => number;
  /** [容器总数, 运行中容器数] */
  containerCount: (s: T) => [number, number];
}

/**
 * 排序核心：
 * - status 列：状态权重升序；**同状态内恒按名称升序**（不随列头方向反转）
 * - 其余列：主键按 dir 升/降；主键相等时名称升序
 */
export function sortStacks<T extends { name: string; status: string }>(
  list: T[],
  key: StackSortKey,
  dir: 1 | -1,
  acc: StackSortAccessors<T>,
): T[] {
  const out = [...list];
  out.sort((a, b) => {
    if (key === "status") {
      const rank = (STACK_STATUS_RANK[a.status] ?? 99) - (STACK_STATUS_RANK[b.status] ?? 99);
      return rank !== 0 ? rank * dir : compareStackName(a.name, b.name);
    }
    let cmp = 0;
    if (key === "name") cmp = compareStackName(a.name, b.name);
    else if (key === "tags") {
      cmp = acc.tagsText(a).localeCompare(acc.tagsText(b), "zh");
      if (cmp === 0) cmp = acc.tagCount(a) - acc.tagCount(b);
    } else if (key === "containers") {
      const [ta, ra] = acc.containerCount(a);
      const [tb, rb] = acc.containerCount(b);
      cmp = (ta - tb) || (ra - rb);
    }
    // 二级排序：名称永远升序（保证稳定、可预期）
    return cmp !== 0 ? cmp * dir : compareStackName(a.name, b.name);
  });
  return out;
}
