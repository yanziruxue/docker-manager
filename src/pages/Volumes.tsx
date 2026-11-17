import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Database,
  Search,
  Trash2,
  Download,
  Plus,
  HardDrive,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Terminal,
  Info,
  Columns,
  X,
} from "lucide-react";
import type { DockerVolume } from "../types";
import { Tag } from "../components/Badge";
import { ContextMenu, type MenuItem } from "../components/ContextMenu";
import { Modal, ConfirmDialog } from "../components/Modal";
import { CmdOutputModal, useCmdOutput } from "../components/CmdOutputModal";
import { IconButton, EmptyState, FormField, Input, Select, SortableTh } from "../components/UI";
import { LoadingState, ErrorState } from "../components/DataState";
import { formatBytes, parseSizeBytes } from "../transforms";
import { removeVolumeApi, pruneVolumesApi, createVolumeApi } from "../api";
import { addOpLog } from "../opLog";

interface VolumesProps {
  volumes: DockerVolume[];
  loading?: boolean;
  error?: string | null;
  engineId?: string;
  defaultVisibleColumns?: string[];
  onRefresh?: () => void;
  /** v1.53.12：列表滚动时锁定表头（页面设置控制，v1.53.13 起默认开启） */
  lockTableHeader?: boolean;
}

export function Volumes({ volumes, loading, error, engineId, defaultVisibleColumns, onRefresh, lockTableHeader = true }: VolumesProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; volume: DockerVolume } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmCleanUnused, setConfirmCleanUnused] = useState(false);
  const [detailVolume, setDetailVolume] = useState<DockerVolume | null>(null);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const columnPickerRef = useRef<HTMLDivElement>(null);
  const { cmdOutput, showOutput, closeOutput } = useCmdOutput();

  /** 把 dockerode pruneVolumes 的返回格式化为 tail 文本 */
  const formatVolumePrune = (result: any): string => {
    if (!result) return "（无输出）";
    const deleted = Array.isArray(result.VolumesDeleted) ? result.VolumesDeleted : [];
    const space = typeof result.SpaceReclaimed === "number" ? result.SpaceReclaimed : 0;
    const lines: string[] = [];
    if (deleted.length === 0) {
      lines.push("无未关联数据卷需要清理");
    } else {
      lines.push(`已删除 ${deleted.length} 个未关联数据卷：`);
      for (const v of deleted) lines.push(`- ${v}`);
    }
    lines.push(`释放空间：${formatBytes(space)}`);
    return lines.join("\n");
  };

  const handleRemoveVolume = async (volumeName: string) => {
    if (!engineId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await removeVolumeApi(engineId, volumeName);
      setConfirmDelete(null);
      onRefresh?.();
    } catch (e: any) {
      setDeleteError(e.message || "删除失败");
    } finally {
      setDeleting(false);
    }
  };

  const handlePruneVolumes = async () => {
    if (!engineId) return;
    try {
      const result = await pruneVolumesApi(engineId);
      const deleted = Array.isArray(result?.VolumesDeleted) ? result.VolumesDeleted : [];
      addOpLog({ action: "清理未关联数据卷", target: "全部未关联卷", status: "success", engineId });
      setConfirmCleanUnused(false);
      onRefresh?.();
      // 没有未关联卷（0 个被删）时不弹结果窗，弹窗自动关闭；有删除才展示清理明细
      if (deleted.length > 0) {
        showOutput({ title: "清理未关联数据卷", name: "全部未关联卷", output: formatVolumePrune(result) });
      }
    } catch (e: any) {
      addOpLog({ action: "清理未关联数据卷", target: "全部未关联卷", status: "failed", detail: e.message || "清理失败", engineId });
      showOutput({ title: "清理未关联数据卷", name: "全部未关联卷", output: e.message || "清理失败", failed: true });
      setConfirmCleanUnused(false);
    }
  };

  // 操作列已移除（v1.42.13）：所有操作统一走行右键菜单
  type ColumnKey = "name" | "driver" | "mountpoint" | "size" | "associatedContainers" | "createdAt";
  const allColumns: { key: ColumnKey; label: string }[] = [
    { key: "name", label: "卷名称" },
    { key: "driver", label: "驱动" },
    { key: "mountpoint", label: "挂载点" },
    { key: "size", label: "大小" },
    { key: "associatedContainers", label: "关联容器" },
    { key: "createdAt", label: "创建时间" },
  ];

  const defaultSet = defaultVisibleColumns && defaultVisibleColumns.length > 0
    ? new Set(defaultVisibleColumns as ColumnKey[])
    : new Set(allColumns.map(c => c.key));

  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(defaultSet);

  // settings 异步加载：刷新后首挂时 defaultVisibleColumns 可能仍为 undefined（settings 未就绪），
  // 初始 state 落到「全部列」；settings 就绪后同步一次默认列，避免刷新后列显隐丢失。
  const appliedVolumesDefaultRef = useRef(false);
  useEffect(() => {
    if (appliedVolumesDefaultRef.current) return;
    if (defaultVisibleColumns && defaultVisibleColumns.length > 0) {
      setVisibleColumns(new Set(defaultVisibleColumns as ColumnKey[]));
      appliedVolumesDefaultRef.current = true;
    }
  }, [defaultVisibleColumns]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (columnPickerRef.current && !columnPickerRef.current.contains(e.target as Node)) {
        setShowColumnPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const toggleColumn = (key: ColumnKey) => {
    const next = new Set(visibleColumns);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setVisibleColumns(next);
  };

  // 表头点击排序（与容器/堆栈页同模式）：sortKey=null 保持原始顺序；同列再点翻转方向
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 1 ? -1 : 1));
    else { setSortKey(key); setSortDir(1); }
  };

  const filtered = useMemo(() => {
    const list = volumes.filter((v) => {
      const matchSearch =
        v.name.toLowerCase().includes(search.toLowerCase()) ||
        v.driver.toLowerCase().includes(search.toLowerCase()) ||
        v.associatedContainers.some((c) => c.toLowerCase().includes(search.toLowerCase()));
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "inuse" && v.inUse) ||
        (statusFilter === "unused" && !v.inUse);
      return matchSearch && matchStatus;
    });
    if (!sortKey) return list;
    const dir = sortDir;
    const val = (v: DockerVolume): string | number => {
      switch (sortKey) {
        case "name": return v.name.toLowerCase();
        case "driver": return v.driver.toLowerCase();
        case "mountpoint": return v.mountpoint.toLowerCase();
        case "size": return parseSizeBytes(v.size);
        case "associatedContainers": return v.associatedContainers.length;
        case "createdAt": return v.createdTs;
        default: return "";
      }
    };
    return [...list].sort((a, b) => {
      const va = val(a), vb = val(b);
      if (va < vb) return -dir;
      if (va > vb) return dir;
      return 0;
    });
  }, [volumes, search, statusFilter, sortKey, sortDir]);

  // ===== 批量操作（数据卷）=====
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batchBusy, setBatchBusy] = useState(false);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };
  // 全选/取消判断走 id 维度（与镜像页同构）：`selected.size === filtered.length` 在
  // 跨筛选残留已选时可能数值巧合相等而误显「全选」，且取消会清掉筛选范围外的选择（v1.43.12）。
  const filteredIds = useMemo(() => new Set(filtered.map((v) => v.id)), [filtered]);
  const allFilteredSelected = filteredIds.size > 0 && [...filteredIds].every((id) => selected.has(id));
  const someFilteredSelected = [...filteredIds].some((id) => selected.has(id));
  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      // 取消：仅移除当前筛选结果覆盖的 id，保留筛选范围外已勾选的数据卷
      const next = new Set(selected);
      for (const id of filteredIds) next.delete(id);
      setSelected(next);
    } else {
      // 全选：合并入已选（不清空筛选范围外的选择）
      setSelected(new Set([...selected, ...filteredIds]));
    }
  };
  const selectedVolumes = useMemo(() => volumes.filter((v) => selected.has(v.id)), [volumes, selected]);

  /** 批量删除：跳过 in-use（被容器引用）数据卷，逐个删除并汇总 */
  const batchDeleteVolume = async () => {
    if (!engineId || selected.size === 0) return;
    setBatchBusy(true);
    const lines: string[] = [];
    let ok = 0, fail = 0, skipped = 0;
    try {
      for (const v of selectedVolumes) {
        if (v.inUse) { skipped++; lines.push(`- 跳过（使用中）: ${v.name}`); continue; }
        try {
          await removeVolumeApi(engineId, v.name);
          ok++; lines.push(`✓ ${v.name}`);
        } catch (e: any) {
          fail++; lines.push(`✗ ${v.name}: ${e.message || "删除失败"}`);
        }
      }
      lines.unshift(`删除成功 ${ok} 个，失败 ${fail} 个，跳过（使用中）${skipped} 个`);
      addOpLog({ action: "批量删除数据卷", target: `${ok} 个`, status: fail > 0 ? "failed" : "success", engineId });
      showOutput({ title: "批量删除数据卷", name: `${ok} 个`, output: lines.join("\n"), failed: fail > 0 });
      setConfirmBatchDelete(false);
      setSelected(new Set());
      onRefresh?.();
    } finally {
      setBatchBusy(false);
    }
  };

  /** 把 formatBytes 产物（如 "12.3 MB"）解析回字节数，用于「总占用空间」汇总 */
  const parseSizeToBytes = (s?: string): number | null => {
    if (!s || s === "—") return null;
    const m = s.match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/);
    if (!m) return null;
    const units: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
    return parseFloat(m[1]) * (units[m[2]] || 1);
  };
  const sizedBytes = volumes.map((v) => parseSizeToBytes(v.size)).filter((n): n is number => n !== null);
  const totalSizeBytes = sizedBytes.reduce((a, b) => a + b, 0);
  const unusedCount = volumes.filter((v) => !v.inUse).length;

  const getVolumeMenuItems = (volume: DockerVolume): MenuItem[] => {
    const items: MenuItem[] = [];
    items.push({ label: "查看详情", icon: <Info size={14} />, onClick: () => setDetailVolume(volume) });
    items.push({ label: "检查使用情况", icon: <Search size={14} />, onClick: () => {} });
    items.push({ separator: true });
    if (volume.inUse) {
      items.push({ label: "查看关联容器", icon: <ChevronRight size={14} />, onClick: () => {} });
    }
    items.push({ label: "导出快照", icon: <Download size={14} />, onClick: () => {} });
    items.push({ separator: true });
    if (!volume.inUse) {
      items.push({ label: "删除", icon: <Trash2 size={14} />, danger: true, onClick: () => setConfirmDelete(volume.id) });
    } else {
      items.push({ label: "删除", icon: <Trash2 size={14} />, danger: true, disabled: true, onClick: () => {} });
    }
    return items;
  };

  if (loading && volumes.length === 0) return <LoadingState message="正在加载数据卷列表..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="p-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
              <Database size={20} className="text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-700">{volumes.length}</p>
              <p className="text-xs text-slate-400">数据卷总数</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
              <CheckCircle2 size={20} className="text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-700">{volumes.filter((v) => v.inUse).length}</p>
              <p className="text-xs text-slate-400">已关联</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
              <AlertTriangle size={20} className="text-amber-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-700">{unusedCount}</p>
              <p className="text-xs text-slate-400">未关联</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
              <HardDrive size={20} className="text-purple-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-700">{sizedBytes.length > 0 ? formatBytes(totalSizeBytes) : "—"}</p>
              <p className="text-xs text-slate-400">总占用空间{sizedBytes.length < volumes.length && volumes.length > 0 ? `（${sizedBytes.length}/${volumes.length} 已统计）` : ""}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索卷名、驱动或容器..."
              className="w-64 pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-white"
          >
            <option value="all">全部</option>
            <option value="inuse">已关联</option>
            <option value="unused">未关联</option>
          </select>
          <span className="text-sm text-slate-400">{filtered.length} 个数据卷</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Column Picker */}
          <div className="relative" ref={columnPickerRef}>
            <button
              onClick={() => setShowColumnPicker(!showColumnPicker)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <Columns size={14} /> 列
            </button>
            {showColumnPicker && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-slate-200 z-30 p-2">
                <div className="flex items-center justify-between mb-1 px-2 py-1">
                  <span className="text-xs font-semibold text-slate-500">显示列</span>
                  <button onClick={() => setShowColumnPicker(false)} className="text-slate-400 hover:text-slate-600">
                    <X size={12} />
                  </button>
                </div>
                {allColumns.map((col) => (
                  <label key={col.key} className="flex items-center gap-2 px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={visibleColumns.has(col.key)}
                      onChange={() => toggleColumn(col.key)}
                      className="rounded border-slate-300 text-blue-500 focus:ring-blue-500"
                    />
                    {col.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={() => setConfirmCleanUnused(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-amber-600 border border-amber-200 rounded-lg hover:bg-amber-50 transition-colors"
          >
            <AlertTriangle size={14} /> 清理未关联卷 ({unusedCount})
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600"
          >
            <Plus size={14} /> 新建数据卷
          </button>
        </div>
      </div>

      {/* 批量操作条（选中数据卷后出现） */}
      {selected.size > 0 && (
        <div className="flex items-center gap-2 flex-wrap bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5">
          <span className="text-sm text-blue-700 font-medium">已选中 {selected.size} 个数据卷</span>
          <div className="w-px h-5 bg-blue-200 mx-1" />
          <button onClick={() => setConfirmBatchDelete(true)} disabled={batchBusy} className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700 disabled:opacity-50"><Trash2 size={14} /> 删除</button>
          <button onClick={() => setSelected(new Set())} title="取消选择" aria-label="取消选择" className="ml-auto p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-blue-100 transition-colors">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Volume Table */}
      {/* v1.46.5 响应式紧凑化：cq-root 使表格可用宽 <1280px 时自动切紧凑显示 */}
      {/* v1.53.12：锁定表头时两层 overflow 都换 clip——clip 不建滚动容器，让 thead sticky 穿透到 main 吸顶 */}
      <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${lockTableHeader ? "overflow-clip" : "overflow-hidden"}`}>
        <div className={`${lockTableHeader ? "overflow-x-clip" : "overflow-x-auto"} cq-root`}>
          <table className="w-full min-w-[700px]">
            <thead className={lockTableHeader ? "sticky-table-lock" : undefined}>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    ref={(el) => { if (el) el.indeterminate = someFilteredSelected && !allFilteredSelected; }}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-blue-500 focus:ring-blue-500"
                  />
                </th>
                {visibleColumns.has("name") && <SortableTh label="卷名称" sortKey={sortKey} dir={sortDir} sortId="name" onSort={toggleSort} className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-5 py-3 whitespace-nowrap" />}
                {visibleColumns.has("driver") && <SortableTh label="驱动" sortKey={sortKey} dir={sortDir} sortId="driver" onSort={toggleSort} className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 py-3 whitespace-nowrap" />}
                {visibleColumns.has("mountpoint") && <SortableTh label="挂载点" sortKey={sortKey} dir={sortDir} sortId="mountpoint" onSort={toggleSort} className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 py-3 whitespace-nowrap" />}
                {visibleColumns.has("size") && <SortableTh label="大小" sortKey={sortKey} dir={sortDir} sortId="size" onSort={toggleSort} className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 py-3 whitespace-nowrap" />}
                {visibleColumns.has("associatedContainers") && <SortableTh label="关联容器" sortKey={sortKey} dir={sortDir} sortId="associatedContainers" onSort={toggleSort} className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 py-3 whitespace-nowrap" />}
                {visibleColumns.has("createdAt") && <SortableTh label="创建时间" sortKey={sortKey} dir={sortDir} sortId="createdAt" onSort={toggleSort} className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 py-3 whitespace-nowrap" />}
              </tr>
            </thead>
            <tbody>
              {filtered.map((volume) => (
                <tr
                  key={volume.id}
                  className={`hover:bg-slate-50/50 transition-colors cursor-context-menu border-b border-slate-50 last:border-0 ${selected.has(volume.id) ? "bg-blue-50/50" : ""}`}
                  onContextMenu={(e) => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, volume }); }}
                >
                  <td className="w-10 px-3 py-3" onClick={(e) => { e.stopPropagation(); toggleSelect(volume.id); }}>
                    <input
                      type="checkbox"
                      readOnly
                      checked={selected.has(volume.id)}
                      className="rounded border-slate-300 text-blue-500 focus:ring-blue-500 pointer-events-none"
                    />
                  </td>
                  {visibleColumns.has("name") && (
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Database size={14} className={`shrink-0 ${volume.inUse ? "text-blue-400" : "text-slate-300"}`} />
                        <span
                          title={volume.name}
                          className="text-sm font-medium text-slate-700 font-mono truncate max-w-[160px] whitespace-nowrap cq-w220"
                        >
                          {volume.name}
                        </span>
                        {volume.labels?.some((l) => l.key === "com.docker.compose.project") && (
                          <Tag text={volume.labels.find((l) => l.key === "com.docker.compose.project")?.value || ""} color="purple" />
                        )}
                      </div>
                    </td>
                  )}
                  {visibleColumns.has("driver") && (
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="text-xs text-slate-500 font-mono">{volume.driver}</span>
                    </td>
                  )}
                  {visibleColumns.has("mountpoint") && (
                    <td className="px-3 py-3">
                      <span className="text-xs font-mono text-slate-400 truncate block max-w-[160px] whitespace-nowrap cq-w200">{volume.mountpoint}</span>
                    </td>
                  )}
                  {visibleColumns.has("size") && (
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="text-xs text-slate-500">{volume.size || "—"}</span>
                    </td>
                  )}
                  {visibleColumns.has("associatedContainers") && (
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {volume.associatedContainers.length > 0
                          ? volume.associatedContainers.map((c) => (
                              <span key={c} className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-600 rounded">
                                {c}
                              </span>
                            ))
                          : <span className="text-xs text-slate-300">—</span>
                        }
                      </div>
                    </td>
                  )}
                  {visibleColumns.has("createdAt") && (
                    <td className="px-3 py-3 whitespace-nowrap">
                      {/* v1.46.5 响应式紧凑化：宽屏显示完整时间戳，表格可用宽 <1280px 只显年-月-日（原文进 title） */}
                      <span className="text-xs text-slate-500" title={volume.createdAt}>
                        <span className="cq-full">{volume.createdAt || "—"}</span>
                        <span className="cq-compact">{volume.createdAt ? volume.createdAt.slice(0, 10) : "—"}</span>
                      </span>
                    </td>
                  )}
                  {/* 操作列已移除：所有操作统一走右键菜单 */}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <EmptyState icon={<Database size={28} />} title="未找到匹配的数据卷" description="尝试调整搜索条件或新建数据卷" />
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={getVolumeMenuItems(contextMenu.volume)}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Volume Detail Modal */}
      {detailVolume && (
        <Modal open={true} onClose={() => setDetailVolume(null)} title={`数据卷详情 - ${detailVolume.name}`} size="lg">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-400 mb-1">驱动</p>
                <p className="text-sm font-mono text-slate-700">{detailVolume.driver}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-400 mb-1">大小</p>
                <p className="text-sm font-mono text-slate-700">{detailVolume.size || "—"}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg col-span-2">
                <p className="text-xs text-slate-400 mb-1">挂载点</p>
                <p className="text-sm font-mono text-slate-700 break-all">{detailVolume.mountpoint}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-400 mb-1">创建时间</p>
                <p className="text-sm text-slate-700">{detailVolume.createdAt || "—"}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-400 mb-1">状态</p>
                <p className={`text-sm font-medium ${detailVolume.inUse ? "text-green-600" : "text-amber-500"}`}>
                  {detailVolume.inUse ? "已关联" : "未关联"}
                </p>
              </div>
            </div>
            {detailVolume.associatedContainers.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">关联容器</p>
                <div className="space-y-1">
                  {detailVolume.associatedContainers.map((c) => (
                    <div key={c} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg">
                      <Database size={14} className="text-slate-400" />
                      <span className="text-sm font-mono text-slate-700">{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {detailVolume.labels && detailVolume.labels.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">标签</p>
                <div className="space-y-1">
                  {detailVolume.labels.map((label, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg">
                      <span className="text-xs font-mono text-slate-500">{label.key}</span>
                      <span className="text-xs text-slate-400">=</span>
                      <span className="text-xs font-mono text-slate-700">{label.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {detailVolume.options && detailVolume.options.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">驱动选项</p>
                <div className="space-y-1">
                  {detailVolume.options.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg">
                      <span className="text-xs font-mono text-slate-500">{opt.key}</span>
                      <span className="text-xs text-slate-400">=</span>
                      <span className="text-xs font-mono text-slate-700">{opt.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
              <button className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                <Terminal size={14} /> 终端
              </button>
              <button className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                <Download size={14} /> 导出快照
              </button>
              <button
                onClick={() => { setConfirmDelete(detailVolume.id); setDeleteError(null); setDetailVolume(null); }}
                disabled={detailVolume.inUse}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg ml-auto transition-colors ${
                  detailVolume.inUse
                    ? "text-slate-300 bg-slate-100 cursor-not-allowed"
                    : "text-white bg-red-500 hover:bg-red-600"
                }`}
              >
                <Trash2 size={14} /> 删除卷
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => { setConfirmDelete(null); setDeleteError(null); }}
        onConfirm={() => { if (confirmDelete) { handleRemoveVolume(confirmDelete); } }}
        title="删除数据卷"
        message="确定要删除此数据卷吗？删除后数据将不可恢复。仅未关联的卷可以删除。"
        confirmText="删除"
        danger
        loading={deleting}
        errorMessage={deleteError}
      />

      {/* Clean Unused Confirmation */}
      <ConfirmDialog
        open={confirmCleanUnused}
        onClose={() => setConfirmCleanUnused(false)}
        onConfirm={() => { handlePruneVolumes(); setConfirmCleanUnused(false); }}
        title="清理未关联数据卷"
        message={`将删除 ${unusedCount} 个未关联的数据卷。此操作不可撤销。`}
        confirmText="清理"
        danger
      />

      {/* 批量删除数据卷确认 */}
      <ConfirmDialog
        open={confirmBatchDelete}
        onClose={() => setConfirmBatchDelete(false)}
        onConfirm={batchDeleteVolume}
        title="批量删除数据卷"
        message={`确定要删除选中的 ${selected.size} 个数据卷吗？被容器占用的卷会被跳过，此操作不可撤销。`}
        confirmText="批量删除"
        danger
        loading={batchBusy}
      />

      {/* 命令输出弹窗（清理未关联数据卷的 tail 文本） */}
      <CmdOutputModal data={cmdOutput} onClose={closeOutput} />

      {/* Create Volume Modal */}
      {showCreate && (
        <Modal open={true} onClose={() => setShowCreate(false)} title="新建数据卷" size="md">
          <CreateVolumeForm onClose={() => setShowCreate(false)} engineId={engineId} onRefresh={onRefresh} />
        </Modal>
      )}
    </div>
  );
}

function CreateVolumeForm({ onClose, engineId, onRefresh }: { onClose: () => void; engineId?: string; onRefresh?: () => void }) {
  const [name, setName] = useState("");
  const [driver, setDriver] = useState("local");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!name.trim() || !engineId) return;
    setCreating(true);
    setError("");
    try {
      await createVolumeApi(engineId, name.trim(), driver);
      onClose();
      onRefresh?.();
    } catch (err: any) {
      setError(err.message || "创建失败");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="px-3 py-2 text-sm text-red-600 bg-red-50 rounded-lg border border-red-100">
          {error}
        </div>
      )}
      <FormField label="卷名称" required>
        <Input value={name} onChange={setName} placeholder="如: my-data-volume" />
      </FormField>
      <FormField label="驱动">
        <Select
          value={driver}
          onChange={setDriver}
          options={[
            { value: "local", label: "local（本地）" },
          ]}
        />
      </FormField>
      <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
        <button onClick={onClose} disabled={creating} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50">取消</button>
        <button
          onClick={handleCreate}
          disabled={!name.trim() || creating}
          className="px-4 py-2 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {creating ? "创建中..." : "创建"}
        </button>
      </div>
    </div>
  );
}
