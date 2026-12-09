/**
 * 浏览器书签导入弹窗（v1.57.0，照搬 FlatNas「导入书签」）：
 *  - 前端解析浏览器导出的 Netscape 书签 HTML（Chrome/Edge/Firefox 通用格式）；
 *  - 一级/二级文件夹 → 分组（上限 40），书签 → 卡片（总上限 200，去重）；
 *  - 导入为独立分区「书签导入 <日期>」，追加到现有分区之后，不覆盖已有数据。
 * 弹窗约定：遮罩不挂 onClick（仅 X/取消/导入关闭）、Esc 走 useEscapeClose 共享栈。
 */
import { useEscapeClose } from "../hooks/useEscapeClose";
import type { NavAppItem, NavZone } from "../types";
import { X } from "lucide-react";
import { useRef, useState } from "react";

interface ParsedFolder {
  name: string;
  links: { name: string; url: string }[];
}

/** 解析 Netscape 书签 HTML：一级/二级文件夹 → 分组 */
function parseBookmarksHtml(html: string): ParsedFolder[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const folders: ParsedFolder[] = [];
  // 顶层 DT > H3 + DL 结构；也兼容无文件夹（H3 之前的直接 A 标签 → 「未分类」）
  const rootDls = Array.from(doc.querySelectorAll("body > dl, body > div > dl, dl"));
  const seen = new Set<string>();
  const collectDl = (dl: Element, prefix: string) => {
    // 文件夹名 = 包裹 DT 内的 H3；顶层直链归「未分类」
    const h3Text = dl.closest("dt")?.querySelector("h3")?.textContent?.trim() || "";
    const folderName = (prefix ? `${prefix} / ` : "") + (h3Text || "未分类");
    const links: ParsedFolder["links"] = [];
    // 直接子 A
    dl.querySelectorAll(":scope > dt > a").forEach((a) => {
      const url = (a.getAttribute("href") || "").trim();
      const name = (a.textContent || "").trim() || url.replace(/^https?:\/\//, "").split("/")[0];
      if (url && /^https?:\/\//.test(url) && !seen.has(url)) {
        seen.add(url);
        links.push({ name: name.slice(0, 60), url: url.slice(0, 500) });
      }
    });
    if (links.length) folders.push({ name: folderName.slice(0, 40), links });
    // 二级文件夹（递归一层，防爆炸）
    if (prefix.split(" / ").length <= 2) {
      dl.querySelectorAll(":scope > dt > dl").forEach((sub) => collectDl(sub, folderName));
    }
  };
  // 找最外层 DL（书签栏所在），遍历其子文件夹
  const topDl = doc.querySelector("dl");
  if (topDl) {
    // 顶层直链
    const topLinks: ParsedFolder["links"] = [];
    topDl.querySelectorAll(":scope > dt > a").forEach((a) => {
      const url = (a.getAttribute("href") || "").trim();
      const name = (a.textContent || "").trim() || url.replace(/^https?:\/\//, "").split("/")[0];
      if (url && /^https?:\/\//.test(url) && !seen.has(url)) {
        seen.add(url);
        topLinks.push({ name: name.slice(0, 60), url: url.slice(0, 500) });
      }
    });
    if (topLinks.length) folders.push({ name: "未分类", links: topLinks });
    topDl.querySelectorAll(":scope > dt > dl").forEach((sub) => collectDl(sub, ""));
  }
  return folders;
}

export function NavBookmarkImportModal({
  existingZones,
  onSave,
  onClose,
}: {
  existingZones: NavZone[];
  onSave: (next: NavZone[]) => void;
  onClose: () => void;
}) {
  useEscapeClose(onClose);
  const [parsed, setParsed] = useState<ParsedFolder[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setErr("");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const folders = parseBookmarksHtml(String(reader.result || ""));
        const total = folders.reduce((s, f) => s + f.links.length, 0);
        if (!folders.length || !total) {
          setErr("未在文件中解析到书签链接，请确认是浏览器「导出书签」生成的 HTML 文件");
          setParsed(null);
          return;
        }
        setParsed(folders.slice(0, 40));
      } catch {
        setErr("书签文件解析失败");
        setParsed(null);
      }
    };
    reader.onerror = () => setErr("文件读取失败");
    reader.readAsText(file);
    e.target.value = "";
  };

  const doImport = () => {
    if (!parsed) return;
    const gen = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    let quota = 200;
    const groups = parsed.slice(0, 40).map((f) => ({
      id: gen(),
      name: f.name,
      apps: f.links.slice(0, Math.max(0, quota)).map((l): NavAppItem => {
        quota -= 1;
        return { id: gen(), name: l.name, url: l.url, icon: "", kind: "self" as const };
      }),
    }));
    const d = new Date();
    const zoneName = `书签导入 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const zone: NavZone = { id: gen(), name: zoneName, groups };
    onSave([...(existingZones || []), zone]);
    onClose();
  };

  const total = parsed ? parsed.reduce((s, f) => s + f.links.length, 0) : 0;
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
          <h4 className="text-sm font-semibold text-slate-800">导入浏览器书签</h4>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600" title="关闭">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-[12px] text-slate-500 leading-relaxed">
            先在浏览器中「导出书签」得到 HTML 文件（Chrome / Edge：书签管理器 → 导出书签；Firefox：书签 → 管理所有书签 → 导出），再在此上传。
            导入后生成独立分区「书签导入 &lt;日期&gt;」，不影响现有分区。
          </p>
          <input ref={fileRef} type="file" accept=".html,.htm,text/html" className="hidden" onChange={onPick} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 text-xs text-white bg-rose-500 rounded-lg hover:bg-rose-600"
          >
            选择书签 HTML 文件
          </button>
          {fileName && <p className="text-[11px] text-slate-400">已选择：{fileName}</p>}
          {err && <p className="text-[11px] text-red-500">{err}</p>}
          {parsed && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5">
              <p className="text-[12px] font-medium text-slate-600">
                解析到 {parsed.length} 个分组 · 共 {total} 条书签（上限 40 组 / 200 条，超出自动截断）
              </p>
              <div className="max-h-[200px] overflow-y-auto space-y-0.5">
                {parsed.map((f) => (
                  <p key={f.name} className="text-[11px] text-slate-500 truncate" title={f.name}>
                    · {f.name}（{f.links.length}）
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
            取消
          </button>
          <button
            type="button"
            onClick={doImport}
            disabled={!parsed}
            className="px-3 py-1.5 text-sm text-white bg-rose-500 rounded-lg hover:bg-rose-600 disabled:opacity-40"
          >
            导入
          </button>
        </div>
      </div>
    </div>
  );
}
