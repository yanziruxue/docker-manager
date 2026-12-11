import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  Play,
  Square,
  RotateCw,
  Download,
  Edit3,
  Copy,
  Trash2,
  Globe,
  GitBranch,
  Search,
  Plus,
  Upload,
  Info,
  Lock,
  RefreshCw,
  Package,
  Hammer,
  Layers,
  AlertCircle,
  CheckCircle2,
  FileCode,
  FileText,
  Settings as SettingsIcon,
  Bell,
  Wrench,
  CheckSquare,
  Square as SquareIcon,
  X,
  Filter,
  Loader2,
  Code,
  ArrowLeftRight,
  Columns,
} from "lucide-react";
import type {
  Stack,
  StackContainer,
  ResourceTag,
  ComposeTemplate,
  ComposeInsertPosition,
  StackSettings,
  StackWebUILabel,
} from "../types";
import { convert, type ConvertResult } from "../lib/compose-convert";
import { copyText, selectNodeText } from "../lib/clipboard";
import { normalizeInsert, insertPositionLabel } from "../lib/compose-template";
import { formatBytes, transformStacks } from "../transforms";
import {
  createStackApi,
  createStackFromBackupApi,
  streamStackActions,
  removeStackApi,
  saveStackComposeApi,
  saveStackEnvApi,
  saveStackSettingsApi,
  uploadStackIconApi,
  backupStackApi,
  batchStackActionApi,
  containerActionApi,
  fetchContainerLogs,
  fetchEngineStacks,
} from "../api";
import type { CustomIconEntry } from "../custom-icons";
import { IconAutoComplete } from "../components/IconAutoComplete";
import { NavIconDownloadModal } from "../components/NavIconDownloadModal";
import { addOpLog } from "../opLog";
import { StatusBadge, Tag } from "../components/Badge";
import { ContextMenu, type MenuItem } from "../components/ContextMenu";
import { Modal, ConfirmDialog } from "../components/Modal";
import { StackTrashModal } from "../components/StackTrashModal";
import { CmdOutputModal, useCmdOutput } from "../components/CmdOutputModal";
import { IconButton, EmptyState, FormField, Input, Select, SortableTh } from "../components/UI";
import { TagGroup, TagSelect } from "../components/TagPicker";
import { LoadingState, ErrorState } from "../components/DataState";
import { YamlEditor } from "../components/YamlEditor";
import { EnvEditor } from "../components/EnvEditor";
import { LogTerminal } from "../components/LogTerminal";
import { StackContainersModal } from "../components/StackContainersModal";
import { sortStacks } from "../lib/stack-sort";

/* ---------------- 堆栈图标：SVG 代码支持 ----------------
 * 图标字段（settings.iconUrl）本质是一个图片 URL 字符串，后端原样存进 meta.icon，
 * 因此把 SVG 源码编码成 data URI 存进去即可，后端无需任何改动，<img src> 也能直接渲染。
 * ------------------------------------------------------ */

/** 内嵌 SVG 图标的最大体积（100KB）。过大会撑大 meta 文件并拖慢列表接口 */
const MAX_SVG_BYTES = 100 * 1024;

/** 判断一段文本是否为 SVG 源码（而非 URL / 文件路径） */
function isSvgCode(text: string): boolean {
  const t = text.trim();
  return /^<\?xml[\s\S]*<svg[\s>]/i.test(t) || /^<svg[\s>]/i.test(t);
}

/**
 * 清洗 SVG 中的可执行内容。
 * 图标最终以 <img src="data:..."> 渲染，浏览器本就不会执行 SVG 内的脚本，
 * 但图标数据会存盘、可能被其它上下文复用，故仍剔除脚本、事件属性与 javascript: 协议。
 */
