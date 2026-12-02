/**
 * 堆栈回收站弹窗（v1.53.15）。
 *
 * 列出已删除到回收站的堆栈（<name>__<时间戳>），支持：
 *   - 恢复：移回原路径；服务端恢复前检查同名堆栈与原路径冲突（409），红字提示用户先处理；
 *   - 彻底删除单个 / 清空回收站：均走 ConfirmDialog 二次确认（用户拍板要求）。
 *
 * 弹窗铁律（项目长期约定）：useEscapeClose 共享栈（仅最上层响应 Esc）+ 遮罩零 onClick，
 * 只能通过 X / 取消 / 确定按钮关闭。
 */
import { useCallback, useEffect, useState } from "react";
import { Trash2, RotateCcw, X, ArchiveRestore, AlertCircle } from "lucide-react";
import { ConfirmDialog } from "./Modal";
import { useEscapeClose } from "../hooks/useEscapeClose";
import {
  listStackTrashApi,
  restoreStackTrashApi,
  removeStackTrashApi,
  emptyStackTrashApi,
  type StackTrashEntry,
} from "../api";

interface StackTrashModalProps {
  engineId: string;
  onClose: () => void;
  /** 有条目恢复成功后回调（App 刷新堆栈列表，让恢复的堆栈出现在列表中） */
  onRestored?: () => void;
}

/** 二次确认动作 */
type ConfirmAction = { type: "empty" } | { type: "remove"; entry: string; name: string };

