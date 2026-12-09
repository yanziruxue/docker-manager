/**
 * 导航页侧边栏（v1.57.0，照搬 FlatNas 侧边栏与快捷分组）：
 *  - 默认收起为左侧图标栏，鼠标悬停展开；点击栏底按钮或快捷键 Ctrl+B 固定展开/收起（pinned）；
 *  - 双视图切换：书签视图（全部卡片平铺，按分区/分组分节）/ 分组导航（分区 → 分组树）；
 *  - 快捷分组：添加分组、添加书签（复用现有弹窗入口）；分区行支持拖拽排序与置顶（整体落盘）；
 *  - 首页入口：一键回到仪表盘顶部。
 * 防误关约定不适用（非弹窗）；Ctrl+B 在输入框聚焦时忽略。
 */
import { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronsLeft, ChevronsRight, LayoutGrid, Pin, Plus, Tag } from "lucide-react";
import type { NavZone } from "../types";

export function NavSidebar({
  zones,
  isAll,
  effectiveTab,
  editMode,
  onSelectZone,
  onAddApp,
  onOpenGroupSettings,
  onReorderZones,
  onImportBookmarks,
}: {
  zones: NavZone[];
  /** 当前是否为「全部」视图 */
  isAll: boolean;
  /** 当前选中分区 id（深链/标签条同步） */
  effectiveTab: string;
  editMode: boolean;
  onSelectZone: (zoneId: string) => void;
  onAddApp: () => void;
  onOpenGroupSettings: () => void;
  /** 拖拽排序/置顶后整体落盘 */
  onReorderZones: (next: NavZone[]) => void;
  onImportBookmarks: () => void;
}) {
  const [pinned, setPinned] = useState(false); // Ctrl+B / 按钮固定展开
  const [hovered, setHovered] = useState(false); // 悬停临时展开
  const [view, setView] = useState<"bookmarks" | "groups">("groups");
  const [dragId, setDragId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Ctrl+B 切换固定展开（输入框/文本域聚焦时忽略，避免打断输入快捷键习惯）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "b" || e.key === "B")) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
        e.preventDefault();
        setPinned((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const expanded = pinned || hovered;
  const pinZone = (id: string) => {
    const z = zones.find((x) => x.id === id);
    if (!z) return;
    onReorderZones([z, ...zones.filter((x) => x.id !== id)]);
  };
  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const from = zones.findIndex((z) => z.id === dragId);
    const to = zones.findIndex((z) => z.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...zones];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onReorderZones(next);
    setDragId(null);
  };

  return (
    <>
      {/* 收起态：左侧细图标条（悬停展开，与展开态共用同一容器避免跳动） */}
      <div
        className={`fixed left-0 top-14 bottom-0 z-[780] flex flex-col transition-all duration-200 ${
          expanded ? "w-[232px]" : "w-[44px]"
        }`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        data-nav-sidebar
      >
        <div
          className={`flex-1 flex flex-col rounded-r-2xl shadow-lg border border-white/40 backdrop-blur-md bg-white/85 overflow-hidden ${
            expanded ? "" : "items-center"
          }`}
        >
          {/* 顶部：视图切换（收起态显示图标） */}
          <div className={`flex items-center gap-1 px-2 py-2 ${expanded ? "" : "flex-col"}`}>
            <button
              type="button"
              onClick={() => setView("groups")}
              className={`p-1.5 rounded-lg transition-colors ${
                view === "groups" ? "bg-rose-50 text-rose-600" : "text-slate-400 hover:text-slate-600"
              }`}
              title="分组导航视图"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => setView("bookmarks")}
              className={`p-1.5 rounded-lg transition-colors ${
                view === "bookmarks" ? "bg-rose-50 text-rose-600" : "text-slate-400 hover:text-slate-600"
              }`}
              title="书签视图"
            >
              <Bookmark size={15} />
            </button>
            {expanded && (
              <span className="text-[11px] font-semibold text-slate-500 ml-1 truncate">
                {view === "groups" ? "分组导航" : "书签视图"}
              </span>
            )}
          </div>

          {/* 主体列表 */}
          <div ref={scrollRef} className={`flex-1 overflow-y-auto px-2 pb-2 ${expanded ? "" : "opacity-0 pointer-events-none"}`}>
            {view === "groups" ? (
              <div className="space-y-1">
                {zones.map((z) => {
                  const active = !isAll && z.id === effectiveTab;
                  const count = (z.groups || []).reduce((s, g) => s + (g.apps?.length || 0), 0);
                  return (
                    <div
                      key={z.id}
                      draggable={editMode}
                      onDragStart={() => setDragId(z.id)}
                      onDragOver={(e) => editMode && e.preventDefault()}
                      onDrop={() => editMode && handleDrop(z.id)}
                      onClick={() => onSelectZone(z.id)}
                      className={`group/zrow flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                        active ? "bg-rose-50 text-rose-600" : "text-slate-600 hover:bg-white"
                      } ${dragId === z.id ? "opacity-40" : ""}`}
                      title={editMode ? `编辑态可拖拽排序：${z.name}` : z.name}
                    >
                      <Tag size={13} className="flex-shrink-0" />
                      <span className="flex-1 min-w-0 text-[12px] font-medium truncate">{z.name}</span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{count}</span>
                      {editMode && (
                        <span className="hidden group-hover/zrow:flex items-center gap-0.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); pinZone(z.id); }}
                            className="p-0.5 text-slate-300 hover:text-amber-500"
                            title="置顶该分区"
                          >
                            <Pin size={11} />
                          </button>
                        </span>
                      )}
                    </div>
                  );
                })}
                {/* 当前分区下的分组列表（分组导航视图附属） */}
                {(() => {
                  const az = zones.find((z) => z.id === effectiveTab);
                  if (!az || isAll) return null;
                  return (
                    <div className="mt-2 border-t border-slate-100 pt-2 space-y-0.5">
                      <p className="text-[10px] text-slate-400 px-2">「{az.name}」的分组</p>
                      {az.groups.map((g) => (
                        <div
                          key={g.id}
                          onClick={() => onSelectZone(az.id)}
                          className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-slate-500 hover:bg-white cursor-pointer"
                          title={`${g.name}（${g.apps?.length || 0} 个项目）`}
                        >
                          <span className="w-1 h-1 rounded-full bg-slate-300 flex-shrink-0" />
                          <span className="flex-1 min-w-0 text-[11px] truncate">{g.name}</span>
                          <span className="text-[10px] text-slate-300 flex-shrink-0">{g.apps?.length || 0}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* 书签视图：全部卡片平铺，按分区/分组分节；点击直达外网地址 */
              <div className="space-y-2">
                {zones.flatMap((z) =>
                  (z.groups || []).map((g) => (
                    <div key={g.id}>
                      <p className="text-[10px] text-slate-400 px-1 py-0.5 truncate" title={`${z.name} · ${g.name}`}>
                        {z.name} · {g.name}
                      </p>
                      {(g.apps || []).map((a) => (
                        <a
                          key={a.id}
                          href={a.url || "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => { if (!a.url) e.preventDefault(); }}
                          className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-slate-600 hover:bg-white"
                          title={a.url}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-300 flex-shrink-0" />
                          <span className="flex-1 min-w-0 text-[12px] truncate">{a.name}</span>
                        </a>
                      ))}
                    </div>
                  )),
                )}
              </div>
            )}
          </div>

          {/* 底部：快捷操作 + 首页 + 展开/收起 */}
          <div className={`border-t border-slate-100 px-2 py-2 space-y-1 ${expanded ? "" : "flex flex-col items-center opacity-100"}`}>
            {expanded ? (
              <>
                <button
                  type="button"
                  onClick={onAddApp}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] text-rose-600 hover:bg-rose-50"
                  title="添加项目（加入当前分区首个分组）"
                >
                  <Plus size={13} /> 添加书签
                </button>
                <button
                  type="button"
                  onClick={onOpenGroupSettings}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] text-slate-600 hover:bg-slate-100"
                  title="分区与分组设置（新建分组等）"
                >
                  <Tag size={13} /> 添加分组
                </button>
                <button
                  type="button"
                  onClick={onImportBookmarks}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] text-slate-600 hover:bg-slate-100"
                  title="从浏览器导出的书签 HTML 导入"
                >
                  <Bookmark size={13} /> 导入书签
                </button>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] text-slate-600 hover:bg-slate-100"
                  title="回到仪表盘顶部"
                >
                  <ChevronsRight size={13} className="rotate-90" /> 首页
                </button>
                <button
                  type="button"
                  onClick={() => setPinned(false)}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] text-slate-400 hover:bg-slate-100"
                  title={`收起侧边栏（Ctrl+B 固定切换）`}
                >
                  <ChevronsLeft size={13} /> 收起（Ctrl+B）
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setPinned(true)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  title="展开侧边栏（Ctrl+B 固定切换）"
                >
                  <ChevronsRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  title="回到仪表盘顶部"
                >
                  <ChevronsRight size={14} className="rotate-90" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