function sanitizeSvg(code: string): string {
  return code
    .replace(/<\s*(script|foreignObject)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|foreignObject)\b[^>]*\/\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(?:xlink:)?href\s*=\s*(["'])\s*javascript:[^"']*\1/gi, "");
}

/** SVG 源码 → data URI（base64 编码，避免 #、<、> 等字符破坏 URL） */
function svgToDataUri(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}

/** data URI → SVG 源码（供「编辑代码」回填）；非 SVG data URI 返回 null */
function dataUriToSvg(uri: string): string | null {
  const t = uri.trim();
  const b64 = /^data:image\/svg\+xml;base64,(.+)$/is.exec(t);
  if (b64) {
    try {
      const bin = atob(b64[1].trim());
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    } catch {
      return null;
    }
  }
  const plain = /^data:image\/svg\+xml,(.+)$/is.exec(t);
  if (plain) {
    try {
      return decodeURIComponent(plain[1]);
    } catch {
      return null;
    }
  }
  return null;
}

/** 取值是否为内嵌 SVG 图标（用于决定表单显示成 URL 输入框还是「已内嵌」展示条） */
function isInlineSvgIcon(value?: string): boolean {
  return !!value && /^data:image\/svg\+xml[;,]/i.test(value.trim());
}

/** 内嵌 SVG 图标的源码体积，用于展示条上的「（1.2 KB）」 */
function svgSizeLabel(uri: string): string {
  const code = dataUriToSvg(uri);
  if (code === null) return "未知大小";
  const bytes = new TextEncoder().encode(code).length;
  return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
}

/**
 * 收集 SVG 源码的校验结果：清洗后内容、体积、以及不能用的原因。
 * 校验顺序有意排成「先判空 → 再判是不是 SVG → 最后判体积」，
 * 这样用户看到的第一条错误永远是最该先解决的那个。
 */
function validateSvgCode(raw: string): { code: string; bytes: number; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { code: "", bytes: 0, error: null };
  if (!isSvgCode(trimmed)) return { code: "", bytes: 0, error: "内容不是 SVG（应以 <svg 或 <?xml 开头）" };
  const code = sanitizeSvg(trimmed);
  if (!/<svg[\s>]/i.test(code)) return { code: "", bytes: 0, error: "未找到 <svg> 标签" };
  const bytes = new TextEncoder().encode(code).length;
  if (bytes > MAX_SVG_BYTES) {
    return { code, bytes, error: `体积 ${(bytes / 1024).toFixed(1)} KB 超出上限 ${MAX_SVG_BYTES / 1024} KB` };
  }
  return { code, bytes, error: null };
}

/**
/**
 * 从 Compose YAML 内容中提取 services 下的服务信息。
 * - name：服务声明了 container_name 时优先返回 container_name（与实际 Docker 容器名一致，便于 WebUI Labels 与容器列表/图标联动）。
 * - hostPort：ports: 下第一行端口映射中的宿主机端口（英文冒号左侧，如 `8807:8080` → `8807`；兼容 `ip:hostPort:containerPort` 与 `hostPort:containerPort`）。
 *   变量写法（v1.44.0）：`${VAR:-9443}` 取缺省值；`${VAR}` / `${VAR:-}` 从 envContent（.env）解析变量值；无法解析时不识别。
 * - envContent：堆栈 .env 内容（可选），用于解析 `${VAR}` 类无缺省值的端口变量。
 */
interface ComposeServiceInfo {
  name: string;
  containerName?: string;
  hostPort?: string;
}

function parseComposeServices(composeContent: string, envContent?: string): ComposeServiceInfo[] {
  if (!composeContent) return [];
  // .env 变量表：KEY=VAL（容忍 export 前缀与成对引号）
  const envVars: Record<string, string> = {};
  if (envContent) {
    for (const l of envContent.split("\n")) {
      const t = l.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq <= 0) continue;
      const k = t.slice(0, eq).trim().replace(/^export\s+/, "");
      let v = t.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"') && v.length >= 2) || (v.startsWith("'") && v.endsWith("'") && v.length >= 2)) v = v.slice(1, -1);
      if (k) envVars[k] = v;
    }
  }
  const lines = composeContent.split("\n");
  const services: ComposeServiceInfo[] = [];
  let inServices = false;
  let servicesIndent = -1;
  let currentName: string | null = null; // 当前服务的服务名
  let containerName: string | null = null; // 当前服务的 container_name
  let inPorts = false; // 是否进入当前服务的 ports: 子块
  let portsIndent = -1; // ports: 行的缩进
  let hostPort: string | null = null; // 当前服务识别到的宿主机端口

  // 从端口映射字符串中取宿主机端口：取「倒数第二段」（英文冒号左侧）
  // 8807:8080          → 8807
  // 127.0.0.1:8807:8080 → 8807
  // 8080（仅容器端口）   → null
  const extractHostPort = (mapping: string): string | null => {
    // 变量展开（v1.44.0）：先替换 ${VAR:-def} / ${VAR} 再拆冒号——
    // 否则 `${MGT_PORT:-9443}:1443` 会在 `${MGT_PORT:-9443}` 内部的冒号处被错误切分
    const resolved = mapping.replace(
      /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g,
      (_all: string, name: string, def?: string) =>
        def !== undefined && def !== "" ? def : (envVars[name] ?? "")
    );
    const parts = resolved.split(":");
    if (parts.length >= 2) {
      const cand = parts[parts.length - 2];
      if (cand && /^\d+$/.test(cand)) return cand;
    }
    return null;
  };

  const commit = () => {
    if (currentName) {
      services.push({
        name: containerName || currentName,
        containerName: containerName || undefined,
        hostPort: hostPort || undefined,
      });
    }
    currentName = null;
    containerName = null;
    inPorts = false;
    portsIndent = -1;
    hostPort = null;
  };

  for (const line of lines) {
    const trimmed = line.trimEnd();
    // 跳过空行和纯注释行
    if (trimmed === "" || /^\s*#/.test(trimmed)) continue;

    const leadingSpaces = line.length - (line as string).trimStart().length;

    if (!inServices) {
      // 查找顶层的 services: 键（允许前面有少量空白，但通常无缩进）
      if (/^\s*services\s*:/.test(line) && leadingSpaces <= 2) {
        inServices = true;
        servicesIndent = -1; // 尚未确定 services 子项的缩进
      }
    } else {
      // 已进入 services 块
      if (leadingSpaces <= (servicesIndent > 0 ? servicesIndent - 1 : 0)) {
        // 缩进回退到 services 同级或更浅，说明 services 块结束
        break;
      }
      if (servicesIndent < 0) {
        // 第一条非空子行，记录其缩进作为基准
        servicesIndent = leadingSpaces;
      }
      if (leadingSpaces === servicesIndent) {
        // 匹配服务名：缩进与基准一致，且格式为 name: 或 name: #注释
        // 注意 trimmed 仍含行首缩进，正则须用 ^\s* 才能命中（修复：此前 ^ 锚点导致缩进服务名永远匹配失败）
        const match = trimmed.match(/^\s*([a-zA-Z0-9_.-]+)\s*:/);
        if (match) {
          commit();
          currentName = match[1];
        }
      } else if (currentName && leadingSpaces > servicesIndent) {
        // 离开 ports 子块（缩进回到 ports: 同级或更浅）
        if (inPorts && leadingSpaces <= portsIndent) {
          inPorts = false;
          portsIndent = -1;
        }
        // 服务属性行
        const m = trimmed.match(/^\s*container_name\s*:\s*["']?([a-zA-Z0-9_.-]+)/);
        if (m) {
          containerName = m[1];
        } else if (/^\s*ports\s*:/.test(trimmed)) {
          // 进入 ports: 子块（兼容 `ports:` 独占一行 与 `ports: - 8807:8080` 同行写法）
          inPorts = true;
          portsIndent = leadingSpaces;
          const inline = trimmed.replace(/^\s*ports\s*:\s*/, "").trim();
          if (inline.startsWith("-")) {
            const item = inline.match(/^-\s*["']?([^"']+)["']?/);
            if (item) {
              const hp = extractHostPort(item[1]);
              if (hp) hostPort = hp;
              inPorts = false; // 仅取第一行映射
            }
          }
        } else if (inPorts && leadingSpaces > portsIndent) {
          // ports 列表项：- 8807:8080 / - "127.0.0.1:8807:8080"
          const item = trimmed.match(/^\s*-\s*["']?([^"']+)["']?/);
          if (item) {
            const hp = extractHostPort(item[1]);
            if (hp) hostPort = hp;
            inPorts = false; // 仅取第一行映射
          }
        }
      }
    }
  }
  commit();
  return services;
}

/** 取某堆栈在「编辑堆栈 → SETTINGS 页」选择的专属标签（与容器/标签库共用同一套标签）。
 * 注意：这是堆栈级独立选择，与 LABELS 各服务挂载的标签无关——列表「标签」列展示此集合。 */
function collectStackTags(stack: Stack): ResourceTag[] {
  const list = (stack.settings?.tags || []).filter((t) => t && t.id);
  return list;
}

interface StacksProps {
  stacks: Stack[];
  loading?: boolean;
  error?: string | null;
  engineId?: string;
  onRefresh?: () => void;
  menuLanguage?: "en" | "zh";
  /** 全局标签库（来自系统设置 → 标签管理），LABELS 编辑器选择与列表聚合展示共用 */
  tagLibrary?: ResourceTag[];
  /** 标签库新建标签回调（v1.49.2）：LABELS 标签选择器输入无匹配时「+ 新建」直达，落盘系统设置 */
  onCreateTag?: (name: string) => Promise<ResourceTag | null>;
  /** 堆栈管理页默认可见列（来自系统设置 → 列显隐 → 堆栈管理）；控制主页主表格 */
  defaultVisibleColumns?: string[];
  /** 容器子表默认可见列（来自系统设置 → 列显隐 → 容器子表）；控制弹窗内子表，与主页完全独立 */
  defaultSubColumns?: string[];
  /** 操作结果弹窗自动关闭延迟（秒），来自系统设置 → 页面设置；0/未设 = 不自动关闭 */
  autoCloseDelay?: number;
  /** 一键填入模板（来自系统设置 → 编辑堆栈） */
  composeTemplates?: ComposeTemplate[];
  /** 编辑堆栈 LABELS 页是否自动识别 WebUI 端口/URL（来自系统设置 → 编辑堆栈；默认开） */
  autoDetectWebui?: boolean;
  /** 点击容器子表「状态」格回调（跳转容器详情，由 App 提供跨页导航） */
  onOpenContainerDetail?: (containerName: string, tab?: "info" | "logs" | "terminal") => void;
  /** v1.53.12：列表滚动时锁定表头（页面设置控制，v1.53.13 起默认开启） */
  lockTableHeader?: boolean;
}

export function Stacks({ stacks, loading, error, engineId, onRefresh, menuLanguage = "zh", tagLibrary = [], onCreateTag, defaultVisibleColumns, defaultSubColumns, autoCloseDelay = 5, composeTemplates = [], autoDetectWebui = true, onOpenContainerDetail, lockTableHeader = true }: StacksProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  // 排序（v1.65.5）：默认按状态（运行中 > 重启中 > 执行中 > 已停止），同状态内按堆栈名称升序；列头可点击切换
  const [sortKey, setSortKey] = useState<"name" | "status" | "tags" | "containers">("status");
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  // 堆栈管理页 列显隐（来自系统设置 → 列显隐 → 堆栈管理）：控制主页主表格列
  type StackColumnKey = "icon" | "name" | "status" | "tags" | "containers" | "uptime" | "update";
  const allStackColumns: { key: StackColumnKey; label: string }[] = [
    { key: "icon", label: "图标" },
    { key: "name", label: "堆栈名称" },
    { key: "status", label: "状态" },
    { key: "tags", label: "标签" },
    { key: "containers", label: "容器" },
    { key: "uptime", label: "运行时长" },
    { key: "update", label: "更新" },
  ];
  const [visibleStackColumns, setVisibleStackColumns] = useState<Set<StackColumnKey>>(
    defaultVisibleColumns && defaultVisibleColumns.length > 0
      ? new Set(defaultVisibleColumns as StackColumnKey[])
      : new Set(allStackColumns.map((c) => c.key))
  );
  // settings 异步加载：刷新后首挂时 defaultVisibleColumns 可能仍为 undefined（settings 未就绪），
  // 初始 state 落到「全部列」；settings 就绪后同步一次默认列，避免刷新后列显隐丢失。
  const appliedStacksDefaultRef = useRef(false);
  useEffect(() => {
    if (appliedStacksDefaultRef.current) return;
    if (defaultVisibleColumns && defaultVisibleColumns.length > 0) {
      setVisibleStackColumns(new Set(defaultVisibleColumns as StackColumnKey[]));
      appliedStacksDefaultRef.current = true;
    }
  }, [defaultVisibleColumns]);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const columnPickerRef = useRef<HTMLDivElement>(null);
  const toggleStackColumn = (key: StackColumnKey) => {
    const next = new Set(visibleStackColumns);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setVisibleStackColumns(next);
  };
  // 容器子表 列显隐：原内联实现已抽到 components/StackContainersModal.tsx（列显隐由该组件自持）
  // 点击外部关闭列选择器
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (columnPickerRef.current && !columnPickerRef.current.contains(e.target as Node)) {
        setShowColumnPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);
  const [containersModal, setContainersModal] = useState<Stack | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; stack: Stack; container?: StackContainer } | null>(null);
  const [editStack, setEditStack] = useState<Stack | null>(null);

  // 刷新 stacks 后同步 editStack 引用，确保编辑弹窗的元数据（composeFilePath 等）是最新的
  useEffect(() => {
    if (editStack) {
      const updated = stacks.find(s => s.name === editStack.name);
      if (updated) setEditStack(updated);
    }
  }, [stacks]);
  // 刷新 stacks 后同步容器子表引用（v1.50.25）：子表持有的是点击时的 Stack 快照，
  // 容器暂停/启动后主表已刷新，子表若不跟随会一直显示旧状态（如暂停后仍显示「运行中」）。
  useEffect(() => {
    if (containersModal) {
      const updated = stacks.find(s => s.name === containersModal.name);
      if (updated) setContainersModal(updated);
    }
  }, [stacks]);
  const [createMode, setCreateMode] = useState(false);
  /**
   * 新建堆栈成功后：关闭新建弹窗 + 刷新列表 + 直接打开该堆栈的「编辑堆栈」弹窗。
   * 通过 fetchEngineStacks 直接取回新建堆栈（不依赖 stacks prop 的异步刷新时序），
   * 拿到完整 Stack 对象传给 StackEditorModal。
   */
  const handleStackCreated = async (name: string) => {
    setCreateMode(false);
    onRefresh?.();
    if (!engineId) return;
    try {
      // 后端返回的是原始结构（settings 里没有 name 等前端字段），必须走 transformStacks
      // 补齐成 Stack 再交给 StackEditorModal，否则渲染期 settings.name.length 抛错导致整页白屏
      const list = transformStacks(await fetchEngineStacks(engineId));
      const created = list.find((s) => s.name === name);
      if (created) setEditStack(created);
    } catch {
      /* 拉取失败则静默：用户可在列表里手动点编辑 */
    }
  };
  const [logStack, setLogStack] = useState<Stack | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name: string } | null>(null);
  /** v1.53.15：堆栈回收站弹窗开关 */
  const [showTrash, setShowTrash] = useState(false);
  /**
   * 堆栈操作的命令输出弹窗（tail 文本形式）。
   * 启动/停止/重启/拉取/构建等操作执行完后统一在此展示 compose 的完整输出，
   * 失败时同样弹出并展示失败详情（failed = true 时标红）。
   */
  const { cmdOutput, showOutput, patchOutput, closeOutput } = useCmdOutput();

  // 操作状态
  const [operatingStacks, setOperatingStacks] = useState<Set<string>>(new Set());
  /** v1.50.28：重启中的容器；子表状态优先显示「重启中」而非笼统的「执行中」 */
  const [restartingContainers, setRestartingContainers] = useState<Set<string>>(new Set());
  const [operationError, setOperationError] = useState<string | null>(null);
  const [batchOperating, setBatchOperating] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const addOperating = useCallback((name: string) => setOperatingStacks((prev) => new Set(prev).add(name)), []);
  const removeOperating = useCallback((name: string) => setOperatingStacks((prev) => { const n = new Set(prev); n.delete(name); return n; }), []);

  /** 堆栈操作的中文名（用于操作日志与输出弹窗标题） */
  const STACK_ACTION_LABEL: Record<string, string> = { up: "启动堆栈", down: "关闭堆栈", pull: "拉取镜像", restart: "重启堆栈", build: "构建堆栈", delete: "删除堆栈" };

  /**
   * 活跃的 SSE 流句柄：按堆栈名保存（多个堆栈可同时操作，互不干扰）。
   * 组件卸载时全部关闭，避免连接泄漏。
   */
  const streamsRef = useRef<Map<string, () => void>>(new Map());
  useEffect(() => () => { streamsRef.current.forEach((close) => close()); streamsRef.current.clear(); }, []);

  /** 当前占据弹窗的堆栈（多堆栈并发时，只有它才往弹窗写入，避免输出串台） */
  const activeStackRef = useRef<string | null>(null);

  /**
   * 以 SSE 流式执行堆栈操作：点击后立即弹出命令输出弹窗，
   * compose 输出逐块实时推送滚动显示（不再显示「正在执行操作...」进度条）。
   * 弹窗关闭只是隐藏视图，操作仍继续执行完毕，操作日志照常记录。
   */
  const runStackActionStream = (
    stackName: string,
    label: string,
    actions: ("up" | "down" | "pull" | "restart" | "build")[]
  ) => {
    if (!engineId || operatingStacks.has(stackName)) return;
    setOperationError(null);
    addOperating(stackName);
    activeStackRef.current = stackName;
    showOutput({ title: label, name: stackName, output: "", streaming: true });
    let buf = "";
    // 所有堆栈操作（up/down/pull/restart/build）完成后均按设置自动关闭（取消按钮可保留弹窗）
    const closeDelay = autoCloseDelay ?? 5;
    // 只有占据弹窗的堆栈才更新弹窗内容（并发操作时其它堆栈照常记录日志）
    const isActive = () => activeStackRef.current === stackName;
    const closer = streamStackActions(engineId, stackName, actions, {
      onChunk: (text) => {
        buf = text;
        if (isActive()) patchOutput({ output: buf });
      },
      onDone: (output) => {
        addOpLog({ action: label, target: stackName, status: "success", engineId });
        if (isActive()) {
          patchOutput({ output, streaming: false, autoCloseDelay: closeDelay });
          activeStackRef.current = null;
        }
        streamsRef.current.delete(stackName);
        removeOperating(stackName);
        onRefresh?.();
      },
      onFail: (detail) => {
        addOpLog({ action: label, target: stackName, status: "failed", detail, engineId });
        if (isActive()) {
          patchOutput({ output: buf || detail, failed: true, streaming: false, autoCloseDelay: closeDelay });
          activeStackRef.current = null;
        }
        streamsRef.current.delete(stackName);
        removeOperating(stackName);
      },
    });
    streamsRef.current.set(stackName, closer);
  };

  // 执行堆栈操作：立即弹出实时进度弹窗，SSE 流式展示 compose 输出（成功与失败都弹）
  const handleStackAction = (stackName: string, action: "up" | "down" | "pull" | "restart" | "build") => {
    runStackActionStream(stackName, STACK_ACTION_LABEL[action] || action, [action]);
  };

  /**
   * 多步组合操作（如 强制更新 = pull + up、构建并启动 = build + up）。
   * 各步输出按顺序实时流式展示在同一个弹窗；中途失败展示已完成步骤的输出 + 失败详情。
   */
  const handleStackSteps = (
    stackName: string,
    label: string,
    actions: ("up" | "down" | "pull" | "restart" | "build")[]
  ) => {
    runStackActionStream(stackName, label, actions);
  };

  // 执行堆栈删除（docker compose down 输出以 tail 文本弹窗展示）
  const handleDeleteStack = async (stackName: string, removeVolumes: boolean) => {
    if (!engineId || deleting) return;
    setDeleting(true);
    try {
      const output = await removeStackApi(engineId, stackName, removeVolumes);
      addOpLog({ action: "删除堆栈", target: stackName, status: "success", detail: removeVolumes ? "含数据卷" : undefined, engineId });
      showOutput({ title: "删除堆栈", name: stackName, output: output || "（无输出）", autoCloseDelay });
      onRefresh?.();
      setConfirmDelete(null);
    } catch (e: any) {
      const detail = e.message || "删除失败";
      addOpLog({ action: "删除堆栈", target: stackName, status: "failed", detail, engineId });
      showOutput({ title: "删除堆栈", name: stackName, output: detail, failed: true, autoCloseDelay });
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  // 备份堆栈（结果以 tail 文本弹窗展示）
  const handleBackup = async (stackName: string) => {
    if (!engineId) return;
    addOperating(stackName);
    try {
      const result = await backupStackApi(engineId, stackName);
      addOpLog({ action: "备份堆栈", target: stackName, status: "success", detail: result.backupName, engineId });
      showOutput({ title: "备份堆栈", name: stackName, output: `备份成功\n备份文件: ${result.backupName}`, autoCloseDelay });
    } catch (e: any) {
      const detail = e.message || "备份失败";
      addOpLog({ action: "备份堆栈", target: stackName, status: "failed", detail, engineId });
      showOutput({ title: "备份堆栈", name: stackName, output: detail, failed: true, autoCloseDelay });
    } finally {
      removeOperating(stackName);
    }
  };

  // 批量操作（逐堆栈结果汇总到 tail 文本弹窗）
  const handleBatchAction = async (action: "up" | "down" | "restart" | "pull" | "delete") => {
    if (!engineId || batchOperating) return;
    const names = Array.from(selected).map((id) => stacks.find((s) => s.id === id)?.name).filter(Boolean) as string[];
    if (names.length === 0) return;
    setBatchOperating(action);
    try {
      const results = await batchStackActionApi(engineId, action, names);
      const label = STACK_ACTION_LABEL[action] || action;
      const lines = results.map((r) => (r.success ? `✓ ${r.stackName}` : `✗ ${r.stackName}: ${r.error || "失败"}`));
      const failedCount = results.filter((r) => !r.success).length;
      const summary = `${label} 完成：${results.length - failedCount} 成功 / ${failedCount} 失败`;
      showOutput({
        title: `批量${label}`,
        name: `${names.length} 个堆栈`,
        output: `${summary}\n\n${lines.join("\n")}`,
        failed: failedCount > 0,
        autoCloseDelay,
      });
      onRefresh?.();
    } catch (e: any) {
      showOutput({ title: "批量操作", name: `${names.length} 个堆栈`, output: e.message || "批量操作失败", failed: true, autoCloseDelay });
    } finally {
      setBatchOperating(null);
    }
  };

  // 容器操作（堆栈内单个容器）
  const handleContainerAction = async (containerName: string, action: "start" | "stop" | "restart" | "pause" | "unpause") => {
    if (!engineId) return;
    // v1.50.28：重启动作单独标记，让容器子表显示「重启中」
    if (action === "restart") setRestartingContainers((prev) => new Set(prev).add(containerName));
    addOperating(containerName);
    const actionNames: Record<string, string> = { start: "启动容器", stop: "停止容器", restart: "重启容器", pause: "暂停容器", unpause: "恢复容器" };
    try {
      await containerActionApi(engineId, containerName, action);
      addOpLog({ action: actionNames[action] || action, target: containerName, status: "success", engineId });
      onRefresh?.();
    } catch (e: any) {
      addOpLog({ action: actionNames[action] || action, target: containerName, status: "failed", detail: e.message || "操作失败", engineId });
      setOperationError(e.message || "操作失败");
    } finally {
      removeOperating(containerName);
      if (action === "restart") setRestartingContainers((prev) => { const n = new Set(prev); n.delete(containerName); return n; });
    }
  };

  const toggleSort = (key: string) => {
    const k = key as "name" | "status" | "tags" | "containers";
    if (sortKey === k) setSortDir((d) => (d === 1 ? -1 : 1));
    else { setSortKey(k); setSortDir(1); }
  };

  const filtered = useMemo(() => {
    const list = stacks.filter((s) => {
      const matchSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.description.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === "all" || s.status === statusFilter;
      return matchSearch && matchStatus;
    });
    // 排序（v1.65.5）：默认状态排序（运行中 > 重启中 > 执行中 > 已停止），同状态内按名称升序
    return sortStacks(list, sortKey, sortDir, {
      tagsText: (s) => collectStackTags(s).map((t) => t.name).join(" ").toLowerCase(),
      tagCount: (s) => collectStackTags(s).length,
      containerCount: (s) => [s.totalContainers, s.runningContainers],
    });
  }, [stacks, search, statusFilter, sortKey, sortDir]);

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((s) => s.id)));
  };

  // 菜单标签中英对照
  const L = (en: string, zh: string) => (menuLanguage === "zh" ? zh : en);

  const getStackMenuItems = (stack: Stack): MenuItem[] => {
    const items: MenuItem[] = [];
    const isRunning = stack.status === "running" || stack.status === "partial";
    const isOperating = operatingStacks.has(stack.name);

    // 打开 WebUI 置顶（仅当存在可识别的 WebUI 时显示）
    if (stack.webuiLabels.length > 0) {
      const webuiLabel = stack.webuiLabels[0];
      const webuiUrl = webuiLabel.webuiUrl || (webuiLabel.webuiPort ? `http://localhost:${webuiLabel.webuiPort}` : "");
      items.push({ label: L("Open WebUI", "打开 WebUI"), icon: <Globe size={14} />, onClick: () => webuiUrl && window.open(webuiUrl, "_blank") });
      items.push({ separator: true });
    }

    // 按用户截图 10 项菜单排列
    items.push({ label: L("Compose Up", "启动"), icon: <Play size={14} />, onClick: () => handleStackAction(stack.name, "up"), disabled: isOperating });
    items.push({ label: L("Stop", "停止"), icon: <Square size={14} />, onClick: () => handleStackAction(stack.name, "down"), disabled: isOperating || !isRunning });
    items.push({ label: L("Restart", "重启"), icon: <RotateCw size={14} />, onClick: () => handleStackAction(stack.name, "restart"), disabled: isOperating || !isRunning });
    items.push({ label: L("Down", "关闭"), icon: <Square size={14} />, onClick: () => handleStackAction(stack.name, "down"), disabled: isOperating });

    items.push({ separator: true });
    items.push({ label: L("Pull", "拉取"), icon: <Download size={14} />, onClick: () => handleStackAction(stack.name, "pull"), disabled: isOperating });
    items.push({ label: L("Check Updates", "检查更新"), icon: <RefreshCw size={14} />, onClick: () => handleStackAction(stack.name, "pull"), disabled: isOperating });
    items.push({ label: L("Force Update", "强制更新"), icon: <RefreshCw size={14} />, onClick: () => handleStackSteps(stack.name, "强制更新", ["pull", "up"]), disabled: isOperating });

    items.push({ separator: true });
    items.push({ label: L("Edit Stack", "编辑堆栈"), icon: <Edit3 size={14} />, onClick: () => { setContextMenu(null); setEditStack(stack); } });
    items.push({ label: L("View Logs", "查看日志"), icon: <FileText size={14} />, onClick: () => { setContextMenu(null); setLogStack(stack); } });
    items.push({ label: L("Delete Stack", "删除堆栈"), icon: <Trash2 size={14} />, danger: true, onClick: () => { setContextMenu(null); setConfirmDelete({ id: stack.id, name: stack.name }); } });

    // 保留额外功能（不显示在主菜单序列中，但通过分隔符隔开）
    if (stack.hasBuild) {
      items.push({ separator: true });
      items.push({ label: L("Build", "构建"), icon: <Hammer size={14} />, onClick: () => handleStackAction(stack.name, "build"), disabled: isOperating });
      items.push({ label: L("Build & Up", "构建并启动"), icon: <Play size={14} />, onClick: () => handleStackSteps(stack.name, "构建并启动", ["build", "up"]), disabled: isOperating });
    }

    items.push({ separator: true });
    items.push({ label: L("Backup", "备份"), icon: <Package size={14} />, onClick: () => { setContextMenu(null); handleBackup(stack.name); }, disabled: isOperating });
    items.push({ label: L("Duplicate", "复制"), icon: <Copy size={14} />, onClick: () => { setContextMenu(null); setTimeout(() => { setCreateMode(true); }, 100); } });

    return items;
  };

  const getContainerMenuItems = (stack: Stack, container: StackContainer): MenuItem[] => {
    const items: MenuItem[] = [];
    const isRunning = container.status === "running";
    const isOperating = operatingStacks.has(container.name);

    if (container.status === "paused") {
      // 暂停态：需先「恢复」(unpause) 才能继续运行；此前该分支只给「启动」，暂停后无法在右键恢复
      items.push({ label: L("Unpause", "恢复"), icon: <Play size={14} />, onClick: () => { setContextMenu(null); handleContainerAction(container.name, "unpause"); }, disabled: isOperating });
      items.push({ label: L("Stop", "停止"), icon: <Square size={14} />, onClick: () => { setContextMenu(null); handleContainerAction(container.name, "stop"); }, disabled: isOperating });
    } else if (isRunning) {
      items.push({ label: L("Stop", "停止"), icon: <Square size={14} />, onClick: () => handleContainerAction(container.name, "stop"), disabled: isOperating });
      items.push({ label: L("Pause", "暂停"), icon: <Lock size={14} />, onClick: () => handleContainerAction(container.name, "pause"), disabled: isOperating });
      items.push({ label: L("Restart", "重启"), icon: <RotateCw size={14} />, onClick: () => handleContainerAction(container.name, "restart"), disabled: isOperating });
    } else {
      items.push({ label: L("Start", "启动"), icon: <Play size={14} />, onClick: () => handleContainerAction(container.name, "start"), disabled: isOperating });
    }

    items.push({ separator: true });
    // 详情入口跳转到「容器管理 → 容器详情」基本信息页签（v1.50.25）；v1.50.26 移除日志/控制台两项
    const canGoDetail = !!onOpenContainerDetail;
    items.push({ label: L("Inspect", "详情"), icon: <Search size={14} />, onClick: () => { setContextMenu(null); onOpenContainerDetail?.(container.name, "info"); }, disabled: !canGoDetail });

    if (container.hasUpdate) {
      items.push({ separator: true });
      items.push({ label: L("Update", "更新"), icon: <RefreshCw size={14} />, onClick: () => handleStackSteps(stack.name, "更新堆栈镜像", ["pull", "up"]) });
    }

    return items;
  };

  if (loading && stacks.length === 0) return <LoadingState message="正在加载堆栈列表..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="p-6">
      {/* Error banner */}
      {operationError && (
        <div className="flex items-center justify-between px-4 py-2.5 mb-3 bg-amber-50 border border-amber-100 rounded-lg">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} className="text-amber-500 flex-shrink-0" />
            <span className="text-sm text-amber-700">{operationError}</span>
          </div>
          <button onClick={() => setOperationError(null)} className="text-amber-400 hover:text-amber-600"><X size={14} /></button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索堆栈..."
              className="w-64 pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-white"
          >
            <option value="all">全部状态</option>
            <option value="running">运行中</option>
            <option value="stopped">已停止</option>
            <option value="partial">部分运行</option>
            <option value="paused">已暂停</option>
            <option value="restarting">重启中</option>
          </select>

          <span className="text-sm text-slate-400">{filtered.length} 个堆栈</span>
        </div>

        <div className="flex items-center gap-2">
          {/* 提示：点击状态列弹出容器子表，置于列显隐按钮左边 */}
          <span
            className="inline-flex items-center gap-1 text-xs text-slate-400"
            title={L("Click the status column to pop up the container sub-table", "点击状态列可弹出容器子表")}
          >
            <Info size={12} className="text-blue-400" /> 点击状态列弹出容器子表
          </span>
          {/* 列显隐（堆栈管理页），位置与其他页面一致：主按钮左侧 */}
          <div className="relative" ref={columnPickerRef}>
            <button
              onClick={() => setShowColumnPicker(!showColumnPicker)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              title="选择堆栈管理页显示的列"
            >
              <Columns size={14} /> 列
            </button>
            {showColumnPicker && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-lg border border-slate-200 shadow-lg z-50 py-1">
                {allStackColumns.map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={visibleStackColumns.has(col.key)}
                      onChange={() => toggleStackColumn(col.key)}
                      className="rounded border-slate-300 text-blue-500 focus:ring-blue-500/20"
                    />
                    {col.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          {/* v1.53.15：回收站入口（用户指定：「新建堆栈」列左边） */}
          <button
            onClick={() => setShowTrash(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            title="已删除堆栈的回收站：可恢复或彻底清除"
          >
            <Trash2 size={14} /> 回收站
          </button>
          <button onClick={() => setCreateMode(true)} className="flex items-center gap-1.5 px-3 py-2 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 transition-colors">
            <Plus size={14} /> 新建堆栈
          </button>
        </div>
      </div>

      {/* Batch Actions */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 mb-3 px-4 py-2.5 bg-blue-50 border border-blue-100 rounded-lg animate-slide-down">
          <span className="text-sm text-blue-700 font-medium">已选中 {selected.size} 个堆栈</span>
          <div className="h-4 w-px bg-blue-200" />
          <button onClick={() => handleBatchAction("up")} className="flex items-center gap-1 text-sm text-slate-600 hover:text-blue-600 disabled:opacity-50" disabled={!!batchOperating}><Play size={14} /> 批量启动</button>
          <button onClick={() => handleBatchAction("down")} className="flex items-center gap-1 text-sm text-slate-600 hover:text-blue-600 disabled:opacity-50" disabled={!!batchOperating}><Square size={14} /> 批量停止</button>
          <button onClick={() => handleBatchAction("restart")} className="flex items-center gap-1 text-sm text-slate-600 hover:text-blue-600 disabled:opacity-50" disabled={!!batchOperating}><RotateCw size={14} /> 批量重启</button>
          <button onClick={() => handleBatchAction("delete")} className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700 disabled:opacity-50" disabled={!!batchOperating}>{batchOperating === "delete" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} 批量删除</button>
          <button onClick={() => setSelected(new Set())} className="ml-auto text-slate-400 hover:text-slate-600">
            <X size={16} />
          </button>
        </div>
      )}

      {/* 操作进度：不再显示全局「正在执行操作...」进度条，
          点击操作立即弹出命令输出弹窗（SSE 实时滚动显示 compose 输出） */}

      {/* Table */}
      {/* v1.53.12：锁定表头时 overflow-hidden→overflow-clip（clip 不建滚动容器，让 thead sticky 穿透到 main 吸顶） */}
      <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${lockTableHeader ? "overflow-clip" : "overflow-hidden"}`}>
        <table className="w-full">
          <thead className={lockTableHeader ? "sticky-table-lock" : undefined}>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="w-10 px-4 py-3">
                <button onClick={toggleSelectAll} className="text-slate-400 hover:text-slate-600">
                  {selected.size === filtered.length && filtered.length > 0 ? <CheckSquare size={16} /> : <SquareIcon size={16} />}
                </button>
              </th>
              {visibleStackColumns.has("icon") && <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-3 w-14">图标</th>}
              {visibleStackColumns.has("name") && <SortableTh label="堆栈名称" sortKey={sortKey} dir={sortDir} sortId="name" onSort={toggleSort} />}
              {visibleStackColumns.has("status") && <SortableTh label="状态" align="center" sortKey={sortKey} dir={sortDir} sortId="status" onSort={toggleSort} />}
              {visibleStackColumns.has("tags") && <SortableTh label="标签" align="center" sortKey={sortKey} dir={sortDir} sortId="tags" onSort={toggleSort} />}
              {visibleStackColumns.has("containers") && <SortableTh label="容器" align="center" sortKey={sortKey} dir={sortDir} sortId="containers" onSort={toggleSort} />}
              {visibleStackColumns.has("uptime") && <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-3">运行时长</th>}
              {visibleStackColumns.has("update") && <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-3">更新</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.map((stack) => (
              <React.Fragment key={stack.id}>
                <tr
                  className={`hover:bg-slate-50 transition-colors cursor-context-menu ${selected.has(stack.id) ? "bg-blue-50/50" : ""}`}
                  onContextMenu={(e) => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, stack }); }}
                >
                  <td className="px-4 py-3" onClick={(e) => { e.stopPropagation(); toggleSelect(stack.id); }}>
                    <button className="text-slate-400 hover:text-blue-500">
                      {selected.has(stack.id) ? <CheckSquare size={16} className="text-blue-500" /> : <SquareIcon size={16} />}
                    </button>
                  </td>
                  {visibleStackColumns.has("icon") && (
                    <td className="px-3 py-3">
                      <div className="flex justify-center">
                        <div
                          className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden flex-shrink-0 cursor-pointer hover:bg-blue-100 hover:ring-1 hover:ring-blue-300 transition-colors"
                          title={L("Double-click to edit stack", "双击图标打开编辑堆栈")}
                          onDoubleClick={() => setEditStack(stack)}
                        >
                          {stack.icon ? <img src={stack.icon} alt="" className="w-7 h-7 rounded" /> : <Layers size={16} className="text-slate-400" />}
                        </div>
                      </div>
                    </td>
                  )}
                  {visibleStackColumns.has("name") && (
                  <td className="px-3 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-slate-700">{stack.name}</span>
                        {stack.locked && <Lock size={12} className="text-amber-500" />}
                        {stack.isIndirect && <Tag text="间接" color="amber" />}
                        {stack.isGitSource && <GitBranch size={12} className="text-slate-400" />}
                        {stack.hasBuild && <Tag text="Build" color="purple" />}
                        {stack.settings.autoUpdateEnabled && <Bell size={12} className="text-blue-400" />}
                      </div>
                      <span className="text-xs text-slate-400 truncate block">{stack.description}</span>
                    </div>
                  </td>
                  )}
                  {visibleStackColumns.has("status") && (
                  <td className="px-3 py-3">
                    <div className="flex justify-center">
                      <button
                        onClick={() => setContainersModal(stack)}
                        title={L("Click status to view container sub-table", "点击状态列查看容器子表")}
                        className="inline-flex items-center rounded-md ring-1 ring-transparent hover:ring-blue-300 hover:bg-blue-50 px-1.5 py-0.5 transition-colors"
                      >
                        {/* 操作后台执行期间优先显示「执行中」，完成后自动回到真实状态 */}
                        <StatusBadge status={operatingStacks.has(stack.name) ? "operating" : stack.status} />
                      </button>
                    </div>
                  </td>
                  )}
                  {visibleStackColumns.has("tags") && (
                  <td className="px-3 py-3">
                    <div className="flex justify-center">
                      {(() => {
                        const st = collectStackTags(stack);
                        return st.length > 0 ? <TagGroup tags={st} max={2} /> : <span className="text-xs text-slate-300">—</span>;
                      })()}
                    </div>
                  </td>
                  )}
                  {visibleStackColumns.has("containers") && (
                  <td className="px-3 py-3 text-center">
                    <span className="text-sm font-bold text-slate-700">{stack.runningContainers}<span className="text-slate-400 font-normal">/{stack.totalContainers}</span></span>
                  </td>
                  )}
                  {visibleStackColumns.has("uptime") && (
                  <td className="px-3 py-3 text-center"><span className="text-sm text-slate-500">{stack.uptime}</span></td>
                  )}
                  {visibleStackColumns.has("update") && (
                  <td className="px-3 py-3 text-center">
                    {stack.hasUpdate ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-600 text-xs rounded-full border border-amber-100">
                        <RefreshCw size={10} /> 有更新
                      </span>
                    ) : (
                      <CheckCircle2 size={14} className="text-green-400 inline-block" />
                    )}
                  </td>
                  )}
                  {/* 操作列已移除：所有操作统一走右键菜单 */}
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <EmptyState icon={<Filter size={28} />} title="未找到匹配的堆栈" description="尝试调整搜索条件或创建新堆栈" />
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.container ? getContainerMenuItems(contextMenu.stack, contextMenu.container) : getStackMenuItems(contextMenu.stack)}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Stack Editor Modal */}
      {editStack && <StackEditorModal stack={editStack} onClose={() => setEditStack(null)} engineId={engineId} onRefresh={onRefresh} tagLibrary={tagLibrary} onCreateTag={onCreateTag} composeTemplates={composeTemplates} autoDetectWebui={autoDetectWebui} />}

      {/* Create Stack Modal */}
      {createMode && <CreateStackModal onClose={() => setCreateMode(false)} engineId={engineId} onRefresh={onRefresh} onCreated={handleStackCreated} />}

      {/* Stack Log Modal */}
      {logStack && <StackLogModal stack={logStack} onClose={() => setLogStack(null)} engineId={engineId} />}

      {/* Container Sub-table Modal（点击状态列弹出，查看该堆栈的容器列表）
          —— 组件已抽到 components/StackContainersModal.tsx，仪表盘「堆栈」磁贴复用同一张子表 */}
      {containersModal && (
        <StackContainersModal
          stack={containersModal}
          onClose={() => setContainersModal(null)}
          defaultVisibleColumns={defaultSubColumns}
          operatingNames={operatingStacks}
          restartingNames={restartingContainers}
          language={menuLanguage}
          onContainerContextMenu={(e, stack, container) =>
            setContextMenu({ x: e.clientX, y: e.clientY, stack, container })
          }
          onOpenContainerDetail={onOpenContainerDetail ? (container) => onOpenContainerDetail(container.name) : undefined}
        />
      )}

      {/* Command Output Modal（启动/停止/重启/拉取/构建/删除/备份/批量 的 tail 文本输出，统一复用） */}
      <CmdOutputModal data={cmdOutput} onClose={closeOutput} />

      {/* Delete Confirmation（v1.53.15：删除进回收站，可恢复） */}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => { setConfirmDelete(null); setDeleteError(null); }}
        onConfirm={() => confirmDelete && handleDeleteStack(confirmDelete.name, false)}
        title="删除堆栈"
        message={`确定要删除堆栈 "${confirmDelete?.name}" 吗？删除前请先关闭堆栈（down）；删除后堆栈文件进入回收站，可在回收站中恢复或彻底清除。`}
        confirmText={deleting ? "删除中..." : "删除"}
        danger
        loading={deleting}
        errorMessage={deleteError}
      />

      {/* v1.53.15：堆栈回收站弹窗 */}
      {showTrash && engineId && (
        <StackTrashModal
          engineId={engineId}
          onClose={() => setShowTrash(false)}
          onRestored={onRefresh}
        />
      )}
    </div>
  );
}

// ============ Stack Editor Modal (4 tabs) ============

/** 值留空时填入的默认值（键 → 取值函数，svcName 为第一个服务名）。 */
const COMPOSE_VALUE_DEFAULTS: Record<string, (svcName: string) => string> = {
  restart: () => "unless-stopped",
  network_mode: () => "bridge",
  container_name: (svcName) => svcName,
  privileged: () => "false",
  tty: () => "true",
  stdin_open: () => "true",
  init: () => "true",
  stop_grace_period: () => "10s",
};

/**
 * 为一行 compose 内容补全留空的值（仅当冒号后无任何非空内容时）。
 * 保留模板自身的缩进（手动空格），不强制层级。
 */
function completeEmptyValue(line: string, svcName: string): string {
  const m = line.match(/^(\s*)([A-Za-z0-9_.\-]+)\s*:\s*(.*)$/);
  if (!m) return line;
  const [, indent, key, val] = m;
  if (val.trim() !== "") return line; // 已有值，原样保留
  const def = COMPOSE_VALUE_DEFAULTS[key];
  if (def) return `${indent}${key}: ${def(svcName)}`;
  return line; // 未知键且无值，原样保留（无法推断默认）
}

/** 各填入位置在标准 2 空格缩进文档下的目标缩进（仅当无法从文档推断时兜底）：服务属性 4、列表子项 6 */
const INSERT_FALLBACK_INDENT: Record<"services" | "environment" | "volumes", number> = {
  services: 4,
  environment: 6,
  volumes: 6,
};

/**
 * 把模板块整体重新缩进到目标层级：先去掉模板自身的最小缩进（保留块内相对层级），
 * 再统一加上目标缩进。这样用户在设置里无需手工对齐空格。
 */
function reindentBlock(lines: string[], pad: number): string[] {
  const nonEmpty = lines.filter((l) => l.trim() !== "");
  const base = nonEmpty.length
    ? Math.min(...nonEmpty.map((l) => (l.match(/^(\s*)/) || ["", ""])[1].length))
    : 0;
  return lines.map((l) => (l.trim() === "" ? "" : " ".repeat(pad) + l.slice(base)));
}

/**
 * 将一段模板（可多行）插入到 compose 文本。
 * - insert="services"：插到 services 下第一个服务内部，自动缩进到服务属性层级（标准文档 4 空格）；
 * - insert="environment"：插到第一个服务的 environment 下，自动缩进到列表子项层级（标准文档 6 空格）；
 * - insert="volumes"：插到第一个服务的 volumes 下，缩进同上；
 * - insert="end"：追加到 compose 文本的最后一行（末尾，不重排缩进）；
 * - insert="cursor"：插到编辑器光标（鼠标指针）所在行的下一行（沿用模板自身缩进）。
 * 值留空的项按 COMPOSE_VALUE_DEFAULTS 补全；目标块内已存在相同内容时跳过；
 * 未找到 services: / 服务行时（非 end/cursor 模式）返回结构错误原因。
 */
function insertTemplateBlock(
  compose: string,
  block: string,
  insert: ComposeInsertPosition,
  cursorLine?: number | null
): { next: string; ok: boolean; reason?: string } {
  const pos = normalizeInsert(insert);
  if (!block.trim()) return { next: compose, ok: false, reason: "模板内容为空，无法填入" };

  if (pos === "end") {
    const outLines = compose.split("\n");
    // 去掉尾部空行后直接追加到文件末尾（保留一个换行分隔）
    while (outLines.length > 0 && outLines[outLines.length - 1].trim() === "") outLines.pop();
    outLines.push(...block.split("\n"));
    return { next: outLines.join("\n"), ok: true };
  }

  const lines = compose.split("\n");
  const indentOf = (l: string) => (l.match(/^(\s*)/) || ["", ""])[1].length;

  // ---- cursor 模式：插入到光标所在行的下一行 ----
  if (pos === "cursor") {
    if (cursorLine == null) {
      return { next: compose, ok: false, reason: "请先在编辑器中点击，定位要填入的位置" };
    }
    const indentOfC = (l: string) => (l.match(/^(\s*)/) || ["", ""])[1].length;
    // 越界钳制，保证落在有效行范围内
    const idx = Math.min(Math.max(cursorLine, 0), Math.max(0, lines.length - 1));
    const caretIndent = indentOfC(lines[idx] ?? "");
    /** 向上找缩进更小的首个非空非注释行（光标行的父级） */
    const findParent = () => {
      for (let i = idx - 1; i >= 0; i--) {
        const l = lines[i];
        if (!l.trim() || /^\s*#/.test(l)) continue;
        if (indentOfC(l) >= caretIndent) continue;
        return { line: l, indent: indentOfC(l) };
      }
      return null;
    };
    // 推断服务名，用于 container_name 等留空值的补全
    let svcName = "";
    const parent = findParent();
    if (parent) {
      const selfKey = (lines[idx] ?? "").match(/^\s*([A-Za-z0-9_.\-]+)\s*:/);
      if (/^\s*services\s*:/.test(parent.line) && selfKey && caretIndent > 0) {
        svcName = selfKey[1]; // 光标正落在服务名行上
      } else if (parent.indent > 0) {
        // 光标在服务内部：父级缩进 > 0 的 key 行即服务名（缩进 0 的是 services 等顶层键）
        const m = parent.line.match(/^\s*([A-Za-z0-9_.\-]+)\s*:/);
        if (m) svcName = m[1];
      }
    }
    const finalLines = block.split("\n").map((l) => completeEmptyValue(l, svcName));
    lines.splice(idx + 1, 0, ...finalLines);
    return { next: lines.join("\n"), ok: true };
  }

  // ---- services / environment / volumes 模式：定位到第一个服务 ----
  const svcIdx = lines.findIndex((l) => /^services\s*:\s*(#.*)?$/.test(l));
  if (svcIdx < 0) return { next: compose, ok: false, reason: "未找到 services: 顶层键，无法定位填入位置" };

  const baseIndent = indentOf(lines[svcIdx]);

  // services: 下第一个服务名行
  let svcLineIdx = -1;
  let svcIndent = -1;
  let svcName = "";
  for (let i = svcIdx + 1; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s*#/.test(l)) continue;
    const ind = indentOf(l);
    if (ind <= baseIndent) break;
    const m = l.match(/^\s*([A-Za-z0-9_.\-]+)\s*:/);
    if (m) {
      svcName = m[1];
      svcLineIdx = i;
      svcIndent = ind;
    }
    break;
  }
  if (svcLineIdx < 0) return { next: compose, ok: false, reason: "services: 下没有任何服务，无法定位填入位置" };

  // 服务块范围：从服务名行之后，到缩进 <= 服务名缩进的行为止（开区间末尾）
  let svcEnd = lines.length;
  for (let i = svcLineIdx + 1; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s*#/.test(l)) continue;
    if (indentOf(l) <= svcIndent) { svcEnd = i; break; }
  }

  // 用真实服务名补全留空值（container_name 等）
  const finalBlockLines = block.split("\n").map((l) => completeEmptyValue(l, svcName));

  // ---- services 模式：插入到第一个服务内部（服务属性层级） ----
  if (pos === "services") {
    const pad = svcIndent >= 0 ? svcIndent + 2 : INSERT_FALLBACK_INDENT.services;
    const firstKey = finalBlockLines.find((l) => l.trim())?.match(/^\s*([A-Za-z0-9_.\-]+)\s*:/)?.[1];
    if (firstKey) {
      for (let i = svcLineIdx + 1; i < svcEnd; i++) {
        const km = lines[i].match(/^\s*([A-Za-z0-9_.\-]+)\s*:/);
        if (km && km[1] === firstKey) return { next: compose, ok: false, reason: `属性 ${firstKey} 已存在，已跳过` };
      }
    }
    // 插入位置：服务名行之后，跳过空行/注释，插到服务块顶部
    let insertAt = svcLineIdx + 1;
    while (insertAt < lines.length && (!lines[insertAt].trim() || /^\s*#/.test(lines[insertAt]))) insertAt++;
    lines.splice(insertAt, 0, ...reindentBlock(finalBlockLines, pad));
    return { next: lines.join("\n"), ok: true };
  }

  // ---- environment / volumes 模式：插入到服务内对应键的子项层级 ----
  const targetKey = pos; // "environment" | "volumes"
  let keyIdx = -1;
  let keyIndent = -1;
  for (let i = svcLineIdx + 1; i < svcEnd; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s*#/.test(l)) continue;
    const m = l.match(/^\s*([A-Za-z0-9_.\-]+)\s*:\s*(.*)$/);
    if (m && m[1] === targetKey) { keyIdx = i; keyIndent = indentOf(l); break; }
  }

  // 父键不存在 → 新建父键（服务属性层级）+ 子项（再深一级）
  if (keyIdx < 0) {
    const keyPad = svcIndent >= 0 ? svcIndent + 2 : 4;
    const subPad = svcIndent >= 0 ? svcIndent + 4 : INSERT_FALLBACK_INDENT[targetKey];
    let insertAt = svcEnd;
    // 跳过服务块末尾的空行，避免新键与块尾之间留下空行
    while (insertAt > svcLineIdx + 1 && !lines[insertAt - 1].trim()) insertAt--;
    lines.splice(insertAt, 0, `${" ".repeat(keyPad)}${targetKey}:`, ...reindentBlock(finalBlockLines, subPad));
    return { next: lines.join("\n"), ok: true };
  }

  // 父键为行内写法（如 environment: {} 或 environment: [...]）无法追加子项
  const inlineValue = lines[keyIdx].match(/^\s*[A-Za-z0-9_.\-]+\s*:\s*(.*)$/)?.[1] ?? "";
  if (inlineValue.trim() !== "") {
    return {
      next: compose,
      ok: false,
      reason: `${targetKey} 为行内写法（${inlineValue.trim()}），无法追加，请先改为块写法`,
    };
  }

  // 子块范围：父键行之后，缩进 > 父键缩进的连续行
  let subEnd = keyIdx + 1;
  for (let i = keyIdx + 1; i < svcEnd; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s*#/.test(l)) continue;
    if (indentOf(l) <= keyIndent) break;
    subEnd = i + 1;
  }
  // 去重：子块内已存在完全相同的首行内容则跳过
  const firstContent = finalBlockLines.find((l) => l.trim())?.trim();
  if (firstContent) {
    for (let i = keyIdx + 1; i < subEnd; i++) {
      if (lines[i].trim() === firstContent) {
        return { next: compose, ok: false, reason: `${targetKey} 下已存在该内容，已跳过` };
      }
    }
  }
  lines.splice(subEnd, 0, ...reindentBlock(finalBlockLines, keyIndent + 2));
  return { next: lines.join("\n"), ok: true };
}

// 堆栈名称合法字符集：小写字母 / 数字 / 横线 / 下划线（与 Docker Compose 项目名规范一致）
// 中文、大写、空格等会被 Compose 强制改写（中文→"-"）并产生歧义，故前端直接拦在提交前
const STACK_NAME_RE = /^[a-z0-9_-]+$/;
const isValidStackName = (name: string) => STACK_NAME_RE.test(name);
const STACK_NAME_HINT = "堆栈名称只能包含小写字母、数字、横线(-)和下划线(_)";

/**
 * 编辑堆栈弹窗（4 页签 COMPOSE / .ENV / LABELS / SETTINGS）。
 * v1.65.4：导出并支持 `readOnly` —— 容器管理右键「编辑堆栈」以只读方式查看所属堆栈，
 * 不渲染保存按钮、内容区控件全部不可交互（详见 index.css 的 .ro-view）。
 */
export function StackEditorModal({ stack, onClose, engineId, onRefresh, tagLibrary = [], onCreateTag, composeTemplates = [], autoDetectWebui = true, readOnly = false }: { stack: Stack; onClose: () => void; engineId?: string; onRefresh?: () => void; tagLibrary?: ResourceTag[]; onCreateTag?: (name: string) => Promise<ResourceTag | null>; composeTemplates?: ComposeTemplate[]; autoDetectWebui?: boolean; /** v1.65.4 只读查看（不落盘、不写入） */ readOnly?: boolean }) {
  const [activeTab, setActiveTab] = useState<"compose" | "env" | "webui" | "settings">("compose");
  const [composeContent, setComposeContent] = useState(stack.composeContent ?? "");
  const [envContent, setEnvContent] = useState(stack.envContent ?? "");
  const [webuiLabels, setWebuiLabels] = useState<StackWebUILabel[]>(Array.isArray(stack.webuiLabels) ? stack.webuiLabels : []);
  /** 补齐完整 StackSettings：后端原始对象缺 name 时，下面的 settings.name.length 会抛错导致整页白屏 */
  const [settings, setSettings] = useState<StackSettings>(() => ({
    name: stack.settings?.name || stack.name || "",
    description: stack.settings?.description ?? stack.description ?? "",
    iconUrl: stack.settings?.iconUrl || stack.icon || "",
    defaultProfiles: stack.settings?.defaultProfiles || [],
    externalComposePath: stack.settings?.externalComposePath || "",
    externalEnvPath: stack.settings?.externalEnvPath || "",
    autoStart: stack.settings?.autoStart ?? false,
    forceRecreate: stack.settings?.forceRecreate ?? false,
    dockerTimeout: stack.settings?.dockerTimeout ?? 60,
    stopTimeout: stack.settings?.stopTimeout ?? 30,
    autoUpdateEnabled: stack.settings?.autoUpdateEnabled ?? false,
    autoUpdateMode: stack.settings?.autoUpdateMode || "notify",
    tags: stack.settings?.tags || [],
    remark: stack.settings?.remark || "",
  }));
  const [yamlValid, setYamlValid] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  /** 堆栈名称非法（含中文/大写/空格等）时标红并禁用保存；空值另由必填逻辑拦 */
  const nameInvalid = settings.name.length > 0 && !isValidStackName(settings.name);
  /** 一键填入模板面板的瞬时提示（同名跳过 / 结构错误原因） */
  const [tplHint, setTplHint] = useState<string | null>(null);
  /** 编辑器光标所在行（0-based；null = 用户尚未在编辑器中点击过） */
  const [caretLine, setCaretLine] = useState<number | null>(null);
  /** 填入单个模板项：按模板自身 insert 模式插入，缩进由模板自身决定，同名 key 已存在则跳过并提示 */
  const applyComposeTemplate = (tpl: ComposeTemplate) => {
    const res = insertTemplateBlock(composeContent, tpl.content, tpl.insert, caretLine);
    if (!res.ok) { setTplHint(res.reason || "无法填入"); return; }
    setComposeContent(res.next);
    setTplHint(null);
  };
  /** 一键全填入：按模板顺序逐项插入，已存在的自动跳过 */
  const applyAllComposeTemplates = () => {
    let cur = composeContent;
    // cursor 模式连续插入多项时，位置随已插入行数递进，保证顺序与模板列表一致
    let caret = caretLine;
    const skipped: string[] = [];
    for (const tpl of composeTemplates) {
      const res = insertTemplateBlock(cur, tpl.content, tpl.insert, caret);
      if (res.ok) {
        if (tpl.insert === "cursor" && caret != null) {
          caret += res.next.split("\n").length - cur.split("\n").length;
        }
        cur = res.next;
      } else skipped.push((tpl.content.split("\n")[0].split(":")[0] || tpl.content).trim() || "空模板");
    }
    setComposeContent(cur);
    setTplHint(skipped.length ? `已跳过：${skipped.join("、")}` : null);
  };
  const [iconUploading, setIconUploading] = useState(false);
  const iconInputRef = useRef<HTMLInputElement>(null);
  // 内嵌 SVG 图标的代码编辑器（settings.iconUrl 与 webuiLabels[i].iconUrl 共用）
  type IconTarget = { kind: "settings" } | { kind: "label"; index: number };
  const [svgEditorOpen, setSvgEditorOpen] = useState(false);
  const [svgTarget, setSvgTarget] = useState<IconTarget>({ kind: "settings" });
  const [svgDraft, setSvgDraft] = useState("");
  // 编辑器的实时校验结果与预览地址（空内容时 validate 返回全零，不会误报）
  const svgValidation = useMemo(() => validateSvgCode(svgDraft), [svgDraft]);
  const svgPreview = svgValidation.code ? svgToDataUri(svgValidation.code) : "";
  /** 读取图标的目标：stack 设置图标或某个 LABELS 服务的图标 */
  const getIconUrl = (t: IconTarget): string =>
    t.kind === "settings" ? settings.iconUrl : webuiLabels[t.index]?.iconUrl || "";
  const setIconUrl = (t: IconTarget, url: string) => {
    if (t.kind === "settings") {
      setSettings({ ...settings, iconUrl: url });
    } else {
      const next = [...webuiLabels];
      if (next[t.index]) next[t.index] = { ...next[t.index], iconUrl: url };
      setWebuiLabels(next);
    }
  };
  // LABELS 图标：本地文件 → data URI（LABELS 图标不托管于服务器，直接内联）
  const labelIconInputRef = useRef<HTMLInputElement>(null);
  const pendingLabelIconIndexRef = useRef<number>(-1);
  // v1.52.15：「从链接下载图标」弹窗目标（settings = 堆栈图标；label = 某个 LABELS 服务图标）
  const [iconDownloadTarget, setIconDownloadTarget] = useState<IconTarget | null>(null);

  // v1.50.33：图标输入框改为「输入名称自动匹配」（IconAutoComplete），移除图库下拉按钮

  const tabs = [
    { key: "compose", label: "COMPOSE", icon: <FileCode size={14} /> },
    { key: "env", label: ".ENV", icon: <Wrench size={14} /> },
    { key: "webui", label: "LABELS", icon: <Globe size={14} /> },
    { key: "settings", label: "SETTINGS", icon: <SettingsIcon size={14} /> },
  ];

  // 切换到 Web UI Labels Tab 时，自动识别 compose 中的服务并补全缺失条目；
  // 自动识别出的条目即时落盘，使容器管理的「打开 WebUI」无需手动点「应用」即可生效
  const webuiLabelsRef = useRef(webuiLabels);
  webuiLabelsRef.current = webuiLabels;

  useEffect(() => {
    if (activeTab !== "webui") return;
    // v1.65.4 只读查看：不得自动补全并落盘（否则「只看不改」也会写 .stack-meta.json）
    if (readOnly) return;
    // 设置中心 → 编辑堆栈：自动识别开关关闭时不补全（v1.44.0）
    if (!autoDetectWebui) return;
    const services = parseComposeServices(composeContent, envContent);
    if (services.length === 0) return;

    const prev = webuiLabelsRef.current;
    const existingNames = new Set(prev.map((l) => l.serviceName).filter(Boolean));
    // 只补全识别到宿主机端口的服务：未声明 ports 的服务无法给出 WebUI 地址，不进 LABELS（v1.44.0）
    const missing = services.filter((s) => !existingNames.has(s.name) && s.hostPort);
    if (missing.length === 0) return; // 无需补全

    // WebUI URL 默认 = 地址栏 scheme://hostname : 识别到的宿主机端口
    const base = `${window.location.protocol}//${window.location.hostname}`;
    // 只追加缺失的服务，保留已有配置（自动填入宿主机端口与 WebUI 地址）
    const next = [
      ...prev,
      ...missing.map((s) => ({
        serviceName: s.name,
        description: "",
        iconUrl: "",
        // v1.65.7：协议默认 http（用户拍板；与端口同排下拉，可手改为 https）
        webuiScheme: "http" as const,
        webuiPort: s.hostPort || "",
        webuiUrl: s.hostPort ? `${base}:${s.hostPort}` : "",
        defaultShell: "/bin/sh",
        tags: [],
      })),
    ];
    setWebuiLabels(next);
    // 自动识别即落盘：否则容器管理「打开 WebUI」需等用户手动「应用」才生效
    if (engineId) {
      saveStackSettingsApi(engineId, stack.name, { webuiLabels: next })
        .then(() => onRefresh?.())
        .catch(() => { /* 落盘失败不影响本地展示 */ });
    }
  }, [activeTab, composeContent, envContent, engineId, stack.name, onRefresh, autoDetectWebui, readOnly]);

  const handleSave = async () => {
    // v1.65.4 只读查看：任何路径（按钮 / 快捷键 / 误触）都不落盘
    if (readOnly) return;
    // 堆栈名称非法（中文/大写/空格等）或为空：直接拦下，避免落盘后被 Compose 改写产生歧义
    if (!settings.name.trim() || !isValidStackName(settings.name)) {
      setSaveError("堆栈名称不合法：" + STACK_NAME_HINT);
      return;
    }
    if (!engineId || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      if (activeTab === "compose") {
        await saveStackComposeApi(engineId, stack.name, composeContent);
      } else if (activeTab === "env") {
        await saveStackEnvApi(engineId, stack.name, envContent);
      } else if (activeTab === "webui") {
        const normalized = await saveStackSettingsApi(engineId, stack.name, { webuiLabels });
        // v1.49.0：URL/data URI 已被服务端转存为图库本地 URL，回填表单保持一致
        if (normalized?.webuiLabels) setWebuiLabels(normalized.webuiLabels);
      } else if (activeTab === "settings") {
        const normalized = await saveStackSettingsApi(engineId, stack.name, settings);
        if (normalized?.iconUrl !== undefined) setSettings((s) => ({ ...s, iconUrl: normalized.iconUrl as string }));
        // 名称变更后目录已被重命名，关闭弹窗避免后续操作使用旧名称
        if (settings.name && settings.name !== stack.name) {
          setSaveSuccess(true);
          onRefresh?.();
          setTimeout(() => onClose(), 800);
          return;
        }
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
      onRefresh?.();
    } catch (e: any) {
      setSaveError(e.message || "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleIconUpload = async (file: File) => {
    if (!engineId || iconUploading) return;
    setIconUploading(true);
    try {
      const iconUrl = await uploadStackIconApi(engineId, stack.name, file);
      setSettings({ ...settings, iconUrl });
      onRefresh?.();
    } catch (e: any) {
      setSaveError(e.message || "图标上传失败");
    } finally {
      setIconUploading(false);
    }
  };

  /** LABELS 服务图标上传（v1.49.0）：优先存入堆栈图库 icon/ 文件夹转本地图标；
   *  SSH 引擎等无法落盘时回落为内联 data URI（保持旧行为兜底） */
  const handleLabelIconFile = async (index: number, file: File) => {
    if (!engineId) return;
    try {
      const url = await uploadStackIconApi(engineId, stack.name, file, false);
      setIconUrl({ kind: "label", index }, url);
      onRefresh?.();
      return;
    } catch { /* 图库不可用（如 SSH 引擎）：回落内联 */ }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      if (url) setIconUrl({ kind: "label", index }, url);
    };
    reader.onerror = () => setSaveError("图标读取失败");
    reader.readAsDataURL(file);
  };

  /**
   * 图标输入框变化：直接粘贴 SVG 源码时自动转成 data URI。
   * 这样即使用户不点「SVG 代码」按钮，把代码粘进输入框也能正常工作。
   */
  const handleIconInputChange = (t: IconTarget, val: string) => {
    if (!isSvgCode(val)) {
      setIconUrl(t, val);
      return;
    }
    const { code, error } = validateSvgCode(val);
    if (error) {
      setSaveError(error);
      return;
    }
    setSaveError(null);
    setIconUrl(t, svgToDataUri(code));
  };

  /** 打开 SVG 代码编辑器：已内嵌 SVG 时回填原码，否则从空白开始 */
  const openSvgEditor = (t: IconTarget) => {
    setSvgTarget(t);
    const cur = getIconUrl(t);
    setSvgDraft(isInlineSvgIcon(cur) ? dataUriToSvg(cur) || "" : "");
    setSaveError(null);
    setSvgEditorOpen(true);
  };

  /** 应用编辑器里的 SVG 代码（写进 iconUrl，需再点 APPLY 才会落盘） */
  const applySvgCode = () => {
    const { code, error } = validateSvgCode(svgDraft);
    if (error) {
      setSaveError(error);
      return;
    }
    if (!code) {
      setIconUrl(svgTarget, ""); // 内容为空视为清除图标
      setSvgEditorOpen(false);
      return;
    }
    setSaveError(null);
    setIconUrl(svgTarget, svgToDataUri(code));
    setSvgEditorOpen(false);
  };

  // 生成 .ENV 模板：从 compose 中识别服务名，输出通用变量骨架
  const handleCreateEnvTemplate = () => {
    const services = parseComposeServices(composeContent);
    const lines = [
      "# 环境变量模板（由系统自动生成）",
      "# 每行格式 KEY=VALUE，支持 # 注释",
      "",
      `COMPOSE_PROJECT_NAME=${stack.name}`,
      "TZ=Asia/Shanghai",
      "PUID=99",
      "PGID=100",
    ];
    if (services.length > 0) {
      lines.push("", "# 各服务端口变量");
      for (const s of services) {
        lines.push(`# ${s.name.toUpperCase().replace(/[-.]/g, "_")}_PORT=`);
      }
    }
    setEnvContent(lines.join("\n"));
  };

  // 居中弹窗（与容器详情一致）；bodyClassName 让内部保持 flex 布局
  return (
    <Modal
      open={true}
      onClose={onClose}
      size="full"
      dismissable={false}
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden">
              {stack.icon ? <img src={stack.icon} alt="" className="w-8 h-8 rounded" /> : <Layers size={16} className="text-slate-400" />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2">
                {readOnly ? "查看堆栈" : "编辑堆栈"}: {stack.name}
                {readOnly && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold tracking-wider text-amber-600">只读</span>
                )}
              </h2>
              <p className="text-xs text-slate-400">{stack.composeFilePath}</p>
            </div>
          </div>
          {(saveError || saveSuccess) && (
            <div className="flex items-center gap-2">
              {saveError && (
                <span className="flex items-center gap-1 text-xs text-red-500"><AlertCircle size={12} /> {saveError}</span>
              )}
              {saveSuccess && (
                <span className="flex items-center gap-1 text-xs text-green-600"><CheckCircle2 size={12} /> 已保存</span>
              )}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-6 border-b border-slate-200">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold tracking-wider border-b-2 transition-colors ${
                activeTab === tab.key ? "border-blue-500 text-blue-600" : "border-transparent text-slate-400 hover:text-slate-600"
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === "compose" && (
            <div className="flex flex-col h-full p-6 gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">支持的文件名:</span>
                {["compose.yaml", "docker-compose.yaml", "compose.yml", "docker-compose.yml"].map((f) => {
                  const baseName = stack.composeFilePath.split(/[\\/]/).pop() || "";
                  return <Tag key={f} text={f} color={baseName === f ? "blue" : "slate"} />;
                })}
              </div>
              <div className="flex gap-3 flex-1 min-h-0">
                {/* 左：YAML 编辑器（行号 + 高亮 + Lint + 格式化） */}
                <YamlEditor
                  className="flex-1 min-w-0"
                  value={composeContent}
                  readOnly={readOnly}
                  onChange={(v) => { setComposeContent(v); setTplHint(null); }}
                  onValidChange={(v) => setYamlValid(v)}
                  onCursorLineChange={(l) => setCaretLine((prev) => (prev === l ? prev : l))}
                  placeholder={"services:\n  web:\n    restart: unless-stopped\n    ports:\n      - \"8080:80\"\n    image: nginx:alpine"}
                />
                {/* 右：一键填入模板面板（系统设置 → 编辑堆栈 配置；只读查看时不提供） */}
                {composeTemplates.length > 0 && !readOnly && (
                  <div className="w-52 shrink-0 flex flex-col border border-slate-200 rounded-lg bg-slate-50/60 overflow-hidden">
                    <div className="px-3 py-2 border-b border-slate-100 text-xs font-semibold text-slate-500">
                      一键填入
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                      {composeTemplates.map((tpl, i) => (
                        <button
                          key={i}
                          onClick={() => applyComposeTemplate(tpl)}
                          title={`填入: ${tpl.content}\n位置: ${insertPositionLabel(tpl.insert)}`}
                          className="w-full text-left px-2 py-1.5 rounded-md border border-slate-200 bg-white font-mono text-[11px] leading-relaxed text-slate-600 hover:border-blue-400 hover:text-blue-600 transition-colors whitespace-pre-wrap break-words"
                        >
                          <span className="inline-block mb-0.5 px-1 rounded bg-slate-100 text-[9px] text-slate-400 uppercase">
                            {insertPositionLabel(tpl.insert)}
                          </span>
                          {"\n"}
                          {tpl.content.trim() || `（空模板 ${i + 1}）`}
                        </button>
                      ))}
                    </div>
                    <div className="p-2 border-t border-slate-100 space-y-1.5">
                      {tplHint && (
                        <div className="text-[11px] text-amber-600 leading-snug break-all">{tplHint}</div>
                      )}
                      <button
                        onClick={applyAllComposeTemplates}
                        className="w-full px-2 py-1.5 text-xs text-white bg-blue-500 rounded-md hover:bg-blue-600 transition-colors"
                      >
                        全部填入
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "env" && (
            <div className="p-6">
              {envContent.trim() === "" ? (
                <div className="border border-dashed border-slate-300 rounded-lg py-16 text-center bg-slate-50/50">
                  <Wrench size={32} className="mx-auto mb-3 text-slate-300" />
                  <p className="text-sm text-slate-500 mb-1">尚未创建 .env 文件</p>
                  <p className="text-xs text-slate-400 mb-5">环境变量以 KEY=VALUE 格式逐行定义，可被 Compose 中的 {"${VAR}"} 引用</p>
                  {/* 只读查看时无可创建：隐藏「生成模板」入口 */}
                  {!readOnly && (
                    <button
                      onClick={handleCreateEnvTemplate}
                      className="px-4 py-2 text-xs font-semibold tracking-wider text-white bg-blue-500 rounded-lg hover:bg-blue-600"
                    >
                      CREATE .ENV TEMPLATE
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-700">环境变量编辑</h3>
                    {!readOnly && (
                      <button
                        onClick={handleCreateEnvTemplate}
                        className="text-xs text-blue-500 hover:text-blue-600 hover:underline"
                      >
                        重新生成模板（覆盖当前内容）
                      </button>
                    )}
                  </div>
                  <EnvEditor
                    value={envContent}
                    onChange={setEnvContent}
                    readOnly={readOnly}
                    minHeight={320}
                  />
                  <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <p className="text-xs text-blue-600">
                      提示: 在 Compose 文件中使用 <code className="font-mono bg-blue-100 px-1 rounded">{"${VAR_NAME}"}</code> 引用环境变量
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "webui" && (
            <div className={`p-6 ${readOnly ? "ro-view" : ""}`}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Web UI Labels 配置</h3>
                  <p className="text-xs text-slate-400 mt-0.5">自动识别 Compose 中的服务，为每个服务配置 WebUI 访问地址和图标</p>
                </div>
                <button
                  onClick={() => setWebuiLabels([...webuiLabels, { serviceName: "", description: "", iconUrl: "", webuiScheme: "http" as const, webuiPort: "", webuiUrl: "", defaultShell: "/bin/sh", tags: [] }])}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600"
                >
                  <Plus size={14} /> 添加服务
                </button>
              </div>
              {/* 服务自动识别状态条：实时从 Compose 内容解析 */}
              {(() => {
                const detected = parseComposeServices(composeContent, envContent);
                if (detected.length === 0) {
                  return (
                    <div className="flex items-center gap-2 px-3 py-2 mb-4 bg-amber-50 border border-amber-100 rounded-lg">
                      <AlertCircle size={14} className="text-amber-500 flex-shrink-0" />
                      <span className="text-xs text-amber-600">未在 Compose 中识别到服务，请检查 services: 段或手动添加</span>
                    </div>
                  );
                }
                const configured = new Set(webuiLabels.map((l) => l.serviceName).filter(Boolean));
                // 「将自动补全」只针对识别到宿主机端口的服务；未声明 ports 的服务不会自动进 LABELS（v1.44.0）
                const missing = detected.filter((s) => !configured.has(s.name) && s.hostPort);
                return (
                  <div className="flex items-center gap-2 flex-wrap px-3 py-2 mb-4 bg-blue-50 border border-blue-100 rounded-lg">
                    <CheckCircle2 size={14} className="text-blue-500 flex-shrink-0" />
                    <span className="text-xs text-blue-600">
                      已识别 {detected.length} 个服务：{detected.map((s) => (
                        <span key={s.name} className={`inline-block px-1.5 py-0.5 mx-0.5 rounded font-mono text-[11px] ${configured.has(s.name) ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-500"}`}>{s.name}</span>
                      ))}
                      {missing.length > 0 && <span className="text-slate-400">（{missing.length} 个未配置，将自动补全）</span>}
                    </span>
                  </div>
                );
              })()}
              <div className="space-y-4">
                {webuiLabels.map((label, i) => (
                  <div key={i} className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-slate-500">
                        {label.serviceName || `服务 #${i + 1}`}
                      </span>
                      <button
                        onClick={() => setWebuiLabels(webuiLabels.filter((_, idx) => idx !== i))}
                        className="p-1 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <FormField label="服务名称">
                        <Input value={label.serviceName} onChange={(val) => {
                          const next = [...webuiLabels];
                          next[i] = { ...label, serviceName: val };
                          setWebuiLabels(next);
                        }} placeholder="如: jellyfin" />
                      </FormField>
                      <FormField label="图标">
                        {isInlineSvgIcon(label.iconUrl) ? (
                          // 内嵌 SVG：base64 串很长，塞进单行输入框毫无意义，改为展示条 + 编辑入口
                          <div className="flex items-center gap-3 px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50">
                            <img src={label.iconUrl} alt="" className="w-6 h-6 flex-shrink-0" />
                            <span className="flex-1 text-sm text-slate-600 truncate">
                              内嵌 SVG 图标（{svgSizeLabel(label.iconUrl)}）
                            </span>
                            <button
                              type="button"
                              onClick={() => openSvgEditor({ kind: "label", index: i })}
                              className="flex items-center gap-1 px-2 py-1 text-xs text-slate-600 border border-slate-200 rounded hover:bg-white whitespace-nowrap"
                            >
                              <Code size={12} /> 编辑代码
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...webuiLabels];
                                next[i] = { ...label, iconUrl: "" };
                                setWebuiLabels(next);
                              }}
                              className="flex items-center gap-1 px-2 py-1 text-xs text-slate-500 border border-slate-200 rounded hover:bg-white hover:text-red-600 whitespace-nowrap"
                            >
                              <Trash2 size={12} /> 清除
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <IconAutoComplete
                              value={label.iconUrl}
                              onChange={(val) => handleIconInputChange({ kind: "label", index: i }, val)}
                              onPick={(url) => setIconUrl({ kind: "label", index: i }, url)}
                              engineId={engineId}
                              stackName={stack.name}
                              placeholder="https://... 、上传本地图片，或直接粘贴 SVG 代码"
                            />
                            <input
                              ref={labelIconInputRef}
                              type="file"
                              accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp,image/x-icon"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleLabelIconFile(pendingLabelIconIndexRef.current, file);
                                e.target.value = "";
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => { pendingLabelIconIndexRef.current = i; labelIconInputRef.current?.click(); }}
                              title="上传本地图片（含 .svg 文件）"
                              className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Upload size={14} /> 上传
                            </button>
                            {/* v1.52.15：从链接下载图标写入图标库目录；名称预填服务名称（可手改） */}
                            <button
                              type="button"
                              onClick={() => setIconDownloadTarget({ kind: "label", index: i })}
                              title="从链接下载图标到图标库目录"
                              className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Download size={14} /> 下载
                            </button>
                            <button
                              type="button"
                              onClick={() => openSvgEditor({ kind: "label", index: i })}
                              title="粘贴 SVG 代码作为图标"
                              className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Code size={14} /> SVG
                            </button>
                          </div>
                        )}
                      </FormField>
                      {/* v1.65.7：协议（http/https）与端口同排拆成两段，两者合计宽度 = 原端口输入框宽度
                          宽度必须由外层 div 固定：Select/Input 内置 w-full 会压过 className 里的 w-24 */}
                      <FormField label="WebUI 端口">
                        <div className="flex gap-2">
                          <div className="w-24 shrink-0">
                            <Select
                              value={label.webuiScheme === "https" ? "https" : "http"}
                              onChange={(val) => {
                                const next = [...webuiLabels];
                                next[i] = { ...label, webuiScheme: val === "https" ? "https" : "http" };
                                setWebuiLabels(next);
                              }}
                              options={[
                                { value: "http", label: "http" },
                                { value: "https", label: "https" },
                              ]}
                            />
                          </div>
                          <Input value={label.webuiPort} onChange={(val) => {
                            const next = [...webuiLabels];
                            next[i] = { ...label, webuiPort: val };
                            setWebuiLabels(next);
                          }} placeholder="如: 8096" className="flex-1 min-w-0" />
                        </div>
                      </FormField>
                      <FormField label="WebUI URL">
                        <Input value={label.webuiUrl} onChange={(val) => {
                          const next = [...webuiLabels];
                          next[i] = { ...label, webuiUrl: val };
                          setWebuiLabels(next);
                        }} placeholder="http://localhost:8096" />
                      </FormField>
                      <FormField label="默认 Shell">
                        <Select
                          value={label.defaultShell}
                          onChange={(val) => {
                            const next = [...webuiLabels];
                            next[i] = { ...label, defaultShell: val };
                            setWebuiLabels(next);
                          }}
                          options={[
                            { value: "/bin/sh", label: "/bin/sh" },
                            { value: "/bin/bash", label: "/bin/bash" },
                            { value: "/bin/ash", label: "/bin/ash (Alpine)" },
                            { value: "/bin/zsh", label: "/bin/zsh" },
                          ]}
                        />
                      </FormField>
                      <FormField label="标签">
                        <TagSelect
                          library={tagLibrary}
                          value={label.tags || []}
                          onCreateTag={onCreateTag}
                          onChange={(next) => {
                            const arr = [...webuiLabels];
                            arr[i] = { ...label, tags: next };
                            setWebuiLabels(arr);
                          }}
                          placeholder="选择标签（容器管理/堆栈管理列表将同步显示）"
                        />
                      </FormField>
                    </div>

                    {/* 描述：样式与位置对齐 SETTINGS 页的描述（v1.44.1，标签已移至默认 Shell 右侧） */}
                    <div className="mt-3">
                      <FormField label="描述">
                        <Input value={label.description || ""} onChange={(val) => {
                          const next = [...webuiLabels];
                          next[i] = { ...label, description: val };
                          setWebuiLabels(next);
                        }} placeholder="服务的用途说明（可选）" />
                      </FormField>
                    </div>
                  </div>
                ))}
                {webuiLabels.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-8">暂无 WebUI Labels 配置</p>
                )}
              </div>
            </div>
          )}

          {activeTab === "settings" && (
            <div className={`p-6 space-y-5 ${readOnly ? "ro-view" : ""}`}>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="堆栈名称" required>
                  <div>
                    <Input
                      value={settings.name}
                      onChange={(val) => setSettings({ ...settings, name: val })}
                      className={nameInvalid ? "!border-red-400 focus:!border-red-400 focus:!ring-red-500/20" : ""}
                    />
                    {nameInvalid && <p className="text-[11px] text-red-500 mt-1">{STACK_NAME_HINT}</p>}
                  </div>
                </FormField>
                <FormField label="图标">
                  {isInlineSvgIcon(settings.iconUrl) ? (
                    // 内嵌 SVG：base64 串很长，塞进单行输入框毫无意义，改为展示条 + 编辑入口
                    <div className="flex items-center gap-3 px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50">
                      <img src={settings.iconUrl} alt="" className="w-6 h-6 flex-shrink-0" />
                      <span className="flex-1 text-sm text-slate-600 truncate">
                        内嵌 SVG 图标（{svgSizeLabel(settings.iconUrl)}）
                      </span>
                      <button
                        type="button"
                        onClick={() => openSvgEditor({ kind: "settings" })}
                        className="flex items-center gap-1 px-2 py-1 text-xs text-slate-600 border border-slate-200 rounded hover:bg-white whitespace-nowrap"
                      >
                        <Code size={12} /> 编辑代码
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, iconUrl: "" })}
                        className="flex items-center gap-1 px-2 py-1 text-xs text-slate-500 border border-slate-200 rounded hover:bg-white hover:text-red-600 whitespace-nowrap"
                      >
                        <Trash2 size={12} /> 清除
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <IconAutoComplete
                        value={settings.iconUrl}
                        onChange={(val) => handleIconInputChange({ kind: "settings" }, val)}
                        onPick={(url) => setIconUrl({ kind: "settings" }, url)}
                        engineId={engineId}
                        stackName={stack.name}
                        placeholder="https://... 、上传本地图片，或直接粘贴 SVG 代码"
                      />
                      <input
                        ref={iconInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp,image/x-icon"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleIconUpload(file);
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => iconInputRef.current?.click()}
                        disabled={iconUploading}
                        title="上传本地图片（含 .svg 文件）"
                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        {iconUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                        上传
                      </button>
                      {/* v1.52.15：从链接下载图标写入图标库目录；名称预填堆栈名称（可手改） */}
                      <button
                        type="button"
                        onClick={() => setIconDownloadTarget({ kind: "settings" })}
                        title="从链接下载图标到图标库目录"
                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Download size={14} /> 下载
                      </button>
                      <button
                        type="button"
                        onClick={() => openSvgEditor({ kind: "settings" })}
                        title="粘贴 SVG 代码作为图标"
                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Code size={14} /> SVG
                      </button>
                    </div>
                  )}
                </FormField>
              </div>

              <FormField label="标签" hint="与容器管理共用同一套标签库；此处选择的标签将显示在堆栈管理页「标签」列">
                <TagSelect
                  library={tagLibrary}
                  value={settings.tags || []}
                  onChange={(next) => setSettings({ ...settings, tags: next })}
                  onCreateTag={onCreateTag}
                  placeholder="选择标签（容器管理/堆栈管理列表将同步显示）"
                />
              </FormField>

              <FormField label="描述">
                <Input value={settings.description} onChange={(val) => setSettings({ ...settings, description: val })} />
              </FormField>

              {/* v1.65.3 备注：多行自由文本，只落 .stack-meta.json（不进 compose、不参与启动） */}
              <FormField label="备注" hint="仅本地保存（.stack-meta.json），不写入 compose、不影响容器运行">
                <textarea
                  value={settings.remark || ""}
                  onChange={(e) => setSettings({ ...settings, remark: e.target.value })}
                  rows={4}
                  placeholder="维护窗口、依赖关系、升级前备份路径等，例如：依赖 nas-db；升级前先备份 /volume1/docker/demo"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                />
              </FormField>
            </div>
          )}
        </div>

        {/* Footer status bar (Unraid style) */}
        <div className="flex items-center justify-between px-6 py-2.5 border-t border-slate-200 bg-slate-50 rounded-b-xl">
          <div className="flex items-center gap-5 text-xs min-w-0">
            <span className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-slate-400">PROJECT DIR</span>
              <span className="font-mono text-slate-600 truncate" title={stack.composeFilePath}>{stack.composeFilePath.split(/[\\/]/).slice(0, -1).join("/") || "/"}</span>
            </span>
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-slate-400">EDITING FILE</span>
              <span className="font-mono text-slate-600 truncate">
                {activeTab === "compose"
                  ? (stack.composeFilePath.split(/[\\/]/).pop() || "compose.yaml")
                  : activeTab === "env" ? ".env"
                  : activeTab === "webui" ? "labels"
                  : "settings"}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {readOnly ? (
              <span className="text-[11px] text-slate-400 mr-1">只读查看（从容器管理打开）：不会写入任何文件</span>
            ) : (
              <>
                {saving && <Loader2 size={14} className="animate-spin text-blue-500" />}
                <button
                  onClick={async () => { await handleSave(); onClose(); }}
                  disabled={saving || nameInvalid || !settings.name.trim()}
                  className="px-4 py-1.5 text-xs font-semibold tracking-wider text-white bg-green-600 rounded hover:bg-green-700 disabled:opacity-50"
                >
                  确定
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || nameInvalid || !settings.name.trim()}
                  className="px-4 py-1.5 text-xs font-semibold tracking-wider text-white bg-blue-500 rounded hover:bg-blue-600 disabled:opacity-50"
                >
                  应用
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold tracking-wider text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-100"
            >
              关闭
            </button>
          </div>
        </div>

        {/* v1.52.15：「从链接下载图标」弹窗（z-[1200] 覆盖编辑弹窗）；名称按目标预填：LABELS=服务名称 / SETTINGS=堆栈名称 */}
        {iconDownloadTarget && (
          <NavIconDownloadModal
            suggestedName={iconDownloadTarget.kind === "settings" ? (settings.name.trim() || stack.name) : (webuiLabels[iconDownloadTarget.index]?.serviceName?.trim() || stack.name)}
            onDownloaded={(u) => setIconUrl(iconDownloadTarget, u)}
            onClose={() => setIconDownloadTarget(null)}
          />
        )}

        {/* 内嵌 SVG 图标：代码编辑器 */}
        <Modal
          open={svgEditorOpen}
          onClose={() => setSvgEditorOpen(false)}
          title="SVG 图标代码"
          size="lg"
          footer={
            <>
              <button
                onClick={() => setSvgEditorOpen(false)}
                className="px-4 py-2 text-sm text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
              >
                取消
              </button>
              <button
                onClick={applySvgCode}
                disabled={!!svgValidation.error}
                className="px-4 py-2 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {svgValidation.code ? "应用" : "清除图标"}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-xs text-slate-500 leading-relaxed">
              粘贴 SVG 源码（以 <code className="px-1 bg-slate-100 rounded">&lt;svg</code> 开头）。
              保存时会自动剔除脚本、事件属性与 <code className="px-1 bg-slate-100 rounded">javascript:</code> 链接，
              再编码为 data URI 存入图标字段；单张上限 {MAX_SVG_BYTES / 1024} KB。
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">SVG 代码</label>
                <textarea
                  value={svgDraft}
                  onChange={(e) => setSvgDraft(e.target.value)}
                  rows={12}
                  spellCheck={false}
                  placeholder={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  ...\n</svg>'}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">预览</label>
                <div className="h-[248px] flex items-center justify-center border border-slate-200 rounded-lg bg-slate-50">
                  {svgPreview ? (
                    <img src={svgPreview} alt="SVG 预览" className="max-w-[80%] max-h-[80%]" />
                  ) : (
                    <span className="text-xs text-slate-400">填入有效 SVG 代码后在此预览</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className={svgValidation.error ? "text-red-500" : "text-slate-400"}>
                {svgValidation.error || (svgValidation.bytes > 0 ? `体积 ${(svgValidation.bytes / 1024).toFixed(1)} KB` : "等待输入")}
              </span>
              <span className="text-slate-400">应用后需再点「应用 / 确定」才会保存</span>
            </div>
          </div>
        </Modal>
    </Modal>
  );
}

// ============ Create Stack Modal ============

function CreateStackModal({ onClose, engineId, onRefresh, onCreated }: { onClose: () => void; engineId?: string; onRefresh?: () => void; onCreated?: (name: string) => void }) {
  const [method, setMethod] = useState("editor");
  const [stackName, setStackName] = useState("");
  const [stackDescription, setStackDescription] = useState("");
  const [composeContent, setComposeContent] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [yamlValid, setYamlValid] = useState(true);
  // 堆栈名称非法（中文/大写/空格等）：标红 + 禁用「创建」；空值另由必填逻辑拦
  const nameInvalid = stackName.length > 0 && !isValidStackName(stackName);
  const nameBorderCls = nameInvalid ? "!border-red-400 focus:!border-red-400 focus:!ring-red-500/20" : "";
  // 从堆栈备份初始化：选中的堆栈备份 zip + 隐藏 file input
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // 上传 compose 文件：点击与拖拽两条路径共用同一处理函数
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDragging, setUploadDragging] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  /**
   * 载入用户选择的 compose 文件：回填 composeContent（「创建」按钮读的就是它）+ 堆栈名称兜底。
   * 名称按后端 `createStack` 的校验规则（仅字母 / 数字 / 横线 / 下划线）清洗：文件名里的
   * 点与空格统一换成横线，否则 `my.stack.yml` 这类名字会被后端直接拒绝。
   * 名称留空时才用文件名兜底，不覆盖用户已填的内容。
   */
  const handleComposeFile = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setCreateError(`文件过大（${(file.size / 1024 / 1024).toFixed(1)} MB），上限 1 MB`);
      return;
    }
    let text = "";
    try {
      text = await file.text();
    } catch {
      setCreateError("读取文件失败，请重试或改用 Web 编辑器");
      return;
    }
    if (!text.trim()) {
      setCreateError("文件内容为空");
      return;
    }
    setUploadFile(file);
    setComposeContent(text);
    setYamlValid(true);
    setCreateError(null);
    const derived = file.name
      .replace(/\.[^.]*$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (derived) setStackName((prev) => (prev.trim() ? prev : derived));
  };

  const methods = [
    { key: "editor", label: "Web 编辑器", icon: <Edit3 size={20} />, desc: "从零编写 compose 文件" },
    { key: "upload", label: "上传文件", icon: <Upload size={20} />, desc: "上传本地 compose 文件" },
    { key: "convert", label: "命令转换", icon: <ArrowLeftRight size={20} />, desc: "docker run → Compose" },
    { key: "fromBackup", label: "堆栈备份", icon: <Package size={20} />, desc: "上传堆栈备份直接还原" },
  ];

  // ===== 命令转换面板状态 =====
  const [convertInput, setConvertInput] = useState("");
  const [convertResult, setConvertResult] = useState<ConvertResult | null>(null);
  /** 复制反馈：done=已复制；manual=浏览器拒绝自动复制，已选中文本待用户 Ctrl+C */
  const [convertCopyState, setConvertCopyState] = useState<"idle" | "done" | "manual">("idle");
  const convertOutputRef = useRef<HTMLPreElement>(null);

  /** 复制转换结果（不静默失败：失败时选中文本并提示手动复制） */
  const handleCopyConvertResult = async () => {
    const text = convertResult?.output ?? "";
    if (!text) return;
    if (await copyText(text)) {
      setConvertCopyState("done");
    } else {
      selectNodeText(convertOutputRef.current);
      setConvertCopyState("manual");
    }
    window.setTimeout(() => setConvertCopyState("idle"), 2500);
  };

  /** 执行转换 */
  const runConvert = () => setConvertResult(convert(convertInput));

  /**
   * 用转换结果新建堆栈：回填 compose 内容并切到 Web 编辑器。
   * 只有 run2compose 方向才有意义（compose2run 产出的是 docker run 命令，不是 compose）。
   */
  const useConvertedCompose = () => {
    if (!convertResult?.ok || !convertResult.output.trim()) return;
    setComposeContent(convertResult.output);
    setYamlValid(true);
    setCreateError(null);
    setMethod("editor");
  };

  const handleCreate = async () => {
    if (!stackName.trim()) { setCreateError("请输入堆栈名称"); return; }
    if (!isValidStackName(stackName.trim())) { setCreateError("堆栈名称不合法：" + STACK_NAME_HINT); return; }
    if (!composeContent.trim()) { setCreateError("compose 文件内容不能为空"); return; }
    if (!engineId) { setCreateError("未选择 Docker 引擎"); return; }
    setCreating(true);
    setCreateError(null);
    try {
      await createStackApi(engineId, stackName.trim(), stackDescription.trim(), composeContent);
      onRefresh?.();
      onCreated?.(stackName.trim());
    } catch (e: any) {
      setCreateError(e.message || "创建失败");
    } finally {
      setCreating(false);
    }
  };

  /** 从上传的堆栈备份 zip 初始化新堆栈（名称用于避免与现有堆栈冲突） */
  const handleCreateFromBackup = async () => {
    if (!stackName.trim()) { setCreateError("请输入堆栈名称"); return; }
    if (!isValidStackName(stackName.trim())) { setCreateError("堆栈名称不合法：" + STACK_NAME_HINT); return; }
    if (!backupFile) { setCreateError("请选择堆栈备份文件（.zip）"); return; }
    if (!engineId) { setCreateError("未选择 Docker 引擎"); return; }
    setCreating(true);
    setCreateError(null);
    try {
      await createStackFromBackupApi(engineId, stackName.trim(), backupFile);
      onRefresh?.();
      onCreated?.(stackName.trim());
    } catch (e: any) {
      setCreateError(e.message || "创建失败");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="创建新堆栈" size="lg" dismissable={false}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {methods.map((m) => (
            <button
              key={m.key}
              onClick={() => setMethod(m.key)}
              disabled={creating}
              className={`flex items-start gap-2.5 p-3 rounded-lg border-2 text-left transition-all ${
                method === m.key ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-slate-300"
              } ${creating ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${method === m.key ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500"}`}>
                {m.icon}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-700">{m.label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{m.desc}</p>
              </div>
            </button>
          ))}
        </div>

        {method === "editor" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="堆栈名称" required>
                <div>
                  <Input value={stackName} onChange={setStackName} placeholder="如: my-new-stack" disabled={creating} className={nameBorderCls} />
                  {nameInvalid && <p className="text-[11px] text-red-500 mt-1">{STACK_NAME_HINT}</p>}
                </div>
              </FormField>
              <FormField label="描述">
                <Input value={stackDescription} onChange={setStackDescription} placeholder="简要描述堆栈用途" disabled={creating} />
              </FormField>
            </div>
            <FormField label="Compose 文件内容" required>
              <YamlEditor
                className={creating ? "opacity-60 pointer-events-none" : ""}
                value={composeContent}
                onChange={(v) => {
                  setComposeContent(v);
                  setYamlValid(v.trim().length > 0);
                }}
                onValidChange={setYamlValid}
                minHeight={260}
                placeholder={"在此输入 compose 内容，或使用「上传文件 / 命令转换 / 堆栈备份」初始化"}
              />
            </FormField>
          </div>
        )}

        {method === "upload" && (
          <div className="space-y-3">
            <FormField label="堆栈名称" required>
              <div>
                <Input value={stackName} onChange={setStackName} placeholder="如: my-new-stack" disabled={creating} className={nameBorderCls} />
                {nameInvalid && <p className="text-[11px] text-red-500 mt-1">{STACK_NAME_HINT}</p>}
              </div>
            </FormField>
            <FormField label="描述">
              <Input value={stackDescription} onChange={setStackDescription} placeholder="简要描述堆栈用途" disabled={creating} />
            </FormField>
            <div
              role="button"
              tabIndex={0}
              onClick={() => { if (!creating) uploadInputRef.current?.click(); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (!creating) uploadInputRef.current?.click();
                }
              }}
              onDragOver={(e) => { e.preventDefault(); if (!creating) setUploadDragging(true); }}
              onDragLeave={() => setUploadDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setUploadDragging(false);
                if (!creating) void handleComposeFile(e.dataTransfer.files?.[0]);
              }}
              className={`w-full border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                creating
                  ? "opacity-50 cursor-not-allowed border-slate-200"
                  : uploadDragging
                    ? "border-blue-500 bg-blue-50 cursor-pointer"
                    : "border-slate-200 hover:border-blue-400 cursor-pointer"
              }`}
            >
              <Upload size={32} className={`mx-auto mb-2 ${uploadDragging ? "text-blue-500" : "text-slate-400"}`} />
              <p className="text-sm text-slate-600">{uploadFile ? uploadFile.name : "点击或拖拽上传 compose 文件"}</p>
              <p className="text-xs text-slate-400 mt-1">
                {uploadFile ? "已载入内容，可直接创建或切到 Web 编辑器修改" : "支持 .yml / .yaml / .txt，上限 1 MB"}
              </p>
            </div>
            <input
              ref={uploadInputRef}
              type="file"
              accept=".yml,.yaml,.txt,text/yaml,text/plain"
              className="hidden"
              disabled={creating}
              onChange={(e) => {
                void handleComposeFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {uploadFile && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">内容预览</span>
                  <button
                    onClick={() => setMethod("editor")}
                    disabled={creating}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-slate-600 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Edit3 size={12} /> 切到 Web 编辑器修改
                  </button>
                </div>
                <pre className="w-full max-h-56 overflow-auto p-3 font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg whitespace-pre-wrap break-all">
                  {composeContent}
                </pre>
              </div>
            )}
          </div>
        )}

        {method === "fromBackup" && (
          <div className="space-y-3">
            <FormField label="新堆栈名称" required>
              <div>
                <Input value={stackName} onChange={setStackName} placeholder="如: my-restored-stack" disabled={creating} className={nameBorderCls} />
                {nameInvalid && <p className="text-[11px] text-red-500 mt-1">{STACK_NAME_HINT}</p>}
              </div>
            </FormField>
            <FormField
              label="堆栈备份文件"
              hint="上传由「备份堆栈」生成的 .zip；将按上述名称还原为新堆栈（含 compose、env、图标等）"
            >
              <div className="flex items-center gap-2">
                <button
                  onClick={() => backupInputRef.current?.click()}
                  disabled={creating}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
                >
                  <Upload size={14} /> 选择备份文件
                </button>
                <span className="text-xs text-slate-500 truncate" title={backupFile?.name}>
                  {backupFile ? `${backupFile.name}（${formatBytes(backupFile.size)}）` : "未选择文件"}
                </span>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setBackupFile(f);
                    setCreateError(null);
                    e.target.value = "";
                  }}
                />
              </div>
            </FormField>
          </div>
        )}

        {/* ===== 命令转换：docker run → Docker Compose ===== */}
        {method === "convert" && (
          <div className="space-y-3">
            {/* 输入 */}
            <FormField label="docker run 命令">
              <textarea
                value={convertInput}
                onChange={(e) => { setConvertInput(e.target.value); setConvertResult(null); }}
                className="w-full h-28 p-3 font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 resize-none"
                spellCheck={false}
                placeholder={'docker run -d --name myapp -p 8080:80 -e FOO=bar nginx:alpine'}
              />
            </FormField>

            {/* 操作行 */}
            <div className="flex items-center gap-2">
              <button
                onClick={runConvert}
                disabled={!convertInput.trim()}
                className="flex items-center gap-1.5 px-4 py-2 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ArrowLeftRight size={14} /> 转换
              </button>
              {convertResult?.ok && convertResult.output && (
                <button
                  onClick={handleCopyConvertResult}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <Copy size={14} />{" "}
                  {convertCopyState === "done" ? "已复制" : convertCopyState === "manual" ? "已选中，请 Ctrl+C" : "复制结果"}
                </button>
              )}
            </div>

            {/* 转换失败 */}
            {convertResult && !convertResult.ok && (
              <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-100 rounded-lg">
                <AlertCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-xs text-red-600">{convertResult.error}</span>
              </div>
            )}

            {/* 转换成功：输出 + 警告 */}
            {convertResult?.ok && (
              <div className="space-y-2">
                <FormField label="Compose 转换结果">
                  <pre
                    ref={convertOutputRef}
                    className="w-full max-h-64 overflow-auto p-3 font-mono text-xs text-slate-200 bg-slate-900 rounded-lg whitespace-pre-wrap break-all"
                  >
                    {convertResult.output || "（无输出）"}
                  </pre>
                </FormField>

                {convertResult.warnings.length > 0 && (
                  <div className="px-3 py-2 bg-amber-50 border border-amber-100 rounded-lg">
                    <div className="flex items-center gap-1.5 mb-1">
                      <AlertCircle size={12} className="text-amber-500" />
                      <span className="text-xs font-medium text-amber-700">转换提示（{convertResult.warnings.length}）</span>
                    </div>
                    <ul className="space-y-0.5 pl-4 list-disc">
                      {convertResult.warnings.map((w, i) => (
                        <li key={i} className="text-xs text-amber-600">{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 转换成 Compose 后：一键带入新建表单 */}
                {convertResult.output.trim() && (
                  <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-blue-50 border border-blue-100 rounded-lg">
                    <span className="text-xs text-blue-700">已生成 Compose 内容，可直接用它创建新堆栈</span>
                    <button
                      onClick={useConvertedCompose}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 transition-colors whitespace-nowrap"
                    >
                      <Plus size={14} /> 新建
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {createError && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-red-50 border border-red-100 rounded-lg">
            <AlertCircle size={14} className="text-red-500 flex-shrink-0" />
            <span className="text-sm text-red-600">{createError}</span>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
        <button onClick={onClose} disabled={creating} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50">取消</button>
        {/* 命令转换模式只有输入/输出，没有堆栈名称，创建按钮无意义 → 隐藏 */}
        {method !== "convert" && (
          <button
            onClick={method === "fromBackup" ? handleCreateFromBackup : handleCreate}
            disabled={creating || !stackName.trim() || nameInvalid || (method === "fromBackup" ? !backupFile : !composeContent.trim())}
            className="px-4 py-2 text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {creating ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                创建中...
              </>
            ) : (
              "创建"
            )}
          </button>
        )}
      </div>
    </Modal>
  );
}

// ============ Stack Log Modal ============

function StackLogModal({ stack, onClose, engineId }: { stack: Stack; onClose: () => void; engineId?: string }) {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [tail, setTail] = useState(200);
  // v1.50.29：初值直接取第一个容器的真实标识，避免首次空请求（原实现会连发两次）
  const [selectedContainer, setSelectedContainer] = useState<string>(
    () => stack.containers[0]?.containerName || stack.containers[0]?.containerId || stack.containers[0]?.name || ""
  );

  // v1.50.29：列出堆栈内全部容器（此前只列 running，崩溃重启中的容器选不到 → 日志永远空）；
  // value 优先真实容器名/短 id，避免 compose container_name 自定义时按服务名查 404
  const containers = stack.containers.map((c) => ({
    value: c.containerName || c.containerId || c.name,
    label: c.containerName && c.containerName !== c.name ? `${c.name} (${c.containerName})` : c.name,
    status: c.status,
  }));
  const statusText: Record<string, string> = {
    running: "运行中", stopped: "已停止", paused: "已暂停", restarting: "重启中", updating: "更新中",
  };

  useEffect(() => {
    if (!engineId || !selectedContainer) { setLogs([]); setLoading(false); return; }
    setLoading(true);
    fetchContainerLogs(engineId, selectedContainer, tail)
      .then((lines) => setLogs(lines))
      .catch((e: any) => setLogs([`获取日志失败：${e?.message || "未知错误"}`]))
      .finally(() => setLoading(false));
  }, [engineId, selectedContainer, tail, stack.name]);

  return (
    <Modal open onClose={onClose} title={`堆栈日志 - ${stack.name}`} size="xl" dismissable>
      <div className="flex items-center gap-3 mb-3">
        <label className="text-xs text-slate-500">容器</label>
        <select
          value={selectedContainer}
          onChange={(e) => setSelectedContainer(e.target.value)}
          className="text-sm border border-slate-200 rounded-lg px-2 py-1 bg-white"
        >
          {containers.map((c) => (
            <option key={c.value} value={c.value}>{c.label} · {statusText[c.status] || c.status}</option>
          ))}
        </select>
        <label className="text-xs text-slate-500">行数</label>
        <select
          value={tail}
          onChange={(e) => setTail(Number(e.target.value))}
          className="text-sm border border-slate-200 rounded-lg px-2 py-1 bg-white"
        >
          <option value={100}>100</option>
          <option value={200}>200</option>
          <option value={500}>500</option>
          <option value={1000}>1000</option>
        </select>
      </div>
      <div className="bg-slate-900 rounded-lg p-4 h-[500px] overflow-hidden">
        {loading ? (
          <div className="text-slate-400 text-sm">加载中...</div>
        ) : containers.length === 0 ? (
          <div className="text-slate-400 text-sm">该堆栈暂无容器（可能已 down 或尚未创建）</div>
        ) : logs.length === 0 ? (
          <div className="text-slate-400 text-sm">该容器暂无日志输出：可能刚重建、日志被清空，或应用未向 stdout/stderr 打印内容</div>
        ) : (
          <LogTerminal lines={logs} />
        )}
      </div>
    </Modal>
  );
}