export function StackTrashModal({ engineId, onClose, onRestored }: StackTrashModalProps) {
  const [entries, setEntries] = useState<StackTrashEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [busyEntry, setBusyEntry] = useState<string>(""); // 正在恢复/删除的条目
  const [busyEmpty, setBusyEmpty] = useState(false);
  /** 恢复冲突等操作失败提示（按条目记录，行内红字展示） */
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setListError("");
    try {
      setEntries(await listStackTrashApi(engineId));
    } catch (e: any) {
      setListError(e.message || "读取回收站失败");
    } finally {
      setLoading(false);
    }
  }, [engineId]);

  useEffect(() => { void reload(); }, [reload]);

  /** 恢复：服务端 409 冲突时把提示写进行内红字，弹窗不关闭（用户需先处理同名堆栈） */
  const handleRestore = async (entry: StackTrashEntry) => {
    setBusyEntry(entry.entry);
    setRowError((prev) => ({ ...prev, [entry.entry]: "" }));
    try {
      await restoreStackTrashApi(engineId, entry.entry);
      setRowError((prev) => ({ ...prev, [entry.entry]: "" }));
      setEntries((prev) => prev.filter((e) => e.entry !== entry.entry));
      onRestored?.();
    } catch (e: any) {
      setRowError((prev) => ({ ...prev, [entry.entry]: e.message || "恢复失败" }));
    } finally {
      setBusyEntry("");
    }
  };

  /** 彻底删除单个条目（ConfirmDialog 确认后执行） */
  const doRemove = async (entry: string) => {
    setBusyEntry(entry);
    try {
      await removeStackTrashApi(engineId, entry);
      setEntries((prev) => prev.filter((e) => e.entry !== entry));
      setRowError((prev) => ({ ...prev, [entry]: "" }));
    } catch (e: any) {
      setRowError((prev) => ({ ...prev, [entry]: e.message || "删除失败" }));
    } finally {
      setBusyEntry("");
      setConfirmAction(null);
    }
  };

  /** 清空回收站（ConfirmDialog 确认后执行） */
  const doEmpty = async () => {
    setBusyEmpty(true);
    try {
      await emptyStackTrashApi(engineId);
      setEntries([]);
      setRowError({});
      setConfirmAction(null);
    } catch (e: any) {
      setListError(e.message || "清空失败");
      setConfirmAction(null);
    } finally {
      setBusyEmpty(false);
    }
  };

  const confirmTarget = confirmAction?.type === "remove"
    ? entries.find((e) => e.entry === confirmAction.entry)
    : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* 遮罩：零 onClick（防误关铁律），仅视觉层 */}
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Trash2 size={16} className="text-slate-500" />
            <h3 className="text-base font-semibold text-slate-800">堆栈回收站</h3>
            {entries.length > 0 && (
              <span className="text-xs text-slate-400">（{entries.length} 项）</span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            title="关闭（Esc）"
          >
            <X size={16} />
          </button>
        </div>

        {/* 操作区 */}
        <div className="flex items-center justify-between px-5 py-2.5 border-b border-slate-100">
          <span className="text-xs text-slate-400">恢复的堆栈回到删除前的目录；彻底删除与清空不可恢复</span>
          <button
            onClick={() => setConfirmAction({ type: "empty" })}
            disabled={loading || entries.length === 0 || busyEmpty || confirmBusy}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArchiveRestore size={13} className="rotate-180" /> 清空回收站
          </button>
        </div>

        {/* 列表 */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {loading && <div className="py-8 text-center text-sm text-slate-400">加载中...</div>}
          {!loading && listError && (
            <div className="flex items-center gap-2 py-6 text-sm text-rose-500 justify-center">
              <AlertCircle size={14} /> {listError}
            </div>
          )}
          {!loading && !listError && entries.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-400">回收站是空的</div>
          )}
          {!loading && entries.map((e) => (
            <div key={e.entry} className="py-2.5 border-b border-slate-50 last:border-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm text-slate-700 font-medium truncate" title={e.name}>{e.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">删除时间：{e.deletedAt}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => void handleRestore(e)}
                    disabled={busyEntry === e.entry || confirmBusy}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-40"
                    title="恢复到删除前的目录"
                  >
                    <RotateCcw size={13} /> {busyEntry === e.entry ? "恢复中..." : "恢复"}
                  </button>
                  <button
                    onClick={() => setConfirmAction({ type: "remove", entry: e.entry, name: e.name })}
                    disabled={busyEntry === e.entry || confirmBusy}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors disabled:opacity-40"
                    title="彻底删除该堆栈文件（不可恢复）"
                  >
                    <Trash2 size={13} /> 删除
                  </button>
                </div>
              </div>
              {rowError[e.entry] && (
                <div className="mt-1.5 flex items-start gap-1.5 text-xs text-rose-500 bg-rose-50 border border-rose-100 rounded-md px-2.5 py-1.5">
                  <AlertCircle size={13} className="mt-0.5 shrink-0" />
                  <span>{rowError[e.entry]}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Esc 关闭（共享栈，仅最上层响应） */}
      <EscClose onClose={onClose} enabled={!confirmAction} />

      {/* 二次确认：清空 / 彻底删除 */}
      <ConfirmDialog
        open={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === "empty") void doEmpty();
          else void doRemove(confirmAction.entry);
        }}
        title={confirmAction?.type === "empty" ? "清空回收站" : "彻底删除堆栈"}
        message={confirmAction?.type === "empty"
          ? `确定要清空回收站吗？将彻底删除全部 ${entries.length} 项堆栈文件（含 compose 与环境变量），此操作不可恢复。`
          : `确定要彻底删除堆栈「${confirmTarget?.name || ""}」吗？其全部堆栈文件（含 compose 与环境变量）将被删除，此操作不可恢复。`}
        confirmText={confirmAction?.type === "empty" ? (busyEmpty ? "清空中..." : "清空") : "彻底删除"}
        danger
        loading={busyEmpty || confirmBusy}
      />
    </div>
  );
}

/** Esc 接线小桩：把共享栈钩子收敛到弹窗根组件内 */
function EscClose({ onClose, enabled }: { onClose: () => void; enabled: boolean }) {
  useEscapeClose(onClose, 0, enabled);
  return null;
}
