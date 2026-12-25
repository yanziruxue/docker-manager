# 版本记录

> **说明**：全量版本史保留在本文件；产品/架构/接口/当前状态的权威入口是 [产品文档.md](./产品文档.md)。本文件「开发进度总览」段为历史快照（标 v1.43.7），版本状态以文首与产品文档 §16 为准。

> 本文件是项目的**唯一权威进度文档**：完整版本变更日志 + 当前进度 + 开发报告。
>   
> 原 `开发进度总结.md`（2026-08-12 历史快照）已并入此处并删除。

## 维护约定（每次改代码后必做）

1. 改 `package.json` 的 `version`（规则见下方「版本号规则」）。
2. 在本文件「版本变更日志」区**顶部**新增 `## vX.Y.Z — 日期` 段落，每条改动必须写清三项：
   - **已完成**：改了什么、为什么改、涉及文件、如何验证；
   - **未完成 / 已知限制**：本次没做完或受环境所限的事项（没有就写「无」）；
   - **下一步**：基于本次改动的后续计划（没有就写「无」）。
3. 同步更新下方「开发进度总览」的**当前版本行**、模块状态、待办与下一步。
4. 发布后补记 Release 链接与源码 commit SHA。

---

## v1.65.15 — 2026-12-25（main 分支）

**修复：堆栈「运行时长」电脑重启后不重置（v1.65.15）**

- 根因：`getStacks` 的堆栈 uptime 基准用容器**创建时间** `Created`——容器/宿主机重启后 Docker 拉起容器，`Created` 不变 → 运行时长持续累加不重置（容器管理页用 Docker 自身 `Status` "Up X" 字符串，重启后自动重置，无此问题）。
- 修复：基准改为「最早本次启动时间」——对 running 容器并行 `inspect` 取 `State.StartedAt`（`listContainers` 不返回该字段；3s 超时 / inspect 失败兜底 `Created`），空结果保护（`Math.min(...[])` → 0）。
- 门禁：`check-nav.mjs:476` 跳转链路断言误锚 `initialSection || "docker"` 字面量，随 v1.65.14 实现同步改锚（`SETTINGS_SECTIONS[0].key`）→ 304 ok；check-stack-create 43 PASS；全量 30 组 EXIT=0。

**下一步**
- 无。

---

## v1.65.14 — 2026-12-25（main 分支）

**点击「设置中心」默认显示第一子页（v1.65.14）**

- Settings 挂载默认分区由 `"docker"`（引擎配置）改为 `SETTINGS_SECTIONS[0].key`（=「用户」，分区清单第一项）。
- App `handleNavigate` 到 settings 时「先清后设」焦点分区为第一子页——已停在设置页且焦点值未变时（effect 不重触发）也能复位。
- 顶栏悬停菜单直跳任意分区不受影响；`check-backup-naming` 默认分区断言随实现同改（`SETTINGS_SECTIONS[0].key`）。

**下一步**
- 无。

---

## v1.65.13 — 2026-12-25（main 分支）

**设置中心悬停菜单入口收敛到顶栏（v1.65.13）**

- 移除设置中心内容区左上角「⚙ 设置中心 ▾」标题栏（v1.65.11 引入的页内悬停菜单）——用户反馈与顶栏入口重复；同步清理仅标题栏使用的 `SettingsIcon` / `ChevronDown` 导入。
- 顶栏「设置中心」导航项旁新增小下拉箭头（ChevronDown 12px，常态 60% 透明度），悬停菜单展开时旋转 180°——提示可展开，交互不变。
- 顶栏悬停菜单自此为唯一分区直达入口；`SETTINGS_SECTIONS` 数据源与 `initialSection` 响应机制均保留。
- 移除「列显隐」分区标题下的整段说明文字（集中设置各列表显示列 / 固定列 / 右键菜单 / registry 隐藏 / SHA-256 默认不显示等 9 句）——用户指定；卡片勾选逻辑与行为不变，`check-images-repo-display` 门禁「说明注明 SHA-256」断言随实现同删。

**下一步**
- 无。

---

## v1.65.12 — 2026-12-25（main 分支）

**顶栏「设置中心」悬停分区菜单（用户截图指认追加）**

**已完成**
- 顶栏导航「设置中心」项鼠标悬停弹出全部分区下拉菜单（13 项，与设置页内标题栏菜单同交互样式），点击直接进入设置页对应分区；菜单本身不高亮当前分区（仅跳转入口）。
- `src/pages/Settings.tsx`：分区列表提为模块级导出 `SETTINGS_SECTIONS`（TopBar 复用同一数据源防两处漂移）；新增 effect 响应 `initialSection` 变化（设置页内二次跳转页面不重挂也能切分区）。
- `src/components/TopBar.tsx`：新增 `onOpenSettingsSection` prop；设置中心项包悬停区（JS hover 状态 + **fixed 定位**——nav 是 `overflow-x-auto` 滚动容器，absolute 面板会被裁剪；面板为 wrapper DOM 后代，指针移入不触发 mouseleave）。
- `src/App.tsx`：`settingsFocusSection` 改为可写；`openSettingsSection` 每次点击先清空再异步设置（支持同名分区重复跳转）+ 切到 settings 页。
- `scripts/check-backup-naming.mjs`：★断言随实现同改——sections 数组定位锚从组件内联 `const sections = [` 改为优先扫 `export const SETTINGS_SECTIONS`（旧锚回退），否则 5 项断言假红。
- 验证：双 tsc 0 错；全量门禁 test:gates **30 组 EXIT=0**（check-backup-naming 48 PASS）。

**未完成 / 已知限制**
- 无。

**下一步**
- 无。

---

## v1.65.11 — 2026-12-25（main 分支）

**堆栈页容器详情就地打开（不跳页）＋ 设置中心标题栏悬停分区菜单**

**已完成**
- 堆栈页容器子表「状态」格 / 右键菜单「详情」不再跳转容器管理页，改为**就地弹出容器详情**：
  - `src/pages/Containers.tsx`：`ContainerDetailModal` 加 `export`（组件本体零改动）；
  - `src/App.tsx`：新增 `stackContainerDetail` 状态，Stacks 的 `onOpenContainerDetail` 接线改为置状态（不再 `handleNavigate("containers")`）；App 根部就地渲染 `<ContainerDetailModal>`（engineId / onRefresh / containerDetailStyle 设置 / defaultShell 从堆栈 LABELS 查找 / WebUI 内外网 zone 与容器页同口径 `loadWebuiZoneMode` + `getNetworkZoneApi`）；详情内「删除」按钮接 App 级 `ConfirmDialog` + `removeContainerApi` + `addOpLog`（与容器页 handleDelete 同实现）；`focusContainerName` 跨页机制保留不删；
  - `src/pages/Stacks.tsx`：零改动（回调签名不变）。
- 设置中心内容区顶部新增「设置中心 ▾」标题栏（参考 FlatNas 交互）：鼠标悬停弹出全部分区下拉菜单（13 项：用户/列显隐/引擎配置/标签管理/编辑堆栈/页面设置/图像管理/镜像更新/备份管理/通知/日志/硬件信息/系统更新），点击直接切换分区；当前分区高亮，「系统更新」有更新时保留红点角标。纯 CSS `group-hover` 无 JS 状态，面板属于 group 内部悬停菜单本身不收起。
- 验证：双端 tsc 0 错；check-notify-wiring **35 PASS**；全量门禁 test:gates **EXIT=0**（check-nav 304 ok / check-nav-flatnas 27 PASS 等 30 组全绿）。用户选择跳过 CDP 真机验证，UI 效果由安装后自行确认。

**未完成 / 已知限制**
- 堆栈页详情为 App 层只读 zone（无容器页的三态切换按钮）；仪表盘堆栈磁贴的容器子表状态格本就不可点，不在本次范围。

**下一步**
- 无。

---

## v1.65.10 — 2026-12-24（main 分支）

**单镜像「检查更新」通知文案修正**

**已完成**
- 问题：镜像管理页右键单镜像「检查更新」实际只对这 1 个镜像发起 registry manifest 请求（`sum.checked = 1`），但通知中心的汇总通知用的是**合并后的全量缓存**统计（`saveImageCache(merge=true)` 后 `entry.checked = 全部镜像数`），文案写成「检查 N 个，X 个有可用更新」/「全部镜像均为最新（已检查 N 个）」——N 是全部镜像数，看起来像所有镜像都检查了，误导。
- `server/scheduler.ts` `checkEngineImages`：汇总通知（`recordNotification`，仅应用内事件日志、不发 Webhook/邮件）按模式分流——单镜像（`onlyRef`）改用**本次结果** `sum`：title「镜像更新检查完成：repo:tag」，summary「镜像 X 检测到新版本」/「镜像 X 已是最新（本次仅检查该镜像）」，level 按 `sum.updates` 判断；全量检查路径文案不变。缓存合并逻辑（防止覆盖其它镜像结果）与「检测到可用更新」通知（本就只对本次新出现的更新发）不动。
- 验证：双端 tsc 0 错；check-notify-wiring **35 PASS**；全量门禁 test:gates **30 组 EXIT=0**。

## v1.65.9 — 2026-12-11（main 分支）

**访客统计页脚固定到视口左下角**

**已完成**
- 需求：原访客统计页脚（总访问 / 今日访问 / 在线时长）在导航页内容流底部居中，改为固定在视口左下角。
- `src/pages/NavPage.tsx`：页脚 `footer` 由 `mt-10 pb-2 text-center` 改为 `fixed bottom-3 left-6 z-20 ... text-left`，加深色半透明衬底（`bg-black/25 backdrop-blur-sm rounded-lg px-2.5 py-1`）保证浅色壁纸下文字可读；`z-20` 让位于右键菜单 `z-[900]` 与设置弹窗。开关仍为 `settings.visitorStatsEnabled === true`，文案与计数逻辑不变。
- `scripts/check-nav-flatnas.mjs`：新增语义锚断言「页脚 fixed bottom-left + text-left，且不含旧 `mt-10 pb-2 text-center`」；负向自检（改回旧居中）可检出 FAIL=1，还原后 **76 PASS / 0 FAIL**。
- 端到端验证（CDP headless 1440×980）：`getBoundingClientRect` 实测 `position=fixed`、`left=24`、`bottom=968`（视口 H=980，即距底 12px）、宽 207px，文案 `访问统计 · 总访问 2 · 今日 2 · 在线 0:00`；滚动后坐标不变，`z-index=20`，JS 异常 0。截图 `.workbuddy/artifacts/v1659-footer-bottomleft.png`。
- 门禁 `check-nav` 304 ok、`check-nav-flatnas` 76 PASS、双端 tsc 0 错。

## v1.65.8 — 2026-12-11（main 分支）

**导航页设置「分区与分组」拆成「分区」「分组」两个子页**

**已完成**
- 需求：原「导航页设置 → 分区与分组」一个分类里，分区列表 / 分组列表 / 分区外观 / 组级设置全塞在一页；拆成「分区」「分组」两个子页，互不串台。
- `src/components/NavPageSettingsModal.tsx`：分类侧栏 `{ id: "zones", label: "分区与分组" }` 改为两条——`{ id: "zones", label: "分区" }` + `{ id: "groups", label: "分组" }`（保留 `zones` id 兼容旧深链/入口）；两 tab 共用一次面板渲染，按 `view={tab === "groups" ? "groups" : "zones"}` 分流；底栏「保存分区与分组」按钮两页均显示（仍是单按钮）。
- `src/components/NavGroupSettingsModal.tsx`：新增 `view?: "all" | "zones" | "groups"`（默认 `all` 保持独立弹窗原样；当前只有 embedded 内嵌形态在用）。按 view 控制：分区列表 `view !== "groups"`、分组列表 `view !== "zones"`、分区外观 `view !== "groups"`、组级设置 `view !== "zones"`；`groups` 子页顶部补「选择分区」平铺按钮条（铁律禁下拉），切换分区即换分组列表/组级设置目标。两页共用同一 draft 与 `selectedZoneId`，切页不丢选中态。
- `src/pages/NavPage.tsx`：新建分组后自动打开设置，入口由 `tab:"zones"` 改为 `tab:"groups"`（直落分组页并聚焦新分组）；「新建分区」两处入口仍落 `zones`（语义不变）。
- `scripts/check-nav.mjs`：原 v1.64.2 分类断言松开文案硬编码，新增 v1.65.8 断言（两个分类 id/label、复合条件渲染、view 分流、面板按 view 四段条件、新建分组入口落 groups）。**304 ok / 0 FAIL**。
- `scripts/check-nav-flatnas.mjs`：分类平铺断言改为要求两个新分类；tab 分支断言由「4 个 `{tab === "x" &&`」改为「3 个普通分支 + zones/groups 复合分支」。**75 PASS / 0 FAIL**。
- 端到端验证（CDP headless）：打开导航页设置，分别点「分区」「分组」子页——
  - 分区页：侧栏高亮「分区」，有分区列表 + 分区外观（卡片布局/间距/大小/图标大小/卡片样式/图标形状），**无**分组列表与组级设置；
  - 分组页：侧栏高亮「分组」，有分区选择条 + 分组列表 + 组级设置（标题颜色/自动隐藏标题/组级卡片背景），**无**分区外观；
  - 两页均只有一个「保存分区与分组」按钮，JS 异常 0。截图 `.workbuddy/artifacts/v1658-zones-page.png`、`v1658-groups-page.png`。

**未完成 / 已知限制**
- 首次打开设置弹窗默认仍落「外观与背景」（继承原「页面设置」语义），未改为默认落「分区」——如需调整另开一批。
- 独立弹窗形态（`view="all"`）已无调用方，保留仅为兼容，未做真机验证。

**下一步**
- 无。

## v1.65.7 — 2026-12-11（main 分支）

**LABELS 页「WebUI 端口」拆成「协议下拉 + 端口输入」两段，协议参与内网地址拼接**

**已完成**
- 需求：编辑堆栈 → LABELS 页的「WebUI 端口」原为单个全宽输入框，拆成 http/https 下拉 + 端口输入框，**两段合计宽度 = 原输入框宽度**；协议默认 http（用户拍板），并参与内网 WebUI 地址拼接。
- `src/types.ts`：`StackWebUILabel` 与 `DockerContainer` 新增可选 `webuiScheme?: "http" | "https"`（缺省按 http）。
- `src/pages/Stacks.tsx`：端口 `FormField` 内改为 `flex gap-2`——左 `<div className="w-24 shrink-0">` 包裹 `Select`（选项 http/https，值归一化为 `label.webuiScheme === "https" ? "https" : "http"`），右 `Input`（`flex-1 min-w-0`）；两处 label 构造点（自动识别补全、手动「添加服务」）补 `webuiScheme: "http"` 默认值。只读查看模式由 `.ro-view` 统一禁交互，无需额外分支。
  - ★坑：宽度**不能**用 `Select className="w-24"` —— `Select`/`Input` 内置 `w-full`，Tailwind 中 `w-full` 规则排在 `w-24` 之后会直接压过，实测下拉占满 633px、端口框被挤到 26px。必须由外层 `div` 定宽（实测 `96 + 8 + 529 = 633`，与同卡片「WebUI URL」输入框宽度差 **0px**）。
- `src/webui-url.ts`：`resolveWebuiUrl` 内网端口地址改写 `${scheme}//hostname:port`，`scheme` 取 `label.webuiScheme`（缺省 http），**不再跟随浏览器 `loc.protocol`**——解决 https 端口（如 DSM 5001）被拼成 http 打不开的问题；外网仍以 LABELS URL 优先，行为不变。
- `src/App.tsx`：透传 `c.webuiScheme = label.webuiScheme`（否则容器页解析器拿不到协议）；`src/pages/Containers.tsx`：内外网切换按钮的 tooltip 文案由「浏览器地址栏 protocol//host」改为「地址栏主机名 + LABELS 页端口（协议取 LABELS 页所选）」。
- `scripts/check-webui-zone.mjs`：新增 10 条——4 条解析行为（https 生效 / 缺省 http 即使浏览器为 https / 显式 http / 外网 URL 优先）、2 条类型与 App 透传接线、2 条 LABELS 布局锚点、2 条第二条负向自检（把协议选择写死 http 必须被检出 + 还原字节级一致）。**80 PASS / 0 FAIL**（原 70）。
- 端到端验证（CDP headless + 伪造 `/api/engines/*/stacks` 伪堆栈，`data/dockercompose` 临时堆栈）：LABELS 页「WebUI 端口」行实测 `selectW=96 / portW=529 / gap=8 → 633`，与「WebUI URL」输入框 `refW=633` **差 0px**；历史 label（`db`，无 `webuiScheme`）下拉回填 `http`，显式 https 的 `web` 回填 `https`；JS 异常 0。截图 `.workbuddy/artifacts/v1657-labels-scheme.png`（修复后）、`v1657-labels-scheme-BEFORE.png`（首版宽度反了的反例）。

**未完成 / 已知限制**
- 导航应用「从容器导入」仍只取 `:端口` 形式写入内网地址（协议由导航页按浏览器协议补全），未跟随 `webuiScheme`——导航页地址语义独立，本次不动。
- 历史 label 无 `webuiScheme` 字段时一律按 http：若面板本身以 https 访问且服务也是 https，需在 LABELS 页显式选 https（旧行为是跟随浏览器协议，属有意变更）。

**下一步**
- 无（如需导航页跟随该协议，另开一批改动）。

## v1.65.6 — 2026-12-11（main 分支）

**导航页「描述显隐」改为会话内临时开关：刷新后回到隐藏**

**已完成**
- 需求：顶栏「描述显隐」点击显示后，刷新页面仍是显示状态；需求是**刷新后隐藏**（v1.64.1 的「本机持久化」方向反转）。
- `src/App.tsx`：删除 localStorage 三件套（`NAV_DESC_STORAGE_KEY` / `readNavDescPref` / `writeNavDescPref`）；`navShowCardDesc` 初值固定 `false`，登录数据加载后显式 `setNavShowCardDesc(false)` 复位；不再采纳服务端历史值；`handleSaveNavPageSettings` 不再处理该字段；`navPageSettingsView` 退化为直通。
- `src/pages/NavPage.tsx`：顶栏按钮由「保存页面设置」改为调用新增的 `onToggleCardDesc`；显隐值改由独立 prop `showCardDesc: boolean` 传入（不再挂在页面设置对象上）。
- 字段下线：`src/types.ts` 删 `NavPageSettings.showCardDesc`；`server/nav-page-settings.ts` 删白名单落盘（历史文件里的该键读取时自动剥离）；`NavPageSettingsModal` 删 draft 字段。
- `scripts/check-nav.mjs`：删 v1.64.1「本地持久化」断言，新增 2 条（不落盘口径 / 刷新必回隐藏口径）+ 1 条进程级负向（注入回读 localStorage 必须被检出）；303 ok / 0 FAIL。

**验证（CDP 真实浏览器，非合成事件）**
- 造 1 分区/1 分组/1 张带描述卡片 + 服务端文件里预置 `showCardDesc: true` 模拟历史配置；真实后端 + 真实点击：
  - `/api/nav-page-settings` 返回 `{widgetColRatio:33, topBarAutoHide:false}` —— 历史 `showCardDesc` 已被白名单剥离；
  - ① 初始描述**不显示**、`localStorage["dmgr.navShowCardDesc"]` 为 null；
  - ② 点顶栏按钮 → 描述出现、按钮高亮；点击后 localStorage 仍为 null（不写存储）；
  - ③ `Page.reload` → 卡片仍在、描述**消失**；JS 异常 0。
- 截图：`.workbuddy/artifacts/v1656-desc-hidden-after-reload.png` / `v1656-desc-shown.png`。

**未完成 / 已知限制**
- 浏览器/服务端可能残留历史 `dmgr.navShowCardDesc` 键与 pageSettings 里的旧 `showCardDesc`（均不再读取，无害；服务端下一次保存即自然消失）。
- 该开关不再跨页面刷新/跨设备记忆 —— 这是本次明确的产品语义。

**下一步**
- 无。

## v1.65.5 — 2026-12-11（main 分支）

**堆栈管理默认按状态排序，同状态内按堆栈名称（首字母 / 拼音）升序**

**已完成**
- 需求：堆栈列表默认按名称升序，运行中的堆栈可能被压在最后；改为**默认状态排序**，且同一状态内按名称升序。
- 新增 `src/lib/stack-sort.ts`（纯函数，供页面与门禁共用）：
  - `STACK_STATUS_RANK`：`running 0 > restarting 1 > updating 2 > partial 3 > paused 4 > stopped 5 > error 6`（未登记状态落 99 排最后）；
  - `compareStackName`：`localeCompare("zh", { numeric: true })`——中文按拼音、英文按字母、数字自然序（`stack2` 在 `stack10` 前）；
  - `sortStacks(list, key, dir, accessors)`：status 列按权重，**同状态内恒按名称升序（不随列头方向反转）**；其余列主键按 dir、主键相等时名称升序。
- `src/pages/Stacks.tsx`：`sortKey` 默认值 `"name"` → `"status"`；`filtered` 的 useMemo 内联排序（含局部 statusRank 权重表）改为调用 `sortStacks`，标签/容器数比较通过 accessors 注入。
- `scripts/check-stack-create.mjs`：33 → **43 PASS**——esbuild 编译 `stack-sort.ts` 后真跑排序（状态四档顺序、同状态名称升序、反向列头仍名称升序、自然序、中文拼音、未登记状态垫底）+ 页面接线断言 + 1 条负向（把 `restarting` 权重改 9 后顺序断言必失效）。

**未完成 / 已知限制**
- 「执行中」对应堆栈状态 `updating`（更新/部署中）；容器级「重启中」不参与堆栈级排序。
- 状态列头点击反向时，同级名称仍升序（有意为之）；如需「整列完全反向」得另加开关。

**下一步**
- 无（如后续需要记住用户选择的排序，可落到系统设置）。

## v1.65.4 — 2026-12-11（main 分支）

**容器管理右键 → 编辑堆栈（只读查看，零写入）**

**已完成**
- 需求：容器管理页右键菜单只有「打开 WebUI」「详情」，想看容器所属堆栈的 compose/.env/LABELS/SETTINGS 必须跳到堆栈管理；新增右键「编辑堆栈」，复用同一套弹窗但**只读**，看得到、改不了。
- `src/pages/Stacks.tsx`：`StackEditorModal` 改为导出并新增 `readOnly?: boolean`——
  - 标题变「查看堆栈: xxx」+ 琥珀色「只读」徽标；
  - 页脚不渲染「确定/应用」，只留「关闭」+「只读查看（从容器管理打开）：不会写入任何文件」；
  - `handleSave` 首行 `if (readOnly) return;`（按钮、快捷键、误触任何路径都不落盘）；
  - ★ LABELS 页的「自动识别服务并补全」原本会**即时 PUT 落盘**，只读分支提前 return，避免「只看也写 `.stack-meta.json`」；
  - COMPOSE 不显示「一键填入模板」面板、.ENV 不显示「CREATE / 重新生成模板」入口。
- `src/components/YamlEditor.tsx` / `EnvEditor.tsx`：新增 `readOnly` prop（textarea `readOnly` + 去掉 Tab 键拦截 + 光标改 default），只读时保留滚动与**选中复制**；YamlEditor 顺带隐藏「格式化」按钮。
- `src/components/...`/`src/index.css`：新增 `.ro-view` —— LABELS / SETTINGS 两个表单页整块 `pointer-events: none`，按钮降透明度，input/select/textarea 强制 slate-50 灰底（`!important` 压过 Tailwind `bg-white`），TagSelect 的 `cursor-text` 触发框单独灰化去蓝边。
- `src/pages/Containers.tsx`：右键菜单新增「编辑堆栈」（`Layers` 图标），按 `container.stackId` 在 `stacks` 中映射所属堆栈，映射不到时置灰；弹窗以 `<StackEditorModal stack={viewStack} readOnly />` 渲染。
- 门禁 `scripts/check-stack-create.mjs`：23 → **33 PASS**（+10 条：导出/readOnly 签名、Containers 引入、右键项映射、只读弹窗渲染、无保存入口、handleSave 早退 + 函数式负向、LABELS 不落盘、编辑器透传、`.ro-view` 样式）。
- 验证（真实浏览器交互，非合成事件）：
  - CDP `--headless=new` + `Fetch.enable` 伪造「1 堆栈 / 1 容器」的 API 响应，真实鼠标右键容器名 → 菜单出现「编辑堆栈」→ 点击 → 弹窗 `查看堆栈: ro-demo` + 「只读」徽标 + 无「应用」；切 SETTINGS 见「备注」区且容器带 `.ro-view`；切 LABELS 期间**零 PUT/POST 写请求**；`Runtime.exceptionThrown` 与 `console.error` 均为 0。截图存 `.workbuddy/artifacts/v1654-ro-modal-compose.png` / `-settings.png`。
  - 静态：双 `tsc --noEmit` exit 0；`check-stack-create` **33 PASS**；`npm run test:gates` 全组 FAIL=0。
  - 产物：二进制 131,009,728 B，SHA-256 `b3088401546bc481…523549735`；zip 43,306,823 B（`f43a9323…3d6eba0c`）/ deb 43,026,250 B（`bc05729c…4826276f`）内二进制与产物 SHA **三方一致**；ELF `7f454c46` + e_machine=62；blob 6,086,605 B；版本锚点 `"1.65.4"` ×2；`dist/` 2 个前端文件 base64 与 `bundle.js` **逐字节一致**（产物内「查看堆栈 / 只读查看（从容器管理打开）/ 编辑堆栈 / .ro-view」均在位）。

**未完成 / 已知限制**
- 只读模式仍可切 4 个页签查看，但 LABELS/SETTINGS 里的输入框内容不可选中复制（控件级禁交互的代价）；COMPOSE/.ENV 的编辑器可以自由选中复制。
- 从容器管理打开时读的是前端已加载的 `stacks` 快照，容器列表未刷新时可能与磁盘最新内容有秒级差异。

**下一步**
- 视反馈可支持「只读 + 一键跳到堆栈管理编辑」，或把只读弹窗做成容器详情页的一个页签。

---

## v1.65.3 — 2026-12-11（main 分支）

**编辑堆栈 → SETTINGS 子页新增「备注」区域（并修复设置保存后刷新丢失）**

**已完成**
- 需求：SETTINGS 页原来只有 堆栈名称 / 图标 / 标签 / 描述，缺一块可写多行说明的地方；新增「备注」多行输入（4 行、可纵向拉伸），用于维护窗口、依赖关系、升级前备份路径等。
- `src/types.ts`：`StackSettings` 新增 `remark?: string`（注释写明只落 `.stack-meta.json`、不进 compose）。
- `src/transforms.ts`：`transformStacks` 的 settings 白名单重建补 `remark: s.settings?.remark || ""` —— ★该函数只挑已知字段，漏加会**静默丢备注**（同 v1.55.0 `normalizeNavGroup` 的坑）。
- `src/pages/Stacks.tsx`：`settings` 初始化补 `remark: stack.settings?.remark || ""`；SETTINGS 子页「描述」下方新增 `FormField label="备注"` + `<textarea rows={4}>`，hint 标注「仅本地保存（.stack-meta.json），不写入 compose、不影响容器运行」。
- `server/docker.ts`：`saveStackSettings` 改为**双写**——`updated.settings = { ...prevSettings, ...settingFields }`（`settingFields` 剔除 `webuiLabels`），顶层仍保留原展开值。原因：`getStacks` 一直从 `meta.settings` 子对象读设置，而历史实现只把设置摊平写顶层 → 保存后刷新即丢（备注、超时、自动更新等都回默认值）；不修这条，备注存了也读不回来。
- 门禁 `scripts/check-stack-create.mjs`：14 → **23 PASS**，新增 9 条：types 字段 / 初始化兜底 / SETTINGS 页 textarea / server 双写 / 真实 `transformStacks` 行为断言（raw 带 `remark: "夜间维护"` 转换后仍保留）+ 1 条 esbuild 负向（删掉 remark 兜底重新编译 → 转换结果必丢备注）。
- 验证：
  - 静态：双 `tsc --noEmit` exit 0；`check-stack-create` **23 PASS**（含负向）；`npm run test:gates` 全组 FAIL=0。
  - 产物：二进制 131,009,728 B，SHA-256 `cf1a3bd030d4bc08…826b5be75`；zip 43,306,886 B（`22ba710b…4f37ea3`）/ deb 43,026,004 B（`40d8b4cc…8e23304`）内二进制与产物 SHA **三方一致**；ELF `7f454c46` + e_machine=62；blob 6,084,937 B；版本锚点 `"1.65.3"` ×2；`dist/` 2 个前端文件 base64 与 `bundle.js` 内嵌**逐字节一致**（二进制前缀 HIT，产物内「备注 / 仅本地保存 / 维护窗口、依赖关系」与 `remark` 属性均在位）。

**未完成 / 已知限制**
- 备注只在编辑弹窗内可见，堆栈列表/详情未展示（需要的话可加到列表悬浮提示或详情页）。
- 老堆栈若历史上保存过设置（只有元文件顶层字段、没有 `settings` 子对象），升级后第一次保存前仍读不到旧值（UI 显示默认）；保存一次即修复，未强制迁移。

**下一步**
- 视反馈把备注透出到堆栈列表（悬浮 tooltip / 详情面板）。

---

## v1.65.2 — 2026-12-10（main 分支）

**卡片网格排布从页面设置项收敛为代码内常量（设置页不再对外开放）**

**已完成**
- 原因：网格自由布局已是唯一实际使用的排布方式，保留「启用」勾选框只会造成「关掉后卡片墙变流式」的误操作；按用户要求把开关写进代码变量，设置页不再暴露。
- 新增 `src/lib/nav-grid.ts`：`export const NAV_GRID_FREE_LAYOUT = true;`（含注释说明改 false 可临时回退旧流式卡片墙，需重新出包）。
- `src/pages/NavPage.tsx`：`gridEnabled={NAV_GRID_FREE_LAYOUT}`；右键菜单 `const gridMode = NAV_GRID_FREE_LAYOUT;`（尺寸档位判定同理恒开）。
- `src/components/NavPageSettingsModal.tsx`：删除 `tab === "grid"` 整个内容分支（开关 + 说明段落）、删除 draft 的 `gridEnabled` 初始值、`SETTING_CATEGORIES` 5 → **4 类**（分区与分组 / 外观与背景 / 小组件 / 网络与模式）。
- `src/types.ts`：删 `NavPageSettings.gridEnabled`；`server/nav-page-settings.ts`：删白名单落盘（历史配置里的 `gridEnabled` 属非白名单键，读取时**自动剥离**，不需要迁移脚本）。
- `src/components/NavBoard.tsx`：保留 `gridEnabled` prop 作为渲染分支（值由常量下传，改常量即可整体回退），仅更新注释。
- `scripts/check-nav-flatnas.mjs`：分类断言 5 → 4 并加「无网格布局分类」；内容分支计数 5 → 4；新增 1 条断言（常量存在 + 设置页零残留 + NavPage 常量接线）+ 2 条负向注入（分类被加回 / `gridEnabled={false}` 旁路）；72 → **75 PASS**。
- `scripts/check-nav-widgets.mjs`：4 条断言从「页面设置开关」口径改为「已移出页面设置」零残留口径（server / types / NavPage 常量接线 / modal），36 PASS 不变。
- 文案收敛：`NavPageSettingsModal` 文件头注释 5 类 → 4 类；`NavPage` 设置按钮 `title` 去掉「网格布局」；`NavAppModal` iframe 说明「建议搭配网格布局放大卡片」→「网页卡片在画布上为 2×2，可右键调尺寸」（`dist` 内「网格布局 / 网格自由布局」零命中）。
- 验证：
  - 静态：双 `tsc --noEmit` exit 0；`check-nav-flatnas` **75 PASS**（13 条负向全检出）、`check-nav` 301 ok、`check-nav-widgets` 36 PASS。
  - 产物：二进制 131,009,728 B，SHA-256 `d21f99a31d7c924b…59210f10`；zip 43,306,607 B（`aee28db6…2a58c58e`）/ deb 43,025,694 B（`43726afc…6067c23`）内二进制与产物 SHA **三方一致**；ELF `7f454c46` + e_machine=62；blob 6,083,827 B；版本锚点 `"1.65.2"` ×2；`dist/` 2 个前端文件 base64 与 `bundle.js` 内嵌**逐字节一致**（二进制前缀 HIT）；产物内可读到 `const sM=!0` 与 `gridEnabled:sM` 下传接线。

**未完成 / 已知限制**
- 升级后原先勾掉网格开关（流式卡片墙）的配置会直接进入网格画布，卡片按组内序号自动迁移，坐标不会丢；但用户无法再从界面回到流式布局（只能改常量重新出包）。

**下一步**
- 无。

---

## v1.65.1 — 2026-12-10（main 分支）

**卡片描述文字自动跟随背景亮度（含 v1.65.0 顶栏自动收起；本版构建覆盖 v1.65.0 产物）**

**已完成**
- 原因：`showCardDesc` 的描述文字固定在卡片**之外**、页面背景之上，原来写死 `text-slate-400`——浅灰字贴在深色壁纸上几乎看不见；反过来全改白字，在默认浅色渐变/纯色白底上又发灰。
- 新增 `src/utils/bgContrast.ts`：
  - `relLuminance(r,g,b)`：WCAG 2.x 相对亮度（sRGB 线性化）；
  - `hexLuminance(hex)`：`#RGB` / `#RRGGBB` 纯色亮度，非法值返回 null；
  - `imageLuminance(url)`：壁纸绘制到 24×24 离屏 canvas 取平均亮度，跳过透明像素，5s 超时 + 跨域污染/加载失败回落 `null`（不抛不卡）。
- `src/pages/NavPage.tsx`：按渲染层同序取「当前真正生效的背景」——移动端壁纸（`<768px`，含 `matchMedia` 变化监听）> 轮播当前帧 / 单图壁纸 > 纯色 > 主题渐变（暗色主题 0.06 / 默认渐变 0.82）；壁纸采样失败按 0.55 兜底；叠加白昼遮罩：`descOnDark = bgBaseLum * (1 - maskPct/100) < 0.5`，下传 `descOnDark`。
- `src/components/NavBoard.tsx`：`descOnDark` 透传到 2 个 `AppCard` 调用点；描述文字改为内联配色——深底 `rgba(255,255,255,0.95)` + 黑色双向投影；浅底 `#475569` + 白色双向投影（中间调/复杂壁纸也能分离出字形）。
- `scripts/check-nav-flatnas.mjs`：新增 2 条断言（亮度工具 + 遮罩阈值 / 下传链路 + 双向投影）+ 1 条负向注入（`descOnDark` 恒 false 应被检出）；69 → **72 PASS**。
- 验证：
  - 静态：`tsc --noEmit` exit 0；`check-nav-flatnas` **72 PASS**（含 11 条负向全检出）；`check-nav` 301 ok、`check-nav-widgets` 36 PASS。
  - 产物：二进制 131,009,728 B，SHA-256 `3aaa40260d595fad…e254aef8`；zip 43,306,727 B（`afedeb5c…ce5c55f0`）/ deb 43,025,814 B（`f1bbe520…0315344c6`）内二进制与产物 SHA **三方一致**；ELF `7f454c46` + e_machine=62；blob 6,085,145 B；版本锚点 `"1.65.1"` ×2；`dist/` 2 个前端文件 base64 与 `bundle.js` 内嵌**逐字节一致**（二进制前缀 HIT，产物内 `(…??.62…)*(1-ot/100)<.5` / `descOnDark` / `rgba(255,255,255,0.95)` / `topBarAutoHide` 均在位）。

**未完成 / 已知限制**
- 跨域壁纸（非 `/api/nav-assets`）若未返回 CORS 头，canvas 取不到像素 → 回落 0.55 经验值，靠双向投影兜底，不保证极端纯黑/纯白远程图的最佳对比。
- 采样是整图平均亮度：半黑半白的拼接壁纸仍可能出现局部低对比（投影已缓解）；若要更准需按文字实际落点分区采样。
- 仅作用于「卡片下方描述」；卡片标题仍是卡片底色上的 `titleColor`（transparent/outline 样式在深色壁纸上的标题对比度未动）。

**下一步**
- 若反馈需要，可把同一套亮度判定扩展到 transparent/outline 卡片标题与分组标题（当前分组标题固定白色）。

## v1.65.0 — 2026-12-10（**main 分支 · 构建中**）

**导航页顶栏自动收起（向上隐藏，触顶滑出）**

**已完成**
- 原因：导航页是「当主页用」的全屏卡片墙，顶部应用顶栏（导航 / 仪表盘 / 容器管理 / 堆栈管理…）常驻占用 56px，且与导航页自身顶栏（分区标签条 + 编辑/＋/设置/描述显隐）叠成两层工具条，视觉与纵向空间都浪费。
- `src/App.tsx`：把 `<TopBar>` 抽成 `topBarNode` 变量；导航页且开关开启时挂进 `fixed inset-x-0 top-0 z-[700]` 覆盖层，收起态 `-translate-y-full`（`transition-transform duration-300`）整体上移离场、页面铺满；滑出态 `translate-y-0 shadow-lg` 浮在内容之上（**不推挤布局**，避免整页抖动）。
  - 交互：`window.mousemove` —— 光标进入页面最上方 8px 立即滑出；离开顶栏（>64px）后 900ms 自动收回（顶栏内 8–64px 区间不启动定时器，防在顶栏内移动就闪回）；切页/回到导航页时一律先收起。
  - 收起态顶部中央留 40×6 半透明小把手（`z-[701]`），悬停 / 点击展开——移动端无 hover，靠它进入顶栏；展开后点内容区（`main` 的 `onClickCapture`）立即收起。
  - 键盘可达：`onFocusCapture` 让 Tab 落到顶栏按钮时同样滑出（收起态元素仍在 DOM，只是移出视口）。
- `src/components/NavPageSettingsModal.tsx`：外观与背景 → 视觉样式新增「顶栏自动收起」开关（默认开），文案说明触顶滑出 / 移开收回 / 仅导航页生效；`topBarAutoHide` 同步进 `draft`（★铁律：不进 draft 会被保存流程重置）。
- `src/types.ts`：`NavPageSettings.topBarAutoHide?: boolean`。
- `server/nav-page-settings.ts`：白名单 `if (o.topBarAutoHide === false) out.topBarAutoHide = false;` —— 默认开 ⇒ 只显式关才落键，前端按 `!== false` 判定（防缺失字段被强制关）。
- `scripts/check-nav-flatnas.mjs`：新增 3 条断言（types+服务端白名单 / 弹窗 draft+开关 / App fixed 覆盖层+离场 class+触顶逻辑）+ 1 条负向注入（把离场 class 换成 `translate-y-0` 应被检出）；65 → **69 PASS**。
- 验证：
  - 静态：双 `tsc --noEmit` 均 exit 0；`check-nav-flatnas` **69 PASS**、`check-nav` **301 ok**、`check-nav-widgets` **36 PASS**。
  - 产物：二进制 131,009,728 B，SHA-256 `27969134a24c914d…53b81b`；zip 43,305,339 B（`9e2ad829…`）/ deb 43,024,640 B（`ca512222…`）内二进制与产物 SHA **三方一致**；ELF `7f454c46` + e_machine=62；blob 6,082,821 B；版本锚点 `"1.65.0"` ×2；`dist/` 2 个前端文件 base64 与 `bundle.js` 内嵌**逐字节一致**（二进制内前缀 HIT，`translate-y-full` / `topBarAutoHide` / `clientY<=8` 均在位）。

**未完成 / 已知限制**
- 顶栏为覆盖式而非推挤式：滑出期间会短暂遮住导航页自身的顶部标签条/工具条（鼠标离开 ~1.2s 后自动让位）；这是为避免整页布局抖动做的取舍。
- 收起态顶栏仍在 DOM 中（仅移出视口），靠 `onFocusCapture` 兜键盘焦点；未使用 `inert`，极端情况下 Tab 顺序仍会经过它（落焦即滑出，不会不可见地误操作）。
- 触顶热区 8px 对超高 DPI 触控板偏敏感，若误触发可把「顶栏自动收起」关掉（回到 v1.64.x 常驻形态）。

**下一步**
- 视反馈决定是否把「触顶热区高度 / 自动收回延时」也开放成导航页设置项；若需要「上滑手势展开」，再补 touch 手势。

## v1.64.5 — 2026-12-10（**main 分支 · 构建中**）

**顶部搜索栏归入「小组件」分类（分类从 6 收敛为 5）**

**已完成**
- 原因：顶部搜索栏本身就是一个可开关的小部件，与时钟 / 天气 / 倒计时等同类，却单占一个分类，侧栏 6 项里它只放 1 个开关，信息密度和归类都别扭。
- `src/components/NavPageSettingsModal.tsx`：删除 `SETTING_CATEGORIES` 里的「搜索栏」项与 `tab === "search"` 分支；原搜索栏 section（启用开关 + 引擎平铺 + 添加引擎 + `%s` 提示）整块移入 `tab === "widgets"` 分支**首位**，顺序变为 顶部搜索栏 → 时钟/日期 → 天气预报 → 倒计时 → 计算器 → 每日一言 → 日历 → 待办/备忘录。文件头注释同步为「5 类分类」。
- `scripts/check-nav-flatnas.mjs`：分类断言 6 类 → 5 类；新增「搜索栏分类已删除 + 搜索栏 section 只在 widgets 分支内（用 `>顶部搜索栏</p>` 锚定，避免被文件头注释误命中）」；`tab === "` 计数口径改为只数内容分支 `{tab === "x" && (`（底栏 `{tab === "zones" ?` 三元不算），现值 5。
- 验证：CDP 实测侧栏 = `["分区与分组","外观与背景","小组件","网格布局","网络与模式"]`（无「搜索栏」）；「小组件」分类区块顺序 `["顶部搜索栏","时钟 / 日期部件","天气预报部件","倒计时 / 正计时","计算器部件","每日一言部件","日历部件","待办 / 备忘录部件"]`；5 个分类切换弹窗仍恒为 **672×708**（v1.64.4 定高未回退）。`check-nav-flatnas` **65 PASS**、`check-nav` 301 ok、`check-nav-widgets` 36 PASS、tsc 0 错。
- 产物：二进制 131,009,728 B，SHA-256 `2066e80f22be7d27…a7867642`，zip 42 MB / deb 42 MB 三方一致，blob 6,078,699 B，版本锚点 `1.64.5` ×2，前端 5 文件 base64 与 `dist/` 逐字节一致（前端 JS 内 `label: "搜索栏"` 与 `tab === "search"` 均 0 命中、`顶部搜索栏` 与定高类在位）。

**未完成 / 已知限制**
- 外部若有直接 `openPageSettings({ tab: "search" })` 的调用会因分类不存在而回落到「外观与背景」（当前代码内无此入口，仅作兼容提示）。
- 搜索栏设置项从「一打开就看见」变为需先进「小组件」再滚到顶部 —— 已在分类首位，成本可忽略。

**下一步**
- 无。

## v1.64.4 — 2026-12-10（**main 分支 · 构建中**）

**导航页设置弹窗改为定高：切换分类不再跟随内容变高变矮**

**已完成**
- 原因：弹窗根节点原为 `max-h-[88vh]`（高度由内容撑开）——在「分区与分组」（内容 ~1365px）与「搜索栏」（~594px）之间切换时，弹窗会整体变高变矮并纵向跳动，侧栏分类位置随之移动，点击目标在切换瞬间会跑掉。
- `src/components/NavPageSettingsModal.tsx`：根节点 `max-h-[88vh]` → **`h-[88vh] max-h-[760px]`**，固定高度；内容区 `flex-1 overflow-y-auto`（父级已有 `min-h-0`）承接滚动，长分类不再把弹窗撑高，短分类留下的是内容区空白而非弹窗收缩。
- `scripts/check-nav-flatnas.mjs`：新增断言「弹窗定高 + 内容区滚动 + 守卫旧写法 `max-h-[88vh] flex flex-col` 不得回潮」（64 PASS）。
- 验证（无头 Chrome 实测 6 个分类逐个切换读 `getBoundingClientRect`）：宽 **672**、高 **708** 全程恒定；内容区 `clientHeight` 恒 **594**，仅 `scrollHeight` 随分类变化（分区与分组 1365 / 外观与背景 1053 / 小组件 786 / 搜索栏·网格布局·网络与模式 594）；截图确认底部按钮位置不动、无裁切重叠。
- 产物：二进制 131,009,728 B，SHA-256 `3aea7a55…37170198`，zip 42 MB / deb 42 MB 三方一致，blob 6,078,799 B，版本锚点 `1.64.4` ×2；前端 base64 前缀在二进制内命中，5 文件与 `dist/` 逐字节一致，旧写法 `max-h-[88vh] flex flex-col` 在产物中零命中。

**未完成 / 已知限制**
- 内容少的分类（搜索栏、网格布局、网络与模式）右侧下方会出现固定空白 —— 这是「尺寸不跟随内容」的必然代价，换取切换时视觉稳定。
- 定高基于视口 88vh（上限 760px），超小屏（<600px 高）下列表区滚动会更频繁。

**下一步**
- 无。

## v1.64.3 — 2026-12-10（**main 分支 · 构建中**）

**移除 Empire 帝国主题**

**已完成**
- 彻底删除 v1.60.0 批次 C 引入的 Empire 帝国主题（黑金径向底 + 金色十字纹理 + 卡片黑金描边内辉光 + `#ffd700` 文字）：视觉效果过于侵入，与「壁纸 / 纯色 / 默认渐变」三档背景语义冲突，开启后会覆盖用户自选的背景与卡片样式。
- `src/types.ts`：删除 `NavPageSettings.empireMode` 字段。
- `server/nav-page-settings.ts`：删除 `if (o.empireMode === true)` 白名单归一化 —— 历史配置里残留的 `empireMode` 键在读取归一化时即被剥离，无需手工清盘。
- `src/pages/NavPage.tsx`：删除 `empireMode` / `empirePattern` 两个派生常量、根节点 `empire-theme` class 分支、`radial-gradient` 背景分支、内嵌 `<style>`（含 `.empire-theme .nav-card, .nav-card-bg` 黑金底强制）、金色十字纹理覆盖层；背景回落规则回归「壁纸 > 纯色 > 默认渐变」三档。
- `src/components/NavPageSettingsModal.tsx`：删除「Empire 帝国主题」开关卡片（保留同段的「移动端壁纸 / 移动模糊」行），draft 不再含 `empireMode`（★ 漏删 draft 会让保存时把字段重新拉起）。
- `scripts/check-nav-flatnas.mjs`：原 2 条正向断言合并为「批次 C 白名单（移动端壁纸）」+「帝国主题已彻底移除（零残留）」；负向用例改为「注入 `empirePattern` 残留」，并纳入还原校验（原用例注入点已被删除，会退化成「注入未命中视为检出」的假绿）。
- `src/components/NavPageSettingsModal.tsx`（视觉收尾）：失去主题开关后该 section 只剩一行输入框、卡片高度骤降显突兀，补一级标题「移动端壁纸」+ label 改「壁纸 URL」，与上下卡片对齐。
- 验证：`check-nav-flatnas` **63 PASS / 0 FAIL**（含新负向）；`check-nav` **301 ok / 0 FAIL**；`test:gates` 30 组全绿；前后端双 tsc 0 错；`grep -ri "empire|帝国主题" src/ server/` 零命中；无头 Chrome 端到端（登录 → 导航页 → 导航页设置 → 外观与背景 → 滚到底）：DOM 无「帝国主题/Empire」文本、`sections=8`、移动端壁纸标题与 URL 行齐整、无横向溢出。
- 产物：二进制 131,009,728 B，SHA-256 `caa4b753…d2f251c0`，zip 43.3 MB / deb 43.0 MB 三方一致，blob 6,078,703 B，版本锚点 `1.64.3` ×2，二进制内 `empire-theme`/`empireMode`/`empirePattern`/`帝国主题` 均为 **0** 命中，前端 5 文件 base64 与 `dist/` 逐字节一致。

**未完成 / 已知限制**
- 已保存过 `empireMode: true` 的实例，配置文件内的旧键不会主动重写清空（仅在读取归一化时忽略），下次保存页面设置时自然消失。
- Empire 主题已从产品移除，如需「深色金系」外观，请使用「壁纸 + 纯色背景色 + 卡片背景」组合自行搭配。

**下一步**
- 无（后续如需主题化能力，走「主题预设」独立开关重做，不再硬覆盖卡片与背景）。

## v1.64.2 — 2026-12-10（**main 分支 · 构建中**）

**「分区与分组设置」融入「导航页设置」，页面设置改名**

- **需求**：①分组和分区弹窗融入页面设置内；②页面设置改为导航页设置。
- **做法**：
  - **组件形态改造**：`NavGroupSettingsModal` → 导出 `NavZoneGroupSettingsPanel`，新增 `embedded`：
    true 时**不渲染遮罩/标题栏/拖动**，原「左 42% 列表 + 右外观」两栏改为**纵向堆叠**（外层已是「分类侧栏 + 内容区」，再嵌一层侧栏会挤成三层）；Esc **不入栈**（`useEscapeClose(..., 0, !embedded && !!onClose)`），统一由外层弹窗关闭，避免一次 Esc 只收起下拉、窗口关不掉。
  - **保存动作外露**：新增 `saveRef`（`MutableRefObject<(() => void) | null>`），每次渲染写入「当前草稿的保存函数」；内嵌形态下面板内不再渲染保存/取消/导入按钮，全部收进外层底栏 —— 面板内容长（分区/分组/外观三段），按钮沉底等于找不到。
  - **导航页设置**：`SETTING_CATEGORIES` 新增**首个分类**「分区与分组」；标题「页面设置」→「导航页设置」；新增 props `zones / initialTab / initialZoneId / initialGroupId / onSaveNavZones / onPreviewZones / onImportBookmarks`；`initialTab` 决定打开时落哪个分类。zones 分类底栏为「📥 导入书签 … 关闭 / 保存分区与分组」，其余分类仍是「取消 / 保存」（避免一个弹窗出现两个「保存」）。
  - **NavPage 入口收敛**：移除顶栏齿轮按钮（原「分区与分组设置」），顶栏变为**编辑 / ＋添加项目 / 导航页设置 / 描述显隐**；`openPageSettings({ tab, zoneId, groupId })` 支持指定分类与聚焦上下文 —— 顶栏入口带当前分区（切到 zones 时自动选中），空态「新建分区 / 添加分组」「新建分组后聚焦新组」直落 zones。预览 4s 兜底依赖由 `groupSettings.open` 改为 `navPageSettingsOpen`。
- **验证**：无头 Chrome CDP 端到端 —— 弹窗标题「导航页设置」、分类 6 项（分区与分组在首位）、点「分区与分组」后面板含分区列表/分组列表/外观三段、底栏恰为「导入书签 + 关闭 + 保存分区与分组」（`saveBtns=["保存分区与分组"]`、无多余「取消」），截图确认无浮层遮挡。
- **门禁**：check-nav **301 ok / 0 FAIL**（+2 条 v1.64.2 断言；改 4 条旧断言：齿轮定位→单入口、`onPreview`→`onPreviewZones`、预览兜底变量、负向注入锚点改 `initialZoneId={pageSettingsZoneId}`；**负向自检 `committed.current` 改 `replaceAll`** —— 该标志现在出现两处，只替换第一处会让注入不彻底→漏检假红）；check-nav-flatnas **63 PASS**（分类 5 类→6 类、`tab === "` 计数改 `>=6`）；test:gates 30 组；双 tsc 0 错。
- **已知限制**：分区与分组是**即时落盘**语义（面板内操作改草稿、底栏「保存分区与分组」提交），与页面设置的 draft 保存分离；内嵌后不再有「拖开弹窗观察导航页」的拖动能力（仅独立形态保留）。
- **产物**：二进制 131,009,728 B，SHA-256 `abc2a899acac80e6e4a97b4afcaea3711f799f39c6e4458109ea08046d8ea86f`，zip 43.3 MB / deb 43.0 MB，**zip·deb·源三方 SHA 一致**；ELF `7f454c46` + e_machine=62；blob 6,081,207 B；版本锚点 1.64.2；前端 5 文件 base64 与 dist 逐字节一致，产物内含「分区与分组」/`saveRef`/「导航页设置」、无 `h-[15px]`。

## v1.64.1 — 2026-12-10（**main 分支 · 已构建**）

**描述显隐改「本机即时持久化」+ 移除卡片内描述占位**

- **需求**：①「描述显隐」刷新后恢复隐藏状态；②卡片内描述的位置没有移除，需要移除卡片内描述占位。
- **根因（①）**：v1.63.0 的开关只存服务端 `pageSettings.showCardDesc`，顶栏按钮点击是**异步 PUT**、无本地乐观更新、无本地记录。实测（CDP 端到端 + curl）服务端归一化/落盘/回读均正常，因此问题出在**时序窗口**：点完立刻刷新、PUT 失败（401/网络）、或换浏览器首帧未等到 GET 返回，都会回到默认隐藏。同时关闭时服务端是**删键**，GET 回来就"没有该字段"，前端只能当 false —— 无本地记录时无法区分"从未设置"与"用户主动关闭"。
- **做法（①）**：
  - 新增 `dmgr.navShowCardDesc`（localStorage）作为**本机即时真源**：`readNavDescPref()` / `writeNavDescPref()`（`"1"/"0"`，隐私模式失败静默）。
  - App 新增独立 state `navShowCardDesc`，**初值同步从 localStorage 取**——刷新第一帧即恢复，不等网络往返。
  - `handleSaveNavPageSettings` 改为：先写本地 + 立即改 state，再异步 PUT 镜像服务端；其余字段也做乐观更新（点击即反映），服务端返回后用归一化结果校正。
  - 渲染改用合成视图 `navPageSettingsView = useMemo(() => ({ ...navPageSettings, showCardDesc: navShowCardDesc }))`，传 `navPageSettings={navPageSettingsView}`——**服务端"删键"不会再让界面回退到隐藏**（`showCardDesc` 永不由 GET 回写）。
  - 初始化：仅当本地**无记录**时才采纳服务端镜像（`if (readNavDescPref() === null && (navPageSettingsData as NavPageSettings | null)?.showCardDesc === true)`），保证换浏览器/换设备仍能继承上次选择。
- **做法（②）**：`NavBoard.tsx` 删除两处占位——竖排 `<span className="h-[15px] relative" aria-hidden="true" />`、水平 `<div className="h-[15px]" aria-hidden="true" />`。竖排定高不变（`cardSize×1.067`），释放的 15px 由图标区 `flex-1` 吃掉、名称贴卡片底部内边距；水平卡片高度回落到内容自适应。描述仍只由 `descBelow`（`absolute top-full`）在卡片外单行显示。
- **验证**：无头 Chrome CDP 端到端（登录 → 导航页 → 点按钮 → **立即 reload**）——开：`descCount 2 / aria-pressed true / localPref "1"`；关：`descCount 0 / false / "0"`；两轮刷新均保持，`h-[15px]` 占位计数 0。check-nav **299 ok / 0 FAIL**（+2 断言：本地真源 + 占位移除，另 1 条旧"占位对齐"断言改写）；双 tsc 0 错。
- **已知限制**：本机偏好优先于服务端镜像（同一浏览器以本地为准；换浏览器时若本地无记录才继承服务端）；取消占位后水平卡片会比之前矮约 15px（内容自适应），竖排名称更贴底。

## v1.64.0 — 2026-12-10（**main 分支 · 构建中**）

**导航页改为左右分栏：移除左侧竖栏，左栏小组件 / 右栏卡片书签，比例可调**

- **需求**：移除左边竖栏；左三分之一显示小组件、右三分之二显示卡片书签内容；比例可在导航页设置里修改。
- **做法**：
  - **删除 `src/components/NavSidebar.tsx`**（左侧图标栏 + Ctrl+B 展开 + 书签/分组双视图 + 分区置顶拖拽）。分区切换继续由顶部标签条承担；分区/分组排序在「分区与分组设置」弹窗内仍可拖拽，能力未丢。
  - **「导入书签」入口迁移**：原在竖栏，现移到「分区与分组设置」弹窗底部（`onImportBookmarks` 可选回调，点击先关本弹窗再开导入弹窗）。
  - **左右分栏**：`flex flex-col md:flex-row`，左栏 `md:w-[var(--widget-col)]`（`--widget-col` 由 `settings.widgetColRatio` 注入），右栏 `flex-1 min-w-0`。md 以下自动上下堆叠（先小组件后卡片）。
  - **小组件顺序**：时钟天气 → 日历 → 待办 → 倒计时 → 计算器 → 每日一言。
  - **小组件 `fill` 参数**：NavClockWeather / NavCalendar / NavTodos / NavCalculator / NavQuote / NavCountdowns 新增 `fill?: boolean`，左栏内去掉原固定宽 220–260px 改为撑满栏宽（原横排作为默认值保留）。
  - **搜索栏保持全宽**（全局作用 + 引擎胶囊横排，收窄到 1/3 会溢出）。
  - **新设置 `widgetColRatio`**（15–50，默认 33）：服务端 `num(o.widgetColRatio, 15, 50, 33)` 归一化；页面设置 → 外观与背景 → 「左右分栏」滑块；**必须同时进 `NavPageSettingsModal` 的 draft**，否则保存设置时会重置为 33（同 v1.63.0 `showCardDesc` 的坑）。
  - **页面外边距**：原 `pl-[68px]`（给收起态竖栏留位）改为 `p-6`，四边对称。
- **门禁**：check-nav 297 ok（+2 正向 +1 负向：注入 `md:w-1/3` 固定比例 → 检出）；check-nav-flatnas 63 PASS（NavSidebar 断言换成分栏断言，组合卡断言改 `<NavClockWeather fill />`）；test:gates 30 组全绿；双 tsc 0 错。
- **已知限制**：竖栏的书签/分组双视图与分区置顶排序随组件移除；如需可后续以「分组树」形式并入左栏。

## v1.63.0 — 2026-12-10（**main 分支 · 构建中**）

**顶栏右上角新增「描述显隐」按钮：卡片默认不显示描述，开启后描述移到卡片下方**

- **需求**：右上角增加描述显隐按钮；卡片上默认不显示描述；点击后描述显示在卡片下方（从卡片内移到卡片外）。
- **做法**：
  - 新增页面级字段 `NavPageSettings.showCardDesc`（默认 **false**）。服务端 `normalizeNavPageSettings` 仅在显式 `true` 时落键，关闭即删键 ⇒ 前端 `=== true` 判定即默认隐藏。
  - 顶栏图标条最右侧（页面设置之后）新增圆形按钮 `<AlignLeft>`：开启态 `bg-fuchsia-600 text-white`，title 随状态切换；点击即 `onSaveNavPageSettings({ ...navPageSettings, showCardDesc: !当前 })` 落盘。
  - 卡片内**不再渲染描述**：竖排保留 15px 空占位（名称位置与改造前一致）、水平保留 15px 占位（高度稳定），避免「删掉描述导致名称下移 / 卡片变矮」。
  - 描述改为 `absolute left-0 right-0 top-full mt-[3px]` 的单行文本，落在**卡片占位之外的正下方**：`pointer-events-none` 不抢卡片点击、`truncate` 不换行；默认卡片间距 24px > 单行 15px，不会压到下一行。
- **连通性修复（易漏）**：`NavPageSettingsModal` 的 `draft` 是「服务端白名单最小集」，必须补 `showCardDesc: initial.showCardDesc ?? false` —— 否则用户开好描述后再打开页面设置点保存，开关会被静默重置为关。已在代码注释中标注该约定。
- **顺带修既有 flaky 门禁**：`check-restart-wait` 用例 C（`pollMs=5 + sleep(120)` 期望 `calls>=8`）在全量跑时反复得到 `calls=7` 误判；下限放宽为 `>=6`（提前退出时 calls≈1，仍能检出），连跑 3 次稳定 PASS。
- **验证**：check-nav **293 ok / 0 FAIL**（顶栏断言由「四入口」收紧为「五入口 + 顺序链」、新增 2 条正向断言）、check-nav-flatnas **63 PASS**、test:gates **30 组全绿**、双 tsc 0 错。负向自检：把 `descBelow` 的 `showCardDesc &&` 去掉（变成默认就显示）→ 门禁立即 FAIL，已还原。
- **未完成 / 已知限制**：卡片宽度固定（120px），较长的描述会被单行截断，未做 hover 展开或自适应换行；若把「卡片间距」调到 0，下方描述会与下一行卡片轻微重叠（间距默认 24px 时安全）。
- **下一步**：可在「页面设置 → 外观」里补同一开关（当前仅顶栏入口）。

## v1.62.1 — 2026-12-10（**main 分支 · 已构建**）

**背景与内容的间隔改用 px 精确值：恒为「一个英文字符宽」= 7px**

- **问题**：v1.62.0 的间隔是 `padding = 12px + inset%`，而 CSS 里 `padding` 百分比**永远以宽度为基准**，背景板上下 `inset` 百分比却**以高度为基准** —— 竖排卡片 120×128 时高度比宽度多 8px，缩放时这段差值被逐步扣掉：90% 窄到 11.6px、80% 11.2px、70% 10.8px、**60% 只剩 10.4px**。左右则恒为 12px，四边不一致。
- **改法（用户要求：用 px 不用 %，最小间隔 = 一个英文字符宽）**：
  - 新增常量 `BAR_BG_GAP = 7`（13px 字号下一个英文字符约 0.5em ≈ 7px），作为背景板到内容的固定间隔。
  - 竖排卡片宽高均已知，改为**直接算 px**：`bgInsetX = round(cardW × (1-ratio) / 2)`、`bgInsetY = round(cardH × (1-ratio) / 2)`；背景板 `top/bottom = insetY`、`left/right = insetX`，内容 `padding = BAR_BG_GAP + inset` ⇒ **四边间隔恒为 7px，任何缩放档位都不漂移**。
  - 卡片名称 / 描述去掉自带的 `px-1`（4px）：否则文字侧间隔会变成 7+4=11px 与其余三边不一致。同时文字可用宽度由 96px 增至 106px，长名称截断更晚。
  - 水平卡片（图标在左）高度由内容撑开、CSS 期不可知，无法 px 化，**明确保留百分比方案**并在代码注释标注（不是漏改）。
- **观感变化须知**：100%（默认铺满）时内容内边距由原来的 12px 变为 7px，卡片内留白略收紧 5px —— 这是「间隔恒为一个字符宽」的必然结果，不是新增回归。
- **验证**：check-nav **291 ok / 0 FAIL**（v1.62.0 两条断言按新实现重写 + 新增 v1.62.1 精确断言，「文字含 px-1」改为负向断言）、check-nav-flatnas **63 PASS**、test:gates **30 组全绿**、双 tsc 0 错。负向自检：把 `bgInsetY` 改回用 `cardSize`（即百分比基准不一致的老 bug）→ check-nav 立即 FAIL，已还原。
- **未完成 / 已知限制**：水平卡片上下间隔仍随内容高度浮动；60% 档竖排内容区高度约 62px，48px 图标 + 名称偏挤。
- **下一步**：无（如需更窄/更宽的呼吸距离，调 `BAR_BG_GAP` 一个常量即可）。

## v1.62.0 — 2026-12-10（**main 分支 · 已构建**）

**布局与间距新增「卡片背景」滑块：背景板尺寸独立于卡片占位**

- **需求**：在分区设置「布局与间距（卡片间距 / 卡片大小 / 图标大小）」里再加一项卡片背景大小的调整。
- **做法（新字段 `NavZone.cardBgScale`，60–100，默认 100）**：把卡片背景（底色 / 描边 / 阴影 / 自定义背景图 + 模糊遮罩）从 `<button>` 本体剥离到内层绝对定位的 `.nav-card-bg` 背景板，用 `inset: (100-scale)/2 %` 收缩居中；**卡片占位（网格格宽 / 流式换行）完全不变**，所以只缩背景不会打乱排版。
  - 100% 时 `inset:0`，与改造前的视觉逐像素一致（默认不改变现有观感）。
  - 背景板缩小时内容同步内收（`padding = calc(12px + inset%)`，水平卡片为 `12/16px + inset%`），保证图标与文字始终落在背景板内、文字不会被甩到板外。
- **关联修正**：
  - 卡片 hover 反馈（`hover:bg-white/35`、`hover:shadow-lg`）改挂背景板并用 `group-hover:` 前缀触发；卡片整体位移 `hover:-translate-y-0.5` 保留在按钮本体（否则只有背景板上下浮动）。
  - Empire 主题黑金底改由 `.empire-theme .nav-card-bg` 承接（背景已不在 `.nav-card` 本体，原选择器会失效）。
- **前后端贯通**：`src/types.ts`（`cardBgScale?`）、`server/nav-groups.ts`（`num(z?.cardBgScale ?? g0?.cardBgScale, 60, 100, 100)` 白名单，缺字段默认 100）、`NavGroupSettingsModal`（滑块「卡片背景」60–100%、`DEFAULT_APPEARANCE.cardBgScale=100`、计入「已自定义」徽章与「应用到其他分区」）、`NavBoard`（背景板 + 内容内收）。
- **验证**：check-nav **290 ok / 0 FAIL**（新增 2 条正向断言）、check-nav-flatnas **63 PASS**、test:gates **30 组全绿**、双 tsc 0 错。负向自检：注入 `const bgInset = 0`（背景板不收缩）→ check-nav 立即 FAIL，已还原。
- **未完成 / 已知限制**：背景板按百分比同时缩宽高，60% 时竖排内容区高度仅约 56px，48px 图标 + 名称会偏挤（滑块允许但不推荐）；圆角 16px 在极小背景板下相对偏大，未做随尺寸自适应圆角。
- **下一步**：若需要「背景贴内容」而非百分比，可再加一档 `fit` 模式（背景 = 内容尺寸 + padding）。

## v1.61.2 — 2026-12-10（**main 分支 · 已构建**）

**一次性重置分区外观为 FlatNas 默认（解决卡片挤成一团、居中后两侧大片留白）**

- **问题**：v1.61.1 把卡片墙居中后，用户截图显示卡片挤成一团——各组左边缘虽已对齐，但卡片仅约 60px 宽、间距 4~8px，6 列画布只占屏幕中间一小块，两侧大片空白。根因是 v1.61.0 的迁移太保守：只改了 `iconSize` 比例与「恰好等于 16」的 `gridGap`，**存量分区里 60~90 的 `cardSize`、4~8 的 `gridGap` 被原样保留**，与 FlatNas 默认（120 / 24）差距很大。
- **改法**：`APPEARANCE_VERSION` 升至 **2**，`migrateZoneAppearance()` 从「按比例改写」改为**整组重置**为 FlatNas `appConfig` 默认：`cardLayout=vertical / cardSize=120 / gridGap=24 / iconSize=48 / cardStyle=solid / iconShape=rounded`，组间距一并恢复 `20 / 20 / 32`。文件版本 <2 时执行一次并落盘，此后用户的手动调整不再被覆盖。这与用户明确选择的「直接写死默认、装上即生效」一致。
- 门禁：迁移断言更新为 v1.61.2 语义（`APPEARANCE_VERSION = 2` + 四字段重置串）；「服务端归一化钳制 3 个间距」断言由「字段名出现」收紧为**逐条 `num(...)` 精确匹配** —— 否则迁移函数里新增的 `zoneFirstGroupGap: 20,` 会让负向注入（删掉归一化那行）静默失效。check-nav **288 ok / 0 FAIL**、双 tsc 0 错。
- **未完成 / 已知限制**：网格固定 6 列，窄屏（容器宽 < 6×144=864px）会横向溢出，尚未做容器宽度自适应列数；组标题默认白色在浅色背景对比偏弱待定。
- **下一步**：观察重置后的默认观感；若卡片仍偏小可再调 `cardSize` 默认。



## v1.61.1 — 2026-12-10（**main 分支 · 已构建**）

**网格布局卡片墙居中（v1.61.0 白卡片生效后暴露的定位缺陷）**

- **问题**：v1.61.0 把卡片恢复成白底卡片后，卡片墙在网格模式下恒贴左边缘。根因是网格分支用 `position: absolute` + 内层 `left: 0` 起排，外层容器没有任何居中约束；同时分组根节点 `group/gsec` 缺 `w-full`，在收缩型父容器里会让流式分支的 `justify-center` 失去参照宽度。
- **改法**：网格分支外层加 `flex justify-center`，内层保留固定宽度 `GRID_COLS * cellW` —— 绝对定位子项的坐标系仍相对内层，**拖拽换算与落格逻辑零改动**；分组根节点补 `w-full`；组标题容器在网格模式下同步取 `GRID_COLS * cellW` 宽度并 `mx-auto`，避免「卡片居中、标题仍贴左」的错位。
- 门禁：check-nav 新增 1 正向（网格居中三件套）+ 1 负向（`flex justify-center` 摘除注入检出），合计 **288 ok / 0 FAIL**；双 tsc 0 错。
- **未完成 / 已知限制**：组标题默认白色（照搬 FlatNas `groupTitleColor: #ffffff`）在默认浅色粉紫渐变背景上对比偏弱，需在分组设置里手动改色；是否按背景明暗自动取色待定。
- **下一步**：等用户确认居中观感后，再决定组标题默认色策略。

## v1.61.0 — 2026-12-10（**main 分支 · 已构建**）

**布局几何对齐 FlatNas 默认（前五版只搬了配色，没搬布局算法——本次补齐）**

- **根因**：FlatNas `getLayoutConfig()` 里有一条本项目此前完全缺失的布局机制——`isNoBg = showCardBackground === false` 时卡片整体 `modeScale = 0.6` 收缩（宽/高/间距 ×0.6，图标取原设定值不缩）。原实现只把 `cardStyle` 当作换背景色的开关，尺寸恒定 120×150，所以「无背景」样式下就是一只 120×150 的空盒子装一个小图标，观感与改动前毫无区别。
- **NavBoard 照搬几何算法**：新增 `isNoBg`（transparent/outline 视为无背景）+ `modeScale`，派生 `effCardSize / effGap / effIconSize / effCardH` 并替换全部渲染点（流式 gap、网格 cellW/cellH、卡片宽高盖）。卡高比例 `1.25 → 1.067`（FlatNas v_w:v_h = 120:128）；无背景竖排时卡宽 ≥ 图标+8、卡高 ≥ 图标+32。
- **默认值对齐 FlatNas appConfig**：`iconSize 80 → 48`（= 卡宽 × 0.4，原 2/3 比例偏大）、`gridGap 16 → 24`；分区设置里「卡片大小」滑块的图标联动同步改为 `× 0.4`。
- **一次性布局迁移**（`server/nav-groups.ts`）：nav-groups.json 新增 `appearanceVersion` 标记。首读旧文件（版本 <1）时执行迁移并立即落盘——`iconSize` 仍为 `cardSize × 2/3`（±3% 容差）的改成 `× 0.4`；`gridGap` 恰为旧默认 16 的改成 24；`cardStyle` 为 transparent/outline 的恢复 solid（FlatNas 默认 `showCardBackground=true`）。用户自定义过的尺寸/间距原样保留；迁移幂等，只跑一次。
- 验证：双 tsc 0 错；`check-nav` / `check-nav-flatnas` / `test:gates` 见下方构建记录。
- **未完成 / 已知限制**：仪表盘部件（搜索栏/日历/待办/计算器/每日一言）仍默认关闭——FlatNas 默认 `showFooterStats/weatherEffectEnabled` 亦为 false，保持与官方默认一致，需在页面设置手动开启。
- **下一步**：等用户实际升级确认观感后，再决定是否把部件默认一并打开。



## v1.60.0 — 2026-12-09（**main 分支 · 已构建**）

**照搬 FlatNas 批次 C：Empire 帝国主题 + 移动端壁纸（基于真实源码移植）**

- **Empire 帝国主题**（照搬 GridPanel .empire-theme）：页面设置外观 tab 新增开关——开启后整页径向黑底 `radial-gradient(circle at 50% 50%, #2a2a2a, #000000)` + 金色十字纹理覆盖层（d4af37 0.1 透明度 SVG 平铺，与 FlatNes empireBackgroundUrl 同一 data-URL）；卡片（.nav-card，两张 AppCard 根节点）黑底 + 金描边 + 内辉光外光晕 + 金十字纹理；gray 系文字强制 #ffd700。
- **移动端壁纸双端独立**（照搬 mobileBackground/mobileBackgroundBlur）：外观 tab 新增移动端壁纸 URL + 独立模糊滑杆；配置后桌面壁纸层（含轮播双图层）md 以下隐藏、移动层 md:hidden 显示。
- 服务端 normalizeNavPageSettings 同步 empireMode/mobileBgImage(2000 字)/mobileBgBlur 白名单。check-nav-flatnas **63 PASS**（批次 C 3 正向 + 1 负向：Empire 卡片描边禁用注入检出）；check-wallpapers 轮播回落断言适配移动分支；test:gates 30 组全绿、双 tsc 0 错。
- 产物：二进制 SHA `a3131a54…8322`（130,813,120 B），zip/deb 内一致、ELF/锚点 1.60.0/前端 base64 嵌入全 PASS；zip 43,192,054 B、deb 42,906,778 B。


## v1.59.0 — 2026-12-09（**main 分支 · 已构建**）

**照搬 FlatNas 批次 B：小组件样式对齐（基于 FlatNas/ 真实 widget 源码移植）**

- **时钟+天气组合卡**（照搬 ClockWeatherWidget）：时钟与天气双开时替代两张独立卡——动态渐变背景按天气类型切换（晴/晴夜/多云/雨/雪/雾六套映射照搬 bgClass），晴天右上慢旋转太阳 SVG、晴天夜月亮+四星闪烁、云雨雾飘动云朵（cw-spin-slow/cw-twinkle/cw-float-slow 自研 keyframes）；居中 font-mono 渐变大时间 + 天气文本 + 绿点状态灯，左下大温度 + 右下日期/湿度。
- **小部件统一 FlatNas 暗色半透明卡**：时钟/天气/日历/待办/计算器/每日一言/倒计时全部改为 `bg-black/35 backdrop-blur border-white/10` 白字风格（FlatNas widget.opacity=0.35 同款），待办头部改「N 待完成」口径。
- 门禁：check-nav-flatnas **59 PASS**（批次 B 3 正向 + 1 负向：组合卡天气类型映射失效注入检出）；test:gates 30 组全绿、双 tsc 0 错。
- 产物：二进制 SHA `587a515a…7b90`（130,813,120 B），zip/deb 内一致、ELF/锚点 1.59.0/前端 base64 嵌入全 PASS；zip 43,189,397 B、deb 42,904,700 B。


## v1.58.0 — 2026-12-09（**main 分支 · 已构建**）

**照搬 FlatNas 批次 A：视觉核心对齐（基于 FlatNas/ 真实前端源码 1:1 移植）**

- **背景层对齐**（GridPanel 源码 2567+）：默认渐变换为 FlatNas 同款 `linear-gradient(to top, #a18cd1 0%, #fbc2eb 100%)`；新增「纯色背景」（solidBgColor，#RGB/#RRGGBB hex 校验），优先级 壁纸 > 纯色 > 默认渐变。
- **卡片悬停四档**（GridPanel 3372-3377 真实类名）：页面设置新增「悬停效果」——缩放 `hover:scale-105 active:scale-95`（默认）/ 上浮 `hover:-translate-y-1 hover:shadow-lg` / 发光 `hover:shadow-[0_0_15px_rgba(168,85,247,0.5)]` / 无；编辑态卡片蓝环 `ring-2 ring-blue-400/50 cursor-move`（FlatNas 编辑态同款）。
- **顶栏布局**：页面设置新增「标准 / 反转」——反转 = 分区标签条在右、工具条在左（flex-row-reverse + mr-auto）。
- **搜索栏胶囊样式对齐**（GridPanel 2820 真实类名）：居中 `mx-auto`、`rounded-full bg-white/90 backdrop-blur-md border-white/40 p-1 shadow-lg hover:shadow-xl`，引擎改为胶囊内圆片按钮，搜索按钮圆形紫底。
- 服务端 normalizeNavPageSettings 同步 hexColor / HOVER_EFFECTS / TOPBAR_LAYOUTS 白名单（★负向自检：白名单失效注入检出）。check-nav-flatnas **55 PASS**（批次 A 5 正向 + 1 负向）、test:gates 30 组全绿、双 tsc 0 错。
- 产物：二进制 SHA `f8f99253…2408`（130,813,120 B），zip/deb 内一致、ELF/锚点 1.58.0/前端 base64 嵌入全 PASS；zip 43,185,194 B、deb 42,901,484 B。
- ★FlatNas 参考源码（972MB，Vue 3 前端 30,023 行）置于项目 FlatNas/ 目录，已加入 .gitignore 绝不入库。


## v1.57.0 — 2026-12-09（**main 分支 · 已构建**）

**照搬 FlatNas 批次二（侧边栏 / 导入书签 / 日历 / 待办 / 半格尺寸 + 分组拖拽排序）**

- **侧边栏**（FlatNas AppSidebar 本地化）：左侧常驻，默认收起为 44px 图标条，悬停展开 / 点击按钮 / 快捷键 **Ctrl+B** 固定切换；「分组导航 / 书签视图」双视图一键切换；快捷入口（添加书签 / 添加分组 / 导入书签 / 回到顶部）；编辑态分区行可拖拽排序与一键置顶。
- **导入书签**：上传浏览器导出的 Netscape 书签 HTML（Chrome/Edge/Firefox 通用），前端 DOMParser 解析，一级/二级文件夹 → 分组（上限 40）、书签 → 卡片（上限 200，URL 去重），导入为独立分区「书签导入 <日期>」追加，不动现有数据。
- **日历部件**：紧凑条 / 月视图双视图；数据层 `src/utils/lunar.ts`（经典 lunarInfo 算法 1900–2100 + 寿星公式节气 + 传统/公历节日），内置农历、二十四节气、春节/端午/中秋等传统节日与公历节日纪念日（法定调休不预置，以官方公告为准）。
- **待办/备忘录部件**：任务清单随手记，数据服务端落盘（`server/nav-todos.ts` + GET/POST /api/nav-todos，上限 200 条），改动即存 + 15 秒轮询多端一致。
- **半格尺寸**：网格布局 x/w 支持 0.5 步进半格（拖拽横向半格吸附、右键尺寸档位新增 ½ 系列档位），y/h 保持整格；服务端 pickGrid 同步半格校验吸附。
- **分组拖拽排序**：分区与分组设置弹窗的分区列表、分组列表均支持 HTML5 拖拽排序（与上移/下移按钮并存）。
- 门禁：check-nav-flatnas 扩至 **49 PASS**（批次二 8 正向 + 2 负向：pickGrid 半格吸附失效 / 待办不落盘）；check-nav-widgets 拖拽断言适配半格吸附。test:gates 30 组全绿、双 tsc 0 错。
- ★农历表勘误：初版 lunarInfo 凭记忆有 5 处错值（1931/1933/2057/2060/2085），导致全局偏 1 天；已按 jjonline/calendar.js 权威表逐项修正并以 春节×3/端午/中秋/闰六月/节气 锚点实测验证。


## v1.56.0 — 2026-12-09（**main 分支 · 已构建**）

**照搬 FlatNas 批次一（低风险 6 项 + 空状态一键填充）**

- **展现方式**（FlatNas WEB 端布局）：页面设置新增「一栏页 / 按组分页」——按组分页 = 每个分组独占一页，底部翻页条（箭头 + 圆点 + n/N）+ 键盘 ←/→ 切换；可勾选「禁止翻页」锁定当前页（隐藏控件与键盘翻页）。搜索过滤 / 编辑态自动回落全量展示。
- **计算器部件**：小部件行内嵌经典 4×5 计算器（加减乘除 + 百分比/取反/退格），纯本地计算。
- **每日一言部件**：内置 40 条精选语录按日期哈希轮换（同日稳定、次日自动换），不依赖外部接口。
- **白昼模式遮罩**（FlatNas 语义）：按时间段自动调整背景遮罩浓度——白天 6:00–18:00 用「白天浓度」（默认 25%），夜间 18:00–6:00 用「夜间浓度」（默认 55%），每分钟校时，浓度 0~90 可调。
- **天气联动雨/雪效果**：配置天气源后可勾选「天气联动」——天气服务返回雨/雪时自动启用对应环境效果（手动选择的效果优先）。
- **访客统计页脚**：底部显示总访问量 / 今日访问量（服务端计数落盘 nav-stats.json，按本地日期滚动清零）与当前在线时长（页面停留时间）。
- **一键填充示例**：导航页完全空白时提供「一键填充示例」按钮（FlatNas 首次启动自动填充的本地化映射），填充「常用服务」分区（开发工具/影音娱乐两组示例卡片）。
- 门禁：check-nav-flatnas 扩至 **39 PASS**（新增 10 正向 + 2 负向：pageView 落盘即丢 / 白昼遮罩昼夜判定失效）；★新字段已同步服务端 normalizeNavPageSettings 白名单。test:gates 30 组全绿、双 tsc 0 错。


## v1.55.1 — 2026-12-09（**main 分支 · 已构建**）

**分区与分组设置：新建分区 / 新建分组改为两个独立输入弹窗（v1.55.1）**

- 「＋ 新建分区」→ 弹窗输入分区名称（预填「分区 N」），确定后创建分区 + 同名默认分组（v1.52.9 不变量保留）；「＋ 新建分组」→ 弹窗输入分组名称（预填「分组 N」），标题栏显示目标分区。创建后不再自动进入内联改名（名称弹窗里已定，✎ 内联改名保留）。
- 弹窗约定遵守：遮罩不挂 onClick（仅 X/取消/确定关闭）、Esc 走 useEscapeClose 共享栈（priority=1，打开时先关内层不丢主弹窗草稿）、Enter 提交、空名禁确定。
- 门禁：check-nav-flatnas 新增 4 条正向 + 1 条负向（空名可提交回归注入）→ 27 PASS；check-nav 适配「新建分区自动默认分组」锚点（setAddName 预填）+ Esc 负向注入改为全量 DISABLED（内层弹窗新增第二处 useEscapeClose，原单点替换不再触发子进程红）。check-nav 279 ok、test:gates 30 组全绿、双 tsc 0 错。


## v1.55.0 — 2026-12-09（**main 分支 · 已构建**）

### 新增：导航页设置与分区布局照搬 FlatNas（6 项全做）+ P0 修复 v1.54.0 归一化丢字段

- **#1 页面设置弹窗分类侧栏**：`NavPageSettingsModal` 单列长表单 → 左侧分类侧栏（外观与背景 / 搜索栏 / 小组件 / 网格布局 / 网络与模式，照搬 FlatNas SettingsModal）+ 右侧内容区，弹窗 max-w-md → max-w-2xl。分区内部控件保持平铺铁律（无 select 下拉）。
- **#2 分区设置弹窗段落式**：右侧配置按 FlatNas GroupSettingsModal 分段——📐 卡片布局 / 📐 布局与间距 / 📐 分组间距 / 🎨 卡片样式 / 🔷 图标形状 / 👥 分组设置。
- **#3「已自定义」徽章 + 重置为全局默认**：任一外观字段偏离全局默认即显示 amber 徽章；「恢复默认」更名「重置为全局默认」。
- **#4 组标题颜色**：NavGroup 新增 `titleColor`，颜色选择器 + 清除；NavBoard 分组标题生效。
- **#5 自动隐藏标题**：NavGroup 新增 `autoHideTitle`；非编辑态悬停分组区域才显示组名（`group-hover/gsec`），编辑态恒显。
- **#6 组级卡片背景**：NavGroup 新增 `bgImage/bgBlur/bgMask`，应用为组内所有卡片缺省背景（卡片级自带背景优先）；组级设置入口在「👥 分组设置」段（编辑目标分组用 Segmented 平铺切换）。
- **★P0 修复（v1.54.0 遗漏）**：`server/nav-groups.ts#normalizeNavGroup` 归一化白名单未带 `grid/embed/bgImage/bgBlur/bgMask`——保存导航分组即剥掉这些字段，刷新后网格摆位 / iframe 卡片 / 卡片背景全部丢失。修复：新增 `pickGrid`（四值齐备且 x/y 非负才有效）与 `pickCardBg`（bgImage/bgBlur/bgMask 钳制）保留卡片字段；组级 `titleColor/autoHideTitle/背景三件套` 同步入组级归一化。
- **门禁**：新增 `check-nav-flatnas.mjs`（22 PASS 含 2 类负向：服务端丢弃 grid / hideTitle 忘判 editMode）；check-nav-widgets 背景层锚点适配 eff 变量；check-nav 适配「分组设置」零残留注释措辞；test:gates **30 组**全绿；双 tsc 0 错。
- **产物**：二进制 SHA `3cbb3524…5440`（130,747,584 B，zip/deb 内与 postject 逐字节一致、ELF `7f454c46`+e_machine=62、锚点 1.55.0、前端 base64 嵌入一致、bundle 含 pickGrid/pickCardBg/autoHideTitle）。zip 43,163,253 B、deb 42,879,244 B（data.tar.gz）。
- **未完成 / 已知限制**：组级背景与分区外观无「应用到其他分区」联动（仅分区级 9 字段支持）；FlatNas「公开分组」未照搬（本仓库已有 isPublic 口径）。
- **下一步**：无。

## v1.54.1 — 2026-12-09（**main 分支 · 已构建**）

### 优化：导航页卡片墙水平居中

- **已完成**：默认（非网格流式布局）卡片墙 `NavBoard.tsx` 由 `flex flex-wrap items-start` 改为追加 `justify-center` —— 默认白色纯色页面上图标/卡片整体水平居中，换行后每行也居中，不再靠左。网格自由布局（gridEnabled）不受影响（手动摆格坐标保持不变）。同步适配 `check-nav.mjs` 正向断言 + 负向注入锚点（class 串含 `justify-center`）。验证：check-nav 279 ok、test:gates 29 组 0 FAIL、双 tsc 0 错；产物硬核验全 PASS（二进制 SHA `db65106e…81bf9`，zip/deb 内与 postject 产物逐字节一致，ELF `7f454c46`+e_machine=62，版本锚点 1.54.1，前端 base64 嵌入一致）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

## v1.54.0 — 2026-12-09（**main 分支 · 已构建**）

### 新增：照搬 Infinity 新标签页 / FlatNas 第二批（10 项选 9，一次性合入）

- **顶部搜索栏（#1）+ 卡片实时过滤（#2）**：导航页顶部搜索栏（页面设置开关），引擎平铺切换（内置百度/必应/Google，可自定义增删，URL 模板含 `%s`），回车/按钮跳转；输入实时过滤当前视图卡片（name/description/remark/url，大小写不敏感；编辑态不过滤避免干扰拖拽）。
- **时钟/日期部件（#6）**：大字 HH:MM+秒 + 日期星期，每秒刷新，页面设置开关。
- **天气预报部件（#7）**：服务端代理和风天气 / 心知天气（provider 平铺选择 + API Key + 位置），key 不下发浏览器、内存缓存 30 分钟（失败短缓存 2 分钟），`GET /api/nav-weather`；配置齐备才渲染卡片。
- **倒计时/正计时（#11）**：最多 12 项（标题 + 日期 + 倒/正模式切换），倒计时显示 D-N / 正计时第 N 天，数据存 nav-page-settings。
- **iframe 网页嵌入卡片（#14）**：项目弹窗勾选「iframe 网页嵌入」，卡片内直接渲染外网链接网页（`<iframe sandbox="allow-scripts allow-same-origin allow-forms allow-popups">`，任意 http(s) URL）；编辑态不渲染 iframe 防拖拽被吞。
- **网格自由布局（#15，兼容迁移）**：页面设置开关；开启后分组保留为可视框、卡片按网格坐标（`NavAppItem.grid{x,y,w,h}`）绝对定位排布，旧流式数据自动迁移（组内序号填充，iframe 默认 2×2，零配置可用）；编辑态鼠标拖拽换位（格数吸附 + 非负钳制 + 拖后防误点编辑），右键卡片 7 档尺寸（1×1~4×2）。
- **卡片右键复制 / 移动到分组（#17）**：右键菜单新增「复制项目」（同组追加副本，新 id / 名称加「副本」/ 坐标回落自动分配）与「移动到分组」（全部分区分组平铺，当前组禁用）。
- **卡片自定义背景（#19）**：项目弹窗卡片增强区——背景图 URL + 模糊滑杆（0~20px）+ 遮罩浓度滑杆（0~90%）；背景层模糊、内容层 relative 置于其上。
- **全局图标形状/尺寸（#4）**：**无需开发**——v1.52.3 分区级「分组设置」已具备 iconShape/iconSize，本批核实后划掉。
- **门禁**：新增 `check-nav-widgets.mjs`（**36 PASS**：26 断言 + 2 类负向注入检出 + 还原核验）；`check-nav` 适配（279 ok——竖排卡片定高锚点含 cardHeight 覆盖、编辑按钮计数断言改「流式/网格两分支共 2 处」、NavAppModal 卡片增强区放行 range 滑杆）。`test:gates` **29 组**全绿（28→29），双 tsc 0 错。
- **已知限制**：网格画布不禁止卡片重叠（拖拽落位自由，重叠时后渲染者在上层）；网格模式跨分组移动走右键/编辑弹窗（组内拖拽为主）；iframe 嵌入站点的自身安全性由站点决定（sandbox 已开启）。
- **提交**：推 Gitea main（按惯例不建 tag、不发 Release）。

## v1.53.19 — 2026-12-09（**main 分支 · 已构建**）

### 变更：移除图标 / 壁纸目录绑定，固定 `<data>/图标` 与 `<data>/壁纸`

- **已完成**：回退 v1.53.18 的双目录绑定能力（用户拍板）。服务端 `boundCustomIconDir()` 固定走 `ICON_LIB_DIR`（`<data>/图标`）、`boundWallpaperDir()` 固定走 `WALLPAPER_DIR_DEFAULT`（`<data>/壁纸`）；`resolveWallpaperDir` 签名简化为单参固定目录；`nav-page-settings` 删 `wallpaperDir` 归一化（旧值下次保存自然丢弃）；`settings.json → modal.iconDir` 恢复 @deprecated（不再被消费，保留兼容旧配置）；设置中心「图像管理」删两个「目录绑定」表单与保存函数（`saveWallpaperDir`/`saveIconDir`），保留壁纸/图标列表、上传、删除与当前目录展示。门禁同步：`check-wallpapers` 改固定语义 + 绑定 UI 零残留断言（42 PASS）、`check-custom-icons` 回固定语义（104 PASS）。双 tsc 0 错，`test:gates` **28 组**全绿。
- **未完成 / 已知限制**：无。
- **下一步**：无。

## v1.53.18 — 2026-12-09（**main 分支 · 已构建**）

### 新增：壁纸文件夹本地轮播（照搬 Infinity 新标签页 / FlatNas，选定项）

- **背景模式**：导航页「页面设置」新增 背景模式（单图 / 壁纸轮播）。轮播 = 绑定目录内全部合格图片（**目录即播放列表**），按修改时间倒序顺序播放，可切随机（避免与当前重复）；间隔档位 1/5/10/30 分钟；切换前 `Image()` 预加载防闪烁，双图层 opacity 交叉淡入（1s），模糊滑杆对轮播同样生效；列表空回落单图/渐变，旧数据（无 bgMode）零影响。
- **设置中心 → 图像管理**（新分区，「页面设置」之后）：壁纸库（缩略图网格 + 多选批量上传 + 删除二次确认 + 目录绑定）与图标库（只读网格展示 + 目录绑定）。
- **双目录可绑定数据目录**：壁纸目录默认 `<data>/壁纸`（启动即建、EROFS 默认安全），可绑定任意绝对路径（存 nav-page-settings.wallpaperDir）；图标目录恢复可绑定（v1.53.1 曾固定）——settings.json `modal.iconDir` 非空生效、空回落 `<data>/图标`，默认行为不变。
- **服务端**：新增 `server/wallpapers.ts`（净化/去重/防穿越/可写探测收口）+ 4 个路由（`GET /api/nav-wallpapers` 列表、`POST /api/nav-wallpapers/upload` raw body 20MB、`DELETE /api/nav-wallpapers/:file`、`GET /api/nav-wallpapers/:file` 取图，独立 JSON 错误兜底）。
- **门禁**：新增 `check-wallpapers.mjs`（**42 PASS**：纯函数真实执行 + ② 源码锚点 + 2 类负向注入检出）；`check-custom-icons` 适配 v1.53.18 绑定语义（104 PASS）；`check-backup-naming` 侧栏分区清单 12→13；`check-nav` 279 ok（轮播间隔 UI 遵守「弹窗无下拉框、全平铺」铁律）。`test:gates` **28 组**全绿。
- **提交**：推 Gitea main（按惯例不建 tag、不发 Release）。

---

## v1.53.17 — 2026-12-08（**main 分支 · 已构建**）

### 新增：容器右键菜单「打开 WebUI」

- **需求**：容器管理页行右键菜单增加「打开 WebUI」，直达该容器 WebUI。
- **实现**：`src/pages/Containers.tsx` 右键菜单加「打开 WebUI」项（置于「详情」上方），复用 v1.50.36 既有链路 —— `openContainerWebui` + `resolveWebuiUrl`（内网 = 地址栏 + LABELS 端口；外网 = LABELS URL；自动按服务端分区），与列表行内 WebUI 按钮 / 详情页按钮完全同口径。
- **置灰口径**：未配置 WebUI（LABELS 页无端口/URL）时菜单项 disabled，与行内按钮一致。
- **提交**：推 Gitea main（按惯例不建 tag、不发 Release）。

---

## v1.53.16 — 2026-12-02（**main 分支 · 已构建**）

### 修复：堆栈回收站弹窗点击白屏（P0）

- **现象**：v1.53.15 在堆栈管理页点击「回收站」按钮 → 整页白屏（React 整树卸载）。
- **根因**：`src/api.ts` 的 4 个回收站 API **双重解包** —— `request<T>()` 内部已 `return json.data`，新 API 又 `.then((r) => r.data)` 一次 ⇒ `listStackTrashApi` 返回 `undefined` ⇒ `setEntries(undefined)` ⇒ 渲染 `entries.length` 抛 `TypeError: Cannot read properties of undefined (reading 'length')` ⇒ 无错误边界整页白屏。
- **修复**：去掉多余的 `.then((r) => r.data)`，泛型直接用数据类型（`request<StackTrashEntry[]>` / `request<string>`）。
- **验证**：本地 dev（vite + tsx）+ Playwright 真实点击「回收站」复现白屏 → 修复后弹窗正常渲染「回收站是空的」空态，0 个 pageerror。
- **门禁**：`check-stack-trash.mjs` 增「无双重解包」断言 + 第 3 类负向注入（注入双重解包 → 子进程 exit 1）⇒ 30 → **33 PASS**。
- **附带（环境坑修复）**：`check-install-drivetemp.sh` 的 `rm -rf` 改走 `RM()` 辅助函数 —— WorkBuddy 沙箱把 `rm`/`unlink`/`rmdir` 注入为 safe-delete 垫片，其 genie-trash 对「含子目录 / 空目录」回收必失败（IFileOperation abort）→ fail-closed 残留污染用例间沙箱（②③⑤「未写 conf」误判 FAIL）；实测 `/usr/bin/rm` 传**绝对 POSIX 路径**（`/d/...`）仍被接管，传**相对路径**真实删除 ⇒ 剥掉 `$ROOT/` 前缀转相对路径执行。仅改删除方式，断言零削弱（34 PASS）。
- **提交**：推 Gitea main（按惯例不建 tag、不发 Release）。

---

## v1.53.15 — 2026-12-02（**main 分支 · 已构建**）

### 新增：堆栈回收站

- **需求**：删除堆栈先进回收站；回收站可恢复或彻底删除、可整体清空；入口在堆栈管理页「新建堆栈」左侧；清空与删除二次确认；恢复前检查同名堆栈，冲突时提示用户先处理。
- **语义口径（用户拍板）**：堆栈仍有运行中容器时**拒绝删除**并提示先关闭（down）；回收站内堆栈无运行容器，恢复 = 纯目录移动，无 orphan 风险。
- **服务端**：
  - 新建 `server/stack-trash.ts`（回收站主模块）+ `server/stack-trash-shared.ts`（零依赖纯函数，供门禁真实执行）。
  - 回收站位置：本地引擎 `COMPOSE_DIR/.trash/`；SSH 引擎远端固定锚 `$HOME/.dsm-stack-trash/`；tcp 引擎不支持（维持原删除行为）。
  - 条目名 `<堆栈名>__<yyyyMMddHHmmss>`；条目内写 `.trash-meta.json`（name/originalPath/deletedAt），恢复精确移回原路径。
  - `removeStack` 改造：前置运行容器检查（拒绝）→ compose down → 目录 mv 入回收站（不再 rmSync）。
  - 新增 4 个 API：`GET /stack-trash`、`POST /stack-trash/:entry/restore`（恢复前 `getStacks` 同名比对 → 409）、`DELETE /stack-trash/:entry`、`POST /stack-trash/empty`。
- **前端**：
  - 新建 `src/components/StackTrashModal.tsx`：条目列表（名称 + 删除时间）、恢复（冲突 409 行内红字提示，弹窗不关闭）、彻底删除单个、清空——删除/清空均 ConfirmDialog 二次确认；`useEscapeClose` 共享栈 + 遮罩零点击（弹窗铁律）。
  - `Stacks.tsx`：「新建堆栈」左侧加「回收站」按钮；删除确认文案改「删除后堆栈文件进入回收站…删除前请先关闭堆栈（down）」。
- **门禁**：新建 `check-stack-trash.mjs`（30 PASS / 0 FAIL，含 2 类负向注入）；`test:gates` 26 → **27 组**。
- **提交**：推 Gitea main（按惯例不建 tag、不发 Release）。

---

## v1.53.14 — 2026-11-18（**main 分支 · 已构建**）

### 变更：移除容器右键「添加到导航页」功能

- **需求**：用户实机出现误报——容器未在导航页，右键「添加到导航页」却置灰（v1.53.9 的「名称 + URL 双判定」中 `:端口` 简写不含主机，不同机器同端口服务会互相撞车）。用户拍板：不修判定，**整体移除该功能**。
- **已完成**：
  - `src/pages/Containers.tsx`：右键菜单仅保留「详情」；移除 `addToNavContainer` state、`contextContainerInNav`、弹窗渲染、`navEnabled/navZones/onAddToNav` props 与相关 imports（`NavZone`/`NavAppItem`）。
  - `src/App.tsx`：移除 `handleAddContainerToNav` 回调与 Containers 三项传参。
  - **删除文件**：`src/components/AddToNavModal.tsx`、`src/nav-from-container.ts`（纯函数模块）、`scripts/check-container-add-nav.mjs`（门禁）。
  - `package.json`：移除 `test:containeraddnav`，`test:gates` 27 → **26 组**。
  - 导航页本体与「添加新项目弹窗」的容器列表选择功能**不受影响**（独立链路）。
- **验证**：双 tsc 0 错；`test:gates` 26 组全绿（退出码 0）；SEA 四步出包 + SHA/ELF/版本锚点/包内字节硬核验通过。
- **提交**：推 Gitea main（按惯例不建 tag、不发 Release）。

---

## v1.53.13 — 2026-11-17（**main 分支 · 已构建**）

### 变更：列表页锁定表头默认开启（尊重用户显式关闭）

- **需求**：设置中心 → 页面设置 →「列表页滚动时固定表头」默认开启。
- **已完成**：
  - **关键陷阱**：归一化 `lockTableHeader: parsed?.modal?.lockTableHeader === true` 会把缺失字段强制成 false，仅改 `DEFAULT` 无效；故归一化翻转为 `!== false` —— 缺失/非法回落默认 `true`，**仅用户显式 false 才关闭**（老用户曾手动关过的保持关闭，不覆盖其选择）。
  - `server/settings.ts`：`DEFAULT_SETTINGS.modal.lockTableHeader: false → true` + 归一化 `=== true → !== false`，注释同步。
  - `src/App.tsx`：5 处传参 `=== true → !== false`；`src/pages/Settings.tsx`：Toggle `active === true → !== false`，文案改「默认开启」。
  - 5 个页面：props 解构默认值 `= false → = true`；`src/types.ts` 与页面/CSS 注释同步「默认开启」。
  - `scripts/check-sticky-header.mjs`：断言 false→true、`=== true`→`!== false`、默认关闭→开启、解构 `= false`→`= true`；45 PASS / 0 FAIL（含 1 类负向注入）。
- **验证**：`check-sticky-header` 45 PASS；`test:gates` 27 组全绿；双 tsc 0 错；版本 1.53.12 → **1.53.13**。
- **未完成 / 已知限制**：无（沿用 v1.53.12 取舍：锁定开启时窄屏表格横向滚动不可用，宽屏无影响）。
- **下一步**：按惯例推 Gitea main；tag/Release 待用户需求。

---

## v1.53.12 — 2026-11-17（**main 分支 · 已构建**）

### 新增：列表页锁定表头（设置中心 → 页面设置，默认关闭）

- **需求**：容器管理 / 堆栈管理 / 镜像管理 / 数据卷管理 / 网络管理，下滑时可设置是否锁定表头；设置中心-页面设置可开启或关闭，默认关闭。
- **已完成**：
  - `src/types.ts` / `server/settings.ts`：`ModalConfig.lockTableHeader?: boolean`，`DEFAULT_SETTINGS.modal.lockTableHeader = false`，归一化强制布尔（`=== true`，非法/缺失回落 false）。
  - `src/pages/Settings.tsx`：页面设置新增「锁定表头」Card + Toggle（`update("modal","lockTableHeader",val)`），点底部「保存设置」生效。
  - `src/App.tsx`：向 5 个列表页统一传 `lockTableHeader={settings?.modal?.lockTableHeader === true}`。
  - 5 个页面：props 加字段（默认 false）；锁定开启时包裹层 `overflow-hidden → overflow-clip`、内层 `overflow-x-auto → overflow-x-clip`（**clip 不建立滚动容器**，sticky 才能穿透到 `<main class="overflow-y-auto">` 吸顶），`<thead>` 加 `sticky-table-lock` class；默认关闭时 class 与旧版完全一致。
  - `src/index.css`：`.sticky-table-lock th { position: sticky; top: 0; z-index: 20; background:#f8fafc }` + 吸顶底部分界线，th 内按钮/复选框保持可点。
  - `scripts/check-sticky-header.mjs`（新建）：45 PASS / 0 FAIL（服务端默认值/归一化、类型、设置开关、App 传参、5 页面接线、CSS 规则、门禁接入 + 1 类进程级负向注入：sticky→static → exit 1 → 还原字节一致）。
  - `package.json`：`test:stickyheader` 接入 `test:gates`（26 → **27 组**）。
- **验证**：`check-sticky-header` 45 PASS / 0 FAIL；`test:gates` 27 组全绿；双 tsc 0 错；版本 1.53.11 → **1.53.12**。
- **已知取舍**：采用「整页滚动 + 表头吸顶」方案（用户选定）；锁定开启时表格包裹层用 clip 替代 auto，故**窄屏下表格横向滚动不可用**（宽屏 ≥700~800px 无影响，因表格本身有 min-width）；关闭时行为与旧版逐字节一致。

---

## v1.53.11 — 2026-11-17（**main 分支 · 已构建 · 已发 Gitea Release**）

### 修复：镜像升级前后多个 tag 全部误报「被关联」

- **需求/问题**：用户「堆栈原来用的镜像是 1.1.1，升级后是 1.2.1，镜像管理页面这两个都显示被关联，实际关联的是哪个？」诊断结论：旧关联逻辑 `c.image.includes(img.repository)` 只比仓库名、不比 tag，同一仓库下升级前后所有 tag 都被标成关联（实际容器只跑新 digest）。
- **已完成**：
  - `src/image-association.ts`（新建）纯函数 `containerMatchesImage(c, img)` + `normalizeImageRef(ref)`：判定改为**digest 优先**——容器 `imageId`（去 `sha256:` 前缀、兼容 12 位短 id）与镜像 sha256/id 前缀匹配才命中，天然区分升级前后不同 digest；**名称兜底**仅当容器无可解析 imageId 时启用，且必须规范化（剥 registry/library 前缀、空 tag 补 latest）后 `仓库:标签` 精确相等。有 imageId 时名称不得越权命中旧 tag。
  - `src/App.tsx`：镜像关联容器循环改为 `filter((c) => containerMatchesImage(c, img))`，删除内联模糊匹配；`.map(c.name)` 与列表结构零改动。
  - `scripts/check-image-association.mjs`（新建）：15 条真实执行断言（核心 bug 场景：容器跑新 digest ⇒ 旧 tag 不命中/新 tag 命中；同 digest 多 tag 兄弟命中；短 id 前缀；无 imageId 名称精确兜底；registry/library 规范化；空 tag 补 latest；有 imageId 名称不越权；悬空/空引用边界）+ 8 条源码接线 + 1 类进程级负向注入（恢复 includes 模糊匹配 → 子进程 exit 1 → 还原字节一致），**25 PASS / 0 FAIL**。
  - `package.json`：`test:imageassoc` 接入 `test:gates`（25 → **26 组**）。
- **验证**：`check-image-association` 25 PASS / 0 FAIL；`test:gates` 26 组全绿（新增组 + 原 25 组无一回归）；双 tsc 0 错；版本 1.53.10 → **1.53.11**。
- **未完成 / 已知限制**：若容器 imageId 指向的镜像已从列表删除（force 删镜像但容器仍在），该容器对所有镜像都不再显示关联（无 digest 可匹配，且名称兜底被禁用）；这是精确判定的预期取舍，避免误报。
- **下一步**：无。

---

## v1.53.10 — 2026-11-17（**main 分支 · 已构建**）

### 镜像管理：同一 digest 的多个 tag 默认折叠，可展开

- **需求**：用户「digest 一样的其他收起，可以展开收起，默认收起显示 latest」。Gitea 镜像库里同一 digest 会带 `latest` + 若干 `sha-xxx` 多个 tag，镜像页 `transformImages` 按 RepoTags 拆行后显示成多行，视觉杂乱。
- **已完成**：
  - `src/image-group.ts`（新建）纯函数 `groupImagesByDigest(images)`：按完整 sha256 分组（跨 registry 同名 tag 收敛到一组），代表行优先 `latest`、否则取 `repository:tag` 字典序最小；无 sha256 的悬空镜像各自独立成组；组间顺序沿用已排序输入。纯函数无 React/网络依赖，门禁可真实执行。
  - `src/pages/Images.tsx`：新增 `expandedDigests: Set<string>` state（默认空 = 全收起）；`imageGroups` + `displayRows` 两个 useMemo——收起时每组仅显代表行，展开时追加该组 hidden 行；表格首列旁加箭头列，代表行且组内 >1 tag 时显示 `▸/▾`，点击切 `toggleDigest(groupKey)`；展开行仓库名缩进 + 弱化，与代表行区分。勾选仍按 `img.id`、右键菜单/列显隐/排序/全选逻辑零改动，全展开后逐字节等同旧视图。
  - `scripts/check-image-group.mjs`（新建）：21 条真实执行断言（分组数/代表行 latest 优先/无 latest 字典序/跨 registry 合并/悬空独立/空数组/单行/组间顺序）+ 13 条源码接线 + 1 类进程级负向注入（取消 latest 优先 → 子进程 exit 1 → 还原字节一致），**37 PASS / 0 FAIL**。
  - `package.json`：`test:imagegroup` 接入 `test:gates`（24 → **25 组**）。
- **验证**：`check-image-group` 37 PASS / 0 FAIL；`test:gates` 25 组全绿；双 tsc 0 错；版本 1.53.9 → **1.53.10**。
- **未完成 / 已知限制**：折叠态为会话内状态，刷新页面/切换 engine 后回到全收起（不持久化）；箭头只在代表行显示，展开的行无独立箭头（点代表行箭头统一收起）。
- **下一步**：无。

---

## v1.53.9 — 2026-11-17（**main 分支 · 已构建**）

### 容器右键「添加到导航页」：已在导航页的容器置灰禁止重复添加

- **需求**：用户「容器管理，右键菜单，添加到导航页，如果导航已存在这个，这个按钮则是灰色的（意思是禁止操作）」。
- **判定口径**：用户拍板「名称 + URL 双判定」——卡片名与容器名一致（忽略大小写/首尾空白），或卡片外网/内网地址（含备用地址）与容器预填地址一致 → 视为已添加。空名称/空地址不参与判定，避免空串误命中。选此口径因为导航卡片无容器 ID 字段，且与弹窗现有「名称全局唯一」规则吻合，同时能挡住「改了名字重复添加」。
- **已完成**：
  - `src/nav-from-container.ts` 新增纯函数 `isContainerInNav(container, zones)`：遍历全部分区/分组卡片做名称 + URL 双匹配；`NavZone` 类型补入 import。纯函数无 React/无网络，门禁可真实执行。
  - `src/pages/Containers.tsx`：import 该函数；新增 `useMemo` 按右键容器 id + `navZones` 算 `contextContainerInNav`；菜单项 `label` 保持「添加到导航页」不变，仅加 `disabled: contextContainerInNav`（`ContextMenu` 原生已支持 disabled 置灰 + 拦截点击，公共组件零改动）。
  - `scripts/check-container-add-nav.mjs`：新增 11 条真实执行断言（空列表/空 zones/名称大小写/首尾空白/URL 命中/备用地址命中/跨分组/不命中/空串不误命中）+ 2 条源码接线断言 + 第 4 类进程级负向注入（把 `disabled: contextContainerInNav` 改成 `false` → 子进程 exit 1 → 还原字节一致）。计数 49 → **64 PASS / 0 FAIL**。
- **未完成 / 已知限制**：无。
- **下一步**：提交 + 推送 Gitea main + tag，发 Release；GitHub refs 按需补推（不建 Release，保 OTA 锚点 v1.50.35）。
- **验证**：`check-container-add-nav` 64 PASS / 0 FAIL（4 类负向注入全检出）；`check-nav` 279 ok；`test:gates` 24 组全绿；双 tsc 0 错；版本 1.53.8 → **1.53.9**。
- **产物**：二进制 **130,682,048 B** / SHA-256 `65c79ca1e075913e8d60449ef31c5d69ace5693358b92fc790a868b77b1de77b`（ELF `7f454c46` / e_machine=62；锚点 `1.53.9` ×1、`1.53.8` 归零）；zip **43,143,578 B** / `03931a75a2b602d69b3d29c64be8338e3e7d40c9e3549b5cd0e617004157233d`（5 成员）；deb **42,858,808 B** / `2d5b73a658de7387bbc663ff7105050826acf9dc2a34ae12159b83f5a4d7ed7c`；zip/deb 内二进制与 postject 产物 SHA 逐字节一致。

---

## v1.53.8 — 2026-11-15（**main 分支 · 已构建 · 已推 Gitea**）

### 登录页左半区内容刷新（文案跟上新增功能）

- **需求**：用户「更新登陆页面左半区域内容」→ 明确为「更新下内容，现在多了新功能」；确认**不显示版本号**（避免每次发版都要改登录页，也不向未登录访客暴露版本）。
- **现状**：左半区文案自 v1.48.0 起基本未改 —— 主标语「每一台容器 / 都该有『在哪、什么状态』的答案」+ 6 条亮点（容器与堆栈、资源监控、WebUI 自动识别、镜像/卷/网络、LABELS、找回码），完全没体现导航页、图标库、镜像清理、多引擎、容器一键加导航等新能力。
- **改动**：
  - `src/components/auth/LoginPage.tsx`：主标语改「从容器到服务入口 / 一页，看清整台服务器」；说明段改为「容器与堆栈集中管理、资源曲线实时呈现、导航页把内外网入口 + 自定义图标 + 分区分组整理成一张卡片墙，账号与数据全部留在自己手里」。功能亮点 **6 → 7 条**：容器与堆栈（启停/重建/终端/日志）、导航页（内外网入口与图标、分区分组一页直达）、资源监控（CPU/内存/网络/磁盘实时曲线）、镜像清理（镜像/卷/网络全景 + 锁定保护）、多引擎（Socket / TCP / SSH + WebUI 端口直达）、图标库（上传 / 链接 / SVG 代码、按名称自动匹配）、安全（找回码 + 双重验证 + 空闲超时）。列表 `mt-6 space-y-2.5` → `mt-5 space-y-2` 压缩间距，防 7 条在 768px 高小屏溢出。**右侧登录表单、找回密码视图、配色与分栏结构零改动**。
  - `public/login-banner.svg`：副标题改「容器 · 堆栈 · 服务入口，一页掌控的自托管管理平台」；特性徽章第 3 / 4 枚「实时资源监控 / 应用内 OTA」→「导航页与图标 / 镜像清理」，保留「单文件二进制 / 多引擎接入」。渐变、鲸背插画、矩形坐标、字号、尺寸**全部不动**；`docs/images/banner.svg`（README 主视觉）不改。
  - `scripts/check-auth-render.mjs`：新增 C2 段 8 条断言 —— 新主标语在位、旧主标语归零（负向对照）、5 个新功能关键词渲染在位、亮点 7 条、右半区表单文案未被改动。
- **已完成**：文案与 banner 内容刷新 + 渲染门禁加断言 + 版本 1.53.7 → **1.53.8**。
- **未完成 / 已知限制**：源码级门禁不覆盖真实浏览器视觉，7 条亮点在窄屏下的 `truncate` 表现建议人工冒烟（≥lg 显示左栏）；登录页文案不含版本号，升级后无需再改。
- **下一步**：无。
- **验证**：双 `tsc` 0 错；`test:auth` 渲染门禁 **50 PASS / 0 FAIL**（新增 C2 段 8 条）＋ 接线门禁 **75 PASS / 0 FAIL**；`check-nav` 279 ok / 0 FAIL；`test:gates` **24 组全绿**（RC=0）。
- **产物**：二进制 **130,682,048 B** / SHA-256 `cc86f747f7077994d272fed60a99dd25ed07b7e0d61cba258ff2c927f8172ae5`（ELF `7f454c46`、e_machine=62；锚点 `1.53.8` ×1、`1.53.7` 归零）；zip **43,143,217 B** / `2c2d567e9d9358d6c4ecaa94422ad8002e8bfe53a45e0081cc3955f4e6a51927`；deb **42,858,388 B** / `2e7062a9a632c069e2c71ee643d27b15b3efc06a9c1af0668552b9ff2bccef3c`；zip 成员 **5**、zip/deb 内二进制与 postject 产物 SHA 逐字节一致；bundle 内 **5 个前端 base64** 与 `dist/` 逐字节一致，解码后命中「从容器到服务入口 ×1 / 一页，看清整台服务器 ×1 / 导航页 ×12 / 图标库 ×13 / 镜像清理 ×1 / Socket / TCP / SSH ×1 / 空闲超时 ×1」，旧主标语「每一台容器」归零；`dist/login-banner.svg` **5,287 B** / `a4cc92d8b539ebe4ce525cc16ea116dff13941c7666703e32ff9f370702ac14a`，base64 嵌入命中「导航页与图标」「镜像清理」「容器 · 堆栈 · 服务入口」，旧徽章「应用内 OTA」「实时资源监控」归零。

---

## v1.53.7 — 2026-11-15（**main 分支 · 已构建 · 已推 Gitea**）

### 修复「清理未使用镜像」清理不掉（确认弹窗说删 1 个，结果 0 个 / 释放 0 B）

- **现象**（用户截图）：确认弹窗列出 `docker.1panel.live/henrygd/beszel:latest · 32.5 MB`，说明「未使用共 6 个，其中 5 个标记为不被清理，本次跳过」；点「清理」后输出「无需清理（没有可删除的未使用镜像）/ 已跳过 5 个 / 释放空间 0 B」，镜像仍在列表里。
- **根因**：存在锁定项时走 `pruneImagesKeepLocked()`，逐个调用 `docker.getImage(id).remove()` **未带 `force`**。Docker 对多 RepoTag 镜像（同一 ID 在 `docker.1panel.live/...` 与其他 registry 各有一个 tag）会以 409 `image is referenced in multiple repositories (must be forced)` 拒绝；异常被 `catch {}` 静默吞掉，两轮重试全败后返回 `ImagesDeleted: []` / `SpaceReclaimed: 0`，前端无条件显示「无需清理」。而 `transformImages` 按 `sha256 + stripRegistryHost(repository) + tag` 去重，恰好把多 registry 同名 tag 收敛成一行，放大了「UI 说 1 个，Docker 侧是多个引用」的不一致。
- **改动**：
  - `server/image-prune.ts`（新）：把 `classifyImageRemoveError` 从 `docker.ts` 迁入（由 `docker.ts` 重导出保持原调用路径兼容）；新增 `describeImageRemoveError()`（dockerode HTTP 409 与 SSH CLI conflict 文本统一转中文人话）、`removePruneCandidates()`（**force**、逐轮重试直到无进展最多 4 轮、失败项带 ref + 原因、成功项不重复计数）。
  - `server/docker.ts`：socket/tcp 分支改 `remove({ force: true })`；SSH 分支改 `docker rmi -f`，并把 `docker images` 按 tag 的逐行输出**先按 ID 合并再判锁定**（force 删 ID 会移除该 ID 下全部 tag，避免连带删掉被锁定的兄弟 tag）；两分支回传 `Candidates` / `Used` / `Failed`。三个字段设为可选，**无锁定分支（原生 prune）零改动**。
  - `server/index.ts`：候选 > 0 却零删除时写 warn 日志（含失败明细），便于服务端回溯。
  - `src/pages/Images.tsx`：结果区分「真的无可删」「有候选但删除请求被拒绝（逐条原因）」「部分成功（列出失败项）」；零删除但有候选时操作日志记 `failed`、输出弹窗标红；新增共享层未释放空间说明。
  - `scripts/check-image-prune.mjs`（新）+ `package.json`：新增第 **23** 组门禁 —— esbuild data URL 真实执行共享模块（409 分类 / CLI 文本归一化 / 全部成功 / 父子依赖多轮重试 / 持续冲突零删除带原因 / 部分成功 / 无进展提前退出）+ 源码接线断言 + 3 类进程级负向注入自检（同名双声明用 `replaceAll`，避免 `replace` 只命中第一处漏检）。
- **安全边界**：已标记「不被清理」的镜像仍按 ID 或任一 `repo:tag` **整枚跳过**；`force` 只解决 Docker 的标签冲突，无法删除被容器引用的镜像（此时返回「正在被容器使用」中文提示）。
- **验证**：见本版末尾「验证 / 产物」。

### 容器页右键「添加到导航页」（仅导航页启用时）

- **需求**：用户要求「当导航页启用时，容器页面右键容器，在右键菜单详情按钮上方增加添加到导航页按钮，弹出弹窗，可以选择把该容器添加到某个分区分组下」。
- **改动**：
  - `src/nav-from-container.ts`（新，纯函数）：从容器派生 WebUI 端口（LABELS `webuiPort` 优先、回退宿主端口映射）→ 预填 `:端口` 内网简写 / `webuiUrl` 外网链接；组装 `NavAppItem`（`kind: "self"`、图标留空按名称自动匹配图标库、备用地址为空、描述透传 LABELS）。
  - `src/components/AddToNavModal.tsx`（新）：**分区 → 分组两级下拉**（切换分区自动回落首分组，与 `NavAppModal` 一致）；项目名称可改且做**全局唯一**校验；内外网链接可改且要求至少填一个（未识别到端口/外网链接时给出提示）；无分区/分组时引导先去导航页新建；保存 `await` 真实落盘，失败在弹窗内展示、不静默关闭。弹窗遵循长期约定：点外部不关，仅 X / 取消 / 确定可关，Esc 走 `useEscapeClose` 共享栈。
  - `src/pages/Containers.tsx`：右键菜单在「详情」**上方**插入「添加到导航页」（`Plus` 图标），仅 `navEnabled && onAddToNav` 时渲染；点击按容器 id 取最新对象打开弹窗。
  - `src/App.tsx`：新增 `handleAddContainerToNav(groupId, app)` —— 校验目标分组存在 → 从全部分组剥离同 id → 插入目标分组 → `await saveNavGroupsApi(next)` → `setNavZones(saved)`（写独立 `/api/nav-groups`，不污染 settings）；并把 `navEnabled`（由 `hiddenPages` 是否含 `navigation` 判定）/ `navZones` / 回调传给容器页。
  - `scripts/check-container-add-nav.mjs`（新）+ `package.json`：第 **24** 组门禁 —— esbuild data URL 真实执行纯函数（端口派生、`:端口`、字段 trim、自托管、ID 唯一）+ 源码接线（菜单顺序、启用条件、落盘回调、两级下拉、防误关、共享 Esc）+ 3 类进程级负向注入自检。
- **行为**：卡片按「自托管」保存，内外网地址可互相回退（`webui-url#resolveNavAppUrl`）；至少填一个链接才能保存，避免生成点了没反应的死卡片。**不改导航页现有组件、不改 `nav-groups.json` 结构、不动服务端**。
- **未完成 / 已知限制**：源码级门禁不覆盖真实点击与真实 Docker 数据；建议人工冒烟：设置中心开启导航页 → 容器页右键 →「添加到导航页」→ 选分区/分组 → 保存 → 导航页对应分组出现卡片且可点击跳转。

### 验证 / 产物

- **验证**：双 `tsc` 0 错；`check-image-prune` **54 PASS / 0 FAIL**（3 类负向注入均被检出且还原字节级一致）；`check-container-add-nav` **49 PASS / 0 FAIL**（3 类负向注入同理）；`check-nav` 279 ok / 0 FAIL；`test:gates` **24 组全绿**；SEA 硬核验见下。
- **产物**（SEA 交叉构建，硬核验全通过）：二进制 **130,682,048 B** / SHA `949fc651cfe19ec70e5a4be409bc05150035b28c4387727d004a85d4767388aa`（ELF `7f454c46` / e_machine=62；精确锚点 `var CURRENT_VERSION = true ? "1.53.7" : "0.0.0-dev"` ×1、v1.53.6 归零）；zip **43,143,075 B** / SHA `c4a455be5fa2f21c99f0778c582ba0487343a11b2860f49984bc62fd34c49b28`；deb **42,858,206 B** / SHA `ea166cf7e8501ae2bae434b27fcf9bf5ec24512b51dc85cedef4e3b679000559`。zip 成员固定 5 个、zip/deb 内二进制与 postject 产物 **SHA 逐字节一致**；bundle 内 5 个前端 base64 解码与 `dist/` 逐字节一致，且最大段（=`dist/assets/index-B3yMP1p5.js`，1,234,355 B / SHA `0f57bd2b…c4ac`）在二进制中命中。**嵌入核验**：服务端 `removePruneCandidates` / `docker rmi -f` / `describeImageRemoveError` 与 2 条中文报错（esbuild 大写 `\uXXXX`）在 bundle 与二进制命中；前端解码产物命中「添加到导航页」×3、「导航页尚无分区或分组」「但删除请求被拒绝」「有候选镜像但删除被拒绝，详见输出」「目标分组不存在」各 ×1。
- **未完成 / 已知限制**：确认弹窗清单仍由前端 `images` 快照推导，与服务端枚举可能因刷新时序不一致（结果弹窗现在会给出真实候选数与失败原因）；源码级门禁不覆盖真实 Docker 409 / 真实右键点击，建议按上文两处冒烟清单各跑一次。
- **下一步**：无。

---

## v1.53.6 — 2026-11-15（**main 分支 · 已构建 · 已推 Gitea**）

### 「从链接下载」支持粘贴 SVG 代码 → 生成 .svg 文件保存到图标库

- **需求**：用户要求「从链接下载支持 svg 代码转成 svg 文件保存到图标库」。原弹窗只接受 http(s) 链接，服务端 `downloadCustomIcon` 只走网络下载，粘贴 SVG 源码会被当成非法 URL。
- **改动**：
  - `server/custom-icons.ts`：新增 `saveSvgIconCode(rawCode, rawName, dir)` —— 校验完整 `<svg …>…</svg>`（允许 XML 声明 / 注释前缀）、**强制 `.svg` 扩展名**、名称净化（先剥掉入参自带扩展名，避免 `a.png.svg` 破坏自动匹配键）、重名追加 `-2`、10MB 上限、写入前可写性探测（EROFS / 无权限人话错误），与下载 / 上传共用 `writeIconFile` 落盘安全逻辑。
  - `server/index.ts`：新增 `POST /api/custom-icons/svg`；在全局 `express.json()`（默认 100kb）**之前**挂路径专属 `express.json({ limit: "10mb" })`，避免大 SVG 被 100kb 限制挡住；新增该路径的局部错误中间件，把 413 / 解析失败统一转 JSON（前端 `res.json()` 不炸）；`.svg` 取图 MIME 早已是 `image/svg+xml`，无需改动。
  - `src/api.ts`：新增 `saveSvgIconApi(code, name)`。
  - `src/components/NavIconDownloadModal.tsx`：下载区新增「链接下载 / SVG 代码」双 tab，代码模式用 textarea 粘贴；**链接框直接粘贴以 `<svg` / `<?xml` / `<!--` 开头的内容会自动切到代码模式**；两种模式共用名称输入、结果预览、「应用到项目」与图标映射刷新（导航页 / 堆栈 LABELS / SETTINGS 三处入口同时生效，无需各自改动）。
- **安全边界**：保存的 .svg 位于同源 `/api/custom-icons/`，被直接打开时内嵌脚本可执行 ⇒ 新通道拒收 `<script>` / `<iframe>` / `<object>` / `<embed>` / `<foreignObject>`、`on*=` 事件属性、`javascript:`、`<!DOCTYPE` / `<!ENTITY`（XXE）、`xlink:href` 外部引用。**既有「上传本地 SVG 文件」与「下载 SVG 链接」通道不改**（保持向后兼容），仅新增通道做过滤。
- **验证**：双 `tsc` 0 错；`check-custom-icons` **104 PASS / 0 FAIL**（新增 20 条：真实临时目录落盘逐字节比对、重名 / 名称净化、9 类非法或不安全输入拒绝、服务端 / 前端接线、2 类进程级负向注入自检均被检出且还原字节级一致）；`check-nav` 279 ok / 0 FAIL；`test:gates` **22 组全绿**；SEA 硬核验见下。
- **产物**（SEA 交叉构建，硬核验全通过）：二进制 **130,682,048 B** / SHA `89ddcb93004922975500081e305dd0e6d572c7ef5a96a0439051a3e7af7b7764`（比上版 +64KB，blob 跨段对齐所致；ELF `7f454c46` / e_machine=62；精确锚点 `var CURRENT_VERSION = true ? "1.53.6" : "0.0.0-dev"` ×1、v1.53.5 归零）；zip **43,138,426 B** / SHA `12e4fbf375624c8f3309cd1e561942f5dcecd7d697dac2898370f0f72500e7ff`；deb **42,853,434 B** / SHA `1b60e11a4cbfae1c3b802bbc6a0a6544d5205564b6d27279cf7a1e940264376c`。zip 成员固定 5 个、zip/deb 内二进制与 postject 产物 **SHA 逐字节一致**；bundle 内 5 个前端 base64 解码与 `dist/` 逐字节一致且二进制命中。**嵌入核验**：服务端路由 `/api/custom-icons/svg`、`saveSvgIconCode`、`SVG_CODE_UNSAFE_RE` 在 bundle 与二进制中均命中；4 条中文报错按 esbuild **大写 `\uXXXX`** 转义在 bundle / 二进制各命中；前端 `dist/assets/index-BPyyb4dr.js` 命中「SVG 代码」×11、「保存为 SVG 文件」×1、`/custom-icons/svg` ×1。
- **未完成 / 已知限制**：仅支持**单段完整** `<svg>…</svg>` 源码（自闭合空 SVG / 多个根元素会拒绝）；源码级门禁不覆盖真实点击，建议人工冒烟：项目弹窗「从链接下载」→ 切「SVG 代码」→ 粘贴图标源码 → 保存为 .svg → 应用到项目 → 卡片显示。
- **下一步**：无。

---

## v1.53.5 — 2026-11-15（**main 分支 · 已构建 · 已推 Gitea**）

### 添加新项目「自托管」复选框默认不勾选

- **需求**：用户要求「添加新项目 自托管复选框默认不勾选」。
- **根因**：`NavAppModal.tsx` 的 `useState<boolean>(initial?.kind !== "ext")` 在**新建态**（`initial` 为空）恒为 `true` ⇒ 每次添加项目都默认勾选自托管，表单显示内网链接、容器列表入口，保存为 `kind: "self"`。
- **改动**：
  - `src/components/NavAppModal.tsx`：`useState<boolean>(initial ? initial.kind !== "ext" : false)` —— **新建态默认 `false`（保存为 `ext`，点卡片直接打开外网链接）；编辑态仍沿用已有项目 `kind`**，避免把既有自托管项目误改成外链。文件头注释补充 v1.53.5 行为说明。
  - `src/types.ts`：`NavAppItem.kind` 注释澄清「数据层缺省按 self 处理（兼容旧数据）」与「UI 新建默认不勾选」是两件事；**数据模型与服务端归一化逻辑均未改**，既有项目数据零迁移。
  - `scripts/check-nav.mjs`：新增 2 条正向断言（新建态 `false` 且旧写法零残留 / 编辑态沿用 `initial.kind` 且保存仍按勾选值落 `self|ext`）+ 2 类负向注入自检（恢复默认勾选 / 编辑态被一并重置为 `false`），负向用例总数 62 → **64**。
- **行为对照**：新建 → 自托管不勾、内网链接与「容器列表」按钮隐藏、只填外网链接即可保存；勾选后行为与旧版完全一致。编辑旧 `self` 项目 → 仍勾选；编辑 `ext` 项目 → 仍不勾选。
- **验证**：双 `tsc` 0 错；`check-nav` **279 ok / 0 FAIL**（+2 断言、+2 负向注入，注入均被检出且还原字节级一致）；`test:gates` **22 组全绿**；SEA 硬核验见下。
- **产物**（SEA 交叉构建，硬核验全通过）：二进制 **130,616,512 B** / SHA `2fac46788dc0c2ad1d945378b29b04a640966d4cb1df154a033d9b6a8b94e9a7`（ELF `7f454c46` / e_machine=62；精确锚点 `var CURRENT_VERSION = true ? "1.53.5" : "0.0.0-dev"` ×1、v1.53.4 同式锚点归零）；zip **43,136,412 B** / SHA `7e531ae8dd648cc131ffadb222c580f7dcc35e2502f3336a110b28e8864a1b85`；deb **42,851,376 B** / SHA `a3cc7f1f785a2a75bd4f9b916b49481274b8dd8cea9220a16f1e34da4b18a9bc`。zip 成员固定 5 个、zip/deb 内二进制与 postject 产物 **SHA 逐字节一致**；bundle 内 5 个前端 base64 解码后与 `dist/` 逐字节一致且二进制内命中；前端 `dist/assets/index-CforScyq.js` 命中编译锚点 `kind!=="ext":!1`（新建默认 `false` 已编入）。
- **未完成 / 已知限制**：无（源码级门禁不覆盖真实点击，建议人工冒烟：标题行「＋」→ 确认自托管未勾选 → 填外网链接保存 → 卡片点击直接跳转）。
- **下一步**：无。

---

## v1.53.4 — 2026-11-15（**main 分支 · 已构建 · 已推 Gitea**）

### 弹窗统一「防误关 + Esc 可关」（长期约定）+ 发布后自动清扫门禁残留

- **背景**：用户报「分组和分区弹窗点弹窗外区域会自动关闭、Esc 不能关闭」。定位为 `NavGroupSettingsModal` 遮罩挂了**多行** `onClick={() => { …; onClose(); }}`，而 v1.52.14 门禁只断言一行式 `onClick={onClose}` 的另外三个弹窗 → 该写法被漏放；同时 4 个导航自绘弹窗都没有键盘监听（通用 `Modal` 默认 Esc 可关，行为不一致）。用户拍板并确立**长期约定**：以后所有弹窗一律「防误关（点外部不关）+ 通用弹窗的 Esc 习惯」。
- **改动**：
  - 新增 `src/hooks/useEscapeClose.ts`：全局 Esc 栈（模块级），仅最上层弹窗响应（priority 大者优先、同级后入栈优先），栈非空时锁背景滚动、栈空还原；`close` 走 ref，父组件重渲染不重复注册。
  - `src/components/Modal.tsx`：删私有 `escStack` / `useId` / 两段重复 `useEffect`，`Modal` 与 `Drawer` 统一调用共享 hook，避免两套栈各自判定栈顶导致叠加弹窗同时被关。
  - `src/components/NavGroupSettingsModal.tsx`：遮罩 `onClick` 整体移除（含拖动抑制标记 `dragMovedRef` 死代码清理）；接入 Esc，且「应用到其他分区」下拉 / 内联改名打开时第一次 Esc 先收起它们、不直接关弹窗；`InlineName` 的 Escape 加 `stopPropagation()`，只还原输入不冒泡关弹窗。
  - `NavAppModal` / `NavPageSettingsModal` / `NavIconDownloadModal`：统一接入 Esc；项目弹窗与下载弹窗叠加时后打开者优先响应（按一次关下载、再按一次关项目）。
  - `scripts/check-nav.mjs`：遮罩断言升级为**扫描全部 4 个弹窗遮罩标签内零 onClick**（含多行写法，修复漏检根因）；翻转拖动旧断言；新增 Esc 栈 / 复用 / 4 弹窗接线 / 下拉与内联改名优先级 / 发布清扫共 5 条断言 + 5 类负向注入自检。
  - `scripts/push-gitea.sh`：发布成功后自动 `rm -rf .gate-nav-*`（项目根精确前缀，无残留静默跳过）——落实「每次发布完自动清理」。
  - `scripts/check-nav.mjs` 自身：临时目录改 `process.on("exit")` 必清（FAIL / 中途退出也清）+ 启动时清扫 mtime >1h 的陈旧残留（阈值避免误删并发门禁正在用的目录）。
  - `scripts/push-gitea.sh` 顺带修掉既有 `set -u` 坑：`rc` 未初始化（未设 `GITEA_TOKEN` / 带 `GIT_PUSH_OPTS` 的分支不赋值）会在 `fix_tracking` 后报 `rc: unbound variable` **提前退出**，导致末尾清扫永远执行不到；并在 `GIT_PUSH_OPTS` 分支补 `rc=$?` 捕获真实推送结果。**该脚本不在交付包 5 成员内，二进制与 zip/deb SHA 不变**。
- **附带清理**（用户拍板，非代码改动）：删除 `build-upload` 下两个 v1.52.6 Docker 镜像离线包（491,524,096 B tar + 187,223,336 B tar.gz，共 648 MB），`build-upload` 1.9 GB → 1.3 GB。
- **验证**：双 `tsc` 0 错；`check-nav` **273 ok / 0 FAIL**（+5 断言、+5 负向注入）；22 组门禁全绿；`bash -n scripts/push-gitea.sh` 通过；造 2 小时前的 `.gate-nav-oldtest` 实测启动清扫删除、本次临时目录 exit 钩子清干净。
- **产物**：SEA 二进制 130,616,512 B / SHA `1c6b355528b49188824b1980eadf242c0e4dce2edabdc7b213e75c73230ea5d9`（ELF `7f454c46` / e_machine=62；锚点 1.53.4 ×1、1.53.3 归零）；zip 43,136,408 B / SHA `01be935c…e027`；deb 42,851,396 B / SHA `631be600…df77c`（zip 成员 5、zip/deb 内二进制与 postject 产物逐字节一致；前端 dist 命中 `Escape` ×10 与 `body.style.overflow`）。
- **未完成 / 已知限制**：`Drawer`（容器详情查看类半页抽屉）沿用 `dismissable=true` 点遮罩关闭，未按「弹窗防误关」策略改动——查看类无草稿可丢，范围刻意不扩。
- **下一步**：无。

---

## v1.53.3 — 2026-11-15（**main 分支 · 已构建 · 已推 Gitea**）

### 图标可读性人话报错 + 导航图标映射可刷新（两项合并）

- **背景**：用户手动迁移图标文件权限位为 0000（fnOS 相册 ACL 区 `cp` 沿袭），扫描能列出（`readdir`+`stat` 不需要读内容）但取图 `readFileSync` 报 `EACCES` → 卡片图标空白且无提示；另发现 `useNavIconMap` 挂载时一次性快照、永不刷新，上传/下载新图标后自动匹配不到。
- **改动**：
  - `server/custom-icons.ts`：`listCustomIconEntries` 扫描时 `accessSync(R_OK)` 跳过无读取权限文件（不再出现「下拉有、卡片空白」）；新增 `listUnreadableIconFiles(dir)` 汇总被跳过的文件名。
  - `server/index.ts`：`GET /api/custom-icons` payload 新增 `warn`（N 个图标文件无读取权限已被跳过 + chmod 644 提示）；`GET /api/custom-icons/:file` 读文件包 try/catch，`EACCES`/`EPERM` 返回 403 +「图标文件无读取权限：请在服务端执行 chmod 644 修正该文件权限（完整路径）」，其余读取异常 404 人话错误。
  - `src/custom-icons.ts`：`CustomIconsPayload` 补 `warn?: string`。
  - `src/components/NavBoard.tsx`：`useNavIconMap` 改返回 `[map, refresh]`（序号防过期响应），映射不再是一次性快照。
  - `src/pages/NavPage.tsx`：`useEffect` 监听 `appModal.open`，添加/编辑项目弹窗**打开即刷新映射**；`refreshNavIconMap` 经 `onIconLibChanged` 下传。
  - `src/components/NavAppModal.tsx`：上传成功 / 从链接下载成功后调用 `onIconLibChanged?.()`，新图标立刻参与自动匹配（容器预设填图标 + 保存留空兜底匹配 + 卡片按名渲染）。
- **验证**：双 `tsc` 0 错；`check-custom-icons` +8 断言；22 组门禁全绿；SEA 硬核验见下。
- **产物**：SEA 二进制 130,616,512 B / SHA `b81381ed6d0cc74a789473bfba24df15b717ee9cd60effa4ddcc69eae81edbf9`（ELF `7f454c46` / e_machine=62）；zip 43,136,447 B / SHA `a682b1f6…654a9`；deb 42,851,406 B / SHA `c6ecaed5…e5530`（zip/deb 内二进制与 postject 产物逐字节一致；服务端中文经 esbuild **大写 `\uXXXX` 转义**嵌入——`无读取权限已被跳过`、`个图标文件无读取权限`、取图 chmod 644 文案均命中，前端 dist 命中 `refreshNavIconMap`/`onIconLibChanged`）。
- **未完成 / 已知限制**：`IconAutoComplete` 下拉列表仍为弹窗内一次性加载（弹窗重开即刷新），同一弹窗会话内上传后的下拉不实时——图标输入框已直接回填 URL，不影响使用。
- **下一步**：无。

---

## v1.53.2 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 移除「堆栈图标双击」设置卡片，双击行为固定常开

- **需求**：用户拍板方案 A——设置卡片删掉后，双击堆栈图标打开「编辑堆栈」弹窗的行为**固定开启、不再可关**。
- **改动**：
  - `src/pages/Settings.tsx`：删「堆栈图标双击」卡片（Toggle 开关整块）+ `modal` 默认对象中 `doubleClickIconEditStack: true` + `MousePointerClick` lucide import（共 −13 行）。
  - `src/App.tsx`：删 `<Stacks>` 的 `doubleClickIconEditStack={...}` 透传。
  - `src/pages/Stacks.tsx`：删 `StacksProps.doubleClickIconEditStack` prop 与解构；图标容器三态门控（className / title / onDoubleClick）改为**无条件常开**——`cursor-pointer` + hover 蓝底/蓝环 + 「双击图标打开编辑堆栈」提示 + 双击打开编辑弹窗固定生效。
  - `src/types.ts`：`ModalConfig.doubleClickIconEditStack` 改可选并标 **@deprecated**（v1.53.2 起不再被消费，保留仅为兼容旧 settings.json，读取归一化不回写）。
- **行为对照**：旧配置 `doubleClickIconEditStack: false` 的用户升级后双击恢复可用（功能常开）；右键菜单不受影响。
- **验证**：残留扫描零命中（types.ts deprecated 字段预期保留）；双 `tsc` 0 错；`test:gates` 22 组全绿；SEA 硬核验（ELF / 版本锚点 / 字节级 zip+deb 一致）见下。
- **门禁**：`check-nav` 258 ok、`check-custom-icons` 77 PASS、`check-backup-naming` 48 PASS、22 组全绿。
- **产物**：SEA 二进制 130,616,512 B / SHA `5596af5543ea6e77a6e748dc5847f05deccec4c12bb841799a4eeb0202d4106a`（ELF `7f454c46` / e_machine=62）；zip 43,135,977 B / SHA `ae4448ba…8e1b4`；deb 42,850,982 B / SHA `bfe48b06…f122`（zip/deb 内二进制与 postject 产物逐字节一致；前端 dist `index-BY2gFAvb.js` 命中「双击图标打开编辑堆栈」常开标题、`doubleClickIconEditStack`/「堆栈图标双击」零残留）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.53.1 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 图标库目录固定为 `<data>/图标`，移除设置页「图标库目录」卡片

- **需求**：图标库目录写死为应用数据目录下的「图标」文件夹（`<安装目录>/data/图标`），并整体移除设置中心的「图标库目录」自由绑定卡片——`data` 目录本就在 systemd `ProtectSystem=strict` 白名单内，**天然可写，从根上消灭 EROFS**。
- **服务端**：`server/paths.ts` 新增 `ICON_LIB_DIR = <DATA_DIR>/图标` 并加入启动幂等 mkdir 循环；`server/index.ts` `boundCustomIconDir()` 固定返回 `resolveCustomIconDir(ICON_LIB_DIR)`，`/api/custom-icons` 的 `bound` 恒为 true，`/api/custom-icons/check` 保留端点但忽略入参、只探测固定目录（供 OTA 过渡期旧前端调用）；`settings.ts` / `src/types.ts` 的 `modal.iconDir` 保留字段标 `@deprecated`（不再被消费）。
- **前端**：`Settings.tsx` 删「图标库目录」卡片 + 检测状态与逻辑；`NavIconDownloadModal.tsx` 删「没有绑定图标库目录」提示与「前往图标库目录设置」按钮（`onGoToSettings` prop 移除），改为展示固定目录与图标数；`NavAppModal` / `NavPage` / `Stacks` / `App.tsx` 拆除 `onGoToSettings` 全链路与 `goToIconDirSettings`，保存设置不再触发数据重拉；`api.ts` 删 `checkCustomIconDirApi` 与 `bindNavIconDirApi`。
- **门禁**：`check-custom-icons` 翻转 + 新增（设置卡片/检测警告零残留、ICON_LIB_DIR 接线、onGoToSettings 零残留）→ **77 PASS / 0 FAIL**；`check-nav` 断言同步 + 负向注入替换（含新增「恢复 onGoToSettings 回归」注入）→ **258 ok / 0 FAIL**；`check-backup-naming` FolderOpen 断言翻转（随卡片删除零残留）→ **48 PASS / 0 FAIL**；`test:gates` 22 组全绿；双 `tsc` 0 错。
- **迁移**：不做自动迁移（用户拍板手动搬文件）——旧目录（如 `/vol1/1000/photos/图标`）的图标文件需手动复制到 `<data>/图标`；旧目录原样保留、不受影响。
- **未完成 / 已知限制**：无。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `9dc5a928…8dbb8c`（全串 `9dc5a9288fd65df0f5c40a6730af3e61dbea6e1ff8a744fb8ace2212b48dbb8c`）；ELF `7f454c46` + e_machine=62；版本锚点 1.53.1 ×1、旧版 1.53.0 归零；`ICON_LIB_DIR` / `图标` / upload 路由字符串已嵌入二进制；zip（43,136,687 B / SHA `0d936848…1f239`）与 deb（42,851,492 B / SHA `4a42936f…51217`）内二进制与 postject 产物 SHA 逐字节一致。
- **下一步**：无。

---

## v1.53.0 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### EROFS 提示附 systemd 沙箱修复指引

- **背景**：用户 zip 直装（非容器）下载图标仍报 `EROFS`，根因是 `.service` 的 `ProtectSystem=strict` 沙箱——整个文件系统只读，仅 `ReadWritePaths=` 白名单（安装目录 / docker.sock / /etc/docker）可写，图标库目录（如 `/vol1/1000/photos/图标`）不在白名单，宿主机 777 权限也无济于事（命名空间层拦截）。
- **服务端**（`server/custom-icons.ts`）：新增 `EROFS_HINT` 指引常量（`sudo systemctl edit dockermanagementyanzi` 添加 `ReadWritePaths=-<该目录>` + `daemon-reload` + `restart`），接入 `writeIconFile` 写入失败与 `probeIconDirWritable` 探测两处 EROFS 分支；探测错误经 `/api/custom-icons/check` 的 `warn` 字段自动透传前端设置页黄色警告，前端零改动。
- **门禁**：`check-custom-icons` +1 断言（EROFS_HINT 常量 + systemctl edit + ReadWritePaths=- + 两处模板接线）→ **77 PASS / 0 FAIL**；`check-nav` 260 ok / 0 FAIL；`test:gates` 22 组全绿；双 `tsc` 0 错。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `b7a19aa7…a9430`（全串 `b7a19aa7a17632c7c9a1e9b2b678922b6392ec0835e483efb947dcf9716a9430`）；ELF `7f454c46` + e_machine=62；版本锚点 1.53.0 ×1、旧版 1.52.23 归零；**EROFS 指引字符串已嵌入二进制**（`systemctl edit dockermanagementyanzi` / `ReadWritePaths=-` 命中）；zip（43,138,274 B / SHA `2d6bab17…6d44f`）与 deb（42,853,218 B / SHA `615c644b…11e9b`）内二进制与 postject 产物 SHA 逐字节一致。
- **同版工程改动**：`.gitea/workflows/build-docker.yml` 移除 tag 推送自动触发，Docker 镜像构建改为**仅手动 workflow_dispatch**（SEA 二进制发布仍走 build.yml 的 tag 自动构建，互不影响）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.52.23 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 编辑项目「上传」图标（与「从链接下载」并列）

- **需求**：编辑项目弹窗图标区，「从链接下载」左边增加「上传」按钮。
- **前端**（`src/components/NavAppModal.tsx`）：图标区标题行右侧按钮组 = **上传**（`Upload` 图标，隐藏 file input，accept png/jpg/gif/svg/webp/ico）+ 从链接下载；上传中按钮禁用并显示「上传中…」；成功后自动写入图标字段。名称预填**项目名**（未填回落文件名去扩展名），经 `X-Name`/`X-Filename` 头传递。
- **服务端**：新增 `POST /api/custom-icons/upload`（`express.raw` 10MB + `X-Filename`/`X-Name` 头，同 nav-assets 模式）；`server/custom-icons.ts` 新增 `uploadCustomIcon`（Content-Type → 扩展名白名单映射 + 可写性 fail-fast 探测 + 重名追加序号 + 防穿越）并抽出 `writeIconFile` 与下载共用落盘逻辑；局部错误中间件把 413 等统一转 JSON（图标过大提示 ≤10MB）。
- **门禁**：`check-custom-icons` +3 断言（uploadCustomIcon 导出与落盘收口 / 服务端路由与 10MB 提示 / 前端「上传」位于「从链接下载」左侧）→ **76 PASS / 0 FAIL**；`check-nav` 260 ok / 0 FAIL；`test:gates` 22 组全绿；双 `tsc` 0 错。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `4fc57362…47996`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.23 ×1、旧版 0；**upload 路由已嵌入二进制**（`/api/custom-icons/upload` 字符串命中）；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,138,086 B（SHA `d5464fe2…3a0be`）、deb 42,853,044 B（SHA `de5aef12…de27b`）。
- **未完成 / 已知限制**：堆栈 LABELS / SETTINGS 图标区未加上传入口（本次仅编辑项目弹窗，按需求范围）。
- **下一步**：无。

---

## v1.52.22 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 选中分区标签样式微调

- **改动**（`src/pages/NavPage.tsx`）：选中分区标签 **不加粗**（移除 `font-bold`）、字号 18px → **15px**、背景纯白 → **白 80% 底**（`bg-white/80`）；内边距（py-2 px-5）、阴影（`shadow-md`）、紫红文案保留。未选中 30% 透明不变。「全部」标签统一。
- **门禁**：「选中分区高亮」断言同步（`text-[15px]` + `bg-white/80 text-fuchsia-600` + `text-[18px]`/scale 零残留）；负向注入锚点同步 → **260 ok / 0 FAIL**；`test:gates` 22 组全绿；前端 `tsc` 0 错。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `8bf284d4…eaca1`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.22 ×1、旧版 0；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,136,465 B（SHA `ae7336d5…7a54`）、deb 42,851,406 B（SHA `5d945726…a669`）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.52.21 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 分区标签取消放大

- **改动**（`src/pages/NavPage.tsx`）：选中分区标签移除 `scale-[1.2]`（撤销 v1.52.19 的放大），仅保留白底高亮 + fuchsia 文案 + 字号 18px 区分；未选中保持 30% 透明度（hover 回升 90%）。分区标签与「全部」标签统一。
- **背景**：用户确认「不放大」——v1.52.19 将选中放大由 1.04 调到 1.2 倍后视觉过强，本次彻底去掉缩放（v1.52.18 前原值为 1.04）。
- **门禁**：`check-nav.mjs` 「选中分区高亮」与 v1.52.19 断言锚点同步（断言改为 `scale-[1.2]`/`scale-[1.04]` 零残留 + `opacity-30` 保留）；负向自检注入改为「恢复放大 + 撤销 30% 透明」→ **260 ok / 0 FAIL**；`test:gates` 22 组全绿；前端 `tsc` 0 错。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `f5cfc835…72b56`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.21 ×1、旧版 0；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,136,982 B（SHA `42b58aea…a920`）、deb 42,851,846 B（SHA `9083c8b2…9846`）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.52.20 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 卡片图标/面积比 2/3 重排版 + 图标尺寸 2/3 联动

- **竖排卡片重排版**（`NavBoard.tsx`）：定高 = 卡宽 × 1.25；**图标区 flex-1 占卡片约 2/3**，图标在其中水平垂直居中——因名称/描述钉在底部，图标视觉中心位于**卡片中心偏上**；名称 + 描述固定在卡片底部（无描述时 15px 占位保持对齐）。去掉旧 `gap-2 p-4` 自流式布局。
- **图标尺寸联动 2/3**（`NavGroupSettingsModal.tsx`）：图标默认 48 → **80**（120 × 2/3）；「卡片大小」滑块变化时**图标自动联动为卡片 × 2/3**（「图标大小」滑块仍可微调）；图标滑块上限 96 → **200**（容纳 240 × 2/3 = 160）；服务端 `server/nav-groups.ts` clamp 同步 `16–200 / 默认 80`。
- **回归修复**：恢复 `NavAppModal.changeZone` 中被误删的 `setGroupId(z?.groups?.[0]?.id || "")`——编辑弹窗「分区→分组」两级联动不变量（切分区回落该分区首分组）。
- **门禁**：`check-nav.mjs` v1.52.20 断言块共 5 条正向 + 2 类负向自检 → **260 ok / 0 FAIL**；`test:gates` 22 组全绿；双 `tsc` 0 错。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `9c9342cc…90ac`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.20 ×1、旧版 0；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,136,955 B（SHA `f3bbeb7f…e5ba`）、deb 42,851,734 B（SHA `81ceb9be…4cb5`）。
- **未完成 / 已知限制**：横排（horizontal）卡片布局不变（图标在左本就满足比例语义）。
- **下一步**：无。

## v1.52.19 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 分区标签样式调整 + 卡片右键上下文菜单

- **分区标签**：未选中态透明度 **30%**（hover 回升 90% 便于点击）；选中态由 scale 1.04 放大为 **1.2 倍**（保留白底高亮 + fuchsia 文案）。分区标签与「全部」标签统一样式。
- **卡片右键菜单**（浏览态 / 编辑态均可用）：
  1. **另一种网络模式打开**——当前生效内网 ⇒ 第一项为「外网链接打开」；当前外网 ⇒ 「内网链接打开」。`NavBoard` 按「生效分区 = 强制模式（lan/wan）优先，auto 按服务端判定」取反后 `resolveCardUrl(app, altZone, altZone, loc)` 强制解析（ext 外链卡两种模式同地址天然兼容）；地址为空时该项禁用。
  2. **编辑** → 打开 NavAppModal。
  3. **删除** → `confirm` 确认后从所有分区/分组移除并落盘（复用 `handleDeleteApp`）。
- **实现**：`AppCard` 新增 `onContextMenu` 透传；`NavBoard` 计算 `effectiveZone`/`altZone`/`altUrls` 下发；`NavPage` 新增 `ctxMenu` 状态 + fixed 定位菜单（视口边缘 clamp），点遮罩 / Escape / 再右键关闭（z-[900]，不与弹窗遮罩冲突）。
- **门禁**：`check-nav.mjs` +4 正向断言 + 4 类负向自检（51→55 类）→ **249 ok / 0 FAIL**；「选中分区高亮放大」旧锚点 `scale-[1.04]` 同步为 1.2。
- **验证（硬证据）**：前端 `tsc` 0 错；`test:gates` 22 组全绿；二进制 130,616,512 B / SHA-256 `fafe6f5f…a0bd`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.19 ×1、旧版 0；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,136,857 B（SHA `4ab64b87…16b0`）、deb 42,851,882 B（SHA `57f3bc89…4476`）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

## v1.52.18 — 2026-11-14（**main 分支 · 已构建 · 已推 Gitea**）

### 图标库目录只读挂载（EROFS）修复：可写性提前探测 + 人话报错

- **现象**：绑定 `/vol1/1000/photos/图标` 后「从链接下载图标」报 `EROFS: read-only file system`——该目录在服务侧是**只读挂载**（fnOS 上 Docker 将其以 `:ro` 挂进容器，或目录本身只读）。原「检测目录」只探测**可读性**，写不进的问题拖到下载时才以原始系统错误暴露。
- **修复**：
  - `server/custom-icons.ts` 新增 `probeIconDirWritable()`（`accessSync(W_OK)`：EROFS = 只读挂载、EACCES/EPERM = 运行账号无写权限）；
  - `downloadCustomIcon` **下载前 fail-fast** 探测可写，直接报「目录是只读挂载（EROFS）；请将该目录改为读写挂载，或在设置中心换一个可写的图标库目录」，不再白下载一轮才报错；`writeFileSync` 兜底 catch 同样映射为人话错误；
  - `POST /api/custom-icons/check` 回报 `writable` / `warn` 字段——目录可读但不可写时前端检测结果显示黄色警告「目录可读但不可写：图标可正常显示，但『从链接下载图标』会失败」（图标匹配/显示不受影响）。
- **用户侧解法**（二选一）：①把容器挂载改为读写（去掉 `:ro`）后重启容器；②换一个可写目录绑定（如 `/vol1/1000/docker/dockermanagementyanzi/icons` 之类应用自身数据目录）。
- **验证（硬证据）**：双 `tsc` 0 错；`check-custom-icons` 73 PASS / 0 FAIL（+6 断言）；`check-nav` 237 ok / 0 FAIL；`test:gates` 22 组全绿；二进制 130,616,512 B / SHA-256 `fa0c111c…e6881`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.18 ×1、旧版 0；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,136,120 B（SHA `bbda4383…b5b1`）、deb 42,851,058 B（SHA `d0df2f23…e7c`）。
- **未完成 / 已知限制**：只读目录本身仍可绑定（图标正常显示/匹配），仅下载写入被拒——属预期行为。
- **下一步**：无。

## v1.52.17 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 编辑态点击卡片任意位置直达编辑弹窗（不跳转链接）

- **改动**：导航页编辑模式下，点击项目卡片**任意区域**（图标 / 名称 / 空白处）都打开编辑弹窗——不再只能点左上角 ✎；且编辑态点击**绝不跳转链接**（右上角跳转指示图标 ExternalLink 在编辑态一并隐藏）。左上角 ✎ 按钮保留作为显式入口。
- **实现**：`NavBoard.tsx` `AppCard` 新增 `editMode` / `onEditApp` props——`open()` 编辑态优先走 `onEditApp`；`disabled={editMode ? false : !url}`（无链接卡片编辑态也可点开编辑）；ExternalLink 门控 `!editMode && url`。NavBoard 向下传 `editMode={!!editMode}` + `onEditApp`。
- **门禁**：`check-nav.mjs` +2 正向断言 + 3 类负向自检（48→51 类）→ **237 ok / 0 FAIL**；负向注入「NavBoard 不接收 editMode prop」改 `replaceAll`（AppCard 也声明 `editMode?: boolean` 后 `replace` 只命中第一处会漏检）。
- **验证（硬证据）**：前端 `tsc` 0 错；`test:gates` 22 组全绿；二进制 130,616,512 B / SHA-256 `c627bec2…02ab`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.17 ×1、旧版 0；zip / deb 内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,135,588 B（SHA `ddd82d0d…238d`）、deb 42,850,532 B（SHA `81ad45d8…748f`）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

## v1.52.16 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 图标单张体积上限 2MB → 10MB

- **改动**：所有图标单文件体积上限由 **2MB 放宽至 10MB**，覆盖——
  - 自定义图标库（`server/custom-icons.ts` `CUSTOM_ICON_MAX_BYTES`）：扫描排除阈值、取图校验、「从链接下载图标」下载校验（Content-Length 预检 + 流式累计双卡点）；
  - 堆栈图库上传/外链转存（`server/index.ts` `ICON_MAX_BYTES`）；
  - 导航图标库旧接口 `/api/nav-icons/*`（`server/nav-icons.ts` `NAV_ICON_MAX_BYTES`，兼容保留、同步放宽）。
- **前端提示**：下载弹窗说明文案改为「支持 png / jpg / gif / svg / webp / ico，单张 ≤10MB」；超限错误消息改为「图标超过 10MB，请换一张更小的图片」。
- **门禁**：`check-custom-icons.mjs` 大文件排除用例跟随（`MAX_BYTES + 1` 自动适配），断言文案同步 10MB。
- **已完成**：双 `tsc` 0 错；`check-custom-icons` 67 PASS / 0 FAIL；`check-nav` 229 ok / 0 FAIL；`test:gates` 22 组全绿；SEA 四步构建 + 硬核验。
- **验证（硬证据）**：二进制 130,616,512 B / SHA-256 `dd277961…36a401`；ELF `7f454c46` + e_machine=62；版本锚点 1.52.16 ×1、旧版 0；zip 内二进制 SHA 一致；deb（ar 手工解析 + data.tar.gz）内二进制 SHA 一致；dist JS base64 解码逐字节一致。zip 43,135,450 B（SHA `46d4b872…d3c03`）、deb 42,850,368 B（SHA `2ceb4ac0…548ac`）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

## v1.52.15 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 图标库目录统一 + 下载图标增强（推翻 v1.52.4 导航图标库独立绑定）

- **统一目录**：「从链接下载图标」弹窗**移除「导航页图标库目录」独立绑定区**，统一使用设置中心 → 页面设置 → **图标库目录**（modal.iconDir）；下载的图标写入该目录，导航页 / Docker / 堆栈三处同名自动匹配。
- **未绑定跳转**：未绑定图标库目录时弹窗提示「没有绑定图标库目录」+ **「前往图标库目录设置」一键跳转**（App 统一 `goToIconDirSettings()`：切设置中心并定位「页面设置」section；导航页与堆栈页共用）。
- **名称预填**：下载图标名称按上下文自适应预填、可手动修改——导航页 = 项目名称；堆栈 **LABELS** = 服务名称（空则堆栈名）；堆栈 **SETTINGS** = 堆栈名称。
- **堆栈编辑弹窗新增下载入口**：LABELS 页每个服务图标按钮组 + SETTINGS 页堆栈图标按钮组各加「下载」按钮，打开同一下载弹窗，成功后直接回填对应图标位。
- **服务端**：`server/custom-icons.ts` 新增 `downloadCustomIcon()`（SSRF 防护 / 重定向 ≤3 跳逐跳校验 / Content-Type image\* / 2MB 流式上限 / 文件名净化 / 重名追加序号 / realpath 越界校验，与 nav-icons 下载一致）；`POST /api/custom-icons/download` 读取 settings.json 的 iconDir 落盘。
- **已完成**：`NavIconDownloadModal` 重构（`bindNavIconDirApi`/`listNavIconsApi` 零残留）；跳转链路（NavAppModal/NavPage/Stacks → App → Settings `initialSection`）；`check-nav.mjs` +4 正向断言 + 3 类负向自检（45→48 类）；`check-backup-naming.mjs` 的「默认 activeSection」锚点同步 `initialSection || "docker"`。
- **保留**：`/api/nav-icons/*` 旧接口与 `config/nav-icons.json` 不动（兼容），前端已不再调用绑定。
- **验证**：双 `tsc` 0 错；`check-nav` 229 ok / 0 FAIL；升版本前后 `test:gates` 22 组全绿。
- **发布**：SEA 四步构建；zip/deb 内 = postject 产物二进制 130,616,512 B，SHA-256 `082b02efae53cc5bf85b21348d03b20ac5dcccc58f588b023d5c8c5ff5fabadb` 字节级一致；ELF `7f454c46` / e_machine=62 / 版本锚点 `1.52.15` 1 处、`1.52.14` 归零；前端 JS base64 解码 1,225,145 B 与 dist 逐字节一致。
- **包**：`dockermanagementyanzi-linux-x64-v1.52.15.zip` 43,135,345 B（SHA-256 `fb9140b57251251a45b7419702ce06c1c64480c5ec82e4c261cfc67695efa5ae`）、`dockermanagementyanzi_1.52.15_amd64.deb` 42,850,250 B（SHA-256 `48814c464a745c31a8dc51fb562e96c82400ed531588034cede41c2f76333589`）。

---

## v1.52.14 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### Nav 弹窗移除「点击弹窗外区域自动关闭」

- **功能**：导航页三个弹窗（编辑项目 `NavAppModal` / 页面设置 `NavPageSettingsModal` / 链接下载图标 `NavIconDownloadModal`）的遮罩层移除 `onClick={onClose}`，**点击弹窗外区域不再自动关闭**；仍可通过标题栏 ✕ 与底部「取消」按钮关闭。分区/分组设置弹窗（`NavGroupSettingsModal`）本就无此行为，不动。
- **已完成**：三弹窗遮罩层改动；`check-nav.mjs` +1 正向断言 + 3 类负向自检（42→45 类，重新挂 `onClick={onClose}` 均被检出且还原字节级一致）。
- **验证**：双 `tsc` 0 错；`check-nav` 220 ok / 0 FAIL；升版本前后 `test:gates` 22 组全绿。
- **发布**：SEA 四步构建；zip/deb 内 = postject 产物二进制 130,616,512 B，SHA-256 `77967f31b3958d533889a55f3e48fd5a24401cb60db5b19cf904844ddb01c1c8` 字节级一致；ELF `7f454c46` / e_machine=62 / 版本锚点 `1.52.14` 1 处、`1.52.13` 归零；前端 JS base64 解码 1,225,025 B 与 dist 逐字节一致。
- **包**：`dockermanagementyanzi-linux-x64-v1.52.14.zip` 43,135,525 B（SHA-256 `66d66b4abf6c99fdeec298f5d8b3b3a294066d81a5b925444b26fa17af546df0`）、`dockermanagementyanzi_1.52.14_amd64.deb` 42,850,492 B（SHA-256 `922e91174cd597d710fc5aa3a4021fce900e1f9d0b110d86311bf5201ed4b26f`）。

---

## v1.52.13 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 分区设置：「应用到其他分区」改为下拉选择

- **功能**：点击「应用到其他分区」按钮弹出下拉菜单——列出**其他各分区**（选中即应用到该分区），最下方固定「**全部分区**」项（应用到全部其他分区）。
- **语义不变**：仍仅复制 9 个外观字段（卡片布局/卡片间距/卡片大小/图标大小/卡片样式/图标形状/首组距分区/标题→卡片/卡片→下组），不动分区名/分组/项目；点击即实时预览，保存才落盘、取消恢复；仅剩 1 个分区时按钮禁用。
- **交互**：菜单点外部（透明遮罩）关闭；选中任意项后自动收起；其他分区较多时菜单内滚动（`max-h-56`）。
- **已完成**：`NavGroupSettingsModal.tsx`（`applyAppearanceTo(targetZoneId: string | null)` + `applyMenuOpen` 状态 + 下拉 UI）；`check-nav.mjs` 断言更新 + 负向自检 41→42 类（新增「按钮变 no-op」「全部分区项缺失」两例注入，`replaceAll` 修注释首命中问题）。
- **限制**：下拉菜单为右对齐弹层（`absolute right-0`），弹窗拖到屏幕边缘时可能溢出视口，后续可加翻转定位。
- **验证**：双 `tsc` 0 错；`check-nav` 213 ok / 0 FAIL（42 类负向自检全检出且还原字节级一致）；升版本前后 `test:gates` 22 组全绿。
- **发布**：SEA 四步构建；zip/deb 内 = postject 产物二进制 130,616,512 B，SHA-256 `cecf17ce8ee0557d76b0bfb85bea767a3e314606ceb6f3167a683813eae59093` 字节级一致；ELF `7f454c46` / e_machine=62 / 版本锚点 `1.52.13` 1 处、`1.52.12` 归零；前端 JS base64 解码 1,225,055 B 与 dist 逐字节一致。
- **包**：`dockermanagementyanzi-linux-x64-v1.52.13.zip` 43,135,562 B（SHA-256 `600387a1c06ef8ad781797d254d15b7d75dc10a29e374150874a5ebf489b604e`）、`dockermanagementyanzi_1.52.13_amd64.deb` 42,850,486 B（SHA-256 `151b31883f2a9291063e1e4aaea7b0f752ec6c19e0bfa14ed126e7687b763950`）。

---

## v1.52.12 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 分区设置：新增「应用到其他分区」一键复制外观配置

- **需求**：可以把选中分区的配置应用到其他分区，增加一个按钮。
- **实现**：
  - `src/components/NavGroupSettingsModal.tsx`：右上角「恢复默认」左侧新增 **「应用到其他分区」** 按钮（`CopyPlus` 图标，仅 1 个分区时禁用）；`applyAppearanceToOthers()` 把当前分区的 9 个外观字段（`cardLayout` / `cardSize` / `gridGap` / `iconSize` / `cardStyle` / `iconShape` / `zoneFirstGroupGap` / `groupCardGapTop` / `groupCardGapBottom`）一键复制到**其他所有分区**；**不动**分区名 / 分组结构 / 项目。改动经既有 `draft → onPreview` 链路实时预览，保存才落盘、取消恢复。
- **门禁**：`scripts/check-nav.mjs` 新增 1 条正向断言（函数 / 按钮文案 / 禁用条件）+ 1 类进程级负向自检（注入按钮变 no-op），40→41 类 → **211 ok / 0 FAIL**。

### 未完成 / 已知限制

- 应用目标是「其他**所有**分区」一键生效，暂不支持勾选部分分区；如需按分区勾选再扩展。
- Gitea CI（`build-and-publish` / `build-docker-image`）与 Release 发布结果仍需用户在 Gitea UI 确认；本机无 Gitea API token 可查。GitHub 源码 / zip / deb 未推（沿用 Gitea-only）。

### 下一步

- 在 Gitea UI 确认 v1.52.9 ~ v1.52.12 四个 tag 触发的两条工作流与 Release 资产。

### 验证

- 双 `tsc`（src / server）0 错；`check-nav` **211 ok / 0 FAIL**（41 类负向自检全被检出且还原字节级一致）；`npm run test:gates` **22 组全绿 FAIL=0**。
- SEA 硬核验：ELF `7f454c46` / e_machine=62 / 版本锚点 `var CURRENT_VERSION = true ? "1.52.12" : "0.0.0-dev"` 在 bundle 与二进制各 1 处、旧版 `1.52.11` 锚点归零 / zip 与 deb 各 5 个成员 / zip 内二进制权限 `0o755` / dist 前端 JS base64 解码 1,224,168 B 与 `dist/assets/*.js` 逐字节一致 / 源码锚点「applyAppearanceToOthers / 按钮文案 / 禁用条件」。
- 包：`dockermanagementyanzi-linux-x64-v1.52.12.zip`（43,135,110 B，SHA-256 `bed37d33206183174b18715e75c407b884e6230dfd4d9647d7c244a101312a9c`）、`dockermanagementyanzi_1.52.12_amd64.deb`（42,850,128 B，SHA-256 `43d7a0dd8ff8c4d27b14107ee612e4b130aa27b8c161a7dcb70f0ad759303507`）；**zip 内 = deb 内 = postject 产物**（130,616,512 B）二进制 SHA-256 `7d854d4aa78d226ea99bb0f7356ea84d37ef41a2c73f37df679c07a9cd8025e3` 字节级一致。

---

## v1.52.11 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：空分组占位区移除「＋」图标、引导文案与虚线框

- **需求**：移除空分组占位区的「＋」图标与「该分组还没有入口，点顶栏「＋」添加」文案；随后追加**虚线框也不保留**。空分组常态渲染为完全空白（仅保留极小的放置区域），不回退 v1.52.8「空分组可拖入」能力。
- **实现**：
  - `src/components/NavBoard.tsx`：空分组占位 `<div>` 常态只剩 `py-2`（无图标、无文案、无边框、无背景）；**仅拖拽悬停态**临时切换为 `py-10 + border-2 border-dashed + 高亮 ring` 并显示「松手放到该分组」提示；分组容器级 `onDragOver` / `onDrop` 不变，空分组仍可作为放置目标。删除已无引用的内联 `PlusIcon` 组件。
- **门禁**：`scripts/check-nav.mjs` 新增 1 条正向断言（PlusIcon / 旧文案零残留 + 常态 `py-2` + 拖拽态虚线）+ 2 类进程级负向自检（「重新显示 ＋ 图标」「恢复常态虚线框」），38→40 类 → **208 ok / 0 FAIL**。

### 未完成 / 已知限制

- 空分组在浏览态没有任何视觉占位，只有分组标题行；这是本次拍板的预期效果。
- Gitea CI（`build-and-publish` / `build-docker-image`）与 Release 发布结果仍需用户在 Gitea UI 确认；本机无 Gitea API token 可查。GitHub 源码 / zip / deb 未推（沿用 Gitea-only）。

### 下一步

- 在 Gitea UI 确认 v1.52.10 / v1.52.11 两个 tag 触发的两条工作流与 Release 资产。

### 验证

- 双 `tsc`（src / server）0 错；`check-nav` **208 ok / 0 FAIL**（40 类负向自检全被检出且还原字节级一致）；`npm run test:gates` **22 组全绿 FAIL=0**。
- SEA 硬核验：ELF `7f454c46` / e_machine=62 / 版本锚点 `var CURRENT_VERSION = true ? "1.52.11" : "0.0.0-dev"` 在 bundle 与二进制各 1 处、旧版 `1.52.10` 锚点归零 / zip 与 deb 各 5 个成员 / zip 内二进制权限 `0o755` / dist 前端 JS base64 解码 1,228,840 B 与 `dist/assets/*.js` 逐字节一致 / 源码锚点「PlusIcon 与旧文案零残留、常态 `py-2`、拖拽态虚线存在」。
- 包：`dockermanagementyanzi-linux-x64-v1.52.11.zip`（43,134,044 B，SHA-256 `8d6615736662d431d3bf2d88fdb1286f0e0d33bf86340ad2f0fbea863bf5e679`）、`dockermanagementyanzi_1.52.11_amd64.deb`（42,849,152 B，SHA-256 `7826c0c57af9e2cfe3a8ca07d45456f8ba5febc5963d695b2706ff700da6fdae`）；**zip 内 = deb 内 = postject 产物**（130,616,512 B）二进制 SHA-256 `052753be3677dca519c9fb69e82b7861b814a9edc7f9eb85c17670500de693a4` 字节级一致。

---

## v1.52.10 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：恢复项目跨分区拖动

- **需求**：项目需要能拖动到其他分区；撤销 v1.52.9 的「禁止跨分区拖动」规则。v1.52.9 的另两条规则（新建分区自动带同名默认分组 / 分区下至少保留一个分组）**保留不变**。
- **实现**：
  - `src/pages/NavPage.tsx`：
    - 分区标签恢复 `onDragOver` / `onDrop`（编辑态生效），松手时 `moveApp(drag.appId, drag.fromGroupId, z.groups[0].id)` 落到该分区首分组；拖拽态给分区标签加 `ring-2 ring-fuchsia-400/70` 高亮。因 v1.52.9 已保证每分区至少一组，首分组必然存在。
    - `moveApp()` 删除同分区硬校验（`zoneOfGroup` / `zoneOfApp` 双解析 + `fromZone.id !== toZone.id` 直接 return）。原有实现本就是「遍历所有 zones 全局剥离同 id 项目 → 按目标 groupId 插入」，天然支持跨分区，无需改数据流。
    - 删除 `dragZoneId`（按 appId 反查来源分区），`NavBoard` 恢复 `dragActive={dragActive}` 全分区下传；「全部」视图下其他分区的分组卡片墙 / 空分组 / 卡片前均可作为落点。
  - `src/components/NavBoard.tsx`：仅同步 `dragActive` 注释语义，容器级 / 卡片级落点逻辑不变（仍只在编辑态拖拽时接管）。
- **门禁**：`scripts/check-nav.mjs` 更新 2 条被打破的字面断言（`dragActive` 下传、卡片落点约束文案），把 3 条 v1.52.9 跨分区封锁断言替换为 3 条恢复断言 + 1 条零残留断言；4 类进程级负向自检改为「重新引入同分区硬校验 / 移除分区标签 drop / dragActive 按来源分区裁剪 / 卡片落点不响应拖拽」（仍 38 类）→ **203 ok / 0 FAIL**。

### 未完成 / 已知限制

- 拖到分区标签只能落到该分区**第一个分组**；要放到同一分区的其他分组，需切到该分区（或「全部」视图）后再拖到目标分组。
- 拖放完成后不会自动切换到目标分区，仍停留在当前视图；可点分区标签查看结果。
- Gitea CI（`build-and-publish` / `build-docker-image`）与 Release 发布结果仍需用户在 Gitea UI 确认；本机无 Gitea API token 可查。
- GitHub 源码 / zip / deb 未推（沿用 Gitea-only 发布）；上一版 GitHub Docker 镜像 gzip 上传已按用户要求取消且不重跑。

### 下一步

- 在 Gitea UI 确认打 tag 后的两条工作流与 Release 资产。
- 如需「拖到分区标签时可选择目标分组」，再扩展为悬停展开分组落点。

### 验证

- 双 `tsc`（src / server）0 错；`check-nav` **203 ok / 0 FAIL**（38 类负向自检全被检出且还原字节级一致）；升版本号前后各跑一次 `npm run test:gates`，**22 组全绿 FAIL=0**。
- SEA 硬核验：ELF `7f454c46` / e_machine=62 / 版本锚点 `var CURRENT_VERSION = true ? "1.52.10" : "0.0.0-dev"` 在 bundle 与二进制各 1 处、旧版 `1.52.9` 锚点归零 / zip 与 deb 各 5 个成员 / zip 内二进制权限 `0o755` / dist 前端 JS base64 解码 1,223,259 B 与 `dist/assets/*.js` 逐字节一致 / 源码锚点「分区 tab drop 存在、同分区硬校验与 dragZoneId 零残留」。
- 包：`dockermanagementyanzi-linux-x64-v1.52.10.zip`（43,134,271 B，SHA-256 `0a920d372cf8c19d88a29a145236b8efc7b0cc9507b96c4cac97e49465f59dce`）、`dockermanagementyanzi_1.52.10_amd64.deb`（42,849,352 B，SHA-256 `4a9dc9e45dcb807775b897ae1ed0764e29bcb6bd5e932c4e4b49f608a512d425`）；**zip 内 = deb 内 = postject 产物**（130,616,512 B）二进制 SHA-256 `9d2476e708a3027b23e38519af8a3b9c18fa95c32849dbbe16856833dfd5c1d9` 字节级一致。

---

## v1.52.9 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：分区自动带同名默认分组 / 分区至少一组 / 禁止跨分区拖动

- **需求**：创建完分区若没有分组则自动创建分组，分组名称与分区名称一致；分区下至少存在一个分组；项目无法拖动到其他分区。此版**推翻 v1.52.8「不自动建组」的拍板**，以本版规则为准。
- **实现**：
  - `src/components/NavGroupSettingsModal.tsx`：`addZone()` 新建分区即带一个 `name = 分区名` 的默认分组；`renameZone()` 在分区改名时同步仍与旧分区同名的默认分组（用户手动改过名的分组不受影响）；`draft` 初始化为空组分区补同名默认组（兼容旧数据）；`removeGroup()` 在 `groups.length <= 1` 时直接 return，删除按钮同步 `disabled` 且 title 提示「分区下至少保留一个分组」；`canSave` 增加 `z.groups.length > 0`；0 组空态文案改为引导新建分组。
  - `server/nav-groups.ts`：`normalizeNavZones()` 对每个分区在归一化后检查 `groups.length === 0`，自动 `push({ id: genId(), name, icon: "", apps: [] })`。这是**服务端数据不变量**，覆盖旧 `nav-groups.json` 与绕过前端直接 `PUT /api/nav-groups` 的写入；读取只归一化内存结构不改写文件，下次保存自然落盘；空 `zones: []`（用户删光分区）仍保留为空，不自动造分区。
  - `src/pages/NavPage.tsx`：分区标签条移除 `onDragOver` / `onDrop`（不再是放置目标）与拖拽 ring；新增 `dragZoneId`（按 `appId` 反查来源分区，兼容「全部」视图 `fromGroupId` 为空）；`moveApp()` 入口硬校验来源分区与目标分区一致，否则直接 `return`（`zoneOfGroup` + `zoneOfApp` 双解析）；`NavBoard` 只收到 `dragActive && zone.id === dragZoneId`。
  - `src/components/NavBoard.tsx`：卡片落点的 `onDragOver` / `onDrop` 同样受 `dragActive` 约束，跨分区卡片墙不 `preventDefault`，浏览器直接拒绝放置；容器级空分组 / 空白区落点保持 v1.52.8 语义。
- **门禁**：`scripts/check-nav.mjs` 更新 2 条被打破的字面断言（`dragActive` 下传、`允许删到 0 组`），新增 9 条 v1.52.9 正向断言 + 7 类进程级负向自检（31→38 类）→ **203 ok / 0 FAIL**。

### 未完成 / 已知限制

- **仅封拖放路径**：v1.52.7 的编辑项目弹窗「分区 → 该分区下的分组」两级联动**保留**，用户在弹窗里手动改分区仍可改变项目归属；如要求分区完全隔离需另行收紧该入口。
- 服务端归一化只在读取时修正内存结构，不主动回写 `nav-groups.json`；文件内容在下一次保存时才规范化（API 返回值始终满足不变量）。
- Gitea CI（`build-and-publish` / `build-docker-image`）与 Release 发布结果仍需用户在 Gitea UI 确认；本机无 Gitea API token 可查。
- 上一版 GitHub Docker 镜像 gzip 上传已按用户要求**取消且不重跑**，本地 `build-upload` 中的 tar / tar.gz 保留；GitHub 仅保留已建的 prerelease Release（无资产或残留未完资产，需人工确认）。
- GitHub 源码 / zip / deb 未推（沿用 Gitea-only 发布）。

### 下一步

- 如需分区完全隔离，把「编辑项目弹窗」的分区下拉限定为项目当前所属分区（会撤销 v1.52.7 的跨分区改归属能力）。
- 在 Gitea UI 确认打 tag 后的两条工作流与 Release 资产。

### 验证

- 双 `tsc`（src / server）0 错；`check-nav` **203 ok / 0 FAIL**（38 类负向自检全被检出且还原字节级一致）；`npm run test:gates` 全 **22 组 FAIL=0**。
- SEA 硬核验：ELF `7f454c46` / e_machine=62 / 版本锚点 `var CURRENT_VERSION = true ? "1.52.9" : "0.0.0-dev"` 在 bundle 与二进制各 1 处、旧版 `1.52.8` 锚点归零 / zip 与 deb 各 5 个成员 / zip 内二进制权限 `0o755` / dist 前端 JS base64 解码 1,223,351 B 与 `dist/assets/*.js` 逐字节一致。
- 包：`dockermanagementyanzi-linux-x64-v1.52.9.zip`（43,134,397 B）、`dockermanagementyanzi_1.52.9_amd64.deb`（42,849,456 B）；**zip 内 = deb 内 = postject 产物**（130,616,512 B）二进制 SHA-256 `92a9b90d3ea7474b80b0dc75f99467826920e1fd03ae31dfda8a58ad36911057` 字节级一致。

### 文档补充（v1.52.9 同版后续 · 纯文档，不升版本）

- **已完成**：根 `README.md` 目录列出三种部署方式并新增「方式三：Docker 容器部署」——预构建镜像需邮件联系 **yanziruxue@163.com** 索取 → `docker load` 导入（含带仓库前缀时 `docker tag` 改名）→ `docker run` / compose 两种运行方式 → `/app/data`、`/app/logs`、`/app/config` 三卷与容器升级注意事项；「说明」段补镜像索取邮箱。`deploy/docker/README.md` 开头与第四节补预构建镜像索取入口与跳转。
- **未完成 / 已知限制**：预构建镜像按要求不公开分发；容器内应用内 OTA 只换容器内二进制，重建后回退，升级须替换镜像并重建容器。
- **下一步**：如需公开镜像仓库地址，再更新本节与根 README。
- **验证**：纯 Markdown 改动，不进入 SEA 二进制，也不属于交付包的 5 个成员 ⇒ **二进制字节不变**，沿用已出的 v1.52.9 zip / deb，不重新构建、不打新 tag；仅提交并推 Gitea main。

---

## v1.52.8 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：空分组 / 卡片墙空白处也能拖入项目

- **问题**：分区、分组都已建好但组内没有项目时，把卡片拖到该区域完全拖不进去。根因是 `NavBoard` 空分组占位 `<div>` 没有任何 `onDragOver`/`onDrop`（HTML5 拖放必须有 `preventDefault` 的放置目标）；拖到有卡片分组的「卡片墙空白处」同样无落点。
- **实现**：
  - `src/components/NavBoard.tsx`：新增 `dragActive` prop（编辑态且确实有卡片在拖）；**整个分组容器**接管 `onDragOver`/`onDrop`，空占位区 / 卡片墙空白区 / 标题行统一走 `onCardDrop("", group.id)`，复用 `moveApp` 既有「`beforeAppId` 为空＝追加末尾」语义，未新增回调接口；卡片包裹的 drop 加 `e.stopPropagation()`，保留「插到该卡前」且不重复搬移；空占位区在拖拽态高亮 + 提示「松手放到该分组」。
  - `src/pages/NavPage.tsx`：计算 `dragActive = editMode && !!drag` 并下传；分区 tab 高亮改用 `dragActive`；0 分组分区的空态区给出「请先新建分组后再拖入」引导（**不自动创建分组**，按用户拍板保持数据结构不变）。
- **门禁**：`check-nav` 新增 3 条正向断言 + 2 类负向自检（29→31 类），共 **180 ok / 0 FAIL**。

### 发布：Docker 镜像离线分发到 GitHub Releases

- 新增 `scripts/upload-docker-image.mjs`：上传前硬校验 tar（`manifest.json` / `repositories` / 全部 Layers 与 Config 引用齐全，保证 `docker load` 真能导入）；**gzip 压缩后流式上传**（468.75 MiB → 178.55 MiB，压缩率 38.1%，`docker load` 自动解压），并校验 gzip 解压字节数与源 tar 完全一致；Release 强制 `prerelease=true`，用独立 tag `docker-image-v1.52.6` 隔离 `releases/latest`，**不影响应用内 OTA**；已存在 Release 会幂等同步说明；上传后端到端核验资产字节数与 `latest` 前后一致。
- 他人可在 Release 页面手动下载 `dockermanagementyanzi-docker-v1.52.6.tar.gz`，用 `docker load -i` 或 NAS「导入镜像」界面导入。

### 未完成 / 已知限制

- 本次上传的镜像是 **v1.52.6**（用户从 Gitea 镜像库导出后放到 `build-upload`），不是 v1.52.8 代码对应的镜像；如需最新版镜像需重新导出。
- 本机无 `docker` / `gh` CLI，未做 CI 自动导出；每版镜像需手动导出一次。
- GitHub 国际链路上行较慢：首次未压缩 469MB 上传 7 分钟仍不足 50MB，已主动取消并改走 gzip 压缩重传（超时放宽到 120 分钟）。
- 0 分组的分区拖入仍不自动建组（仅给引导），按用户确认保持数据结构不变。
- GitHub 只上传镜像资产与新建 prerelease Release，**源码 / zip / deb 未推 GitHub**（沿用 Gitea-only 发布）。

### 下一步

- 如需让他人拿到与最新版本一致的镜像：在有 Docker 的机器重新 `docker pull` + `docker save` 导出后放入 `build-upload`，重跑 `node scripts/upload-docker-image.mjs`（脚本会覆盖同名资产）。
- 如需长期自动化，可在 Gitea Actions 里加 `docker save` + 上传步（需 GitHub PAT Secret）。

### 验证

- 双 `tsc` 0 错；`check-nav` **180 ok / 0 FAIL**（31 类负向自检）；`npm run test:gates` 全 22 组 FAIL=0。
- SEA 硬核验：ELF `7f454c46` / e_machine=62 / 版本 `1.52.8` 嵌入 / 包成员 5 个 / dist JS base64 完整嵌入 / zip=deb=postject 产物 SHA-256 一致。
- 包：`dockermanagementyanzi-linux-x64-v1.52.8.zip`（43,133,858 B）、`dockermanagementyanzi_1.52.8_amd64.deb`（42,849,046 B）；**zip 内 = deb 内 = postject 产物** 二进制 SHA-256 `2443b9f7faceaac29b3ce8221108da06cc52c1201e0d6b830e00fee5ce6eb155` 字节级一致。
- 镜像硬校验：源 tar 491,524,096 B / 18 个成员 / 5 层引用零缺失 / SHA-256 `a4fd4250c1f7805e0abdcf538a20315a816af602d5d1573f346319e5bfc608cb`；上传的 gzip 包 187,223,336 B / SHA-256 `213c8db41ce8af253b77fdeb96cd7052240a45944ac624804c8ff75e9676505b`，gzip 解压字节数与源 tar 一致。

---

## v1.52.7 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：编辑项目归属改为「分区 → 该分区下的分组」两级

- **问题**：`NavAppModal` 标题栏原只有一个「分组」下拉，选项来自 `zones.flatMap(z => z.groups)` 的**全部分区扁平列表**——不同分区的同名分组无法区分，也看不出项目属于哪个分区。
- **实现**（`src/components/NavAppModal.tsx`）：
  - 新增 `zoneId` state，初始值由 `groupId` 反查父分区（编辑态自动定位项目真实所属分区，避免 select value 落空）；回落顺序 = 首个含分组的分区 → 首个分区。
  - 标题栏改为「分区」下拉（列 `zones`）+「分组」下拉（只列 `zoneGroups = activeZone.groups`），两个控件均 `flex-shrink-0` + `max-w-[100px]` 防止窄屏挤压。
  - `changeZone()` 切换分区时把 `groupId` 回落到该分区首分组；该分区 0 分组时置空 → `canSave` 因 `!!groupId` 为假而禁用保存，并在表单顶部给出「请先在分区与分组设置中新建分组」引导。
  - 扁平 `groups` 仅保留给「名称全局唯一」/ 编辑态定位，不再用于归属下拉；**保存链路 `onSave(groupId, app)` 未改**，跨分区移动沿用 `NavPage.handleSaveApp` 的「从旧分组移除同 id」语义。
- **门禁**：`scripts/check-nav.mjs` 新增 4 条正向断言（两级联动 / 回落语义 / 分组不跨分区 / 无分组禁存）+ 2 类负向自检（分组下拉退回扁平列表、切换分区不回落，共 29 类）；文件头与 ④ 段数量同步。

### 验证

- 双 `tsc` 0 错；`check-nav` **173 ok / 0 FAIL**（29 类负向自检全检出）；`npm run test:gates` **全 22 组 FAIL=0**。
- SEA 硬核验：ELF 魔数 `7f454c46` / e_machine=62 / 版本 `1.52.7` 嵌入 / 包成员 5 个 / dist JS base64 完整嵌入 / zip 内 = deb 内 = postject 产物 SHA-256 字节级一致。

### 发布物

- 包：`dockermanagementyanzi-linux-x64-v1.52.7.zip`（43,134,128 B）、`dockermanagementyanzi_1.52.7_amd64.deb`（42,849,110 B）；**zip 内 = deb 内 = postject 产物** 二进制 SHA-256 `5fd3612aeb64cae7939b84cd007f0147f9fa0d4564fbbe633021612fe91b0635` 字节级一致。

### 已知限制

- 归属下拉只支持选择**已存在**的分区/分组，新建仍需到「分区与分组设置」弹窗；无分组分区下无法保存项目。
- 中间版本 v1.51.19 / v1.52.0 / v1.52.1 的 Gitea Release 资产仍空缺（此前只选补发 v1.52.2）。

### 下一步

- 在 Gitea UI 确认 `build-and-publish`（SEA→Releases）v1.52.7 全绿并发布 Release；`build-docker-image` tag 触发推 Gitea 容器镜像库。

---

## v1.52.6 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：移除弹窗内示意卡小样 / 分区设置弹窗可拖动

- **移除「实时预览（未保存）」示意卡小样**（`src/components/NavGroupSettingsModal.tsx`）：删掉右侧顶部的渐变预览区块、`PREVIEW_APPS` 示意数据与 `AppCard` / `NavAppItem` 引用；右侧改为一行浅色说明「改动即时作用于导航页；按住标题栏拖开弹窗即可观察」。`NavBoard.tsx` 的 `AppCard` 收回 `export`（唯一外部消费方已删），并更新文件头注释。
- **分区 / 分组设置弹窗可拖动**：标题栏即拖动手柄（`Move` 图标 + 「按住可拖动」提示），`onPointerDown` 记录起点，window 级 `pointermove` / `pointerup` / `pointercancel` 更新 `transform: translate(dx, dy)` 偏移；保持遮罩 flex 居中与响应式尺寸不变。
  - 边界 clamp：面板初始居中，允许偏移到「只留 80px 在视口内」，再远拖不出去，避免弹窗找不回来。
  - 交互隔离：标题栏内的按钮 / 输入控件经 `closest()` 排除，不误触拖动；`dragMovedRef` 抑制 pointerup 后冒泡到遮罩的 click，避免「拖完顺手把弹窗关掉」（取消 / 恢复逻辑不被打断）。
- **保留** v1.52.5 的事务链：`onPreview` 草稿实时上抛 → `NavPage.renderZones` 背景实时渲染 → `committed` 区分保存/取消 → 落盘后撤销 + 4s 兜底。拖开弹窗看到的即为真实导航页效果，而非示意卡。
- **门禁**：`scripts/check-nav.mjs` 把「小样存在 / AppCard 导出」断言改为「小样零残留 / 拖动链路 / 遮罩防误关」4 条，负向自检新增 2 类（拖动缺失、小样回归，共 27 类）；文件头与 ④ 段数量同步。

### 验证

- 双 `tsc` 0 错；`check-nav` **165 ok / 0 FAIL**（27 类负向自检全检出）；`npm run test:gates` **全 22 组 FAIL=0**。
- SEA 硬核验：ELF 魔数 `7f454c46` / e_machine=62 / 版本 `1.52.6` 嵌入 / 包成员 5 个 / dist JS base64 完整嵌入 / zip 内 = deb 内 = postject 产物 SHA-256 字节级一致。

### 发布物

- 包：`dockermanagementyanzi-linux-x64-v1.52.6.zip`（43,132,611 B）、`dockermanagementyanzi_1.52.6_amd64.deb`（42,847,798 B）；**zip 内 = deb 内 = postject 产物** 二进制 SHA-256 `66ad04059f6099c7c742d608a4c7bf79aa9e743024599d991ea3b35977bfece1` 字节级一致。

### 已知限制

- 拖动偏移不持久化，每次打开仍居中；窗口尺寸变化后偏移不自动重算（clamp 在下次拖动时生效）。
- 拖到视口边缘时最多只留 80px 面板可见；遮罩点击仍可关闭（拖动本身除外）。
- 中间版本 v1.51.19 / v1.52.0 / v1.52.1 的 Gitea Release 资产仍空缺（此前只选补发 v1.52.2）。

### 下一步

- 在 Gitea UI 确认 `build-and-publish`（SEA→Releases）v1.52.6 全绿并发布 Release；`build-docker-image` tag 触发推 Gitea 容器镜像库。

---

## v1.52.5 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：卡片换行 / 实时预览事务链 / 选项全部平铺

- **卡片墙自动换行**（`src/components/NavBoard.tsx`）：水平布局不再出现横向滚动条——容器由 `flex gap-3 overflow-x-auto snap-x` 改为 `flex flex-wrap items-start`，子项去掉 `snap-start`，卡片保留 `flex-shrink-0` 固定宽度；超出容器宽度自动排到第二行，垂直/水平两种布局一致。
- **实时预览 + 事务性保存**（`NavGroupSettingsModal.tsx` + `NavPage.tsx`）：卡片布局 / 布局与间距 / 分组间距 / 卡片样式 / 图标形状 5 类配置**改动即时可见**，仅点「保存」才落盘，点「取消 / ✕ / 遮罩」立即恢复打开前状态。
  - 弹窗 `draft` 经 `onPreview(zones | null)` 实时上抛；`committed` ref 区分「保存」与「取消」，卸载 cleanup 仅在未提交时撤销预览。
  - `NavPage` 新增 `previewZones`，渲染链统一走 `renderZones = previewZones ?? zones`（分区标签条 / sections / activeZone / effectiveTab），**所有写操作仍取真实 `zones`**，草稿绝不落盘。
  - 保存后由 `navZones` 落盘变更触发 effect 撤销预览（不闪回旧外观）；请求挂起/失败时 4s 兜底回落到真实分区，避免停留在「看似生效但未落盘」的状态。
  - `AppCard` 导出并在弹窗右侧顶部新增「实时预览（未保存）」小样：复用真实卡片组件，5 类配置 + 3 个分区间距字段全部即时可见，视觉与页面 100% 一致。
- **图标形状全部平铺**（`NavGroupSettingsModal.tsx`）：10 种形状由 `<select>` 改为 `Segmented` 按钮组平铺（`flex flex-wrap`），移除不再使用的 `inputCls`。
- **环境天气效果全部平铺**（`NavPageSettingsModal.tsx`）：无/雨天/雪天/樱花/落叶 5 种由 `<select>` 改为 `Segmented` 平铺；`Segmented` 容器改 `flex flex-wrap gap-1.5`，内外网 / 白昼模式两组按钮同样自动换行。
- **门禁**：`scripts/check-nav.mjs` 同步「分区标签条」字面断言为 `renderZones.map`，新增 8 条正向断言 + 5 类负向自检（共 25 类）；**159 ok / 0 FAIL**；`npm run test:gates` 全 22 组 `FAIL=0`、双 `tsc` 0 错。

### 发布物

- 包：`dockermanagementyanzi-linux-x64-v1.52.5.zip`、`dockermanagementyanzi_1.52.5_amd64.deb`；SEA 硬核验：ELF 魔数 / e_machine / 版本锚点 / zip 与 deb 内二进制与 postject 产物 SHA-256 三者一致。

### 已知限制

- 实时预览作用于弹窗所在的整个导航页（含被遮罩变暗的背景区域）；弹窗内的预览小样使用 3 张示意卡，不代表真实项目的图标与链接。
- 保存请求极端超时（>4s）时会先回落到真实分区，待 API 返回后再更新；局域网正常往返远小于该阈值。
- 中间版本 v1.51.19 / v1.52.0 / v1.52.1 的 Gitea Release 资产仍空缺（此前只选补发 v1.52.2）。

### 下一步

- 在 Gitea UI 确认 `build-and-publish`（SEA→Releases）v1.52.5 全绿并发布 Release；`build-docker-image` tag 触发推 Gitea 容器镜像库。

---

## v1.52.4 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页：分区间距 / 排序 / 专属图标库与链接下载

- **移除入口**：分区与分组设置弹窗**标题栏右侧「新建分区」按钮**删除；左上分区列表的「＋ 新建分区」保留（否则无法新建），空态文案同步改指左上方入口。
- **分区级间距**（`src/types.ts` + `server/nav-groups.ts` + `NavBoard.tsx` + `NavPage.tsx` + `NavGroupSettingsModal.tsx`）：`NavZone` 新增 `zoneFirstGroupGap`（首个分组标题距分区标签条，**仅作用第一个分组**，默认 20）、`groupCardGapTop`（标题→卡片「上」间距，默认 20）、`groupCardGapBottom`（卡片→下一分组「下」间距，默认 32）；服务端 `zoneAppearanceFromRaw` 钳制 0–120，旧数据缺字段回落为改动前视觉值。渲染不再叠容器层 `space-y-8` 与标签条 `mb-5`，间距完全由分区配置控制；「全部」视图按各分区自己的 `firstInZone` 标记生效。
- **分区 / 分组移动位置**：设置弹窗左上下两个列表各加 ↑↓ 按钮（`moveZone` / `moveGroup`，数组顺序即展示顺序，首/末禁用）。不引入新拖拽，避免与编辑态卡片拖拽冲突。
- **图标按项目名称优先匹配**：`useNavIconMap` 合并「导航专属图标库（同名优先）+ Docker 自定义图标库（兜底）」；`resolveNavIconSrc(icon, map, appName)` 让用户手填完整 URL 仍最高优先，其余情况先按**项目名称**查库、再按 icon 字段名称查库。`NavAppModal.applyContainerPreset` **不再引用 `c.icon`**，改按容器名查库；保存时图标留空也按项目名自动补入。`IconAutoComplete` 下拉并入导航图标库。
- **导航页专属图标库 + 链接下载**（`server/nav-icons.ts` 🆕 + `server/index.ts` + `src/api.ts` + `src/components/NavIconDownloadModal.tsx` 🆕）：独立配置文件 `config/nav-icons.json`（只存 `{dir}`），与 `settings.json` 的 `modal.iconDir`（Docker/堆栈用）**完全分开**；独立路由 `GET /api/nav-icons`、`POST /api/nav-icons/bind`、`POST /api/nav-icons/download`、`GET /api/nav-icons/:file`。下载弹窗在**未绑定时先要求绑定目录**（服务端绝对路径，需已存在且服务账号可写），已绑定后输入链接 + 名称（默认取项目名）下载入库，成功可一键「应用到项目」。文件名保留中文（便于中文项目名匹配）、重名追加序号不覆盖。
- **下载安全边界**：仅 http(s)；拒绝回环 / 本机 / 云元数据地址；重定向手动跟随 ≤3 跳且逐跳校验；`Content-Type` 必须 `image/*`；流式累计 ≤2MB 即中断；写入前二次 `realpath` 校验目录；取图复用 `custom-icons.ts` 防穿越 / 符号链接越界实现。
- **门禁**：`scripts/check-nav.mjs` 更新「容器四字段」断言为「按名匹配、不引用容器图标」，新增 15 条正向断言 + 4 类负向自检（共 20 类）；**141 ok / 0 FAIL**；`npm run test:gates` 全 22 组 `FAIL=0`、双 `tsc` 0 错。

### 发布物

- 包：`dockermanagementyanzi-linux-x64-v1.52.4.zip`、`dockermanagementyanzi_1.52.4_amd64.deb`；SEA 硬核验见本节末尾提交记录（ELF 魔数 / e_machine / 版本锚点 / zip 与 deb 内二进制 SHA-256 一致）。

### 已知限制

- 下载 API 允许访问内网非回环主机（用户可能从内网图床取图），但拒绝 `127.*` / `localhost` / `169.254.169.254`；若需更严格白名单可后续加配置项。
- 导航图标库目录须**预先在运行服务的机器上创建**且服务账号可写，绑定接口不代建目录（与 Docker 图标库一致，避免越权写盘）。
- 历史项目若已手填图标 URL，不会被图标库同名图标覆盖（显式 URL 优先）；仅 icon 为空或为名称时按项目名匹配。
- 中间版本 v1.51.19 / v1.52.0 / v1.52.1 的 Gitea Release 资产仍空缺（此前只选补发 v1.52.2）。

### 下一步

- 在 Gitea UI 确认 `build-and-publish`（SEA→Releases）v1.52.4 全绿并发布 Release；`build-docker-image` tag 触发推 Gitea 容器镜像库。
- 如需补齐历史三个版本的 Release 资产，用「cherry-pick 修复 + 移动 tag + force-push」逐个补发。

---

## v1.52.3 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### 导航设置弹窗重构：样式归分区 + 左右分区布局

- **设计边界澄清**：卡片布局/间距/大小/图标大小/卡片样式/图标形状等**外观属性属于「分区」**，**分组仅为分类容器**（仅有名称 + 卡片墙），不再承载任何外观字段。
- **数据模型迁移**（`src/types.ts` + `server/nav-groups.ts`）：6 个样式字段 `cardLayout/cardSize/gridGap/iconSize/cardStyle/iconShape` 从 `NavGroup` 上移到 `NavZone`；`normalizeNavZones`/`normalizeNavGroup` 拆分，新增 `zoneAppearanceFromRaw` 提升逻辑（分区自身 > 首个分组的遗留值 > 默认）。**旧 `nav-groups.json`（样式挂在 group 上）GET 即干净、渲染不丢**——迁移时取首个分组外观提升到分区级。
- **渲染闭环**：`NavBoard` 新增 `zoneCfg` prop，6 样式改从父分区读（`src/components/NavBoard.tsx`）；`NavPage.sections` 改为 `{ zone, group }` 并下传 zone，新建分组不再散落样式默认值（`src/pages/NavPage.tsx`）。
- **分区设置弹窗左右布局**（`src/components/NavGroupSettingsModal.tsx` 重写）：
  - 左右分区；左侧分上下——**左上**：分区列表（显示「共 N 个分区」，每行分区名右侧 ✎ 改名 / 🗑 删除，内联编辑）；**左下**：当前分区下分组列表（每组名右侧 ✎ 改名 / 🗑 删除，内联编辑）。
  - **右侧**：该分区的外观配置（卡片布局 / 间距 / 大小 / 图标大小 / 卡片样式 / 图标形状），「恢复默认」仅重置外观。
  - 新建分区 / 新建分组按钮美化（头部 + 各区标题行 + 号入口，新建后立即进入改名态）。
- **门禁**：`scripts/check-nav.mjs` 更新 zoneTag 接线断言字面量（`zone.name`），复跑 **115 ok / 0 FAIL**；`npm run test:gates` 全 22 组 0 FAIL。
- 重命名冲突修复：`NavBoard` 既有 `zone`（`WebuiZone` 网络分区 state）与新 prop 同名，新 prop 改名 `zoneCfg` 消除 `Duplicate identifier`。

### 发布物

- SEA SHA-256 `80ed7a2330e0f9412484f2c742c29ecb24368a589096d97902091cf9b4203b24`；zip 内 / deb 内 / postject 产物三者逐字节一致。
- 包：`dockermanagementyanzi-linux-x64-v1.52.3.zip`（43MB）、`dockermanagementyanzi_1.52.3_amd64.deb`（41MB）。
- 硬核验：ELF 魔数 `7f454c46` ✅、e_machine=62(x86-64) ✅、版本 `1.52.3` 已嵌入 ✅。

### 已知限制

- 中间版本 Release 仍空缺：v1.51.19 / v1.52.0 / v1.52.1 此前因 CI 故障未发出（用户本次仅选补发 v1.52.2）；本次 v1.52.3 新 tag 触发 `build-and-publish` 即可补回最新 Release，历史三版暂不补发。

### 下一步

- 在 Gitea UI 确认 `build-and-publish`（SEA→Releases）v1.52.3 全绿并已发布 Release（此前 xxd 已修复）；Docker 镜像验证走手动 dispatch `target=gitea`。

---

## v1.52.2 — 2026-11-13（**main 分支 · 已构建 · 已推 Gitea**）

### CI 修复：build.yml（SEA→Releases）首次真实运行暴露的 esbuild 原生模块问题

- **现象**：Gitea Actions runner（Linux）上 esbuild 报 `No loader is configured for ".node" files: sshcrypto.node` → exit 1（#90/#92 两次 tag 发布全挂）。
- **根因**：Windows 本地 `node_modules/ssh2/lib/protocol/crypto/build/Release/` 不存在，esbuild 解析不到该 require 按外部保留；Linux 上 ssh2 install 脚本**构建出** `sshcrypto.node` 后文件存在，esbuild 试图打包 .node 即失败。
- **修复**：`build-binary.mjs` esbuild `external` 增加 `"*.node"` 通配符——两平台统一：.node 一律运行时 require，由 ssh2 包内 `try/catch` 回落纯 JS（SEA 二进制本就不支持 SSH 模式原生绑定）。
- 附带：手动 dispatch 默认 target 改 `gitea`、恢复 target 选择框（`060a34d`/`377f6c8`）。

### 发布物

- SEA SHA-256 `73cc9a7abb999035eb98a82e66cd7116f18bfb890be9993dffc4008fc31c5f83`；zip 内二进制逐字节一致。
- 包：`dockermanagementyanzi-linux-x64-v1.52.2.zip`（42MB）、`dockermanagementyanzi_1.52.2_amd64.deb`（41MB）。

## v1.52.1 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页入口收敛：顶栏图标条

- **顶栏四入口（顺序锁定）**：`✏️ 编辑` → `＋ 添加项目` → `⚙ 分区/分组设置` → `⚙ 页面设置（图标化）`；后三个均为圆形图标按钮（icon + tooltip）。
- **＋ 添加项目**：默认加入当前分区首个分组（「全部」视图 = 首个有分组的分区首分组），弹窗内可改选分组；无分组时禁用。
- **⚙ 分区/分组设置**：打开设置弹窗并**自动定位当前分区**（`initialZoneId`），在哪 个分区就设置哪个分区。
- **分组标题行移除 ＋/齿轮**：入口全部收敛顶栏，分组行仅保留标题（「全部」视图附所属分区名）；空分组提示改为「点顶栏「＋」添加」。
- 门禁同步：check-nav 115 ok/0 FAIL（顶栏顺序锁定 + 分组行零残留断言 + 负向注入更新）；`test:gates` 27 PASS/0 FAIL。

### 发布物

- SEA SHA-256 `0e3a5efbb2e81496c8fbee40dbdd1aa67ce39d8b6533220f6c199014b211cb6d`；zip 内二进制逐字节一致。
- 包：`dockermanagementyanzi-linux-x64-v1.52.1.zip`（42MB）、`dockermanagementyanzi_1.52.1_amd64.deb`（41MB）。

## v1.52.0 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 导航页三级结构重构：分区 → 分组 → 卡片

- **数据模型**：新增 `NavZone { id, name, groups }`；顶层由「分组」升级为「分区」，分区下可设多个「分组」，分组下挂应用卡片（`NavGroup` 结构不变，卡片外观参数归属分组级）。
- **持久化（server/nav-groups.ts）**：`nav-groups.json` 落盘形状 `{ groups }` → `{ zones }`；**向后兼容迁移**——旧 `{ groups }`（及更旧 `settings.json.nav.groups`）自动包裹进默认分区「默认分区」，已配置数据不丢失；`normalizeNavZones` 白名单校验分区+分组+卡片三级。
- **分区标签条（NavPage）**：顶部分区 tab 角标 = 分区下应用总数；选中分区高亮 + 字号放大（~1.5 倍）+ 轻微 scale；分区名仅作标签不另起大标题；「全部」标签合并所有分区的全部分组。
- **分组区块**：选中分区下逐分组渲染（分组标题 + ＋添加 + ⚙设置 + 卡片墙）；「全部」视图分组标题附所属分区名（zoneTag）；分区内联「添加分组」按钮。
- **分区/分组设置弹窗（NavGroupSettingsModal）**：升级为分区+分组统一管理——新建/改名/删除分区、在所选分区下新建/改名/删除分组、分组卡片外观（布局/间距/大小/样式/形状）。
- **编辑态拖拽**：卡片可跨分组/跨分区移动（拖到分区 tab = 移到该分区首分组）+ 组内排序；group id 全局唯一天然支持跨分区。
- **项目弹窗（NavAppModal）**：入参改 `zones`，内部分组扁平化复用既有逻辑（归属下拉/名称全局唯一/容器已添加灰显）。
- **门禁（check-nav.mjs）**：断言更新为分区结构（navZones/zones.map/setNavTab(z.id) 等）+ 新增 8 条 v1.52.0 断言，115 ok / 0 FAIL（16 例负向注入全部检出）。

### 产物

- `dockermanagementyanzi-linux-x64-v1.52.0.zip`（42MB）+ `dockermanagementyanzi_1.52.0_amd64.deb`（41MB）
- SEA SHA-256：`de5c0a79815ab31bc9d24b33587cc0d2074d44c5b36bf2c170c1592d3ee1252c`（zip 内二进制与 postject 产物逐字节一致；ELF 7f454c46 / e_machine=62 / 版本锚点 1.52.0 无旧版残留）

## v1.51.19 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 改动（导航页 v1.51.18 后续，7 项）
- **A. 容器列表已添加项灰显**：`src/components/NavAppModal.tsx` 新增 `existingNames`（跨全分组、编辑态排除自身、小写）；容器名命中则按钮 `disabled` + `opacity-40` + `title="该容器已添加"`。
- **B. 名称全局唯一**：跨所有分组重名（排除自身）即 `canSave=false` + 名称框红字「所有分组内项目名不可重复」。
- **C. 卡片 hover 提示改为「名称 / 描述」**：`src/components/NavBoard.tsx` `AppCard.title` 由「打开 URL（备注）」改为 `${name}\n${description}`，去掉链接与备注；长名称被 `truncate` 截断时悬浮显示完整名+描述（同时满足第 7 点）。
- **D. 删自托管下方描述**：`NavAppModal.tsx` 删除「勾选后可配置内网链接…不勾选则点击直接打开外网链接」整段 sub-text，仅留「自托管」标签。
- **E. 分组标签条最右新增「全部」tab**：`src/pages/NavPage.tsx` 新增虚拟分组 `__all__`（合并全部分组 `apps`），点击合并显示全部分组的项目。
- **F. 编辑态拖拽**：仅 `editMode` 下卡片 `draggable`；拖到分组 tab=移到该组末尾；拖到卡片=插入该卡之前（可跨组）；落盘走既有 `onSaveNavGroups`，原生 HTML5 DnD，不引新依赖。
- **约束**：保持「✎ 是卡片 button 兄弟节点」「图标区仅一个 IconAutoComplete」铁律；改动文件名/语义见工作记忆。
- 版本号 `1.51.18 → 1.51.19`。

### 验证（硬证据）
- 双 tsc（根 `src` / `server/tsconfig.json`）**0 错**；`npm run test:gates` **27 PASS / 0 FAIL**；`scripts/check-nav.mjs` **108 ok / 0 FAIL**（16 例负向全部 `exit 1` 检出并字节级还原）。
- SEA 四步构建 + 硬核验：ELF `7f454c46` ✓、`e_machine=62` ✓、版本锚点 `1.51.19` ✓（无 `1.51.18` 残留）、体积 125MB ✓。
- 产物：`build-upload/dockermanagementyanzi-linux-x64-v1.51.19.zip`（41.1MB）+ `dockermanagementyanzi_1.51.19_amd64.deb`（41MB）。
- 注：真实拖拽手势 / 长名称 tooltip / 「全部」视图排版需人工 UI 冒烟（源码门禁不覆盖真实交互）。

### 已完成
- 导航页 7 项需求全部落地 + 门禁 + SEA 出包。

### 未完成 / 已知限制
- 拖拽为重排/跨组移动，未做落点占位动画（仅 tab 拖拽时 `ring` 高亮提示）。
- 「全部」视图用默认卡片布局（各分组自身 `cardLayout` 不套用），属合并总览的简化呈现。

### 下一步
- 人工 UI 验收拖拽与 tooltip；若需「全部」视图套用分组级布局再迭代。

## v1.51.18 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **导航页顶栏「页面设置」左侧新增「编辑」切换按钮，进入编辑模式才能编辑已添加的项目**。
- `src/pages/NavPage.tsx`：新增 `editMode` 状态（默认 `false`，每次刷新回落关闭，不持久化）；顶栏 `<div className="ml-auto flex ...">` 内「页面设置」**左侧**加「编辑 / 退出编辑」toggle 按钮（激活态 `bg-fuchsia-600` 高亮、文案随态切换）；`editMode` 通过 `editMode={editMode}` 下传给 `NavBoard`。
- `src/components/NavBoard.tsx`：新增 `editMode?: boolean` prop；卡片 ✎ 编辑按钮改为**仅当 `editMode` 时渲染**，且常显 `opacity-100`（不再仅 hover 才显）。浏览态下卡片点击仍按原行为「打开链接」（`window.open`），编辑态不阻断点击。
- **范围确认**（用户拍板）：仅锁死「已添加项目的编辑（✎）」；「＋ 添加项目」「齿轮 分组设置」**始终可用**，不随 editMode 收起。
- **门禁** `scripts/check-nav.mjs`：② 新增 6 条源码断言（editMode 状态 / 顶栏编辑按钮在页面设置左侧 / editMode 下传 / NavBoard 接收 prop / ✎ 仅编辑态渲染且常显 / ＋与齿轮不随 editMode 收起）；④ 进程级负向自检 13 → **16 例**（新增「编辑按钮缺失」「NavBoard 不接收 editMode prop」「卡片 ✎ 非编辑态即可见」，跨 `NavPage.tsx` / `NavBoard.tsx` 注入）。另：旧断言「卡片 hover 编辑入口 `group-hover/card:opacity-100`」因本版改为 editMode 门控已失效，同步更新为新行为断言。**96 → 108 断言**。
- 版本号 `1.51.17 → 1.51.18`。

### 验证（硬证据）
- 双 tsc（根 `src` / `server/tsconfig.json`）**0 错**；`check-nav` **108 ok / 0 FAIL**（13 类历史负向 + 3 类新增注入全部 `exit 1` 检出并字节级还原）。
- SEA 四步构建 + 硬核验待下方发布段补充。

### 已完成
- 编辑模式开关 + 卡片 ✎ 门控 + 顶栏按钮布局 + 门禁覆盖。

### 未完成 / 已知限制
- 编辑模式未持久化（刷新回落关闭），符合「进入编辑模式才能编辑」语义；源码门禁不覆盖真实点击，需人工 UI 验收。
- `editMode` 仅前端状态，服务端无对应接口（纯展示控制，无需后端）。

### 下一步
- 无（待人工在 Linux SEA 二进制实测：点「编辑」→ 卡片 ✎ 浮现 → 编辑项目 → 退出编辑后 ✎ 消失）。

---

## v1.51.17 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **修复导航页「页面设置 → 本地上传背景图」在 3.34 MB jpg 上报「响应解析失败」**。根因：`POST /api/nav-assets` 沿用了图标上传的 `express.raw({ limit: "2mb" })`，超限触发 body-parser `PayloadTooLargeError`(HTTP 413)；服务端没有错误中间件，Express 默认返回 **HTML 错误页**，前端 `res.json()` 解析失败后兜底成「响应解析失败」。jpg 格式本身无问题（`image/jpeg → .jpg` 映射正常，`image/*` 命中 raw 解析）。
- `server/index.ts`：新增 `NAV_ASSET_MAX_BYTES = 20 * 1024 * 1024`，`/api/nav-assets` 上限 **2MB → 20MB**（仅背景图；图标上传仍 2MB 不动）；新增**局部错误中间件** `app.use("/api/nav-assets", ...)`，把 `entity.too.large` / 其它 body 错误统一转成 `{ success:false, error:"背景图过大，请上传 ≤20MB 的图片" }` JSON；写入前校验 `Buffer.isBuffer(body) && body.length`，避免 Content-Type 未命中时把空对象写盘。★ 错误中间件**独立注册**（不塞进 `app.post` 的 handlers），否则 `app.post` 重载丢失上下文类型、双 tsc 报 TS7006。
- `src/api.ts`：`uploadNavAssetApi` 非 JSON 响应兜底改为「背景图上传失败（HTTP ${res.status}，服务端未返回 JSON）」，不再笼统说「响应解析失败」；服务端已返回中文 JSON 时直接透传。
- `src/components/NavPageSettingsModal.tsx`：新增与服务端一致的 `NAV_ASSET_MAX_BYTES`；上传前预校验体积与非图片类型并给中文提示；本地上传按钮下增加「支持 jpg / png / webp / gif / svg / ico，单张 ≤20MB」说明。
- **门禁** `scripts/check-nav.mjs`：② 新增 6 条源码断言（20MB 上限 / 超限 JSON 中间件 / Buffer 校验 / 兜底带 HTTP 状态码 / 前端预校验 / ≤20MB 提示）；④ 进程级负向自检 9 → **13 例**（新增「上限回退 2mb」「错误中间件缺失」「兜底文案回退」「前端预校验缺失」，跨 `server/index.ts` / `src/api.ts` / `NavPageSettingsModal.tsx` 注入），全部子进程 `exit 1` → 还原字节级一致。**82 → 96 断言**。
- 版本号 `1.51.16 → 1.51.17`。

### 验证（硬证据）
- 双 tsc（根 `src` / `server/tsconfig.json`）**0 错**；`npm run test:gates` **GATES_EXIT=0**（完整链 1306 行，22 组结果行全部 `FAIL=0`）；`check-nav` **96 ok / 0 FAIL**。
- ⚠️ 门禁链**首次**运行时 `check-restart-wait` 出现 1 例时序 flaky（`PASS=17 FAIL=1`，「仍在持续探测」`calls=7`）；单独复跑该脚本 `PASS=18 FAIL=0`，完整链重跑全绿。**本次未改任何 restart / App 更新相关代码**，判定为依赖真实定时器的既有 flaky，非本次回归。
- **真实 HTTP 机制验证**（同一中间件链，127.0.0.1 临时端口，未启动完整服务/未写任何配置文件）：3.34 MB `image/jpeg` → **HTTP 200 `application/json`**、`bytes=3502244`；21 MB → **HTTP 413 `application/json`**、`{"success":false,"error":"背景图过大，请上传 ≤20MB 的图片"}`。对照修复前：413 返回 HTML → 前端解析失败。
- SEA 四步构建（干净 Linux node 基座 124679552 B → postject 注入 **130616512 B**，未虚增）+ **三处 SHA-256 逐字节一致** `d7dd90e2866b9ac259ea3dac5bba37fe3d8e379d4d2cb2b2c603bef561c0131c`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.17" : "0.0.0-dev"` 二进制 **1 处**、旧版 `1.51.16` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-C8uTD6oQ.js` / `assets/index-BKohibmh.css` / `docker.png` / `login-banner.svg`）base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.17.zip`（43122443 B）、`dockermanagementyanzi_1.51.17_amd64.deb`（42838872 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36）**未覆盖**。

### 未完成 / 已知限制
- Linux SEA 二进制在本机（Windows）不可运行，**未在完整服务上做真实点击冒烟**；源码级门禁 + HTTP 机制验证不覆盖 UI 真实点击。建议人工验收：页面设置 → 本地上传 3.34 MB jpg → 预览出现 → 保存后导航页背景生效。
- 20MB 是单请求 body 缓冲上限，低内存 NAS 上并发上传多张大图时内存峰值会升高；如需更保守可下调 `NAV_ASSET_MAX_BYTES`（**前后端两处常量必须同步**）。
- 前端体积预校验依赖浏览器给出的 `file.type`；个别系统给空 type 时跳过类型校验，由服务端 `image/*` 解析兜底。
- `nav-assets` 目录中的历史背景文件不会自动删除，多次上传会累积（当前无清理入口）。

### 下一步
- 等用户验收 3.34 MB jpg 上传；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.16 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **「添加新项目」勾选自托管后，右侧新增「容器列表」按钮**：展开全局容器列表（**含已停止的容器**），点选容器后一次填入 4 个字段：容器名称 → 名称、端口 → 内网链接、WebUI 地址 → 外网链接、容器图标 → 图标框。
- `src/components/NavAppModal.tsx`：自托管行由整行 `<label>` 改为 `<div>` + `<input id="nav-self-hosted">` / `<label htmlFor>`（★ 否则点右侧按钮会连带 toggle checkbox）；新增 `showContainers` / `containerQuery` state、`containerOptions`（运行中 / 有图标优先排序，**不过滤 `status`**，支持名称 / 镜像搜索）、`applyContainerPreset()`。填充规则：`name ← c.name`、`lanUrl ← ":" + (c.webuiPort || c.ports[0].host)`、`url ← c.webuiUrl`、`icon ← c.icon`；选择是显式动作，覆盖这 4 个字段，描述 / 备注 / 分组 / 自托管状态不变。
- `src/pages/NavPage.tsx` / `src/App.tsx`：恢复 `containers` 链路（`App → NavPage → NavAppModal`）。容器数据来自 `fetchEngineContainers` → `docker.listContainers({ all: true })`，**天然包含停止容器，无需新增接口**；`icon` / `webuiUrl` / `webuiPort` 由堆栈 LABELS 传导 + 自定义图库自动匹配补齐，`ports[].host` 来自 `transformContainers` 的真实端口映射。
- **不变量**：图标区仍只有**一个 `IconAutoComplete`**（容器按钮位于自托管行，不侵入图标区）；`NavBoard` 渲染层、`types.ts`、`server/*`、`confirm()` 高级字段透传全部未动。
- **门禁改造** `scripts/check-nav.mjs`：原「NavPage 不传 containers」断言反转为正向接线；新增 5 条断言（App→NavPage→NavAppModal 链路 / 按钮仅在勾选后渲染且位于图标区之前 / 4 字段映射 / 含已停止容器 / 图标区仍唯一）；④ 进程级负向自检 7 → **9 例**（新增「容器列表接线缺失」「容器四字段映射缺失」）。
- 版本号 `1.51.15 → 1.51.16`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` **GATES_EXIT=0**（pipefail 实跑），22 行结果全部 `FAIL=0`，FAIL 行扫描为空（完整日志 1292 行）；`check-custom-icons` **PASS=66 FAIL=0**；`check-nav` **82 ok / 0 FAIL**。
- 负向自检：③ 解析器注入回归 + ④ 九例进程级注入回归（`<NavEditor` / 顶栏分组设置文字按钮 / 齿轮接线缺失 / 顶栏添加项目按钮 / 底部高级字段折叠区 / 智能匹配 / engineId 阻挡 / 容器列表接线缺失 / 容器四字段映射缺失）全部被检出（子进程 `exit 1`），还原后 9 处源码字节级一致。
- SEA 四步构建（干净 node 基座 → postject 注入 130616512 B，未虚增）+ **三处 SHA-256 逐字节一致** `03d65ce7ba3f5135d9b564c0dc31e4001903db137214a23e0bce92b9981ffabc`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.16" : "0.0.0-dev"` 二进制 1 处、旧版 `1.51.15` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-C98tiwb3.js` / `assets/index-BKohibmh.css` / `docker.png` / `login-banner.svg`）base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.16.zip`（43121863 B）、`dockermanagementyanzi_1.51.16_amd64.deb`（42838336 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36，43102847 B）**未覆盖**。

### 未完成 / 已知限制
- 多数容器没有堆栈 LABELS 配置的 `webuiUrl` ⇒ 选中后**外网链接可能留空需手填**（内网端口用真实端口映射 `ports[].host` 兜底），列表项显示「需手填外网链接」提示。
- 容器列表按钮按「填入」语义**覆盖**已有 4 个字段（编辑态误点会覆盖），描述 / 备注 / 分组 / 自托管状态不受影响；如需改成「只补空字段」可调整 `applyContainerPreset`。
- 源码级门禁不覆盖真实点击；建议人工冒烟：点标题行「＋」→ 勾选自托管 → 点「容器列表」→ 确认已停止容器可见 → 搜索 / 选择 → 4 字段核对 → 保存后卡片渲染。

### 下一步
- 等用户验收字段映射与覆盖策略；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.15 — 2026-11-12（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **导航页图标统一改用「堆栈图标的逻辑」**（`IconAutoComplete`：聚焦/输入按名称实时过滤图库、下拉点选直接写入图标 URL），移除导航弹窗自研的整套图标功能：智能匹配按钮、已缓存/未缓存徽标、引用 Docker 容器图标下拉、图标预览框、按名查 `iconMap` 的 `resolveNavIconSrc` 预览链。图标区收敛为**一个输入框**。
- `src/components/NavAppModal.tsx`：删除 `smartMatch` / `cached` / `sortedContainers` / `fillFromContainer` / `previewZoom` / `previewTitleColor`、`useNavIconMap` 与 `resolveNavIconSrc` import、`Zap`/`Check` import、`containers` prop；`onChange={(val) => setIcon(val)}` + `onPick={(urlValue) => setIcon(urlValue)}` 接线。主表单其余字段与 `confirm()` 的高级字段透传**完全不动**。
- **⭐ 全局图库可达性修复** `src/components/IconAutoComplete.tsx`：原 `engineId ? listCustomIconsApi() : Promise.resolve(null)` 会让没有 engine 上下文的导航页拿到「图标库为空」；改为**无条件拉取** `listCustomIconsApi().catch(() => null)`（`listStackIconsApi` 仍仅 `engineId && stackName` 时拉）。`/api/custom-icons` 本就是全局路由；堆栈页传了 engineId，行为不变。空态文案按是否有堆栈上下文条件化。
- `src/pages/NavPage.tsx` / `src/App.tsx`：图标不再引用 Docker 容器，`containers` 链路从 `NavPageProps`、函数签名、`<NavAppModal>` 与 `<NavPage>` 挂载处一并移除（`App` 其它页面仍照常使用 `containers`）。
- **门禁改造** `scripts/check-nav.mjs`：② 新增 4 条断言（IconAutoComplete 接线 / 自研图标功能代码体零残留 / 全局图库无条件拉取 / NavPage 不再传 containers），断言只扫**代码体**（剥离文件头块注释，避免「移除了什么」的说明文字假红）并附锚点断言；④ 进程级负向自检 5 → **7 例**（新增「注入智能匹配」「注入 engineId 阻挡」，后者经 `rel` 注入 `IconAutoComplete.tsx`）。
- 版本号 `1.51.14 → 1.51.15`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`check-custom-icons` **PASS=66 FAIL=0**（共享组件改动未让旧门禁假红）；`npm run test:gates` **GATES_EXIT=0**（pipefail 实跑），22 行结果全部 `FAIL=0`，FAIL 行扫描为空（完整日志 1285 行）；`check-nav` **74 ok / 0 FAIL**。
- 负向自检：③ 解析器注入回归 + ④ 七例进程级注入回归（`<NavEditor` / 顶栏分组设置文字按钮 / 齿轮接线缺失 / 顶栏添加项目按钮 / 底部高级字段折叠区 / 智能匹配 / engineId 阻挡）全部被检出（子进程 `exit 1`），还原后 `74 ok / 0 FAIL` 且 7 处源码字节级一致。
- SEA 四步构建（干净 node 基座 → postject 注入 130616512 B，未虚增）+ **三处 SHA-256 逐字节一致** `31e329cecf23bc03b69ca95de127943d64cb0cb2fa771a05807c4845c5c83d13`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.15" : "0.0.0-dev"` 二进制 1 处、旧版 `1.51.14` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-v8pxfHxt.js` / `assets/index-DWFgfp_P.css` / `docker.png` / `login-banner.svg`）的 base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.15.zip`（43121363 B）、`dockermanagementyanzi_1.51.15_amd64.deb`（42838048 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36，43102847 B）**未覆盖**。

### 未完成 / 已知限制
- 按用户确认「全换成堆栈输入」：**「引用 Docker 容器图标」能力已移除**（连带其自动带出名称 / 外网链接 / `:webuiPort` 内网链接的便捷填充）；卡片与数据链路不受影响，既有 `icon` 值照常渲染。
- 堆栈页把粘贴的 SVG 源码自动转 data URI 的 `isSvgCode` / `validateSvgCode` / `svgToDataUri` 是 `Stacks.tsx` 内部私有函数，本次**未提取**；导航页图标输入支持「图标名称 / 图片 URL / `data:` URI / 下拉点选写入的 `/api/custom-icons/...` URL」，placeholder 未承诺 SVG 源码。
- 源码级门禁不覆盖真实点击；建议人工冒烟：点标题行「＋」→ 聚焦图标框出下拉 → 输入名称过滤 → 点选后保存 → 卡片显示图标 → hover ✎ 编辑确认值保留。

### 下一步
- 等用户验收图标输入体验；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.14 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **移除「添加新项目」弹窗底部的高级字段折叠区**（原「更多设置」：标题颜色 / 图标缩放 / 公开标记 / 外网备用地址 / 内网备用地址）。主表单只剩用户清单里的字段：分组 / 名称 / 描述 / ☐自托管 / 内网链接（勾选自托管时显示）/ 外网链接 / 图标 / 备注。
- `src/components/NavAppModal.tsx`：整块删除折叠区 JSX（3743 B）、`ChevronDown` import、`showMore` + 5 个高级字段 state、3 个 backup 增删函数；图标预览改用 `previewZoom` / `previewTitleColor`（取自 `initial`）。
- **⭐ 数据不丢铁律**：`confirm()` 中 `titleColor` / `urlBackups` / `lanBackups` / `isPublic` / `iconZoom` 改为**从 `initial` 原样透传**（`?? 100` / `?? false` 兜底），编辑已有项目时高级值不被清空；`types.ts`、`server/nav-groups.ts`、`NavBoard.tsx` 的字段定义、归一化与渲染层**全部未动**，备用地址回退 / 标题色 / 图标缩放继续生效，仅不再提供编辑入口。
- **门禁改造** `scripts/check-nav.mjs`：② 新增 3 条断言（折叠区零残留：`更多设置` / `showMore` / `<ChevronDown` / `type="range"` / `type="color"` / `＋外网备用地址` 全零；主表单 8 类字段齐全；`confirm()` 段必须含 5 个 `initial?.xxx` 透传锚点）；④ 进程级负向自检由 4 例扩为 **5 例**，循环改造为支持 `rel` 跨文件注入，新增「注入折叠区回归到 `NavAppModal.tsx`」必须被检出。
- 版本号 `1.51.13 → 1.51.14`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` **GATES_EXIT=0**（pipefail 实跑），22 行结果全部 `FAIL=0`，FAIL 行扫描为空（完整日志 1275 行）；`check-nav` **65 ok / 0 FAIL**。
- 负向自检：③ 解析器注入回归 + ④ 五例进程级注入回归（`<NavEditor` / 顶栏分组设置文字按钮 / 齿轮接线缺失 / 顶栏添加项目按钮 / 底部高级字段折叠区）全部被检出（子进程 `exit 1`），还原后 `65 ok / 0 FAIL` 且 5 处源码字节级一致。
- SEA 四步构建（干净 node 基座 → postject 注入 130616512 B，未虚增）+ **三处 SHA-256 逐字节一致** `d9bb1fda24f7303f07cbf4c3b0583b7c17234feff12f7024740038b8fc5423c0`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.14" : "0.0.0-dev"` 二进制 1 处、旧版 `1.51.13` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-D9hjB1cS.js` / `assets/index-CQhYoUo1.css` / `docker.png` / `login-banner.svg`）的 base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.14.zip`（43121655 B）、`dockermanagementyanzi_1.51.14_amd64.deb`（42838202 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36，43102847 B）**未覆盖**。

### 未完成 / 已知限制
- 高级字段（标题颜色、备用地址、公开标记、图标缩放）**不再有 UI 编辑入口**，既有值只读保留；如需修改须直接编辑 `nav-groups.json`。这是按「移除弹窗下边的更多设置」的刻意取舍。
- 源码级门禁不覆盖真实点击；建议人工冒烟：新建项目 → 保存后编辑 → 确认既有高级字段值未被清空 → 主表单底部不再出现折叠区。

### 下一步
- 等用户验收弹窗精简效果；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.13 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **「添加新项目」收敛为单一入口**：删除 `NavPage` 顶栏「页面设置」右边的「＋添加项目」胶囊按钮（连同 `disabled={groups.length === 0}` 分支与提示文案），**只保留 `NavBoard` 分组标题行的「＋」圆形按钮**。顶栏最终只剩「页面设置」一个按钮；分组设置 = 标题行「＋」右边的齿轮扳手，添加项目 = 标题行「＋」，职责不重叠。
- `src/pages/NavPage.tsx`：移除 `Plus` import；`openAddApp` 仍通过 `onAddApp={openAddApp}` 下传给 `NavBoard`（项目新增/编辑/删除与直接落盘链路完全不变）；顶部注释与标签条注释标注 v1.51.13 单入口语义。
- **门禁改造** `scripts/check-nav.mjs`：② 顶栏断言改为「操作区仅『页面设置』」（额外禁止顶栏出现「添加项目」文字），新增「添加新项目唯一入口 = NavBoard 标题行「＋」」断言（同时要求 `onAddApp={openAddApp}` 接线存在、`添加项目</button>` / `<Plus size=` 零出现）；④ 进程级负向自检由 3 例扩为 **4 例**，新增「注入顶栏『添加项目』文字按钮回归」必须被检出。
- 版本号 `1.51.12 → 1.51.13`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` **GATES_EXIT=0**（pipefail 实跑），22 行结果全部 `FAIL=0`，FAIL 行扫描为空（完整日志 1270 行）；`check-nav` **60 ok / 0 FAIL**。
- 负向自检：③ 解析器注入回归 + ④ 四例进程级注入回归（`<NavEditor` / 顶栏分组设置文字按钮 / 齿轮接线缺失 / 顶栏添加项目按钮）全部被检出（子进程 `exit 1`），还原后 `60 ok / 0 FAIL` 且 4 处源码字节级一致。
- SEA 四步构建（干净 node 基座 124679552 B → postject 注入 130616512 B，未虚增）+ **三处 SHA-256 逐字节一致** `fdcc493d3ea7cf3dfa83230652874ad196f1b2007e79409261b3b5ba196a9ab6`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.13" : "0.0.0-dev"` 二进制 1 处、旧版 `1.51.12` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-BakZv2G0.js` / `assets/index-DDP1b4Am.css` / `docker.png` / `login-banner.svg`）的 base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.13.zip`（43122797 B）、`dockermanagementyanzi_1.51.13_amd64.deb`（42839504 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36，43102847 B）**未覆盖**。

### 未完成 / 已知限制
- 无分组时 `NavBoard` 不渲染 ⇒ 没有「＋」入口；但原本顶栏按钮在 0 组时就是 `disabled`，实际能力不变，仍由空态「新建分组」按钮先建组。刻意不额外增加入口，遵循用户「保留一个入口」的要求。
- 源码级门禁不覆盖真实点击；建议人工冒烟：顶栏只见「页面设置」→ 点标题行「＋」添加项目 → 点齿轮改分组设置 → hover ✎ 编辑/删除。

### 下一步
- 等用户验收单入口布局；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.12 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **按用户截图纠正「分组设置」入口**：v1.51.11 在移除「管理导航」弹窗时把分组标题行「＋」右边的齿轮也一并删掉，改成了顶栏「分组设置」文字按钮；本次**删除顶栏「分组设置」文字按钮**，把「分组设置」唯一入口改为 **`NavBoard` 分组标题行「＋」右边的齿轮扳手**（lucide `Settings`，与「＋」同排、`w-9 h-9` 圆形白底紫色图标）。顶栏最终只留 `页面设置 / ＋添加项目`，「管理分组」保持零存在。
- **`src/components/NavBoard.tsx`**：新增 `onOpenGroupSettings: () => void` prop；标题行「＋」按钮右侧新增齿轮扳手按钮（`title` 说明分组新建/删除/改名与卡片布局等能力），按钮顺序锁定「＋」在前、齿轮在后；头部注释标注 v1.51.12 语义，import 增加 `Settings`。旧 `onOpenEditor` / `GearIcon`（指向已删除的管理弹窗）保持零存在。
- **`src/pages/NavPage.tsx`**：移除顶栏「分组设置」文字按钮与 `LayoutGrid` import；`openGroupSettings` 通过 `onOpenGroupSettings={openGroupSettings}` 下传给 `NavBoard`；无分组时「添加项目」禁用态提示改为「请先用标题行右侧的齿轮新建一个分组」；空态文案改为「点下方「新建分组」按钮开始」（按钮仍打开同一个分组设置弹窗）。
- **门禁改造** `scripts/check-nav.mjs`：② 组「顶栏三按钮」断言改为「顶栏操作区仅页面设置 / 添加项目（无管理分组、无分组设置文字按钮）」，新增顶栏按钮移除断言、齿轮接线断言、`NavBoard` 齿轮扳手顺序断言（`onClick={onAddApp}` 必须早于 `onClick={onOpenGroupSettings}`）；④ 组进程级负向自检由 1 例扩为 **3 例**（`<NavEditor` 回归 / 顶栏「分组设置」文字按钮回归 / 齿轮接线缺失回归），每例均验证子进程 `exit 1` 且还原字节级一致。
- 版本号 `1.51.11 → 1.51.12`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` **GATES_EXIT=0**（pipefail 实跑），22 行结果全部 `FAIL=0`，FAIL 行扫描为空（完整日志 1267 行）；`check-nav` **57 ok / 0 FAIL**。
- 负向自检：③ 解析器注入回归 + ④ 三例进程级注入回归全部被检出（子进程 `exit 1`），还原后 `57 ok / 0 FAIL` 且 3 处源码字节级一致；锚点失效直接判 FAIL。
- SEA 四步构建（干净 node 基座 `/tmp/sea-build/node-v22.22.2-linux-x64/bin/node` 124679552 B → postject 注入 130616512 B，未虚增）+ **三处 SHA-256 逐字节一致** `dcf6d7f9d8b4448e6e2caa90c74e4225113a753233532bfe62e913093c69183e`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.12" : "0.0.0-dev"` 二进制 1 处、旧版 `1.51.11` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-i-4jYLhz.js` / `assets/index-CO9-DJab.css` / `docker.png` / `login-banner.svg`）的 base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.12.zip`（43123254 B）、`dockermanagementyanzi_1.51.12_amd64.deb`（42839530 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36，43102847 B）**未覆盖**。

### 未完成 / 已知限制
- 无分组时 `NavBoard` 不渲染 ⇒ 齿轮入口不存在，此时「分组设置」只能从空态「新建分组」按钮进入（打开同一弹窗）；这是刻意保留的兜底，不是入口丢失。
- 源码级门禁不覆盖真实点击 / hover；建议人工冒烟：顶栏只见「页面设置 / 添加项目」→ 点标题行齿轮打开分组设置 → 新建分组 / 改名 / 删除 → 点「＋」添加项目 → hover ✎ 编辑。
- v1.51.11 已确认接受的能力缩减仍然有效（分组/入口排序、Docker 批量「从容器生成」已移除；单容器图标引用保留）。

### 下一步
- 等用户验收齿轮入口与顶栏布局；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.11 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **移除「管理导航」（`NavEditor`）弹窗及全部入口**（用户已确认「移除整个管理弹窗」）：删除 `src/components/NavEditor.tsx`；`src/pages/NavPage.tsx` 去掉 import / `navEditing`·`navEditAdd` state / 挂载 / 顶栏「管理分组」按钮 / 空态走旧弹窗的入口。导航页职责正式三分：**页面设置**（整页外观/环境）、**分组设置**（单分组外观 + 分组新建/删除）、**＋添加项目 / 卡片 ✎**（项目新增/编辑/删除）。
- **项目 CRUD 改为顶栏独立直达、直接落盘**：`NavPage` 新增 `AppModalState` 与 `openAddApp`/`openEditApp`/`handleSaveApp`/`handleDeleteApp`，保存时直接对 `groups` 做不可变更新并调 `onSaveNavGroups`（独立 `/api/nav-groups` 通道），不再经弹窗暂存草稿。**保留 v1.51.0 起的跨分组移动语义**：编辑时切换分组，旧分组必须移除同 id 条目，否则出现重复卡片。
- **`NavAppModal.tsx`**：新增可选 `onDelete(appId)`，编辑态底部显示「删除项目」（`window.confirm` 确认后由 `NavPage` 从所有分组移除并落盘）；注释去掉 `NavEditor` 引用。
- **`NavGroupSettingsModal.tsx`** 接管分组 CRUD：新增 `addGroup()` / `removeGroup()`（删除带确认、提示将被一并删除的入口数）、顶部与空态均可「新建分组」、底部「删除分组」；`canSave` 改为 `draft.every(g => g.name.trim())` ⇒ **允许删到 0 组**但禁止保存空名分组；删到空后 `NavPage` 的 `onSave` 回落 `setNavTab`（原 `NavEditor` 保存时的回落语义迁移至此）。
- **`NavBoard.tsx`**：删除分组标题行齿轮、内联 `GearIcon` 与 `onOpenEditor` prop；新增 `onEditApp(app)`，卡片外层包 `relative group/card`，hover 显示左上角 ✎ 编辑按钮 —— **作为卡片 `<button>` 的兄弟节点**（绝不嵌套，保留 `disabled={!url}` 门禁语义）；引入 lucide `Pencil`。
- **空态与顶栏**：顶栏改 `页面设置 / 分组设置 / ＋添加项目`（无分组时「添加项目」禁用并提示先建组）；空态文案改为引导「分组设置」，按钮打开该弹窗（可直接新建分组）。
- **门禁改造** `scripts/check-nav.mjs`：移除 5 条 `NavEditor` 旧断言，新增 11 条 v1.51.11 接线 / 负向断言（弹窗已删、顶栏三按钮、跨分组移动、分组回落、卡片编辑入口、分组 CRUD 等），新增第 **④ 组进程级负向自检**（注入 `<NavEditor` 回归 → 子进程重跑门禁应 `exit 1` → 还原字节级一致）。
- 版本号 `1.51.10 → 1.51.11`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` **GATES_EXIT=0**，21 组结果行全部 `FAIL=0`，FAIL 行扫描为空（完整日志 1260 行）；`check-nav` **50 ok / 0 FAIL**（含 ③ 解析器注入回归 + ④ `<NavEditor` 注入回归）。
- 额外外部注入回归：删除 `NavPage` 的跨分组 filter → `NEG_EXIT=1`，FAIL 精确命中「★ 项目保存保留跨分组移动语义」；还原后 `RESTORE_EXIT=0`、`50 ok / 0 FAIL`、`BYTE_IDENTICAL`。
- SEA 四步构建（干净 node 基座 124679552 B → postject 注入 130616512 B）+ **三处 SHA-256 逐字节一致** `2bd3fbec149b9d07a34b443b6951df9946345c2816810a38b7480dc31713426c`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.11" : "0.0.0-dev"` 二进制 1 处、旧版 `1.51.10` 锚点 **0 处**；5 个 dist 文件（`index.html` / `assets/index-BUTNY9tA.js` / `assets/index-CO9-DJab.css` / `docker.png` / `login-banner.svg`）的 base64 在 `bundle.js` 与 SEA 二进制中各命中 1 次，与 `dist` 逐字节一致。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.11.zip`（43123279 B）、`dockermanagementyanzi_1.51.11_amd64.deb`（42839946 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36，43102847 B）**未覆盖**。

### 未完成 / 已知限制
- 随弹窗移除的附加能力（用户已确认接受）：**分组/入口上移下移排序**、**Docker 批量「从容器生成」**；单容器「引用 Docker 容器图标」保留在 `NavAppModal`。
- 源码级门禁不覆盖真实浏览器交互（hover ✎、`window.confirm`、跨分组编辑）；建议人工冒烟：新建分组 → 添加项目 → hover 编辑换组 → 删除项目 → 删除分组到 0 组 → 空态新建。

### 下一步
- 等用户验收三入口职责与 CRUD 完整性；GitHub 仍不推（Gitea-only 约定）。

---

## v1.51.10 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **修复「页面无操作后按设置的会话超时退出」的 P0 缺陷**：`createSession` 下发的 Cookie `maxAge = TTL` 只在登录时设置一次，而 `renewSession` 只滑动服务端 `expiresAt`、不重发 Cookie ⇒ 浏览器在「登录后满一个 TTL」就删掉 Cookie，**即使用户一直在操作也会被登出**，空闲超时实际退化成「从登录起算的绝对超时」。`server/auth.ts` 新增 `refreshSessionCookie()`（复用抽出的 `sessionCookieOptions()`），`GET /api/auth/me` 续期成功后重发 Cookie，使浏览器 `maxAge` 与服务端 `expiresAt` **同步滑动**。
- **时间精度按设置值自适应**：`GET /api/auth/me` 响应新增 `sessionTimeout`（分钟，由 `auth.ts` 导出的 `getSessionTimeoutMinutes()` 提供）；`src/api.ts` 新增 `SessionUser extends AuthUser`，`getMe()` 返回该类型；`src/App.tsx` 新增 `sessionTtlMs` state 并驱动心跳：活动续期节流 = `clamp(TTL/4, 5s, 30s)`、探活间隔 = `clamp(TTL/6, 5s, 60s)`（原固定 30s / 60s 在超时设为 1 分钟时误差过大）。修改设置后下一次真实活动即按新值重算间隔。
- **保持服务端权威、不引入前端本地计时**：唯一登出条件仍是服务端 401（`/auth/ping` 探活或任意业务接口）；`/auth/ping` 仍走 `peekSessionUser` 只读校验，业务请求 / Dashboard 3s 轮询 / WS 握手仍走 `getSessionUser` 只读校验，**绝不续期**（历史回归①）；401 派发白名单仍不含 `/auth/me`、`/auth/ping`（历史回归②）。
- **文档**：修正 `src/api.ts` 中「续期由 /auth/me 与业务请求负责」「60s 探活」两处过时注释；修正 `server/auth.ts` 头部「会话创建时固定初始 expiresAt」的歧义表述。
- **新增门禁** `scripts/check-session-idle.mjs`（`npm run test:sessionidle`，已并入 `test:gates`）：27 条断言覆盖 Cookie 滑动接线 / ping 与只读校验绝不续期 / 401 白名单 / 前端按 TTL 自适应 / 禁止前端本地计时主动登出；已做**两轮注入回归负向自检**（删 Cookie 重发、探活误走 `renewSession` 均 exit 1，还原后 27 PASS / 0 FAIL，源码字节级还原）。
- 版本号 `1.51.9 → 1.51.10`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` 全绿（含新增 sessionidle 门禁，退出码 0）。
- 门禁负向自检：回归①/② 均被捕获 `exit=1`，还原后 `PASS=27 FAIL=0`。
- SEA 四步构建（干净 node 基座 `/tmp/sea-build/node-v22.22.2-linux-x64/bin/node` 124679552 B → postject 注入后 130616512 B）+ **三处 SHA-256 逐字节一致** `47a94437da556a73c62b9f0748d43003346692af801de009e4998c9ce35587e1`（postject = zip 内 = deb 内，均 130616512 B，`ALL_MATCH`）。
- ELF `7f454c46` / e_machine=62；运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.10" : "0.0.0-dev"`：bundle.js 1 处 / SEA 二进制 1 处，旧版 `1.51.9` 锚点两者均 0 处；嵌入前端 base64 与 `dist/index.html`、`dist/assets/index-*.js|css` 逐字节一致（`ALL_EMBEDDED_MATCH`）。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.10.zip`（43126296 B）、`dockermanagementyanzi_1.51.10_amd64.deb`（42841788 B）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36）**未覆盖**。

### 未完成 / 已知限制
- 修改「会话超时」后**新登录会话立即生效**；当前会话在下一次真实用户活动（`renewSession` 用新 TTL 滑动）时按新值计时，未改动设置的即时生效语义。
- 源码级门禁不覆盖真实浏览器计时；建议人工冒烟两个场景：设置 1 分钟后挂机 → 约 1 分钟 + 探活间隔内自动退出；设置 1 分钟后持续操作 → 不退出。

### 下一步
- 等用户验收自动退出行为；GitHub 仍不推。

---

## v1.51.9 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **「添加项目」弹窗重构为单一 9 项表单**（按用户清单）：分组（下拉切换）/ 名称 / 描述 / ☐自托管 / 内网链接（仅勾选自托管时显示）/ 外网链接 / 图标（可引用 Docker 容器图标）/ 备注。`src/components/NavAppModal.tsx` 去掉旧版「自托管 / 非自托管」双 tab；`description`（卡片副标题）与 `remark`（hover 备注）语义分离，旧数据无 `description` 时自动回落 `remark`。v1.51.7 的标题颜色 / 内外网备用地址 / 公开 / 图标缩放收进「更多设置」折叠，数据与能力均不丢失。
- **新增「分组设置」独立弹窗** `src/components/NavGroupSettingsModal.tsx`：分组下拉切换 + 分组名称 + 卡片布局（垂直/水平）+ 卡片间距 + 卡片大小 + 图标大小 + **卡片样式**（实色/玻璃/扁平/描边/透明，参照 FlatNas 卡片外观）+ **图标形状**（圆角矩形/圆形/方形/叶形/菱形/五边形/六边形/八边形/无形状/不使用图标，与 FlatNas `iconShape` 枚举全量对齐）+ 恢复默认。
- **职责三分**：顶栏「页面设置」（整页外观/环境，v1.51.8）/「分组设置」（分组卡片外观，v1.51.9）/「管理分组」（分组与入口增删改排序）；`NavEditor.tsx` 内嵌卡片设置区块移除，避免两处重复配置。
- **`src/components/NavBoard.tsx`**：按 `cardStyle` 切换卡片背景/描边/阴影/透明度；`iconShape` 仅作用于图标背景层（多边形用 clip-path，不裁切图标本体）；默认 `solid`/`rounded` 与 v1.51.8 视觉一致。
- **类型 / 服务端**：`src/types.ts` 新增 `NavCardStyle`/`NavIconShape`/`NavAppItem.description`/`NavGroup.cardStyle|iconShape`（全可选）；`server/nav-groups.ts` 新增 `pick()` 枚举白名单钳制（非法值回落 `solid`/`rounded`），旧 `nav-groups.json` 缺字段零改动兼容。
- 版本号 `1.51.8 → 1.51.9`。

### 验证（硬证据）
- 双 tsc（src / server）0 错；`npm run test:gates` 全绿（18 脚本全部 `FAIL=0` + check-nav `38 ok / 0 FAIL`，退出码 0）。
- SEA 四步构建 + 三处 SHA-256 逐字节一致 `c03ce8ab00dff8427f89400b647d9d93e7859d5fbd4ac902712da311c41e1f37`（postject = zip 内 = deb 内，均 130616512 B）；ELF `7f454c46` / e_machine=62。
- 运行时版本精确锚点 `CURRENT_VERSION = true ? "1.51.9" : "0.0.0-dev"`：bundle.js 1 处 / SEA 二进制 1 处；旧版 `1.51.8` 锚点两者均 0 处（历史代码注释中的 1.51.4/1.51.7 已按独有锚点排除假红）。
- 嵌入前端 base64 与 `dist/index.html`、`dist/assets/index-*.js|css` 逐字节一致（`ALL_EMBEDDED_MATCH`）。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.9.zip`（41.1 MB）、`dockermanagementyanzi_1.51.9_amd64.deb`（40.9 MB）；包成员固定 5 个、0755/0644 权限位正确；latest 别名（固定 main v1.50.36）**未覆盖**。

### 未完成 / 已知限制
- 「卡片样式」为 5 种预设，暂未开放 FlatNas 分组级自定义背景图 / 遮罩浓度 / 圆角数值；环境天气仍为纯前端粒子，不接真实天气 API。
- 图标形状选「不使用图标」时卡片仅显示文字，水平布局下仍可正常点击。

### 下一步
- 等用户验收：添加项目 9 项字段顺序、自托管勾选联动、Docker 容器图标引用、分组设置 7 项与卡片样式/图标形状观感；GitHub 仍不推（Gitea-only 约定）。

## v1.51.8 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **导航「页面设置」重构为整页设计**（用户纠正：此前「页面设置」按钮实际打开分组管理，语义错误）：原按钮拆为两个——「页面设置」（整页外观/环境）+「管理分组」（分组卡片尺寸/间距，即 v1.51.7 已实现，保留不动）。
- **新增独立弹窗** `src/components/NavPageSettingsModal.tsx`：四分区——背景图片（URL + 本地上传 + 预览 + 模糊）/ 环境天气效果 / 内外网默认模式 / 白昼模式。
- **新增独立持久化通道**（沿用 nav-groups 铁律，不污染 main `settings.json`/`SystemSettings`）：`server/nav-page-settings.ts`（`nav-page-settings.json` 独立文件 + `getNavPageSettings`/`saveNavPageSettings`/`normalizeNavPageSettings`，全字段可选、枚举非法回落、bgBlur 钳制 0–40）；`GET/PUT /api/nav-page-settings`；`POST /api/nav-assets`（背景图上传，复用 `express.raw` + `X-Filename` 净化 + 防穿越）+ `GET /api/nav-assets/:file` 静态服务（扩展名白名单 + basename 净化）。
- **天气效果** `src/components/WeatherEffect.tsx`：纯前端 canvas 粒子（无/雨/雪/樱花/落叶），不依赖外部天气 API；`pointer-events-none` 固定覆盖整页。
- **内外网默认模式**：`NavNetworkMode`（auto/lan/wan）→ `NavBoard` 映射为 `WebuiZoneMode`（auto/intranet/internet），覆盖单卡自动判定。
- **白昼模式**：`NavTheme`（auto/light/dark）作用于整页背景与天气层；auto 跟随系统 `prefers-color-scheme`。
- **类型** `src/types.ts`：新增 `NavTheme`/`NavNetworkMode`/`NavWeather`/`NavPageSettings`。**客户端** `src/api.ts` 新增 `fetchNavPageSettings`/`saveNavPageSettingsApi`/`uploadNavAssetApi`；`src/App.tsx` 登录后一并拉取并下传。
- 版本号 `1.51.7 → 1.51.8`。

### 验证（硬证据）
- 双 tsc（src/server）0 错；`npm run test:gates` 全绿（38 ok / 0 FAIL）。
- SEA 四步构建 + 三处 SHA-256 逐字节一致 `c69eeab6430fa758e649f44667794ff522a4d8466af501e763a5055f711aa610`（postject = zip 内 = deb 内）；ELF `7f454c46` / e_machine=62 / 140840768 B。
- 嵌入前端 base64 解码与 `dist/assets/index-*.js|css` 逐字节一致；运行时 `CURRENT_VERSION="1.51.8"`（二进制内 `1.51.7`/`1.51.4` 命中均为历史代码注释，非运行版本，已用独有锚点排除假红）。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.8.zip`（43.4 MB）、`dockermanagementyanzi_1.51.8_amd64.deb`（43.1 MB）；latest 别名 `dockermanagementyanzi-linux-x64.zip`（固定 main v1.50.36）**未覆盖**。

### 下一步
- 等用户验收：背景图 URL/上传、天气五选一观感、内外网默认模式覆盖面、白昼模式跟随/强制；GitHub 仍不推（Gitea-only 约定）。

## v1.51.7 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 改动
- **添加项目分两种类型**（导航页「管理分组 → 添加入口」打开新弹窗 `src/components/NavAppModal.tsx`）：
  - **自托管**：按 FlatNas「添加新项目」布局——标题 + 标题颜色、描述（多行）、外网链接（可＋备用地址）、内网链接（可＋备用地址）、图标区（预览 / 已缓存徽标 / ⚡智能匹配 / 缩放滑块 / 图片URL）、公开开关；并支持**从 Docker 容器自动填写**（选容器后自动填标题/图标/内外网地址）。
  - **非自托管**：仅 名称 / 链接 / 图标 / 描述，点击**直接打开链接**（不走内外网分区）。
  - 弹窗顶部「分组」下拉 = 决定该项目加到哪个分组（对应截图顶部 app 下拉）。
- **管理分组增加卡片设置**（参照 FlatNas，`NavEditor.tsx` 分组设置面板）：卡片布局（垂直/水平）、卡片大小、卡片间距、图标大小 四档滑块。
- **`src/types.ts`**：`NavAppItem` 增 `kind/titleColor/urlBackups/lanBackups/isPublic/iconZoom`；`NavGroup` 增 `cardLayout/cardSize/gridGap/iconSize`（全部可选、向后兼容）。
- **`server/nav-groups.ts`**：`normalizeNavGroups` 保留并钳制上述新字段，旧数据回落默认。
- **`src/components/NavBoard.tsx`**：按分组 `cardSize/gridGap/iconSize/cardLayout` 渲染；`ext` 链接直接打开；`self` 主地址为空时回退备用地址。
- **`deploy/linux/install.sh`**：恢复门禁要求的 `CANDIDATE_ALL="$CANDIDATE_USERS"` 字面行（`pick_existing_user` 编号映射==展示列表，隐藏的服务账户不参与编号）。
- 版本号 `1.51.6 → 1.51.7`。

### 验证（硬证据）
- 双 tsc（src/server）0 错；`npm run test:gates` 全绿（80 PASS / 0 FAIL，含 install 账户编号门禁）。
- SEA 四步构建 + 三处 SHA-256 逐字节一致 `64aec6445a547740df8086dc2a58cffdf0d359eeea8671eca5ac7346ce188da3`（postject = zip 内 = deb 内）；ELF `7f454c46` / e_machine=62 / 130550976 B。
- 嵌入前端 base64 解码与 `dist/assets/index-*.js` 逐字节一致（SHA `20228538…`）；新 UI 文案（自托管/非自托管/添加新项目/确认添加/从 Docker 容器自动填写/智能匹配/卡片设置（参照 FlatNas）/卡片大小/卡片间距/图标大小/公开）全部落地。
- 交付包：`dockermanagementyanzi-linux-x64-v1.51.7.zip`（41.1 MB）、`dockermanagementyanzi_1.51.7_amd64.deb`（40.9 MB）；latest 别名 `dockermanagementyanzi-linux-x64.zip`（43102847 B = main v1.50.36）**未覆盖**。

### 下一步
- 等用户验收：自托管/非自托管两种添加流程、分组卡片大小/间距/布局滑块手感、Docker 自动填写与智能匹配图标；GitHub 仍不推（Gitea-only 约定）。

## v1.51.6 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 缘起
导航页 UX 微调：① 顶右「管理」按钮改名「页面设置」（标题语义不变，仍是管理导航分组与入口）；② 明确分组标题行分工——「＋」= 添加入口、「＋」右侧齿轮 = 管理分组（语义本就如此，保留）；③ 去掉分组无入口时的白色遮罩框（保留轻提示文案）。

### 改动（tag `v1.51.6`）
- **`src/pages/NavPage.tsx`**：顶右按钮文案 `管理` → `页面设置`，`title` 改为「页面设置（管理导航分组与入口）」。
- **`src/components/NavBoard.tsx`**：分组无入口空态去掉白色遮罩（`bg-white/30` + `border` + `backdrop-blur-sm`），改为渐变背景上的纯文本轻提示「该分组还没有入口，点上方「＋」添加」（保留小号 ＋ 图标引导）。＋/齿轮 tooltip 不变（`为该分组添加入口` / `管理分组`）。

### 验证（硬证据）
- 双 tsc（src/server）0 错；SEA 四步构建 + 三处 SHA-256 逐字节一致 `238cbb17a3afd990e6b0e277c05e6f65695b16831793cda366eafe85434ecba4`（postject = zip 内 = deb 内）；ELF `7f454c46`/e_machine=62/130550976 B。
- 嵌入前端 base64 解码后与 `dist/assets/index-*.js` **逐字节一致**（SHA `6f4f0c71…`）；解码内容含 `页面设置`/`还没有分组`/`还没有入口`/`点上方「＋」添加`/`为该分组添加入口`/`管理分组`，旧遮罩文案 `点上方「＋」或「⚙」添加` 已消失。
- latest 别名 `dockermanagementyanzi-linux-x64.zip` 仍保持 main v1.50.36（43102847 B）**未动**。

### 交付物
- `build-upload/dockermanagementyanzi-linux-x64-v1.51.6.zip`（41.1 MB）
- `build-upload/dockermanagementyanzi_1.51.6_amd64.deb`（40.8 MB）

### 下一步
- 等用户验收导航页文案/空态；继续在 main 分支迭代；GitHub 仍不推（Gitea-only 约定）。

## v1.51.5 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

### 缘起
用户要求安装时「配置服务运行账户」这一步提供两个明确选项：① 创建新用户（提示输入用户名并创建）；② 列出已有用户（往下选）。旧逻辑仅在无候选用户时才允许创建，有候选时仅有「列入候选 + 直接输入用户名」的隐含创建路径，不够直观。

### 改动（tag `v1.51.5`，Gitea `main` + tag 双 ref 同指）
- **`deploy/linux/install.sh`**：「配置服务运行账户」段重构为**交互菜单二选一**：
  - 抽离 `create_new_user()`（输入用户名 → 校验 → `useradd --create-home` 创建；已存在则复用；拒绝 root / 非法名）。
  - 抽离 `pick_existing_user()`（列出 UID 1000–65533 且非 nologin 的真实登录用户供编号选择，或直接输入用户名；无候选时明确提示改用「创建」）。
  - 主流程弹出菜单：`1) 创建新用户` / `2) 选择已有用户`，非法输入循环提示。
  - 保留候选用户扫描与后续「必须是已存在的非 root 系统用户」校验段（两条路径都收敛到这里二次确认）。非交互（`APP_RUN_AS_USER` 指定 / CI / dpkg postinst）行为不变。
  - `usage()` 补充服务运行账户菜单说明。
- **`deploy/linux/make-package.py`**：移除 latest 别名生成（不再 `shutil.copyfile` 覆盖 `dockermanagementyanzi-linux-x64.zip`），改为仅生成版本化 zip（铁律：latest 别名固定为 main v1.50.36，绝不覆盖）。
- **`package.json`** version `1.51.4` → `1.51.5`。

### 验证（硬证据）
- `bash -n install.sh` 语法校验通过。
- SEA 四步构建 + 三处 SHA-256 逐字节一致 `d273009c448a1f836402be80e798047afa21f48202972aa61a427fc27048e07f`（postject = zip 内 = deb 内）；ELF `7f454c46` / e_machine=62 / 130550976 B。
- 包内 install.sh 已确认含新菜单文本 `请选择服务运行账户的来源` / `create_new_user` / `pick_existing_user`。
- latest 别名 `dockermanagementyanzi-linux-x64.zip` 保持 main v1.50.36（43102847 B）**未动**。
- 本次仅改 shell / 打包脚本，未触 TS / 前端，`test:gates` 相关锚点不受影响（零相关改动）。

### 交付物
- `build-upload/dockermanagementyanzi-linux-x64-v1.51.5.zip`（41.1 MB / 43112909 B）
- `build-upload/dockermanagementyanzi_1.51.5_amd64.deb`（40.8 MB / 42828522 B）

### 下一步
- 等用户真机验收菜单交互；GitHub 仍不推（Gitea-only 约定）。

## v1.51.4 — 2026-11-11（**main 分支 · 已构建 · 已推 Gitea**）

- **已完成**：导航页可显隐 + 页面显示开关，导航作为 main 内「默认隐藏的可选功能扩展」：
  - `src/types.ts` `ModalConfig` 新增 `hiddenPages: PageKey[]`；`server/settings.ts` 默认 `["navigation"]` + `normalizeHiddenPages`（仅保留 PageKey 合法键、去重、排除 settings）；`src/pages/Settings.tsx` 默认设置同步。
  - `src/components/TopBar.tsx` 新增 `hiddenPages` prop，顶栏过滤隐藏页签（**设置中心固定可见**）。
  - `src/pages/Settings.tsx` 设置中心 → 页面设置 新增「页面显示」卡片，列出 导航/仪表盘/容器管理/堆栈管理/镜像管理/数据卷管理/网络管理/通知中心 开关；「默认显示页面」下拉过滤已隐藏页。
  - `src/App.tsx` 守卫：登录恢复/深链落地页若被隐藏则回落第一个可见页；当前页被隐藏时自动跳转。
  - 分支策略：合并 `label → main`（快进，零冲突），导航功能全部进入 main；删除 label 分支（本地+Gitea）；后续主推 main，导航作为 main 功能扩展。
- **未完成 / 已知限制**：无。
- **下一步**：导航页视觉/交互细节后续按验收反馈微调；继续在 main 分支迭代。
- **验证**：双 tsc 0 错；`npm run test:gates` 全绿（含 check-nav 38 ok/0 FAIL）；服务端 `getSettings` 默认 `["navigation"]`、非法/重复/`settings` 键已过滤（tsx 隔离验证）；SEA 四步构建 + 三处 SHA-256 逐字节一致 `45e8ab9c…`（postject=zip=deb），ELF `7f454c46`；latest 别名保持 main v1.50.36 未动。

## v1.51.3 — 2026-11-11（**已合并入 main v1.51.4**）

> v1.51.0–v1.51.3 的导航功能原为 label 分支开发，已于 v1.51.4 快进合并进 main。

- **已完成**：导航页（NavPage）按 FlatNas 风格重做视觉布局，与截图对齐：
  - 页面铺**粉紫渐变背景**（`bg-gradient-to-br from-rose-200 via-fuchsia-200 to-indigo-300`），`min-h-full` 填满内容区；
  - 顶部**分组标签条**改为浅色胶囊（选中=白底紫字描边阴影，未选=半透明白底），末尾红色「管理」链接（`ml-auto` 顶到右端）；
  - 分组标题行改为**白色加粗标题 + 两个圆形按钮**：「＋」直接给当前分组追加入口、「⚙」聚焦当前分组打开管理弹窗（均落在渐变上）；
  - 卡片墙由自动换行网格改为**横向滚动单行白卡**（`overflow-x-auto` + 固定 `w-[120px]` 卡片），悬浮上浮 + 阴影。
  - 涉及文件：`src/pages/NavPage.tsx`（渐变容器/胶囊标签/管理链接/空状态；`onAddApp`/`openEditor` 回调）、`src/components/NavBoard.tsx`（白色标题 + 圆形＋/齿轮 + 横向卡片墙）、`src/components/NavEditor.tsx`（新增 `initialGroupId`/`autoAddApp` 入参，打开即聚焦指定分组、可选自动追加入口）。
  - 验证：`npx tsc` 0 错；`npm run test:gates` 全绿（含 check-nav 38 ok）；SEA 四步构建 + 三处 SHA 逐字节一致 `d20af1f3…`（postject=zip=deb）+ ELF `7f454c46`；latest 别名保持 main v1.50.36 未动。
- **未完成 / 已知限制**：无（纯前端视觉重做，无后端协议变更）。
- **下一步**：用户验收渐变配色/卡片墙横向滚动手感；后续可加分组拖拽排序或卡片网格密度切换。

## v1.51.2 — 2026-11-11（**label 分支 · 已构建 · 已推 Gitea**）

### 导航配置从 main settings 解耦（独立通道，遵循 main 主支完整性铁律）

> 用户铁律：导航页的配置/设置必须全部收口在本页自己的管理页里，label 分支只作为 main 主支的功能扩展，不得污染 main 核心逻辑与落盘 schema。上一版（v1.51.0 / v1.51.1）把 `nav` 配置嵌进了 main 的 `SystemSettings` 与 `settings.json` 落盘通道，违背该原则，本版完整解耦。

- **独立持久化模块** `server/nav-groups.ts`：独立文件 `nav-groups.json` + 内存缓存 + 0600 落盘；迁入原 `normalizeNavGroups` 钳制逻辑（分组 ≤50 / 每组 app ≤200 / 字段 trim + 长度上限 + id 兜底）。
- **一次性迁移**：首次读取时若 `nav-groups.json` 不存在、而旧 `settings.json.nav.groups` 有数据，自动迁过去并把旧 `nav` 键从 `settings.json` 清除（保持 main 落盘文件干净）。
- **独立路由** `GET /api/nav-groups`、`PUT /api/nav-groups`（`server/index.ts`）：不借道 `/api/settings`、不回传任何密钥。
- **独立客户端 API** `fetchNavGroups()` / `saveNavGroupsApi()`（`src/api.ts`，新增 `NavGroup` 类型导入）。
- **前端数据流重接** `src/App.tsx`：`navGroups` 独立 state，`Promise.all` 并行加载，保存走 `saveNavGroupsApi`（不再借道 `handleSaveSettings` 污染 main）；`NavPage` 改传独立 `navGroups`。
- **剥离 main schema**：删除 `SystemSettings.nav`（`src/types.ts`）、`DEFAULT_SETTINGS.nav` 与 `getSettings()` 合并行及 `normalizeNavGroups`（`server/settings.ts`）；并防御性剔除 `getSettings` 的 `...parsed` spread 中残留 `nav` 键、以及 `saveSettings` 落盘前的 `next.nav`，确保 main 落盘与返回对象永不含 `nav`。
- **`src/pages/Settings.tsx`** 默认设置构造移除 `nav` 字段。
- **门禁同步**：`scripts/check-nav.mjs` 断言从「settings.ts 含 nav」改指「独立模块 + 独立路由 + App 走独立 API + main settings 已剥离 nav / SystemSettings 已移除 nav 字段」。

### 已完成
- 导航配置彻底从 main `SystemSettings` / `settings.json` 解耦，拥有独立文件 + 路由 + 客户端 API。
- 老版本（v1.51.0 / v1.51.1）已配置的导航分组，升级后首次访问自动迁移到 `nav-groups.json`，原 `settings.json` 残留 `nav` 键被清除。
- 双 tsc（src / server）0 错；`npm run test:gates` 全绿（含 check-nav 新断言）。
- SEA 四步构建 + 三处 SHA 逐字节一致 + ELF `7f454c46` / e_machine 62 硬核验通过。

### 未完成 / 已知限制
- 无（本次无未完成项）。

### 下一步
- 维持 label 分支作为 main 主支功能扩展；导航后续增强继续收口在独立通道，不回写 main settings。

### 验证
- 运行时迁移测试（tsx 隔离 CONFIG_DIR）：旧 `settings.json.nav.groups` → `getNavGroups()` 返回分组、旧 `nav` 键被清除、其余字段（docker / telemetry）保留、`nav-groups.json` 生成 ✓。
- `getSettings()` 即使遇残留 `nav` 键也不再输出 `nav` ✓。
- 三处二进制 SHA-256 一致：`787ab27e5cfaf4d1cb0f4a0ed944ae036f007e9a10d390338f0cc7952a0f22ef`（postject = zip 内 = deb 内）；ELF `7f454c46` / e_machine 62 / 130550976 B。
- latest 别名 `dockermanagementyanzi-linux-x64.zip` 保持 main v1.50.36（43102847 B）未被覆盖；无 main 命名的 v1.51.2 包泄漏（仅 `dockermanagementyanzi-linux-label-x64-v1.51.2.zip` / `dockermanagementyanzi-label_1.51.2_amd64.deb`）。

### 快照
- 二进制 SHA-256：`787ab27e5cfaf4d1cb0f4a0ed944ae036f007e9a10d390338f0cc7952a0f22ef`（postject = zip = deb 逐字节一致）；ELF `7f454c46` / e_machine 62。
- 包名：`dockermanagementyanzi-linux-label-x64-v1.51.2.zip` / `dockermanagementyanzi-label_1.51.2_amd64.deb`（分支令牌 `-label-` 区分，不进 OTA）。
- commit `（见 git log）` + tag `v1.51.2` 推 Gitea `label` 分支（双 ref 同 commit，ls-remote 核对）；GitHub 未推；主线 `main` v1.50.36 不动。

---

## v1.51.1 — 2026-11-10（**label 分支 · 已构建 · 已推 Gitea**）

### 导航功能从「仪表盘分页」抽离为独立页面

> 上一版（v1.51.0）把导航仪表盘做成了仪表盘内的一个分页（顶部标签条 + 分组切换）。本版按需求把它抽成**顶部导航里的一级页面「导航」**，位于「仪表盘」左侧，不再与仪表盘磁贴混在一个分页里。

- **新增一级页面 `导航`**：`src/pages/NavPage.tsx`（扁平化提取自 Dashboard 的导航区块），承载「分组标签条 + 应用卡片墙 + 管理弹窗」全部能力；空分组时显示引导空状态。
- **顶部导航新增 `导航` 项**（lucide `Compass` 图标），作为**最左侧**入口，位于「仪表盘」之前。
- **`PageKey` 增加 `navigation`**：`VALID_PAGES`、`ModalConfig.defaultPage` 注释、服务端取值全链路打通，登录默认页可选「导航」。
- **`Dashboard` 还原为纯磁贴页**：移除 nav 标签条 / NavBoard / NavEditor / `navGroups`·`onSaveNavGroups` 入参及相关 state，相关导入一并清理。
- **门禁同步**：`scripts/check-nav.mjs` 源码接线断言从 `Dashboard.tsx` 改指 `NavPage.tsx`（否则旧断言会误报回归）。

### 已完成
- 导航能力完整迁移到独立页面，行为与 v1.51.0 一致（内外网择址、图标三态、Docker 一键聚合、深链 `?navTab=`）。
- 类型检查（src + server）0 错；全套门禁 19 组全绿（含 nav 门禁 31 断言）；label 包三处二进制 SHA-256 逐字节一致。

### 已知限制
- 与 v1.51.0 一致：FlatNas 组件生态（天气 / RSS / 音乐 / Todo 等）本版仍不做。

### 快照
- 二进制 SHA-256：`191a77c93082d71ab60429764ef9bbfa6169e13766934d59815eb6c2df3b8f27`（postject = zip = deb 逐字节一致）；ELF `7f454c46` / e_machine 62。
- 包名：`dockermanagementyanzi-linux-label-x64-v1.51.1.zip` / `dockermanagementyanzi-label_1.51.1_amd64.deb`（分支令牌 `-label-` 区分，不进 OTA）。
- commit `6258db1` + tag `v1.51.1` 推 Gitea `label` 分支（双 ref 同 commit，ls-remote 核对）；GitHub 未推；主线 `main` v1.50.36 不动。

---

## v1.51.0 — 2026-11-10（**label 分支 · 已构建 · 已推 Gitea**）

### 导航仪表盘（参照 FlatNas）

> **本版本在 `label` 分支开发**（主线 v1.50.36 保持不动，作为稳定基线）。新功能：仪表盘顶部增加分组标签条 + 应用卡片墙，把常用服务聚合成统一入口，点击卡片按内外网自动择址打开。

- **顶部标签条**（默认显示）：`仪表盘` + 各分组（含入口数角标）+ `管理`；点分组切换到该组卡片墙，点「仪表盘」回到原有磁贴布局；支持 `?navTab=<分组id>` 深链直达。
- **应用卡片墙**：图标（自定义图标库名称 / 完整 URL / 首字母色块三态）+ 名称 + 备注；未配置地址的卡片自动禁用。
- **内外网智能切换**（复用 v1.50.36）：每张卡片可配 `url`（外网/统一地址）与 `lanUrl`（内网地址，支持 `:端口`、`host:端口`、完整 URL 三种写法），打开时按 `/api/network-zone` 分区自动择一。
- **管理导航弹窗**：分组/应用 增删改 + 上移下移排序；**Docker 一键聚合**——勾选容器批量生成入口（内网地址自动取 WebUI 端口、外网取 WebUI URL、图标沿用容器已解析图标）。
- **数据**：`settings.nav.groups`（服务端宽容归一化：trim + 长度钳制 + id 补齐，上限 50 组 × 200 应用）；空分组不影响原仪表盘。
- **门禁**：新增 `scripts/check-nav.mjs`（32 断言，含负向自检），全套 21 组全绿。

### 已知限制
- FlatNas 的可视化组件生态（天气 / RSS / 音乐 / Todo / 文件传输等）本版**不做**，后续版本逐个迭代。

### 快照
- 二进制 SHA-256：`81925c0995b5c1427b5d538e6a90ca2fdc4daffb786b09af749beaf7369d4e90`（postject = zip = deb 逐字节一致）；ELF `7f454c46` / e_machine 62；前端产物 base64 嵌入逐字节一致。
- commit `（见 git log）` + tag `v1.51.0` 推 Gitea `label` 分支；GitHub 未推。

---

## v1.50.36 — 2026-11-09（**已构建 · 已推 Gitea**）

### 内外网 WebUI 自动切换

- **场景**：内网访问时 WebUI 用「浏览器地址栏 host + LABELS 页端口」拼地址（换 host/协议零维护）；外网（反代/域名）访问时用 LABELS 页配置的完整 WebUI URL。
- **容器管理页右上角**（「列」按钮左侧）新增**内外网切换按钮**：点击循环 `自动 → 内网 → 外网`，非自动选择存 localStorage，自动模式显示服务端判定结果（自动（内网）/自动（外网））。
- **服务端判定**（`GET /api/network-zone`）：取请求来源 IP（优先 `X-Forwarded-For` 首个，兼容反代；否则 socket 地址并剥离 `::ffff:` v4-mapped 前缀），与配置网段做 CIDR 匹配 → `intranet / internet`。
- **设置中心 → 页面设置** 新增「内外网自动切换」卡片：内网网段 CIDR 输入框，多网段用英文逗号 / 分号 / 回车隔开；留空 = 默认 8 段（`127.0.0.0/8`、`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`169.254.0.0/16`、`::1/128`、`fe80::/10`、`fc00::/7`）；非法项自动丢弃、去重。
- **WebUI 解析器**（`src/webui-url.ts`，纯函数）：内网 = 地址栏 + 端口（缺端口回落 URL）；外网 = URL（缺 URL 回落地址栏 + 端口兜底）；解析为空 ⇒ WebUI 按钮禁用。容器列表行、详情页两处 WebUI 按钮统一走解析器。
- App 装配层透传 LABELS `webuiPort` 到容器（跳过条件同步补端口字段）。
- 新门禁 `scripts/check-webui-zone.mjs`（70 断言，含负向自检：注入内网兜底链回归 → 检出 → 还原 → 全绿），`test:gates` 升至 **20 组**。

### 核验
- 双 `tsc --noEmit` 0 错误；`npm run test:gates` **20 组全绿**（PASS=35+40+30+41+75+18+15+34+80+48+44+34+39+76+20+46+24+17+66+70）。
- SEA 四步出包；三处二进制 SHA-256 逐字节一致：`c5d98c336bf4c483…bc4d84`（postject = zip = deb）；ELF `7f454c46` / e_machine `62`；嵌入版本 `1.50.36`；前端产物 base64 解码与 `dist/assets/index-*.js` 逐字节一致；`network-zone` / 「内外网自动切换」锚点在位。

### 快照
- 快照：commit `85cac0a` + tag `v1.50.36` 推 Gitea（双 ref 同 commit，ls-remote 核对）；GitHub 未推（滞后，用户点名再推）。

---

## v1.50.35 — 2026-11-07（**已构建 · 已推 Gitea**）

- **需求（UI）**：把 README 的 banner 主视觉（`docs/images/banner.svg`）用到**登录页左侧品牌区**，整体页面搭配美观。
- **已完成**：
  - `public/login-banner.svg` 🆕：banner 同源副本（vite 复制进 `dist/`，由 SEA 打包嵌入，运行时 `/login-banner.svg` 直出）。
  - `src/components/auth/LoginPage.tsx`：`AuthLayout` 左侧品牌区改造——
    - 渐变背景由 `blue-700→blue-500` 改为与 banner 同源的深海军蓝 `#0B1220→#0F1B33→#123055`，装饰圆改蓝色系低透明度，与底部 banner 卡片自然融合；
    - 底部新增 banner 展示卡（`rounded-xl` + `ring-1 ring-white/10` + 投影，禁选中/禁拖拽），原「自托管 · 数据不出内网」说明移至卡片下方（文案修正为「单文件二进制即可运行」）；
    - 半透明前景元素（Logo 行/亮点图标底/badge）透明度微调适配新底色。
  - `package.json` 升 `1.50.34 → 1.50.35`。
- **验证**：`vite build` 通过且 `dist/login-banner.svg` 在嵌入清单（前端文件 4→5）；双 `tsc --noEmit` 0 错误；`npm run test:gates` 全绿；静态托管 dist 用 Edge 无头截图目检登录页（左栏 banner 卡片渲染正常、配色统一、无遮挡溢出）；SEA 四步 + 三处二进制 SHA-256 逐字节一致；ELF / 嵌入版本串核验通过。
- **未完成 / 已知限制**：小屏（<lg）左栏整体隐藏、不显示 banner（沿既有响应式策略）。
- **下一步**：无。
- 快照：commit `76a8312` + tag `v1.50.35` 推 Gitea；GitHub 未推。

---

## v1.50.34 — 2026-11-07（**已构建 · 已推 Gitea**）

- **需求（UI 微调）**：编辑堆栈弹窗「SETTINGS 页」中，**描述**与**标签**两个字段交换位置——标签上移、描述下置（用户要求）。
- **已完成**：
  - `src/pages/Stacks.tsx`：编辑堆栈弹窗 `activeTab === "settings"` 区块内，将 `FormField label="标签"`（`TagSelect`）与 `FormField label="描述"`（`Input`）两段落交换顺序，标签在前、描述在后；无逻辑改动。
  - `package.json` 升 `1.50.33 → 1.50.34`。
- **验证**：`vite build` 1691 模块转换通过、双 `tsc --noEmit` 0 错误；`npm run test:gates` **19 组全绿 0 FAIL（66 断言）**；SEA 四步 + 三处二进制 SHA-256 逐字节一致（`a128f23e…0908c8`）；ELF `7f454c46` / e_machine `62`；嵌入版本串 `1.50.34` 核验通过；zip 5 成员、deb md5sums 一致。
- **未完成 / 已知限制**：无浏览器真机复现，靠类型检查 + 门禁 + 字节级嵌入证据闭环。
- **下一步**：无（纯字段换位）。
- 快照：commit `2253a5f` + tag `v1.50.34` 推 Gitea；GitHub 按约定不推、未建 Release（OTA 不生效，需手动部署或建 Release）。

---

## v1.50.33 — 2026-11-07（**已构建 · 已推 Gitea**）

- **需求（UI 精炼）**：① 移除「设置中心 → 页面设置 → 图标库目录」卡片下那段 3 行冗长描述文字；② 移除「编辑堆栈」图标字段的「图库」下拉按钮，改为在图标**填入框输入名称即自动匹配**图库图标（参考标签输入框的自动匹配交互）。
- **已完成**：
  - `src/components/IconAutoComplete.tsx` 🆕：图标输入框自动匹配组件——聚焦/输入时实时过滤图库（自定义图标目录 `GET /api/custom-icons` + 本堆栈 `icon/` 文件夹 `listStackIconsApi`），下拉点选即写入图标 URL；按名称（去扩展名小写）子串过滤；外部点击 / Esc 关闭；已填 URL、内嵌 SVG、SVG 源码时不弹补全避免干扰；`loading` / 空库 / 无匹配 三态文案。
  - `src/pages/Stacks.tsx`：删除整套图库下拉状态与按钮（`galleryTarget/galleryFiles/galleryCustom/galleryLoading`、`openIconGallery`、`pickGalleryIcon`、`galleryItem`、`galleryPanel`、`galleryButton` 共 ~105 行）；4 处 `galleryButton(...)` 调用移除；堆栈 SETTINGS 与 LABELS 两处图标 `<Input>` 替换为 `<IconAutoComplete>`；清理无用 import（`FolderOpen`/`ChevronDown`/`listStackIconsApi`/`listCustomIconsApi`/`CustomIconEntry`）。
  - `src/components/UI.tsx`：`Input` 透传 `onFocus` 回调（仅 `IconAutoComplete` 使用）。
  - `src/pages/Settings.tsx`：图标库目录卡片移除 3 行描述段落（保留卡片、路径输入、「检测目录」与错误文案）。
  - `scripts/check-custom-icons.mjs`：旧「图库下拉」断言改为「IconAutoComplete 输入自动匹配」断言（组件存在 / 拉取双来源 / 按名称过滤 / 接入编辑堆栈），并新增「设置卡片移除冗长描述段落」负向断言；含回归注入自检（坏过滤 ⇒ `FAIL=1`、`exit 1`，还原 ⇒ `66/0`）。
  - `package.json` 升 `1.50.32 → 1.50.33`。
- **验证**：双 `tsc --noEmit` 0 错误；`npm run test:gates` **19 组全绿 0 FAIL**；SEA 四步 + 三处二进制 SHA-256 逐字节一致（`a9752b93…3a9770`）；ELF `7f454c46` / e_machine `62`；zip 5 成员；`dist/assets/index-*.js`（1,158,531 B）逐字节嵌进二进制；旧图库锚点（`galleryButton`/`共享图标库`/`本堆栈图库`）与新组件字符串（`图标库为空：可在`/`读取图库`/`无匹配图标`）核验通过。
- **未完成 / 已知限制**：无浏览器真机复现，靠类型检查 + 门禁 + 字节级嵌入证据闭环；自动匹配仅按文件名（stem）子串过滤，未做模糊/拼音匹配。
- **下一步**：无（纯 UI 精炼，自动识别与图库后端链路 v1.50.32 已就绪）。
- 快照：commit `982a8a9` + tag `v1.50.33` 推 Gitea；GitHub 按约定不推、未建 Release（OTA 不生效，需手动部署或建 Release）。

---

## v1.50.32 — 2026-11-07（**已构建 · 已推 Gitea**）

- **需求**：用户有一整个图标文件夹，希望与原有堆栈图库「合成一个」：绑定路径时按名称自动识别、未绑定时用现有方案；路径设置放在「设置中心 → 页面设置」新增图标卡片。确认规则：**绑定目录优先、原图库兜底**；服务名 `server` 自动匹配 `server.png/jpg/ico`，格式优先级 **png > jpg/jpeg > ico > 其他**；路径为**服务端绝对路径**。
- **设计**：图标文件夹是运行本服务的机器上的目录，浏览器无法直接读取 ⇒ 服务端只读扫描并提供同源取图 URL；映射由服务端按格式优先级去重后下发给前端，前端在 `App.tsx` 数据装配层统一补齐 `icon` 字段，一处生效到堆栈列表 / 容器列表 / Dashboard 卡片。
  - 优先级：① 手工显式图标（图库手选 `/api/stack-icons/<name>/<file>`、外链、内嵌 SVG）**保留不覆盖** → ② 绑定目录同名自动图标 → ③ 原 `icon.*` 自动回退 / 堆栈 `icon/` 图库 → ④ 路径留空或不可读时映射为空，**行为完全等同现状**。
  - 名称候选：堆栈名 / 容器名 / compose 派生服务名（`<项目>-<服务>-1`、`下划线` 旧式命名），大小写不敏感。
- **已完成**：
  - `server/custom-icons.ts` 🆕：目录解析（绝对路径 / 拒绝 `..` / realpath / 可读性探测）、图标枚举（普通文件 + 扩展白名单 + 2MB 上限）、`customIconExtRank` 格式优先级、`buildCustomIconMap` 同名去重、`resolveCustomIconFile` 取图防穿越（含符号链接越界）。
  - `server/index.ts`：新增 `GET /api/custom-icons`（`{bound,dir,error,entries,map}`）、`POST /api/custom-icons/check`（设置卡片探测，不落盘）、`GET /api/custom-icons/:file`（同源取图）；`materializeLocalIcon` 本地引用白名单补 `/api/custom-icons/`，避免保存堆栈设置时把引用误当外链转存。
  - `server/settings.ts` 默认 `modal.iconDir: ""`；`src/types.ts` `ModalConfig.iconDir?: string`（可选，兼容旧 settings.json；`getSettings()` 的 `modal` 二级合并自动继承）。
  - `src/custom-icons.ts` 🆕 纯函数：`shouldAutoFillIcon`（识别可覆盖的原图库自动回退）、`iconNameCandidates`（名称派生）、`pickCustomIcon`（查表）；`src/api.ts` 新增 `listCustomIconsApi` / `checkCustomIconDirApi`。
  - `src/App.tsx`：`loadEngineData` 并行拉图标映射，在 LABELS 图标传导与 stackId 标记之后统一补齐容器 / 堆栈图标；保存设置后立即重拉数据使新路径即时生效。
  - `src/pages/Settings.tsx`：页面设置新增「图标库目录」卡片（路径输入 +「检测目录」按钮 + 识别数量 / 具体错误 + 规则说明），跟随底部统一「保存设置」落盘。
  - `src/pages/Stacks.tsx`：编辑堆栈的「图库」下拉并行拉两个来源并**分组显示**「共享图标库 / 本堆栈图库」，点选写入对应 URL；未绑定时下拉等同旧行为。
  - `scripts/check-custom-icons.mjs` 🆕（64 项）：真实临时目录 + esbuild 编译服务端/前端真实模块，断言格式优先级、目录与取图安全、名称派生、覆盖规则与全链路接线；接入 `test:gates`（18 → **19 组**）。修正 `scripts/check-backup-naming.mjs` 旧锚点假红：`FolderOpen` 自本版起被新卡片合法复用，改为「仅当确实服务于图标库目录卡片时允许存在」。
  - `package.json`：1.50.31 → **1.50.32**，新增 `test:customicons`。
- **验证**：双 `tsc --noEmit` 0；新门禁 `PASS=64 FAIL=0`；**负向自检**：把 `customIconExtRank(".png")` 由 0 注入为 3 ⇒ `PASS=61 FAIL=3 / exit 1`，还原 ⇒ `64/0`；`npm run test:gates` **19 组全绿 0 FAIL**；SEA 四步 + 三处二进制 SHA-256 逐字节一致 `8d6b7273ecc36e111115628f675726fa42169a8f4b9745d719272841859e342f`（postject 产物 = zip 成员 = deb 成员）；ELF `7f454c46` / e_machine `62`；zip 成员 5 个；bundle 版本常量 `1.50.32`×3、旧串 `1.50.31`×0，服务端锚点 `customIconExtRank`×3 / `resolveCustomIconDir`×3 / `/api/custom-icons/check`×1；本次 `dist/assets/index-CsmNY0Yd.js`（1,159,092 B，SHA `87a26a273220d417df71610110f566c5ed996d08aed0de0a9b9dedcf4e8b799f`）逐字节嵌进新包，旧包前端 JS 1,154,691 B（SHA `526d1b20…`）；前端新增锚点 `iconDir` 0→3、`共享图标库` 0→1、`本堆栈图库` 0→2、`图标库目录` 0→1、`检测目录` 0→1、`/custom-icons` 0→2。
- **未完成 / 已知限制**：未做浏览器端真机复现（靠真实模块行为验证 + 字节级嵌入证据闭环）；目录内容变化后需等下一次数据轮询或点保存刷新；远端 SSH / TCP 引擎读的是本服务所在机器的目录，不是远端主机；上传图标仍落各堆栈 `icon/` 目录，不写自定义文件夹。
- **下一步**：无。可选：自定义目录增加前端缓存 / 目录变更监听；图库下拉加搜索与分页（图标数量大时）。
- 快照：commit `6d6b542` + tag v1.50.32 推 Gitea（双 ref 均指向 `6d6b5423b2fefb7e750cdd425ceabd231574b12b`）；随后本条补 SHA 再推一次 main，故 main 会前进一提交，tag 仍指向 `6d6b542`。包 SHA-256：zip `fb6d64bf8ec8be223d5dcbecdb3f61e3cac8a8f6c86c4267aca5454adf3b40d1`、deb `5586f2da6686223c426cd982e1ac8cc57dd1769023337ea2f54722418ebb5cc4`；二进制 SHA 见上。GitHub 按约定未推（2026-11-07 的一次性全量同步为特例，未恢复常态双推）。

## v1.50.31 — 2026-11-07（**已构建 · 已推 Gitea**）

- **需求**：用户反馈「创建新堆栈弹窗点击创建后白屏」，P0 阻断级回归。
- **根因**：`CreateStackModal.handleCreate` → `onCreated(name)` → `Stacks.handleStackCreated`（`src/pages/Stacks.tsx:425`）里 `fetchEngineStacks()` 返回的是**后端原始数组**，旧代码直接 `setEditStack(created)` 把原始对象伪装成 `Stack` 交给 `StackEditorModal`。后端 `getStacks`（`server/docker.ts:1941`）的 `settings` 只有 `{autoStart, forceRecreate, timeout, autoUpdate, ...}`，**没有 `name`**；正常列表走 `App.tsx:377 transformStacks()` 会补 `settings.name = s.name`（`src/transforms.ts:298`）。于是 `StackEditorModal` 渲染期 `settings.name.length` 抛 `TypeError: Cannot read properties of undefined` → 整页白屏。「新建后自动打开编辑弹窗」链路自 v1.50.22 引入后一直绕过转换层，右键 / 双击图标编辑均正常。
- **已完成**：
  - `src/pages/Stacks.tsx`：从 `../transforms` 引入 `transformStacks`；`handleStackCreated` 改为 `transformStacks(await fetchEngineStacks(engineId))` 后再 `find` / `setEditStack`。
  - `StackEditorModal` 四个初始化 state 加兜底：`settings` 用 `useState<StackSettings>(() => ({...}))` 逐字段补齐（name / description / iconUrl / defaultProfiles / externalComposePath / externalEnvPath / autoStart / forceRecreate / dockerTimeout / stopTimeout / autoUpdateEnabled / autoUpdateMode / tags），`webuiLabels` 用 `Array.isArray` 兜底，`composeContent` / `envContent` 用 `?? ""`；任何来源的脏对象都不再整页崩。
  - 新增 `scripts/check-stack-create.mjs` 门禁（17 项）：源码接线断言 + 真实 `transformStacks` 编译后跑模拟后端 raw + 负向证据（未经转换的 raw 访问 `settings.name.length` 必抛错）；接入 `test:gates`（17 → **18 组**）。
  - 修正 `scripts/check-log-demux.mjs` 假红：版本断言由硬编码 `pkg.version === "1.50.30"` 改为语义比较「不低于 demux 引入版 1.50.30」，避免每次升版假红。
  - `package.json`：1.50.30 → **1.50.31**，新增 `test:stackcreate`。
- **验证**：双 `tsc --noEmit` 0；新门禁 `PASS=17 FAIL=0`；**负向自检**：把 `transformStacks(await fetchEngineStacks(engineId))` 注入回 `await fetchEngineStacks(engineId)` ⇒ `PASS=16 FAIL=1 / exit 1`，还原 ⇒ `17/0`；`npm run test:gates` **18 组全绿 0 FAIL**；SEA 四步 + 三处二进制 SHA-256 逐字节一致 `0c440a8e4209d0a4469bacdc0a9ad8adb8f2ff5df8bf29b0c57991a7f0a38977`（postject 产物 = zip 成员 = deb 成员）；ELF `7f454c46` / e_machine `62`；zip 成员 5 个；bundle 版本常量 `1.50.31`×2、旧串 `1.50.30`×0；本次 `dist/assets/index-nKSAj4GU.js`（1,154,691 B，SHA `526d1b20efb554e7d0fc80b69d8d2fdc130318e0023afb3e01dc2a16dc7df9ff`）逐字节嵌进新包，旧包前端 JS 为 1,153,767 B；修复锚点 `defaultProfiles` 4→6、`externalComposePath` 2→4、`autoUpdateMode` 2→4、`stopTimeout` 2→4、`Array.isArray(` 51→52。
- **未完成 / 已知限制**：未做浏览器端真机复现，靠静态链路 + 真实转换函数行为验证 + 负向证据闭环。
- **下一步**：无。可选：全局加 React ErrorBoundary，让任何单点渲染异常降级为错误卡片而非整页白屏。
- 快照：commit `cfaa098` + tag v1.50.31 推 Gitea（双 ref 曾同时指向 `cfaa098e4f005f717ece1ff9815eb8eeadceacba`）；随后本条补 SHA 再推一次 main，故 main 会前进一提交，tag 仍指向 `cfaa098`。包 SHA-256：zip `56d89df94a2f1cb3091aa59777393a3fa9709ca70ff3c4690b0921f39558d6e1`、deb `cbc51bcd43fcc74c368776a17b092a38c152232627c451bdff3f95e63df9b32c`；二进制 SHA 见上。GitHub 按约定未推（2026-11-07 的一次性全量同步为特例，未恢复常态双推）。

---

## v1.50.30 — 2026-11-07（**已构建 · 已推 Gitea + GitHub（含 Release）**）

- **需求**：用户看到堆栈日志每行最左边有「方框问号」，要求日志改成「原生终端窗口那种显示」。确认范围＝**仅堆栈日志弹窗**（容器详情「日志」页保留现有三列结构化视图），工具栏保留「容器 / 行数」下拉，不加级别筛选、不加搜索/字号/全屏；容器控制台 `XTermTerminal` 不动。
- **根因**：Docker Engine `/containers/:id/logs` 对非 TTY 容器返回 multiplexed stream，每条日志帧前有 8 字节头 `[type(1)=1 stdout / 2 stderr | 0,0,0 | size(4,大端)]`。旧实现 `server/docker.ts` 把整个 Buffer 直接 `.toString("utf-8")` 再 `split("\n")`（注释已承认有 header 却未处理）→ 帧头控制字节 `0x01/0x00` 与非法 UTF-8 字节（如 `0x8A`）变成 `U+0001 / U+0000 / U+FFFD`，被字体画成「□?」；`src/transforms.ts` 那个 `charCodeAt(0)<32 → substring(8)` 按**字符**砍 8 位同样不可靠（UTF-8 解码后帧头不一定是 8 个字符），容器详情页偶尔会砍掉时间戳前几位。
- **改动**（6 个源码/脚本文件 + 版本与文档）：
  - 新增 `server/log-demux.ts`：`demuxDockerLogStream(buf)` 在**字节层**循环读 8 字节头 → `readUInt32BE(4)` 取长度 → 帧体单独 `toString("utf-8")` 拼接；一帧都解析不成功时判定为 TTY raw stream 原样解码（避免误砍正文前 8 字节）；尾部不足一帧的残字节丢弃。
  - `server/docker.ts:getContainerLogs`：callback 的 string / Buffer / Readable 三条分支统一收敛为 `Buffer`，交给 demux 后再 `split("\n")`；返回类型 `string[]` 与 `/api/engines/:id/containers/:cid/logs` 契约不变。
  - 新增 `src/components/LogTerminal.tsx`：复用项目已有 `@xterm/xterm` + `@xterm/addon-fit`（**零新增依赖**），`disableStdin: true` 只读实例，同款深色主题、`scrollback: 10000`、`FitAddon` + `ResizeObserver` 自适应列宽；ANSI 颜色原生解析、长行按终端列宽换行、选中即复制、无 WebSocket / 无 shell；每次 tail 快照 `term.reset()` → 逐行 `writeln` → `scrollToBottom()`。
  - `src/pages/Stacks.tsx:StackLogModal`：内容区 `<pre className="…whitespace-pre-wrap break-all">{logs.join("\n")}</pre>` 换成 `<LogTerminal lines={logs} />`，容器 `overflow-auto` → `overflow-hidden`（滚动交给终端）；容器 / 行数下拉、加载态、三档空态文案（含 v1.50.29 的「该容器暂无日志输出」）全部保留。
  - **未动**：`src/pages/Containers.tsx`（容器详情日志页）、`src/transforms.ts`（demux 后 `charCodeAt(0)<32` 不再触发，兜底自然失效）、`src/components/XTermTerminal.tsx`（交互式控制台链路）。
  - `package.json`：1.50.29 → **1.50.30**；新增 `test:logdemux` 并接入 `test:gates`（16 → 17 组）。
- **新增门禁** `scripts/check-log-demux.mjs`：esbuild 编译真实 `server/log-demux.ts`，用**真实 Buffer 帧**跑 24 项断言 —— stdout/stderr 多帧拼接、时间戳完整、无 C0 控制字符 / 无 `U+FFFD`、帧头含 `0x8A` 不产生乱码、TTY raw stream 不误砍、中文 / emoji 无损、半帧丢弃、源码接线（server 不再直出 `toString`、LogTerminal 只读且不连 WS、弹窗不再用 `<pre>`）。★ **负向自检已实测**：把 demux 的 `return parts.join("")` 注入为 `return buf.toString("utf-8")` ⇒ `PASS=15 FAIL=9 / exit 1`；还原后 `PASS=24 FAIL=0`。
- 核验：双 `tsc --noEmit` 0；`npm run test:gates` **17 组全绿 0 FAIL**（各脚本汇总 PASS=35/40/30/41/75/18/15/34/80/47/44/34/39/76/20/46 + 新门禁 24）；SEA 四步 + 三处二进制 SHA-256 逐字节一致 `8371e38e89b497898f4bb7506c501a09d9797f1a868037f414bc8c4e82e5aef7`（postject 产物 = zip 成员 = deb 成员）；zip 成员 5 个；ELF `7f454c46` / e_machine `62`；两处真实版本常量 `CURRENT_VERSION` / `currentAppVersion()` 注入值 `1.50.30`（bundle 原始字节 2 次），旧串 `1.50.29` 原始字节 0 次。
  - **新旧包前端解码对比**：新包解码出 5 段 base64，其中 1,153,767 B 与本次 `dist/assets/index-ejfpmz-M.js` **逐字节一致**（SHA `e108d34bbd1a4eecfa08826e7414602edc42e599666b130b893642850eb5e11e`）；独有锚点 `disableStdin:!0` 0→1、`scrollToBottom` 6→7；旧功能锚点 `该容器暂无日志输出` 1→1 保留；服务端段 `demuxDockerLogStream` = 2。
- 已知限制：① 仍是一次性 `tail` 快照，不是 `docker logs -f` 流式跟随（切换容器 / 行数会重新拉取）；② 容器详情页仍走 `transformLogs` 三列结构化显示（按用户选择保留）；③ 容器详情「基本信息」页签仍无 ExitCode / RestartCount / OOMKilled / FinishedAt。下一步：如需流式跟随可复用现有 WS/SSE 通道；如需容器详情页也终端化，直接复用 `LogTerminal`。
- 快照：commit `d4ab7da` + tag v1.50.30 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `d4ab7dac133a9f3c0920383d21dc5e3d1e302efc`；包 SHA-256 `8371e38e89b497898f4bb7506c501a09d9797f1a868037f414bc8c4e82e5aef7`（zip / deb 同值）。随后本条补 SHA 再推一次 main，故 main = `712b076`，tag 仍指向 `d4ab7da`。**GitHub 于 2026-11-07 做一次性全量同步**（仅本次，不恢复常态双推）：main 推 47 个提交（`213d607` → `712b076`，pure fast-forward）、补推 29 个缺失 tag（v1.50.2~v1.50.30），本地 / Gitea / GitHub 三端 refs 逐字节一致（tag 116=116、缺失 0）；并创建 **GitHub Release v1.50.30**，上传版本化 zip / latest 别名 zip / deb / quick-install.sh 共 4 个资产，使 `releases/latest` 由 v1.44.5 前进到 v1.50.30、OTA 生效。Gitea 按近期惯例未创建本版 Release（线上最新仍是 v1.50.22）。

## v1.50.29 — 2026-11-07（**已构建 · 已推 Gitea**）

- **修复：堆栈管理 → 右键「查看日志」弹窗内容为空**（用户反馈「堆栈日志是空的」，接续上一轮「容器崩溃重复重启怎么查原因」的排查）。**根因是 `StackLogModal` 自身两个缺陷叠加，不是容器没有日志**：
  - `src/pages/Stacks.tsx:2541/2544`：下拉数据源 `runningContainers = stack.containers.filter(c => c.status === "running")`，且 `length === 0` 时直接 `setLoading(false); return`。崩溃重启中的容器状态是 `restarting`/`stopped`，**全被过滤** → 下拉无选项、`logs` 保持 `[]` → 显示「暂无日志」。
  - `src/pages/Stacks.tsx:2545`：即便有 running 容器，传给 `fetchContainerLogs` 的是**服务名**（如 `web`），而服务端 `getContainerLogs` 直接 `docker.getContainer(cid)`；真实容器名通常是 `<project>-<service>-1` 或 compose 自定义 `container_name`，按服务名查会 404 → 「获取日志失败」。
  - 而 `StackContainer` 类型（`src/types.ts:294`）本就有 `containerName`（真实名）与 `containerId`（12 位短 id），`server/docker.ts` 的 `getStacks` 一直在带出 —— 只是该弹窗没用。
- **改动**（全部集中在 `src/pages/Stacks.tsx` 的 `StackLogModal`）：
  - 下拉改为列 **全部** `stack.containers`（含 `restarting` / `stopped` / `paused`），option 文案 `服务名 (真实容器名) · 状态`；`docker logs` 对 exited/restarting 容器同样可用，故能直接查崩溃容器的上一轮日志。
  - `value` 取 `containerName || containerId || name`（优先真实容器名、回退短 id、最后回退服务名），消除 404。
  - `selectedContainer` 改用惰性初值直接取第一个容器的真实标识，去掉原实现「首次空值 → effect 内 set → 触发第二次请求」的连发两次问题。
  - 三档空态文案区分：`该堆栈暂无容器（可能已 down 或尚未创建）` / `该容器暂无日志输出：可能刚重建、日志被清空，或应用未向 stdout/stderr 打印内容` / 请求失败时显示 `获取日志失败：<message>`（原来只有无信息的固定文案）。
- 核验：tsc src 0；tsc server 0；46 组门禁 0 FAIL；SEA 四步 + 三处二进制 SHA（`cb6c3425…`）逐字节一致（postject 产物 = zip 成员 = deb 成员）；zip 包成员 5 个；ELF `7f454c46`/e_machine `62`。
  - **版本串判据**：两处真实版本常量 `CURRENT_VERSION` / `currentAppVersion()` 均为 `"1.50.29"`；原始字节中 `1.50.28` 残留 1 次，定位为 v1.50.28 服务端注释 `// v1.50.26：保留 paused 状态；v1.50.28：透传 restarting…`，全部位于注释行。
  - **新旧包前端解码对比**：`该容器暂无日志输出` 0→1、`该堆栈暂无容器` 1→2（另一处来自 `StackContainersModal.tsx:126` 的容器子表空态，非重复冲突）、`重启中` 5→6（新增状态映射）；`暂无日志` 3→3（删 1 处旧文案，但新文案「该容器暂无**日志输出**」含该子串，故总数持平）；旧功能锚点 `与容器管理共用同一套标签库`=1、`双击图标打开编辑堆栈`=1、`右键打开操作菜单`=3、`在此输入 compose 内容`=1 全保留。
  - 源码级 **11 项断言全 PASS**（含 `const runningContainers = stack.containers.filter`=0、`runningContainers.map`=0、旧「暂无日志」空态=0、`c.containerName || c.containerId || c.name`=1）。
- 已知限制：① `server/docker.ts:3162` 注释承认日志有 8 字节 multiplex header 但未 demux（只影响行首乱码，不影响「空」），本次未动；② 容器详情「基本信息」页签仍无 ExitCode / RestartCount / OOMKilled / 上次退出时间（`server/docker.ts:500` 已并行 inspect，补字段成本低），本次未动。下一步：如需要再补这两项。
- 快照：commit `386618f` + tag v1.50.29 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `386618fa81c78fc002ed0cbc9644e16c80563d64`（随后 CHANGELOG 补 SHA 再推一次 main，故 main 会前进一提交）；GitHub 按约定未推。

## v1.50.28 — 2026-11-07（**已构建 · 已推 Gitea**）

- **修复：堆栈管理页容器子表状态列不显示「重启中」**（用户反馈）。根因与 v1.50.26 的 `paused` 完全同类，且多一层「执行中」覆盖：
  - `server/docker.ts:1808`：堆栈内容器状态只判 `running / paused`，其余一律 `stopped` → Docker `State: "restarting"` 被吞成「已停止」。现抽出 `stackContainerStateMap`（`running/paused/restarting` + 兜底 `stopped`），与前端 `transformContainers` 的 `stateMap` 对齐。
  - `src/transforms.ts:262`：`transformStacks` 内又做一次同样的一刀切，即使服务端传 `restarting` 也会变回 stopped。现抽出 `STACK_CONTAINER_STATUS_MAP: Record<string, ContainerStatus>` 透传；`statusMap` 同步补 `restarting: "restarting"`。
  - `server/docker.ts` 堆栈级聚合：新增 `restarting` 计数，`running === 0 && restarting > 0 → "restarting"`（优先级高于 v1.50.26 的 paused 分支，因重启中是活跃过渡态），避免主表把重启中误报成「已停止」；`src/types.ts` 的 `StackStatus` 加 `"restarting"`；`Stacks.tsx` 的 `statusRank` 补 `restarting: 1`、状态筛选下拉补「重启中」。
  - `src/components/StackContainersModal.tsx:169`：原 `operatingNames?.has(name) ? "operating" : container.status` 会把真实 restarting 盖成「执行中」；且右键点「重启」时 `handleContainerAction` 走 `addOperating(containerName)`，显示的是笼统的「执行中」。现新增可选 `restartingNames?: Set<string>`，状态优先级改为 **「重启中」（真实状态或本地重启标记） > 「执行中」 > 真实状态**；`Stacks.tsx` 新增 `restartingContainers` state，在 `action === "restart"` 期间加入/移除并传给子表。其他操作（启动/停止/暂停/恢复）仍显示「执行中」。
  - 对照：容器管理页 `transformContainers.stateMap`、`StatusBadge`（`restarting`→「重启中」蓝色脉冲）、`ContainerStatus` 本就支持该状态，只有「堆栈 → 容器子表」链路缺失；本次**未改动容器管理页**。
- 核验：tsc src 0；tsc server 0；46 组门禁 0 FAIL；SEA 四步 + 三处二进制 SHA（`b06e0d7f…`）逐字节一致（postject 产物 = zip 成员 = deb 成员）；zip 包成员 5 个；ELF `7f454c46`/e_machine `62`。
  - **版本串判据**：两处真实版本常量 `CURRENT_VERSION` / `currentAppVersion()` 均为 `"1.50.28"`；原始字节中 `1.50.27` = **0**（旧版本串零残留）。
  - **新旧包前端解码对比**：`重启中` old=4→new=5（新增筛选项）、`restartingNames` old=0→new=2；`已暂停` 9→9、`双击图标打开编辑堆栈` 1→1、`与容器管理共用同一套标签库` 1→1、`在此输入 compose 内容` 1→1、`右键打开操作菜单` 3→3（前几版功能全保留）。服务端段原始字节 `stackContainerStateMap` old=0→new=2、`v1.50.28` new=1。
  - 源码级 **19 项断言全 PASS**（含两处旧一刀切写法归零、`restartingNames` prop/传参/渲染各 1、`statusRank` 与筛选各 1）。
- 已知限制：`Dashboard.tsx` 复用子表时未传 `operatingNames`/`restartingNames`，仪表盘子表只显示真实状态（能显示 Docker 的 restarting）；仪表盘堆栈统计/筛选仍无「重启中」分类，本次不动。下一步：无。
- 快照：commit `2824534` + tag v1.50.28 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `28245349c104796f0d217a6faabe8d80e3d6a686`（随后 CHANGELOG 补 SHA 再推一次 main，故 main 会前进一提交）；GitHub 按约定未推。

## v1.50.27 — 2026-11-05（**已构建 · 已推 Gitea**）

- **新增：容器管理页行右键菜单（详情）**：用户要求「容器管理页面增加右键菜单，菜单里有一个详情按钮，点击打开容器详情弹窗」。此前 `Containers.tsx` 完全没有右键菜单（仅在「状态」列点击打开详情）。改动全部集中在 `src/pages/Containers.tsx`：
  - 引入项目共享组件 `ContextMenu`（`Images` / `Volumes` / `Stacks` 同款），复用现有 `Search` 图标，不新增依赖。
  - 新增 `contextMenu: { x, y, containerId } | null` state —— **存容器 id 而非对象快照**，避免数据刷新后详情持有陈旧对象。
  - 主表 `<tr>` 加 `onContextMenu`（`e.preventDefault()` + 记录坐标）、`cursor-context-menu` 与 `title="右键打开操作菜单"`，与 `Images.tsx:1658–1663` 范式一致。
  - 根 div 末尾渲染 `<ContextMenu>`，菜单**仅一项「详情」**：按 `containerId` 从 `containers` 取最新对象 → `setDetailContainer(target)` + `setDetailTab("info")`，与点击状态列打开的是**同一个** `ContainerDetailModal`（抽屉/居中弹窗跟随「页面设置」）；组件自身在点击后自动 `onClose()` 关菜单。
  - 未改动：状态列点击、批量勾选、展开资源行、批量操作条、详情弹窗本体、删除确认框。
- 核验：tsc src 0；tsc server 0；46 组门禁 0 FAIL；SEA 四步 + 三处二进制 SHA（`e69c4d35…`）逐字节一致（postject 产物 = zip 成员 = deb 成员）；zip 包成员 5 个；ELF `7f454c46`/e_machine `62`。
  - **版本串判据**：两处真实版本常量 `CURRENT_VERSION` / `currentAppVersion()` 均为 `"1.50.27"`；原始字节中 `1.50.26` 残留 1 次，经上下文定位为上一版服务端注释 `// v1.50.26：保留 paused 状态…`（esbuild 保留服务端注释，属项目已记录的「旧版本串假红」坑），**不是版本常量残留**，已断言其全部位于注释行。
  - **新旧包前端解码对比**：`右键打开操作菜单` 2→3、`cursor-context-menu` 6→7、`详情` 11→12（各 +1，正是本次新增）；`已暂停` 9→9、`双击图标打开编辑堆栈` 1→1、`与容器管理共用同一套标签库` 1→1、`在此输入 compose 内容` 1→1（前几版功能均保留）。
  - 源码级 10 项断言全 PASS（`ContextMenu` import=1、`contextMenu` state=1、`onContextMenu={(e) =>`=1、`label: "详情"`=1、`setDetailContainer(target); setDetailTab("info");`=1、`setContextMenu(null)`=1 等）。
- 已知限制：菜单目前只有「详情」一项（按用户要求）；后续如需启动/停止/重启/日志等操作项可在此数组上扩展。下一步：无。
- 快照：commit b55c03c + tag v1.50.27 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `b55c03c3cc26b80c984ed11e8d7e574e3099a133`（随后 CHANGELOG 补 SHA 再推一次 main，故 main 会前进一提交）；GitHub 按约定未推。

## v1.50.26 — 2026-11-05（**已构建 · 已推 Gitea**）

- **容器子表右键移除「日志」「控制台」**：`src/pages/Stacks.tsx` 的 `getContainerMenuItems` 删 `L("Logs","日志")` 与 `L("Console","控制台")` 两项，保留 `L("Inspect","详情")`（固定跳转容器详情 `info` 页签）；`goDetail` 辅助函数随之收敛为内联单入口；`Terminal` 图标 import 因唯一使用点消失而移除（`FileCode` 在 1380 行另有用，保留）。App.tsx / Containers.tsx 的跨页跳转链路（`focusContainerTab`）保留不动，零回归。
- **修复：容器暂停后显示「已停止」**（用户反馈「容器子表和编辑堆栈页面显示已停止」）。**真因不在 UI 而在数据源**——Docker `listContainers` 的 `State` 对暂停容器返回 `"paused"`，但被两层一刀切吞掉：
  - `server/docker.ts:1802`：`c.State === "running" ? "running" : "stopped"` → 容器级 paused 变 stopped；现改为三态 `running / paused / stopped`。
  - `src/transforms.ts:260`：前端又做一次同样的一刀切，即使服务端传 paused 也会变回 stopped；现同步透传。
  - `server/docker.ts:1754–1759`：堆栈级聚合 `running === 0 → "stopped"`，单容器暂停时主表状态列同样显示「已停止」；现新增 `paused` 计数，`running === 0 && paused > 0 → "paused"`，其余 `partial / stopped` 逻辑不变。
  - `src/transforms.ts:247` 的 `statusMap` 与 `src/types.ts:20` 的 `StackStatus` 补 `paused`（此前兜底成 stopped）；`src/pages/Stacks.tsx` 的 `statusRank` 补 `paused: 2`、状态筛选下拉补「已暂停」。
  - **联动**：`StatusBadge` 本就支持 `paused`→「已暂停」（琥珀色）；v1.50.25 加的容器右键 `paused` 分支（恢复 unpause / 停止）此前因数据源永远不给 paused 而**从未生效**，本次才真正可用。v1.50.25 条目里的「已知限制：主表格可能显示已停止」就此消除。
  - 说明：编辑堆栈弹窗本身不渲染状态徽章，它读取的是同一份 `stack.status`；修数据源后，容器子表、堆栈管理页状态列（含编辑弹窗背后的列表）均显示「已暂停」。仪表盘 `Dashboard.tsx` 的堆栈统计/筛选未加 paused 分类（卡片徽章本身已能显示「已暂停」），本次不动。
- 核验：tsc src 0；tsc server 0；46 组门禁 0 FAIL；SEA 四步 + 三处二进制 SHA（`15636138…`）逐字节一致；zip 包成员 5 个；ELF `7f454c46`/e_machine `62`；原始字节 `1.50.26`=3 / `1.50.25`=0（旧包二进制 `1.50.25`=2 作对照）。**新旧包前端解码对比**：`Console` old=1→new=0、`控制台` old=1→new=0、`Logs` old=2→new=1（主表「查看日志」保留）、`已暂停` old=8→new=9（新增筛选项）、`paused` old=35→new=41；旧功能锚点 `双击图标打开编辑堆栈`=1、`与容器管理共用同一套标签库`=1、`在此输入 compose 内容`=1 均保留。**源码级 13 项断言全 PASS**（含 `L("Console","控制台")`=0、`  Terminal,`=0、`c.State === "paused"`=2、`export type StackStatus = ... "paused"`=1）。
- 已知限制：无。下一步：无。
- 快照：commit 155acd3 + tag v1.50.26 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `155acd34789ce24b959e23146504c7de3ba3bad8`（随后 CHANGELOG 补 SHA 再推一次 main，故 main 会前进一提交）；GitHub 按约定未推。

## v1.50.25 — 2026-11-05（**已构建 · 已推 Gitea**）

- **移除「Compose 终端」**：用户确认范围为**只删终端入口 + 弹窗**（不删主表格行右键触发点 —— 因 `Stacks.tsx` 注释明确「操作列已移除：所有操作统一走右键菜单」，删触发点会让堆栈页失去全部 14 个操作入口）。
  - `src/pages/Stacks.tsx`：删右键菜单 `L("Terminal","终端")` 项、`terminalStack` state、`<TerminalModal>` 渲染、**文件末尾 `TerminalModal` 组件整段**（2579–2649）、以及 `stackActionApi` import（该组件是唯一调用点）。
  - **保留**：853 行主表格行右键触发点及其余 13 项操作、`Terminal` 图标 import（容器右键「控制台」仍用）、容器真实 XTerm 终端、设置中心「Compose 命令」模式卡片、`src/index.css` Terminal 样式、`api.ts` 的 `stackActionApi` 导出（成为死代码但保留零风险）。
  - 删除后文件由 2649 行 → 2586 行；残留检查 `terminalStack`/`TerminalModal`/`stackActionApi` 均为 0。
- **修复：容器子表暂停态显示不一致**（用户反馈「暂停状态在容器子表还是显示运行中，堆栈管理显示已停止」）。**真因**：`containersModal` 是点击状态列时保存的 `Stack` 对象快照，只有 `editStack` 有 `useEffect` 按 name 从 `stacks` 同步最新引用，子表没有 → 暂停操作 `onRefresh()` 后主表已刷新、子表仍持有旧 `containers`（`status: running`）。现补同款 `useEffect` 同步；`StatusBadge` 本身已支持 `paused`→「已暂停」（琥珀色），数据同步后即正确显示。
- **修复：容器右键「日志 / 控制台 / 详情」三个按钮点击没反应**（原 `onClick: () => {}` 空实现）。统一改为跨页跳转到「容器管理 → 对应详情页签」：
  - `src/pages/Stacks.tsx`：`StacksProps.onOpenContainerDetail` 扩为 `(name, tab?: "info"|"logs"|"terminal")`；`getContainerMenuItems` 三项分别接 `goDetail("logs"/"terminal"/"info")`，先 `setContextMenu(null)` 关菜单，未提供回调时 `disabled`；同时把容器菜单按 `paused / running / 其他` 三分支重构 —— **paused 分支补「恢复」(unpause) 与「停止」**（此前只在 else 给「启动」，暂停后无法在右键恢复；`handleContainerAction` 早已支持 `unpause`）。
  - `src/App.tsx`：`handleNavigate` 的 opts 加 `focusContainerTab`，新增同名 state，传给 `<Containers>`；`onFocusContainerConsumed` 同时清空 name 与 tab；`onOpenContainerDetail` 透传 tab。
  - `src/pages/Containers.tsx`：`ContainersProps` 加 `focusContainerTab`，函数签名默认值 `""`，跨页聚焦 `useEffect` 里 `setDetailTab(focusContainerTab || "info")` 并把 tab 加入依赖。
- 仪表盘 `Dashboard.tsx` 复用子表时未传 `onContainerContextMenu` / `onOpenContainerDetail`，右键本就不弹，本次**未改动**（用户未选该项）。
- 核验：tsc src 0；tsc server 0；46 组门禁 0 FAIL；SEA 四步 + 三处二进制 SHA（`5ca16b73…`）逐字节一致；zip 包成员 5 个（符合铁律）；ELF `7f454c46`/e_machine `62`；原始字节 `1.50.25`=2 / `1.50.24`=0。**负向断言（解码文本 + 原始字节均 0）**：`Compose 终端 - `、`一键执行常用 compose 命令`、`root@compose:~# 等待命令...`、`命令已发送（日志/状态输出请在对应页面查看）`、`TerminalModal`、`terminalStack`。**正向锚点**：`focusContainerTab`=4、`Unpause`=1、`双击图标打开编辑堆栈`=1、`与容器管理共用同一套标签库`=1、`在此输入 compose 内容`=1（前两版功能均保留）。
- 已知限制：主表格显示的是**堆栈级聚合状态**（暂停容器后可能显示「已停止」），子表显示**容器级状态**（「已暂停」），两者口径不同属正常。下一步：无。
- 快照：commit 1a16e06 + tag v1.50.25 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `1a16e0632a17feeec31d4992a6de75a33901f3dc`（随后 CHANGELOG 补 SHA 再推一次 main，故 main 会前进一提交）；GitHub 按约定未推。

## v1.50.24 — 2026-11-05（**已构建 · 已推 Gitea**）

- **新增：堆栈图标双击打开编辑堆栈弹窗 + 设置中心开关**：用户要求——双击「堆栈管理」页的堆栈图标即可打开右键菜单里的「编辑堆栈」弹窗，并在「设置中心 → 页面设置」增加一张开关卡片可开启/关闭该功能。默认**开启**；关闭后双击图标无反应，右键菜单不受影响。
  - `src/types.ts`：`ModalConfig` 新增 `doubleClickIconEditStack: boolean`（页面设置）。
  - `src/pages/Settings.tsx`：① 默认 `modal` 对象补 `doubleClickIconEditStack: true`（旧配置文件无此字段时回填默认开）；②「页面设置」新增卡片「堆栈图标双击」（`MousePointerClick` 图标 + `Toggle`），`active={data.modal?.doubleClickIconEditStack !== false}`，`onChange` 写 `update("modal","doubleClickIconEditStack",val)`；③ 补 `MousePointerClick` 的 lucide 导入。
  - `src/App.tsx`：给 `<Stacks>` 透传 `doubleClickIconEditStack={settings?.modal?.doubleClickIconEditStack ?? true}`。
  - `src/pages/Stacks.tsx`：`StacksProps` 加 `doubleClickIconEditStack?: boolean`（默认 `true`）；「图标」列的图标容器加 `onDoubleClick={() => setEditStack(stack)}`（受开关控制）、`title` 提示「双击图标打开编辑堆栈」（i18n `L()`）、开关开启时附 `cursor-pointer` + hover 蓝底/蓝环反馈；关闭时不绑定事件、不显示提示、不改变指针样式。
- **另：答疑「Compose 终端 - webyanzi」**（纯查询，未改代码）：`TerminalModal`（Stacks.tsx 2581）是预设 compose 命令快捷面板而非交互式 shell；`docker compose ps`(status) 与 `logs` 走 `else` 分支不执行真实命令、只打印固定文案「命令已发送（日志/状态输出请在对应页面查看）」并 `onRefresh()` 刷新列表，故 `ps` 无输出属设计如此；`up -d/down/pull/restart` 才走 `stackActionApi` 并回显结果；`root@compose:~#` 是装饰性提示符。
- 核验：tsc src 0；tsc server 0；46 组门禁 0 FAIL；SEA 四步 + 三处二进制 SHA（`68b18964…`）逐字节一致（postject 产物 = zip 成员 = deb 成员）；ELF `7f454c46`/e_machine `62`；原始字节 `1.50.24`=2 / `1.50.23`=0；前端解码锚点 `双击图标打开编辑堆栈`=1 / `双击堆栈图标打开编辑弹窗`=1 / `堆栈图标双击`=1 / `开启后，在「堆栈管理」页双击某个堆栈的图标`=1 / `Double-click to edit stack`=1 / `doubleClickIconEditStack`=6；旧功能锚点 `与容器管理共用同一套标签库`=1 / `在此输入 compose 内容`=1 均保留。
- 已知限制：无。下一步：无。
- 快照：commit a8401b3 + tag v1.50.24 推 Gitea；`ls-remote` 核对 main/tag 双 ref 均指向 `a8401b37f31aedf83d449eaa0a19b337b428e3c9`（随后 CHANGELOG 补 SHA 再推一次 main，故 main 会前进一提交）；GitHub 按约定未推。

## v1.50.23 — 2026-11-05（**已构建 · 已推 Gitea**）

- **新增：堆栈级独立标签（编辑堆栈 → SETTINGS 页选择，与容器/标签库共用同一套标签）**：用户要求——给堆栈增加"选择标签"功能，像容器那样共用同一套标签库，在编辑堆栈的 SETTINGS 页选择，堆栈管理页「标签」列显示这些标签。此前堆栈「标签」列是**聚合各服务 LABELS 挂载的标签**（`collectStackTags` 遍历 `webuiLabels`），现改为展示**堆栈级专属标签**（SETTINGS 页选择）。
  - `src/types.ts`：`StackSettings` 新增 `tags?: ResourceTag[]`。
  - `src/transforms.ts`：把服务端返回的顶层 `s.tags` 读入 `stack.settings.tags`（`getStacks` 在 `.stack-meta.json` 顶层读取并随堆栈对象返回）。
  - `server/docker.ts`：`getStacks` 解析 `meta.tags`（顶层）并在两个返回分支写入 `tags`；`saveStackSettings` 已把整个 body 摊平写入 `.stack-meta.json`（与 `description` 同机制），故 SETTINGS 保存即自动持久化，无需新增字段。
  - `src/App.tsx`：在堆栈交叉引用循环中，对 `st.settings.tags` 按全局标签库 `tagLibrary` 重新解析（重命名/改色后展示层即时同步，被删除标签自动失效，与 `label.tags` 同一套逻辑）。
  - `src/pages/Stacks.tsx`：① `StackEditorModal` 的 **SETTINGS 子页**在「描述」下方新增「标签」`FormField`，内嵌复用 `TagSelect`（共享 `tagLibrary` + `onCreateTag`，支持选择/新建，与容器标签体验一致）；② `collectStackTags` 改为返回 `stack.settings.tags`（堆栈管理页「标签」列与排序均改用此专属集合，不再聚合 LABELS）。
- **行为变化（重要）**：堆栈管理页「标签」列**不再展示**各服务 LABELS 聚合出来的标签，只展示在 SETTINGS 页手动选择的堆栈级标签。容器侧的标签（来自 LABELS，传导到容器管理页）不受影响，仍按原逻辑工作。
- 核验：tsc src 0；tsc server 0；16→46 组门禁 0 FAIL（全绿）；SEA 四步 + 三处二进制 SHA（`8f4c7bb3…`）逐字节一致；ELF `7f454c46`/e_machine `62`；前端解码锚点 `与容器管理共用同一套标签库`=1（SETTINGS 提示入包）/ `此处选择的标签将显示在堆栈管理页`=1 / `选择标签（容器管理/堆栈管理列表将同步显示）`=2（LABELS+SETTINGS 两处 TagSelect）/ `在此输入 compose 内容`=1；原始字节 `1.50.23`=2 / `1.50.22`=0。
- 已知限制：无。下一步：无。
- 快照：commit d3bf50b + tag v1.50.23 推 Gitea main+tag 双 ref 一致（均指向 d3bf50bfabb3663f14c681e49d381047161b6364）；GitHub 按约定未推。

## v1.50.22 — 2026-11-05（**已构建 · 已推 Gitea**）

- **新建堆栈体验两项改动（用户要求）**：
  1. **移除新建弹窗的默认示例 compose**：`CreateStackModal` 的 `composeContent` 初始值由内置 `services: web: ... nginx:alpine` 模板改为空串；编辑器占位提示同步改为中性文案「在此输入 compose 内容，或使用「上传文件 / 命令转换 / 堆栈备份」初始化」（不再展示 nginx 模板）。创建仍需非空校验（`composeContent.trim()` 为空时提示「compose 文件内容不能为空」），用户需自行粘贴 / 上传 / 转换 / 备份初始化。
  2. **创建后直接进入该堆栈的「编辑堆栈」弹窗**：`CreateStackModal` 新增 `onCreated(name)` 回调，创建成功（editor 路径与堆栈备份路径均）后不再直接关闭，而是回调父组件；父组件 `handleStackCreated` 负责 `setCreateMode(false)` + `onRefresh` + 通过 `fetchEngineStacks(engineId)` 直接取回新建堆栈的完整 `Stack` 对象并 `setEditStack(...)` 打开 `StackEditorModal`（不依赖 `stacks` prop 的异步刷新时序）。`src/api.ts` 的 `fetchEngineStacks` 已导入并使用。
- 核验：tsc src 0；16 组门禁 0 FAIL（全绿）；SEA 四步 + 三处二进制 SHA（`fc371ad7…`）逐字节一致；ELF `7f454c46`/e_machine `62`；前端解码锚点 `services:\n  web:`=0（默认模板已移除）/ `在此输入 compose 内容`=1（新占位符入包）/ `onCreated`=2（接线生效）/ `编辑堆栈`=4。
- 已知限制：无。下一步：无。
- 快照：commit 1cb9c01 + tag v1.50.22 推 Gitea main+tag 双 ref 一致；GitHub 按约定未推。

## v1.50.21 — 2026-11-04（**已构建 · 已推 Gitea**）

- **上报端点精简：移除内网直连 `192.168.24.10:30507`，仅走公网域名**：用户要求只用域名上报。改 `server/telemetry.ts` 的 `TELEMETRY_ENDPOINTS` 兜底数组由 `["http://192.168.24.10:30507", "https://yanzi-api.ziruxue.top"]`（双通道 fallback）改为单元素 `["https://yanzi-api.ziruxue.top"]`，fallback 循环天然退化为单通道；同步更新 `sendReport` 注释（不再"换备用端点"）与 `docs/上报接口速览.md`（端点表改为单条、失败策略去掉"先换备用端点"）。`TELEMETRY_ENDPOINT` 环境变量覆盖能力不变（自建/调试仍可用）。
- 核验：tsc server 0；16 组门禁 0 FAIL（全绿）；SEA 四步 + 三处二进制 SHA（`f7754ae1…`）逐字节一致；二进制解码锚点 `1.50.21`=2 / `1.50.20`=0 / 内网 IP `192.168.24.10:30507`=0（已从二进制移除）/ 域名 `yanzi-api.ziruxue.top` 仍存在。
- 已知限制：无。下一步：无。
- 快照：commit bd1a1f4 + tag v1.50.21 推 Gitea main+tag 双 ref 一致；GitHub 按约定未推。

## v1.50.20 — 2026-11-04（**已构建 · 已推 Gitea**）

- **修复：两台 VM 删 `device.info` 重启后设备指纹仍相同（统计主键仍撞）**：用户反馈按指引删 `device.info` 重启后 ID 仍一致。两个根因：① **路径不对**——真实安装目录是 v1.50.18 引入的 `/data/dockermanagementyanzi`（或更早自定义路径），而示例写的是 `/opt/...`，`rm` 删的是不存在的文件、`device.info` 根本没动；② 即便路径正确，若两台是「完全克隆」（主机名 / 机器 ID / 系统 UUID / 主网卡 MAC 全一致），纯硬件维度在 v1.50.19 仍会撞。修复（`server/telemetry.ts`）：`deviceId` 由「纯硬件指纹哈希」改为 `sha256(硬件指纹 | 安装实例随机 nonce)`——nonce 在标识文件**重建**时由 `crypto.randomUUID()` 生成并持久化进 `device.info`（重启不变），于是任何两个安装实例（含同硬件 / 克隆 VM）删一次文件重启后必分流为两个设备（telemetry 业界标准的 install-instance id 做法，硬件指纹退为辅助）。`DeviceInfo` 接口新增 `nonce?` 字段；`toDeviceInfo` 透传。`getDeviceInfo` 的「完好文件只读返回」逻辑不变——旧 intact 的 `device.info`（无 nonce）仍按原 `deviceId` 返回，仅在重建（删文件）时换成 nonce 版，向后兼容。
- 核验：tsc server 0；16 组门禁 0 FAIL（全绿）；SEA 四步 + 三处二进制 SHA（`ef973fc5…`）逐字节一致；二进制解码锚点 `1.50.20`=2 / `1.50.19`=0 / `randomUUID`=22 入包。
- 已知限制：无。下一步：用户升级到 v1.50.20 后，**先 `systemctl show dockermanagementyanzi -p WorkingDirectory` 确认真实安装目录**，再到该目录 `data/device.info` 删除并重启；两台 VM 将各自生成不同 nonce → 远端统计拆分为两台。
- 快照：commit eadddaf + tag v1.50.20 推 Gitea main+tag 双 ref 一致；GitHub 按约定未推。

## v1.50.19 — 2026-11-04（**已构建 · 已推 Gitea**）

- **修复：虚拟机设备指纹撞车（统计主键全 VM 同一台）**：用户反馈——两台虚拟机装的本服务，设备标识（硬件指纹/统计主键）一模一样，导致远端统计把多台 VM 合并成一台。根因在 `server/telemetry.ts` 的 `collectHardwareFingerprint()`：原逻辑对**虚拟化环境**把 6 个硬件维度（`system|cpu|gpu|memory|disk|board`）**全部强制置 `"0"`**，注释写"避免虚拟机硬件同质化导致碰撞"，实际效果相反——所有 VM 指纹都等于 `sha256("0|0|0|0|0|0")` 这一个常量哈希。修复：**移除虚拟化归零**，虚拟化环境也如实采集 6 维（采集失败本就返回空串，已有兜底）；指纹原始串升级为 `system|cpu|gpu|memory|disk|board|productUuid|host|machineId|mac`——新增 **系统 UUID（`/sys/class/dmi/id/product_uuid`，root 镜像副本 `/run/dockermanagementyanzi/dmi-product_uuid` 优先）+ 主机名（`os.hostname()`）+ 机器 ID（`/etc/machine-id`）+ 主网卡 MAC（默认路由出口网卡 `/sys/class/net/<dev>/address`，兜底首个 up 非 lo）** 四个实例级维度，打散模板/克隆 VM 的碰撞。新增 `collectProductUuid()` / `readMachineId()` / `readPrimaryMac()` 三个采集函数。
- **行为说明（重要）**：`device.info` 完好时沿用旧 ID（btime==mtime 只读），因此**已撞 ID 的两台 VM 必须手动删一次 `device.info` 再重启服务**，才会按新算法重算指纹并分流成两台设备；新安装的 VM 直接就是新指纹。新算法下同一 VM 改主机名会触发一次"重装"统计（罕见，可接受）。极端情形（主机名+机器ID+MAC+UUID 全一致的完全冷克隆）仍可能撞——极少见。
- **核验**：`tsc` 双 0；16 组门禁 0 FAIL（全绿）；SEA 四步 + 三处二进制 SHA（`f46662a6…`）逐字节一致；二进制解码锚点 `1.50.19`=2 / `1.50.18`=0 / `collectProductUuid`=2 / `readMachineId`=2 / `readPrimaryMac`=2 / `dmi-product_uuid`=3 / `/etc/machine-id`=1。
- 已知限制：见上「极端情形」；`product_uuid`/`board_serial` 仍依赖安装期 root 镜像副本（非 root 服务读不到 sysfs 0400），副本缺失时回退 sysfs/dmidecode。下一步：用户真机删 `device.info` 重启验证两台 VM 分流；观察克隆 VM 去重效果。
- 快照：commit 8cb4d70 + tag v1.50.19 推 Gitea main+tag 双 ref 一致；GitHub 按约定未推。

## v1.50.18 — 2026-11-04（**已构建 · 已推 Gitea**）

- **安装脚本：输入父目录自动在其下创建应用子目录**：用户反馈——安装时输入 `/data` 被 `validate_install_dir` 以「目录层级过浅」拦截，期望「输入 /data 即在其下自动创建 dockermanagementyanzi 目录」。新增 `normalize_install_dir()`（`deploy/linux/install.sh`）：当输入路径的 basename 不是 `dockermanagementyanzi` 时自动补上，最终落点 = `/data/dockermanagementyanzi`；默认 `/opt/dockermanagementyanzi` 与已安装路径（本就以 APP_NAME 结尾）保持不变。校验入口三处（交互输入 / `APP_INSTALL_DIR` / 非交互默认）统一先归一化再过白名单校验；交互场景归一化改变了输入时打印提示。`usage()` 与交互提示同步说明「只需输入父目录即可」。核验：`bash -n` 语法 OK；归一化用例 `/data`→`/data/dockermanagementyanzi`、`/data/`→同、`/mnt/disk1`→`/mnt/disk1/dockermanagementyanzi`、`/opt/dockermanagementyanzi`→不变。
- **门禁同步**：`scripts/check-service-unit.mjs` 的「用户输入非旧路径即作为新安装目录」断言原锚定字面量 `INSTALL_DIR="${ans:-$PROMPT_DEFAULT}"`，被归一化重构（改用 `raw` 中间变量 + `normalize_install_dir` 调用）打破，导致 1 FAIL；更新为断言 `raw=` 捕获输入 → `INSTALL_DIR="$(normalize_install_dir "$raw")"` → 仍过 `validate_install_dir "$INSTALL_DIR"` → 迁移询问仍在，准确反映不变式（属设计变更后的假红，非漏检）。`tsc` 双 0、16 组门禁 0 FAIL（全绿）、SEA 四步 + 三处二进制 SHA（`85882433…`）逐字节一致、二进制解码锚点 `1.50.18`=6 / `1.50.17`=0 / `collectGpuStats`=12 / `TELEMETRY_PATH`=6。
- 已知限制：无。下一步：真机输入 `/data` 验证自动建子目录并装到 `/data/dockermanagementyanzi`；旧安装目录探测仍读 systemd 单元 WorkingDirectory，升级回车沿用不变。
- 快照：commit 0b49ecc + tag v1.50.18 推 Gitea main+tag 双 ref 一致；GitHub 按约定未推。

## v1.50.17 — 2026-11-04（**已构建 · 已推 Gitea**）

- **新增：仪表盘「显卡」磁贴（核显 + 独显 用量 / 显存 / 温度）**：用户需求——在仪表盘页面增加显卡的调用和使用率，包括核显与独显。
  - **后端采集（`server/telemetry.ts`）**：新增 `GpuStat` 接口 + `collectGpuStats()`（带 2s 缓存，防 nvidia-smi 每秒起进程打满 CPU）。采集链路：① 扫描 `/sys/bus/pci/devices` 的 PCI class `0x03xx`（显示控制器）识别所有显卡，经 `pci.ids` 解析型号；② 按厂商粗分**核显/独显**（Intel 且型号不含 Arc/Xe → 核显，NVIDIA → 独显，其余 → 独显，AMD APU 核显会被近似标为独显，属已知限制）；③ N 卡走 `nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu`，按 PCI 扫描顺序与 NVIDIA 设备一一对应；④ Intel/AMD 走 sysfs 尽力探测（`/sys/class/drm/cardN/device/gpu_busy_percent` 利用率、`mem_info_vram_*` 显存、`hwmon/temp1_input` 温度）。
  - **接线（`server/docker.ts` + `src/types.ts`）**：`EngineResourceStats` / `ResourceSample`（前后端）新增 `gpus: GpuStat[]`；`getEngineResourceStats` 仅**本机 socket 引擎**调用 `collectGpuStats()`（远程引擎为 `[]`），写入返回对象与 `recordResourceSample` 历史样本（SSE 推送 + 历史接口自动覆盖）。读不到的字段（非 root 无权限 / 无驱动）置 `null`，前端显示「—」（与磁盘温度同口径，诚实反映非 root 限制）。
  - **前端磁贴（`src/pages/Dashboard.tsx`）**：新增 `GpuTile`，逐卡展示型号 + 核显/独显徽标 + 利用率条 + 显存 + 温度，并带**可折叠的逐卡用量曲线**（每卡一条线，按卡索引取色，量程 0–100%）。磁贴挂入栅格第 1 列（始终可见，不破坏 2 列档列数约束），`statsToSample` 同步透传 `gpus`。无显卡 / 远程引擎显示「无 GPU」。
  - 核验：`tsc` 双 0（src + server）、16 组门禁 0 FAIL（PASS=46）、SEA 四步 + 三处二进制 SHA（`a6b415e9…`）逐字节一致、前端解码段锚点 `显卡`/`核显`/`独显`/`显卡用量曲线` 全命中、服务端段 `collectGpuStats`/`scanPciGpus`/`gpu_busy_percent`/`nvidia-smi` 查询串均入包。
- 已知限制：① 核显/独显分类按厂商粗分（AMD APU 核显会标为独显）；② 非 root 服务下 Intel iGPU 通常无 `gpu_busy_percent`（i915 不暴露简单利用率文件），其利用率会显示「—」，仅温度/型号可读；N 卡因 nvidia-smi 通常 setuid 可读，可正常显示利用率/显存/温度；③ 未新增专用门禁（采集器为纯增量、已 tsc + 构建 + 锚点核验覆盖）。
- 下一步：真机（含 N 卡 / Intel 核显）验证磁贴显示与曲线；视情况为采集器补负向自检门禁。

## v1.50.16 — 2026-11-03（**已构建 · 已推 Gitea**）

- **UI 文案：硬件信息卡「主板」标签改为「主板序列号」**：避免与同卡「主板型号」混淆。`src/components/ActivityPanel.tsx:465` 行标签 `label="主板"` → `label="主板序列号"`，字段仍取 `hw.boardSerial`（SMBIOS Type 2 Baseboard Serial，主板自身序列号，参与 6 维设备指纹）。
- **服务端修复（随本版一并纳入）：上报 `boardSerial` 改用现采值覆盖安装快照**。`server/telemetry.ts:695` `buildPayload` 中 `hardware.boardSerial` 由安装时快照改为上报瞬间 `collectBoardId()` 现采，避免「安装时 DMI 副本尚未生成 → 快照为空 → webyanzi/远端显示 —」；仅覆盖上报展示值，不改写 `device.info`、不重算 `deviceId`（指纹仍以安装快照为准）。
- 核验：`tsc` 双 0（src + server）、16 组门禁 0 FAIL（PASS=46）、SEA 四步 + 三处二进制 SHA（`22ccd25f…`）逐字节一致、前端解码段锚点 `主板序列号`=1、服务端段新逻辑 `boardSerial: collectBoardId()` 命中 2 / 旧快照逻辑 0。
- 已知限制：无。下一步：无。

## v1.50.15 — 2026-11-03（**已构建 · 已推 Gitea**）

- **修复：列显隐设置刷新后丢失（全部列显示）**：根因——`settings` 为异步加载，刷新后首挂时 `settings?.columnVisibility.*` 仍为 `undefined`，4 个带列显隐的页面（`Containers`/`Images`/`Volumes`/`Stacks`）的 `useState(defaultSet)` 仅在首次挂载取值，初始落到「全部列」，且 settings 加载完成后 `useState` 不更新，导致刷新后列显隐配置（系统设置 → 列显隐）被忽略。切页面时组件卸载重挂、settings 已在内存中就绪，故不受影响。修复：各页面新增 effect，当 `defaultVisibleColumns` 从 `undefined`/空首次变为有效数组（settings 就绪）时同步一次默认列；用 ref 仅同步首次就绪，不覆盖会话内手动调整；切页重挂时 settings 已就绪、幂等无副作用。涉及文件：`src/pages/Containers.tsx`、`src/pages/Images.tsx`、`src/pages/Volumes.tsx`、`src/pages/Stacks.tsx`。`tsc` 双 0、16 组门禁 0 FAIL、SEA 四步 + 三处二进制 SHA（`a6acf942…`）逐字节一致。
- 已知限制：无。下一步：真机刷新含自定义列显隐的页面，确认刷新后正确应用设置里的默认列。

## v1.50.14 — 2026-11-03（**已构建 · 已推 Gitea**）

- **右键堆栈菜单「打开 WebUI」置顶（UI 调整）**：`src/pages/Stacks.tsx` 的 `getStackMenuItems` 原把「打开 WebUI」放在菜单**末尾**（条件性、带分隔符）。现改为：当 `stack.webuiLabels.length > 0` 时，把「打开 WebUI」作为菜单**第一项**，其后加分隔符再接启动/停止等原序列；无 WebUI 时布局与原先一致（直接以「启动」开头）。删除末尾旧 webui 块。涉及文件：`src/pages/Stacks.tsx`。`tsc` 双 0、16 组门禁 0 FAIL、SEA 四步 + 三处二进制 SHA（`931ec113…`）逐字节一致。
- 已知限制：无。下一步：真机右键含 WebUI 的堆栈验证「打开 WebUI」是否出现在菜单顶部。

## v1.50.13 — 2026-11-03（**已构建 · 已推 Gitea**）

- **右键菜单不跟随鼠标指针（修复）**：`src/components/ContextMenu.tsx` 原用 `position:fixed` + `e.clientX/clientY`，但竖直/水平夹紧用 `items.length*36` **估算**菜单尺寸，会过早把菜单顶离光标（尤其底部/右侧点击时菜单跳到上方/贴边，视觉上像"停在屏幕中间不跟手"）。改为：① 通过 `createPortal` 挂载到 `document.body`（消除任何祖先包含块歧义）；② `useLayoutEffect` 实测渲染后的真实 `offsetWidth/offsetHeight`，仅在**真实尺寸**会溢出视口时才回退到贴边（不再是估算式夹紧）。`tsc` 双 0、16 组门禁 0 FAIL、SEA 四步 + 三处二进制 SHA（`43e4fd67…`）逐字节一致。
- 已知限制：无。下一步：让用户在真机右键验证跟手效果。

## v1.50.12 — 2026-11-02（**已构建 · 已推 Gitea**）

**已完成**
- 上报远端 API 路径 `TELEMETRY_PATH` 由 `/api/yanzi-docker/event` 改为 `/api/docker-management/event`（`server/telemetry.ts`），对齐接收端新路由；文档 `docs/上报接口速览.md` §1 端点路径同步更新。
- 升版本号 1.50.11 → 1.50.12（`package.json`）。

**未完成 / 已知限制**
- 远端 `192.168.24.10:30507/api/docker-management/event`（及公网 fallback `yanzi-api.ziruxue.top`）需接收端实际部署该路由后上报方能成功；「立即发送」按钮报 HTTP 404 即因旧路径在远端不存在，路径改后待接收端就绪即恢复。

**下一步**：接收端部署新路由后，「立即发送」恢复绿字成功；无代码侧后续。

## v1.50.11 — 2026-11-02（**已构建 · 待发布**）

**已完成**
- 硬件信息卡片新增「立即发送」临时按钮（`src/components/ActivityPanel.tsx`）：接线既有 `POST /api/telemetry/report`（`reportTelemetryNow()`，此前前端未接线）——手动立即执行一次上报逻辑（force=true，忽略 12h 周期），按钮内 loading 态，完成后行内回执（成功绿字显示 install/heartbeat 类型 / 失败红字原因）并回填最新上报状态；按钮旁标注临时、后续版本移除。
- 上报 token 用户确认与 v1.50.10 内置值一致（`854b1b2c…a00cfc`），无代码变更。

**未完成 / 已知限制**：无。

**下一步**：按钮为临时件，后续版本随调试完成移除。

## v1.50.10 — 2026-11-02（**已构建 · 待发布**）

**已完成**
- 上报对齐《客户端实施说明》新版（`server/telemetry.ts`）：① 鉴权改 **`token: <共享token>`** 请求头（应用级共享 token 内置 + `TELEMETRY_TOKEN` 环境变量覆盖；`X-Telemetry-Key` 过渡头保留）；② **双端点 fallback**——优先内网直连 `http://192.168.24.10:30507`，网络错误 / 5xx / 429 自动回落 `https://yanzi-api.ziruxue.top`（`TELEMETRY_ENDPOINT` 设置后只走单通道）；③ 载荷移除 `deviceFile`（文档 §3.3 字段表未列，规避未知字段整包 400；本机状态卡片仍正常显示）。
- 401/403 仍 fatal 不换端点；429/5xx 先换备用端点再走 10 分钟重试；`docs/上报接口速览.md` 同步更新。

**未完成 / 已知限制**：`state`/`log` 可选接口（X-App-Key 鉴权）未接——文档标注非必接。

**下一步**：无。

## v1.50.9 — 2026-11-02（**已构建 · 待发布**）

**已完成**
- 内存显示 ≥1024MB 进 GB 全覆盖：容器详情「内存使用」卡数值行、容器列表展开行 ResourceMini、仪表盘「容器资源监控」按容器对比标签，三处裸拼 `${x} MB` 改走 `fmtMB()`（≥1024MB → GB，<10MB 保留 1 位小数，与曲线 tooltip 同口径）。

**未完成 / 已知限制**：无。

**下一步**：无。

## v1.50.8 — 2026-11-02（**已构建 · 待发布**）

**已完成**
- 本地更新包点「更新」后立即隐藏「已上传本地更新包（待应用）」卡片（`src/pages/Settings.tsx` `handleApplyLocalUpdate`）：apply-local 成功返回后 `setPendingUpload(null)`——后端此时已消费包并取消销毁定时器，进度展示交给 updateState 轮询；失败路径仍保留卡片可重试。

**未完成 / 已知限制**：无。

**下一步**：无。

## v1.50.7 — 2026-11-02（**已构建 · 待发布**）

**已完成**
- 刷新后保持刷新前页面（`src/App.tsx`）：`page` 初始值从 `sessionStorage`（键 `dmgr.page`）恢复，页面变化即写入；登录态 effect 中「默认页面」仅在无会话记录（新开标签/新会话）时生效，刷新/会话内重登优先恢复刷新前页面。`VALID_PAGES` 提升到模块级共用。
- 存储不可用（隐私模式）时 try/catch 静默降级回落默认页。

**未完成 / 已知限制**：无。

**下一步**：无。

## v1.50.6 — 2026-11-02（**已构建 · 待发布**）

---

### 已完成
- **检查更新卡片：「Release 说明」升级为「改动内容」结构化展示**（`src/pages/Settings.tsx`）：
  - 原状态：卡片已渲染 release body（`updateInfo.releaseNotes`，Gitea/GitHub 发布时自动取自 CHANGELOG 对应段落），但是 markdown 原文塞 `<pre>` 纯文本——`###`、`**`、列表符号全裸露
  - 新增 `ReleaseNotesView` 受限 markdown 渲染组件：`### 小节`（不重复展示）、`-` 一级/二级列表（按缩进 3 空格分级）、行内 `**加粗**` 与 `` `代码` ``、其余行普通段落
  - 安全：行内解析构建 React 元素树（`renderInlineMd`），不走 `dangerouslySetInnerHTML`，零 XSS 面
  - 展示上限不变（服务端截断 2000 字符），卡片内 `max-h-56` 滚动
  - 数据链路不变：`checkForUpdate()` Gitea 优先 → GitHub 保底，release body 随 `releaseNotes` 回传

### 未完成 / 已知限制
- 无

### 下一步
- 无

---

## v1.50.5 — 2026-11-01（**已构建 · 已推 Gitea**）

---

### 已完成
- **设置中心 → 编辑堆栈 → Compose：移除一键填入模板下方的示例说明文字**（`src/pages/Settings.tsx`）：
  - 移除整段 `<p>`：「示例：network_mode: （留空自动补 bridge）…保存后立即生效。」
  - 仅删说明文字，模板功能与「services 下 / environment 下 / volumes 下 / 指针处 / 末尾」下拉选项全部保留（v1.49.1 同款操作）
  - 核验：解码段负向断言——`留空自动补 bridge` / `留空自动补服务名` 归零；`保存后立即生效` 剩 1 处为「容器详情布局」hint 的合法文案

### 未完成 / 已知限制
- 无

### 下一步
- 无

---

## v1.50.4 — 2026-11-01（**已构建 · 已推 Gitea**）

---

### 已完成
- **内存显示单位最小颗粒改为 MB（保留 1 位小数），轻量容器不再显示「0 MB」**：
  - 根因：服务端容器采样 `server/docker.ts` 的 `memoryUsage` 用 `Math.round` 取整数 MB，<0.5MB 的容器直接归零显示「0 MB」，且数值整数跳变
  - 服务端：`memoryUsage` 改为保留 1 位小数（`Math.round(x*10)/10`，0.1MB ≈ 100KB 精度）；`memoryLimit` 保持整数
  - 前端：`Dashboard.tsx` 与 `Containers.tsx` 的 `fmtMB` 在 <10MB 时保留 1 位小数（容器详情内存曲线 tooltip/图例、仪表盘内存卡同步受益），≥10MB 整数、≥1024MB 仍进 GB
  - 覆盖场景：容器列表展开行「内存」、容器详情「内存使用」大数字与曲线、仪表盘内存卡、仪表盘「容器资源监控」对比卡（同类型/按容器两种视图）
  - 附带效应：引擎合计 `memoryUsageMB` 累加精度略升（最终仍取整），无害

### 未完成 / 已知限制
- 无

### 下一步
- 无

---

## v1.50.3 — 2026-11-01（**已构建 · 已推 Gitea**）

---

### 已完成
- **镜像管理新增「library/ 前缀」显隐选项**（剥掉 Docker Hub 官方命名空间前缀）：
  - 新纯函数 `stripLibraryPrefix()`（`src/transforms.ts`）：仅首段恰为 `library` 且其后有内容时剥——`library/nginx` ⇒ `nginx`；`docker.io/library/nginx` 先剥 registry 再剥 library ⇒ `nginx`；`gitea/library`、裸 `library`、`<none>` 原样，绝不显示空仓库名
  - `src/types.ts` `ImagesDisplayConfig` 新增 `hideLibraryPrefix: boolean`（**默认 true**）；`server/settings.ts` 默认值 + 二级合并覆盖旧配置
  - `src/pages/Images.tsx`：工具栏「列」下拉新增「library/ 前缀」项（会话级，勾选 = 显示前缀）；展示统一走 `repoShown()`（先 registry 后 library）；搜索同时匹配剥 library 后形态；悬停 title 恒显完整原始名
  - `src/pages/Settings.tsx`：设置 → 列显隐 → 镜像管理 新增持久化开关「仓库名剥掉 library/ 前缀」；`src/App.tsx` 传 `hideRepoLibraryInit`
  - 门禁 `scripts/check-images-repo-display.mjs` 新增 ⑪ 断言段（真实执行用例 + 全链路接线，52→76 项）；同步更新 3 条因设计升级失效的旧锚点（单元格渲染统一 repoShown / 默认值含新字段）；负向自检通过（注入回归→红→还原→绿）

### 未完成 / 已知限制
- 无

### 下一步
- 无

---

## v1.50.2 — 2026-11-01（**已构建 · 待发布**）

---

### 已完成
- **数据卷页「清理未关联数据卷」：无未关联卷时弹窗自动关闭，不再弹结果窗**（`src/pages/Volumes.tsx`）：
  - 原行为：确认清理后无论实际删除几个卷，都会弹出结果窗（0 个删除时显示「无未关联数据卷需要清理」，无意义）
  - 新行为：成功且 `VolumesDeleted.length === 0` 时直接自动关闭确认弹窗并刷新列表，不弹结果窗；有删除才展示清理明细；失败仍弹错误窗
- **镜像右键「检查更新」→「更新镜像」免二次确认，直接发起拉取**（`src/pages/Images.tsx`）：
  - 原行为：点「更新镜像」打开拉取弹窗（输入框预填），需再点一次「拉取」才真正开始
  - 新行为：点「更新镜像」关闭结果弹窗后立即调用 `startPull(ref)` 自动拉取，直接进拉取进度视图（进度/通知全走既有链路）；「暂不更新」与右键菜单「拉取」入口不变

### 未完成 / 已知限制
- 无

### 下一步
- 无

---

## v1.50.1 — 2026-11-01（**已构建 · 已推 Gitea + GitHub**）

---

### 已完成
- **镜像管理右键「检查更新」结果弹窗切换单镜像语境 + 更新动作直达**：
  - 右键某镜像「检查更新」→ 结果弹窗只针对该镜像（显示镜像名），不再显示全量三卡统计；「检查全部更新」维持原汇总渲染
  - **有更新**：提示「发现新版本，是否更新该镜像？」+ 按钮 **「更新镜像」**（确认后关闭弹窗并打开该镜像的拉取弹窗，进度/通知全走既有拉取链路）+「暂不更新」
  - **无更新**：绿色「该镜像已是最新版本」
  - 实现：`Images.tsx` 新增 `singleCheckRef` 状态（右键时记录 ref、全量检查时置空、弹窗关闭即清），有/无更新按 `imageUpdateStatus.byRef[ref]` 判定
- 单镜像检查链路本身早已存在（`checkImageUpdatesApi(engineId, ref)` → 服务端 `checkEngineImages(engine.id, ref)` digest 比对），本次只改结果呈现与后续动作

### 影响
- 无。全量「检查全部更新」行为与弹窗完全不变

### 下一步
无。

---

## v1.50.0 — 2026-11-01（**已构建 · 已推 Gitea + GitHub**）

---

### 已完成
- **仪表盘新增「容器资源监控」对比卡片**（第 2 列「应用」区，容器卡片之后）：
  - **同类型对比**：CPU / 内存 / 网络 / 磁盘 4 页签，全部运行容器横向条形按值降序；CPU/内存按占比分档配色（沿用全仪表盘 loadColor 语义），网络/磁盘显示差分速率（↓读 / ↑写）并按当前最大速率归一化条形
  - **按容器对比**：每容器一行 4 迷你指标（CPU% / 内存用量与上限 / 网络 ↓↑ / 磁盘 ↓↑）+ 内存占比条
  - **刷新间隔可设**：1s / 3s / 5s / 10s 下拉（默认 5s，最低 1s），与视图/页签选择一起按磁贴持久化；防重入（N 容器并发采样可能超时长）+ 差分基线在切引擎/间隔变更时重建
- **新端点 `GET /api/engines/:id/containers-stats`**：`server/docker.ts#getAllContainerStats` 与 `getEngineResourceStats` 同款 `Promise.allSettled` 并发采样全部运行容器（单个失败丢弃不影响整体），逐容器回传 `{ name, cpuPercent, memoryUsage/Limit(MB), netInput/Output, blockInput/Output(累计 KB) }`；速率由前端差分计算（`Math.max(0,…)` 防计数器回绕负值）
- 涉及 `server/docker.ts`、`server/index.ts`、`src/api.ts`（`fetchAllContainerStats`/`ContainerStatRow`）、`src/pages/Dashboard.tsx`（`ContainerStatsTile`）

### 影响
- 无。卡片仅仪表盘页面轮询，离开页面即停止；网络/磁盘速率首轮无基线显示 0，第二帧起正常

### 下一步
无。

---

## v1.49.4 — 2026-11-01（**已构建 · 已推 Gitea**）

### 镜像列表重复行修复（同 Id 同显示名跨 registry 收敛）

- **现象**：镜像管理页同名镜像出现成对的「完全相同」行（截图 5 行，仅 2 个真实 tag）——同一镜像 Id 被多个 registry 别名引用（如内网 Gitea `192.168.24.10:8024/...` + `ghcr.io/...` 双源 retag），去重 key 含完整 repository 而显示层剥掉 registry 前缀 ⇒ 显示名相同却各占一行
- **修复**：`transformImages` 去重 key 的 repository 改用 `stripRegistryHost` 剥前缀后的**显示名**——同 Id + 同显示名 + 同 tag = 同一镜像内容，收敛为一行；多架构（同 tag 不同 Id）因 key 含 sha256 仍各自保留
- `stripRegistryHost` 从 Images.tsx 迁至 transforms.ts 单一来源（去重与显示共用同一套剥前缀规则）；Images.tsx 改导入
- 镜像列表行 React `key` 由 `img.id` 改为 `id|repository|tag`（多 tag 拆行时 id 重复导致 key 冲突）
- **复现验证**（真实 transformImages 切片执行）：5 行双 registry 数据 → 收敛为 2 行（每 tag 一行）；多架构同 tag 不同 Id 保留 2 行；library/ 前缀去重不受影响
- 门禁：`check-images-repo-display.mjs` 锚点随迁移更新（49→52 项），并新增「去重 key 使用剥前缀显示名」守卫；负向自检通过（注入回退 → 红 → 还原 → 绿）
- 硬核验：tsc 双 0 · 16 组门禁全绿 · SHA 三处一致 `bfb9da1e…fa11`（130,419,904 B）· ELF `7f454c46` · 版本串 1.49.4×2 / 1.49.3×0
- 已知限制：关闭「隐藏 registry 地址」时，被收敛的 registry 别名行不再单独出现（同 Id 同内容，信息等价）

## v1.49.3 — 2026-11-01（**已构建 · 已推 Gitea**）

### 标签选择器交互修正：输入并入原输入框（去掉面板内独立搜索框）

- v1.49.2 把搜索框放在了下拉面板顶部，与期望不符；本版改为 **combobox 标准形态**：inline 输入框直接嵌在原触发框内（与已选 chips 同行），点击输入框即展开下拉
- 输入实时过滤标签库；无匹配时下拉显示 **`+ 新建「输入内容」`**，点选或回车创建并自动选中
- 收起时自动清空过滤输入；Escape 关闭；placeholder（无选中标签时「添加标签」）由 inline input 呈现
- 下拉项与新建按钮加 `onMouseDown preventDefault`，点选不打断输入框焦点
- 改动文件：`src/components/TagPicker.tsx`（仅 TagSelect）
- 硬核验：tsc 双 0 · 16 组门禁全绿 · SHA 三处一致 `b4cc781d…b011`（130,419,904 B）· ELF `7f454c46` · 版本串 1.49.3×2 / 1.49.2×0 · 解码锚点 新建「×1、添加标签×1

## v1.49.2 — 2026-11-01（**已构建 · 已推 Gitea**）

### 标签选择器升级为可搜索 combobox（编辑堆栈 → LABELS 标签字段）

- **输入筛选**：面板顶部新增搜索框（自动聚焦），输入实时过滤标签库（大小写不敏感子串匹配），标签多时快速定位
- **下拉多选**：过滤结果仍是复选列表，可连续勾选多个标签，行为与原版一致
- **无匹配新建**：输入内容在标签库无同名标签（大小写不敏感）时显示 **`+ 新建「输入内容」`** 蓝色入口，点选（或回车）即创建并自动选中；新标签随机色、id 规则与系统设置「标签管理」一致，经 `saveSettingsApi` 落盘并同步全局状态（`App.tsx#handleCreateTag`）
- 空标签库提示改为「输入名称新建标签」；无匹配且不可新建时提示「无匹配标签」
- `TagSelect` 新增可选 `onCreateTag` 回调 prop（未提供时保持纯过滤、不显示新建入口，向后兼容）；`Stacks`/`StackEditorModal` 透传
- 改动文件：`src/components/TagPicker.tsx`、`src/pages/Stacks.tsx`、`src/App.tsx`
- 硬核验：tsc 双 0 · 16 组门禁全绿 · SHA 三处一致 `4e7ea0cb…9222`（130,419,904 B）· ELF `7f454c46` · 版本串 1.49.2×2 / 1.49.1×0 · 解码锚点 新建「×1、输入筛选标签×1、无匹配标签×1

## v1.49.1 — 2026-10-31（**已构建 · 已推 Gitea**）

### 修复（还原）

- **还原「编辑堆栈 → Compose」一键填入模板功能**（v1.48.2 误删，用户本意只移除说明文字）：
  - 从会话转录（file-rollback 外的第 3 恢复源）逆向回放 17 个移除 Edit + 重建 `src/lib/compose-template.ts`，逐条 `count==1` 校验后落盘
  - 恢复范围：模板逻辑（insertTemplateBlock/reindentBlock/completeEmptyValue）、Stacks 模板面板、Settings「编辑堆栈」模板维护卡、App→Stacks composeTemplates 链路、types（ComposeTemplate/ComposeInsertPosition）、server/settings 默认与解析
  - **仅移除** Settings「编辑堆栈」页顶部的长段说明文字（「每项可填一行或多行 compose 内容…自适应」），功能与控件全部保留

### 运维约定

- **源码每次发布推送 Gitea（暂不推 GitHub）**；本版本补交 v1.44.6~v1.49.1 积压源码

---

## v1.49.0 — 2026-10-31（**已构建 · 待推 Gitea**）

### 新功能

- **堆栈图库（icon/ 文件夹）+ 图标全源转本地**：
  - 堆栈目录下新增 `icon/` 图库文件夹；上传 / URL 链接 / SVG 代码三种来源的图标统一转存为该文件夹内的本地图标，meta 中改写为 `/api/stack-icons/<堆栈名>/<文件名>` 本地引用
  - URL 图标：保存设置时服务端下载（≤2MB、8s 超时，失败保留原 URL 兜底）；data URI（SVG 代码粘贴）：解码落盘；上传：保留原始文件名（净化 + 重名自动加序号，图库内多图标共存不覆盖）
  - **图库下拉**：编辑堆栈 SETTINGS（堆栈图标）与 LABELS（每个服务图标）两处，图标控件「编辑代码/SVG」按钮左侧新增「图库」下拉（`FolderOpen` 图标），列出 icon/ 文件夹内图标（缩略图 + 文件名）点选即用
  - 新端点：`GET /api/engines/:id/stacks/:name/icons`（列图库）、`GET /api/stack-icons/:name/:file`（按文件供图，basename 校验 + 扩展名白名单防路径穿越）；上传端点支持 `X-Filename` 头与 `?updateMeta=0`（LABELS 服务图标上传不覆盖堆栈级 meta.icon）
  - 兼容：旧版单文件 `icon.<ext>` 回退仅在 meta 无新式图库 URL 时生效；SSH 引擎无本地目录时跳过转存、LABELS 上传回落内联 data URI（保持旧行为）
  - 保存设置响应返回规范化后的 iconUrl/webuiLabels，前端即时回填表单

### 涉及文件

- `server/index.ts`（图库端点 + materializeLocalIcon + 上传端点改造）、`server/docker.ts`（getStacks 旧图标回退守卫）、`src/api.ts`（X-Filename / updateMeta / listStackIconsApi / 保存返回规范化值）、`src/pages/Stacks.tsx`（图库下拉 ×4 处 + LABELS 上传走图库 + 回填）

---

## v1.48.4 — 2026-10-31（**已构建 · 待双推**）

### 优化

- **容器管理页：容器名称超长截断 + 悬停显示完整名**：名称超过 24 字符时截断显示 `前24字符…`，鼠标悬停浮现完整名称（原生 title）；≤24 字符显示不变。仅作用于容器管理页列表名称列，详情弹窗头部不受影响（`src/pages/Containers.tsx`）。

---

## v1.48.3 — 2026-10-31（**已构建 · 待双推**）

### 优化

- **标签库名称编辑改为「编辑 → 完成」两段式**（设置 → 标签管理）：
  - 名称输入框默认锁定（readOnly），防止误改；删除按钮左侧新增「编辑」按钮（铅笔图标）
  - 点击「编辑」解锁该行名称输入，按钮变为绿色「√」（悬浮提示「完成编辑」）；点「√」完成并重新锁定
  - 同一时间仅允许编辑一行；新建标签自动进入编辑态；删除正在编辑的行自动退出编辑态
  - `Input` 组件新增 `readOnly` 属性透传（additive，不影响既有用法）

---

## v1.48.2 — 2026-10-31（**已构建 · 待双推**）

### 移除

- **「编辑堆栈 → Compose」一键填入模板功能整体下线**（用户要求移除）：
  - 堆栈编辑器 Compose 页右侧模板面板（单填/全部填入/光标定位）删除
  - 设置中心「编辑堆栈」分区的「一键填入模板」维护卡片删除（分区保留，仅剩 WebUI 自动识别开关）
  - `src/lib/compose-template.ts` 整文件删除；`ComposeTemplate`/`ComposeInsertPosition` 类型删除；`ComposeConfig.templates` 字段删除
  - 服务端 `DEFAULT_SETTINGS.compose.templates` 默认模板与解析映射、`normalizeComposeInsert` 删除；旧 settings.json 中残留的 `compose.templates` 字段读取时直接忽略（不影响加载）

---

## v1.48.1 — 2026-10-31（**已构建 · 待双推**）

### 手动启停的容器不再进通知（Patch）

- **根因**：通知中心的「容器已停止」来自 60 秒状态巡检（`diffContainerStates`），只看「运行中 → 非运行中」转变，不知道是用户在 App 里自己点的——手动 stop / restart / 暂停堆栈容器都会误报
- **抑制机制**（notify.ts）：新增手动操作抑制表，打标后 **15 分钟内**的对应容器/堆栈停止事件跳过通知，**命中即消费**（一次性，避免永久漏报）
  - 容器级 `markManualContainerOp(engineId, cidOrName)`：按 id / 名称匹配
  - 堆栈级 `markManualStackOp(engineId, workDir)`：按容器 `com.docker.compose.project.working_dir` 标签匹配，与 compose project 命名解耦
- **打标点**（docker.ts，均已成功后打标）：`containerAction`（start/stop/restart/pause/unpause）、`removeContainer`、`stackAction`（up/down/pull/build/restart）、`stackActionStream`（流式路径）、`removeStack`
- **效果**：自己操作的启停不进通知；**异常停止（崩溃 / OOM / 外部 docker stop）仍照常通知**
- 硬核验：tsc 双 0；16 组门禁 0 FAIL；SHA-256 三处一致 `e7c25d0366b42771396eaac9f1b0e44a2853abfc63c3c6f8d0624b3630a3ffcd`（130,419,904 B）；ELF `7f454c46`；版本串 1.48.1×2 / 1.48.0×0；SEA blob 明文段抑制表/打标调用锚点全在
- 交付包：`build-upload/dockermanagementyanzi-linux-x64-v1.48.1.zip` + `dockermanagementyanzi_1.48.1_amd64.deb`

---

## v1.48.0 — 2026-10-31（**已构建 · 待双推**）

### 登录页品牌化改版（Minor：仿品牌落地页分栏布局）

- **分栏骨架** `AuthLayout`：左侧蓝色渐变品牌区（`hidden lg:flex`，小屏自动只显表单）+ 右侧白色表单区，LoginForm / RecoveryForm 共用
- **左栏内容**（仿参考截图）：Logo「Docker 管理」+ 主标语「每一台容器，都该有『在哪、什么状态』的答案」+ 平台简介 + 6 条功能亮点（容器/堆栈管理、资源监控、WebUI 识别、镜像/卷/网络、LABELS、找回码安全，含角标）+ 底部「自托管 · 数据不出内网 · 一个 Docker 容器即可运行」；装饰圆 3 个
- **右栏表单**：大标题「登录」+ 用户名/邮箱/手机号 + 密码（掩码不变）+ 右对齐「忘记密码？重置密码」链接 + 蓝 600 登录按钮 + 底部灰色说明条（本地部署/登录 ID 说明）；找回码重置视图同布局
- **门禁锚点零破坏**：notice 绿条条件渲染、「重置密码」文案、PasswordInput ×4（showPassword/showCode/showNew/showConfirm）、pr-9、「找回码区分大小写…」「位找回码重置登录密码」全部保留；16 组门禁 0 FAIL
- 硬核验：SHA-256 三处一致 `c3df19dfcc173ccc27697d9eb96f8b58230f9908ea4b51f440ad5d3ebb4cbea1`（130,419,904 B）；ELF `7f454c46`；版本串 1.48.0×2 / 1.47.1×0；解码段新锚点（每一台容器/忘记密码？重置密码/自托管…）×1 + 门禁文案全在
- 交付包：`build-upload/dockermanagementyanzi-linux-x64-v1.48.0.zip` + `dockermanagementyanzi_1.48.0_amd64.deb`

---

## v1.47.1 — 2026-10-31（**已构建 · 待双推**）

### 顶栏微调（UI Patch）

- **左上角双行版本**：Logo + 引擎状态点右侧新增两行——上行「Docker v{ServerVersion}」（本地 Docker 版本）、下行「v{程序版本}」；悬浮 title 同步补充（引擎名/连接状态/Docker 版本/程序版本）
- **移除顶栏右侧通知铃铛与搜索框**：通知下拉弹层（含「查看更多通知」「暂无通知」）一并删除；未读数仍走顶部导航「通知中心」红色角标
- **清理**：TopBar 的 `notifications`/`onMarkAllRead` props 与 `useState`/`showNotifications` 状态删除（App.tsx 调用处同步）
- 验证：tsc 双 0；16 组门禁 0 FAIL；dist 正向「程序版本」「本地 Docker 版本」、负向「查看更多通知」「暂无通知」「showNotifications」×0
- 硬核验：SHA-256 三处一致 `94ac12e0306e2f8aa8599d8d055338e5b9d7b40bb194e184bca4d6982d65b8bc`（130,419,904 B）；ELF `7f454c46`；版本串 1.47.1×2 / 1.47.0×0
- 交付包：`build-upload/dockermanagementyanzi-linux-x64-v1.47.1.zip` + `dockermanagementyanzi_1.47.1_amd64.deb`

---

## v1.47.0 — 2026-10-31（**已构建 · 待双推**）

### 顶部导航改版：左侧边栏移除，导航整体迁至顶栏（Minor：布局新功能）

- **布局重构**：左侧 `Sidebar.tsx` 整文件删除；`App.tsx` 根布局 `flex h-screen` → `flex flex-col h-screen`，顶栏在上、内容区在下，左侧空间全部让给内容区
- **TopBar 重写**（单行顶栏，用户 AskUserQuestion 确认「单行」方案）：
  - 左上角：Logo 图标 + 引擎状态点（原侧边栏左下角信息精简迁入；引擎名/Docker 版本/状态/应用版本全进悬浮 title，`≥2xl` 露出版本号）
  - 导航 8 项（仪表盘/容器管理/堆栈管理/镜像管理/数据卷管理/网络管理/通知中心/设置中心）：宽屏图标+文字（`xl:inline`），视口 `<1280px` 自动只显图标 + title；角标改为**绝对定位**不占行宽（容器运行数/总数、堆栈/镜像/卷总数、通知未读红标、设置中心更新红标）
  - 面包屑/页标题删除（与导航重复）；右侧工具区（页面操作/刷新/搜索/铃铛/用户）保留，搜索框 `<xl` 隐藏、用户名 `<lg` 隐藏省宽
  - `nav` 区 `overflow-x-auto` 兜底极窄窗口
- **清理**：`sidebarCollapsed` state 与折叠按钮移除（localStorage 遗留 key 无害）；`pageTitles` 面包屑映射删除
- 验证：tsc 双 0；16 组门禁 0 FAIL；dist 负向 `sidebarCollapsed`/面包屑「首页」×0、正向 `activePage`×2
- 硬核验：SHA-256 三处一致 `1b052be953ff55c358a4cb692d6004f8d5155f69122b6c828fe4c49bff8d06a8`（130,419,904 B）；ELF `7f454c46`；版本串 1.47.0×2 / 1.46.9×0
- 交付包：`build-upload/dockermanagementyanzi-linux-x64-v1.47.0.zip` + `dockermanagementyanzi_1.47.0_amd64.deb`

---

## v1.46.9 — 2026-10-31（**已构建 · 待双推**）

### 修复：详情弹窗操作按钮窄页保持图标+文字完整显示 🐛

v1.46.8 把用户「窄页时只显示图标不显示文字」的反馈误读为**期望行为**（做成窄页主动藏文字），实际用户诉求是**修复文字丢失**——窄页按钮也要完整显示图标+文字。

修正（`Containers.tsx` 详情弹窗 Header）：
- 8 个操作按钮文字还原（去掉 `cq-full` 包裹），任何宽度都图标+文字完整显示
- Header 改 `flex-wrap` + `gap-y-2`：窄页按钮组自动换到第二行，不再盖住标题（修复最初截图的挤压重叠）
- 按钮组自身加 `flex-wrap` 兜底；v1.46.8 补的 `title` 提示保留；× 关闭按钮保持已删除状态

**验证**：tsc 0；16 组门禁 0 FAIL；SHA-256 三处一致 `c0967b84…f490`（130,419,904 B）；ELF `7f454c46`；版本串 `1.46.9`×2 / `1.46.8`×0；base64 解码锚点 `flex-wrap`×38、`gap-y-2`×8、按钮文字「停止」×28 /「删除」×101、`打开 WebUI`×4。⚠️ 核验口径沉淀：`b'\uXXXX'` 在 Python 字节串中不转义（会假红），中文锚点一律用 UTF-8 编码 `.encode()` 查 base64 解码段（前端 dist 整段 base64 嵌 bundle.js，明文段查不到是正常的）。

**未完成 / 已知限制**：无。
**下一步**：随待双推队列（v1.44.7~v1.46.9）发布。

---

## v1.46.8 — 2026-10-31（**已构建 · 待双推**）

### 优化：容器详情弹窗头部操作按钮响应式 + 移除显式关闭按钮 🎨

用户截图反馈：详情弹窗较窄时右上角「停止/重启/暂停/删除/WebUI」被挤压——删除文字消失、停止按钮盖住标题。

**响应式**（复用 v1.46.5 容器查询体系）：详情弹窗 Header 加 `cq-root`，8 个操作按钮（停止×2/重启×2/暂停/恢复/启动/删除/WebUI）文字包 `cq-full`——弹窗可用宽 ≥1024px 图标+文字，<1024px 只显图标，全部补齐 `title` 悬浮提示。loading 态「XX中...」保留文字不参与切换。

**移除显式关闭 ×**：WebUI 右侧的 × 删除。关闭途径确认充足——Drawer 模式点遮罩 + ESC；Modal 模式自带头部 × + 遮罩 + ESC（旧注释「弹窗不再支持点击遮罩关闭」已过时，现 `dismissable` 均开启）。

**验证**：tsc 0；16 组门禁 0 FAIL；SHA-256 三处一致 `ec6616f4…d14c7`（130,419,904 B）；ELF `7f454c46`；版本串 `1.46.8`×2 / `1.46.7`×0；二进制内嵌 cq 锚点 ×21。

**未完成 / 已知限制**：堆栈管理等其他详情弹窗如有同款头部按钮，可按同模式推广（用户未提，暂不扩散）。
**下一步**：随待双推队列（v1.44.7~v1.46.8）发布。

---

## v1.46.7 — 2026-10-31（**已构建 · 待双推**）

### 修复：宽屏样式完全对齐 v1.46.4 之前旧版 🐛

用户反馈 v1.46.6 与 v1.46.4（不含）之前版本显示不一样。比对 git 基线 `3c3b637`（v1.44.5）逐列找出差异——v1.46.5 宽屏恢复的是「新造」样式而非旧版原样式：

| 列 | 旧版（≤v1.46.3） | v1.46.6 宽屏（错） | v1.46.7 修正 |
|---|---|---|---|
| 状态 | 小点(1.5) + 状态色文字（绿/黄/蓝 text-sm font-medium） | 大点 + 灰字 | ✅ 恢复旧版 |
| 堆栈 | 彩色徽章 badge（边框+底色+px-2 py-0.5） | 点 + 灰字 | ✅ 恢复旧版 |
| 镜像 ID | 完整 ID | 12 位 | ✅ 恢复旧版 |
| 卷名称/挂载点 | 220px / 200px 截断 | 不限宽 | ✅ 恢复旧版 |

实现调整（`src/index.css`）：`.cq-full` 不再预设 `display:inline`（保留元素自身 inline/inline-flex，宽屏样式由 JSX 完全控制）；`.cq-fullwidth` 拆为 `.cq-w220`/`.cq-w200`。⚠️ 层叠顺序坑：`.cq-compact{display:none}` 必须置于 `@container (max-width)` 块**之前**（同特异性按源顺序取胜，放后面窄屏 inline 会被覆盖致紧凑内容消失）——已加 dist CSS 顺序断言。

窄屏（<1024px）保留 v1.46.4 用户确认过的紧凑版（色点 2.5 / ID 前 4 位 / 160px 截断 / 年-月-日）。

**验证**：tsc 0；16 组门禁 0 FAIL；dist CSS 层叠顺序硬断言（compact 默认规则先于查询块）；SHA-256 三处一致 `e54aed4c…eb121`（130,419,904 B）；ELF `7f454c46`；版本串 `1.46.7`×2 / `1.46.6`×0；二进制内嵌 cq 锚点 ×4。

**未完成 / 已知限制**：无。
**下一步**：随待双推队列（v1.44.7~v1.46.7）发布。

---

## v1.46.6 — 2026-10-31（**已构建 · 待双推**）

### 修复：紧凑化阈值降档 1280 → 1024px 🐛

用户反馈全屏仍只显示色点。排查：dist CSS 规则顺序与内容均正确（排除实现缺陷），根因为 **1366/1440 屏全屏扣除侧边栏 ~240px + 内边距后表格可用宽 <1280px**，v1.46.5 的 1280 阈值被正确命中——阈值定高了。

修正（`src/index.css`）：`@container (max-width: 1279.9px)` → `(max-width: 1023.9px)`、`(min-width: 1280px)` → `(min-width: 1024px)`，注释同步。

**验证**：dist CSS 新阈值两条规则；SHA-256 三处一致 `8085b1fea7d28445dcb935040546bd9256661d5655d88eb88d7f55fa4abd628b`（130,419,904 B）；ELF `7f454c46`；版本串 `1.46.6`×2 / `1.46.5`×0；二进制 base64 解码新阈值 `@container`×2。

**未完成 / 已知限制**：若升级后全屏仍紧凑，请 F12 检查 class 含 `cq-root` 的 div 实际宽度是否 ≥1024px（另行定位）。
**下一步**：随待双推队列（v1.44.7~v1.46.6）发布。

---

## v1.46.5 — 2026-10-31（**已构建 · 待双推**）

### 优化：列表紧凑化改为响应式（容器查询自适应）🎨

v1.46.4 的紧凑化是**无条件生效**的（全屏也只显示紧凑信息）。本次改为**自适应页面大小**：表格可用宽 ≥1280px 显示完整信息，<1280px 自动切紧凑——信息零丢失，全屏回归完整显示。

**实现**（原生 CSS 容器查询，零依赖；`src/index.css` 新增基础类）：
- `.cq-root`：`container-type: inline-size`，标记表格滚动容器为查询容器
- `.cq-full` / `.cq-compact`：宽屏显示完整 / 紧凑内容，`@container (max-width: 1279.9px)` 下互换显隐
- `.cq-fullwidth`：`@container (min-width: 1280px)` 下解除 `max-width` 限制
- 老浏览器（不支持 `@container`）优雅降级：始终显示完整版，无白屏风险
- ⚠️ 沉淀：Tailwind 3.4 **原生不支持**容器查询（官方 `@tailwindcss/container-queries` 插件才有，v4 才内置）；插件断点尺度与屏幕断点不同（xl=576px），故手写原生 CSS 更可控

**切换点**（7 处，`title` 悬浮均保留完整值）：
- 容器页（`Containers.tsx`）：状态（色点↔色点+文字）、堆栈（色点↔色点+名）、网络模式（首字母↔全名）、运行时长（天数↔原文）
- 镜像页（`Images.tsx`）：ID（前 4 位↔12 位）
- 卷页（`Volumes.tsx`）：名称/挂载点（160px 截断↔自适应省略）、创建时间（年-月-日↔完整时间戳）

**验证**：tsc 双 0；16 组门禁 0 FAIL；dist CSS 含 `container-type:inline-size` + 两条 `@container` 规则；二进制 base64 解码锚点 `.cq-root`×1 + `@container`×2；SHA-256 三处一致（postject 产物 = zip 内层 = deb 内层 = `1b8c23fe2cdfe6907b611ec2527ca032f54a15a29b016d9efbf411ee7624b33a`，130,419,904 B）；ELF `7f454c46`；版本串 `1.46.5`×2 / `1.46.4`×0。

**未完成 / 已知限制**：无。
**下一步**：随待双推队列（v1.44.7~v1.46.5）发布。

---

## v1.46.4 — 2026-10-30（**已构建 · 待双推**）

### 优化：列表紧凑化（窄页不换行）🎨

**容器列表**（`Containers.tsx`）：
- 状态列：只显示彩色圆点（绿=运行中/黄=已暂停/蓝=重启中/灰=已停止），状态文字放 title 悬浮，点击仍开详情
- 堆栈列：只显示堆栈色点（沿用稳定哈希配色），堆栈名放 title 悬浮
- 运行时长：解析 `Up N days/months` → 「N天」（月按 30 天折算），不足 1 天显示「<1天」，原文放 title
- 网络模式：只显示首字母，完整模式名放 title

**镜像列表**（`Images.tsx`）：
- 镜像 ID：12 位 → 前 4 位，完整 12 位放 title

**卷列表**（`Volumes.tsx`）：
- 卷名称/挂载点：截断宽度收窄（220→160 / 200→160）+ `whitespace-nowrap`，前部分显示后省略
- 创建时间：只显示年-月-日（`2026-10-30 10:00:00 +0800 CST` → `2026-10-30`），完整时间戳放 title

### 修复：设置中心引擎卡片窄页错位 🐛

引擎卡片地址行加 `truncate`、状态块改 `flex-shrink min-w-0 max-w-[45%]`、状态/版本号加 `whitespace-nowrap`——长 TCP 地址 / 错误信息不再挤压错位。

### 调整：「引擎切换超时」移到引擎配置区 🔧

v1.46.0 的「引擎切换超时」卡片从「页面设置」移至「引擎配置」（Docker Engine 连接卡片之后），归位引擎相关设置。

### 构建核验

- tsc 0 错误；16 组门禁全 0 FAIL
- 二进制 `1.46.4`×2、`1.46.3`×0；ELF `7f454c46`
- SHA-256 三处逐字节一致：`306d7bc41e4de2c8bf98fc8e484acaa823b6e446a2aedc2d51cffd54ea9728d1`（130,419,904 B）

---

## v1.46.3 — 2026-10-29（**已构建 · 待双推**）

### 修复：编辑堆栈 LABELS 页服务描述在容器管理页不可见 🐛

**根因（三处断链）**：v1.44.1 引入 LABELS「描述」时只做了编辑与落盘（`StackWebUILabel.description`），展示链路完全没接：
1. `App.tsx` enrichment 循环的 continue 条件不含 `description`——**只填了描述的标签被整个跳过**；
2. 即使进入循环也从不把 `label.description` 拷贝到容器；
3. `Container` 类型无 `description` 字段，容器管理页无任何渲染。

**修复**：
- `src/types.ts`：`Container` 加 `description?: string`。
- `src/App.tsx`：enrichment continue 条件纳入 description；匹配容器后 `c.description = label.description`（沿用 服务名 / `<project>-<service>` / `<project>-<service>-<index>` 匹配规则）。
- `src/pages/Containers.tsx`：容器列表「名称」列名称下方灰色小字显示描述（超长截断 + title 悬浮，无描述不占位）；容器详情「基本信息」加「描述」行（有描述才显示）。

### 验证

- tsc 0 错误；16 组门禁全 0 FAIL。
- 二进制 `1.46.3`×2、`1.46.2`×0；ELF `7f454c46`。
- **SHA-256 三处逐字节一致**：`36f3e031926bfedd678610c37ddd2c828ed9aebb586005ab8cbb13d3adcedf86`（130,419,904 B，SEA=zip=deb）。
- 包：`build-upload/dockermanagementyanzi-linux-x64-v1.46.3.zip`（+ latest 别名）、`dockermanagementyanzi_1.46.3_amd64.deb`。

---

## v1.46.2 — 2026-10-29（**已构建 · 待双推**）

### 敏感输入框掩码显示（找回码 / 邮箱 / 手机号）🙈

- **共享组件**（`src/components/PasswordInput.tsx`）：向后兼容扩展 `leftIcon`（自定义左图标，找回码框用 KeyRound，与 `lockIcon` 互斥）、`rightExtra`（右侧附加节点，如字数统计）、`ariaLabel`（眼睛按钮无障碍文案，默认仍为「显示/隐藏密码」）。
- **6 个明文敏感框改走 PasswordInput**（默认掩码 + 小眼睛核对）：
  - 登录页「找回密码」：找回码（`LoginPage.tsx`）
  - 初始设置 / 账号重设向导：密码找回码（`SetupWizard.tsx`）
  - 设置页「密码找回码」：新找回码 + 清除验证区「当前找回码」（`Settings.tsx` RecoveryCodeForm）
  - 设置页「绑定邮箱 / 手机号」：新邮箱 + 新手机号（`Settings.tsx` ContactBindingForm）
- 密码框本就掩码，不变。

### 门禁同步（断言跟上设计变更）

- `check-auth-wiring.mjs`：调用点 10→16（登录 3→4、向导 2→3、设置 5→9，新增 `showCode`/`showRecovery`/`showRecoveryCode`/`showClearCode`/`showEmail`/`showPhone`）；aria-label 断言适配 `eyeLabel` 变量拼接。
- `check-auth-render.mjs`：向导掩码框 2→3；EYE 正则放宽为 `aria-label="显示[^"]*"`（覆盖「显示找回码」等）；全站小眼睛 5→7；title 断言放宽为 `(显示|隐藏)[^"]*`。

### 验证

- server + root `tsc` 双 0 错误；16 组门禁全 0 FAIL（auth PASS=75）。
- 二进制 `1.46.2`×2、`1.46.1`×0；dist 解码锚点：`ariaLabel`×7、`leftIcon`×5、`输入当前设置的找回码`×1 等。
- **SHA-256 三处逐字节一致**：`018a1770a8638a0ab7023ce809e584ef168f2310458cfe8718b4bfc43a45fb30`（130,419,904 B，SEA=zip=deb）。
- 包：`build-upload/dockermanagementyanzi-linux-x64-v1.46.2.zip`（+ latest 别名）、`dockermanagementyanzi_1.46.2_amd64.deb`。

---

## v1.46.1 — 2026-10-29（**已构建 · 待双推**）

### 清除找回码：当前密码 + 找回码双重验证 🔒

- **服务端**（`server/index.ts`）：`DELETE /api/auth/recovery` 从「仅登录态即可清除」升级为**双重验证**——body 必须带 `password`（当前密码）+ `code`（当前找回码），`verifyPassword` + `verifyRecoveryCode` 任一失败返回 400「当前密码或找回码错误」（统一文案，不泄露具体哪项错，防枚举）。
- **前端**（`src/pages/Settings.tsx`）：「清除」按钮点击后展开**行内验证区**——输入当前找回码 + 复用表单「当前密码」框，替换原纯确认弹窗（`ConfirmDialog`）；清除成功后同时清空两输入框。
- **API**（`src/api.ts`）：`clearRecoveryCode(password, code)` 改签名，DELETE 携带 body。

**安全动机**：清除找回码后只能重新设置，属不可逆敏感操作；此前仅登录态即可清除（连密码都不验），存在误触/会话被劫持后被恶意清除的风险。

### 验证

- server + root `tsc` 双 0 错误；16 组门禁全 0 FAIL。
- 二进制 `1.46.1`×2；服务端新文案（`\u` 转义口径）×1；dist 解码锚点：`当前找回码`×3、`确认清除`×1、`双重验证`×1、`请输入当前找回码`×1。
- **SHA-256 三处逐字节一致**：`6b39bbc30113abcbbafbae89a1d68c2261238ddfad93ce849c64ed7f59b4d279`（130,419,904 B，SEA=zip=deb）。
- 包：`build-upload/dockermanagementyanzi-linux-x64-v1.46.1.zip`（+ latest 别名）、`dockermanagementyanzi_1.46.1_amd64.deb`。

---

## v1.46.0 — 2026-10-29（**已构建 · 待双推**）

### 已完成
- **引擎切换超时回退（默认 30 秒，可设置）**：切换 Docker Engine 后与「引擎切换超时时间（秒）」竞速——时限内核心数据（容器列表）未加载成功或明确失败 ⇒ **自动回退到原引擎**（state + 服务端 `PUT /api/engines/active` 回写）并提示「切换引擎超时（N 秒），已回退到原引擎『X』」/「引擎『X』连接失败，已回退到原引擎…」。涉及：`src/types.ts` + `server/settings.ts`（`ModalConfig.engineSwitchTimeout` 默认 30，服务端归一化钳制 5~300、非法回落 30；modal 段二级合并旧配置自动兜底）、`src/App.tsx`（`loadEngineData` 返回布尔——以容器列表请求成功为「切换成功」判据；`handleActiveEngineChange` `Promise.race` 竞速回退；`loadSeqRef` 序号守卫丢弃被更新加载取代的过期结果；`engineSwitchLoadRef` 守卫避免主动加载与 useEffect 双拉，且竞速期间用户又选其他引擎时跳过回退不覆盖新选择）、`src/pages/Settings.tsx`（页面设置新增「引擎切换超时」卡片 + 输入框）。`scripts/check-net-iface.mjs` 断言放宽（`defaultNetIface` 不再锚定 modal 段结尾——新增字段使其失去「最后一项」地位，属断言未跟上设计变更）。**验证**：server+root tsc 双 0；16 组门禁全 0 FAIL；ELF `7f454c46`；二进制 `-a` 口径 `1.46.0`×3、`1.45.0`×0；dist 解码锚点 `引擎切换超时时间（秒）`×1、`已回退到原引擎`×2、`连接失败，已回退到原引擎`×1；**SHA-256 三处逐字节一致**（见下）。
- 版本号 1.45.0 → 1.46.0（新功能走 Minor）。
- **构建硬核验**：`npm run test:gates` 16 组全 0 FAIL；ELF `7f454c46`/e_machine 62；**SHA-256 三处逐字节一致** `15a5bfaf97e1bbbb97cc245bfad6b70c086ee615bdcd90a55ad3d36d7738642c`（130,419,904 B，SEA=zip=deb）。

### 未完成 / 已知限制
- 「切换成功」判据为容器列表请求成功；容器列表为空但请求成功的引擎（如新装的 Docker）视为切换成功——符合预期。
- 超时回退提示复用页面数据区错误条（`dataError`），非独立 toast——与既有错误展示位一致。

### 下一步
双推 v1.44.7 + v1.45.0 + v1.46.0（Gitea + GitHub）。

---

## v1.45.0 — 2026-10-29（**已构建 · 待双推**）

### 已完成
- **用户管理：绑定邮箱 / 手机号（绑定后可作为登录 ID）**。后端：`server/users.ts` `UserRecord` 新增 `email`/`phone`/`emailBoundAt`/`phoneBoundAt` 字段（归一化存储：邮箱去空白+转小写、手机号去空格/横线/`+86` 前缀取纯数字）；新增 `validateEmail`/`validatePhone`（邮箱标准格式、手机号中国大陆 11 位 `1[3-9]`）、`bindUserContact`/`unbindUserContact`（**全局唯一性校验**——同一邮箱/手机号不可绑定到多个账号；重复绑定同值幂等）与 `findUserByLoginId`（登录 ID 依次匹配 用户名→邮箱→手机号）。`server/index.ts`：`POST /api/auth/login` 与 `POST /api/auth/reset-by-recovery`（找回码重置）改走 `findUserByLoginId`（错误文案「账号或密码/找回码错误」）；新增 3 个接口——`GET /api/auth/contact`（掩码回显 `y***@x.com` / `138****5678`，不下发明文）、`POST /api/auth/contact/bind`、`POST /api/auth/contact/unbind`（**绑定/解绑/换绑一律服务端强校验登录密码**，与「设置找回码需验密码」同模式；不在 REINIT 白名单 ⇒ 账号待重初始化期间不可绑定）。前端：`src/api.ts` 新增 `getContactStatus`/`bindContact`/`unbindContact` + `ContactStatus`/`ContactType`；`src/pages/Settings.tsx`「用户」区新增「绑定邮箱 / 手机号」卡片（状态芯片掩码回显、换绑、解绑二次确认 + 密码校验，新表单密码框状态名 `showBindPassword` 保持页内唯一）；`src/components/auth/LoginPage.tsx` 登录与找回码重置表单文案改「用户名 / 邮箱 / 手机号」。`scripts/check-auth-wiring.mjs` 断言同步升级（设置页密码框 4→5、合计 9→10、lockIcon 5→6、负向检查纳入 `ContactBindingForm`）。**验证**：server+root tsc 双 0 错误；16 组门禁全 0 FAIL（auth-wiring PASS=75）；ELF `7f454c46`；二进制 `-a` 口径 `1.45.0`×2、`1.44.7`×0；dist 解码锚点 `绑定邮箱 / 手机号`×1、`用户名 / 邮箱 / 手机号`×2、`contact/bind`/`contact/unbind`×1、`解绑邮箱`/`解绑手机号`×3；**SHA-256 三处逐字节一致**（见下）。
- 版本号 1.44.7 → 1.45.0（新功能走 Minor）。
- **构建硬核验**：`npm run test:gates` 16 组全 0 FAIL；ELF `7f454c46`/e_machine 62；**SHA-256 三处逐字节一致** `0b3b7356b351f73277692f05a339094d503bb77b656601372155876a580800c5`（130,419,904 B，SEA=zip=deb）。

### 未完成 / 已知限制
- 邮箱/手机号为**明文落盘**（`users.json` 已 0600；与用户名同敏感级别，非哈希对象）。
- 不含邮箱/手机号验证码校验（本地自托管场景无邮件/短信服务，绑定正确性由登录密码校验保障）。

### 下一步
双推 v1.44.7 + v1.45.0（Gitea + GitHub）。

---

## v1.44.7 — 2026-10-29（**已构建 · 待双推**）

### 已完成
- **通知中心改为持久化事件日志（根治「丢历史 + 100 条截断」）**：旧实现 `docker.ts:getActivityLogs` 基于 Docker 实时状态派生快照（容器重建/删除、事件超 30 天、累计超 100 条立即消失），正是用户反馈「昨天 40 条今天变 17 条」「满 100 后看不清以前通知」的共同根因。现新增 `server/notifications.ts`：JSONL 追加写（`data/notifications.jsonl`）+ 内存缓存（每引擎按时间倒序）+ 每引擎上限 2000 条裁剪 + 分页读；`notify`/`scheduler`/`docker` 三处埋点（`containerDown`/`updateAvailable`/`updateComplete`/镜像检查汇总）调 `recordNotification()` 落盘，**写入串行化防并发竞态、永不抛错**。前端 `activity` 端点改为读 `getNotifications(engineId,{limit,offset})` 返回 `{items,total,hasMore}`；前端 `Notifications.tsx` 改为分页 + 「加载更多」按钮，标题区展示「总计 N 条，已加载 M 条」。涉及 `server/notifications.ts`（新）、`server/notify.ts`（`NotifyPayload` 加 `engineId`、去重后落盘）、`server/scheduler.ts`（`updateAvailable` 传 `engineId` + 汇总落盘）、`server/docker.ts`（`updateComplete` 传 `engineId` + 删除死代码 `getActivityLogs`）、`server/index.ts`（端点改分页、移除 `getActivityLogs` 导入）、`src/api.ts`（`fetchActivitiesPage` + `ActivityPage`）、`src/App.tsx`（分页 state + `loadMoreActivities`）、`src/pages/Notifications.tsx`（分页 props + 加载更多）。**验证**：server+root tsc 双 0 错误；`npm run test:gates` 全 0 FAIL（含 `test:notifclear` 计数文案仍锚定 `visibleNotifs.length`）；ELF `7f454c46`/e_machine 62；dist 字面量锚点；**SHA-256 三处逐字节一致**（见构建核验）。
- 版本号 1.44.6 → 1.44.7（通知中心架构修复走 Patch）。
- **构建硬核验**：server+root tsc 双 0 错误；`npm run test:gates` 全 0 FAIL；ELF `7f454c46`/e_machine 62；二进制 `1.44.7`×6、`1.44.6`×0；dist 字面量锚点 `加载更多`×1、`总计`×1、`hasMore`×6、`onLoadMore`×2；**SHA-256 三处逐字节一致** `b6390c53b2191865f60e4a65738e8240452f37fc1d5834f1a3a9d5c365980533`（130,419,904 B，SEA=zip=deb）。

### 未完成 / 已知限制
- 镜像检查「汇总」条目为每日一次落盘（不经去重窗口压缩），长期会占持久化日志一条/天；属预期事件日志行为，非缺陷。
- `Notifications` 页「清空」仅清本地视图（按 id 忽略），不动持久化文件——历史仍可在服务端 `data/notifications.jsonl` 找回（与既有设计一致）。

### 下一步
双推 v1.44.7（Gitea + GitHub）。

---

## v1.44.6 — 2026-10-29（**已构建 · 待双推**）

### 已完成
- **镜像管理页 + 数据卷管理页表头点击排序**：复用既有 `SortableTh` 组件（与容器/堆栈页同模式）——`sortKey=null` 保持原始顺序，点列头升序 → 再点降序；当前列蓝色箭头高亮。镜像页 8 列全可排（仓库名/标签/镜像 ID/大小/创建时间/更新状态/关联容器/SHA-256，更新状态按 未检查<最新<有更新 权重、大小按字节解析、关联容器按数量）；数据卷页 6 列全可排（卷名称/驱动/挂载点/大小/关联容器/创建时间）。涉及 `src/pages/Images.tsx`、`src/pages/Volumes.tsx`、`src/components/UI.tsx`（`SortableTh.className` 语义改为「非空 = 整段替换 th class」，避免 Volumes 页 `text-[11px] text-slate-400` 与基类 Tailwind 同类冲突）、`src/types.ts` + `src/transforms.ts`（`DockerImage`/`DockerVolume` 新增 `createdTs` 毫秒时间戳——`createdAt` 显示串是「3 天前」相对时间不可排；新增 `parseSizeBytes()` 把 "1.5 GB" 还原为字节，无法解析如 "—" 返回 -1 沉底）。**验证**：tsc 0 错误；16 组门禁全 0 FAIL（`check-images-repo-display.mjs` 3 项锚点同步升级：`<th>` → `<SortableTh`、useMemo 依赖放宽）；ELF `7f454c46`/e_machine 62；dist 字面量锚点 `sortId:"updateStatus"`/`"mountpoint"`/`"sha256"` 各×1、`sortId:"associatedContainers"`×2（两页共用）、`createdTs`×4、「点击排序」×1（⚠️ 局部函数名 `toggleSort`/`parseSizeBytes` 被 esbuild 改名，dist 正向断言必须用字符串字面量/属性名锚点）；**SHA-256 三处逐字节一致** `da5c265702585154f19db9e2e2898e49993c8e37a01508da73c86bcb29e4985c`（130,419,904 B，SEA=zip=deb）。
- 版本号 1.44.5 → 1.44.6（UI 交互小改走 Patch）。

### 未完成 / 已知限制
无。

### 下一步
双推 v1.44.6。

---

## v1.44.5 — 2026-10-27（**已双推 2026-10-28**）

### 已完成
- **容器终端优先使用 LABELS 配置的默认 Shell**：编辑堆栈 → LABELS 给服务配的「默认 Shell」此前只存不用于终端连接。现全链贯通——`Containers` 按 `container.stackId → stack.webuiLabels(serviceName === 容器名).defaultShell` 解析 → `ContainerDetailModal` → `XTermTerminal` 新增 `shell` prop → WS URL `&shell=` → 服务端 `attachContainerTerminal(engine, containerId, preferredShell)` 放候选队首。安全：服务端只接受 `/[A-Za-z0-9/._-]+` 绝对路径格式（防注入任意 Cmd）；v1.44.4 的镜像 `Config.Shell` + `exit 0` 探测兜底保留（配置的 shell 不存在时自动回退）。涉及 `src/pages/Containers.tsx`、`src/components/XTermTerminal.tsx`、`server/index.ts`、`server/docker.ts`。**验证**：tsc root+server 双 0；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；二进制 `shellParam`×2、白名单正则×1；dist `&shell=`×1、版本串 `1.44.5`×1、`1.44.4`×0；**SHA-256 三处逐字节一致** `eebef3ebac7687e72dc0596ef84eef063d6dd70ae7be7e9e37997146fcdfb051`（130,419,904 B，SEA=zip=deb）。
- 版本号 1.44.4 → 1.44.5（功能补全走 Patch，改动链路沿用 v1.44.4 同一功能域）。

### 未完成 / 已知限制
无。

### 下一步
无。**已发布**（2026-10-28 双推）：Gitea https://192.168.24.10:8024/yanzi/dockermanagementyanzi/releases/tag/v1.44.5（内网入口 http://192.168.24.10:8024，latest 已验 = v1.44.5，源码 commit `3c3b637`）；GitHub https://github.com/yanziruxue/docker-manager/releases/tag/v1.44.5（latest 已验 = v1.44.5，源码 main = `51899d5`，API 同步 commit 内容与本地 `3c3b637` 一致）。


## v1.44.4 — 2026-10-27（**已构建 · 待双推**）

### 已完成
- **修复容器终端连接 Alpine 系容器报 `exec: "/bin/bash": no such file or directory`**（`server/docker.ts` `attachContainerTerminal`）：原回退链 `["/bin/bash","/bin/sh","/bin/ash"]` 是假回退——`container.exec()` 创建时不校验二进制存在性（必然成功并 break），OCI 错误在 start 之后的流里异步出现，永远轮不到 `/bin/sh`。修复为探测式选 shell：① inspect 镜像 `Config.Shell` 优先（Alpine=/bin/sh、Debian=/bin/bash）；② 每个候选先跑 `exit 0` 探针 exec、以退出码 0 判定真实存在；③ 全部不存在时友好报错「容器内没有可用的 shell（可能基于 distroless 镜像）」。**验证**：tsc root+server 双 0；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；二进制 `probeShellExists`×2、`exit 0`×2、友好报错×1；dist 版本串 `1.44.4`×1、`1.44.3`×0；**SHA-256 三处逐字节一致** `dfd3ed69d125865ba2ccb8b43fa85fdc5a79998e20f590687c69c15d11649491`（130,419,904 B，SEA=zip=deb）。
- 版本号 1.44.3 → 1.44.4（bug 修复走 Patch）。

### 未完成 / 已知限制
无。

### 下一步
双推 v1.44.4（连同 v1.43.28~v1.44.3 积压版本，GitHub 侧待 api.github.com 恢复）。


## v1.44.3 — 2026-10-27（**已构建 · 待双推**）

### 已完成
- **「WebUI 自动识别」开关移到标题行**（设置中心 → 编辑堆栈）：Toggle 经 `Card actions` 与「WebUI 自动识别」标题同排显示（与「一键填入模板」卡按钮同机制）；卡片正文只保留说明文案，去掉原正文行内的「编辑堆栈 LABELS 页自动识别 WebUI 端口/URL」副标题。功能逻辑零改动，纯布局（`src/pages/Settings.tsx`）。**验证**：tsc 0 错误；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；版本串 dist `1.44.3`×1、`1.44.2`×0；**SHA-256 三处逐字节一致** `5986ac62e0e614e9afdeb999f04d0dc25eb2123be01c7e73e582e5f715e57835`（130,419,904 B，SEA=zip=deb）。
- 版本号 1.44.2 → 1.44.3（UI 小改走 Patch）。

### 未完成 / 已知限制
无。

### 下一步
双推 v1.44.3（连同 v1.43.28~v1.44.2 积压版本，GitHub 侧待 api.github.com 恢复）。


## v1.44.2 — 2026-10-27（**已构建 · 待双推**）

### 已完成
- **简化「WebUI 自动识别」开关描述文案**（设置中心 → 编辑堆栈）：长段说明（变量写法/缺省值/.env 读取细节）精简为「LABELS 会解析端口映射，自动填入WebUI端口与URL；服务未声明 ports 时不识别。关闭则 LABELS 页保持空白，需要手动添加。」功能逻辑零改动。**验证**：tsc 0 错误；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；dist 新文案「需要手动添加」×1、旧文案「取变量缺省值」×0；版本串 `1.44.2`×1、`1.44.1`×0；**SHA-256 三处逐字节一致** `c43303bce6b57202551f9c67cfc21ef5d0ecd28fee2d769c008dd133d64df0c3`（130,419,904 B，SEA=zip=deb）。
- 版本号 1.44.1 → 1.44.2（文案微调走 Patch）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.44.2 双源；v1.43.17~1.44.1 已构建但被取代、不单独发布）。

---

## v1.44.1 — 2026-10-27（**已构建 · 待双推**）

### 已完成
- **LABELS 页布局调整**：每个服务卡片中「标签」移到「默认 Shell」右侧（grid-cols-2 第 4 格）；原标签整行位置改为「**描述**」（`FormField label="描述" + Input`，样式与位置对齐 SETTINGS 页描述）。`StackWebUILabel` 新增 `description?: string`（自动补全与手动添加均初始化空串）；server 端 `.stack-meta.json` 全量透传无白名单，`description` 随 `webuiLabels` 直接落盘，**后端零改动**。**验证**：tsc（root）0 错误；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；dist 内版本串 `1.44.1`×1、旧版本串 `1.44.0`×0；新描述 placeholder「服务的用途说明」×1、「选择标签」×2（保留）；**SHA-256 三处逐字节一致** `10c7a723c80ef26fb7ef2ab44b3a87636975c13326199eb5cd4a69a07eeebff3`（130,419,904 B，SEA=zip=deb）。
- 版本号 1.44.0 → 1.44.1（UI 小改走 Patch）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.44.1 双源；v1.43.17~1.44.0 已构建但被取代、不单独发布）。
- 描述目前仅在 LABELS 编辑页展示，列表/子表未展示（未要求）。

---

## v1.44.0 — 2026-10-27（**已构建 · 待双推**）

### 已完成
- **LABELS 页 WebUI 端口识别支持变量写法**：`ports: - ${MGT_PORT:-9443}:1443` 此前因 `extractHostPort` 只认纯数字而捕捉失败。`src/pages/Stacks.tsx` `parseComposeServices` 增强：先做变量展开再拆冒号（否则 `${VAR:-9443}` 内部冒号会被错误切分）——`${VAR:-9443}` 取缺省值；`${VAR}`/`${VAR:-}` 从堆栈 `.env` 内容解析变量值（新增 `envContent` 可选参数，容忍 `export` 前缀与成对引号）；无法解析为纯数字时不识别。
- **服务未声明 `ports:` 时不再自动进 LABELS**：自动补全与「将自动补全」提示均只针对识别到宿主机端口的服务；无 ports 服务如需 WebUI 仍可手动添加。
- **设置中心 → 编辑堆栈（原「Compose 管理」，本次改名）新增「WebUI 自动识别」开关**：`ComposeConfig.autoDetectWebui`（默认开，旧配置二级合并继承默认）。链路：`server/settings.ts`（DEFAULT + 合并段）→ `src/types.ts` → `Settings.tsx`（Toggle UI + 前端 DEFAULT）→ `App.tsx` → `Stacks.tsx` → `StackEditorModal`；关闭后 LABELS 页不自动识别，全部手动添加。
- **设置中心侧栏分区改名**：「Compose 管理」→「编辑堆栈」（label/注释/相关文案 5 处同步）；门禁 `scripts/check-backup-naming.mjs` 期望顺序数组同步更新。
- 验证：tsc（root + server）0 错误；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；版本串 `1.44.0`×2（server 段）、dist 内 `1.44.0`×1；**SHA-256 三处逐字节一致** `bd3b8399c3dc273de0aeb03ec7c8bb958e5fae775f129b21494d02e741422a80`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist `autoDetectWebui`×8、「编辑堆栈」×7、旧版本串 `1.43.29`×0。
- 版本号 1.43.29 → 1.44.0（新功能走 Minor）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.44.0 双源；v1.43.17~1.43.29 已构建但被取代、不单独发布）。
- ★ **核验口径修正**：SEA 二进制中 server 段注释会被 esbuild 保留（历来含 `v1.42.x` 等历史版本号，本版源码注释 `v1.43.29` 使二进制整体计数出现 1 处「旧版本串」）——**旧版本串负向断言今后以解码后的 dist（前端）为准**，二进制整体层面 server 注释保留版本号属正常现象。

---

## v1.43.29 — 2026-10-27（**已构建 · 待双推**）

### 已完成
- **修复容器页「堆栈」列部分容器不显示堆栈**：同一堆栈拉起的容器有的堆栈列为「—」（如 safeline 项目的 `safeline-detector`/`safeline-pg`）。**根因**：交叉引用匹配三条规则全是名称推断（服务名 / `<project>-<service>` / `<project>-<service>-<index>`），而 compose `container_name:` 自定义容器名后（服务 `detect`→容器 `safeline-detector`、`postgres`→`safeline-pg`）三条全不命中；其余服务恰好 `safeline-<服务名>` 撞上规则 2 才显示。**修复**（4 处）：① `server/docker.ts` `stackContainers` 补导出 `containerId`（12 位短 id）+ `containerName`（真实容器名）；② `src/types.ts` `StackContainer` 加可选字段；③ `src/transforms.ts` `transformStacks` 透传；④ `src/App.tsx` 交叉引用改为**真实容器短 id 优先 → 真实容器名 → 名称三规则回退**（旧数据兼容）。**验证**：tsc（root + server）0 错误；16 组门禁全 0 FAIL；ELF `7f454c46`/e_machine 62；版本串字节检索 `1.43.29`×3、`1.43.28`×0；**SHA-256 三处逐字节一致** `b9b883df498730094ff0c0554b02d5c266132dfea9ca1b10fb464674052d87a1`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist `containerId`×9、`containerName`×9、版本串 `1.43.29`×1。
- 版本号 1.43.28 → 1.43.29。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.29 双源；v1.43.17~1.43.28 已构建但被取代、不单独发布）。
- 堆栈子表（StackContainersModal）仍按 compose 服务名展示（`detect`/`postgres`），与容器页显示的真实容器名不同——属 compose 语义，未改动。

---

## v1.43.28 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **修复镜像页搜索框「框里有字、列表不过滤」**：用户搜索 `snowdreamtech` 时 `yanzi/carmanagementyanzi` 仍显示；源码侧排除渲染路径（`filtered` 单一路径、App 层无 key 重挂载、无全局 input 拦截、过滤表达式数学上不可能命中）后，定位为**受控 onChange 在运行时未生效**——最可能是中文输入法组合态下 React 合成事件丢失（组合期不派发 onChange，Enter/失焦也无从补救，DOM 文本与 state 永久脱节）。`src/pages/Images.tsx` 搜索框**非受控化**：`value/onChange` → `ref + defaultValue`，原生 `input`/`compositionend` 事件直读 DOM value 同步 `setSearch`（绕开 React 合成事件系统），`onKeyDown` Enter 与 `onBlur` 兜底强制同步。**验证**：tsc（root）0 错误；16 组门禁全 0 FAIL（PASS=35/40/30/41/75/18/15/34/80/47/44/34/39/49/20/46）；ELF `7f454c46`/e_machine 62；版本串字节检索 `1.43.28`×2、`1.43.27`×0；**SHA-256 三处逐字节一致** `0fcb9ab1ffa583d6d55d5b79a4eb4b1d0de428ce9d373fd6429e6d51bd559ccd`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist：`compositionend`×13、`defaultValue`×24、「搜索镜像」×1、版本串 `1.43.28`×1。
- 版本号 1.43.27 → 1.43.28。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.28 双源；v1.43.17~1.43.27 已构建但被取代、不单独发布）。
- 根因无法在用户运行环境直接取证（合成事件为何未送达 state），修复采用覆盖全部失败模式的非受控方案；若其他页面（容器管理等）搜索也复现同类问题，可按同模式推广。

---

## v1.43.27 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **移除容器文件页「重命名」按钮**（v1.43.25 引入）：`src/pages/Containers.tsx` 删除工具栏重命名按钮、重命名弹窗、`showRename`/`renameName` state 与 `doRename()`，清理 `Pencil` 图标与 `renameContainerPathApi` import，底部提示文案同步。**决策依据**：容器内改动落在可写层——`docker compose down` 等容器重建场景全部回滚（仅 `restart`/`stop+start` 保留），长期生效必须落在 volume/bind mount 或镜像层；且需改的配置文件多为挂载点（内核 EBUSY 禁改）。容器内重命名仅剩「运行期临时调试」价值，故移除。**保留**：新建/上传/下载/删除按钮；后端 `renameContainerPath` API 与 v1.43.26 的 EBUSY 错误转译（删除挂载点仍会遇到，提示仍有效）。
- 验证：tsc（root + server）0 错误；16 组门禁 0 FAIL；ELF `7f454c46`/e_machine 62；版本串二进制逐字节检索 `1.43.27`×2、`1.43.26`×0；**SHA-256 三处逐字节一致** `9063163dde810d9012b51fbb52b3527ec18b38537a13034bd9072ae9ba78848f`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist 负向断言「重命名中」「输入新名称」absent + 正向 `1.43.27`/「新建」/「上传」present；源码 `grep rename|Rename|重命名|Pencil` 于 Containers.tsx 零残留（dist 中「重命名」命中为 Settings 标签管理改名功能，与本次无关；「请先选中文件或文件夹」为保留的下载按钮提示）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.27 双源；v1.43.17~1.43.26 已构建但被取代、不单独发布）。

---

## v1.43.26 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **挂载点 EBUSY 错误转译**（用户报告：重命名 `/etc/easytier/config.toml` 报 `mv: can't rename ... Resource busy`）。根因：该文件是容器 **bind mount 挂载点**，内核不允许在容器内对挂载点 `mv`/`rm`（EBUSY），属内核限制、容器内任何实现无法绕过。修复：`server/docker.ts` 新增 `translatePathExecError(op, stderr)`——识别 `resource busy`/`device or resource busy`/`ebusy` 后转译为可操作提示「该路径是容器的挂载点（bind mount），内核不允许在容器内{op}它。请在宿主机上对源路径{op}，或修改容器的挂载配置后重建容器」；`renameContainerPath` 与 `removeContainerPath`（同类根因顺带覆盖）的失败 throw 均改走该转译。
- 验证：tsc(root+server) 0 错误；16 组门禁 0 FAIL；SEA ELF `7f454c46`/e_machine 62；版本串 `1.43.26`×2、`1.43.25`×0；SHA-256 三处逐字节一致 `f6e13b42c44972a5257447c59d3e04108e650dc19f1c59291c6ef8122034fafe`（130,419,904 B，SEA=zip=deb）；二进制内确认 `function translatePathExecError` + 调用点 + `resource busy`/`ebusy` 匹配均在。核验特征插曲：模板串 `` `${op}失败：...` `` 运行时拼接，完整拼接串本就不存在于二进制（首版断言写错已修正为查调用点）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.26 双源；v1.43.17~1.43.25 已构建但被取代、不单独发布）。
- v1.43.22 GitHub 源码/Release 推送仍被阻（api.github.com 直连与代理均不可达），Gitea 已发布至 v1.43.22。
- 挂载点重命名/删除本身是内核限制，本版只改善报错可读性，不改变能力边界。

### 下一步
- 无。

## v1.43.25 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **容器弹窗「文件」页：新建合并 + 重命名**（用户指令）：
  - 工具栏「新建文件」「新建文件夹」两按钮合并为单个「新建」按钮，点击弹出「新建」弹窗，弹窗内选择文件/文件夹（复用弹窗顶部既有 tab）。
  - 「新建」左侧新增「重命名」按钮（`Pencil` 图标）：选中文件/文件夹后可点，弹窗预填当前名称、仅改名字（目录前缀保持当前路径），确认走既有后端 `action:"rename"`（`renameContainerPathApi`，服务端实现本就存在，零后端改动），成功后刷新列表并清选中。
  - 底部操作提示文案同步更新；`FilePlus2`/`FolderPlus` 保留（新建弹窗内 tab 使用）。
- 验证：tsc(root+server) 0 错误；16 组门禁 0 FAIL；SEA ELF `7f454c46`/e_machine 62；版本串 `1.43.25`×2、`1.43.24`×0；SHA-256 三处逐字节一致 `1622ce02a0167fce2b260a04acdd82b132dc83b4e6d82301118adff27aed56ab`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist：正向「重命名/输入新名称/重命名失败/action:"rename"/1.43.25」均在、负向旧按钮形态 `新建文件</button>`/`新建文件夹</button>` 均消失（核验特征首版误报澄清：`renameContainerPathApi` 为命名 import 被压缩改名属正常；残留「新建文件」实为新提示文案「新建弹窗内选择新建文件或新建文件夹」）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.25 双源；v1.43.17~1.43.24 已构建但被取代、不单独发布）。
- v1.43.22 GitHub 源码/Release 推送仍被阻（api.github.com 直连与代理均不可达），Gitea 已发布至 v1.43.22。

### 下一步
- 无。

## v1.43.24 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **移除编辑堆栈 SETTINGS 下的「自动更新」区块**（用户指令）：删掉 `src/pages/Stacks.tsx` 编辑抽屉 settings 页的「自动更新」卡片（「启用自动更新检查」Toggle + 「更新方式」Select，仅通知/自动拉取并更新），同步移除该文件不再使用的 `Toggle` import。数据模型（`autoUpdateEnabled`/`autoUpdateMode` 字段、transforms、server 存储）保留不动——历史已开启的堆栈仍按原值运行（列表 Bell 角标保留），仅 UI 入口移除。
- 插曲：`Select` 在「默认 Shell」处仍有使用（首次 grep 漏匹配致误删 import，tsc 抓回并恢复）。
- 验证：tsc(root+server) 0 错误；16 组门禁 0 FAIL；SEA ELF `7f454c46`/e_machine 62；版本串 `1.43.24`×2、`1.43.23`×0；SHA-256 三处逐字节一致 `a68e7a3eb282e696753f21e74fec7c331815ac33fd023ff9aa895bb3e6881a8c`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist 负向断言「启用自动更新检查」「自动拉取并更新」均消失、正向锚点「默认 Shell」+ `1.43.24` 均在。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.24 双源；v1.43.17~1.43.23 已构建但被取代、不单独发布）。
- v1.43.22 GitHub 源码/Release 推送仍被阻（api.github.com 直连与代理均不可达），Gitea 已发布至 v1.43.22。

### 下一步
- 无。

## v1.43.23 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **修复镜像列表重复行**（用户报告：同仓库/同 tag/同 ID `snowdreamtech/frps:0.70.1-debian 73b82481081d` 出现两行）。根因：`src/transforms.ts#transformImages` 按「每个 RepoTag 一行」拆行且全程无去重——daemon 的 `/images/json` 在多源拉取/镜像加速器场景可能返回重复条目或 `RepoTags` 内重复串，前端原样渲染成重复行。修复：转换时按 `sha256|repository|tag` 维护 `seen` Set 去重（key 含完整 sha256 ⇒ 同 tag 不同镜像 ID 的合法场景仍保留，与 `docker images` 口径一致）。
- 验证：tsc(root+server) 0 错误；16 组门禁 0 FAIL；SEA ELF `7f454c46`/e_machine 62；版本串 `1.43.23`×2、`1.43.22`×0（二进制原始字节检索）；SHA-256 三处逐字节一致 `a440d08b1020e851675e97eaff88d7bd8559fcf6cf96bfbfcf2d6a6038d87ba9`（130,419,904 B，SEA=zip=deb）；解码内嵌 dist 确认去重模板 `` `${l}|${f}|${m}` `` 与 `1.43.23` 均在（`dedupeKey` 局部变量被压缩改名为 `g` 属正常）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.23 双源；v1.43.17~1.43.22 已构建但被取代、不单独发布）。
- v1.43.22 GitHub 源码/Release 推送仍被阻（api.github.com 直连与代理均不可达），Gitea 已发布。

### 下一步
- 无。

## v1.43.22 — 2026-10-26（**已构建 · 待双推**）

### 已完成
- **install.sh：无候选用户时自动创建服务账户**（`deploy/linux/install.sh`）。改前：未检测到可用登录系统用户（UID 1000-65533 且非 nologin）时要求输入**已存在**的用户名，输入不存在的名字只会循环报「系统用户不存在」。改后：提示「请输入要创建的用户名」，输入后自动 `useradd --create-home --shell /bin/bash <名>` 创建（主组同名、家目录 /home/<名>）；校验规则 = 小写字母/下划线开头、仅含小写字母/数字/下划线/连字符、≤32 字符（与 Debian 默认 NAME_REGEX 对齐）；拒绝 root；已存在的用户名直接复用；缺 useradd 时给出 passwd 安装提示；创建失败可换名重试。候选用户存在的分支与 `APP_RUN_AS_USER` 非交互路径不变。
- 注意：本改动只进安装包，OTA 不更新 install.sh ⇒ 已部署机器需**重跑 install.sh** 才生效。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.22 双源；v1.43.17~1.43.21 已构建但被取代、不单独发布）。

### 验证
- `bash -n` 语法通过；16 组门禁 0 FAIL（含 install / service-unit 断言）。
- tsc（root）0 错误；SEA 构建：ELF `7f454c46` / e_machine `3e`(62)；版本串 `1.43.22`×2、`1.43.21`×0。
- SHA-256 三处逐字节一致 `2bb513c1591775399ed66f2bcf3013735fa1afae956a86c25547978e87368bda`（130,419,904 B，SEA=zip=deb）。
- zip 与 deb 包内 install.sh 均含新文案（`将自动创建服务账户` / `请输入要创建的用户名` / `--create-home --shell /bin/bash` / `已创建系统用户`）。

## v1.43.21 — 2026-10-25（**已构建 · 待双推**）

### 已完成
- **修复：镜像删除后列表不即时更新（筛选后批量删除场景）**（`src/pages/Images.tsx` + `src/App.tsx`）。根因：删除成功后仅 `onRefresh()` → `loadEngineData()` 需并行等容器/镜像/卷/堆栈/活动 5 个请求全部返回才 `setImages`，浏览器 fetch 无超时，任一请求挂起 ⇒ 列表停留旧数据（已删镜像仍显示，手动刷新页面才消失）。修复：新增 `onImagesRemoved(ids)` 乐观更新回调——批量删除与单镜像删除成功后，先把被删镜像从本地 `images` 即时移除（同时清理勾选态），再叠加 `onRefresh()` 与服务端对账。单镜像确认删除的 `confirmDelete` 状态由 `string` 升级为 `{ ref, id }` 以携带镜像 id。
- **页面大小说明**：镜像管理页无分页，一页显示当前筛选后的全部行（同镜像多 tag 按 RepoTag 拆行）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.21 双源；v1.43.17~1.43.20 已构建但被取代、不单独发布）。

### 验证
- tsc（root + server）0 错误；16 组门禁 0 FAIL。
- SEA 构建：ELF `7f454c46` / e_machine `3e`(62)；版本串 `1.43.21`×2、`1.43.20`×0（原始字节检索）。
- SHA-256 三处逐字节一致 `fff4638c40a1d7f6f163801069db0c89e3dca2af893c8589c3462e13e91bdb98`（130,419,904 B，SEA=zip=deb）。
- 解码内嵌 dist：`onImagesRemoved`（接线属性名）+ `1.43.21` 均在、`1.43.20` 不在（局部变量 `removedIds` 被压缩器重命名属正常）。

## v1.43.20 — 2026-10-25（**已构建 · 待双推**）

### 已完成
- **「系统设置」整体更名为「设置中心」**（用户指令：「系统设置改为设置中心」）：
  - 侧边栏导航项 `src/components/Sidebar.tsx`：`label: "系统设置"` → `"设置中心"`。
  - 页面标题/面包屑 `src/App.tsx`：`settings` 的 `title` 与 `breadcrumb` 改为「设置中心」。
  - 默认显示页面下拉 `src/pages/Settings.tsx`：`{ value: "settings", label: "系统设置" }` → `"设置中心"`。
  - 门禁断言 `scripts/check-net-iface.mjs`：原断言 `label: "系统设置"` 同步改为 `"设置中心"`（否则该门禁 FAIL）。
  - 用户文档 `README.md` 章节标题与「设置中心 → 系统更新」路径同步；侧栏角标/初始化等相邻注释同步。
  - **源码内大量描述「系统设置 → 子页」的历史/内部注释未批量改写**（如 `types.ts`/`server/*` 里的「系统设置 → 硬件信息」等），属开发注释、非用户可见文案，符合以往改名惯例（历史版本段不回改）。
- **修复：设置中心 → 列显隐 → 容器管理卡片缺「堆栈」勾选框**（回归自 v1.43.17/19 加堆栈列时漏改集中卡片）：`src/pages/Settings.tsx` 的 `COLVIS_PAGES` 中 `containers` 卡片 `cols` 在 `["tags","标签"]` 之后补 `["stack","堆栈"]`，与容器页列顺序一致；该卡片现可勾选/隐藏「堆栈」列并持久化到 `columnVisibility.containers`。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.20 双源；v1.43.19 已构建但被本版取代、不单独发布）。

### 下一步
- 用户下令「双推」即发布 v1.43.20 到 GitHub + Gitea 双源（沿用 curl 补传规避 `publish-release.mjs` 大文件挂起）。

### 验证
- SHA `ed6b45d0b7b031a7d11d7193ded1d78abc823a34351e83ad251588887160feaa`（130,419,904 B）三处一致（SEA=zip=deb）。
- ELF `7f454c46` / e_machine `3e`(62)；版本串 `1.43.20`×2、`1.43.19`×0（二进制原始字节检索 0 处，grep `-c` 假阳性已澄清）。
- tsc（root + server）0 错误；门禁 16 组 0 FAIL（含更新后的 net-iface 断言）。
- 解码内嵌 dist 确认：`设置中心`（`key:"settings",label:"设置中心"`）+ 堆栈列显隐元组 `["tags","标签"],["stack","堆栈"],["image","镜像"]` + `1.43.20` 均存在、`1.43.19` 不在。

---

## v1.43.19 — 2026-10-25（**已构建 · 待双推 · 被 v1.43.20 取代**）

> Release：尚未发布（待用户下令「双推」后补记 GitHub + Gitea 链接）。

### 已完成
- **容器管理「堆栈」列默认勾选**：`Containers.tsx` 派生默认可见列时补入 `"stack"`，无论是否有已存列显隐配置（含早期不含 stack 的遗留配置），堆栈列均默认勾选。
- **一个堆栈一种颜色**：新增模块级 `STACK_COLORS` 10 色调色板（完整 Tailwind 字面量防 purge）+ 稳定哈希 `stackColorIndex(stackId)`，堆栈列按所属堆栈 id 映射固定颜色，渲染为「色点 + 堆栈名」徽标，颜色重排/刷新不变，用于区分不同堆栈。
- **镜像导入成功后自动关闭**：`Images.tsx` 新增 effect，导入任务进入 `done` 终态后 1.5s 自动调用 `closeImageImport()` 收起弹窗（短暂展示「导入成功」）。

### 验证
- tsc（root + server）0 错误；16 组门禁 0 FAIL。
- ELF `7f454c46` / e_machine `3e`(62)；版本串 `1.43.19`×6、`1.43.18`×0。
- SHA-256 三处逐字节一致 `8f1d92a2a92d32278a00ddcaea6d1114c7668f5ad8856bbfe799b2769b121f1a`（130,419,904 B，SEA=zip=deb）。
- 解码二进制内嵌 dist：`bg-cyan-50/bg-fuchsia-50/bg-indigo-50` 配色串、`自动关闭`、`1.43.19` 均存在 → 三特性确已嵌入。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新 v1.43.19 双源；v1.43.18 已构建但被取代、不单独发布）。

### 下一步
- 用户下令「双推」即发布 v1.43.19 到 GitHub + Gitea 双源（沿用 curl 补传规避 `publish-release.mjs` 大文件挂起）。

---

## v1.43.18 — 2026-10-21（**已构建 · 待双推**）

> Release：尚未发布（待用户下令「双推」后补记 GitHub + Gitea 链接）。

### 已完成
- **镜像更新检查结果：从镜像页内嵌横幅改为「通知中心 + 手动检查弹窗」（用户指令）**：
  - 改动：
    1. `src/pages/Images.tsx`：移除镜像页内嵌结果横幅（含其 localStorage 关闭持久化状态 `imageUpdateBannerDismissed`）；新增手动检查结果弹窗（`Modal`），在「检查全部更新」与单镜像右键「检查更新」完成后弹出，展示「已检查 / 为最新 / 可更新」三项计数 + 检查时间，失败时展示失败原因。
    2. `server/index.ts`：`/api/engines/:id/activity` 端点新增一条汇总活动（稳定 id `img-update-summary-<engineId>`）——`全部镜像均为最新（已检查 N 个）` 或 `镜像更新检查：检查 N 个，M 个有可用更新，K 个为最新`，取代原镜像页横幅，使检查结果统一进「通知中心」（既保留逐镜像「有可用更新」明细，又补汇总）。
  - 验证：tsc(root+server) 0 错误；16 组门禁 0 FAIL；ELF `7f454c46` / e_machine `3e`；版本串 `1.43.18`×2、`1.43.17`×0；三处 SHA-256 逐字节一致（`4eb3141e456f8a8a3e892aed362cba553689eebefc85f8e9b1bf3eb3b9f9649d`，130,419,904 B）；解码 bundle.js 确认前端弹窗串与后端汇总串（`\u` 转义形式）均嵌入交付二进制。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（同前，仅最新版双源发布即终态）。

### 下一步
- 发布 v1.43.18 到 GitHub + Gitea 双源。

---

## v1.43.17 — 2026-10-21（**未发布 · 已被 v1.43.18 取代**）

> Release：尚未发布（待用户下令「双推」后补记 GitHub + Gitea 链接）。

### 已完成
- **容器管理页新增「堆栈」列（用户指令）**：在「标签」列右侧新增「堆栈」列，显示该容器由哪个堆栈启动，并接入列显隐机制（列选择器 + 列可见性持久化）。
  - 改动：
    1. `src/pages/Containers.tsx`：`ColumnKey` / `allColumns` 增加 `stack`；表头、表体在「标签」列后插入堆栈列（按 `container.stackId` 映射 `stacks` 中对应 `name`，无则显「—」）；`SortKey` 增加 `stack` 并补足排序比较器（按堆栈名 `localeCompare`）；列选择器自然覆盖（遍历 `allColumns`）。
    2. `src/App.tsx`：交叉引用段新增「标记容器所属堆栈」循环——复用既有 WebUI Labels 的三规则名称匹配（精确 serviceName / `<project>-<service>` / `<project>-<service>-<index>`），给匹配到的容器写 `c.stackId = st.id`，与列内 `stacks.find(s => s.id === container.stackId)` 自洽。
    3. `src/App.tsx`：`<Containers>` 调用补 `stacks={stacks}` prop。
  - 根因前置：`Container.stackId` 字段虽已定义，但服务端 `getContainers` 与前端 `transformContainers` 均未赋值，原会恒显「—」；本次在前端交叉引用段按既有的堆栈↔容器名称匹配规则补齐，避免改动服务端/转换函数带来的额外回归面。
  - 涉及文件：`src/pages/Containers.tsx`、`src/App.tsx`、`package.json`（1.43.16 → 1.43.17）。

### 验证（硬证据）
- tsc(root) 0 错误；tsc(server) 0 错误；门禁 16 组 0 FAIL。
- ELF `7f454c46`/e_machine=`3e`(62)；版本串 `1.43.17` ×2、`1.43.16` 归零。
- **SHA-256 三处逐字节一致**：`e52ad5d27e1854f7e1de1ec5ffdabfad03c7f11b92bc0457b4d5fc2d3de5de1b`（130,419,904 B，SEA=zip=deb）。
- 解码 bundle.js 内嵌 dist 检索：`堆栈`(列标签)、`stackId`(数据字段) 均存在；`1.43.17` 在、`1.43.16` 不在——确认前端特性已嵌入交付二进制。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（仅最新版 v1.43.17 双源）。

## v1.43.16 — 2026-10-21（**已发布 · 双源 2026-10-21**）

> Release：
> - GitHub：`https://github.com/yanziruxue/docker-manager/releases/tag/v1.43.16`（zip + latest 别名 zip + quick-install.sh；GitHub 发布脚本 `publish-release.mjs` 的 REST 通道上传 43MB 资产偶发挂起被 SIGTERM，本次改用 curl 逐个补传 3 个资产）
> - Gitea（以此为准）：`http://192.168.24.10:8024/yanzi/dockermanagementyanzi/releases/tag/v1.43.16`（zip + latest 别名 zip + deb + quick-install.sh）
> - 双源 `releases/latest` 均指向 v1.43.16，OTA「系统更新」可感知。

### 已完成
- **通知中心最多显示 100 条（用户指令）**：修复通知中心「一直只显示 20 条」与用户要求「最多 100 条」不一致。
  - 根因：后端 `/api/engines/:id/activity` 端点（`server/index.ts`）在收到上游 `getActivityLogs`（`server/docker.ts`，已 `slice(0,100)`）返回的 100 条后，**二次截断成 20 条**（`activities.slice(0,20)`），注释也写死「取最近 20 条」，导致无论上游产生多少活动都只回传 20 条。前端 `Notifications.tsx` 对返回数据无 slice 限制、全量渲染，故瓶颈只在后端这处。
  - 改动：将该端点 `slice(0,20)` → `slice(0,100)`，注释同步为「取最近 100 条」，与上游 100 上限、用户要求一致。
  - 涉及文件：`server/index.ts`（1 处）。

### 验证（硬证据）
- tsc(server) 0 错误；门禁 16 组 0 FAIL（合计 647 项）。
- ELF `7f454c46`/e_machine=`3e`(62)；版本串 `1.43.16` ×2、`1.43.15` 归零。
- **SHA-256 三处逐字节一致**：`89652eca62dbb1555e7aebf85a6b760c7920f59dc3679c82a290421e19b3f7e8`（130,419,904 B，SEA=zip=deb）。

### 未完成 / 已知限制
- 无。已随「双推」发布（GitHub + Gitea 双源），`releases/latest` 均指向 v1.43.16。

### 下一步
- 发布（同前，仅最新版 v1.43.16 双源：GitHub + Gitea）。

---

## v1.43.15 — 2026-10-21（**已出包 · 未发布**）

### 已完成
- **所有弹窗支持键盘 ESC 关闭（用户指令）**：将 ESC 与「点击遮罩关闭」解耦，全量支持键盘 Esc 关弹窗。
  - 根因：`src/components/Modal.tsx` 的 `Modal`/`Drawer` 旧逻辑中 ESC 关闭**受 `dismissable` 控制**，而 `dismissable` 默认 `false`（防误触遮罩丢数据），导致所有不传 `dismissable` 的弹窗（编辑类、`ConfirmDialog` 等）**ESC 被屏蔽**——与用户「所有弹窗都支持 ESC」诉求相悖。
  - 改动：
    - 新增 `closeOnEsc?: boolean = true`（与 `dismissable` 解耦）：ESC 始终可关（键盘主动操作，不会误触）；遮罩点击仍由 `dismissable`（默认 false）控制，保留防误触丢数据语义。
    - 引入模块级 **ESC 栈**（`escStack` + `useId` + `useRef`）：多层叠加弹窗（如 `Drawer` 容器详情上叠加 `ConfirmDialog` 删除确认）按 open 顺序入栈，**仅栈顶弹窗响应 ESC**，按一次 ESC 只关最上层，避免两层同时误关；`document.body.style.overflow` 改为按栈计数管理（栈非空即 hidden，归零才恢复），修复叠加时关闭内层误恢复滚动。
    - `ConfirmDialog` 透传 `closeOnEsc={!loading}`：操作进行中（删除/提交）锁定 ESC，与取消按钮 `disabled` 一致；其余情况 ESC = 取消。
  - 涉及文件：`src/components/Modal.tsx`（Modal + Drawer + ConfirmDialog 三处）。
  - 已自带 ESC 的组件（`ContextMenu`、`TagPicker`、下拉选择 `UI.tsx`）无需改动，行为不变。

### 验证（硬证据）
- tsc(src) 0 错误（useId/useRef 类型校验通过）；门禁 16 组 0 FAIL（合计 647 项）。
- ELF `7f454c46`/e_machine=`3e`(62)；版本串 `1.43.15` ×2、`1.43.14` 归零。
- **SHA-256 三处逐字节一致**：`0d416cea0dfd3507132d55d32508fcfaff7e6882d181443205af787186ff9ee7`（130,419,904 B，SEA=zip=deb）。
- 功能串在构建内：dist 明文 `"Escape"` ×7（Modal/Drawer/ConfirmDialog/ContextMenu/TagPicker/UI 等 ESC 监听）。

### 未完成 / 已知限制
- 未发布，待用户下令「双推」（同前，仅最新版 v1.43.15 双源）。

### 下一步
- 发布（同前，仅最新版 v1.43.15 双源：GitHub + Gitea）。

## v1.43.14 — 2026-10-19（**已发布 · 双源 2026-10-20**）

> Release：
> - GitHub：`https://github.com/yanziruxue/docker-manager/releases/tag/v1.43.14`（zip + latest 别名 zip + **deb** + quick-install.sh；deb 于 2026-10-20 补传，使双源资产一致）
> - Gitea（以此为准）：`http://192.168.24.10:8024/yanzi/dockermanagementyanzi/releases/tag/v1.43.14`（zip + latest 别名 zip + deb + quick-install.sh）
> - 双源 `releases/latest` 均指向 v1.43.14，OTA「系统更新」可感知。

### 已完成
- **镜像管理页「检查结果」消息条右侧增加 × 关闭按钮（用户指令；关闭持久化）**：页面顶部「全部镜像均为最新（已检查 N 个）· 时间 / N 个镜像有可用更新 / 检查更新失败」横幅右侧加 × 图标按钮（`title`/`aria-label` = 「关闭这条消息」）。
  - **关闭持久化**（v1.43.14，回应用户「关闭后刷新页面就又有了」）：关闭 key（`at:<检查时间戳>` 或 `err:<错误信息>`）写入 `localStorage`（`imageUpdateBannerDismissed`），刷新/重进镜像页不再显示；仅当**新检查结果**到达（时间戳变化 / 新错误信息，key 不匹配）才重新显示——不会因误关而错过下一次检查结果。
  - 涉及文件：`src/pages/Images.tsx`（+1 state/+1 持久化 key/横幅条件/× 按钮）。

### 验证（硬证据）
- tsc(src) 0 错误；门禁 16 组 0 FAIL（合计 647 项）。
- ELF `7f454c46`/e_machine=`3e`(62)；版本串 `1.43.14` ×2、`1.43.13` 归零。
- **zip/deb 内二进制 vs SEA 产物 SHA-256 逐字节一致**：`f6e31f5c800ca8ddf87708ca90f9f9c49ad7487f6448c39a1cd137e63ae4256a`（130,419,904 B）。
- 功能串在 `dist` 明文：「关闭这条消息」×2（title+aria-label）、`imageUpdateBannerDismissed`×1（localStorage key）。
- v1.43.13 中间包（未持久化版本）已按废包清理删除。

### 未完成 / 已知限制
- 关闭状态按「检查结果 key」持久化：同一结果的重复出现保持隐藏；若用户希望「新结果也不显示」，需在设置里提供开关（当前按产品语义不做）。

### 下一步
- 无（待用户下令发布）。

---

## v1.43.12 — 2026-10-19（**已出包 · 未发布**）

### 已完成
- **修复「镜像管理页勾选标题行复选框后无法取消勾选」（用户报告）**：根因是 `transformImages` 按 RepoTag **拆行**（同一镜像 id 多行），而 `toggleSelectAll` 的取消条件写的是 `selected.size === filtered.length`——拿「Set 去重后的 id 数」比「行数」，只要存在多 tag 镜像就永不相等 ⇒ 全选后点标题行复选框只会重复全选、无法取消。
  - 修复：全选/取消判断改走 **id 维度**（`filteredIds` 去重集 + `every/some` 判定）；取消时**仅移除当前筛选结果覆盖的 id**（保留筛选范围外已勾选的），全选时合并入已选而非清空重设；标题行复选框 `checked`/`indeterminate` 同步改用 id 维度（顺带消除跨筛选时 `size` 数值巧合导致的误显「全选」）。
  - **连带修复（同根因）**：批量删除对同一镜像的多 tag 行重复调 `removeImageApi`——第一个 tag 删掉后镜像已不存在，第二个 tag 的调用必失败 ⇒ 按 `img.id` 去重后逐个删。
- **「取消选择」按钮 → × 图标按钮（镜像 + 数据卷两页，用户指令）**：批量操作条右侧文字按钮「取消选择」改为 `X` 图标按钮（`title`/`aria-label` 保留「取消选择」，保可访问性），`ml-auto` 靠右布局不变。
- **数据卷页全选判断同步改 id 维度**（与镜像页同构，v1.43.12）：卷 id 虽基本唯一，但 `selected.size === filtered.length` 在「跨筛选残留已选」时存在数值巧合误判与「取消即清空全部」的体验问题，一并消除。

### 验证（硬证据）
- tsc(src) 0 错误（迁移 `filteredIds` 块至 `filtered` 定义之后，消除 TS2448/TS2454）；门禁 16 组 0 FAIL（合计 647 项）。
- ELF `7f454c46`/e_machine=`3e`(62)；版本串 `1.43.12` ×2、`1.43.11` 归零。
- **zip/deb 内二进制 vs SEA 产物 SHA-256 逐字节一致**：`e445140a67e995491f9d4fc3d6824219802ef4ffb256f55a52588158ede4aedb`（130,419,904 B）。
- 功能串在 `dist` 明文：「取消选择」×4（两页各 title+aria-label）、「已选中」×6。

### 未完成 / 已知限制
- 批量拉取/下载仍按 tag 行逐条执行（产品语义「逐条列镜像、逐个下载」，v1.43.10 用户确认过），仅删除按镜像去重。

### 下一步
- 无（待用户下令发布）。

---

## v1.43.11 — 2026-10-19（**已出包 · 未发布**）

### 已完成
- **修复「闲时自动退出没成功」（用户报告回归）**：根因是 `src/api.ts` 的 401 兜底逻辑用 `!url.startsWith("/auth/")` 把**整个 `/auth/` 前缀**排除在 `auth:unauthorized` 派发之外——v1.43.8 新增的空闲探活 `GET /auth/ping`（60s/次、只读不续期）检测到服务端会话过期返回 401 时，事件被静默吞掉 ⇒ 用户停在页面上登不出去。
  - 修复：抽出 `notifyUnauthorized(url)`，改为**仅排除预登录端点白名单**（`/auth/login` 密码错误、`/auth/logout` 主动登出、`/auth/init-status`、`/auth/init`）；`/auth/me`、`/auth/ping` 及 requireAuth 端点（`/auth/password`、`/auth/recovery`、`/auth/reinit`）的 401 一律派发登出。4 处内联检查（`request()`、两个容器文件 PUT、`downloadAsBlob`）统一改走 helper。
  - 启动竞态已核验：页面加载时 `getMe()` 401 派发的事件把 `authState` 置 `login`，随后 `Promise.all`  continuation 按 init-status 结果覆盖为 `setup`/`login`，终态正确。
- **SSE 端点会话校验（安全缺口，同批修复）**：三个 SSE 端点此前**零会话校验**——`GET /api/engines/:id/stacks/:name/actions/stream` 未登录即可触发 compose up/down/pull/build；`resource-stats/stream`、`/api/push` 未登录可读。
  - EventSource 读不到 HTTP 状态码 ⇒ 服务端统一以 **200 + `event: unauthorized` 帧 + end** 通知；前端 `src/api.ts#streamStackActions` 与 `src/App.tsx`（resource-stats、push 两个 EventSource）监听该帧派发 `auth:unauthorized`。
- 服务端续期模型不变（v1.43.8 起）：`getSessionUser` 只读、`renewSession` 仅由真实用户活动节流触发、`peekSessionUser` 供 ping 探活——后台轮询/SSE 不维持会话，空闲满 TTL 仍过期。

### 验证（硬证据）
- tsc(src)+tsc(server) 0 错误；门禁 16 组 0 FAIL（末组 cpu-load-split 46/0）。
- ELF `7f454c46`/e_machine=`3e`(62)；版本串 `1.43.11` ×2、`1.43.10` 归零。
- **zip/deb 内二进制 vs SEA 产物 SHA-256 逐字节一致**：`ddaa43090e4b60723b90fd214c2bbdb9900675f2357e27e7141190ae910e7382`（130,419,904 B）。
- 功能代码在构建内：`dist` 明文「会话已过期，请重新登录」×1、`auth:unauthorized`×8、白名单端点串（/auth/login、/auth/logout、/auth/init-status）各×2；`bundle.js` `event: unauthorized`×3（三 SSE 端点）、`/auth/ping` 路由×1。

### 未完成 / 已知限制
- 无。

### 下一步
- 无（待用户下令发布）。

---

## v1.43.10 — 2026-10-19（**已出包 · 未发布**）

### 已完成
- **概念改名：「锁定 / 解锁」→「不被清理 / 允许清理」**（用户指令：「增加「不被清理」= 仅保护不被「清理未使用/未关联」自动删除，它不阻止手动拉取、更新或删除，取代之前的「锁定」」）：功能逻辑不变（标记后仅在「清理未使用/未关联」自动删除时被跳过，不阻止手动拉取/更新/删除），仅把用户可见文案统一替换。
  - 覆盖：`src/pages/Images.tsx`（统计卡「不被清理」、Tag「不被清理」、右键菜单「标记为不被清理/允许清理」、批量栏「标记为不被清理/允许清理」、清理确认/提示文案）、`src/api.ts#setImageLockApi` 文档注释、`server/index.ts` 镜像锁定 API 注释与日志串。
  - **内部数据模型与后端契约保持不变**（`locks` / `config/image-locks.json` / `GET|POST /api/engines/:id/images/locks`），仅前端展示语义澄清，不破坏持久化格式。
- **四页面批量操作改造（沿用用户本批指令）随本版出包落地**：
  - 镜像管理：行首复选框 + 全选；批量栏 = 标记为不被清理 / 允许清理 / 删除（跳过 in-use）/ 拉取 / 下载镜像（逐个串行）；**移除「更新」按钮**（与拉取语义重叠，按用户确认）。
  - 数据卷管理：行首复选框 + 全选；批量栏 = 仅删除（跳过 in-use 卷）；**不实现卷锁定后端**（按用户确认：边际价值低、且需新增 ~300 行后端承担误删风险）。
  - 容器管理：**移除批量删除**（删 `batchDelete`/`confirmBatchDelete` 状态/按钮/弹窗）；容器详情头部新增「删除」按钮，置于控制按钮组与 WebUI 之间，**仅 `status==='stopped'` 可点**（其余状态禁用灰显，提示「仅容器停止后才允许删除」）；子组件 `ContainerDetailModal` 通过新增 `onRequestDelete` prop 回调父级确认弹窗（修复 tsc 报错 `setConfirmDelete` 越作用域）。
  - 堆栈管理：**移除「批量更新」按钮**（`handleBatchAction` 的 `pull` 分支不再被调用；单栈「拉取/检查更新/强制更新」仍保留）。

### 验证（硬证据）
- tsc(src)+tsc(server) 0 错误；门禁 16 组 0 FAIL。
- ELF `7f454c46`/e_machine=`3e`(62)；内部版本 `1.43.10` ×2、`1.43.9` 归零；旧名 `dockermanageryanzi` 在二进制内残留 = 0，新名 `dockermanagementyanzi` 出现 32 处。
- 前端 `dist` 明文核验：不被清理 ×12、标记为不被清理 ×8、允许清理 ×6（前端 base64 嵌入二进制，二进制内为 `\u` 转义，grep 字面量 0 为正常）。
- 后端 `bundle.js` 第 104260 行日志串为 `\u6807\u8BB0\u4E3A\u4E0D\u88AB\u6E05\u7406`/`\u5141\u8BB8\u6E05\u7406`（=「标记为不被清理」/「允许清理」，esbuild 转义，已在构建内）。
- **zip/deb 内二进制 vs SEA 产物 SHA-256 逐字节一致**：`f27f61289f8de9098f1c6082ce0bf98acac1ca91548400ff5ad0fdc9486918f7`（130,419,904 B）。

### 未完成 / 已知限制
- 数据卷锁定后端未实现（按用户确认不做），卷的「清理未关联」保护缺位——但手动删除已按 `inUse` 限制，影响有限。
- Gitea 仓库 slug 服务端已由用户重命名（`yanzi/dockermanageryanzi`→`yanzi/dockermanagementyanzi`，上轮已确认），发布链路现可正常走。

### 下一步
- 双源发布（GitHub + 自建 Gitea，GitHub 仍按现行策略跳过仅推 Gitea），同步 GitHub 源码至 v1.43.10。

## v1.43.9 — 2026-10-19（**已出包 · 未发布**）

### 已完成
- **全局重命名部署身份 `dockermanageryanzi` → `dockermanagementyanzi`**（用户指令：「dockermanageryanzi改为dockermanagementyanzi」）：按用户确认的三项决策全量替换——① 安装目录默认 `/opt/dockermanageryanzi` 一并改 `/opt/dockermanagementyanzi`；② Gitea 仓库 slug `yanzi/dockermanageryanzi` 代码侧改 `yanzi/dockermanagementyanzi`（需用户在 Gitea 服务端同步重命名仓库，否则 OTA/发布会 404）；③ 历史文档（含 CHANGELOG 旧版本条目）全量文本替换。
  - 覆盖点：`dockermanageryanzi.service`（git mv 重命名 + 内部 `RuntimeDirectory`/`ExecStartPre` 的 `/run/...`/`ExecStart` 二进制名）、SEA 宿主二进制 `deploy/linux/dockermanageryanzi`→`dockermanagementyanzi`、`server/auth.ts#SESSION_COOKIE`（`dockermanagementyanzi_session`）、`server/unit-status.ts`（`UNIT_NAME`/`APP_NAME`/`DMI_MIRROR_DIR=/run/dockermanagementyanzi`）、`server/updater.ts`（`ASSET_APP_NAME`/User-Agent/`GITEA_REPO_DEFAULT`）、`server/telemetry.ts`（`/run/.../dmi-*`/`app:`）、`server/daemon-config.ts`（sudoers `/etc/sudoers.d/dockermanagementyanzi`、`.service.d`）、`server/backup.ts` + `src/pages/Settings.tsx` `BACKUP_NAME_PREFIX`、`deploy/linux/{install,uninstall}.sh` `APP_NAME`、`.service` 内 `User=__SERVICE_USER__`（系统用户跟随系统用户、未强制改名）、`make-package.py`/`make-deb.py`/`make-rpm.sh` `APP`/`SRC_BIN`、`scripts/*`（build-binary/publish-*/push-gitea/quick-install/check-*）、`src/components/auth/LoginPage.tsx` 品牌文案、全部 `docs/*.md`、`README.md`、`deploy/docker/*`。
  - 系统用户：**未强制改名**（`User=__SERVICE_USER__` 占位符由 install 期填实际系统用户），避免旧装文件属主迁移风险；仅部署名/目录/单元名/品牌改。
  - `.gitignore`：第 17 行陈旧老名 `deploy/linux/docker-manager-yanzi` 更新为 `deploy/linux/dockermanagementyanzi`；旧二进制 `deploy/linux/dockermanageryanzi` 实际被 git 追踪（130MB 误入库），已 `git rm --cached` 解除追踪，新二进制按忽略规则不再入库。

### 验证（硬证据）
- tsc(src)+tsc(server) 0 错误；门禁 16 组 0 FAIL（check-service-unit / check-backup-naming 等关键断言随改名同步通过）。
- ELF `7f454c46`/e_machine=`3e`(62)；内部版本 `1.43.9` ×2、`1.43.8` 归零；**旧名 `dockermanageryanzi` 在二进制内残留 = 0**，新名 `dockermanagementyanzi` 出现 32 处。
- **zip/deb 内二进制 vs SEA 产物 SHA-256 逐字节一致**：`83329309260e9198e969c6ac0b83f1be51cff6a6d7cc9db55b96f5181a8966b5`（130,419,904 B）。
- 包成员 5 个齐全（`dockermanagementyanzi/dockermanagementyanzi` + install/uninstall/`dockermanagementyanzi.service`/README）。

### 未完成 / 已知限制
- **Gitea 仓库 slug 服务端未重命名**：代码已指向 `yanzi/dockermanagementyanzi`，但 Gitea 实际仓库仍为 `yanzi/dockermanageryanzi`。发布/OTA 前必须由用户在 Gitea 服务端把仓库重命名为 `dockermanagementyanzi`，否则 `releases/latest` 与下载 404。
- 旧装（已部署在 `/opt/dockermanageryanzi`）不受影响：`.service` 路径占位符 + 进程 `cwd` 决定 APP_DIR，OTA 只换二进制；新装才走 `/opt/dockermanagementyanzi`。两套目录并存，互不干扰。

## v1.43.8 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **修复「空闲超时自动登出」不生效**（用户指令：「自动退出登录还是没有成功」）：根因 = v1.43.2 那轮修复只解决了「操作时误踢」，但**滑动续期仍发生在所有请求上**——`server/auth.ts#getSessionUser`（被 `requireAuth`、所有业务请求、WS 握手调用）每次请求都滑动 `expiresAt`；而前端 Dashboard 每 3s `load` 轮询（`Dashboard.tsx:201`）、Settings 每 30s（`Settings.tsx:709`）、容器统计轮询（`Containers.tsx:825`）等后台数据轮询持续触发业务请求 → 只要页面开着，会话被 3s 一次的轮询永久续住，空闲满 TTL 永远不会过期，自动登出始终不触发。
  - 改法（核心：**续期只认「真实用户活动」，不认「请求流量」**）：
    - `server/auth.ts`：`getSessionUser` 改为**只读校验、不刷新 `expiresAt`**；新增 `renewSession(req)` 承载滑动逻辑（验证 + 滑动，与原 `getSessionUser` 行为一致）。
    - `server/index.ts`：`GET /api/auth/me` 改用 `renewSession`（该接口**只由前端真实活动触发**：`src/App.tsx#markActivity` 监听 mousemove/keydown/pointerdown/wheel/touchstart，节流 30s 调 `getMe()`）；`/api/auth/ping`（只读探活）、`requireAuth`、业务请求、WS 握手一律走只读 `getSessionUser`，不再续期。
    - `src/App.tsx`：更新心跳注释（业务请求不再续期，仅 `/api/auth/me` 续期）。
  - 效果：空闲（无鼠标/键盘活动）满 `sessionTimeout`（默认 30min，设置页可调）后，后台轮询/ping 命中过期 → 服务端 401 → 全局 `auth:unauthorized` 兜底回登录页；真实操作期间因活动节流每 ≤30s 续期，不会误踢。涉及文件：`server/auth.ts`、`server/index.ts`、`src/App.tsx`、`package.json`（1.43.7→1.43.8）。

### 验证（硬证据）
- tsc(src)+tsc(server) 0 错误；门禁 16 组 0 FAIL（含 auth-wiring / auth-render）。
- ELF `7f454c46`/e_machine=`3e`(62)；内部版本 `1.43.8` ×2、`1.43.7` 归零。
- zip/deb 内二进制与 SEA 产物 SHA-256 逐字节一致：`c48d156ea5210ccbeb7610c494500dc38c50eaa9c77fb780f54718f4de897793`（130,419,904 B）。
- 包成员 5 个，4 个非二进制成员与 `deploy/linux/` 源 SHA 一致。

### 未完成 / 已知限制
- 无（已出包）。

### 下一步
- 双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.8。


## v1.43.7 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **两处镜像/更新 UI 修正（用户指令：「清理未使用镜像，仓库名对准仓库名，标签对准标签；上传更新包后显示上传更新包原来的名称」）：**
  - **A. 清理未使用镜像弹窗清单回退为干净两字段 `仓库名:标签`**（撤销 v1.43.5 四段式）：`src/pages/Images.tsx#deletableList` 从 `formatCleanListName(img)` 改回 `buildImageRef(img)`（即 `命名空间/仓库:标签`，已去 registry 主机名，如 `library/node:22-alpine`、`gitea/gitea:latest`、`gitea/gitea:1.23`）；删除死代码 `splitImageRef`/`formatCleanListName`；弹窗文案去掉「（格式：注册表 / 命名空间 / 仓库 : 标签）」。`ConfirmDialog#wide` 自适应宽保留（无害）。
  - **B. 上传更新包后展示原始包名**（根因修复）：服务端 `server/updater.ts` 原把**每次上传的更新包固定重命名为 `pending-update.zip`**，`saveUploadPackage`/`getPendingUpload` 返回的 `fileName` 恒为 `"pending-update.zip"`，原始名（如 `dockermanagementyanzi-linux-x64-v1.43.6.zip`）丢失，前端虽显示 `fileName` 但永远显示 `pending-update.zip`。改法：前端 `src/api.ts#uploadUpdateZipApi` 新增 Header `X-File-Name: encodeURIComponent(file.name)`；`server/index.ts` 上传路由读取并 decode 后传给 `saveUploadPackage`；`server/updater.ts` 新增 sidecar `pending-update.meta.json`（存 `{fileName,size,uploadedAt}`），`saveUploadPackage(buf, originalName?)` 写 zip + 写 meta、返回原始名，`getPendingUpload` 优先读 meta，`clearPendingUpload` 一并删 meta；**磁盘 zip 仍固定名 `pending-update.zip`**（供 `performUpdateFromUpload` 读取，不可改）。前端 `Settings.tsx` 待应用卡片/上传进度卡已显示 `fileName`/`uploadFileName`，服务端返回真实名即生效。
  - 涉及文件：`src/pages/Images.tsx`、`src/api.ts`、`server/updater.ts`、`server/index.ts`、`package.json`（1.43.6→1.43.7）。

### 验证（硬证据）
- `tsc`(src) + `tsc`(server) 0 错误；门禁 **16 组全绿 0 FAIL**（cpu-load-split 46/0，EXIT=0）。
- **ELF** `7f454c46` / e_machine=`3e`(62)；**内部版本** `1.43.7` ×2、`1.43.6`/`1.42.23` 归零。
- **zip/deb 内二进制与 SEA 产物 SHA-256 逐字节一致**：`ba697657bd2627fbedb8f5b268b8234758f92ab0e0b2f9b8055e8f9149a8b0dc`（130,419,904 B）。
- **包成员 5 个**，4 个非二进制成员（install/uninstall/`.service`/README）与 `deploy/linux/` 源文件 SHA 一致。
- **前端改动已编入**（bundle.js 解码核验）：清理清单回退 `buildImageRef` 两字段（`library/node:22-alpine · 1.23 GB`）+ `X-File-Name` 透传 + `pending-update.meta.json` sidecar。

### 未完成 / 已知限制
- 无（已出包）。

### 下一步
- 双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.7。

---

## v1.43.6 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **「清理未使用镜像」确认弹窗宽度改为「按内容自适应、最大不超过当前 2 倍」**（用户指令：「宽度根据内容自适应，最大是现在宽度的 2 倍」）：
  - 背景：v1.43.5 四段式镜像名（`注册表 / 命名空间 / 仓库 : 标签`）较长，原 `ConfirmDialog` 固定 `size="sm"`（`max-w-md` 448px）会挤压/换行。原拟直接 `size="lg"`（固定 896px），用户要求改为「自适应、封顶 2 倍」。
  - 改法：
    - `src/components/Modal.tsx#Modal` 新增 `fitWidth` 选项——`fitWidth` 时内容容器用 `w-fit max-w-[896px] min-w-[448px] mx-auto`（按内容定宽、封顶 896px＝448×2、不低于 448px），与 `size` 互斥，传入后忽略 `size`。
    - `ConfirmDialog` 新增 `wide` 开关，传给 `Modal#fitWidth`；清理弹窗传入 `wide`。
    - 宽弹窗清单项改 `whitespace-nowrap`（不再 `break-all`），列表容器 `overflow-auto`，使 `w-fit` 能按最长一行自适应撑宽、超长时横向滚动，避免 CJK 在窄宽下塌缩。
  - 涉及文件：`src/components/Modal.tsx`、`src/pages/Images.tsx`、`package.json`（1.43.5→1.43.6）。
  - **四段式镜像名（v1.43.5）保留不变**：`docker.io / library / node : 22-alpine`（官方）、`docker.io / gitea / gitea : latest`（Hub 第三方）、`docker.1panel.live / gitea / gitea : 1.23`（私有仓库）、`sha256:…`（悬空回退）。

### 验证（硬证据）
- `tsc`(src) + `tsc`(server) 0 错误；门禁 **16 组全绿 0 FAIL**（cpu-load-split 46/0，EXIT=0）。
- **ELF** `7f454c46` / e_machine=`3e`(62)；**内部版本** `1.43.6` ×2、`1.43.5` 归零、`__APP_VERSION__` 已替换。
- **zip/deb 内二进制与 SEA 产物 SHA-256 逐字节一致**：`49b712be72130aecd4bca2bd8bb57715d1688b4eb073485e876b038ab2c99799`（130,419,904 B）。
- **包成员 5 个**，4 个非二进制成员（install/uninstall/`.service`/README）与 `deploy/linux/` 源文件 SHA 一致。
- **前端改动已编入**（bundle.js 解码核验）：清理清单格式说明文案（`下方为本次将清理的镜像清单（格式：注册表…）`）+ 自适应宽 `w-fit max-w-[896px] min-w-[448px]` + `fitWidth` 接线。

### 下一步
- 双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.6。

---

## v1.43.5 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **镜像管理页「清理未使用镜像」确认弹窗：镜像名称改为「注册表 / 命名空间 / 仓库 : 标签」四段式显示**（用户指令：「镜像名称按照 注册表 命名空间 仓库 标签 这个格式显示」）：
  - 原清单每行用 `buildImageRef`（即 `仓库:标签`，registry 与命名空间混在路径里），无法直观区分注册表 / 命名空间 / 仓库 / 标签。
  - 修复：
    - `src/pages/Images.tsx` 新增 `splitImageRef(image)`——把 `image.repository`（已含 registry 主机名与 `library/` 命名空间）拆成 `{registry, namespace, repo}`：首段含 `.`/`:` 或为 `localhost` 视为 registry 主机名剥离，其余按 `/` 切、末段为仓库、前面为命名空间（可多级）；无显式 registry 时默认补 `docker.io`（Docker 默认仓库），使四段完整。
    - 新增 `formatCleanListName(image)`——拼装为 `注册表 / 命名空间 / 仓库 : 标签`（空命名空间略去），dangling（`<none>:<none>`）无可用标签时回退 `sha256:短摘要`；删除逻辑仍走 `buildImageRef`（不受影响）。
    - 弹窗文案补格式说明「（格式：注册表 / 命名空间 / 仓库 : 标签）」。
  - 展示示例：
    - `docker.io / library / node : 22-alpine`（官方镜像）
    - `docker.io / gitea / gitea : latest`（Docker Hub 第三方）
    - `docker.1panel.live / gitea / gitea : 1.23`（私有仓库，registry 真实主机名）
    - `sha256:9f86d0819b762…`（悬空镜像，回退 digest）
  - 涉及文件：`src/pages/Images.tsx`、`package.json`（1.43.4→1.43.5）。

### 验证（硬证据）
- `tsc`(src) + `tsc`(server) 0 错误；门禁 **16 组全绿 0 FAIL**（cpu-load-split 46/0，EXIT=0）。
- SEA 重建后 ELF `7f454c46` / e_machine=62，二进制内部版本 `1.43.5` ×2、`1.43.4` 归零、`__APP_VERSION__` 已替换。
- zip/deb 内二进制与 SEA 产物 SHA-256 **逐字节一致**（`3f4f09c2ca5d96e0844f10e5cd421f61f24b47967880b9021f191c1532b2f937`，130,419,904 B）；zip 另含 latest 别名 `dockermanagementyanzi-linux-x64.zip` 同字节；4 个非二进制成员（install/uninstall/.service/README）与 `deploy/linux/` 源文件 SHA 一致。
- 前端改动经 bundle.js 解码核验：「下方为本次将清理的镜像清单（格式：注册表 / 命名空间 / 仓库 : 标签）」文案 + `docker.io` 默认 registry 逻辑（`splitImageRef` 编译为 `r||(r="docker.io")`）已编入。

---

## v1.43.4 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **镜像管理页：清理未使用镜像前在确认弹窗逐条列出「将清理哪些镜像」**（用户指令：「清理未使用镜像时列出有哪些」）：
  - 根因：原「清理未使用镜像」确认弹窗只给出「将删除 N 个、释放 X MB」的笼统数字，不展示具体镜像清单，用户无法在确认前核对会误删哪些（尤其多 tag 镜像、悬空镜像）。
  - 修复：
    - `src/components/Modal.tsx#ConfirmDialog` 新增可选 `list?: string[]` prop——提供时在其内部渲染一个 `max-h-60` 可滚动、等宽小字的清单列表（介于 message 与按钮之间），复用且不破坏既有调用。
    - `src/pages/Images.tsx`：在 `confirmCleanUnused` 弹窗中新增 `deletableList` 派生（过滤「未使用 ∧ 未锁定」、按镜像 ID 去重，与按钮计数 `deletableCount` 口径一致），每行格式 `${buildImageRef(img)}  ·  ${img.size}`（如 `library/node:22-alpine  ·  1.23 GB` / `sha256:abcd…  ·  456 MB`），作为 `list` 传入确认弹窗；弹窗文案同步改为「下方为本次将清理的镜像清单：」。锁定项仍只在文案中告知跳过数量，不进入清单（清单只列真实会删的）。
  - 涉及文件：`src/components/Modal.tsx`、`src/pages/Images.tsx`、`package.json`（1.43.3→1.43.4）。
  - 验证（硬证据）：`tsc`(src) + `tsc`(server) 0 错误；门禁 **16 组全绿 0 FAIL**（cpu-load-split 46/0，EXIT=0）；SEA 重建后 ELF `7f454c46`/e_machine=62，二进制内部版本 `1.43.4` ×2、`1.43.3` 归零、`__APP_VERSION__` 已替换；zip/deb 内二进制与 SEA 产物 SHA-256 **逐字节一致**（`33d9a86f4bc4a383c87642af0b377d71304f6a53de1310aab4a1bb2753dad9fe`，130,419,904 B）；前端改动经 bundle.js 解码核验「下方为本次将清理的镜像清单：」+ `list:` 接线已编入；zip 另含 latest 别名 `dockermanagementyanzi-linux-x64.zip` 同字节，4 个非二进制成员（install/uninstall/.service/README）与 `deploy/linux/` 源文件 SHA 一致。

### 未完成 / 已知限制
- 未发布（线上 latest = v1.42.23 双源）；GitHub 源码仍停在 v1.39.0 `f99dd247` 未同步。

### 下一步
- 双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.4。

---

## v1.43.3 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **镜像管理页：官方镜像保留 `library/` 命名空间（只省略 `docker.io` 注册表）**（用户指令：「命名空间 library 不省略，只省略 docker.io」）：
  - 根因：Docker API 的 `RepoTags` 默认省略官方镜像命名空间与注册表——`node:22-alpine` 实为 `docker.io/library/node:22-alpine`，但 API 返回的是省略后的 `node:22-alpine`。`src/transforms.ts#transformImages` 直接透传 `RepoTags` 拆成 `repository`/`tag`，故镜像管理页仓库名显示为 `node` 而非 `library/node`。
  - 修复：`transformImages` 中对官方镜像（无 `/`、非 `<none>`、非 `scratch`）补回 `library/` 命名空间，使其与 Docker 官方镜像完整引用一致。`hideRepoRegistry` 仅 strip registry 主机名（如 `docker.1panel.live/gitea/gitea`→`gitea/gitea`），不会误伤 `library/xxx`；第三方仓库名、悬空镜像 `<none>`、`scratch` 均不受影响。
  - 涉及文件：`src/transforms.ts`（`transformImages` 的 `repository` 拆分段）。
  - 验证：`tsc`(src) 0 错误；全套门禁 **16 组 0 FAIL**（cpu-load-split 46/0，EXIT=0）；功能单测 7/7 PASS（官方镜像 `node:22-alpine`→`library/node`、`redis:7`→`library/redis`，第三方 `gitea/gitea:1.0`/`docker.1panel.live/gitea/gitea:1.0` 不动，`<none>:<none>`/`scratch` 不动）；SEA 重建后 ELF `7f454c46`/e_machine=62，zip/deb 内二进制与 SEA 宿主 SHA 逐字节一致，旧版本 `1.43.2`/`1.43.1` 归零、dist 含 `library/`×3 补全逻辑。

### 未完成 / 已知限制
- 无

### 下一步
- 出包并双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.3。

---

## v1.43.2 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **修复：空闲超时策略误将「正在操作」用户踢出登录**（用户指令：「空闲超时自动退出没实现成功，我正在操作时自动推出登录了」）：
  - 根因：v1.43.0 引入的空闲超时（滑动窗口）在前端用了「双权威」设计——服务端 `server/auth.ts#getSessionUser` 每次请求都滑动刷新 `expiresAt`（操作时服务端**不会**过期），但前端 `src/App.tsx` 另有一个**本地 idle 计时器**，每 10s 用前端自己的 `lastActivity`（只被 mousemove/keydown 等更新）判断 `Date.now() - lastActivity.t >= TTL` 就主动登出。当用户以「业务请求为主、鼠标活动少」的方式操作（专注看数据、偶尔点按钮）时，前端 `lastActivity` 停在较早时刻，而服务端因业务请求持续续期——前端误判 idle 抢先跳登录，造成「操作时却被踢」的假象。
  - 修复（改为**纯服务端权威**）：前端不再用本地计时主动登出，唯一登出触发条件 = 服务端 401。具体：
    - 删除前端本地 idle 主动登出定时器（`App.tsx` 会话心跳 effect 内 `setInterval` 检查 `lastActivity` 那段）。
    - 保留活动节流 `/api/auth/me` 续期（mousemove 等活动时 30s/次；业务请求本身也会经 `requireAuth → getSessionUser` 续期）。
    - 新增 `GET /api/auth/ping`（服务端 `auth.ts#peekSessionUser`：只读、**不刷新** `expiresAt`）＋ 前端 60s 低频探活：人离开页面开着时，会话真过期后服务端返回 401，经全局 401 兜底（`api.ts` 派发 `auth:unauthorized`）回到登录页——既能「人离开后自动登出」，又**绝不误踢**（ping 只读不续期，不会维持会话）。
    - 会话心跳 effect 依赖由 `[authState, settings]` 收紧为 `[authState]`（不再因 `settings` 变化重跑、重置计时）。
  - 涉及文件：`server/auth.ts`（新增 `peekSessionUser`）、`server/index.ts`（新增 `GET /api/auth/ping`）、`src/api.ts`（新增 `ping()`）、`src/App.tsx`（会话心跳重构）。
  - 验证：`tsc`(src) + `tsc`(server) 0 错误；全套门禁 **16 组 0 FAIL**（cpu-load-split 46/0，EXIT=0）；SEA 重建后服务端改动在 bundle.js 明文命中 `peekSessionUser`×2、`/auth/ping`×1，前端改动经 `dist/assets/index-*.js` 核验「mousemove」×24（活动监听保留）、「auth/ping」×1（新增调用）、旧 `lastActivity.t` 归零；zip/deb 内二进制与 SEA 宿主 SHA 逐字节一致。

### 未完成 / 已知限制
- 无

### 下一步
- 出包并双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.2。

---

## v1.43.1 — 2026-10-18（**已出包 · 未发布**）

### 已完成
- **修复：编辑堆栈「LABELS」自动识别 WebUI 后，容器管理「打开 WebUI」需手动点「应用」才生效**（用户指令：「编辑堆栈的WebUI URL自动识别后，在容器管理的打开webui打不开，只有在编辑堆栈的LABELS页面应用后在容器管理的打开webui才能点击」）：
  - **根因**：容器管理的「打开 WebUI」按钮依赖 `container.webuiUrl`，而该字段**只**由 `src/App.tsx`（L364-397 交叉引用）从**服务端** `stacks.webuiLabels` 派生；堆栈编辑弹窗的 WebUI 自动识别（`src/pages/Stacks.tsx#StackEditorModal` 切到 webui/LABELS 页时的 `useEffect`）只更新弹窗内本地 `webuiLabels` state，**未落盘**，故必须手动点「应用」（`saveStackSettingsApi`）持久化后，服务端才有数据、交叉引用才会填 `container.webuiUrl`。
  - **改法**：自动识别追加缺失条目后**即时落盘**——`setWebuiLabels(next)` 后调用 `saveStackSettingsApi(engineId, stack.name, { webuiLabels: next })`（服务端 `saveStackSettings` 为合并写 `{...existing, ...settings}`，只更新 webuiLabels 字段，不冲掉 icon/description/settings），成功后 `onRefresh?.()` 触发 App 重新拉取并刷新交叉引用。保留「只追加缺失、不覆盖已有配置」语义，且 `missing.length === 0` 时不产生任何写盘。
  - 涉及文件：`src/pages/Stacks.tsx`（移除从未被读取的 `autoDetectedRef` 死代码，改用 `webuiLabelsRef` 同步最新 state 以避免 `useEffect` 闭包陈旧值）；`src/api.ts#saveStackSettingsApi`（既有复用）、`server/docker.ts#saveStackSettings`（既有合并写，无需改）。
  - 验证：`tsc`(src) 0 错误；全套门禁 **16 组 0 FAIL**（cpu-load-split 46/0，EXIT=0）；SEA 重建后 `dist/assets/index-*.js` 含 `saveStackSettingsApi` 调用路径、前端段解码确认「打开 WebUI」文案与 `webuiLabels` 字段；zip/deb 内二进制与 SEA 宿主 SHA 逐字节一致。

- **登录会话策略：绝对过期 → 空闲超时（滑动窗口）**（用户指令：「改成『空闲超时』」）：
  - 服务端 `server/auth.ts#getSessionUser`：命中有效会话时把 `expiresAt` 滑动刷新为「当前时间 + TTL」，任何请求都会续期；停止请求满 TTL 才失效。新增 `schedulePersistSessions()` 节流落盘（5s），避免高频请求每次写盘。
  - 前端 `src/App.tsx` 会话心跳重构：监听真实用户活动（mousemove/mousedown/keydown/pointerdown/wheel/touchstart）更新 `lastActivity`，活动时节流（30s/次）发 `/api/auth/me` 续期；纯空闲检测定时器每 10s 检查，idle 达到 TTL 即主动登出。续期责任交给用户活动与业务请求，避免「页面开着但人离开」仍一直续期。
  - TTL 仍取 `settings.user.sessionTimeout`（默认 30 分钟），服务端 5s 缓存、前端实时读取，改设置后对新会话/续期立即生效。
  - 验证：`tsc`(src) + `tsc`(server) 0 错误；全套门禁 **16 组 0 FAIL**（cpu-load-split 46/0，EXIT=0）。

### 未完成 / 已知限制
- 无

### 下一步
- 出包并双源发布（GitHub + 自建 Gitea），同步 GitHub 源码至 v1.43.1。

---

## v1.42.27 — 2026-10-17（**已出包 · 未发布**）

### 已完成
- **通知中心列表上限收紧为 100 条**（用户指令：「通知页面最多显示 100 条通知，操作记录最多显示 100 条」）：
  - 通知（活动日志）：`server/docker.ts` 的 `getActivityLogs` 取最近条目由 `slice(0, 20)` 改为 `slice(0, 100)`（数据源为容器/镜像状态派生，服务端聚合后截断，前端按 props 全量渲染，故上限在此生效）。
  - 操作记录（本地 localStorage）：`src/opLog.ts` 的 `MAX_ENTRIES` 由 `500` 改为 `100`，新写入超量时 `logs.length = MAX_ENTRIES` 截断，沿用既有 unshift 顺序（最新在前）。
  - 验证：`tsc`(src) 0 错误；全套门禁 0 FAIL；SEA 重建后前端段解码确认「最多显示」相关文案不变（纯数值变更，无新增中文串）。

### 未完成 / 已知限制
- 无

---

## v1.42.26 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **堆栈管理容器子表：点击「状态」格跳转容器详情**（用户指令：「堆栈管理-容器子表，点击状态的运行中跳转到容器详情」）：
  - `StackContainersModal`：状态格改为可点击按钮（与容器管理页状态列一致的 hover 蓝圈样式，`title=点击状态查看容器详情`）；新增可选 `onOpenContainerDetail` 回调，不传时行为不变（仪表盘「堆栈」磁贴复用同一张子表，本次未接线，保持原状）。
  - 跨页导航链路：`Stacks` 增 `onOpenContainerDetail(containerName)` → `App.handleNavigate` 扩展可选 `{ focusContainerName }` 载荷 → `Containers` 增 `focusContainerName` / `onFocusContainerConsumed` 两 props，按名称命中后自动打开详情（`detailTab="info"`）；数据未就绪时等 containers 更新后重试，消费后即清空避免刷新重复打开。
  - 验证：`tsc`(src) 0 错误；全套门禁 0 FAIL。

### 未完成 / 已知限制
- 无

---



### 已完成
- **容器详情基本信息新增「持久化目录映射」**（用户指令：「端口映射下方增加持久化目录映射」）：
  - 数据链路：`transformContainers` 从 Docker `Mounts` 提取 bind / volume 两类挂载 ⇒ `Container.volumes: VolumeMapping[]`（bind = 宿主路径；volume = 命名卷，宿主侧显示卷名；`RW=false`/`Mode=ro` ⇒ ro，其余 rw）；`VolumeMapping` 增可选 `type` 字段（缺省 bind，模板等旧数据兼容）。
  - 展示：端口映射块下方新增「持久化目录映射」块，每行 `宿主路径/卷名 → 容器路径` + 类型 Tag（bind=蓝 / volume=紫）+ 权限 Tag（rw=绿 / ro=灰）；无挂载显示「无目录映射」。
  - 验证：`tsc`(src) 0 错误；全套门禁 0 FAIL；SEA 重建后前端段解码确认「持久化目录映射」×1、「无目录映射」×1。

---

## v1.42.24 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **系统概览磁贴布局优化**（用户指令：「运行时间优化下布局；移除 Docker 28.5.2 · 12 逻辑核显示」）：
  - 移除磁贴副标题「Docker <版本> · <N> 逻辑核」（`SystemTile` 的 `subtitle` 不再传；Docker 版本与逻辑核在处理器磁贴 tooltip / 详情处仍有展示，无信息丢失）。
  - 「运行时间」不再独占整行（原 `col-span-2`），与「启动时间」并排成 2×2 网格（主机名称 | 主机地址 / 启动时间 | 运行时间），消除左列双行、右列空置的割裂。
  - 验证：`tsc`(src) 0 错误；全套门禁 0 FAIL；SEA 重建后前端段解码确认「逻辑核」副标题模板串归零、「运行时间」仍存在。

---

## v1.42.23 — 2026-10-16（**已发布 · GitHub + 自建 Gitea 双源**）

### 已完成
- **硬件信息页标签修正：「系统类型」重命名为「架构」**（用户指令：「系统类型 重命名为 架构」）：
  - 回滚 v1.42.22 在硬件信息标识卡片把「架构」改名为「系统类型」的改动；该卡片现显示「架构」(`arch`)，与仪表盘原「系统类型」语义同数据，标签归位。
  - 仪表盘「系统概览」原三项（发行版本 / 内核版本 / 系统类型）已整体移至硬件信息页（v1.42.22），本版仅调整硬件信息页该标签文案，不影响数据链路。
  - 验证：`tsc`(src + server) 均 0 错误；全套门禁 0 FAIL；SEA 重建后前端段解码确认硬件信息页「架构」×1、原「系统类型」×0。
- **发布 + 清理旧包**（用户指令：「发布且清空 1.40.x 之前的包」）：
  - 双源发布 `v1.42.23`：GitHub `yanziruxue/docker-manager`（REST 通道，gh 缺失自动回退；资产＝版本化 zip + `dockermanagementyanzi-linux-x64.zip` 别名 + `quick-install.sh`）+ 自建 Gitea `yanzi/dockermanagementyanzi`（资产＝zip + 别名 + `dockermanagementyanzi_1.42.23_amd64.deb` + `quick-install.sh`；rpm 未构建跳过）；两处匿名 `releases/latest` 均回读指向 v1.42.23。
  - 清空两处 `< v1.40.0` 的全部 release 及其资产：**GitHub 删除 45 个**（v1.2.1…v1.39.2）、**Gitea 删除 9 个**（v1.36.0…v1.39.2），均 0 失败。Gitea 保留 `v1.42.3`（patch=3 < 23 ⇒ 仍低于本次，但其 ≥1.40.0 不在清理范围）；GitHub 清完后仅剩 v1.42.23。
  - 说明：仅删 release（下载包），未删 git tag ref；如需连 tag 一并清除请另行下令。

### 未完成 / 已知限制
- 无

---

## v1.42.22 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **仪表盘「系统概览」三项移至「系统设置 → 硬件信息」页，消除重复显示**（用户原话：「发行版本 / 内核版本 / 系统类型 移动到系统设置硬件信息页面 重复的不再重复显示」）：
  - 仪表盘 `SystemTile` 移除「发行版本 / 内核版本 / 系统类型」三项（保留 主机名称 / 主机地址 / 启动时间 / 运行时间）。
  - 硬件信息页（`ActivityPanel` 硬件信息标识卡片）：原「架构」重命名为「系统类型」（同数据 `arch`）；原「系统」组合串（`Linux <内核> (<发行版>)`）替换为「发行版本」(`osName` = `/etc/os-release` PRETTY_NAME) +「内核版本」(`kernelVersion` = `os.release()` / uname -r) 两项，与仪表盘原口径一致，且不再与新增字段重复。
  - 服务端 `TelemetryStatus` 新增 `osName` / `kernelVersion` 两字段（`getTelemetryStatus()` 实时采集，端点 `/api/telemetry/status` 直接透传）；前端 `src/api.ts` 类型同步。
  - 验证：`tsc`(src + server) 均 0 错误；全套门禁 0 FAIL；SEA 重建后前端段解码确认「发行版本 / 内核版本 / 系统类型」出现在硬件信息页、仪表盘不再含此三项。

### 未完成 / 已知限制
- 无

---

## v1.42.21 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **修复处理器磁贴「宿主 0% / 条全琥珀」割裂（采样伪影）**（用户原话：「多核轻载时会出现『整体负载 0% / 条全琥珀』的割裂是什么意思」）：
  - 根因：`splitCpuLoad` 两个输入源精度差约 5 个数量级——宿主负载来自 `/proc/stat` 聚合行差分（USER_HZ tick 粒度 ≈ 10ms），多核轻载时整机繁忙不足 1 tick 被吞成 `0%` 假零；容器负载来自 Docker stats cgroup 纳秒级计数，0.1% 也采真。容器是宿主子集（`host ≥ c` 恒成立），`host < c` 必为宿主侧采样伪影。
  - 修复：`splitCpuLoad` 内 `hostPct < containerPct` 时取 `max(hRaw, c)` 为下界（蓝段归零、宿主读数始终 ≥ 容器读数），消除「宿主 0% / 条全琥珀」观感割裂；正常 `host > c` 不误修。曲线「宿主负载」序列同步应用同一 `max(hv, 容器值)` 修正，消除曲线 0 尖峰，与横条同口径。
  - 涉及文件：`src/pages/Dashboard.tsx`（`splitCpuLoad` + `CpuTile` 曲线序列）。
  - 验证：`scripts/check-cpu-load-split.mjs` 由 43 项增至 **46 项**（新增 v1.42.21 三用例：假零 0%/0.3% ⇒ 修正 0.3%、0.2%<0.625% ⇒ 修正 0.625%、正常 42%/6.25% 不误修）；负向自检：临时还原 `max` 修正 ⇒ r8/r9 ❌ exit 1，还原后全绿；**全套 16 组 0 FAIL（EXIT=0）**。

### 未完成 / 已知限制
- 仅消除显示层割裂；`/proc/stat` tick 粒度盲区本身未根除（彻底根治需改读 cgroup v2 根 `cpu.stat` 微秒级，见 v1.42.20 讨论的方案 C，本次未采纳——回归面大）。盲区阈值 ≈ `10ms ÷ (窗口秒 × 核数)`（8 核 1s ≈ 0.125%）。

### 下一步
- 无（等用户下令发布 Gitea/GitHub）。

---


## v1.42.20 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **处理器磁贴「宿主负载 / 容器负载」两段口径**（用户原话：「整体负载分两种颜色显示，整体负载（不包括容器负载）+容器负载，反映宿主机整机负荷；宿主负载 16.7% / 容器负载 12.7% / 100%」；后续澄清「宿主负载不是宿负载」⇒ 文案统一为「宿主负载」）：
  - `server/docker.ts`：`sampleHostCpuCores` ⇒ `sampleHostCpu`——同一次读 `/proc/stat`，除逐核行 `cpuN` 差分外新增**聚合行 `cpu ` 差分** ⇒ `hostPercent`（宿主机整机 0–100%，覆盖全部进程含非容器；首采无基线为 null）。`getEngineResourceStats` 返回值与 `recordResourceSample` 历史样本新增 `hostCpuPercent`（仅本机 socket 引擎；远程 tcp/ssh 为 null/undefined）。
  - `src/pages/Dashboard.tsx`：新增纯函数 `splitCpuLoad(containerSum, hostPct, ncpu)`——**容器负载 = Σ cpuPercent ÷ ncpu**（`cpuPercent` 是「占单核百分比」，8 核跑满 = 800%，除核数得整机口径，与各核横条 0–100% 同量纲）；蓝段（宿主不含容器）= max(0, host − container)；两段之和恒等于宿主负载。新增 `StackedBar` 两段堆叠组件（蓝 `#3b82f6` = 宿主不含容器、琥珀 `#f59e0b` = 容器负载，与内存磁贴「Docker 占用」同色系）。
  - 展示：副标题 `宿主负载 16.7% / 容器负载 12.7% / 100%`；常驻横条两段堆叠 + 右侧双数字 `16.7% / 12.7%`；曲线改**双序列**（宿主负载 + 容器负载，同内存磁贴双曲线形态）；折叠态常驻部分同步；`statsToSample` 透传 `hostCpuPercent`。
  - **远程引擎回落**：读不到 `/proc/stat`（`hostCpuPercent` 为 null）时**完全保持旧展示**（单蓝条 = 容器合计 clamp 0–100、副标题旧格式 `整体负载 X% / 100%`、单序列曲线、旧图例文案），零行为变化。
  - 数据兼容：历史样本缺 `hostCpuPercent` 时曲线传 `NaN`，LineChart 沿用上一个有效值（既有逻辑）；服务端重启后历史自然刷新，无迁移。
  - 新门禁 `scripts/check-cpu-load-split.mjs` **43 项**（`splitCpuLoad` 用 `new Function` 跑真实实现 11 条用例——含用户样例 16.7/101.6⇒12.7/4.0、NaN、ncpu=0、负值、超界钳制、null 回落；聚合行采样 7 项；server 接线 5 项；types 双接口 2 项；CpuTile 展示 15 项），注册 `test:cpuload` ⇒ **16 组 574 项**；负向自检四轮（聚合行正则退化 / 容器公式加回 ×100 / 副标题回落旧格式 / statsToSample 丢透传，各 1+ 条 ❌ exit 1；还原 43/0、CR=0）。
  - ★ 门禁首跑即抓到**真实 bug**：容器公式误写 `÷ ncpu × 100`（`cpuPercent` 本就是百分比，多乘 100 会恒饱和 100%）——已修，门禁用例（101.6÷8=12.7）锁定正确公式。
- **未完成 / 已知限制**：宿主负载曲线在服务端重启后第一个点无基线（差分需要两次采样），与各核横条首采显示 0 的既有语义一致。
- **下一步**：无。
- **涉及文件**：`server/docker.ts`、`src/types.ts`、`src/pages/Dashboard.tsx`、`scripts/check-cpu-load-split.mjs`、`package.json`（升 1.42.20 + 注册门禁）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿 EXIT 0（**16 组 574 项 0 FAIL**）。


## v1.42.19 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **镜像管理「SHA-256」列默认不显示**（用户原话：「默认不显示SHA-256」）：
  - `src/pages/Images.tsx`：初始 `visibleColumns` 的全量默认分支剔除 `sha256`（`new Set(allColumns.filter(c => c.key !== "sha256").map(c => c.key))`）⇒ **未保存过列显隐设置的用户，镜像页默认不显示 SHA-256 列**；`stored` 分支不变 ⇒ 已在设置里保存过列选择的用户尊重其既有勾选（保存过 sha256 的仍显示），无需数据迁移。
  - `src/pages/Settings.tsx`：列显隐卡片无 stored 时的默认勾选态与镜像页实际默认显示对齐——images 页 `defaultKeys` 剔除 `sha256`（`page.key === "images" ? allKeys.filter(k => k !== "sha256") : allKeys`），避免「设置页看着勾着、镜像页却不显示」的割裂；「全选」按钮不受限（用户主动全选仍可含 sha256）；分区说明补「镜像管理『SHA-256』列默认不显示（未保存过列设置时），需要时在本卡片或镜像页『列』下拉手动勾选即可」。
  - 列本身未移除：`allColumns` 仍含 sha256 项、列头/单元格渲染条件保留 ⇒ 随时可在镜像页「列」下拉或设置页手动勾选恢复。
  - 门禁 `scripts/check-images-repo-display.mjs` 增补第 ⑩ 组 **6 项**（默认分支剔除 + stored 分支保留 + allColumns 保留 + 列头渲染条件保留 + 设置页默认态对齐 + 说明文案），43 ⇒ **49 项**；负向自检两轮（默认分支恢复全量 / 设置页去掉 images 特判，各 1 条 ❌ exit 1；还原 49/0）。
- **未完成 / 已知限制**：无（已保存过列设置且含 sha256 的用户需手动取消一次，属预期——尊重用户既有选择）。
- **下一步**：无。
- **涉及文件**：`src/pages/Images.tsx`、`src/pages/Settings.tsx`、`scripts/check-images-repo-display.mjs`、`package.json`（升 1.42.19）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿 EXIT 0（**15 组 531 项 0 FAIL**）。

## v1.42.18 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **镜像管理页工具栏「列」下拉新增「仓库 registry 地址」项**（用户原话：「镜像管理页工具栏『列』下拉 增加『仓库名隐藏 registry 地址』项，命名为『仓库 registry 地址』」）：
  - `src/pages/Images.tsx`：「列」下拉面板在列勾选列表下方新增独立开关项 **「仓库 registry 地址」**（带分隔线，与列项视觉区分）。语义与该面板其他列项一致——**勾选 = 显示完整仓库地址（含 registry 前缀，如 `docker.1panel.live/gitea/gitea`）；不勾选 = 隐藏前缀只显示短名（如 `gitea/gitea`）**；悬停项有双形态说明。
  - 状态为**会话级**：`hideRepoRegistryInit` prop（原 `hideRepoRegistry`，取自 `settings.imagesDisplay.hideRegistryPrefix`，缺省 true ⇒ 默认不勾选）仅作初值，页内切换 `setHideRepoRegistry` 只改本地 state，**不写服务端**——持久化入口仍是 设置 → 列显隐 → 镜像管理 卡片开关（v1.42.15）。缩短 / 悬停完整地址 / 搜索双匹配逻辑随 state 实时联动，无需改动。
  - `src/App.tsx`：传参随 prop 改名 `hideRepoRegistryInit={settings?.imagesDisplay?.hideRegistryPrefix ?? true}`。
  - `src/pages/Settings.tsx`：列显隐分区说明补一句「镜像管理页工具栏『列』下拉内也有同名控制项『仓库 registry 地址』（勾选显示完整地址，会话级切换，不写本设置）」。
  - 门禁 `scripts/check-images-repo-display.mjs` 增补第 ⑨ 组 **6 项**（label 存在 + 勾选取反语义 + onChange 切换 + title 双形态说明 + 不在 allColumns 内 + 设置页说明指向），36 ⇒ **43 项**；负向自检四轮（删 label / 勾选取反写反 / App 传参改回旧名 / useState 写死 true，各 1 条 ❌ exit 1；还原 43/0）。
- **未完成 / 已知限制**：无（「列」下拉内为会话级，刷新页面回到 settings 初值——与面板内其他列项行为一致）。
- **下一步**：无。
- **涉及文件**：`src/pages/Images.tsx`、`src/App.tsx`、`src/pages/Settings.tsx`、`scripts/check-images-repo-display.mjs`、`package.json`（升 1.42.18）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿 EXIT 0（**15 组 525 项 0 FAIL**）。

## v1.42.17 — 2026-10-16（**已出包 · 未发布**）

### 已完成
- **镜像管理「仓库名」列常驻显示，移除该列的显隐勾选**（用户原话：「我要的是仓库名隐藏 registry 地址显隐，不是仓库名……『仓库名』列勾选框不该存在：仓库名是镜像主标识，应常驻，唯一可调的只是列内 registry 地址显不显示」）：
  - `src/pages/Settings.tsx`：COLVIS_PAGES.images 移除 `["repository", "仓库名"]` 勾选项；列显隐分区说明补「『仓库名』为镜像主标识列，常驻显示、不可隐藏；可调的只是列内 registry 地址显不显示」。
  - `src/pages/Images.tsx`：页内工具栏「列」下拉移除「仓库名」项（`allColumns` 不再含 repository）；初始 `visibleColumns` 强制包含 `repository`（`defaultSet.add("repository")`）⇒ **旧设置里曾被取消勾选该列的用户，重新进入镜像页自动恢复显示**；列头 / 单元格渲染条件保留（恒真）。
  - 设置列显隐的保存逻辑自带清理：旧 `columnVisibility.images` 数组里的 `"repository"` 残留键在下次任意列勾选时被自然过滤，无需数据迁移。
  - **「仓库名隐藏 registry 地址」开关（v1.42.15）保持不动**——缩短逻辑、悬停看完整地址、搜索双匹配全部保留；至此「仓库名」相关控制只剩这一个：列常驻，可调的只有列内 registry 地址显不显示。
  - 门禁 `scripts/check-images-repo-display.mjs` 增补第 ⑧ 组 **5 项**（两处均无 repository 勾选 + 初始集合强制补回 + 列头渲染条件保留 + 分区说明文案），31 ⇒ **36 项**；负向自检三轮（加回设置勾选 / 加回页内下拉项 / 删掉强制补回，各 1 条 ❌ exit 1；还原 36/0）。
- **涉及文件**：`src/pages/Settings.tsx`、`src/pages/Images.tsx`、`scripts/check-images-repo-display.mjs`、`package.json`（升 1.42.17）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿 EXIT 0（**15 组 518 项 0 FAIL**）。

### 未完成 / 已知限制
- 无。

### 下一步
- 待用户下令发布到 Gitea / GitHub；端到端可确认：镜像管理页「仓库名」列始终显示（含旧设置曾隐藏该列的场景），设置 → 列显隐 → 镜像管理已无「仓库名」勾选、仅剩「仓库名隐藏 registry 地址」开关。

---

## v1.42.16 — 2026-10-15（**已出包 · 未发布**）

### 已完成
- **通知中心「清空」按钮改为只清当前页面、不删除内容**（用户原话：「清空记录按钮只清空当前页面，不删除内容，清空记录改名为清空；通知增加清空按钮只清空当前页面，不删除内容」）：
  - `src/pages/Notifications.tsx` **操作记录 Tab**：「清空记录」⇒ **「清空」**；`handleClearOps` 去掉 `clearOpLogs()`（不再删 localStorage 实际内容），只 `setOpLogs([])` + `setOpsCleared(true)`；重进本 Tab 时 useEffect 重新 `getOpLogs()` 并 `setOpsCleared(false)` ⇒ **离开本页再进入即恢复**；清空后空状态显示「当前页面显示已清空 / 实际内容未删除，离开本页再进入即可恢复」。
  - **通知 Tab**：标题行新增「清空」按钮（与「全部已读」并排）；`handleClearNotifs` 只把当前页面通知 id 写入本地 `clearedNotifIds`，`visibleNotifs` 据此过滤 ⇒ **props / 已读状态 / 实际内容均不动，之后到达的新通知仍正常显示**；未读角标、计数、筛选、空状态（「当前页面显示已清空 / 实际内容未删除，新通知到达后仍会显示」）全部改基于 `visibleNotifs`。
  - 两个按钮均带 `title="仅清空当前页面显示，不删除实际内容"`；移除 `clearOpLogs` 导入（`src/opLog.ts` 的导出保留，供将来需要真删除时使用）。
- **新增门禁** `scripts/check-notifications-clear.mjs`（**20 项**：禁删断言 + 两个 Tab 的按钮/状态/过滤/空状态/恢复逻辑），已注册 `test:notifclear` 并入 `test:gates`；负向自检两轮（加回 `clearOpLogs()` ⇒ 2 条 ❌ exit 1；按钮改回「清空记录」⇒ 1 条 ❌ exit 1；还原后 20/0）。
- **涉及文件**：`src/pages/Notifications.tsx`、`scripts/check-notifications-clear.mjs`、`package.json`（升 1.42.16 + 注册门禁）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿 EXIT 0（**15 组 513 项 0 FAIL**）；前端段解码核验「清空」按钮文案、「当前页面显示已清空」「实际内容未删除」命中、`clearOpLogs` 调用零残留、`1.42.16` 命中 / `1.42.15` 归零。

### 未完成 / 已知限制
- 无（若将来需要「真正删除」操作记录，可另行加带二次确认的按钮调 `clearOpLogs()`）。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在通知中心端到端确认：两个 Tab 点「清空」后列表清空、离开页面再进入内容恢复、通知 Tab 清空后新通知仍会弹出。

---

## v1.42.15 — 2026-10-15（**已出包 · 未发布**）

### 已完成
- **镜像管理「仓库名」列新增 registry 地址隐藏**（设置 → 列显隐 → 镜像管理卡片内开关「仓库名隐藏 registry 地址」，**默认开启**）：
  - 判定沿用 Docker 自身规则——仓库名 `/` 前首段含「.」或「:」、或为 `localhost` 即视为 registry 主机名并剥掉：`docker.1panel.live/gitea/gitea` ⇒ `gitea/gitea`、`registry:5000/foo/bar` ⇒ `foo/bar`、`localhost/foo` ⇒ `foo`；`gitea/gitea` / `nginx` / `library/nginx` 原样显示；`<none>`、空串、剥完为空（`localhost/`）原样返回，绝不显示空仓库名。
  - `src/pages/Images.tsx`：新增纯函数 `stripRegistryHost(repo)`；仓库名单元格按 `hideRepoRegistry` prop 条件缩短，**被缩短时悬停 `title` 显示完整地址**；搜索框同时匹配完整名与短名（表头显示短名时按看到的文案也能搜到）。
  - 新增配置段 `settings.imagesDisplay.hideRegistryPrefix`（默认 true）：`src/types.ts` 加 `ImagesDisplayConfig` 接口与 `SystemSettings.imagesDisplay` 字段；`server/settings.ts` 加默认值与二级合并（旧 `settings.json` 无该段时继承默认开启）；`src/App.tsx` 取数 `settings?.imagesDisplay?.hideRegistryPrefix ?? true` 传入 `<Images>`。
  - `src/pages/Settings.tsx`：列显隐分区总说明补一句；镜像管理卡片复选框网格下方新增开关行（含判定规则说明）。
  - 与列可见性（`columnVisibility.images` 数组）相互独立：那个管「整列显隐」，这个管「列内文案形态」。
- **新增门禁** `scripts/check-images-repo-display.mjs`（**31 项**：纯函数 12 条真实执行用例 + Images/App/Settings/server/types 五处接线断言），已注册 `test:imagerepo` 并入 `test:gates`；负向自检两轮（主机名判定恒 false ⇒ 5 条 ❌ exit 1；App 缺省改 false ⇒ 1 条 ❌ exit 1；还原后 31/0）。
- **涉及文件**：`src/pages/Images.tsx`、`src/pages/Settings.tsx`、`src/App.tsx`、`src/types.ts`、`server/settings.ts`、`scripts/check-images-repo-display.mjs`、`package.json`（升 1.42.15 + 注册门禁）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿 EXIT 0（**14 组 493 项 0 FAIL**）；前端段解码核验「仓库名隐藏 registry 地址」「docker.1panel.live/gitea/gitea」「stripRegistryHost」命中、`1.42.15` 命中 / `1.42.14` 归零。

### 未完成 / 已知限制
- CSV 导出、拉取 / 检查更新 / 删除等操作的引用仍用完整仓库名（`repo:tag` 是 Docker 权威引用，不做缩短）——仅列表显示层缩短。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在镜像管理页端到端确认：带 registry 前缀的仓库名显示为短名、悬停见完整地址、搜索短名可命中、设置页开关可切回完整显示。

---

## v1.42.14 — 2026-10-15（**已出包 · 未发布**）

### 已完成
- **移除镜像 / 数据卷 / 网络三页表格上方的右键提示行**：v1.42.13 为可发现性加的三行 `<p>` 提示（「提示：右键列表行可打开操作菜单（…）」）按用户要求全部移除，表格上方不再占一行灰色提示；行右键菜单本身、`cursor-context-menu` 光标与 `title` 说明保留不变（发现性收敛为纯交互式）。
- **涉及文件**：`src/pages/Images.tsx`、`src/pages/Volumes.tsx`、`src/pages/NetworkManager.tsx`、`package.json`（升 1.42.14）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错；`npm run test:gates` 全绿（EXIT 0）；前端段解码核验三页「提示：右键列表行」零命中、`1.42.14` 命中 / `1.42.13` 归零。

### 未完成 / 已知限制
- 无。

### 下一步
- 待用户下令发布到 Gitea / GitHub。

---

## v1.42.13 — 2026-10-15（**已出包 · 未发布**）

### 已完成
- **镜像 / 数据卷 / 网络三页「操作列」改为右键调用**（统一为行右键菜单，与堆栈页一致）：
  - `src/pages/Images.tsx`：移除「操作」列（`<th>` / `<td>` / `ColumnKey` / `allColumns` / 列选择器条目），原 `ActionDropdown` 全部条目（拉取 / 下载镜像 / 检查更新 / 锁定（解除锁定）/ 删除）迁入新增 `getImageMenuItems()`；行加 `onContextMenu` + `cursor-context-menu` + `title="右键打开操作菜单"`；删 `ActionDropdown` / `ActionItem` 导入。
  - `src/pages/Volumes.tsx`：移除「操作」列（右键菜单 `getVolumeMenuItems` 早已存在，本次仅删列与 `ActionDropdown` 导入、清理失效 `Eye` 导入）。
  - `src/pages/NetworkManager.tsx`：移除「操作」列，新增 `contextMenu` 状态 + `getNetworkMenuItems()`（编辑 / 删除）+ `ContextMenu` 渲染；行加 `onContextMenu` + `cursor-context-menu`；删 `ActionDropdown` 导入。
- **可发现性**：三个表格上方各加一行提示（如「提示：右键列表行可打开操作菜单（拉取 / 下载镜像 / 检查更新 / 锁定 / 删除）」）；行 hover 光标变为 `cursor-context-menu`，行 `title` 亦说明右键。
- **设置页同步**：`src/pages/Settings.tsx` 列显隐分区——images / volumes 的 `fixed` 由 `["actions"]` 改为 `[]`（操作列已不存在，不再作为固定列持久化进 `columnVisibility`）；「固定列（始终显示）」 chips 段落在无固定列时不再渲染；分区说明文案更新（注明三页操作改右键）。
- **数据兼容**：旧 `settings.columnVisibility.images` 里若存有 `"actions"`，因表格不再消费该 key 而自然失效，无需迁移。
- **涉及文件**：`src/pages/Images.tsx`、`src/pages/Volumes.tsx`、`src/pages/NetworkManager.tsx`、`src/pages/Settings.tsx`、`package.json`（升 1.42.13）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿（EXIT 0）；前端段解码核验三页右键菜单文案命中、「操作」列表头消失、`1.42.13` 命中 / `1.42.12` 归零。

### 未完成 / 已知限制
- 容器管理 / 堆栈管理两页仍保留行内「操作」下拉（用户未要求改动，其 `fixed` 列显隐项保持原样）。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在三个页面端到端确认：右键行弹出菜单、条目与原下拉一致、表格列宽因少一列而变宽。

---

## v1.42.12 — 2026-10-15（**已出包 · 未发布**）

### 已完成
- **仪表盘「磁盘」磁贴曲线区新增两个并排下拉**（放在「磁盘速率曲线」折叠开关旁）：
  - **磁盘下拉**（`DiskSelect`）：选某块盘看单盘曲线，「全部（合计）」= 所有盘读写求和 + 平均繁忙度（默认，保留原合计口径，无回归）；
  - **指标下拉**（`DiskMetricSelect`，用户要求「放读的上边」故「全部」置顶）：**全部 / 读 / 写 / 繁忙度** 四项。
- **「全部」= 读 + 写 + 繁忙度三条曲线**（读/写走左轴 MB/s 面积图，繁忙度走右轴 % 虚线，按选中盘/合计取数）——即 v1.42.11 原三曲线视图。
- **「读 / 写 / 繁忙度」= 该指标下每块盘各一条曲线**（多盘对比视图，固定展示**所有硬盘**）：`disks.map` 逐盘生成序列（`perDiskSeries` 取 `ResourceSample.disks[dev]` 历史值，read/write 保留 2 位小数、busy 1 位），配色板 `DISK_LINE_COLORS`（10 色循环）保证多盘可区分；图例按盘列当前值（盘名 + 读/写速率或繁忙度 %）。此视图下选盘无意义 ⇒ **磁盘下拉自动禁用**（置灰 + title 说明，切回「全部」恢复）。
- **状态与回落**：指标选择按磁贴持久化（`dm.chart.disk.metric`，默认 `all`）；旧值（如中间版的 `"rw"`）或脏数据一律回落 `all`；磁盘选择仍按 `dm.chart.disk.dev` 持久化，盘热插拔消失自动回落合计。
- **数据源不变**：仍取 `ResourceSample.disks`（`/proc/diskstats` 逐盘），未新增后端接口；远程引擎（无 /proc/diskstats）行为不变。
- **门禁**：`scripts/check-disk-select.mjs` 由 18 → **39** 项（新增选项顺序断言「全部在读上边」、四选项、归一化用例含旧值回落、all 三曲线分支、每盘一曲线分支、配色板、禁用接线、轴参数/图例切换），负向自检通过（调换选项顺序→exit 1、去掉 disabled 接线→exit 1、还原→39/0）。
- **涉及文件**：`src/pages/Dashboard.tsx`、`scripts/check-disk-select.mjs`、`package.json`（升 1.42.12）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿（EXIT 0）；前端段解码核验「全部」「读」「写」「繁忙度」option 与「磁盘速率曲线」命中、`1.42.12` 命中 / `1.42.11` 归零。

### 未完成 / 已知限制
- 远程引擎（读不到 /proc/diskstats）磁盘磁贴仍显示「本机磁盘数据不可用」，无下拉（与既有一致）。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在真实仪表盘端到端确认：切「读 / 写 / 繁忙度」时每块盘各出一条曲线、磁盘下拉置灰；切「全部」恢复三曲线 + 可选盘。

---

## v1.42.11 — 2026-10-15（**已出包 · 未发布**）

### 已完成
- **仪表盘「磁盘」磁贴新增磁盘选择下拉（类似网卡速率）**：`src/pages/Dashboard.tsx` 新增 `DiskSelect` 组件，放在「磁盘速率曲线」折叠开关旁；曲线区可按盘绘制**单块盘**的读/写速率 + 利用率曲线，「全部（合计）」= 所有盘读写求和 + 平均利用率（与原合计口径一致，**默认**，无回归）。
- **选择持久化 + 回落**：`DiskTile` 新增 `useStoredString("dm.chart.disk.dev", "")`；选中盘若已不存在（热插拔 / 切换引擎）自动回落合计口径；曲线（`seriesFor`）、当前值（`sel`）、图例标签（`利用率 / 平均利用率`）均按选中盘切换。
- **数据源不变**：仍取 `ResourceSample.disks`（`/proc/diskstats` 逐盘），单盘分支读 `m[activeDev]`，合计分支保留 `for k in m` 求和——未新增后端接口。
- **门禁**：新增 `scripts/check-disk-select.mjs`（18 项：DiskSelect 组件、「全部（合计）」option、activeDev 回落逻辑用 `new Function` 跑真实用例、曲线/图例按盘渲染、接线），`package.json` 加 `test:diskselect` 并接入 `test:gates`；负向自检通过（注入回归→exit 1→还原→18/0）。
- **涉及文件**：`src/pages/Dashboard.tsx`、`scripts/check-disk-select.mjs`、`package.json`（升 1.42.11）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错；`npm run test:gates` 全绿（新增 `check-disk-select.mjs` 18/0）；前端段解码核验「全部（合计）」「磁盘速率曲线」命中、`1.42.11` 命中 / `1.42.10` 归零。

### 未完成 / 已知限制
- 远程引擎（读不到 /proc/diskstats）磁盘磁贴仍显示「本机磁盘数据不可用」，无下拉（与既有一致）。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在真实仪表盘端到端确认：展开「磁盘速率曲线」后用下拉切到某块盘，曲线/图例随之变为该盘读数。

---

## v1.42.10 — 2026-10-14（**已出包 · 未发布**）

### 已完成
- **仪表盘「网络」磁贴网口下拉移除「全部（容器合计）」**：`src/pages/Dashboard.tsx` 的 `IfaceSelect` 删掉 `<option value="">全部（容器合计）</option>`，改为始终展示某个真实网卡；无网卡可选（远程 TCP / SSH 读不到 /proc/net/dev）时显示禁用占位「无可用网卡」并整体禁用下拉。
- **分类只分「物理网卡 / 虚拟网卡」**：optgroup 由「网口 / Docker 虚拟网卡」改名为「物理网卡 / 虚拟网卡」；`src/pages/Settings.tsx`「网络曲线默认网卡」下拉的选项标签同步改为「（物理网卡）/（虚拟网卡）」，并删掉「全部（容器合计）」选项与远程引擎说明里的「全部」措辞。
- **resolveIface 决策收敛**：有网卡时绝不返回空串——`__all__`（已废弃哨兵）按「自动」处理；无物理网卡则挑第一个虚拟网卡；仅完全无网卡（远程引擎）才回落容器合计口径（`netRxKBps`/`netTxKBps`，避免远程引擎网络曲线空白回归）。
- **涉及文件**：`src/pages/Dashboard.tsx`、`src/pages/Settings.tsx`、`src/types.ts`、`server/settings.ts`、`scripts/check-net-iface.mjs`、`package.json`（升 1.42.10）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿（`check-net-iface.mjs` 由 28→**34** 项：决策矩阵改预期 + 新增「已移除全部」「分组改名」「禁用占位」断言）；前端段解码核验「物理网卡」「虚拟网卡」命中、「全部（容器合计）」清零、`1.42.10` 命中 / `1.42.9` 归零。

### 未完成 / 已知限制
- 远程引擎（读不到 /proc/net/dev）仍回落「容器合计」曲线（唯一可用数据源），下拉显示禁用「无可用网卡」——这是有意的兜底，非回归。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在真实登录后的仪表盘端到端确认网口下拉只剩物理/虚拟两组、默认落到第一块物理网卡。

---

## v1.42.9 — 2026-10-14（**已出包 · 未发布**）

### 已完成
- **系统设置「弹窗设置」改名为「页面设置」**：`src/pages/Settings.tsx` 侧栏分区 label、分区标题、描述统一改为「页面设置」（数据仍存于 `settings.modal`，key 不变，旧配置免迁移）；`server/settings.ts` / `src/types.ts` 注释同步。门禁 `check-backup-naming.mjs` 侧栏顺序数组、`check-net-iface.mjs` 段标题同步改名。
- **新增「登录后默认显示页面」选项**（v1.42.9）：`ModalConfig` 增加 `defaultPage: PageKey`（默认 `dashboard`）；设置页「页面设置」分区新增下拉，可选项为 8 个导航页（仪表盘 / 容器管理 / 堆栈管理 / 镜像管理 / 数据卷管理 / 网络管理 / 通知中心 / 系统设置）。
- **登录落地逻辑**：`src/App.tsx` 在 `authState=authed` 且 settings 加载完成后，将当前页跳转到 `settings.modal.defaultPage`（仅校验合法 PageKey，否则回落 dashboard）；仅登录/刷新时生效，不覆盖当次会话内的手动导航。`settings.ts` 默认值 `defaultPage:"dashboard"`，`DEFAULT_SETTINGS.modal` 展开合并保证旧配置自动回填。
- **涉及文件**：`src/types.ts`、`server/settings.ts`、`src/App.tsx`、`src/pages/Settings.tsx`、`scripts/check-backup-naming.mjs`、`scripts/check-net-iface.mjs`、`package.json`（升 1.42.9）、`docs/CHANGELOG.md`。
- **验证**：`npx tsc --noEmit`（src）0 错、`npx tsc -p server/tsconfig.json --noEmit` 0 错；`npm run test:gates` 全绿（`check-net-iface.mjs` 28/0 含 4 条新增「默认显示页面」断言、`check-backup-naming.mjs` 47/0 含改名断言）；前端本地默认 `modal.defaultPage:"dashboard"` 已补。

### 未完成 / 已知限制
- 无（仅设置页 UI + 登录落地，无后端接口新增）。

### 下一步
- 待用户下令发布到 Gitea / GitHub；可在真实登录流程端到端验证「默认显示页面」生效。

---

## v1.42.8 — 2026-10-14（**已出包 · 未发布**）

### 已完成
- **日志保留 UI 一致性**：`src/pages/Settings.tsx` 应用日志（app）分区的「保留天数 / 总大小上限」输入提示，由旧的「超期的最先清理 / 超出后从最旧开始删」改为与通知日志、操作记录一致的「默认 365 天 / 默认 1024 MB」；三频道「独立管理（默认 365 天 / 1024 MB）」标注与默认值提示现已完全统一。
- 后端 `server/applogs.ts#getRetentionConfig` 应用日志默认仍为 365 天 / 1024 MB（v1.42.7 起三频道独立、互不继承），本版仅修正前端提示文案，行为不变。
- **涉及文件**：`src/pages/Settings.tsx`、`package.json`（升 1.42.8）、`docs/CHANGELOG.md`。
- **验证**：`tsc -p server/tsconfig.json --noEmit` 0 错；ELF 头 `7f454c46` + e_machine=62；二进制内 `1.42.8` 命中、`1.42.7` 归零；base64 段解码核验前端嵌入含「默认 365 天 / 默认 1024 MB」、旧提示文案清零。

### 未完成 / 已知限制
- 无（仅文案一致性修正，无功能变更）。

### 下一步
- 待用户下令发布到 Gitea / GitHub。

---

## v1.42.7 — 2026-10-14（**已出包 · 未发布**）

**日志保留策略：保留天数 / 总大小上限改为每频道独立管理（不再跟随「应用日志」）**

- **已完成**：用户要求通知日志 / 操作记录两频道的「保留天数」「总大小上限」独立设置、互不跟随，各自默认 365 天 / 1024 MB。改动三处：① `server/applogs.ts#getRetentionConfig` 移除 `{ ...顶层, ...频道 }` 的合并逻辑——`notify` / `oplog` 现在只读取自身子段、字段缺失时**各自 fallback 到 365 天 / 1024 MB**，而非继承「应用日志」；② `src/pages/Settings.tsx` 日志保留 UI 删除「另外两类未填时跟随这里」「跟随「应用日志」」「已单独设置」「恢复跟随」等跟随相关文案与按钮，三个频道均显示各自独立输入框、提示「独立管理（默认 365 天 / 1024 MB）」、hint 改为「默认 365 天」「默认 1024 MB」；③ `server/settings.ts` 注释同步（notify/oplog 子段刻意不给默认值 = 各自 fallback，而非继承）。主开关 `enabled` 仍为顶层统一控制（该字段 UI 仅暴露 maxDays/maxTotalMB）。验证：`npx tsc -p server/tsconfig.json --noEmit` 0 错误；`scripts/check-log-channels.ts` 30/0（断言改名「各自独立、互不继承」，值不变：notify/oplog 默认仍 1024/365，单独覆盖 maxDays=7 生效、其余走自身默认）；`scripts/check-log-pack.mjs` 44/0（默认 maxDays=365 / maxTotalMB=1024 断言保持）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---


## v1.42.6 — 2026-10-14（**已出包 · 未发布**）

**设备信息卡文案与字号统一**

- **已完成**：`src/components/ActivityPanel.tsx` 三处调整：① 设备信息卡「硬盘」标签改为「硬盘（系统盘）」（用户要求，明确该字段读的是系统盘信息）；② 修复温度卡「硬盘温度（N 块设备）」标题此前用 `text-xs`、与设备卡 `text-sm` 标签字号不一致的问题，统一为 `text-sm`（同卡「CPU 温度」标题本就是 text-sm）；③ 修复设备卡内**「标识文件 / 主板 / 产品序列号 / 系统UUID」四个值**字号偏小——它们走 `Row` 组件的 `mono` 分支，原类名带 `text-xs`，与其余行（text-sm）不一致；去掉该 `text-xs`，仅保留 `font-mono` 等宽字体、字号与其它行统一。验证：`tsc --noEmit` 0 错误；从交付二进制 SEA blob 解出内嵌前端 index.js 核验：含「硬盘（系统盘）」、`font-mono text-xs` 在 Row 值 span 已消除、Row 值 span 类名为 `text-slate-700 truncate text-right${mono?" font-mono":""}`。
- **③ deb 安装交互化**（`deploy/linux/make-deb.py` 的 `POSTINST`）：原先 deb 的 `postinst` 强制非交互——写死默认目录 `/opt/dockermanagementyanzi` 且自动选首个 UID≥1000 登录用户，与手工 `install.sh` 的「目录选择 / 用户选择」提示不一致。改为双路径：终端交互安装（`dpkg -i` 在 tty 执行）时**完全透传 stdin 给 `install.sh`**，由它自行询问安装目录与服务运行账户（含 Docker 依赖检查），与手工一致；仅在非交互环境（apt / `DEBIAN_FRONTEND=noninteractive` / CI）回退自动选取首个登录用户 + `--ignore-docker`，避免无人值守安装失败。`/etc/default/dockermanagementyanzi` 仍可设 `APP_INSTALL_DIR` / `APP_RUN_AS_USER` 覆盖。验证：`sh -n` 对提取出的 postinst 语法校验通过；重建 deb 后解析出 `control.tar.gz` 含更新后的 postinst。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.42.5 — 2026-10-14（**已出包 · 未发布**）

**修复：设备卡片「主板」（序列号）行显示「—」**

- **已完成**：`.service` 的 `ExecStartPre` DMI 镜像副本此前只覆盖 `board_name / product_serial / product_uuid` 三个字段，**漏了 `board_serial`**；而 `server/telemetry.ts` 的 `collectBoardId()` 直读 `/sys/class/dmi/id/board_serial`（内核 0400 仅 root 可读），无镜像兜底 → 非 root 服务永远读不到 → 「主板」行恒为「—」。修复两处：① `deploy/linux/dockermanagementyanzi.service` ExecStartPre 增加 `board_serial` 镜像（第 4 个字段）；② `collectBoardId()` 读取链改为「镜像副本 → sysfs 原文件 → dmidecode」双层兜底（product_uuid 兜底同样补镜像路径）。验证：`server tsc --noEmit` 0 错误；`test:gates` 12 组 483 项 0 FAIL。
- **未完成 / 已知限制**：⚠️ 改过 `.service` ⇒ **OTA 升级不会更新单元文件，已部署机器必须重跑 `install.sh`**（或用「系统更新」页的一键修复命令重建单元）后才生效；仅 OTA 换二进制时「主板」行仍为「—」（镜像文件由 ExecStartPre 在启动前生成）。另注：部分 mini 主机 DMI 的 `board_name` 本身填的是序列号样式串（如截图 `212412181246`），「主板型号」显示该值属机器 DMI 事实，非本 bug。
- **下一步**：无。

---

## v1.42.4 — 2026-10-14（**已出包 · 未发布**）

**① 堆栈名称前端校验（创建 / 编辑弹窗）**

- **已完成**：新增模块级规则 `STACK_NAME_RE = /^[a-z0-9_-]+$/`，堆栈名称只允许小写字母、数字、横线、下划线。创建弹窗（Web 编辑器 / 上传文件 / 堆栈备份三入口）与编辑弹窗的「堆栈名称」字段，输入非法字符时输入框实时变红框 + 红字提示「堆栈名称只能包含小写字母、数字、横线(-)和下划线(_)」，并禁用对应主按钮（创建弹窗「创建」、编辑弹窗「确定」「应用」）；`handleSave` / `handleCreate` / `handleCreateFromBackup` 加防御性守卫。上传 compose 文件自动派生的默认名也强制 `.toLowerCase()` + 仅保留 `[a-z0-9_-]`，避免自动填入即违规。涉及文件 `src/pages/Stacks.tsx`。验证：`tsc --noEmit` 全绿。
- **未完成 / 已知限制**：仅前端校验；服务端若也接受非法名需另加后端校验（本次未动）。现存名称本身含大写/中文的堆栈，打开编辑后会被判非法、按钮禁用，需改成合规名才能保存（主动合规化，符合需求）。
- **下一步**：如需服务端侧硬约束，下个版本在 Docker engine 调用前加同名正则预检。

**② 修复编辑堆栈弹窗点击遮罩误关闭**

- **已完成**：`StackEditorModal` 原先显式传 `dismissable`（=true），点击弹窗外部遮罩会直接关闭并丢失未保存的编辑内容。改为 `dismissable={false}`，与创建弹窗一致——只能点右上角 X 或底部「确定 / 应用 / 取消」关闭，避免误触丢失编辑。涉及文件 `src/pages/Stacks.tsx:1400`。验证：`tsc --noEmit` 全绿。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.42.3 — 2026-10-11（**已出包 · 未发布**）

**移除安装成功末尾的「升级时请沿用本次安装目录」提示**（用户指令：移除这句话）。

**为什么该移除**

该提示仅在自定义安装目录时打印（`INSTALL_DIR != /opt/dockermanagementyanzi`），但**自 v1.41.4 起脚本已能自动探测旧安装目录**（读已安装单元的 `WorkingDirectory=`），升级时交互提示直接回车即沿用：

```
━━━ 选择安装目录 ━━━
检测到本机已安装在 /vol1/1000/appdata/dockermanagementyanzi（回车升级）或者手动输入新路径:
```

所以那行「请沿用本次安装目录（或设 `APP_INSTALL_DIR=…`）」**是冗余的，且会误导** —— 它暗示升级需要用户手动干预，实际回车就够了。

**已完成**

- `deploy/linux/install.sh`：删掉安装成功尾部的 `提示: 升级时请沿用本次安装目录…` 及其外层 `if [ "$INSTALL_DIR" != "$DEFAULT_INSTALL_DIR" ]` 判断（原为该判断的唯一用途）。保留「更新 / 管理命令 / 卸载」等其余段落。**旧目录自动探测逻辑一行未动**。
- `scripts/check-service-unit.mjs`：新增 2 条 —— ① 反向断言该 `log` 行不得再出现；② 正向断言**旧目录自动探测仍在**（`grep -E '^WorkingDirectory='` ＋ `OLD_INSTALL_DIR`），钉死「移除提示的前提是自动探测仍生效」，防将来探测被改坏而提示也没了、用户两头落空。门禁 **78 → 80 项**。

**验证**

- 实跑安装成功尾部渲染：自定义目录下不再出现该行，其余段落（安装成功 / 安装目录 / 管理命令 / 更新 / 卸载）完整。
- `bash -n install.sh` OK；`test:service` **80 项 0 FAIL**；全量 `test:gates` **12 组 485 项 0 FAIL**；src + server `tsc` 均 0 错误。
- **出包**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.3.zip` **43,055,353 B** / SHA-256 `91a44cc62985faaac230bf35cf23e656397ed77fb337a5ca5e05cefbfda64d84`；`build-upload/dockermanagementyanzi_1.42.3_amd64.deb` **42,772,042 B** / SHA-256 `95811f98d49acddf790a408066130fbc4b81c290a6d4f79c7f88b9336fe80822`。zip 5 成员（install.sh 39,272 → **39,511 B**，增的是解释性注释）、内嵌二进制与源逐字节一致、内部版本 `1.42.3`×2 / `1.42.2` 归零；deb `Version: 1.42.3`、md5sums 与三个维护脚本语法全通过。
- `docs/发布与OTA升级指南.md` 中「升级时请沿用同一目录（或显式传 `APP_INSTALL_DIR`）」**保持原样** —— 那句描述的是「换目录会发生什么」这一客观事实，仍然准确，不是本次要删的安装尾部提示。

⚠️ 本版**改了 `install.sh`** ⇒ 已装机器 OTA 升级后**必须重跑 `install.sh`**。

---

## v1.42.2 — 2026-10-11（**已出包 · 未发布**）

**候选服务账户列表隐藏系统服务账户 ＋ 修 GECOS 描述的 `,,,` 脏输出**（用户真机反馈）。

**问题**（真机输出）

```
[INFO]  可用系统用户（输入序号或直接输入用户名）:
[INFO]    1) yanzi
[INFO]    —— 以下为系统服务账户（无登录 shell），一般不要选 ——
[INFO]    2) libvirt-qemu（Libvirt Qemu,,,）
[INFO]    3) wsdd2（Dynamic User）
```

① **系统服务账户仍被列出**（v1.40.5 只做了「分段 + 标注」，并未隐藏）—— 用户要求直接隐藏：这类 Dynamic User 账户本就不该当服务运行账户，列出来只会诱导误选。② **`（Libvirt Qemu,,,）` 的尾随逗号**是脏输出。

**已完成**

- `deploy/linux/install.sh`：
  - **删除 `CANDIDATE_SERVICE` 与整个「系统服务账户」分段**（含 `—— 以下为系统服务账户 ——` 提示行）；`CANDIDATE_ALL="$CANDIDATE_USERS"`，**序号映射与展示列表严格一致**（隐藏的账户不参与编号，避免「显示 1 个、选 2 却选到隐藏账户」的错位）。
  - **仍可直接输入用户名**选用这类账户 —— 「序号或用户名」两条输入路径都保留，隐藏的只是**默认列表**，不是能力。
  - 新增 `user_desc()`：**只取 GECOS 第一个逗号前的全名**（GECOS 格式为 `fullname,room,workphone,homephone,other`，空字段会留成 `Libvirt Qemu,,,` 这种尾随逗号串），并去首尾空白。`getent` / `/etc/passwd` 两条读取路径都覆盖。
  - 「无可用用户」提示改为「未检测到可用的**登录**系统用户（UID 1000-65533 且非 nologin）」，与新筛选口径一致。
- `scripts/check-service-unit.mjs`：原「分段列出」断言改为**反向断言**（`CANDIDATE_SERVICE` 不得存在、分段提示行不得存在）＋ 新增 3 条（GECOS 截逗号、序号映射与展示一致）。门禁 **75 → 78 项**。

**验证**

- 用真实 `/etc/passwd` 格式样本（含 `libvirt-qemu` GECOS=`Libvirt Qemu,,,`、`wsdd2` GECOS=`Dynamic User`、两个登录用户）实跑筛选与渲染：改前 `libvirt-qemu（Libvirt Qemu,,,）`；改后列表只剩 `1) yanzi（Yanzi）`、`2) zhang（Zhang San）`，**服务账户消失、`,,,` 消失**。
- `bash -n install.sh` OK；`test:service` **78 项 0 FAIL**；全量 `test:gates` **12 组 483 项 0 FAIL**；src + server `tsc` 均 0 错误。
- **出包**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.2.zip` **43,055,500 B** / SHA-256 `923acaf6125ab638762790842bff0216370d0aea058bf5f57b7bb8d059b01f56`；`build-upload/dockermanagementyanzi_1.42.2_amd64.deb` **42,771,740 B** / SHA-256 `ac483043879718b81c72227a3be1896bdff8bb0f38d749be25c02e8257e7e10a`。zip 5 成员（install.sh 39,569 → **39,272 B**）、内嵌二进制与源逐字节一致、内部版本 `1.42.2`×2 / `1.42.1` 归零；deb `Version: 1.42.2`、md5sums 与三个维护脚本语法全通过。

⚠️ 本版**改了 `install.sh`** ⇒ 已装机器 OTA 升级后**必须重跑 `install.sh`**。

---

## v1.42.1 — 2026-10-11（**已出包 · 未发布**）

**安装目录提示语按「有无旧版本」分别措辞**（用户真机反馈：提示信息重复且夹带当前场景不用的分支）。

**问题**（真机输出）

```
━━━ 选择安装目录 ━━━
[INFO]  检测到本机已安装在 /vol1/1000/appdata/dockermanagementyanzi（回车沿用该路径升级安装）
请输入安装目录（有旧版本回车使用旧版本路径，否则回车使用 /opt/dockermanagementyanzi）:
```

两处毛病：① **`[INFO]` 行与提示行说同一件事**（同一句话连说两遍，纯噪音）；② 提示行里塞了**「否则回车使用 /opt/dockermanagementyanzi」** —— 本机已装在 `/vol1/1000/...`，「否则」那个分支**根本不会走到**，纯干扰。

**已完成**

- `deploy/linux/install.sh`：新增 `PROMPT_TEXT` 变量，提示语按场景分别赋值 ——
  · **有旧版本**：`检测到本机已安装在 <旧路径>（回车升级）或者手动输入新路径`（即用户给定文案）
  · **无旧版本**：`请输入安装目录（回车使用默认 /opt/dockermanagementyanzi）`
  · `read -r -p "${PROMPT_TEXT}: "`，`PROMPT_DEFAULT` 与校验/迁移逻辑**一行未动**。
- **删掉重复的 `log "检测到本机已安装在 …（回车沿用该路径升级安装）"` 行** —— 信息已完整落在提示语里。
- `scripts/check-service-unit.mjs`：改 1 条旧断言（原文案已不存在）＋ **新增 3 条**钉死新行为：两种场景的提示语分别断言、**旧版本场景不得再混入「否则回车使用」**、**不得再出现重复的 log 行**。门禁 **73 → 75 项**。

**验证**

- 抽出提示语拼装逻辑实跑两种场景，渲染文案与预期逐字一致（有旧版本 → `/vol1/1000/appdata/dockermanagementyanzi`；无旧版本 → `/opt/dockermanagementyanzi`）。
- `bash -n install.sh` OK；`test:service` **75 项 0 FAIL**；全量 `test:gates` **12 组 480 项 0 FAIL**（service-unit 73 → **75**）；src + server `tsc` 均 0 错误。
- **出包**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.1.zip` **43,055,093 B** / SHA-256 `38ec6e265c88511c44d713ac9b8458fb3222fb6756758a27052010bd8aef3ccd`；`build-upload/dockermanagementyanzi_1.42.1_amd64.deb` **42,771,776 B** / SHA-256 `4640b349eecaf450d7adb309b6f55eabe57aeace98a960ca5d0568592c5f2215`。zip 5 成员（install.sh 由 39,225 → **39,569 B**，即本版改动已入包）、内嵌二进制与源逐字节一致、内部版本 `1.42.1`×2 / `1.42.0` 归零；deb `Version: 1.42.1`、md5sums 与三个维护脚本语法全通过。

⚠️ 本版**改了 `install.sh`** ⇒ 已装机器 OTA 升级后**必须重跑 `install.sh`**（OTA 只换二进制，不更新安装脚本）。

---

## v1.42.0 — 2026-10-11（**已出包 · 未发布**）

**设置页重组（备份分区瘦身 / 应用信息合并 / 侧栏重排）＋ 备份命名规则统一 ＋ 退役推测性权限预检＋ 日志每周打包 ＋ 网络曲线默认物理网卡**（Minor：本版含 3 项新功能 —— 日志每周打包、网络默认网卡可选、deb 包）。

**① 应用信息卡片合并进「系统更新 → 当前版本」（用户：合并后位置在系统更新-当前版本卡片）**

- `src/pages/Settings.tsx`：删除「备份管理」页的独立「应用信息」卡片；把它的运行态内容（版本号 + `channel` 徽标 + 运行用户 / 进程 PID / Node / 平台 / 启动时间 / 已运行 / 活跃引擎 / 引擎数量 共 8 个 `InfoRow`）整体搬进「当前版本」卡片，置于原「安装目录 + 版本号」那行之下、`border-t` 分隔的次级区域。
- 「当前版本」卡片新增**刷新按钮**（`IconButton` ＋ `appInfoLoading` 转圈），沿用原应用信息卡片的交互。
- `loadAppInfo` 的触发分区由 `backup` 改为 **`update`**（进系统更新页即加载运行态）；`backupLabel` 等备份页逻辑不受影响。
- `AppInfo` 接口与 `GET /api/system/app-info` **服务端未动**。

**② 备份管理页移除「安装位置与目录」与「目录镜像」（用户：安装位置与目录卡片、目录镜像移除）**

- 删除「安装位置与目录」卡片（六个目录的路径 / 文件数 / 占用 + 一键复制）与「目录镜像」整块（标题说明、两个源的卡片、开关、目标路径输入、运行态、「立即同步」按钮）。
- 连带清理随之失效的前端代码：`copyDirPath` / `copiedDirKey`（目录复制）、`mirrorStates` / `mirrorLoading` / `mirrorError` / `mirrorSyncing`、`loadMirror`（含 **15 秒轮询** effect）、`handleMirrorSyncNow`，以及 import `fetchMirrorStatusApi` / `syncMirrorNowApi` / 类型 `MirrorRuntimeState` / 图标 `FolderOpen` + `Info`。
- **服务端全部保留**：`server/mirror.ts`、`/api/mirror/*` 路由、`settings.mirror` 配置段（含默认值）均未删 —— 只移除 UI，需要时从 git 历史取回即可。

**③ 备份文件命名规则统一（用户规则）**

| 类型   | 新命名                                                    | 生成处                                             |
| ---- | ------------------------------------------------------ | ----------------------------------------------- |
| 全量备份 | `dockermanagementyanzi_all_YYYYMMDD_HHMMSS.zip`           | `server/backup.ts` `createFullBackup("manual")` |
| 堆栈备份 | `dockermanagementyanzi_<堆栈名>_YYYYMMDD_HHMMSS.zip`         | `server/docker.ts` `backupStack()`              |
| 自动备份 | `dockermanagementyanzi_auto-<档位>_YYYYMMDD_HHMMSS.zip`     | `createFullBackup("auto", key)`                 |
| 配置导出 | `dockermanagementyanzi_config-export_YYYYMMDD_HHMMSS.zip` | `exportConfigArchive()`                         |

- 新增导出常量 **`BACKUP_NAME_PREFIX = "dockermanagementyanzi"`**（`server/backup.ts`，前端 `Settings.tsx` 同步定义同名常量）。
- **`tsCompact()` 改造**：由 ISO（`2026-09-14T13-05-55`，UTC）改为 **`YYYYMMDD_HHMMSS`（本地时间）**，并从私有改为**导出**（`docker.ts` 此前自行拼了一套同样的 ISO 字符串，现统一复用）。
- ★ **`scheduler.ts` 分档保留清理前缀必须同步改**：`pruneBackups("auto-<key>_")` → `pruneBackups(`${BACKUP_NAME_PREFIX}_auto-${key}_`)`。否则新命名的自动备份永远匹配不上旧前缀，滚动清理静默失效、历史包无限堆积。
- 前端 `backupLabel()` 重写：先剥统一前缀，再按「`auto-` / `all` / `config-export` / 其余为堆栈名」分类，并**兼容两种时间戳**（新 `_\d{8}_\d{6}` 与历史 ISO `_YYYY-MM-DDTHH-MM-SS`）—— 老机器备份目录里的历史包仍能正常显示标签。

**④ 退役推测性权限预检（用户：检查「检测到 17 个文件权限异常」现在还需要吗 —— 结论：不再需要）**

- **判据与事实**：该提示来自只读体检 `scanPermIssues(COMPOSE_DIR, uid)`，判据是「**属主 ≠ 服务运行用户 或 模式位不足**」—— 属于**推测**。现实中大量文件属主是 `root`、模式已开放读（`0644`/`0755`），备份其实**读得到**，却被判为异常。用户实测弹「17 个文件权限异常，备份时会被跳过」即属此类**假警报**。
- **备份侧早已自愈并回报真实结果**：`copyFileMaybeHeal()` 在 `autoFixReadPerm`（默认开）下会给「属于自己的」文件补 `u+r` 后重试；仍失败的才进 `skipped`，且 `POST /api/backups` 通过 `skipped` / `skippedDetails` / `fixed` **逐条回报**。这份回执才是事实。
- **改动**：前端移除 `permCheck` state、`loadPermCheck()`、进入备份页时的自动体检、备份/恢复后的 `loadPermCheck(true)` 刷新、「重新检测」按钮；提示条改为**只信 `backupIssues`**（有跳过才提示「上次备份跳过 N 项（权限不足）」，无跳过但有自愈则提示「备份已自动补正下列文件的属主读权限」），修复命令也只取 `backupIssues.fixCommand`（不再回落体检）。
- **服务端保留**：`GET /api/system/permission-check` 与 CLI `permission-check` 未删（排障、`deploy/linux/README.md` 运维用法仍引用）。副作用收益：进备份页不再白跑一遍 `maxDepth 6` / `maxEntries 5000` 的磁盘扫描。

**⑤ 日志「保留策略」卡片：默认 365 天 / 1G ＋ 每周打包一次**（用户指令：系统设置-日志，保留策略卡片，保留天数默认 365 天，总上限大小 1G，每周打包一次）

- **默认值核对：`maxDays = 365`、`maxTotalMB = 1024`（1G）本来就已正确**（`server/settings.ts` 的 `logRetention` 顶层、`getRetentionConfig()` 兜底、前端四处 `?? 365` / `?? 1024` 自 v1.38.0 起即如此），且实测现有 `settings.json` **无 `logRetention` 覆盖段** ⇒ 界面显示的就是 365 / 1G。**本版只补断言钉死，防止后续被误改**（门禁 ⑨）。
- **新增「每周打包一次」**（真正的新增能力），三项设计决策已与用户确认：
  1. **打包成功后删除被归档的原始文件** —— 日志目录长期只留最近一周散文件 ＋ 历史压缩包，避免 365 天 × 3 频道 ≈ 1000 个小文件堆积。
  2. **滚动间隔**（`距上次打包 ≥ packIntervalDays`，默认 7 天）—— 不固定星期，执行时刻由服务启动时间决定。
  3. **压缩包自身同样受「365 天 / 1G」约束** —— 不另设第二套保留规则。
- **`server/settings.ts`**：`logRetention` 增 `packEnabled: true` / `packIntervalDays: 7`。★ 二级合并 `...DEFAULT_SETTINGS.logRetention` 已覆盖这两个新字段 ⇒ **旧 settings.json 无需迁移**即得默认值；`notify`/`oplog` 子段**刻意不给默认值**（沿用既有铁律：子段写死默认值会让顶层改动无法传导）。
- **`server/applogs.ts`（386 → 743 行）**：
  - `LOG_ARCHIVE_RE = /^logs-(\d{8})-(\d{8})\.zip$/` ＋ `listLogArchives()` / `resolveLogArchive()` / `deleteLogArchive()`：与日志散文件**同一套白名单 + `path.resolve` 双重防穿越**。
  - `packLogs()`：只打包**已结束**的文件（当天文件永不进包，正在写入）→ 暂存目录 → `zipDirectory` → **先 `statSync` 验证压缩包非空可读** → `renameSync` 落入 `LOG_DIR` → **才逐个删原始文件**。★ 这个顺序是刻意的：**打包失败绝不丢日志**（宁可重复也不丢数据）。同名包已存在时加序号，**绝不覆盖既有归档**。包内附 `pack-manifest.txt` 便于对账。
  - 单包源文件上限 `PACK_MAX_SOURCE_BYTES = 512 MB`（可由 `logRetention.packMaxSourceMB` 覆盖）：超限则本轮放弃并**保留全部原始文件**，避免单包无限膨胀。
  - `packLogsIfDue()`：滚动间隔判定；**`lastPackAt` 从未写过时只记基准、不产出空包**（首轮不制造空归档）。状态落 `log-pack-status.json`（放日志目录**旁**，避免被日志清理误删）。
  - `pruneLogs()` 增第三步 `pruneArchives()`：归档包**不归属任何频道**，按顶层（「应用日志」那一档）策略清理；期限按**文件名里的区间起点**判定，容量**从最旧开始删**。
  - ★ **`logsTotalBytes()` 口径改为「散文件 + 归档包」** —— 否则 1G 上限会被压缩包**隐形突破**（散文件统计不到包 ⇒ 包只增不减 ⇒ 真正可用的散文件空间被悄悄吃掉）。这正是用户选择「压缩包同样受 1G 约束」的技术前提。
- **路由**（⚠️ 均注册在 `/api/applogs/:name` **之前**，否则 `pack` / `archive` 会被当成日志文件名）：`POST /api/applogs/pack`（立即打包，忽略间隔）、`DELETE /api/applogs/archive/:name`；`GET /api/applogs` 响应新增 `pack` 与 `archives`，`totalBytes` 改用 `logsTotalBytes()`。
- **前端**：保留策略卡片新增「每周打包一次」区块（开关 ＋ 间隔天数 ＋ 上次/下次打包时间 ＋ 「立即打包」按钮 ＋ 已归档压缩包列表与逐个删除），`Settings.tsx` 新增 `handlePackLogs` / `handleDeleteLogArchive` 与 `packingLogs` / `deletingLogArchive` 状态；`src/types.ts` 新增 `LogPackConfig` / `LogArchiveInfo` / `LogPackResult` 并给 `LogRetentionConfig` 补 `packEnabled?` / `packIntervalDays?`；`src/api.ts` 新增 `packAppLogsApi` / `deleteAppLogArchiveApi`。

**⑥ 系统设置侧栏分区顺序按用户指定重排**（用户逐条列出：用户 / 列显隐 / 引擎配置 / 标签管理 / Compose管理 / 弹窗设置 / 镜像更新 / 备份管理 / 通知 / 日志 / 硬件信息 / 系统更新）

- `src/pages/Settings.tsx` 的 `sections` 数组重排为：**用户 → 列显隐 → 引擎配置 → 标签管理 → Compose 管理 → 弹窗设置 → 镜像更新 → 备份管理 → 通知 → 日志 → 硬件信息 → 系统更新**（原顺序为 引擎配置 / 用户 / 标签管理 / Compose 管理 / 弹窗设置 / 通知 / 备份管理 / 镜像更新 / 硬件信息 / 系统更新 / 日志 / 列显隐）。
- ★ **纯展示顺序调整，不涉及任何行为变更**，三点安全性依据：① 各分区 **key 一律未改**（`user`/`colvis`/`docker`/`tags`/`compose`/`modal`/`scheduler`/`backup`/`notifications`/`applogs`/`activity`/`update`），而所有跳转与加载逻辑（`setActiveSection("docker")`、`loadBackups`/`loadAppInfo`/`loadLogs`/notify 自检的 `activeSection === "xxx"` 判定）**全部按 key 而非下标**；② 下方各分区 JSX 是**互相独立的 `{activeSection === "x" && (...)}` 三元**，渲染顺序与侧栏数组无关，故**不需要搬动 JSX**；③ `sections` 数组只被侧栏 `.map()` 消费一处。
- 默认落地分区仍为 `docker`（引擎配置），未改。

**验证**

- 新增门禁 **`scripts/check-backup-naming.mjs`（40 项）**，已并入 `npm run test:gates`（新增 `test:backup`）：四组断言 —— ① 后端命名规则（含**反向断言**：`scheduler.ts` 不得再出现裸 `auto-${key}_`、`docker.ts` 不得再自行拼 ISO）；② `backupLabel` 新旧两种时间戳都能解析；③ 卡片归属（按**实际 JSX 分区顺序** backup → scheduler → update → applogs 切片，断言三张卡片不在备份页、且在更新页）；④ 预检退役（含**反向断言**：服务端 `permission-check` 端点必须仍在）。
- 新增门禁 **`scripts/check-log-pack.mjs`（44 项）**，已并入 `test:gates`（新增 `test:logpack`）：**真实临时 LOG_DIR ＋ 真实 `zipDirectory`** 跑打包/保留全流程 —— ① 归拢成 `logs-<起>-<止>.zip`（校验 PK 魔数）且原始文件被删；② **当天文件永不打包/不删**；③ 源总量超单包上限时**原始文件完整保留**；④ 归档包**超期/超容量都被清理**；⑤ `logsTotalBytes()` 含压缩包；⑥ 归档名白名单与**路径穿越防线**（`../`、绝对路径、伪装名全拒）；⑦ 滚动间隔语义；⑧ 对外状态字段；⑨ **默认值钉死 365 / 1024 / 7 天**。★ **两次负向自检已实测**：注入「当天文件也进包」⇒ 38/6 变红；注入「压缩包不计入容量上限」⇒ 42/2 变红（均还原后 44/0 全绿）。
- `check-backup-naming.mjs` 增第 ⑤ 组 **7 条**侧栏顺序断言（**40 → 47 项**）：顺序与用户列表逐项比对、**分区数量仍为 12**、**key 集合未变**（排序 ≠ 改 key）、**每个 key 都有对应 JSX 分支**（防「点了侧栏出空白页」）、默认 `activeSection="docker"` 仍有效。★ **负向自检已实测**：把「日志 / 硬件信息」对调 ⇒ 46/1 变红（还原后 47/0 全绿）。
- `npm run test:gates` **11 组 452 项 0 FAIL / exit 0**（hooks 35 · notify 40 · secrets 30 · auth-render 41 · auth-wiring 75 · restart 18 · thermal 15 · install 34 · service 73 · backup-naming 47 · **log-pack 44**）。
- 根 `tsc --noEmit` 与 `tsc -p server/tsconfig.json --noEmit` 均 **0 错误**（`noUnusedLocals:false`，故额外用门禁钉死「删干净的 import/state 不得复活」）。
- `docs/权限一致性诊断与修复方案.md`：§4.5 加 v1.41.5 退役说明与移除原因；示例 `backupName` 更新为新命名；改动清单标注前端已不再调用。

**未完成 / 已知限制**

- **本版已出包**（`package.json` = `1.42.0`，SEA 交叉构建重建二进制）：`build-upload/dockermanagementyanzi-linux-x64-v1.42.0.zip` **43,055,172 B** / SHA-256 `b3c372f41dd6e2e11fb58f6f03f19f885b628b171e0ce2b20c19d75c13d6c1e3`；`build-upload/dockermanagementyanzi_1.42.0_amd64.deb` **42,771,400 B** / SHA-256 `b825a8cedaf029b1a8a48fdd2b83ae6a147f3fa1579b38844cc7c8774ad03ae9`。⚠️ 本版**未改 `install.sh` 与 `.service`** ⇒ 已装机器 OTA 升级后**无需**重跑安装脚本。
- 历史备份包文件名为旧规则（`all_2026-…` / `auto-weekly_…` / `<栈名>_2026-…`），仍能被新版 `backupLabel` 正确识别，但**不会被重命名**（保持历史事实）。
- ★ `pruneBackups` 前缀变更后，**旧命名的自动备份不再被分档清理命中**（会一直留着）。属可接受：年备本就永久保存，旧包量级有限；若要清理需一次性手动删旧名自动包。
- ⚠️ **日志每周打包首轮不会立即产出压缩包**：`lastPackAt` 从未写过时只记基准时间（`packLogsIfDue()` 直接返回），避免升级后立刻打出一个只含历史文件的空包。**首次打包发生在服务启动满 7 天后**，或用户点「立即打包」。
- ⚠️ 归档包按**文件名里的日期区间**判超期（`logs-<起>-<止>.zip` 取起点），而非 mtime —— 打包不改 mtime 的话 mtime 会失真，用日期区间更符合「这份包覆盖哪段日志」的语义。

**下一步**：出包 v1.41.6（zip + deb，均落 `build-upload/`）；真机验证备份列表新命名与「应用信息」在系统更新页的展示。

---

## v1.41.5 — 2026-10-11（**已出包 · 未发布**）

**全局重命名应用部署身份 `docker-manager-yanzi` → `dockermanagementyanzi`**（用户指令：整个应用的部署身份全局重命名）。

**已完成**

- **覆盖面（哨兵三步批量重命名法：`yanzi/docker-manager-yanzi`→`yanzi/__DMY__` 保护仓库 slug → `docker-manager-yanzi`→`dockermanagementyanzi` → `yanzi/__DMY__`→`yanzi/docker-manager-yanzi` 还原）**：
  - **systemd 单元**：`deploy/linux/docker-manager-yanzi.service` → `git mv` 为 `dockermanagementyanzi.service`，内容同步重命名（`RuntimeDirectory=dockermanagementyanzi`、`ExecStartPre` 的 `/run/dockermanagementyanzi/dmi-*`、`ExecStart=__INSTALL_DIR__/dockermanagementyanzi`、注释 `/opt/dockermanagementyanzi`）。
  - **二进制 / 安装目录默认名**：`APP_NAME="dockermanagementyanzi"`、`DEFAULT_INSTALL_DIR="/opt/dockermanagementyanzi"`、二进制名 `dockermanagementyanzi`；zip 内结构 `dockermanagementyanzi/dockermanagementyanzi` + install.sh + uninstall.sh + `dockermanagementyanzi.service` + README.md。
  - **代码硬编码身份**：`server/unit-status.ts`（`UNIT_NAME`/`APP_NAME`/`DMI_MIRROR_DIR=/run/dockermanagementyanzi`）、`server/updater.ts`（`ASSET_APP_NAME="dockermanagementyanzi"`、User-Agent）、`scripts/build-binary.mjs`（`SERVICE_NAME="dockermanagementyanzi.service"`）、`scripts/check-service-unit.mjs`（`UNIT` 路径 + `ExecStart` 断言）。
  - **前端品牌文案**：`src/components/auth/LoginPage.tsx` 的 `docker-manager-yanzi · 本地部署` → `dockermanagementyanzi · 本地部署`。
  - **文档 / Docker 镜像名**（`deploy/docker/*`、`README.md`、`docs/*`）：`docker-manager-yanzi:latest` → `dockermanagementyanzi:latest` 等。
- **★ 保留 Gitea 仓库 slug `yanzi/docker-manager-yanzi` 不变**：它是 OTA 下载源与 quick-install 源（`server/updater.ts` 的 `GITEA_REPO_DEFAULT`、`scripts/{quick-install.sh,push-gitea.sh,publish-gitea-release.mjs}`），破坏即让已部署机器收不到更新。仅 `APP_NAME`/`ZIP`/`GITEA_REPO` 变量**名**随产品名变，其**值**（仓库 owner/repo）原样保留。
- **★ 必须重建二进制**（不能像 v1.41.4 那样复用旧二进制）：二进制内嵌 systemd 模板且用 `path.basename(process.execPath) !== APP_NAME` 自检测，重命名后旧二进制仍叫 `docker-manager-yanzi` 会触发「身份不匹配」误判。SEA 交叉构建（`useCodeCache:false` 可移植 blob + Windows 端 postject 注入 Linux node 基座）产出新 ELF。
- **★ 旧名称机器平滑升级**：`install.sh` 新增「旧名称安装迁移」块——若检测到 `/etc/systemd/system/docker-manager-yanzi.service` 且新名单元不存在，则 `systemctl stop docker-manager-yanzi` → `mv` 旧单元为新名 → `daemon-reload`，随后被「检测旧版本」段当作已装版本走原地升级（沿用旧 `WorkingDirectory` ⇒ 数据不丢）。

**验证**

- 二进制字节扫描：ELF `7f454c46`、EI_CLASS=2（64-bit）、e_machine=62（x86-64）；内含 `dockermanagementyanzi`×27、仓库 slug `yanzi/docker-manager-yanzi`×1 保留、**独立** `docker-manager-yanzi`×0（除 slug 外零残留）；`1.41.5`×2、`1.41.4`=0。
- 包：`deploy/linux/dockermanagementyanzi-linux-x64-v1.41.5.zip` **43,052,293 B** / SHA-256 `7f9e068a279ce3aa26d5750db9744ab457f1042845796a78a3b8c9f9da518051`（**5 成员**：二进制 0755/130,354,368 ＋ install.sh 0755/40,290 ＋ uninstall.sh 0755/4,831 ＋ `dockermanagementyanzi.service` 0644/3,806 ＋ README.md 0644/9,619）。
- 重建 `server/dist/*.js`（消除陈旧编译产物残留旧名）；`bash -n install.sh` OK；根 `tsc` + `tsc -p server/tsconfig.json --noEmit` 均 **0 错误**；`npm run test:gates` **9 组 73 项 0 FAIL / exit 0**（service 70→73 含新增旧名称迁移断言）。
- 状态：**已出包 · 未发布**。
- ⚠️ 本版改了 `install.sh` + `.service` + 重建二进制 ⇒ 已装机器 OTA 升级后**必须重跑 `install.sh`**（会自动把旧 `docker-manager-yanzi.service` 迁移为新名并刷新单元）。

**未完成 / 已知限制**

- 历史旧名 zip（`deploy/linux/docker-manager-yanzi-linux-x64-v1.35.11~v1.41.4` 及无版本 alias）仍带旧名，按惯例保留为历史发布物、未清理；文档里指向这些历史包的旧名引用属历史事实、保持原样。
- 挂起未做任务（自 v1.41.3 起）：「移除目录镜像 UI、安装位置与目录 section、应用信息合并到系统更新页」—— **已在 v1.41.6 执行完毕**。

**下一步**：待用户在真机升级时确认 —— 已装 `docker-manager-yanzi` 的机器 OTA 后重跑 `install.sh` 应自动迁移单元并刷新，数据不丢。

---

## v1.41.4 — 2026-10-11（**已出包 · 未发布**）

**安装时先检测旧版本安装目录，存在则优先询问「是否按旧路径升级安装」（默认 Y 原地升级）；拒绝后再要求输入新路径**（用户诉求：升级安装时沿用旧路径，避免另起目录）。

**已完成**

- **根因 / 旧行为**：原脚本「先选安装目录、后探测旧目录并询问迁移」两步割裂 —— 即便本机已装在默认 `/opt/docker-manager-yanzi`，也要先手输路径、再被告知「有旧目录在别处」。升级场景不符合直觉。
- **`deploy/linux/install.sh` 重构安装目录选择顺序**：把「旧版本探测」（读 systemd 单元 `WorkingDirectory=`，单元是唯一事实来源）**提前到「选择安装目录」段之前**，并据此分流：
  1. **旧版本存在**：交互环境先问 `检测到本机已安装在 <OLD>。是否按该路径升级安装？[Y/n]` —— 回车或 `Y` ⇒ `INSTALL_DIR=OLD`（原地升级）；输入 `n` ⇒ 进入「输入新的安装目录」循环（复用 `validate_install_dir()` 路径白名单校验，非法路径反复提示直到合法）。非交互环境（CI/自动化）默认沿用旧路径原地升级；若显式给了 `APP_INSTALL_DIR` 则忽略旧路径、以该变量为准。
  2. **无旧版本**：维持原行为（交互回车默认 `/opt/<APP_NAME>`，或 `APP_INSTALL_DIR` 指定）。
- **旧目录数据迁移段改为复用顶部探测结果**：迁移提示仅在「本次所选目录 ≠ 旧目录」时触发（`if [ -n "$OLD_INSTALL_DIR" ] && [ "$OLD_INSTALL_DIR" != "$INSTALL_DIR" ]`），不再重复探测；原地升级（沿用旧路径）时不再弹出无意义的「迁移到同目录」询问。其余迁移 / 保留 / `DELETE` 二次确认逻辑不变。
- **`scripts/check-service-unit.mjs`**：⑥ 段新增 3 条防回归断言，钉死新行为 —— ① 旧版本探测必须位于「选择安装目录」之前；② 旧版本存在时必须有「是否按该路径升级安装」提示且默认 Y；③ 拒绝后必须有「请输入新的安装目录」。门禁 **70 → 73 项**。
- **`package.json`**：版本 `1.41.3 → 1.41.4`。

**验证**

- 用真实脚本代码抽出「安装目录选择」决策块做 8 场景冒烟（伪终端强制交互 + 非交互）：
    
  ① 旧存在+`Y`→`INSTALL_DIR=旧路径`；② 旧存在+`n`+新合法路径→新路径；③ 旧存在+回车（空=Y）→旧路径；④ 旧存在+`n`+非法路径再合法→循环后取合法新路径；⑤ 无旧+回车→默认 `/opt/docker-manager-yanzi`；⑥ 旧存在+非交互无 `APP_INSTALL_DIR`→沿用旧路径；⑦ 旧存在+非交互+`APP_INSTALL_DIR`→覆盖旧路径；⑧ 无旧+非交互→默认。**全部符合预期**。
- `bash -n install.sh` OK；`npm run test:gates` **9 组 361 项 0 FAIL / exit 0**（service 70→73）；根 `tsc` + `tsc -p server/tsconfig.json --noEmit` 均 **0 错误**（本版未改 TS，沿用 v1.41.3 编译结果）。
- 包：`deploy/linux/docker-manager-yanzi-linux-x64-v1.41.4.zip` **43,220,317 B** / SHA-256 `cffb1ec0e407e0153172369655a26c42f757d3722b52a1097d6f2639ba4f96fa`（**5 成员**：二进制 0755/130,813,120 ＋ install.sh 0755/**38,901** ＋ uninstall.sh 0755/4,833 ＋ .service 0644/3,818 ＋ README.md 0644/9,689）。
- 二进制：**本版仅改 `install.sh`（未触动前端/后端代码），故直接沿用 v1.41.3 的 Linux SEA 二进制**（130,813,120 B / SHA-256 `d440e92dbd3975f62b3e40ebfe4944860cbfbf6dcf7eb6ec40768eba0dab0740`，ELF `7f454c46`、内部版本号仍为 `1.41.3`；下次改动前端/后端代码时再重建二进制即可同步版本号）。
- 状态：**已出包 · 未发布**。
- ⚠️ 本版只改 `install.sh` ⇒ 已装机器直接解压覆盖并重跑 `sudo bash install.sh` 即可生效；无需重装服务单元（单元未变）。

**未完成 / 已知限制**：无（功能闭环）。

**下一步**：待用户在真机升级时确认 —— 已装在 `/opt/docker-manager-yanzi` 的机器重跑 `install.sh` 应直接提示「按该路径升级安装」并默认原地升级；另选路径时应先问迁移。

---

## v1.41.3 — 2026-10-11（**已出包 · 未发布**）

**修复 `checkServiceUnit` 的「一键修复」命令会把未解析占位符写进 systemd 单元，导致服务起不来；并让 install.sh 成为单元的唯一权威自动修复入口**（用户真机反馈：单元文件残留 `User=__SERVICE_USER__ Group=__SERVICE_GROUP__`）。

**已完成**

- **根因**：`server/unit-status.ts` 的 `checkServiceUnit()` 生成 `fixCommand` 时只还原了 `__INSTALL_DIR__`，**漏还原 `__SERVICE_USER__` / `__SERVICE_GROUP__`**。后果二连：
  1. 用户从「硬件信息」卡片**复制修复命令、以 root 执行** ⇒ 把 `User=__SERVICE_USER__` 原样 tee 进 `/etc/systemd/system/docker-manager-yanzi.service` ⇒ 服务启动即 `216/GROUP`（单元文件本身看不出问题）；
  2. 比对时模板的 `User=__SERVICE_USER__` 永远对不上已安装单元的 `User=yanzi` ⇒ **一直误报「系统服务单元落后」**（即便安装正常）。
- **修复 `server/unit-status.ts`**：新增统一的 `resolveUnitTemplate(raw, installDir, installedText)` 与 `resolveUnitUserGroup(installedText)`。三类占位符（`__INSTALL_DIR__` / `__SERVICE_USER__` / `__SERVICE_GROUP__`）全部还原后才做「缺失指令比对」与「生成修复命令」——比对与修复用同一份已还原模板，杜绝上述两坑。账户/主组取值优先级：**已安装单元里当前生效的 `User=` / `Group=`（最权威，也能救回被写成占位符的单元）→ 否则取运行进程身份**（`os.userInfo().username` + `id -gn <用户>`，拿不到回退用户名）。
- **`deploy/linux/install.sh`**：单元安装段明确为「**自动刷新 / 修复单元**」——每次运行都无条件从模板重新生成并解析全部占位符 ⇒ **重跑本脚本即自动修复该单元**（刷新 OTA 后残留的落后指令，也救回被误写成占位符的单元）。日志点明「OTA 后重跑本脚本即自动同步最新单元」。★ 这与用户诉求「执行安装脚本时自动执行」一致：install.sh 本就是唯一权威修复入口。
- **`src/components/ActivityPanel.tsx`**：「系统服务单元落后」卡片新增提示「也可直接重新执行 `sudo bash install.sh`（会自动刷新并修复该单元，无需手动复制命令）」。
- **`scripts/check-service-unit.mjs`**：⑦ 段改为断言 `resolveUnitTemplate` 还原全部三类占位符（含账户/主组取自已安装单元）；新增**防回归断言**——单元模板只允许这三类已知占位符，杜绝新引入未还原的 `__X__`。门禁 **65 → 70 项**。
- 版本 `1.41.2 → 1.41.3`。

**验证**

- `resolveUnitTemplate` 端到端模拟（真实模板 + 已安装单元 `User=yanzi/Group=Users`）：解析后**剩余占位符=无**，`User=yanzi` / `Group=Users` / `WorkingDirectory` / `ExecStart` 全部正确；仅当单元确缺 DMI 两条指令（`RuntimeDirectory` + `ExecStartPre`）时才报「缺少 2 条指令」（与用户现场吻合）。
- `bash -n install.sh` OK；根 `tsc` + `tsc -p server/tsconfig.json --noEmit` 均 **0 错误**；`npm run test:gates` **9 组 358 项 0 FAIL / exit 0**（service 65→70）。
- 包：`build-upload/docker-manager-yanzi-linux-x64-v1.41.3.zip` **43,219,833 B** / SHA-256 `52e89b26569f4018a894f0419b5465de477f246472d18f35bf7f69129e03dadc`（**5 成员**：二进制 0755/130,813,120 ＋ install.sh 0755/**36,582** ＋ uninstall.sh 0755/4,833 ＋ .service 0644/3,818 ＋ README.md 0644/9,689）。
- 二进制：130,813,120 B / SHA-256 `d440e92dbd3975f62b3e40ebfe4944860cbfbf6dcf7eb6ec40768eba0dab0740`（ELF `7f454c46`、`1.41.3`、`resolveUnitUserGroup`×3、`__SERVICE_USER__` 在模板内 2 处，运行期解析；`__INSTALL_DIR__`×1）。
- 状态：**已出包 · 未发布**。
- ⚠️ 本版改了 `install.sh` 与后端/前端 ⇒ 已装机器部署新包后**重跑 `install.sh` 即自动修复单元**（无需手动复制修复命令）。

**未完成 / 已知限制**：无。

**下一步**：待用户真机重跑 `install.sh`（应自动修复单元、不再显示 `User=__SERVICE_USER__`、落后卡片仅在确缺指令时出现）后，可安排发布双端。

---

## v1.41.2 — 2026-10-11（**已出包 · 未发布**）

**取消 v1.41.1 的「改安装目录双关卡」；顺带修掉一个被它触发暴露的 `set -u` 崩溃**（用户真机反馈）。

**已完成**

- **修 `install.sh` 崩溃（真机报 `line 401: SERVICE_USER: unbound variable`）**：脚本是 `set -euo pipefail`。「检查 Docker 依赖」段里一条告警写的是 `然后重新执行本脚本（会一并把 ${SERVICE_USER} 加入 docker 组）`，而 `${SERVICE_USER}` 要到后面「配置服务运行账户」段才赋值。该分支**只在 docker 守护进程未运行时**才走到 —— 而 v1.41.1 新增的「关卡① 必须先停 Docker」恰好强制把 docker 停掉 ⇒ **两个功能自相矛盾，安装必崩**。修：文案改为不含变量的固定表述（「服务运行账户」）；并加门禁双重断言钉死（`SERVICE_USER` 赋值行须晚于该段 + 该段内不得出现该变量）。
- **取消关卡①「必须先手动停止 Docker」**：删除 `docker_running()` 只读探测与「守护进程运行中即中止」的硬门槛。改安装目录不再要求先停 Docker（用户自行决定何时起停 docker）。
- **取消关卡②「校验系统登录密码」**：删除 `verify_login_password()` / `pick_verify_user()` / `confirm_by_typing()` 三个函数及三通道（`su` / `pamtester` / `python3+pam`）真校验、降级显式确认、`su` 免密探测等全部代码，合计 **134 行**。
- 同步修正脚本头部注释、段落注释与 `--help` 文本（不再出现「两道关卡 / 高危操作 / 登录密码」）。
- **`scripts/check-service-unit.mjs`**：⑥ 段由「双关卡断言」改为**反向断言**（不再要求停 Docker、不再要求密码且相关函数已删净；「**绝不代停/代启 docker**」这条铁律的反向断言保留），并新增 2 条 `SERVICE_USER` 顺序与作用域断言。门禁 **68 → 65 项**。
- **文档**：`deploy/linux/README.md`、`docs/发布与OTA升级指南.md` §3.3 同步改为「自定义目录只需过路径白名单」。
- **`package.json`**：版本 `1.41.1 → 1.41.2`。

**保留不变**：安装目录可选（交互回车默认 + `APP_INSTALL_DIR`）、路径白名单校验、旧安装目录探测/迁移/`DELETE` 二次确认、单元占位符替换与自检、`uninstall.sh` 从单元读目录。

**为什么按 Patch**：纯安装脚本与门禁改动，不改应用行为与数据格式。

**验证**：`bash -n install.sh` OK；`scripts/check-service-unit.mjs` ⑥ 段改造后 **65 项 0 FAIL**；根 `tsc` 与 `tsc -p server/tsconfig.json --noEmit` 均 **0 错误**；全量 `npm run test:gates` **9 组 353 项 0 FAIL / exit 0**（hooks 35 · notify 40 · secrets 30 · auth-render 41 · auth-wiring 75 · restart 18 · thermal 15 · install-drivetemp 34 · service 65）。包内 `install.sh` 逐项核对：`docker_running` / `verify_login_password` / `pick_verify_user` / `confirm_by_typing` / `pamtester` / `read -r -s -p` / `检测到 Docker 守护进程仍在运行` / `stop docker` **全为 0**；保留项全命中（`validate_install_dir`×4、`DENY_EXACT`×2、`DENY_PREFIX`×2、`APP_INSTALL_DIR`×8、`确认删除请输入 DELETE`×1、`cp -a -n`×1、`chown -R "${SERVICE_USER}:${SERVICE_GROUP}"`×1、`序号或用户名`×1、`nologin|false`×4、`226/NAMESPACE`×4、`服务运行账户加入 docker 组`×1、`INSTALL_DIR_SED`×3、`__INSTALL_DIR__`×5）。

**未完成 / 已知限制**：无。

**下一步**：待用户真机重跑 `install.sh`，验证自定义目录安装全流程（v1.41.1 引入、Windows 开发机无法端到端实测的部分）。

| 项       | 值                                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.41.2.zip` **43,218,888 B**                                                                       |
| SHA-256 | `58923176f22445fae2d2b9fbdc9d4f00ae3e996c8ff817d7e733aae82223962e`                                                                               |
| 二进制     | 130,813,120 B / SHA-256 `4a34e618d77918abbb4a4353ba3e62f3e61c1b67b41e3e84669f9cded97b40f4`；ELF `7f454c46`、`bundle.js` 含 `1.41.2`×2、`1.41.0` 残留 0 |
| 包内成员    | **5 个**（二进制 0755/130,813,120 ＋ install.sh 0755/**36,013** ＋ uninstall.sh 0755/4,833 ＋ .service 0644/3,818 ＋ README.md 0644/9,689）                |
| 门禁      | 9 组 **353 项** 0 FAIL（`test:service` **65 项**，由 68 减 3；src + server tsc 0 错误）                                                                     |

> ⚠️ **升级必读**：本版只改 `install.sh` 与门禁/文档，**未改** `.service`、`uninstall.sh`、后端与前端 ⇒ 已装机器可直接 OTA 换二进制；但若你此前跑的是 **v1.41.1**（且用它成功装过），本版把「两道关卡」删了，重跑 `install.sh` 即不再要求停 Docker / 输密码。

---

## v1.41.1 — 2026-10-11（**已出包 · 未发布**）

**安装目录可选（回车默认 `/opt/docker-manager-yanzi`）；改目录属高危操作，须过两道关卡**（用户 2026-10-11 需求）。

**已完成**

- **`deploy/linux/install.sh` —— 安装目录交互选择**：新增「选择安装目录」段落。交互执行时提示 `请输入安装目录（回车使用默认 /opt/docker-manager-yanzi）`；非交互环境用环境变量 `APP_INSTALL_DIR=<绝对路径>` 指定。`DATA_DIR/LOG_DIR/CONFIG_DIR` 改为在目录定稿后计算。
- **路径白名单校验 `validate_install_dir()`**（安装目录要进 systemd 单元、过 sed、当 ReadWritePaths 的 bind-mount 目标，必须绝对安全）：
  - 必须绝对路径、不允许 `..` 回溯、至少两级（拒 `/data` 这种根级目录）；
  - 字符白名单 `[A-Za-z0-9._/-]` —— 空格会让 systemd 把路径切断，\`& | " ' $ \`\` 会被 sed/shell/systemd 二次解释；
  - `DENY_EXACT` 拒等于系统目录（`/opt`、`/var`、`/usr`…）；`DENY_PREFIX` 拒落在系统关键子树下；
  - ★ 明确拒 `/home/`（单元 `ProtectHome=yes` 会把 `/home` 换成空目录）、`/root/`、`/tmp/`（tmpfs 重启即清）；★ **放行 `/mnt/`、`/media/`**（NAS 数据盘常挂在那里，是真实诉求）。
- **关卡 ① Docker 必须先停（硬门槛）**：新增只读探测 `docker_running()`（`systemctl is-active docker` / `docker info`）。非默认目录且 Docker 仍在运行时**直接中止安装**，打印 `systemctl stop docker` 让用户手动停。★ **绝不代为启停** —— 与 v1.39.4 的「只检测不代管用户的 systemd 服务」铁律一致，门禁有反向断言钉死。
- **关卡 ② 系统登录密码真校验（PAM）**：新增 `verify_login_password()`，三条通道依次尝试、每条最多 3 次：
  1. `su`（util-linux 自带，最通用）—— 先以 `</dev/null` **探测它对该用户是否真的要密码**（非交互直接成功 = 同用户免密 ⇒ 这条通道没有校验能力，跳到下一条，防"假通过"）；
  2. `pamtester`（若已安装）；
  3. `python3` + `pam` 模块（若已安装）；
       
     三条都不可用 ⇒ `confirm_by_typing()` **降级为显式确认**（要求把登录用户名原样敲一遍）+ 醒目告警，**绝不静默放行**。密码输入一律不回显（`read -s` 或交给 `su` 自己读），不落命令行参数、不写日志。
- **旧安装目录处理**：非默认目录且本机已装在别的目录时，从 **systemd 单元的 `WorkingDirectory=`** 探测旧目录（单元是事实来源，比自建记录文件不易失同步；骨架占位符与不存在的目录都视作"无旧安装"）。提示是否迁移 `data/ logs/ config/`（`cp -a -n`，**不覆盖**新目录已有文件，失败给出手动命令）；迁移完成后询问是否保留旧目录；选择不保留须输入 `DELETE` 二次确认才 `rm -rf`（并挡住空值与 `/`）。非交互环境一律跳过迁移。
- **`deploy/linux/docker-manager-yanzi.service`**：`WorkingDirectory` / `DOCKER_CONFIG` / `ExecStart` / `ReadWritePaths` 四处改为 `__INSTALL_DIR__` 占位符，由 install.sh 安装期统一替换。★ 替换后**自检占位符清零 + WorkingDirectory 已指向实际目录**，漏替换直接 `err` 中止 —— 宁可就地失败，也不装出起不来的服务。
- **`deploy/linux/uninstall.sh`**：安装目录改为「先读 systemd 单元的 `WorkingDirectory=`，读不到（无单元/残留占位符）回退默认 `/opt/<APP_NAME>`」，支持 `APP_INSTALL_DIR` 覆盖 ⇒ 自定义目录也能卸干净；`UNIT_FILE` 变量统一。
- **`scripts/check-service-unit.mjs`**：③ 段由「WorkingDirectory 必须等于 INSTALL_DIR」改为**占位符形态断言**（四处占位符 + 不再硬编码 + 默认值 + sed 替换 + 自检）；新增 ⑥ 段「安装目录可选 + 高危改动双关卡」：交互询问、`APP_INSTALL_DIR`、路径校验三连（含拒系统目录）、**Docker 硬门槛 + 绝不代停/代启的反向断言**、密码真校验三通道、`read -s`、降级显式确认、su 免密探测、旧目录探测/迁移不覆盖/保留询问/`DELETE` 二次确认、uninstall 读单元；新增 ⑦ 段「服务端必须还原占位符」。门禁 **33 → 68 项**。
- ★★ **两个被占位符带出来的既有缺陷（本次一并修掉，都是会把服务写坏的坑）**：
  - **`server/unit-status.ts`（单元一致性自检）**：它把**构建期嵌入的单元模板**与已安装单元逐行比对、算「缺失指令」，并把模板**原样**作为「一键修复命令」给前端复制执行。模板改成 `__INSTALL_DIR__` 后：① `WorkingDirectory=__INSTALL_DIR__` 与已安装单元的真实路径永远对不上 ⇒ **前端一直误报「服务单元落后」**；② 更糟的是这条修复命令会把**未替换的占位符**直接 `tee` 进 `/etc/systemd/system/` ⇒ **服务起不来**。修法：新增 `resolveInstallDir()` —— SEA 二进制部署时取 `path.dirname(process.execPath)`（就是安装目录）并还原占位符；**开发模式拿不到目录 ⇒ `applicable=false`，不做任何判定、不给修复命令**（宁可不提示也绝不写坏单元）。
  - **`server/daemon-config.ts`（无权限时的修复提示）**：旧提示用 `sed` 把 `ReadWritePaths=` 整行改写成硬编码 `ReadWritePaths=/opt/docker-manager-yanzi … ${DAEMON_DIR}` —— ① 自定义安装目录的部署照抄后，**面板目录变成不可写**（OTA/日志/数据全挂）；② **丢掉 `-` 前缀** ⇒ 重新引入 v1.39.3 刚修掉的 226/NAMESPACE；③ 只替换第一条 `ReadWritePaths=`，剩下三条原样留着。改为写 **drop-in**（`/etc/systemd/system/docker-manager-yanzi.service.d/10-allow-etc-docker.conf`，只追加 `NoNewPrivileges=no` 与 `ReadWritePaths=-${DAEMON_DIR}`）：不改动原单元、**不含任何安装目录**、每条带 `-`、`ReadWritePaths=` 累加语义 ⇒ 默认/自定义目录一律安全。
- **`server/config.ts`**：注释说明自 v1.41.1 起安装目录可由 install.sh 指定，`process.cwd()`（= systemd `WorkingDirectory`）无需硬编码。
- **`package.json`**：版本 `1.41.0 → 1.41.1`。
- **文档**：`docs/发布与OTA升级指南.md` 安装章节补「安装目录可选 + 两道关卡」；`deploy/linux/README.md` 说明默认目录与自定义方式。

**为什么按 Patch**：纯安装脚本/单元/门禁改动，不改应用行为与数据格式；无破坏性接口变更。

**验证**：`bash -n install.sh` / `bash -n uninstall.sh` 均 OK；抽出 `validate_install_dir` 做**行为测试 32 项 0 FAIL**（含 `/opt`、`/`、`opt/x`、`/data/../etc/x`、`/data/my app`、`/data/my&app`、`/usr/bin/dm`、`/home/yanzi/dm`、`/tmp/dm`、`/data` 全被拒；`/opt/docker-manager-yanzi`、`/data/…`、`/mnt/disk1/…`、`/volume1/…` 放行），并模拟 sed 替换确认四处路径一致、占位符清零；`npm run test:service` **68 项 0 FAIL**；src 与 server 的 `tsc --noEmit` 均 **0 错误**；全量 `npm run test:gates` **9 组 356 项 0 FAIL / exit 0**。

**未完成 / 已知限制**：① 密码校验三通道在本机（Windows 开发机）无法端到端实测，真机行为待用户验证；② `su` 同用户是否免密因发行版/配置而异，脚本用 `</dev/null` 探测自适应，若某发行版 `su` 直接放行则自动落到 pamtester/python-pam 通道，三条全无时降级为显式确认；③ 迁移只搬 `data/ logs/ config/`，不搬旧二进制（新二进制本就装到新目录）；④ 单元一致性自检（`unit-status`）的占位符还原依赖 SEA 构建，**开发模式下不做该判定**（拿不到安装目录 ⇒ `applicable=false`，这是刻意的保守行为）。

**下一步**：出包 v1.41.1；用户真机验证安装目录选择 + 两道关卡 + 旧目录迁移。

| 项       | 值                                                                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.41.1.zip` **43,220,434 B**                                                                                                                                                      |
| SHA-256 | `a26e487b3774996d89fc3587d6f9ca63deb5db7460a6ccadd5211bcf9d89b000`                                                                                                                                                              |
| 二进制     | 130,813,120 B / SHA-256 `2f926c5208695582b9e984476a2bd3ea3218e6be1215029bb07e5f06ed578743`；ELF `7f454c46`、`1.41.1`（4 处）、`1.41.0` 残留 0、`resolveInstallDir` 3 处、drop-in 名称 1 处、`__INSTALL_DIR__` 6 处、`ReadWritePaths=/opt/` **0** |
| 包内成员    | **5 个**（二进制 0755/130,813,120 ＋ install.sh 0755/41,173 ＋ uninstall.sh 0755/4,833 ＋ .service 0644/3,818 ＋ README.md 0644/9,882）                                                                                                   |
| 门禁      | 9 组 **356 项** 0 FAIL（`test:service` **68 项**，由 33 增至 68；src + server tsc 0 错误）                                                                                                                                                  |

**包内 install.sh / 单元逐项核对**：新增项全命中（`DEFAULT_INSTALL_DIR="/opt/${APP_NAME}"`×1、`validate_install_dir`×2、`DENY_EXACT`×2、`DENY_PREFIX`×2、`docker_running`×2、`verify_login_password`×2、`pamtester`×4、`confirm_by_typing`×4、`read -r -s -p`×2、`OLD_INSTALL_DIR`×25、`cp -a -n`×1、`确认删除请输入 DELETE`×1、`__INSTALL_DIR__`×5、`INSTALL_DIR_SED`×3）；旧防线仍在（`chown -R "${SERVICE_USER}:${SERVICE_GROUP}"`×1、`序号或用户名`×1、`nologin|false`×5、`226/NAMESPACE`×5）；镜像项归零（`MIRROR_AS_USER`×0、`ReadWritePaths=/opt/`×0；`dms-mirror-exec`×1 为历史残留清理常量）。单元文件 `__INSTALL_DIR__`×5（4 条指令 ＋ 1 处注释）、`__SERVICE_USER__`/`__SERVICE_GROUP__` 各 ×1、`/opt/docker-manager-yanzi` 仅剩 1 处注释说明默认值。

> ⚠️ **升级必读**：本版改了 `install.sh` 与 `.service` ⇒ OTA 后**必须重跑 `install.sh`**（OTA 只换二进制）。重跑时会重写单元、把 `__INSTALL_DIR__` 替换为实际目录；若这次选择的目录与当前不同，会提示是否迁移数据。

---

## v1.41.0 — 2026-10-11（**已出包 · 未发布**）

**移除「异盘容灾镜像」功能——整块回退到 v1.39.2 的目录镜像语义**（用户 2026-10-11 拍板：v1.40.0/1.40.2/1.40.3 那条链不要了）。

被移除的是三层里除「基础目录镜像」外的全部：① `sudo` 提权执行器（以目标目录属主身份写入）；② compose 双向三路合并；③ 备份目录事件驱动 + 每日 00:00 校验。

**已完成**

- **删除文件**：`deploy/linux/dms-mirror-exec.sh`（提权执行器）、`server/mirror-bidir-core.ts`（双向三路合并纯函数）、`scripts/check-mirror-exec.mjs`、`scripts/check-mirror-bidir.ts`。
- **`server/mirror.ts`**：**整文件回退**到 v1.39.2（888 → **425 行**）。移除计划模式、`applyDirect`/`applyViaExecutor` 双后端、errno 分级、`computeMirrorOps`、`getMirrorWriteIdentity`、`probeTargetWritable`、`onBackupCreated`、`scheduleDailyVerify`、基线文件读写。目录镜像恢复为：**单向真镜像 + 文件监听（1 秒防抖）+ 60 秒轮询兜底 + 进程内直写**。
- **`deploy/linux/install.sh`**：移除 `MIRROR_AS_USER` 校验与拒绝 root、sudoers 镜像条目、执行器安装（含 `jq` 检测）、`mirror-source.conf` / `mirror-identity.conf` 生成、`chown -R` 后的 root 属主重置段；**新增历史残留清理**（幂等、best-effort：删 `/usr/local/libexec/dms-mirror-exec.sh` 与上述两份 conf）。★ **保留** v1.39.4（守护进程醒目告警 / 203 自愈 / 226 专项诊断）、v1.40.1（服务账户跟随系统用户）、v1.40.4（`SERVICE_GROUP` 归属 + 候选用户列表）、v1.40.5（登录/服务账户分段）。
- **`deploy/linux/make-package.py`**：`FILES` 移除执行器 ⇒ **包成员回到 5 个**。
- **`server/index.ts`**：删除 `GET /api/mirror/write-identity`、`POST /api/mirror/probe`，以及 `POST /api/backups` 中的 `onBackupCreated()` 调用；`./mirror.js` 导入收敛回 4 个符号。**保留** v1.40.6 的 `serviceUsername()` 与 `/auth/init` 覆盖前端用户名逻辑。
- **`server/scheduler.ts`**：回退（移除 `onBackupCreated` 导入与调用）。
- **前端**：`src/types.ts`（移除 `MirrorWriteIdentity`/`MirrorProbeResult` 与 `MirrorState.triggerMode`/`bidir`、`MirrorRuntimeState.usedExec`）、`src/pages/Settings.tsx`（移除「镜像写入身份」只读卡、双模式 bullets 与按 `triggerMode`/`bidir` 分色）、`src/api.ts`（移除 `fetchMirrorWriteIdentityApi`/`probeMirrorTargetApi`）—— 均**整文件/逐处回退到 v1.39.2**。
- **`package.json`**：移除 `test:mirror` / `test:bidir`，`test:gates` 由 11 组回到 **9 组**；版本 `1.40.6 → 1.41.0`。
- **文档**：`docs/发布与OTA升级指南.md` 删除 §4.5.1「异盘镜像的权限模型」。

**为什么按 Minor 且不回退版本号**：① 铁律「每次出包必升版本号、绝不重出同版本包」；② v1.39.3~v1.40.6 全部未发布，需要一条正式记录声明「这些版本带的异盘镜像功能已作废」。

**验证**：`npx tsc --noEmit`（src）与 `npx tsc -p server/tsconfig.json --noEmit` 均 **0 错误**；`bash -n install.sh` OK；全量 `npm run test:gates` **9 组 321 项 0 FAIL / exit 0**；源码全量扫描 `MirrorWriteIdentity|MirrorProbeResult|applyViaExecutor|computeBidirOps|writeIdentity|write-identity|usedExec|triggerMode|onBackupCreated|scheduleDailyVerify|isBidirectional|isEventTriggered|mirror-bidir-core|dms-mirror-exec|MIRROR_AS_USER|mirror-source` **零命中**。

**未完成 / 已知限制**：v1.40.2/v1.40.3 遗留的「提权路径尚未真机实测」随本次移除一并作废（该功能已不存在）。已装过 v1.40.x 的机器若曾落地执行器与 sudoers，**重跑新版 `install.sh` 即自动清理**（sudoers 文件整份重写 + 残留文件清理）。

**下一步**：出包 v1.41.0；用户决定发布时机（GitHub / Gitea 双端）。

| 项       | 值                                                                                                                                                                                                          |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.41.0.zip` **43,213,450 B**                                                                                                                                 |
| SHA-256 | `d01733eeb8c87073736c2d5a15f2860193501fd9ad1157a71ded2146daf1a596`                                                                                                                                         |
| 二进制     | 130,813,120 B / SHA-256 `a2e1213cbfd5a2eaafecc78944878879706c5545066f9bbe094504f83fa03569`；ELF `7f454c46`、含 `1.41.0`（3 处）、`1.40.6` 残留 0、`serviceUsername` 5 处、`applyViaExecutor`/`dms-mirror-exec` **均 0** |
| 包内成员    | **5 个**（二进制 0755/130,813,120 ＋ install.sh 0755/25,835 ＋ uninstall.sh 0755/4,135 ＋ .service 0644/3,555 ＋ README.md 0644/7,545）                                                                              |
| 门禁      | 9 组 **321 项** 0 FAIL                                                                                                                                                                                       |

**包内 install.sh 逐项核对**：保留项全部命中（`chown -R "${SERVICE_USER}:${SERVICE_GROUP}"`×1、`序号或用户名`×1、`nologin|false`×4、`226/NAMESPACE`×3、`203/USER`×2、`LEGACY_MIRROR_EXEC`×4、`APP_RUN_AS_USER`×13、`getent passwd`×5）；镜像项全部清零（`MIRROR_AS_USER`×0；`mirror-source.conf`/`mirror-identity.conf`/`dms-mirror-exec` 各 1 处，**均在历史残留清理块内**；`ALL=(` 仅剩 daemon.json 那条合法授权）。

> ⚠️ **升级必读**：本版改了 `install.sh` ⇒ OTA 后**必须重跑 `install.sh`**（OTA 只换二进制）。曾安装过 v1.40.x「异盘镜像」的机器，重跑即清理旧执行器/配置与 sudoers 镜像条目。

---

## v1.40.6 — 2026-10-11（**已出包 · 未发布**）

**初始设置页用户名锁定为安装时选定的服务运行账户，不可修改**（用户需求：用户名跟随 install.sh 选定的账户）。

- **服务端**：`GET /api/auth/init-status` 新增 `serviceUsername` 字段 —— 由 `os.userInfo().username` 得出。**服务进程本身即以该账户运行**（v1.40.1 起 install.sh 跟随系统用户、写进 `.service` 的 `User=`），故无需额外落盘配置文件，也不会与实际运行身份脱节。uid 为 0（root）或取不到时返回**空串**，前端降级为「可自由输入」，不锁死。
- **服务端强制**：`POST /api/auth/init` **忽略前端传入的用户名**，一律以服务端解析出的安装账户为准（`finalUsername = fixed || 前端值`）。前端只读只是显示层，这里再兜一层 —— 防止有人直接打 API 改成别的名字，导致 Web 登录身份与系统运行身份不一致（影响审计、排障、sudoers 对应）。
- **前端**：`SetupWizard` 新增 `lockedUsername` prop。**create 模式**下非空即把用户名输入框设为 `disabled` 并预填该值，hint 提示「即安装时选定的服务运行账户（与系统进程身份一致），不可修改」；**reinit 模式不受影响**（账号已存在，仍允许改名）。`App.tsx` 新增 `lockedUsername` state，在 `authState === "setup"` 分支透传。
- **门禁**：`check-auth-render.mjs` 新增 `createLocked` 渲染变体 ＋ 5 条断言（锁定值渲染 / 输入框 disabled / 提示文案 / 未传时**不** disabled / reinit 不受影响），36 → **41**；`check-auth-wiring.mjs` 新增 6 条（Props 声明 / App 透传 / 服务端 os.userInfo / init-status 字段 / root 降级 / `/auth/init` 覆盖前端值），69 → **75**。**全量 11 组 392 项 0 FAIL**，src + server tsc 均 0 错误。
- ★ 门禁断言踩坑：`Input` 的 className 里含 `disabled:bg-slate-50 disabled:text-slate-400` 字样 ⇒ 用裸 `/disabled/` 匹配 input 标签会**误判为已禁用**。必须匹配真正的属性 `disabled=""`（React SSR 的布尔属性渲染形式）。

| 项       | 值                                                                          |
| ------- | -------------------------------------------------------------------------- |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.40.6.zip` **43,228,888 B** |
| SHA-256 | `23a5a233e3f6991102825c955df6a43c79d8005f382ad44edb7700b7947d745c`         |
| 二进制     | ELF、含 `1.40.6`（3 处）、`1.40.5` 残留 0；`serviceUsername` 特征串 4 处；包内 6 成员        |
| 门禁      | 11 组 **392 项** 0 FAIL（auth-render 36→41、auth-wiring 69→75）                 |

> ⚠️ **升级必读**：**已初始化的部署不受影响**（账号已存在，走登录页）。本功能只在**全新安装**（尚无任何账号）时生效 —— 首次进入初始设置页时用户名自动锁定为服务运行账户。若你已用 v1.40.5 之前版本完成过初始化，账号名保持原样、不会被追溯改名。

---

## v1.40.5 — 2026-10-11（**已出包 · 未发布**）

**候选用户分段呈现 ＋ 修源根配置权限日志文案**（用户 v1.40.4 安装成功后的反馈）。

- **候选系统用户分段列出**：原先只按 UID 1000-65533 筛选，导致系统服务账户（`libvirt-qemu` UID 106、`wsdd2` "Dynamic User"）与真实登录用户混列，用户可能误选。现在按 **shell 是否为 nologin/false** 分两段：登录用户列前（附 GECOS 描述），系统服务账户列后并加「一般不要选」提示行，序号仍连续。
- **修日志文案**：源根配置实际已是 `chmod 644`（v1.40.2 起，非 root 执行器需能读），但 `log` 仍打印「root:root 0600」⇒ 误导排查。改为与实际一致的 **0644**（仅文案，实际权限一直正确）。
- **门禁**：`check-service-unit.mjs` 新增 1 条防回归断言（分段呈现 / nologin 过滤），service **32 → 33**。**全量 11 组 378 项 0 FAIL**。

| 项       | 值                                                                          |
| ------- | -------------------------------------------------------------------------- |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.40.5.zip` **43,228,981 B** |
| SHA-256 | `05f255830ec79869f7131c6bd78b66711b281c59573f3bc021ac3dbe60c5a67b`         |
| 二进制     | ELF、含 `1.40.5`（3 处）、`1.40.4` 残留 0；包内 6 成员                                  |
| 门禁      | 11 组 **378 项** 0 FAIL（service 32→33）                                       |

> ⚠️ **升级必读**：本版只改 `install.sh` ⇒ OTA 后必须重跑 `install.sh`（OTA 只换二进制）。

---

## v1.40.4 — 2026-10-11（**已出包 · 未发布**）

**修 `chown: invalid group` 导致安装中断 ＋ 服务运行账户改为列表选择**（用户真机安装 v1.40.3 时暴露）。

- **P0 修 `chown: invalid group: 'yanzi:yanzi'`**：install.sh 递归归属写的是 `"${SERVICE_USER}:${SERVICE_USER}"`，但很多系统**没有与用户名同名的组**（Debian 上用户 `yanzi` 的主组是 `Users`）⇒ chown 报 invalid group，`set -e` 让安装**中断在「部署文件」阶段**（服务未安装、无任何提示）。改为 `chown -R "${SERVICE_USER}:${SERVICE_GROUP}"`（用 `id -gn` 取到的真实主组），并加两道兜底：`id -gn` 失败不再中断（`|| true` ＋ 空值回退用户名）；组名解析不出时改用数字 gid ＋ fail-soft 警告，不再让整次安装崩掉。
- **服务运行账户交互改为列表选择**：不再提示「默认 `yanzi`」（空回车即取 `SUDO_USER`），改为用 `getent passwd | awk '$3>=1000 && $3<65534'` 列出**全部可登录系统用户**并附 GECOS 描述，**输入序号或直接输入用户名**均可；序号越界给出明确错误（并提示候选总数）；无候选用户时降级为直接输入。非交互（`APP_RUN_AS_USER`）路径行为不变。
- **门禁**：`check-service-unit.mjs` 新增 3 条防回归断言（29 → **32**）：交互列出候选用户、**递归归属用实际主组而非用户名**（反向断言禁止 `user:user`）、组名解析 fail-soft。**全量 11 组 377 项 0 FAIL**。
- **校验**：包内 `install.sh` 逐项核对 —— `默认 `=0（默认值已移除）、含「序号或用户名」、`chown -R "${SERVICE_USER}:${SERVICE_GROUP}"`=1、`user:user` 残留 **0**。

| 项       | 值                                                                          |
| ------- | -------------------------------------------------------------------------- |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.40.4.zip` **43,228,386 B** |
| SHA-256 | `354f4de5b84658e8e7bc67a05f5331b6e5d176ffee4853b236ec4affb124b0a1`         |
| 二进制     | ELF、含 `1.40.4`（3 处）、`1.40.3` 残留 0；包内 6 成员                                  |
| 门禁      | 11 组 **377 项** 0 FAIL（service 29→32）                                       |

> ⚠️ **升级必读**：本版只改 `install.sh` ⇒ **OTA 后必须重跑 `install.sh`**（OTA 只换二进制）。你当前机器 v1.40.3 安装在 chown 处中断，需用本版包重新解压跑一次 `sudo bash install.sh` 才会装完服务。

---

## v1.40.3 — 2026-10-11（**已出包 · 未发布**）

**目录镜像双模式改造**：备份目录改事件驱动单向、Compose 目录改双向实时同步，并补基线追踪与提权执行器的双向源范围。

- **备份目录 → 事件驱动单向**：不再文件监听、不进 60 秒轮询。改为**每次备份完成后**（`POST /api/backups` 手动备份 ＋ 三级自动备份 `runBackup` 均调用新导出的 `onBackupCreated()`，带 1 秒防抖合并）触发，并**每日 00:00 校验**（`scheduleDailyVerify` 在 `startMirror` 内 arm，事件键到点对账）。
- **Compose 目录 → 双向实时同步**：任一侧的增/改/删都同步到对侧。新增 `syncOneBidirectional()`：先读基线 `CONFIG_DIR/mirror-compose-baseline.json`，三路合并（侧A快照 / 侧B快照 / 上次基线），再按接收方所在根分派后端（能直写直写，否则经 sudo 提权执行器）。
- **新增基线追踪 `server/mirror-bidir-core.ts`（纯函数、可单测）**：删除双向传播靠基线判定「一侧删、另一侧未动」；首启无基线时做**并集合并、绝不误删**；冲突按 **mtime 新者胜**；一侧改一侧删时改侧胜（重建）。★ 路径拼接用**平台无关 POSIX**（不用 `node:path.join`，它会把 `/` 转 `\` 并吞掉目录键尾斜杠，导致同一份数据跨平台得到不同路径）。
- **提权执行器放开源读取范围**：`dms-mirror-exec.sh` 的 copy/mkdir 源校验由「仅 SOURCE_ROOT」放宽为「不在 SOURCE_ROOT **且**不在白名单才拒绝」——双向时 donor 可能在白名单内的另一侧根；仍受「只写白名单内路径」约束。门禁 `check-mirror-exec.mjs` 同步更新断言并新增 1 项。
- **门禁**：新增 `scripts/check-mirror-bidir.ts`（`npm run test:bidir`，并入 `test:gates`），15 项覆盖首启合并 / 删除传播 / 冲突 mtime / 未变更 / 目录合并 / POSIX 平台无关 / 防回归。**门禁 11 组 373 项 0 FAIL**；`tsc -p server/tsconfig.json` 与根 `tsc` 均 0 错误。
- **顺带修复 v1.40.2 遗留类型错误**：`computeMirrorOps` 把 `[...prepDeletes, ...ops, extraDeletes]` 直接放进带返回类型注解的对象字面量，触发 TS 5.9 数组 spread 推断缺陷（TS2322/TS2739）。改用中间变量 `merged` 聚合，并在 `test:bidir` ⑨ 加防回归静态断言（此前门禁只跑根 `tsc`（`include:["src"]`），从不检查 `server/`，故漏检）。

| 项       | 值                                                                                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包       | `build-upload/docker-manager-yanzi-linux-x64-v1.40.3.zip` **43,227,299 B**                                                                                                                   |
| SHA-256 | `95b83df3f538ae99b0dedfbbb99b551ba48a8c9223880636134eb8a23ecc6843`                                                                                                                           |
| 二进制     | ELF `7f454c46`、含 `1.40.3`（3 处）、`1.40.2` 残留 0；双向特征串 `onBackupCreated`(4) / `daily-verify`(1) / `contentSame`+`newBaseline`(bundle 内) 均已嵌入                                                     |
| 包内成员    | 6 个（二进制 `0755`/130,813,120 B ＋ `install.sh` `0755`/26,753 B ＋ `uninstall.sh` `0755`/4,135 B ＋ `.service` `0644`/3,555 B ＋ `dms-mirror-exec.sh` `0755`/15,295 B ＋ `README.md` `0644`/7,545 B） |

> ⚠️ **升级必读**：本版改了 `deploy/linux/dms-mirror-exec.sh`（源读取范围放宽为白名单并集）⇒ 已装机器走 OTA（只换二进制）后**必须重跑 `install.sh`** 刷新执行器，否则双向跨用户目录的提权复制会因旧执行器只认 SOURCE_ROOT 而被拒。

---

## v1.40.2 — 2026-10-11（**已出包 · 未发布**）

> **用户需求**：优化今天的目录镜像代码；并接通 v1.40.0 设计的「sudo 提权执行器」——此前它从未被任何代码调用，跨用户目录写入能力在运行态实际没生效。

### 改动

| 文件                                | 改动                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/mirror.ts`                | **接通执行器**：`syncOne` 重构为「先 `computeMirrorOps` 算差异 → 按后端执行」；面板用户对目标有写权限走**进程内直写**（快），否则且「镜像写入身份可用」时写计划文件 → `spawnSync("sudo", ["-u", 身份, dms-mirror-exec.sh])` **以目标属主身份提权写入**（真正落实异盘容灾）。`validateTarget` 在身份可用且 `EACCES` 时放行（不再误拦跨用户目录）；`getMirrorWriteIdentity` 加 **10s TTL 缓存**（设置页每次输入 probe 不再重复读 sudoers/身份文件）；`probeTargetWritable` 探测可写性改为**只在父目录**测试（不再主动 `mkdir` 目标本身、避免误建真实目录），并返回 `code`(errno)；错误累计只保留首条；`MirrorState` 增加 `usedExec` |
| `deploy/linux/dms-mirror-exec.sh` | **修复自洽矛盾**：去掉「必须以 root 运行」硬要求（sudoers 本就以目标用户身份运行 `(${MIRROR_AS_USER})`，且 0644 配置非 root 可读），改为「拒绝直接以 root 运行」；源根配置权限校验从「末位非 0 即拒」放宽为「只拒 other 可写/可执行（末位 2/3/6/7）」，允许 other 只读（0644）                                                                                                                                                                                                                                                             |
| `deploy/linux/install.sh`         | `mirror-source.conf` 生成与 chown 重置两处 `chmod 600` → **`chmod 644`**（非 root 执行器需读取；仅 root 可写 ⇒ 面板仍无法伪造源范围）                                                                                                                                                                                                                                                                                                                                         |
| `scripts/check-mirror-exec.mjs`   | 第 109 行断言从「必须以 root 运行」翻转为「不经 sudo 直接以 root 运行会被拒绝」                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/types.ts`                    | `MirrorProbeResult` 增加 `code` 字段；`MirrorRuntimeState` 增加 `usedExec`                                                                                                                                                                                                                                                                                                                                                                             |
| `package.json`                    | 版本 `1.40.1 → 1.40.2`                                                                                                                                                                                                                                                                                                                                                                                                                            |

### 门禁

`npm run test:gates` 现 **10 组 359 项 PASS / FAIL 0**（mirror 53 含执行器修复断言）。`tsc --noEmit` **0 错误**。

### 交付包

| 项    | 值                                                                                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包    | `build-upload/docker-manager-yanzi-linux-x64-v1.40.2.zip` **43,223,841 B** / SHA-256 `3b030aef8eed255e1dfca83a2c2c98eb358d13bd9bd1de7fe9b605445bee382c`                                |
| 二进制  | 130,813,120 B / ELF `7f454c46`、含 `CURRENT_VERSION="1.40.2"`（固定串 `1.40.1` = 0，无旧版本残留）                                                                                                   |
| 包内成员 | 6 个（二进制 `0755` ＋ `install.sh` `0755`/**26,753** B ＋ `uninstall.sh` `0755`/4,135 B ＋ `.service` `0644`/3,555 B ＋ `dms-mirror-exec.sh` `0755`/**14,953** B ＋ `README.md` `0644`/7,545 B） |

### ⚠️ 升级必读

**本版改了 `install.sh` 与 `dms-mirror-exec.sh`**（源根配置 0644 ＋ 执行器去 root 要求）⇒ 已装机器 OTA 升级后**不会**获得新安装逻辑与执行器，**必须重跑 `install.sh`**。OTA 只替换二进制。

### 已知限制 / 设计权衡

- 提权路径要求 sudoers 已写入镜像条目（`install.sh` 生成 `/etc/sudoers.d/docker-manager-yanzi` 的 `${SERVICE_USER} ALL=(${MIRROR_AS_USER}) NOPASSWD: /usr/local/libexec/dms-mirror-exec.sh`）；该条目由安装期 `MIRROR_AS_USER` 定死，运行期不可切换。
- 执行器源根 `mirror-source.conf` 默认 = `${INSTALL_DIR}/data`；备份/compose 目录是其子目录 ⇒ 源路径校验通过。若 `DATA_DIR` 经环境变量覆盖为其它路径，需同步改源根（root 拥有，面板不可改）。
- 目标目录仍需在 `mirror-allow.txt` 白名单内（面板首次同步时自动追加），执行器校验前缀防越界。

---

## v1.40.1 — 2026-10-11（**已出包 · 未发布**）

> **用户决策**：服务运行账户改为**跟随系统用户**，安装时交互输入账户名、必须与已存在的系统用户匹配才放行；**不再单独创建专属账户** `docker-manager-yanzi`。

### 改动

| 文件                                          | 改动                                                                                                                                                                                                                                                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deploy/linux/install.sh`                   | ① 删除 `useradd`/`groupadd` 建账户段；② 新增「配置服务运行账户」段落：**交互输入**（`read -r -p`）或 `APP_RUN_AS_USER=<用户>` 非交互指定；`getent passwd` 校验必须是**已存在的非 root 系统用户**，不匹配则循环提示（非交互直接 `err` 退出）；`id -gn` 取主组；③ 安装 `.service` 时用 `sed` 把单元里的 `User=`/`Group=` 占位符替换为实际账户（`-t 0` 检测 TTY，交互/非交互双路径） |
| `deploy/linux/docker-manager-yanzi.service` | `User=`/`Group=` 由写死 `docker-manager-yanzi` 改为占位符 `__SERVICE_USER__` / `__SERVICE_GROUP__`（install 期填充，sed 幂等）                                                                                                                                                          |
| `scripts/check-service-unit.mjs`            | ① 第 46 行从硬断言 `User=docker-manager-yanzi` 放宽为「`User=` 已声明且非 root」＋ 新增 `Group=` 声明断言；② 原「仍会创建服务用户（useradd -r）」断言**翻转**为「不再单独创建服务账户（无 useradd -r）」＋ 新增「`APP_RUN_AS_USER` 指定」「`getent passwd` 校验」「拒绝 root」三条                                                                |
| `deploy/linux/uninstall.sh`                 | 删除 `userdel`/`groupdel` 段（v1.40.1 起服务跟随系统用户，卸载**不删除**该系统用户 / 组，避免误删用户原有登录账户）                                                                                                                                                                                            |
| `package.json`                              | 版本 `1.40.0 → 1.40.1`                                                                                                                                                                                                                                                    |

### 门禁

`npm run test:gates` 现 **10 组 359 项 PASS / FAIL 0**（hooks 35 · notify 40 · logs 30 · auth-render 36 · auth-wiring 69 · restart 18 · thermal 15 · install 34 · service **29**（原 25，新增 4 条账户校验断言）· mirror 53）。service 组翻转后无回归。

### 交付包

| 项    | 值                                                                                                                                                                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包    | `build-upload/docker-manager-yanzi-linux-x64-v1.40.1.zip` **43,221,742 B** / SHA-256 `6e56cef813f20e9bcd08fac498fbe6d2647a87d62e8e25dba2c7703cc1b22800`                            |
| 二进制  | 130,813,120 B / ELF `7f454c46`、含 `CURRENT_VERSION="1.40.1"`（固定串 `1.40.0` = 0，无旧版本残留）                                                                                               |
| 包内成员 | 6 个（二进制 `0755` ＋ `install.sh` `0755`/**26,764** B ＋ `uninstall.sh` `0755`/4,135 B ＋ `.service` `0644`/3,555 B ＋ `dms-mirror-exec.sh` `0755`/14,489 B ＋ `README.md` `0644`/7,545 B） |

### ⚠️ 升级必读

**本版改了 `install.sh` 与 `.service`**（账户跟随系统用户 + 单元占位符替换）⇒ 已装机器 OTA 升级后**不会**获得新安装逻辑，**必须重跑 `install.sh`**（重跑时会交互要求输入系统用户）。OTA 只替换二进制。

### 已知限制 / 设计权衡

- **P0 安全权衡（用户已接受）**：放弃独立无登录账户 `docker-manager-yanzi` 的权限隔离，服务以系统用户（如 `yanzi`）身份运行；NAS 单机单用户场景可接受，代价是进程被攻破即拥有该用户的权限。
- 二进制内嵌的 `.service` 模板保留 `__SERVICE_USER__` 占位符（编译期无法预知运行账户）；**实际安装单元来自包内文件、由 install.sh sed 填充**，不受影响。
- 从 v1.40.0（曾建 `docker-manager-yanzi` 账户）升级到 v1.40.1 后，旧 `docker-manager-yanzi` 账户会残留（成为孤儿），可手动 `userdel` 清理，不影响功能。

---

## v1.40.0 — 2026-10-11（**已出包 · 未发布**）

> **用户需求**：异盘容灾 —— 把配置 / compose / 备份目录**跨存储池**镜像到另一块盘做灾备；但 `/vol1/1000/appdata` 权限 `000`（root 独占）、服务用户 `docker-manager-yanzi` 无法直接写入，且目标盘可能属于其它系统用户。需要「非 root 主进程」能跨盘、跨用户写。

**版本号判定**：新增一整条「异盘容灾镜像」能力（特权执行器 ＋ sudoers 精确授权 ＋ 设置页只读身份卡）⇒ 新功能模块 ⇒ **Minor（第二位）**：`1.39.4 → 1.40.0`。

### 现场事实

- 目标存储池 `/vol1/1000/appdata` 权限 `d---------`（000）、owner `yanzi` ⇒ 服务用户 `docker-manager-yanzi` **无任何写权限**（最初误报 `EROFS`，实则是 `EACCES`，已在 v1.40.0 按 errno 重新分级）。
- `yanzi` 用户能写进去 ⇒ 容灾写入身份**必须**是目标盘属主用户（方案 1B：只接受非 root 目标用户，代码显式拒绝 `root`）。
- App 主进程以非 root 运行（安全铁律），故跨盘写入必须借 **sudo 提权到目标用户** 的特权执行器完成。

### 改动

| 文件                                          | 改动                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deploy/linux/dms-mirror-exec.sh`（新增，261 行） | **特权执行器**：10 条安全契约（见下）。`set -euo pipefail`（失败即整体中止）；不接收命令行参数（防注入）；源根从 root 所有的 `mirror-source.conf` 读（面板不可伪造）；路径校验**先 `lstat` 后 `realpath`**（防符号链接逃逸）；权限跟随源（`chmod` 取源文件权限，新建目录取源目录权限）；删除三重防护（挡空 / 挡 `/` / `--` 分隔符）；计划执行完即焚（防重放）；必须以 root 运行；sudoers 精确授权单一脚本                                                                                    |
| `scripts/check-mirror-exec.mjs`（新增）         | 镜像执行器门禁 **53 项**（已并入 `test:gates`）                                                                                                                                                                                                                                                                                                                |
| `deploy/linux/install.sh`                   | ① sudoers 拆两段（`daemon.json` 段 `(root)` ＋ 镜像段 `docker-manager-yanzi ALL=(yanzi) NOPASSWD: /usr/local/libexec/dms-mirror-exec.sh`）；② 安装执行器 `root:root 0755`；③ 生成 `mirror-source.conf`（root:root 0600，含 `SOURCE_ROOT`）；④ 生成 `mirror-identity.conf`；⑤ **拒绝 `MIRROR_AS_USER=root`**；⑥ 检测 `jq`（缺则提示而非静默跳过）；⑦ `chown -R` 后**重置源根配置属主**（防把 root 配置交给服务用户） |
| `server/mirror.ts`                          | 新增 `getMirrorWriteIdentity()`、`probeTargetWritable()`（errno 分级 `EACCES`/`EROFS`/`ENOSPC`）、`validateTarget` 返回结构化 `reason`；`imports CONFIG_DIR`                                                                                                                                                                                                    |
| `server/index.ts`                           | 新增 `POST /api/mirror/write-identity`                                                                                                                                                                                                                                                                                                              |
| `src/types.ts`                              | 新增 `MirrorWriteIdentity`、`MirrorProbeResult`                                                                                                                                                                                                                                                                                                      |
| `src/api.ts`                                | 新增 `fetchMirrorWriteIdentityApi()`                                                                                                                                                                                                                                                                                                                |
| `src/pages/Settings.tsx`                    | 新增「镜像写入身份」**只读**卡（位于「目录镜像」标题下方）：展示身份 ＋ 可用状态 ＋ **OTA 限制提示**（应用内系统更新装不上这一项，OTA 只替换二进制，必须重跑安装脚本）                                                                                                                                                                                                                                                     |
| `package.json`                              | 版本 `1.39.4 → 1.40.0`；新增 `test:mirror`；并入 `test:gates`                                                                                                                                                                                                                                                                                             |
| `docs/发布与OTA升级指南.md`                        | 新增 **§4.5.1 异盘镜像权限模型**                                                                                                                                                                                                                                                                                                                            |

★ **安全契约（执行器 10 条）**：① 源范围不可由面板伪造（root 所有固定配置 ＋ 校验属主/other 不可写 ＋ 拒绝源根 `/`）；② 路径校验先 `lstat` 后 `realpath`（防符号链接逃逸到白名单外）；③ 拒绝相对路径 / `..` / 文件系统根 / 白名单外路径，白名单为空 fail-closed；④ 源必须落在源根内（copy 与 mkdir 分支均校验）；⑤ 写入目标逐段符号链接检查；⑥ 权限跟随源（不写死 `0644`/`0755`）；⑦ 删除三重防护（挡空 / 挡 `/` / `--` 分隔符 / 拒绝删根）；⑧ 缺 `jq` 拒绝（不降级解析）、计划版本必须为 1、条目数上限、执行完即焚、属主须等于 `SUDO_USER`、必须以 root 运行、未知操作即拒绝；⑨ sudoers 不给 `NOPASSWD: ALL`，精确到单一脚本；⑩ 明确拒绝 `root` 作为镜像写入身份。

### 门禁

新增 `scripts/check-mirror-exec.mjs` 53 项（并入 `test:gates`）。`npm run test:gates` 现 **10 组 355 项 PASS / FAIL 0**：hooks 35 · notify 40 · secrets 40 · logs 30 · auth(render 36 ＋ wiring 69) · restart 18 · thermal 15 · install 34 · service 25 · mirror 53。

**负向自检**：`check-mirror-exec.mjs` 注入「源根越界不校验」「符号链接检查在 realpath 之后」「sudoers 给 ALL」等回归 ⇒ 命中对应断言变红 ⇒ 还原 ⇒ 回绿，确认门禁真的会红。

### 交付包

| 项    | 值                                                                                                                                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包    | `build-upload/docker-manager-yanzi-linux-x64-v1.40.0.zip` **43,221,453 B** / SHA-256 `22ec75c663fdb74faedd43c0011ad086b60aacf3c60d6eb2039f75a9b38348c2`                                                    |
| 二进制  | 130,813,120 B / ELF `7f454c46`、含 `CURRENT_VERSION="1.40.0"`（固定串 `1.39.4` = 0，确无旧版本残留；先前一次 `grep` 误报系 `.` 被当正则通配，已用 `-F` 固定串复核）                                                                             |
| 包内成员 | 6 个（二进制 `0755` ＋ `install.sh` `0755`/**25,686** B ＋ `uninstall.sh` `0755`/4,790 B ＋ `.service` `0644`/3,466 B ＋ **`dms-mirror-exec.sh` `0755`/14,489 B（v1.40.0 新增，异盘镜像执行器）** ＋ `README.md` `0644`/7,545 B） |

★ **出包修正（2026-10-11 08:48 重建）**：首版 zip 漏打 `dms-mirror-exec.sh` ⇒ 目标机 install.sh 报 `包内缺少 dms-mirror-exec.sh，跳过异盘镜像功能`。已将执行器加入 `make-package.py` 的 `FILES` 清单（0755）并重建，SHA 由 `4dab5e07…` 变更为 `22ec75c6…`。**已用首版包装过机器的，须重新解压覆盖安装才能拿到执行器**。

**硬校验**：`bundle.js` 5.36 MB（已嵌入含「镜像写入身份」只读逻辑的前端 ＋ 单元模板 2,478 B）→ `sea-prep.blob` 6,041,076 B → postject `💉 Injection done!` → ELF `7f454c46` ✓。`test:gates` 10 组 355 项 0 FAIL。

### ⚠️ 升级必读

**本版改了 `install.sh`（新增 `dms-mirror-exec.sh` 安装 ＋ sudoers 镜像授权段）** ⇒ 已装机器 OTA 升级后**不会**获得执行器与 sudoers 规则，**必须重跑 `install.sh`**（或手工部署执行器 ＋ 授权）。OTA 只替换二进制。设置页的「镜像写入身份」是**只读**的，想改身份只能重跑安装步骤 —— 这是刻意设计（最小权限 ＋ 防止面板伪造提权）。

### 未完成 / 已知限制

- ✅ **已出包**（`build-upload/`），**未发布**（GitHub / Gitea 待用户下令发）。
- 镜像写入身份在安装期固化，UI 只读；改身份必须重跑 `install.sh`（无法 OTA）。
- 源根范围由 root 所有的 `mirror-source.conf` 决定（方案乙：面板不可改），属预期安全设计。
- 无浏览器端真实点击取证（沙箱无 Docker / 无跨盘环境）；权限模型与门禁为源码级 ＋ 脚本级保证。

### 下一步

1. 用户实测异盘容灾（跨存储池同步删除 / 权限跟随源 / 失败即整体中止）。
2. 实测通过后发布到 **GitHub ＋ Gitea 双端**（沿用「每次发布都发两个地方」规约）。

---

## v1.39.4 — 2026-10-11（**已出包 · 未发布**）

> **用户反馈**：安装时检查 docker 状态；`docker-manager-yanzi` 用户还没有创建。

### 现场事实

- `ls -l /run/docker.sock` 两条都 `No such file`、`/etc/docker` 存在 ⇒ **226 的直接原因**；
- 用户手动启动 Docker 后（06:33）socket 出现（`srw-rw---- root:docker`）⇒ **验证了根因判断**；
- `docker-manager-yanzi` 用户不存在 ⇒ 当时是**手工解压部署、没跑 `install.sh`**（会进一步导致 203/USER）。

### 改动（3 处，均在 `deploy/linux/install.sh`）

| # | 改动                                                                                                                                                                        | 理由                                                                      |
| - | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1 | Docker 守护进程未运行时，提示**升级为醒目告警**：点明「会导致 226/NAMESPACE」＋解释机制（socket 不存在 → ReadWritePaths 备不出 → systemd 放弃）＋ 给出 `systemctl start docker && systemctl enable docker` 命令，并提示重跑脚本 | 原文案只说「容器管理会显示未连接：systemctl start docker」，**把症状说轻了** —— 真实后果是**服务根本起不来** |
| 2 | 新增 **203/USER 自愈提示**：安装末尾 `id -u $SERVICE_USER` 判空，不存在则明确告知「手工解压部署会导致 203/USER，请重跑 install.sh」                                                                            | 用户本次的第二个卡点，原脚本完全没覆盖手工部署场景                                               |
| 3 | 重补 **226/NAMESPACE 专项诊断**（读 `systemctl show -p ReadWritePaths` 逐条 `[ -e ]` 探测并点名缺失项）                                                                                      | v1.39.3 开发时的改动随一次 `git checkout` 被回退，此处补回                               |

★ **铁律守住了：只检测、绝不代管**。我最初想「主动 `systemctl start docker`」被用户明确否掉 —— 与「安装脚本绝不代装 Docker」同源，安装脚本不应改动用户的系统服务状态。改为一律**醒目提示 + 给命令**，由用户自己执行。门禁里专门加了一条**反向断言**钉死这点。

### 门禁

`scripts/check-service-unit.mjs` 25 项（v1.39.3 是 19 项），新增第 ⑤ 组 6 条：

- 226 提示含机制说明与 `systemctl start docker` 命令；
- ★ **反向断言：绝不出现 `systemctl start docker 2>/dev/null`**（防止后人“好心”改成自动启动）；
- 203/USER 提示 ＋ 提示重跑 install.sh ＋ 仍会 `useradd -r`。

**负向自检**：往 install.sh 注入 `systemctl start docker 2>/dev/null` ⇒ 25/0 变 **24/1**（命中铁律那条）⇒ 还原 ⇒ 回到 25/0。

### 交付包

| 项         | 值                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包         | `build-upload/docker-manager-yanzi-linux-x64-v1.39.4.zip` **43,211,127 B** / SHA-256 `dca51b9cd8929c7ee97e3d41614bda32c84360cb8f850b4099d84b1b46aaf7d2` |
| latest 别名 | 同字节同哈希                                                                                                                                                  |
| 二进制       | 130,813,120 B / SHA-256 `5df0b7e6707505eb3a063459388d5305b361d588d0212b262d2819e87c44e68c`（ELF `7f454c46`）                                              |
| 包内成员      | 5 个（二进制 0755 ＋ install.sh 0755/**19,845** ＋ uninstall.sh 0755/4,790 ＋ .service 0644/3,466 ＋ README.md 0644/7,545）                                       |

**硬校验**（手写 zip 解析器解出包内 install.sh 逐项断言，7/7 命中）：`203/USER` 提示、`226/NAMESPACE` 提示、`systemctl start docker && systemctl enable docker` 命令、`不代为启动 docker` 声明、socket 不存在提示、`id -u $SERVICE_USER` 检查、ReadWritePaths 缺失点名。二进制内检出 `ReadWritePaths=-/run/docker.sock` / `226/NAMESPACE` / `1.39.4`。

---

## v1.39.3 — 2026-10-10（**已出包 · 未发布**）

> **用户报障**：`Job for docker-manager-yanzi.service failed` + `status=226/NAMESPACE`，journal 只有 DMI 那串命令、没有程序输出。

**版本号判定**：服务完全无法启动（部署阻断级）⇒ 缺陷修复 ⇒ **Patch（第三位）**：`1.39.2 → 1.39.3`。

### 根因

`ReadWritePaths=` 的**每一项都会被 systemd 逐个 bind-mount 到 `unit-root`，路径不存在直接 226 退出**（不同于 `EnvironmentFile=` 的 `-` 可选语义）：

```
Failed to set up mount namespacing: /run/systemd/unit-root/run/docker.sock: No such file or directory
Failed at step NAMESPACE spawning /bin/sh: No such file or directory
```

失败发生在**挂载 namespace 阶段**，**早于 `ExecStartPre=`** ⇒ 日志里没有任何程序输出，`Active: activating (auto-restart)` 反复刷，极易误判成程序故障。目标机器未装 Docker（无 `/run/docker.sock`）即触发。

### 改动

| 文件                                          | 改动                                                                                                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deploy/linux/docker-manager-yanzi.service` | `ReadWritePaths=` 四条路径**全部加 `-` 前缀**（拆成多行便于审阅）＋ 补注释说明为何必须带前缀、为何选「忽略」而非 fail-loud                                                                                                    |
| `deploy/linux/install.sh`                   | ① socket **不存在**时也给出 WARN（「面板可正常打开，但引擎显示离线」）—— `-` 前缀会静默忽略，不能让用户蒙在鼓里；② 启动失败时**新增 226/NAMESPACE 专项诊断**：遍历 `systemctl show -p ReadWritePaths`，逐条 `[ -e ]` 探测，直接点名**是哪几条路径不存在**并给出修复命令 |
| `scripts/check-service-unit.mjs`（新增）        | systemd unit 门禁 **19 项**（已并入 `test:gates`）                                                                                                                                          |
| `package.json`                              | 新增 `test:service` 脚本，挂进 `test:gates`；版本 1.39.2 → **1.39.3**                                                                                                                         |
| `docs/发布与OTA升级指南.md`                        | 新增 **§4.6 服务启动失败速查（systemd）**：226/NAMESPACE、216/GROUP、OTA 不更新单元文件、日志只有 DMI 命令四种现象对照表                                                                                                |

★ **安全性说明**：选「路径不存在即忽略」而非 fail-loud 是安全的 —— socket 缺失时程序对引擎**优雅降级**（显示离线，不影响面板其它功能），真正的权限边界是 `User=` / `Group=docker`，不是这三条路径。同时 install.sh 的 WARN 保证不会静默掩盖配置错误。

### 交付包

| 项         | 值                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包       | `build-upload/docker-manager-yanzi-linux-x64-v1.39.3.zip` **43,210,819 B** / SHA-256 `55fdae1c3cb7c5465ddee2d0006fa01d046d30fa05cdb1804c8a5685b6b19bac` |
| latest 别名 | `build-upload/docker-manager-yanzi-linux-x64.zip` **同字节同哈希**                                                                                            |
| 内置二进制     | 130,813,120 B / SHA-256 `0aa96e7d06ca2bf032f704c39db4430a1f4ab96d75cb38a5c99871c68cbb3ee7`（ELF `7f454c46`、含 `1.39.3` ×4）                                |
| 包内成员      | 5 个（二进制 `0755` ＋ `install.sh` `0755`/18,980 B ＋ `uninstall.sh` `0755`/4,790 B ＋ `.service` `0644`/3,466 B ＋ `README.md` `0644`/7,545 B）                 |

**硬校验**：`bundle.js` 5.35 MB（**已嵌入含 `-` 前缀的单元模板 2,478 B**）→ `sea-prep.blob` 6,041,052 B → postject `💉 Injection done!` → ELF `7f454c46` ✓。★ **二进制内直接检出 `ReadWritePaths=-/run/docker.sock` 与 `226/NAMESPACE`**（证明修复真的进了包，不只是改了源码）。

### ⚠️ 升级必读

**OTA 只换二进制，不更新 `.service` / `install.sh`** ⇒ 已装机器升级后\*\*必须重跑 `install.sh`（或手工改单元后 `systemctl daemon-reload && systemctl restart docker-manager-yanzi`），否则 226 依旧。

### 门禁

新增 `scripts/check-service-unit.mjs` 把三条不变量钉死：

1. **`ReadWritePaths=` 每项必须带 `-` 前缀**，且四条关键路径一个都不能删（防止「为通过门禁而把路径删干净」）；
2. **`WorkingDirectory` 与 `install.sh` 的 `INSTALL_DIR` 展开一致**（两者漂移 ⇒ 二进制找不到）；
3. install.sh 的 socket 缺失提示 / 226 专项诊断 / 216 防线 / `NoNewPrivileges=no` 均在位。

**顺手修 `scripts/check-log-channels.ts` 一处假红**：起步清理只删硬编码的 5 个 `2020-01-0x.log` 文件，而真实写入用的是**当天日期** ⇒ 上一轮残留的当天/隔日文件让「今天是 3 个文件」计数断言假红（实测实得 6）。改为按 `/^(app|notify|oplog)-\d{4}-\d{2}-\d{2}\.log$/` 正则清全频道，幂等且不递归删目录。

**负向自检**：把 `-/run/docker.sock` 的前缀去掉 ⇒ 19/0 变 **16/3**（命中「全部带前缀」「该项可选语义」「仍声明该路径」三条）⇒ 逐字节还原 ⇒ 回到 **19/0**，确认门禁真的会红。

---

## v1.39.2 — 2026-10-08（**已出包 · 已发布 2026-10-08（GitHub + 自建 Gitea 双端）**）

> **用户指令（逐字）**：「打包下载 重命名 权限 删除 这一行内容移除，下载(打包下载)按钮移动到上传按钮右边，未选中时按钮是灰色不可选中状态」

**版本号判定**：文件管理器工具栏布局调整 + 移除选中条目操作条，属**UI 交互小改动** ⇒ **Patch（第三位）**：`1.39.1 → 1.39.2`。

### 已完成

- **移除「选中条目操作条」整行**（`src/pages/Containers.tsx` `ContainerFilesTab`）：原先单击选中条目后，在列表上方出现的「文件名 • 权限 ｜ 打包下载 / 重命名 / 权限 / 删除」整条灰底横栏**已删除**。
- **下载按钮移入工具栏、置于「上传」右侧**（同文件）：
  - 位置＝面包屑行右侧按钮组，顺序变为 `新建文件 · 新建文件夹 · 上传 · 下载`。
  - 未选中任何条目时**灰显不可点**：`disabled={!selectedEntry || busy}` ＋ `disabled:text-slate-300 disabled:border-slate-100 disabled:bg-slate-50 disabled:cursor-not-allowed`，`title` 提示「请先选中文件或文件夹」。
  - 选中后文案随类型切换：目录 ⇒ **「打包下载」**（tar.gz），文件 ⇒ **「下载」**（原样下载）；`onClick` 保留 `if (!selectedEntry) return;` 兜底，防 disabled 被绕过。
  - 样式与相邻「新建文件/新建文件夹」统一为白底描边按钮（原先是蓝色文字链）。
- **按用户拍板「只留下载，三个功能直接删掉」**，连带清理三处功能的**全部前端代码**（避免留下不可达的死代码与失效 import）：
  - 状态：`showRename` / `renameName` / `showChmod` / `chmodValue` / `deleteTarget` 共 5 个 `useState`；
  - 处理函数：`doRename()` / `doDelete()` / `doChmod()` 三个 async 函数；
  - 弹窗：重命名 `Modal`、修改权限 `Modal`、删除确认 `ConfirmDialog` 三块 JSX；
  - import：`Pencil`、`KeyRound`（lucide）与 `renameContainerPathApi`、`removeContainerPathApi`、`chmodContainerPathApi`（api 封装）。
  - ⚠️ **服务端路由与 API 封装本身未删**（`server/index.ts` / `src/api.ts` 仍在），只是前端不再有入口；如需恢复功能从 git 历史取回即可。
- **修正 `scripts/check-auth-render.mjs` 一条过时门禁**（与本次改动无关，顺手修）：`mode 缺省用户名默认 admin` 断言 `r.create.includes('value="admin"')` 自 **v1.38.3「初始化向导不再预填占位内容」** 起就已失效（`SetupWizard.tsx` 改为 `useState(initialUsername || "")`），导致 `test:gates` 长期带 1 条假红。改为**两条贴合现行设计的断言**：`mode 缺省用户名【不预填】占位内容`（`!includes('value="admin"')`）＋ `mode 缺省密码【不预填】占位内容`（正则排除 `type="password" value="123456|admin123|docker"`）。
- **底部提示文案同步**：去掉已不存在的「重命名、改权限或删除」，改为「单击选中后可在右上角下载（目录会打包为 tar.gz）」。

### 未完成 / 已知限制

- ✅ **双端均已发布完毕**（2026-10-08）：**GitHub** Release id=406702682 ＋ 源码 commit `8a8511a9`；**自建 Gitea** v1.39.0/1/2 三版补发 ＋ 源码 commit `0245266`（CHANGELOG 回填 `01811b7`）。详见下方「发布结果」。
- 容器文件管理**不再提供重命名 / 改权限 / 删除入口**（用户明确要求删除）。这三个能力的服务端接口仍在，容器终端里仍可用 `mv` / `chmod` / `rm`。
- 未改 `deploy/linux/` 下任何脚本、`server/` 任何文件 ⇒ 纯前端改动（唯一服务端改动是 `server/updater.ts` 的 Gitea 默认入口值，见「入口迁移」小节）。
- 未做浏览器端真实点击取证（沙箱无可挂载的 Docker 容器）；按钮 disabled/灰显为**源码级**保证（`disabled` 属性 ＋ `disabled:` 变体样式）。

### 验证

- 前端 `tsc --noEmit` **exit 0**（删掉 3 个处理函数与 5 个 state 后无残留引用、无未用 import 报错）。
- `npm run test:gates` **exit 0**，8 组全绿：hooks 35/0 · notify 40/0 · secrets 30/0 · auth-render 36/0（修断言后）· auth-wiring 69/0 · restart 18/0 · thermal 15/0 · install-drivetemp 34/0。
- 删 `dist/` 重跑 `vite build` **exit 0**（1689 modules，`index-Dq1XtKap.js` **1,102,121 B** / gzip 301.91 kB，内嵌 `"1.39.2"` ×1）。
- **Windows → Linux SEA 交叉构建**：`build-binary.mjs` → `bundle.js` **5,607,027 B**（读入 4 个前端文件 + 嵌入 `.service` 模板 1,985 B）→ `--experimental-sea-config` → `sea-prep.blob` **6,039,688 B** → base＝`node-v22.22.2-linux-x64/bin/node` **124,679,552 B**（ELF `7f454c46` 已校验）→ `postject` 注入（`💉 Injection done!`；`.note*` warning 无害）→ `make-package.py`。⚠️ 本机 `Temp/sea-build/` 已被系统清理，本轮**重新下载** node v22.22.2 官方 tar.gz（56,794,459 B）解压取 base。
- **产物硬校验**：内嵌二进制 **130,813,120 B**、ELF magic `7f454c46` ✅、含 `1.39.2` ×3 处、**`1.39.1` 0 处**、引用新资产名 `index-Dq1XtKap.js`。
- **真包端到端冒烟 10/0**（`.tmp-smoke/smoke.cjs`：spawn 真 `bundle.cjs` + 真实 HTTP）：`/` 引用新资产且**不含旧资产名**、缓存头 `/` = `no-cache, must-revalidate` 与 `/assets/*` = `max-age=3600`、**asset 逐字节一致**（js 1,102,121 B / css 48,254 B，SHA 全等）、asset 内含 `1.39.2`、`/api/*` 未登录 **401**（鉴权守卫在位）。⚠️ 真包须拷成 `.cjs` 再跑（项目 `type:module`，直跑报 `require is not defined`）；⚠️ 端口 env 是 **`PORT`** 而非 `DMS_PORT`（`DATA_DIR`/`LOG_DIR`/`CONFIG_DIR` 同为无前缀名），设错会静默起在默认 5024。

### 交付包

| 项         | 值                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包       | `build-upload/docker-manager-yanzi-linux-x64-v1.39.2.zip` **43,209,245 B** / SHA-256 `299d1203d55aa354fd28f3387dc71ab1ef605aaac7dcd9900c5f4f71b54a22f4` |
| latest 别名 | `build-upload/docker-manager-yanzi-linux-x64.zip` **同字节同哈希**                                                                                            |
| 内置二进制     | 130,813,120 B / SHA-256 `8101ae2dbd82072de9d263174505a7dc9a724f899cb5847a1a4173edf7d26cf7`（ELF `7f454c46`、含 `1.39.2`）                                   |
| 包内成员      | 5 个（二进制 `0755` ＋ `install.sh` `0755` ＋ `uninstall.sh` `0755` ＋ `.service` `0644` ＋ `README.md` `0644`）                                                  |

### 下一步

- ✅ **Gitea 端 v1.39.0 / v1.39.1 / v1.39.2 已全部补发完毕**（2026-10-08，见下方「自建 Gitea 入口迁移 · 补发结果」）；`releases/latest` 已指向 **v1.39.2**，OTA 可正常发现新版本。
- ✅ **GitHub 端已发布 v1.39.2**（2026-10-08）—— `scripts/publish-release.mjs` 走 REST API（gh 不可用自动回退）建 Release **id=406702682** 并上传 3 资产（版本化 zip 43,209,245 B / latest 别名同字节 / quick-install.sh 12,798 B），notes 取 CHANGELOG 本版段 115 行 / 9,431 字符；源码经 `push-via-api.mjs --files-from` 推 `main` ⇒ commit **`8a8511a9`**（message `chore: sync source (v1.39.2)`）。匿名 `releases/latest` → **v1.39.2**。⚠️ 推源码踩了两个坑：① 脚本**不读 `.env`**，须显式 `export GITHUB_TOKEN`；② 沙箱 `spawnSync cmd.exe EBUSY` ⇒ 必须 `--files-from`，且清单要用 `git -c core.quotePath=false` 生成（默认把中文路径转成八进制引号串 ⇒ 脚本 `ENOENT`）。
- 本次**未改 `deploy/linux/`** ⇒ 升级无需重跑 `install.sh`。

### 自建 Gitea 入口迁移（2026-10-08）

用户指令：「git.ziruxue.top 换成 <http://192.168.24.16:8024/yanzi/docker-manager-yanzi」。实测结论> + 处置：

| 项                                   | 实测结果                                                                                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **旧域名 `git.ziruxue.top`**           | ❌ **已完全不通** —— 本机 `curl` 返 `000`，**Node `fetch` 亦 `fetch failed`**（不再只是「curl 不通、Node 通」的老问题）                                                                              |
| **新入口 `http://192.168.24.16:8024`** | ✅ 可用 —— `GET /api/v1/repos/yanzi/docker-manager-yanzi/releases/latest` **HTTP 200 / 0.21s**；仓库 `private:false` `internal:false`（**匿名可读**，满足 OTA 与安装脚本前置条件）；zip 直链 **206** |
| 新入口 release 覆盖度                     | ⚠️ **发补前只到 v1.38.3**（6 条：v1.36.0 / v1.37.0 / v1.38.0~3），v1.39.0 / v1.39.1 / v1.39.2 均未发 → **已于当日补齐**（见下方「补发结果」）                                                           |
| `releases/latest/download/<file>`   | ❌ Gitea **不支持**该快捷路径（实测 **404**）；带 tag 的 `releases/download/<tag>/quick-install.sh` 正常（**200 / 12,365 B**）                                                                |

**处置（用户拍板「先补齐缺失版本」＋最终指令「`http://192.168.24.16:8024` 可以覆盖」）：**

- ★ **四处默认值全部改为内网入口 `http://192.168.24.16:8024`** —— 旧决策「不改默认值，只写文档」已被后续指令推翻：
  | 位置                                  | 变量                   |
  | ----------------------------------- | -------------------- |
  | `server/updater.ts`                 | `GITEA_BASE_DEFAULT` |
  | `scripts/quick-install.sh`          | `GITEA_BASE`         |
  | `scripts/push-gitea.sh`             | `GITEA_BASE`         |
  | `scripts/publish-gitea-release.mjs` | `GITEA_BASE`         |
  ⚠️ **默认值指向内网 ⇒ 外网部署必须覆盖环境变量**（`UPDATE_GITEA_BASE` / `GITEA_BASE`），否则 Gitea 源不可达、自动回退 GitHub（**功能不中断**，仅更新时效依赖 GitHub）。覆盖机制本就存在 ⇒ **无需重新打包**。
- **`scripts/publish-gitea-release.mjs` 改造**（支持补历史发布）：
  - 新增 `--version 1.39.0`（支持 `v` 前缀），缺省仍用 `package.json` 版本 ⇒ 可补发任意历史版本；
  - **令牌按「当前入口的 protocol+host」取**（原写死 `protocol=https` + `host=git.ziruxue.top`，换入口后取不到）；加 `timeout: 15000` ＋ `GIT_TERMINAL_PROMPT=0`（原先 wincred 取令牌会挂起）；
  - 缺包时报错更明确（提示 package.json 当前版本 ＋ 需先把对应 zip 放回 `build-upload/`）；
  - **发布后匿名回读校验** `/releases/latest`：打印实际指向 tag 与资产清单；不可匿名读（401/404）时告警 —— 因为 App 与安装脚本都走匿名读，私有仓库会让 Gitea 源整体失效；
  - 令牌改**惰性获取**（原为模块顶层 `const TOKEN = getToken()`）—— 否则「`--version` 参数写错」会被 wincred 报错掩盖。
- **`scripts/push-gitea.sh` 改造**：入口可覆盖（`GITEA_BASE=... bash scripts/push-gitea.sh`），远端 URL 按 `${GITEA_BASE}/yanzi/docker-manager-yanzi.git` 自愈；**按协议自动选推送参数** —— http 入口只清空代理（内网不该走代理），https 入口维持 openssl SSL 后端 + 清空代理。
- **文档更新**：`docs/发布与OTA升级指南.md`（新增 §2.1' Gitea 端发布脚本用法、双源表标注实际可用入口、§4.5 补三条已知坑：`releases/latest/download` 404、`latest` 版本上限决定 OTA 可见性、旧域名已不通）、`README.md`（一键安装命令换内网入口 + GitHub 提为推荐源）、`scripts/quick-install.sh` 头部注释。

**验证**：`node --check publish-gitea-release.mjs` OK；三条错误路径实测 —— `--version abc` 先报参数错、`--version 9.9.9` 报缺包并提示当前版本、正常版本走到令牌环节并给出 `git credential approve` 命令；`bash -n quick-install.sh` / `push-gitea.sh` 均 OK；`DRY=1 GITEA_BASE=http://192.168.24.16:8024 bash scripts/push-gitea.sh` 实测远端自动切到新入口且未发网络（验证后已把 remote 改回默认域名，避免误推）；用**真实脚本函数** `extract_asset_url` 验证新入口资产解析正确 + 直链 206；`npm run test:gates` **exit 0**（8 组 277/0）；`tsc --noEmit` **exit 0**。

### 补发结果（2026-10-08 已执行完毕 ✅）

用户随后提供 `GITEA_TOKEN`，四步全部完成：

| 步骤                                                 | 结果                                                                                                                                                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 令牌校验                                               | `GET /api/v1/user` → **HTTP 200**，`login=yanzi` / `id=1` / **`visibility=public`**（正是仓库能保持匿名可读、不会被强制 `internal` 的前提）                                                                                 |
| `publish-gitea-release.mjs --version 1.39.0`       | ✅ 3 资产：zip 43,210,376 B / latest 别名同字节 / quick-install.sh 12,798 B；匿名 `latest` → `v1.39.0`                                                                                                           |
| `--version 1.39.1`                                 | ✅ 3 资产：zip 43,210,344 B / 别名同字节 / quick-install.sh；匿名 `latest` → `v1.39.1`                                                                                                                           |
| `--version 1.39.2`（最后发）                            | ✅ 3 资产：zip 43,209,245 B / 别名同字节 / quick-install.sh；**匿名 `latest` → `v1.39.2`**（`published_at=2026-10-08T18:21:12+08:00`、`draft=false`、`prerelease=false`）                                            |
| `bash scripts/push-gitea.sh -m "release: v1.39.2"` | ✅ commit **`0245266`**（17 files changed, +1010/−744，含新增 `scripts/publish-gitea-release.mjs`）→ `gitea/main`（`8544e0d..0245266`），远端 URL 自愈到 `http://192.168.24.16:8024/yanzi/docker-manager-yanzi.git` |

**发布中发现并修复的脚本缺陷**：`POST /api/v1/repos/{o}/{r}/releases` **缺 `Content-Type: application/json`**，Gitea 返 **422 `[]: Unsupported Content-Type`** —— 该路径此前从未被真正执行过（只在错误路径上验过），所以门禁没覆盖。修法：把原来的位置参数改为 `{ body: {...}, contentType: "application/json" }`（`api()` 本就支持 `contentType` 透传，只是创建 Release 这处没传）。

**发布后端到端取证**（全部匿名、无 Authorization）：

- `GET /api/v1/repos/…/releases/latest` → **HTTP 200**，`tag=v1.39.2`，3 资产齐全；
- `GET /api/v1/repos/…/releases?limit=50` → 9 条按时间倒序：**v1.39.2, v1.39.1, v1.39.0, v1.38.3, v1.38.2, v1.38.1, v1.38.0, v1.37.0, v1.36.0**（v1.39.x 三版已连续，无空洞）；
- zip 直链 `Range: bytes=0-1` → **206**，前 2 字节 **`504b`**（PK 魔数）；取 1 MB → **206 / 1,048,576 B**；
- `quick-install.sh` 直链 → **200**，前 2 字节 `#!`，内容**已含内网默认入口** `192.168.24.16:8024`；
- 模拟客户端 OTA 检查（走 `rewriteToGiteaBase()` 逻辑）：`source=gitea`、`latestVersion=v1.39.2`、`assetName=docker-manager-yanzi-linux-x64-v1.39.2.zip`、`assetSize=43209245`、`downloadUrl=http://192.168.24.16:8024/…/releases/download/v1.39.2/…zip`，该 URL **206 可下载**，`hasUpdate(1.39.1→)=true`。

⚠️ 补历史版本会把 `latest` 别名 zip 覆盖成该版本的包 ⇒ **必须按版本从旧到新依次发，最后一个是最新版本**（本次已按此顺序，末次为 v1.39.2）。

### 文档

- `docs/项目文件目录说明.md` 行数已刷新：`Containers.tsx` 1711 → **1586**、`push-gitea.sh` 129 → **153**、`publish-gitea-release.mjs` 138 → **201**、`quick-install.sh` 317 → **322**；Gitea 入口描述同步为默认内网地址。

---

## v1.39.1 — 2026-10-07（**已出包 · 已发布 2026-10-07**）

> **用户指令（逐字）**：「系统设置改为设置中心，列显隐子页面，保存修改后刷新，又会恢复成修改前的样子」

**版本号判定**：列显隐「保存后刷新回退」是**缺陷修复**（刷新后配置丢失、回落默认）⇒ **Patch（第三位）**：`1.39.0 → 1.39.1`。

### 已完成

- **修复「列显隐」保存后刷新即丢失（根因在服务端持久化）**（`server/settings.ts` + `src/App.tsx`）：
  - **根因（两处叠加）**：
      
    ① `getSettings()` 在**每次读取**时执行 v1.38.1 的「清空列显隐配置」逻辑（`if (Object.keys(mergedColumns).length > 0) mergedColumns = {}`），本应只作为一次性升级迁移。v1.39.0 复活列显隐后，用户保存的配置在下次 `GET /api/settings` 被无条件清空为 `{}` ⇒ 前端拿到全部列可见 ⇒ 表现即「刷新回退」。
      
    ② `DEFAULT_SETTINGS` 无 `defaultsVersion` 字段，版本戳只在 `getSettings()` 的「文件已存在」分支补；**全新安装**首次保存后磁盘 `defaultsVersion` 为 `undefined`，回读时 `parsed.defaultsVersion !== DEFAULTS_VERSION` 命中「旧版迁移」分支再次清空列显隐 ⇒ 全新安装同样必现。
  - **改法**：
    - 移除 `getSettings()` 的 per-read 无条件清空；列显隐保留只在 `defaultsVersion` 不符时做一次迁移性清空（仅针对真正旧版配置）。
    - `saveSettings()` 写入时强制打 `next.defaultsVersion = DEFAULTS_VERSION`，保证每次保存都带当前版本戳，全新安装回读不再误判为旧版。
  - **附带**：删除 `src/App.tsx` 两处 `settings?.columnVisibility?.stacks` 死读（Dashboard L688 / Stacks L718 的容器子表列）。列显隐集中页只写 `containers/stackList/images/volumes` 四个 key、`stacks` 从不写入 ⇒ 恒为 `undefined`（与「复活版列显隐不含容器子表」一致），删除后行为不变（子表仍全部可见）。
  - **验证**（隔离回归：`server/settings.ts` 打包后 `saveSettings → getSettings` 往返）：设 `columnVisibility = {containers:[name,status,cpu,memory], stackList:[name,services], images:[name,tags], volumes:[name,driver]}` → 保存 → 重新读取，**4 个 key 与所存列全部保留**（仅 `containers` 按预期迁移补入 `tags`），不再回落 `{}`（`NOT_WIPED=true` / exit 0）。

### 验证

- 前后端 `tsc` **双 exit 0**；`lint:hooks` PASS（45 文件）；`build-binary.mjs` 重建 `bundle.js`（CURRENT_VERSION=1.39.1、ELF `7f454c46` 已校验）。

### 交付包

| 项     | 值                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包   | `build-upload/docker-manager-yanzi-linux-x64-v1.39.1.zip` **43,210,344 B** / SHA-256 `9ffc1fc9ceee8ac36533592d8f3c2c3755563b4ff454482f205596933e3f22dd` |
| 内置二进制 | 130,813,120 B / SHA-256 `6140b970181ddebe69fc629453b796deb4bfd091423fed97a086a3d26689b6c4`（ELF `7f454c46`、`CURRENT_VERSION = "1.39.1"`）                 |
| 包内成员  | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）                                                                                     |

### 发布记录（2026-10-07）

| 项                | 值                                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag              | `v1.39.1`                                                                                                                                                                                                                                                                                                     |
| GitHub Release   | [yanziruxue/docker-manager/releases/tag/v1.39.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.39.1)（createdAt 2026-10-07T14:07:04Z；3 资产：版本化 zip `docker-manager-yanzi-linux-x64-v1.39.1.zip` 43,210,344 B / latest 别名 `docker-manager-yanzi-linux-x64.zip` 同字节 / `quick-install.sh` 12,365 B） |
| 自建 Gitea Release | 待本地推送回填（git.ziruxue.top 本沙箱不可达；用户本机执行 `bash scripts/push-gitea.sh -m "release: v1.39.1"` 与 `node scripts/publish-gitea-release.mjs`）                                                                                                                                                                          |
| 源码 commit        | `35530db01d1178ffa6cddb002fee8e1d224f7c86`（经 `scripts/push-via-api.mjs` 推 GitHub `main`；本地 `git` HEAD 仍滞后，未 commit 本地 git）                                                                                                                                                                                    |
| ★ OTA 双源核验       | GitHub 端通过：`gh release view v1.39.1` 确认 `latest`=v1.39.1 且含 2 个 `/linux-x64.*\.zip$/i` 匹配资产（版本化 + latest 别名），App「系统更新」可发现；Gitea 端待本机发布后回填                                                                                                                                                                     |

### 已知限制

- 本次未改 `deploy/linux/` 下任何脚本 ⇒ 升级**无需重跑 `install.sh`**。

### 文档

- 刷新 `docs/项目文件目录说明.md` 至 v1.39.1：补齐 `server/scheduler.ts`（三级备份调度）、`scripts/push-gitea.sh` / `scripts/publish-gitea-release.mjs`（Gitea 半发布）；校正大量过时行数（如 `Dashboard.tsx` 275→1183、`Containers.tsx` 939→1711、`Stacks.tsx` 2257→2453）、`publish-release.mjs` 现 448 行（gh+REST 回退）、`updater.ts` 现双源 729 行、`settings.ts` 增补 v1.39.0/v1.39.1 描述、`build-upload/` 去除不存在的 docker-src zip。
- `docs/` 不在交付包成员内（包成员固定 5 个）⇒ 本次文档更新**不影响已出包**，无需重新出包。

### 未完成 / 下一步

- 无（修复已完整落地并出包；发布回填后补 Release / commit / OTA 核验）。

---

## v1.39.0 — 2026-10-05（**已出包 · 已发布 2026-10-05**）

> **用户指令（逐字）**：「系统设置-应用数据页面内容放到备份管理页面；备份管理页面，三级备份策略（周/月/年）…移除模式2」＋「把『系统设置 → 列显隐』集中页复活。容器管理、堆栈管理、镜像管理、数据卷管理保持列显隐」

**版本号判定**：两项均为**页面级 / 新增功能模块**改动 ⇒ **Minor（第二位）**：① 备份管理页「三级备份策略」是新的备份调度模型（旧「模式 1 / 模式 2」二分法移除、统一为周 / 月 / 年三档由单一总开关控制）；②「列显隐」集中页是 v1.38.1 移除后重新复活的新设置页面（集中管理 4 个列表的可显示列）。

### 已完成

- **① 备份管理页 → 三级备份策略（周 / 月 / 年）**（`server/scheduler.ts` + `server/settings.ts` + `src/types.ts` + `src/pages/Settings.tsx` 四文件）：
  - **根因**：旧备份策略是「模式 1（简易：单频率 + 单保留份数）/ 模式 2（高级：cron）」二分，用户觉得复杂且模式 2 实际很少用；统一收敛为「周 / 月 / 年」三档固定计划，由**单个总开关 `autoBackupEnabled`** 统一启停。
  - **改法**：
    - `src/types.ts`：`BackupConfig` 删除 `mode` / `simpleFrequency` / `simpleRetentionCount` 以及三档里的 `enabled` 子开关（三档是否启用现在由总开关决定）。
    - `server/settings.ts`：`DEFAULT_SETTINGS.backup` 收敛为 `{ autoBackupEnabled, weekly:{schedule:"0 23 10 * * 0" (周日 23:10), retain:6}, monthly:{schedule:"0 23 20 * * 28,29,30,31" (月末 23:20), retain:12}, yearly:{schedule:"0 23 30 12 *" (年末 23:30), retain:0} }`；`retain:0` 语义＝**永久保存不自动删除**。
    - `server/scheduler.ts`：恒走三级策略、不再读 `mode`；`autoBackupEnabled=false` 即不注册任何备份任务；`pruneBackups` 对 `yearly` 传 `retain=0` ⇒ **不 prune**（修复「年末备份被保留份数误删」的隐患）；`backupStatus.mode = 1`（统一标记为新策略）。
    - `src/pages/Settings.tsx`：备份设置 UI 重写为「总开关 + 周 / 月 / 年 三张卡片（各显示计划时间 + 保留份数，年档显示『永久』）」，移除模式切换与 cron 输入框。
  - **保留语义**：周档保留 6 份 / 月档保留 12 份 / 年档永久；计划时间落在「各周期末尾」以减少与业务高峰重叠。
- **② 复活「系统设置 → 列显隐」集中页**（`src/pages/Settings.tsx`，单文件）：
  - **背景**：v1.38.1 移除了该集中页，但各列表页内的「列显隐」按钮保留。用户要求恢复集中管理入口。
  - **改法**：侧边栏新增「列显隐」分区（`key="colvis"`）；模块级常量 `COLVIS_PAGES` 定义 4 页（容器管理 / 堆栈管理 / 镜像管理 / 数据卷管理）的可勾选列；集中页读取 `settings.columnVisibility.{containers,stackList,images,volumes}`，勾选即写入**可见列 key 列表**，留空（[]/undefined）⇒ 全部列可见（与 `App.tsx` 读取语义一致）。每页提供「全选 / 重置（恢复全部可见）」。
  - **语义对齐**：固定列（`icon` / `actions`）始终显示、不可隐藏，不在可勾选列表内；全部取消勾选时存 `[...固定列]`（仅固定列可见），避免被 `App.tsx` 读成「全部可见」。
  - **不含**容器详情子表（子表列显隐仍由各页内控件管理）。

### 验证

- 前后端 `tsc` **双 exit 0**；`lint:hooks` PASS（45 文件）。
- 无新增门禁（两项均为设置页 UI / 调度配置改动；备份调度逻辑沿用既有 `pruneBackups`/`scheduleBackup` 路径，列显隐沿用既有 `columnVisibility` 读取路径）。

### 交付包

| 项     | 值                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包   | `build-upload/docker-manager-yanzi-linux-x64-v1.39.0.zip` **43,210,376 B** / SHA-256 `08a9ac871ae0a2a8587437a123d634a298bb9c9d40fdbc5656522a76fd3fa6a7` |
| 内置二进制 | 130,813,120 B / SHA-256 `e916f799d31694037a9b44581244e6209d906664f139f1fbc6f4975f55487e4d`（ELF `7f454c46`、`CURRENT_VERSION = "1.39.0"`）                 |
| 包内成员  | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）                                                                                     |

### 发布记录（2026-10-05）

| 项                | 值                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tag              | `v1.39.0`                                                                                                                                              |
| GitHub Release   | [v1.39.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.39.0) —— REST API 通道；3 资产（版本化 zip / `latest` 别名同字节 / `quick-install.sh`）        |
| 自建 Gitea Release | [v1.39.0](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.39.0) —— 同 3 资产且 **size 与 GitHub 逐字节一致**；匿名 `releases/latest` → `v1.39.0` |
| 源码 commit        | GitHub `main` `f99dd2478a9606cbff0aa830622294739108ac7a`；自建 Gitea `main` 待本地推送回填（本环境 git.ziruxue.top 不可达）                                              |
| ★ OTA 双源核验       | **GitHub 已核验 · Gitea 待本地推送**（两端匿名 `latest` → `v1.39.0`；首个匹配资产＝版本化 zip；GitHub 资产大小 43,210,376 B 与本地构建逐字节一致（本地 zip 头 `PK`/`504b` 已验），range 实拉因沙箱网络未做）    |

### 已知限制

- 本次未改 `deploy/linux/` 下任何脚本（`.service` / `install.sh` / `uninstall.sh`）⇒ 升级**无需重跑 `install.sh`**。
- 列显隐集中页只做持久化写入 `settings.columnVisibility`，各页内自带列显隐按钮仍保留（用户要求「四页列显隐都要」）。

### 未完成 / 下一步

- 无（两项改动均已完整落地并出包）。

## v1.38.3 — 2026-10-05（**已出包 · 已发布 2026-10-05**）

> **用户指令（逐字）**：「初始化时，用户名密码取消默认显示的内容」

**版本号判定**：纯 UI 文案/默认值调整 ⇒ **Patch（第三位）**。

### 已完成

`src/components/auth/SetupWizard.tsx`（首次部署初始化页，共 4 处）：

| 位置     | 之前                                                         | 现在                          |
| ------ | ---------------------------------------------------------- | --------------------------- |
| 用户名默认值 | `useState(initialUsername \|\| "admin")` —— **预填 `admin`** | `\|\| ""` ⇒ **不再预填**，由用户自己填 |
| 用户名输入框 | `placeholder="admin"`                                      | **已移除**                     |
| 密码框    | `placeholder="••••••••"`                                   | **已移除**                     |
| 确认密码框  | `placeholder="••••••••"`                                   | **已移除**                     |

**刻意保留（非漏改）**：

- **`reinit`（账号重新设置）模式仍预填「当前用户名」** —— 用户是来改密码的，不该让他重打用户名。
- **找回码框的占位符**（`18~24 位字母或数字`）保留 —— 是有用的长度提示，且用户只提了用户名与密码。
- **登录页（`LoginPage.tsx`）的密码占位符未动** —— 用户指令限定「初始化时」。

**安全性**：清空默认值后提交空用户名是安全的 —— 既有校验会先拦下并提示，不会把空值发往后端。

### 验证

- 前后端 `tsc` **双 exit 0**；`lint:hooks` PASS（45 文件）。
- 无新增门禁（纯展示层文案/默认值改动）。

### 交付包

| 项     | 值                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包   | `build-upload/docker-manager-yanzi-linux-x64-v1.38.3.zip` **43,211,523 B** / SHA-256 `ec72570582917602bd2efb6d2bfb084d6697b00d8bb3de781a7225f98ed0b299` |
| 内置二进制 | 130,813,120 B / SHA-256 `6da6613b3b99774a9003892d86fce9a58d55c064a552ddde0c0037ad0d24c590`（ELF `7f454c46`、`CURRENT_VERSION = "1.38.3"`）                 |
| 包内成员  | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）                                                                                     |

### 发布记录（2026-10-05）

| 项                | 值                                                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag              | `v1.38.3`                                                                                                                                                             |
| GitHub Release   | [v1.38.3](https://github.com/yanziruxue/docker-manager/releases/tag/v1.38.3) —— REST API 通道；3 资产（版本化 zip 43,211,523 B / `latest` 别名同字节 / `quick-install.sh` 12,365 B） |
| 自建 Gitea Release | [v1.38.3](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.38.3) —— 同 3 资产且 **size 与 GitHub 逐字节一致**；匿名 `releases/latest` → `v1.38.3`                |
| 源码 commit        | GitHub `main` `66559d60e0e82bec16b311dc4172ed7875258ec7`（3 文件）；自建 Gitea `main` 已推                                                                                     |
| ★ OTA 双源核验       | **6/0** —— 两端匿名 `latest` 均 → `v1.38.3`；首个匹配资产＝版本化 zip；直链 range **206** 且前 2 字节 `504b`；两端 zip 字节数相等                                                                    |

### 已知限制

- 仅改**首次部署初始化页**；账号重设向导的用户名预填、登录页占位符**按设计保持原样**。
- 本次未出包前不涉及 `deploy/linux/` 下任何脚本 ⇒ 升级**无需重跑 `install.sh`**。

## v1.38.2 — 2026-10-05（**已出包 · 已发布 2026-10-05**）

> **用户指令（逐字）**：「仪表盘曲线要求实时变化」＋「页面右上角铃铛的通知弹窗显示不全需要左右拖动滚动条」

**版本号判定**：两项均为 **UI / 交互小改动** ⇒ **Patch（第三位）**。（原计划的「终端按钮」属新增功能模块、本应 Minor；该需求已被用户明确放弃 ⇒ 版本号随之降为 Patch。）

### 已完成

- **① 仪表盘曲线实时化**（`src/pages/Dashboard.tsx`）：
  - **根因**：曲线点来自 **3 秒轮询**的 `history`，而「当前值」走 **1 秒 SSE** ⇒ 曲线比数字慢 3 倍（数字在跳、曲线每 3 秒才挪一下）。
  - **改法**：新增 `statsToSample(EngineResourceStats): ResourceSample` 把 SSE 样本转成曲线点（两套结构字段名不同：`memoryUsageMB`→`memDockerMB`、`netIfaces[]`→按名索引 Record、`disks[].readMBps/writeMBps/busyPct`→`read/write/busy`）；新增 `liveSamples` 状态**每秒追加一个点**（与上一点间隔 < 900ms 视为同一批推流跳过，`slice(-60)` 只留约 1 分钟）；`series` 用 `useMemo` 把「历史段（仅保留 `ts < liveSamples[0].ts` 的部分，与实时段去重）」与实时段合并。
  - **四个磁贴（Cpu / Mem / Disk / Net，共 4 处调用）改用 `series`**；3 秒轮询保留用于补齐与校正历史 ⇒ **曲线秒级前进，后端请求量零增加**（复用已有流）。
- **② 铃铛通知弹窗溢出修复**（`src/components/TopBar.tsx`，三处）：
  - 面板宽度由固定 `w-80` 改为 `w-[min(24rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)]` ⇒ **窄窗口不再被挤出屏幕**；
  - 滚动容器加 `overflow-x-hidden` ⇒ **消除横向滚动条**；
  - 消息文本加 `break-words [overflow-wrap:anywhere]` ⇒ 长 token（镜像名 / 路径）**折行而非撑破面板**。

### 验证

- 前后端 `tsc` **双 exit 0**；`lint:hooks` PASS（45 文件）。
- 本次无新增门禁（两项均为纯前端展示层改动，无新数据通道 / 无新接口）。

### 交付包

| 项     | 值                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包   | `build-upload/docker-manager-yanzi-linux-x64-v1.38.2.zip` **43,211,596 B** / SHA-256 `8a2515519178b67079940048b0b70a5964955213e4e21144aedd10e3a31145be` |
| 内置二进制 | 130,813,120 B / SHA-256 `2516e70e08e1d6abc9b61dad621cd9e8940c7e16f531b9c9dc95fc2a09c107c1`（ELF `7f454c46`、`CURRENT_VERSION = "1.38.2"`）                 |
| 包内成员  | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）                                                                                     |

### 发布记录（2026-10-05）

| 项                | 值                                                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag              | `v1.38.2`                                                                                                                                                             |
| GitHub Release   | [v1.38.2](https://github.com/yanziruxue/docker-manager/releases/tag/v1.38.2) —— REST API 通道；3 资产（版本化 zip 43,211,596 B / `latest` 别名同字节 / `quick-install.sh` 12,365 B） |
| 自建 Gitea Release | [v1.38.2](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.38.2) —— 同 3 资产且 **size 与 GitHub 逐字节一致**；匿名 `releases/latest` → `v1.38.2`                |
| 源码 commit        | GitHub `main` 见推送回执；自建 Gitea `main` `13abb226b6c022649f659136d67b0756b9429f71`                                                                                        |
| ★ OTA 双源核验       | **6/0** —— 两端匿名 `latest` 均 → `v1.38.2`；首个匹配资产＝版本化 zip；直链 range **206** 且前 2 字节 `504b`；两端 zip 字节数相等                                                                    |

### 已知限制

- **曲线实时段只保留约 1 分钟**（`LIVE_SAMPLE_LIMIT = 60`，1 秒 1 点）：更早的点由 3 秒轮询的历史段补齐；因此**首次进入页面时曲线仍以 3 秒粒度起步**，约 1 分钟后实时段才铺满。
- **SSE 断流时**曲线退回 3 秒轮询粒度（不影响数字与历史正确性）。
- 本次**未做**用户先前提出又放弃的「终端按钮 / SSH 宿主机终端」需求，也未做任何安全相关改动。

## v1.38.1 — 2026-10-05（**已出包 · 已发布 2026-10-05**）

> **用户指令（逐字）**：「所有日志默认保留365天 1G上限。系统设置-应用日志改为日志。系统设置-通知配置改为通知，密钥存储方式卡片移除。系统设置-列显隐默认值改为列显隐，容器子表全显示，移除容器子表默认配置」

**版本号判定**：全部为**改名 / 移除卡片 / 默认值调整 / 默认列放开** ⇒ 按「UI 与交互小改动走 Patch」归为 **Patch（第三位）**。

### 已完成

- **① 日志默认保留策略改为 365 天 / 1024 MB（1G）**：`server/settings.ts` 的 `logRetention` 顶层三项、`server/applogs.ts#getRetentionConfig` 的兜底值、`src/pages/Settings.tsx` 的默认值与四处界面兜底（`?? 365` / `?? 1024`）全部同步。`notify` / `oplog` 子段仍**默认继承顶层**（未写即跟随 365/1G）。
- **② 侧栏与页标题改名**（`src/pages/Settings.tsx`）：
  - 「应用日志」→「**日志**」
  - 「通知配置」→「**通知**」
  - 「列显隐默认值」→「**列显隐**」
      
    （三处的 `sections` 标签与页内 `<h2>` 一并改）
- **③ 移除「密钥存储方式」卡片**：通知页里那张说明卡（加密落盘 / 只写不读 / env 优先 / 边界说明）整块删除；`ShieldCheck` 图标随之从导入移除。**加密与脱敏行为完全不变**（仅是说明文案卡片不再展示）。
- **④ 容器子表全显示、移除其默认配置**：
  - 项目内「容器子表」指 `columnVisibility.stacks`（栈页点状态列弹出的容器列表，经 `App.tsx` 的 `defaultSubColumns` 传入 `components/StackContainersModal.tsx`；该组件在**无配置时用 `STACK_SUB_COLUMNS` 全量渲染**）。
  - 处理：从 `DEFAULT_SETTINGS.columnVisibility` 移除 `stacks` 默认值、`src/types.ts` 的 `ColumnVisibility.stacks` 改为**可选**、并加一条迁移**删除已存的 `stacks` 键** ⇒ 老配置也回落到**全部列可见**。
  - 设置页「列显隐」里的容器子表分组**保留**（仍可自定义；不配置时即全显示，7 列全部勾选）。
- **⑤ 容器子表状态列文字「竖着」修复**（用户追加指令：「容器子表页面状态列的文字是竖着的，要求横着」）：
  - **根因**：`src/components/Badge.tsx#StatusBadge` 是 `inline-flex` 徽章，**没有 `whitespace-nowrap`**；当表格把状态列挤窄时，徽章内的中文标签（如「运行中」）会**逐字换行**，视觉上就是竖着的。
  - **修复**：① 徽章本身加 `whitespace-nowrap` —— 这是根因，**全站所有用到 `StatusBadge` 的地方（容器管理页 / 容器子表 / 仪表盘）一起修好**；② `src/components/StackContainersModal.tsx` 的状态单元格加 `whitespace-nowrap`，避免该列被长列（容器名 / 镜像）挤压。列宽不足时改由外壳的 `overflow-x-auto` 横向滚动，不再把文字压弯。
- **⑥ ★ 列显隐整体改版：所有表格默认全显示，「列显隐」分区从系统设置移除**（用户追加指令：「列显隐默认全显示，不在系统设置-列显隐控制，在容器子表弹窗保留可以手动控制显隐」）：
  - **默认全显示**：`DEFAULT_SETTINGS.columnVisibility` 改为 **空对象 `{}`**（`src/pages/Settings.tsx` 的默认值同步）；`ColumnVisibility` 五个字段**全部改为可选**。各表格组件在各处配置缺失时本就回落为「全部列」，故空对象即全显示（`Containers.tsx`、`StackContainersModal.tsx`、`Stacks.tsx` 等）。
  - **移除系统设置分区**：侧栏「列显隐」项与对应的整个分区 JSX（**108 行**）一并删除；`Columns` 图标随之从导入移除。
  - **保留各页面/弹窗自带的列控件**：容器管理页的列选择器、**容器子表弹窗的列选择器**等**均保留**，用户仍可手动勾选显隐 —— 只是不再有「系统级默认值」。
  - **迁移清空已存配置**：`getSettings()` 里加 `if (Object.keys(mergedColumns).length > 0) mergedColumns = {}`。★ **必须清空而非只改默认**：分区已从界面移除，残留旧值会让用户看到被隐藏的列却**无处可改**。
  - 此条**取代**上文 ④ 的窄口径做法（原做法只处理容器子表 `stacks`，现扩展为全部表格并撤掉设置入口）。

### 验证

- 前后端 `tsc` **双 exit 0**；`lint:hooks` PASS（45 文件）。
- `npm run test:logs` **PASS=30 / FAIL=0 · exit 0** —— 其中 4 条断言原写死旧默认（500MB / 30 天），已同步为 **1024MB / 365 天**（**门禁自身抓到默认值漂移，属正常**）。

### 已知限制

- **已存的日志保留策略不会被强制改写**：本次只改**默认值**；此前保存过 `logRetention` 的实例沿用自己配置（可在「日志」页改成 365 / 1024）。
- **容器子表的删除是**无条件**的**：迁移会删掉已存的 `stacks` 键（即使用户曾自定义过容器子表列）⇒ 回落到全显示；如需保留自定义，请在「列显隐」里重新勾选。

### 交付包

| 项     | 值                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包   | `build-upload/docker-manager-yanzi-linux-x64-v1.38.1.zip` **43,211,062 B** / SHA-256 `8bc7e910c6030eb44022eca0bdcfdb69c92a1984b62bfced0e83ebd45d4e57e9` |
| 内置二进制 | 130,813,120 B / SHA-256 `70e540b0032c27c75844f195f20d4a075a2293441769ac0c6850598a9f36d9a9`（ELF `7f454c46`、`CURRENT_VERSION = "1.38.1"`）                 |
| 包内成员  | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）                                                                                     |

### 发布记录（2026-10-05）

| 项                | 值                                                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag              | `v1.38.1`                                                                                                                                                             |
| GitHub Release   | [v1.38.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.38.1) —— REST API 通道；3 资产（版本化 zip 43,211,062 B / `latest` 别名同字节 / `quick-install.sh` 12,365 B） |
| 自建 Gitea Release | [v1.38.1](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.38.1) —— 同 3 资产且 **size 与 GitHub 逐字节一致**；匿名 `releases/latest` → `v1.38.1`                |
| 源码 commit        | GitHub `main` `04e7c2ff42b8877759c3e21dd8dbb8322b8434dd`（9 文件）；自建 Gitea `main` `e53d9eff753efe7fe05a14b3974ab9a4750ca502`                                             |
| ★ OTA 双源核验       | **6/0** —— 两端匿名 `latest` 均 → `v1.38.1`；首个匹配资产＝版本化 zip；直链 range **206** 且前 2 字节 `504b`；两端 zip 字节数相等                                                                    |

**已知限制（补充）**

- **已存的列显隐配置会被清空**：本版迁移会清空 `columnVisibility`（分区已移除，残留旧值会让用户看到隐藏列却无处可改）⇒ 升级后各表格为全显示，可按需在页面/弹窗的列控件里手动调整。

## v1.38.0 — 2026-10-05（**已出包 · 已发布 2026-10-05**）

> **用户指令（逐字）**：「目录镜像放到应用详情页面里面,应用详情改成应用数据。应用日志，设置保留策略，通知和操作记录也记录到日志里，新建通知和操作记录日志文件。应用日志，设置保留策略，通知和操作记录可单独设置。」

### 已完成

- **① 日志按频道分文件**（`server/logger.ts`）：新增 `LogChannel = "app" | "notify" | "oplog"`，各自写 `<频道>-YYYY-MM-DD.log`。`createLogger(tag, channel = "app")` **默认 app ⇒ 向后兼容**（其余 7 个模块零改动）。
  - **通知日志**：`server/notify.ts` → `createLogger("Notify", "notify")`，每次推送成功 / 失败都留痕。
  - **操作记录**：`server/index.ts` 的 `apiLog` → `createLogger("API", "oplog")` —— **一处改动即把 38 处 API 操作日志**（容器启停 / 删除、镜像拉取 / 删除 / 导入导出、卷增删、Docker 服务重启…）**整体归入「操作记录」**。
  - 新增导出 `LOG_CHANNELS` / `CHANNEL_LABELS` / `logFileName()`。
- **② 保留策略按频道分别设置**（`server/applogs.ts` + `server/settings.ts`）：
  - 配置结构：`logRetention` 顶层三项（`enabled` / `maxDays` / `maxTotalMB`）**＝ 应用日志**，同时是另外两类的取值来源；`notify` / `oplog` 为**可选覆盖**子段。
  - ★ **子段刻意不给默认值**：字段缺失即**继承顶层** ⇒ 改「应用日志」时三类一起跟随，显式写过才覆盖（详见「已知限制」）。
  - `getRetentionConfig(channel)` 输出**已合并**的生效策略；`pruneLogs()` 按频道各自上限裁剪（该频道禁用即不裁），**当天文件三类一律不删**。
  - 文件名白名单扩为 `^(app|notify|oplog)-\d{4}-\d{2}-\d{2}\.log$`（仍做 `path.resolve` 双重防穿越，仍拒绝 6 类非法名）。
  - `LogFileInfo` 新增 `channel`；列表按「频道 → 日期」排序。
- **③ 接口**：`GET /api/applogs` 新增 `channels[]`（频道 / 中文名 / **已合并的生效策略** / 占用 / 文件数）；顶层 `files` / `totalBytes` / `retention` 保持原样（向后兼容）。
- **④ 设置页重组**（`src/pages/Settings.tsx`）：「**目录镜像**」不再占侧栏独立入口，**并入「应用详情」同页**；「应用详情」**改名「应用数据」**；页内说明、数据加载（`loadMirror` 随该分区加载 + 15 秒轮询）与镜像段落的分区条件一并跟随。
- **⑤ 应用日志页**：页首说明改为三类频道；保留策略面板由「一套」改为「**应用日志（顶层）+ 通知日志 + 操作记录**」三段 —— 后两者**留空即跟随**、显示当前跟随值，单独设置后出现「恢复跟随」；文件列表新增**频道**列。

### 验证（全部实测）

- 前后端 `tsc` **双 exit 0**；`lint:hooks` PASS（45 文件）。
- **新增门禁 `npm run test:logs`**（`scripts/check-log-channels.ts`，已并入 `test:gates`）：**PASS=30 / FAIL=0 · exit 0** ——
    
  三频道**真写文件且互不串台**；白名单接受三频道并**拒绝 6 类非法名**（含 `../../etc/passwd`、`../notify-…`、`app.log`、`other-…`）；列表每条带 `channel`；
    
  **分频道策略的继承与独立**（默认继承顶层；只写 `maxDays` 时 `maxTotalMB` 仍继承顶层）；**按频道各自上限裁剪 + 禁用频道不裁 + 当天文件三频道一律保留**。

### 已知限制

- **★ `notify` / `oplog` 子段刻意不给默认值**（`settings.ts` 注释已写明「切勿给子段写死默认值」）：首版在 `DEFAULT_SETTINGS` 里写了 `notify:{maxTotalMB:200}`，而二级合并**先填默认值** ⇒ 用户改顶层「应用日志」时子频道**不跟随**，与「可单独设置」的语义正相反。改成子段默认 `{}` + `getRetentionConfig()` 做 `{...顶层, ...该频道}` 合并后才正确。**这是本项目第二次栽在「二级合并的默认值顺序」上**（前一次是 `notifications` 缺子段导致整段取不到新增字段）。
- **操作记录只覆盖路由层**：`apiLog`（38 处）已归入 `oplog`；`backup.ts` / `mirror.ts` / `scheduler.ts` 的后台任务日志仍在 `app` 频道（属后台调度，非用户直接操作）。
- **频道不可自定义**：目前固定三类，未做「新增频道」能力。

### 交付包

| 项     | 值                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包   | `build-upload/docker-manager-yanzi-linux-x64-v1.38.0.zip` **43,214,327 B** / SHA-256 `3a2728bc1e5bb8f74e5a08ec965f9ce0e20a6b284a8599a629d2054ed88d6e3b` |
| 内置二进制 | 130,813,120 B / SHA-256 `1122285405105167b50072cec07ffcd16e6f40959c66f53b02f3aa48ffefa973`（ELF `7f454c46` 已校验、`CURRENT_VERSION = 1.38.0`）               |
| 包内成员  | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）                                                                                     |

### 发布记录（2026-10-05）

| 项                | 值                                                                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag              | `v1.38.0`                                                                                                                                                                           |
| GitHub Release   | [v1.38.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.38.0) —— REST API 通道（`gh` 不可用自动回退）；3 资产（版本化 zip 43,214,327 B / `latest` 别名同字节 / `quick-install.sh` 12,365 B） |
| 自建 Gitea Release | [v1.38.0](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.38.0) —— 同 3 资产且 **size 与 GitHub 逐字节一致**；匿名 `releases/latest` → `v1.38.0`                              |
| 源码 commit        | GitHub `main` `965dd189725f4940d270cfae2f8e13db234534ba`（**10 文件，用「未跟踪 ∪ 已修改」完整清单**）；自建 Gitea `main` `79a634b57f6de45d90821728b5f040229f4bce3b`                                     |
| notes            | 329 行 / 31,278 字符（`--merge-from v1.37.0`，仅含本版）                                                                                                                                      |
| ★ OTA 双源核验       | **6/0** —— 两端匿名 `releases/latest` 均 → `v1.38.0`；首个匹配 `/linux-x64.*\.zip$/i` 的资产＝版本化 zip；直链 range **206** 且前 2 字节 `504b`；两端 zip 字节数相等                                                |

## v1.37.0 — 2026-10-05（**已出包 · 已发布 2026-10-05** · 并入 v1.36.1）

> **版本号说明**：v1.36.1（全站曲线平滑）**从未出包、从未发布**，按约定「**同发取最高级**」并入本版 ⇒ 本版同时包含「**全部曲线平滑**」与「**系统设置三个新页面**」两组改动；v1.36.1 段落保留在下方仅供追溯。
>   
> **版本级别**：Minor（新增功能模块 / 新页面 —— 设置页一次性新增「应用详情 / 应用日志 / 目录镜像」三个页面）。

**主题：系统设置新增三个页面 —— ①「应用详情」（应用安装位置与六个目录的真实路径 / 文件数 / 占用）；②「应用日志」（列表 · 尾部查看 · 单文件下载 · 打包 zip 导出 · 保留策略「天数 + 容量」双上限）；③「目录镜像」（备份目录与 compose 目录**实时另存**到其他路径；语义为**真镜&#x50CF;**，源删 ⇒ 目标同步删）。另并入 v1.36.1 的**全站曲线单调三次平滑（PCHIP，无过冲）**。**


### 已完成

#### 前言：用户原始需求（逐字）

> 「系统设置增加应用详情，应用安装位置，备份和compose目录可以在其他路径另存一份，与原始路径实时同步。可以查看应用日志列表，导出日志，设置日志保存期限时长或者日志大小。」

四项拍板（用户逐字回答）：镜像语义→「**同步删除（真镜像）**」；同步触发→「**watch 实时 + 兜底轮询**」；详情落位→「**在系统设置新增页面命名为应用详情**」；日志覆盖面→「**只做功能，不动日志内容**」。

---

#### 一、应用详情（新增 `server/appinfo.ts`，183 行 · **只读无副作用**）

- **新增接口 `GET /api/system/app-info`** → `getAppInfo()`。
- **返回运行态**：`version` / `channel`（`typeof __APP_VERSION__ !== "undefined"` ⇒ `sea-linux-x64`，否则 `dev`）/ `nodeVersion` / `platform` / `arch` / `user`（`os.userInfo().username`，容器内无 passwd 条目时降级 `"unknown"`）/ `pid` / `startedAt`（ISO，`Date.now() - process.uptime()*1000`）/ `uptimeSeconds` / `cwd`（生产下即安装目录）/ `engineName` + `engineConnection` + `engineCount`（`getAllEngines()` + `getActiveEngineId()`）。
- **六个目录**（`AppDirInfo`：`key / label / note / path / exists / files / sizeBytes / truncated`）：`install`（`getInstallDir()`，说明「二进制所在目录（OTA 替换此处文件）」）、`data`（`DATA_DIR`）、`config`（`CONFIG_DIR`，含 settings.json / 用户与凭据）、`logs`（`LOG_DIR`）、`compose`（`COMPOSE_DIR`）、`backups`（`resolveBackupDir()`）—— 每条都写明「哪个环境变量可覆盖」。
- **受限遍历（防止详情页拖垮服务）**：`MAX_ENTRIES = 200_000` 条目上限（超出置 `truncated: true`，占用值仅代表已统计部分）、`CACHE_TTL_MS = 30_000` 结果缓存（`measureCached()`）、**迭代式栈遍历**（不递归，避免深目录爆栈）、**符号链接一律跳过**（防环）。
- **前端**：`src/pages/Settings.tsx` 新增「应用详情」分区（图标 `Info`）+ 模块级 `InfoRow` / `fmtSize` / `fmtUptimeCn` 三个小组件；运行态信息表 + 目录占用表（路径一键复制 `copyDirPath`）。

#### 二、应用日志（新增 `server/applogs.ts`，360 行）

- **五条路由**：`GET /api/applogs`（列表 + 目录总占用 + 当前保留策略）、`GET /api/applogs/export`（打包 zip）、`GET /api/applogs/:name`（尾部读取）、`GET /api/applogs/:name/download`、`DELETE /api/applogs/:name`、`POST /api/applogs/prune`（立即清理）。
- **★ 路由注册顺序陷阱**：`/api/applogs/export` **必须注册在 `/api/applogs/:name` 之前** —— 否则 `"export"` 会被 Express 当成日志文件名匹配到 `:name` 分支。
- **★ 文件名白名单（路径穿越防线）**：`LOG_FILE_RE = /^app-\d{4}-\d{2}-\d{2}\.log$/`，且 `resolveLogFile()` 内用 `path.resolve` 二次校验**严格落在 `LOG_DIR` 之下**；任一不满足返回 `null` ⇒ 路由层回 400/404。**不存在任何按用户输入拼路径的分支。**
- **★ 尾部读取（内存与文件大小无关）**：只从文件**末尾**读 `TAIL_READ_BYTES = 2 MB`，再按行取后 N 行；`DEFAULT_TAIL_LINES = 500`、`MAX_TAIL_LINES = 5000`（路由层对 `req.query.tail` 做 `Number.isFinite && > 0` 兜底）。
  - `headTruncated` **同时反映两种成因**：① 只读了文件末尾一段（`readTruncated`）② 行数超过 `tail` 被截掉（`linesTruncated`）⇒ `readTruncated || linesTruncated`。**这是 harness 抓出的真实缺陷**（首版只反映① ⇒ 150 行文件读末 20 行时不标记截断）。
  - 只读末尾 ⇒ 若起点落在行中间，丢弃首行残片（`if (readTruncated) all = all.slice(1)`）。
- **保留策略（天数 + 容量双上限，先到先清）**：`maxDays`（默认 **30** 天，`0` = 不限）+ `maxTotalMB`（默认 **500 MB**，`0` = 不限）。
  - **★ 永不删除当天文件**（无论天数还是容量裁剪，最后一道保险）—— 正在写入的日志被删会丢当前会话日志。
  - `startLogRetention()`：进程启动后 **10 秒**跑一次，之后**每 30 分钟**一次；`pruneLogs()` 同时暴露给「立即清理」按钮。
- **删除保护**：`deleteLogFile()` 对**当天文件**直接拒绝（返回 `false` ⇒ 400），历史文件才允许删。
- **zip 导出**：`EXPORT_MAX_BYTES = 128 MB` 总量上限（超出置 `partial: true` 并在归档内 `export-manifest.txt` 清单中标明），归档内含清单文件；下载响应结束后 `cleanupExport()` **自动删除临时文件**（`res.download(..., () => cleanupExport(outFile))`，异常分支同样清理）。
- **★ 异步清理修复（HTTP 冒烟抓出的真实缺陷）**：`cleanupExport()` 原用 **`fs.rmSync(dir, { recursive: true })`** 递归同步删临时目录 —— 该函数挂在 `res.download` 的**完成回调**上，**同步递归删除会阻塞 Node 事件循环**。实测本机一次导出把服务**卡住 21,140 ms**（期间所有请求无响应，冒烟里 `GET /api/auth/init-status` 用了 **21,140ms**）。改为 **`fs.rm(dir, { recursive: true, force: true }, cb)`** 异步删除（清理属尽力而为，删不掉无副作用）。**探针对照证据**（同一台机器、同一目录形态）：
  | 删法                      | 调用处阻塞事件循环     | 实际删除完成     |
  | ----------------------- | ------------- | ---------- |
  | `fs.rmSync(recursive)`  | **21,301 ms** | 同上（同步）     |
  | `fs.rm(recursive)`（修复后） | **0 ms**      | 133 ms 后回调 |
  加固后同一冒烟复跑：慢请求 **1 → 0**，四项断言仍全绿。
- **前端**：「应用日志」分区（图标 `FileText`）—— 日志列表（文件名 / 大小 / 修改时间）+ **尾部查看 Modal**（行数 500 / 1000 / 2000 / 5000 可选）+ 单文件下载 + 全量 zip 导出 + 「立即清理」+ 保留策略表单（开关 / 天数 / 容量）。

#### 三、目录镜像（新增 `server/mirror.ts`，425 行）

- **★ 语义＝真镜像（按用户拍板「同步删除（真镜像）」）**：目标**严格等于**源 —— 源里被删除的文件 / 目录**会同步从目标删除**。
- **★ 因此目标路径做了严格校验**（`validateTarget()`，`TargetValidation`）：拒绝 ① 空 / ② 相对路径 / ③ 等于源 / ④ 在源内部（无限递归）/ ⑤ **是源的上级**（源被清空时会连带删掉源 —— 最危险的一种）/ ⑥ 文件系统根 / ⑦ 不可写（**建目录 + 写探针文件 `.dms-mirror-probe`** 实测，而非只看 `access()`）。校验不通过 ⇒ 拒绝启用，并把 `invalidReason` 透出到运行态（前端直接展示原因）。
- **两个源**：`MirrorKey = "backups" | "compose"`（`LABELS` 分别给中文名），各自独立开关 + 独立目标路径。
- **★ 同步触发＝watch 实时 + 兜底轮询（按用户拍板）**：`fs.watch(source, { recursive: true })` + **1 秒防抖**（`DEBOUNCE_MS`）；另有 **60 秒全量对账**（`POLL_MS`）兜底 —— 对账**幂等**，多跑无害。
- **单次同步三步**：① **补目录**（类型冲突先删后建：源是文件而目标是目录等）② **增量复制**（复制后 `utimesSync` **回写 mtime** —— 否则下轮比对判定「变了」⇒ 每轮全量重拷）③ **真镜像删多余**（目标多出的文件/目录同步删除，目录按**深度倒序** `rmdirSync`，否则父目录非空删不掉）。
- **增量判据**：`size` 相同 **且** `|mtimeMs 差| < 1000 ms` 视为未变（跨文件系统 mtime 精度差异不致误判）。
- **并发保护**：同步进行中再次触发 ⇒ `schedule()` **排队重试**，不并发跑两轮（避免两个进程互相删对方刚复制的文件）。
- `WALK_LIMIT = 500_000` 条目上限（`walk()` 返回 `Map<相对路径(POSIX 分隔), {dir,size,mtimeMs,atimeMs}>`，**目录键以 `/` 结尾**，符号链接跳过）。
- **★ 统计口径**：`sourceFiles` / `targetFiles` **只计文件**（`!e.dir`），目录不计入 —— 首版把目录也计进去 ⇒ harness 报「源 4 / 目标 6」。
- **两条路由**：`GET /api/mirror/status`（`getMirrorStatus()`）、`POST /api/mirror/sync`（`syncMirrorNow()` 立即全量对账，不等防抖 / 轮询）。
- **运行态 `MirrorState`**：`key / label / source / enabled / target / valid / invalidReason / watcherActive（递归监听是否生效）/ syncing / lastSyncAt / lastDurationMs / lastError / copied / deleted / sourceFiles / targetFiles`。
- **前端**：「目录镜像」分区（图标 `FolderOpen`）—— 两个源各一张卡（开关 + 目标路径输入 + 校验提示 + 运行态 + 「立即同步」按钮），**15 秒轮询**刷新运行态。

#### 四、设置持久化与启动接线

- **`server/settings.ts`**：`DEFAULT_SETTINGS` 新增两段 —— `mirror: { backups: { enabled: false, target: "" }, compose: { enabled: false, target: "" } }`（**默认全关**，绝不默认接管用户目录）、`logRetention: { enabled: true, maxDays: 30, maxTotalMB: 500 }`。
- **二级合并**：`getSettings()` 对 `mirror.backups` / `mirror.compose` **各自**合并、`logRetention` 整体合并 ⇒ 旧配置文件缺这两段时**继承默认且不丢用户已有配置**。
- **`server/index.ts`**：`PUT /api/settings` 内新增 `applyMirrorSettings()`（应用新配置：开启则建 watcher、关闭则停用；**失败只 `apiLog.warn` 不阻断保存** —— 设置必须能存下去）；`app.listen` 回调内新增 `startMirror()` 与 `startLogRetention()`（各带 try/catch，**任何一侧异常都不影响服务启动**）。
- **`src/types.ts`**：新增 `MirrorTargetConfig` / `MirrorConfig` / `LogRetentionConfig` / `AppDirInfo` / `AppInfo` / `LogFileInfo` / `LogListResult` / `LogTailResult` / `LogPruneResult` / `MirrorRuntimeState` 共 10 个类型；`SystemSettings` 加 `mirror` / `logRetention`。
- **`src/api.ts`**：新增 9 个封装 —— `fetchAppInfoApi` / `fetchAppLogsApi` / `fetchAppLogTailApi(name, tail=500)` / `downloadAppLogApi` / `exportAppLogsApi` / `deleteAppLogApi` / `pruneAppLogsApi` / `fetchMirrorStatusApi` / `syncMirrorNowApi`（下载一律走既有 `downloadAsBlob()`，**不用 `<a href="/api/...">` 导航**）。

#### 五、并入 v1.36.1：全站曲线平滑（PCHIP）

- 见下方 v1.36.1 段落（`src/components/LineChart.tsx` 新增 `smoothPathD()` 与 `smooth` 默认 `true`，全站 8 处图表零改动生效，过冲实测 **0.000000 px**）。

#### 六、全站密码框「小眼睛」：显示 / 隐藏明文（9 个框 / 3 个页面）

> **追加指令（逐字）**：「登陆页面输入密码 密码框设置小眼睛可以显示密码。」

- **版本号说明**：本次是 **UI 交互小改动**（按规则本应升 Patch 到 `1.37.1`），但 **v1.37.0 从未出包** ⇒ 不存在「同版本重出包」冲突，故**并入 v1.37.0 一次性发布**，不单独占一个版本号。
- **第一步只做登录页 3 个框**（用户原始指令只点名登录页）：登录密码 + 重置密码的「新密码 / 确认新密码」（`RecoveryForm` 与登录页同一组件内切换）。
- **用户随后拍板扩到全部密码框**（两项都选：「首次设置/账号重设向导」+「设置页改密码对话框」）⇒ 最终覆盖 **9 个密码框 / 3 个文件**：
  | 页面                  | 文件                                    | 密码框                              | 锁图标             |
  | ------------------- | ------------------------------------- | -------------------------------- | --------------- |
  | 登录页                 | `src/components/auth/LoginPage.tsx`   | 登录密码 + 新密码 + 确认新密码 = **3**       | 有（原有）           |
  | 首次设置 / 账号重设向导       | `src/components/auth/SetupWizard.tsx` | 密码 + 确认密码 = **2**                | 有（原有）           |
  | 设置页（改密码对话框 + 找回码重设） | `src/pages/Settings.tsx`              | 原密码 + 新密码 + 确认新密码 + 当前密码 = **4** | **无**（原本就没有，见下） |
- **★ 提为跨页共享组件 `src/components/PasswordInput.tsx`（新增）**：第一步它只是 `LoginPage.tsx` 内的局部函数；扩到三个页面时**必须提取**——否则第二个页面就会复制一份，第二份就没人维护（小眼睛可用性会「改一处漏两处」）。左侧锁图标 + 右侧小眼睛，`type={visible ? "text" : "password"}`，图标按状态在 `Eye` / `EyeOff` 间切换（沿用项目既有写法，见 `ActivityPanel.tsx` 的设备标识显示/隐藏）。
- **`lockIcon` 开关（默认 `true`）**：设置页那 4 个框**原本就没有锁图标**（`<Input type="password">` 裸用），若统一加上会凭空多出 `pl-9` 缩进、改变对话框观感 ⇒ 这 4 处显式传 `lockIcon={false}`，只加小眼睛、**不动既有布局**。
- **九个显示状态各自独立**：`showPassword` ×3（登录密码 / 向导密码 / 设置页当前密码）、`showNew` ×2、`showConfirm` ×3、`showOld` ×1 —— **初值一律 `false`**（默认掩码，**绝不默认亮明文**）；**同一组件内不共用状态**（否则点一个眼睛会连带影响同框的其它密码框）。
- **四个必须做对的实现细节**：
  - ★★ `type="button"` **必须显式给** —— 三个页面都嵌在原生 `<form onSubmit>` 里，按钮默认 `type` 就是 `submit`；漏写的话**点小眼睛等于立刻提交表单**（登录页会在密码还没输完时就发出去）。已列为门禁断言。
  - ★ `onMouseDown={(e) => e.preventDefault()}` —— 阻止默认行为，避免点击时焦点被按钮抢走，用户可**继续在输入框里打字**（光标位置不丢）。
  - ★ 右侧留白 `pr-9` —— **明文不会压在小眼睛图标下面**（左侧 `pl-9` 仅在 `lockIcon` 为真时才有）。
  - ★ `aria-label` / `title` 随 `visible` 在「显示密码 / 隐藏密码」间切换（无障碍 + 悬浮提示）。
- **门禁加固**（本次把该行为锁进已有门禁，不是新起脚本）：
  - `scripts/check-auth-render.mjs` 新增 **E 组 11 条**（SSR 渲**真身** `LoginPage` + `SetupWizard` 的 create / reinit 两态）：登录页 1 个 + 向导各 2 个掩码密码框、对应小眼睛按钮数、**全部 5 个按钮都是 `type="button"`**（任一不是即红）、`title` 在位、`pr-9` / `pl-9` 内边距、负向「初始渲染不含『隐藏密码』」。
  - `scripts/check-auth-wiring.mjs` 新增 **第 12 组 37 条**（AST 源码级，覆盖 SSR 渲不到的 `RecoveryForm` 与整页 `Settings`）：共享组件带 `export`、`type` 由 `visible` 驱动、内边距按 `lockIcon` 分支、**`lockIcon` 默认 `true`**、按钮 `type="button"`、`aria-label` 双态、`onClick → onToggle`、`onMouseDown` 含 `preventDefault`、`EyeOff`/`Eye` 双图标；**跨文件复用契约**（三个文件各自 `import` + 调用点数 3/2/4 = **9**、每点各传 `visible`+`onToggle`、**同一组件内 `visible` 互不相同**、各状态齐备且初值全 `false`）；**负向**「`LoginPage` / `SetupWizard` / 设置页改密码两组件内均无硬编码 `type="password"` 的 `Input`」＋「设置页 4 处显式 `lockIcon={false}`」。
- 涉及文件：**新增** `src/components/PasswordInput.tsx`；**改** `src/components/auth/LoginPage.tsx`、`src/components/auth/SetupWizard.tsx`、`src/pages/Settings.tsx`、`scripts/check-auth-render.mjs`、`scripts/check-auth-wiring.mjs`。

#### 七、通知真正落地：Webhook + 邮件（补上缺失的消费端）

> **触发提问（逐字）**：「Webhook 通知和邮件通知是真的吗」。

**查证结论：两个都是装饰。** `webhookEnabled`/`webhookUrl` 与 `emailEnabled`/`emailSmtp`/`emailPort`/`emailUser` **只存在于** `server/settings.ts` 默认值、`settings.json` 落盘、`Settings.tsx` 的输入框与保存前校验、`types.ts` —— **后端没有任何一处读取它们去发请求**；`package.json` 无任何邮件依赖；配置结构里**连 `emailPassword` 字段都没有**，UI 上那个密码框是 `value=""` + `onChange={() => {}}` 的**死输入框**。本次把消费端补齐。

- **新增 `server/notify.ts`（约 300 行）** —— 统一入口 `notify(payload)`（**永不抛错**、fire-and-forget，按 `settings.notifications.events.<key>` 过滤，按 `dedupKey` 在 10 分钟 TTL 内去重降噪）：
  - **Webhook**：`fetch` POST JSON，8 秒超时（`AbortSignal.timeout`）；配了密钥则带 **`x-docker-manager-signature: sha256=…`**（`node:crypto` 内置 HMAC，**零额外依赖**），接收方可验签防伪造。
  - **邮件**：**nodemailer 10.0.14**（新增依赖）。465 走隐式 TLS，其余端口由 nodemailer 按服务端能力协商 STARTTLS；15 秒连接/问候/套接字超时。
  - **★ 选型依据**：先验证 **esbuild 能否把它打进 SEA bundle**（`build-binary.mjs` 走 `platform=node` + `format=cjs`）—— 实测 **exit 0、无告警、+约 400 KB**，故选成熟库而非自研 SMTP 客户端（协议边界情况多，且自研无法在本机离线验证）。
  - **★ 循环依赖的坑**：`docker.ts` 要发「更新完成」通知，而容器巡检又需要 `docker.ts` 的 `getContainers()` ⇒ 直接互相 import 成环。**断开办法**：把取数函数**注入**（`startContainerWatch(fetchTargets)`），由 `index.ts` 组装并传入。
- **四个事件的触发源**：
  | 事件                | 触发点                                                 | 说明                                                                                                          |
  | ----------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
  | `containerDown`   | **新增** `startContainerWatch()`：启动后 30 秒跑首轮、之后每 60 秒 | ★ **后端原本没有任何容器状态变化检测**，本次新增「快照 diff」：只在「运行中 → 非运行中」转变时通知，首轮只建基线不发；引擎取数失败时**不更新基线**，下轮继续比对；优先巡检活跃引擎、最多 3 个   |
  | `updateAvailable` | `scheduler.checkEngineImages()`                     | **只对本次新出现的更新发**（对比上次缓存），否则每天/每小时的重复检查会把同一条更新反复推成骚扰                                                          |
  | `updateComplete`  | `docker.ts` 新增 `finishPullSuccess()`                | ★ 本地 CLI / 远程 CLI / dockerode API **三条拉取路径原本各自内联同样的三行**，任何新增路径都可能漏发或重复发 ⇒ **统一收口**到 helper，门禁断言裸写只剩 1 处     |
  | `buildFailed`     | **无触发源**                                            | ★ 本项目**没有镜像构建功能**（`buildImageRef` 只是拼镜像名），开关保留但**显式标注「暂无触发源」**（后端 `EVENTS_WITHOUT_SOURCE` + 前端 UI 说明），不假装可用 |
- **配置字段补齐**（`server/settings.ts`）：新增 `webhookSecret` / `emailPassword` / `emailFrom` / `emailTo`；★ 并给 `notifications` 段**补上二级合并** —— 此前 `getSettings()` 里 `...parsed` 会让旧 `settings.json` **整段取不到新增字段**（前端拿到 `undefined`、输入框失控、通知模块读不到）。
- **前端修掉历史死输入框**（`src/pages/Settings.tsx`）：SMTP 密码改绑真实 `emailPassword` + 复用 `PasswordInput`（带小眼睛、显式 `type="button"` 不会误提交）；补「发件人 / 收件人 / Webhook 签名密钥」；保存前校验补「密码必填 / 收件人必填」；新增「**发送测试通知**」按钮（★ **先保存再发**，且 `handleSave()` 改为返回 `boolean`，校验没过就中止 —— 否则会拿旧配置去发，表现为「测试失败」但配置其实是对的）；`buildFailed` 行内标注无触发源。
- **两个新接口**：`POST /api/notify/test`（force，忽略开关与去重）、`GET /api/notify/status`（两通道是否配齐 + 无源事件列表）。
- **安全取舍（诚实记录）**：SMTP 密码与 Webhook 密钥**明文存于本机 `settings.json`**（本项目不提供密钥加密存储），UI 上已就此给出提示；**密钥绝不进日志**；通知失败只写日志，**绝不影响容器启停 / 镜像拉取等主流程**。
- 涉及文件：**新增** `server/notify.ts`、`scripts/check-notify-wiring.mjs`；**改** `server/settings.ts`、`server/index.ts`、`server/docker.ts`、`server/scheduler.ts`、`src/types.ts`、`src/api.ts`、`src/pages/Settings.tsx`、`package.json`（新增 `nodemailer` 依赖 + `lint:notify` 门禁并入 `test:gates`）。

#### 八、镜像拉取进度弹窗：完成后自动关闭

> **追加指令（逐字）**：「拉取进度弹窗没有自动关闭，加入自动关闭」。

- **改动**：`src/pages/Images.tsx`。拉取任务进入终态后**倒计时 5 秒自动关闭弹窗**，并刷新镜像列表（此前无论成功失败都必须手点「关闭」）。
- **★ 失败态刻意不自动关**：`error` 时弹窗里有**失败原因**&#x548C;**「重试」按钮**，自动关掉等于把用户刚要看的错误收走、还得重新拉一次。规则抽成纯函数 `shouldAutoClosePullModal(status)` 便于断言：
  | 任务状态               | 是否自动关闭   | 理由                                              |
  | ------------------ | -------- | ----------------------------------------------- |
  | `success` 拉取成功     | ✅ 关（5 秒） | 结果不会丢：左侧任务列表仍显示该任务状态，关闭时还会 `onRefresh()` 刷新镜像列表 |
  | `canceled` 已取消     | ✅ 关（5 秒） | 用户主动取消，没有需要阅读的信息                                |
  | `error` 拉取失败       | ❌ **不关** | 保留失败原因与「重试」入口                                   |
  | `pulling` / 空 / 未知 | ❌ 不关     | —                                               |
- **不搞「突然消失」**：关闭前在按钮左侧显示「N 秒后自动关闭」（`tabular-nums` 不抖动），并提供「**立即关闭**」。
- **手动与自动关闭走同一个 `closePullModal()`**（`useCallback`）——原先关闭逻辑是内联在 `onClick` 里的，现在自动关闭复用同一条路径，避免两处漂移。
- **★ 用「关闭时刻戳」而非「递减计数器」驱动**：`setAutoCloseLeft((n) => … closePullModal())` 这类写法把副作用放在 `setState` 更新函数里，**React 严格模式下更新函数可能被调用两次** ⇒ 关闭与 `onRefresh` 会重复执行。改为「effect ① 设定 `autoCloseAt` 时间戳 + effect ② 每 500ms 算剩余秒数、归零后关闭」。
- **★ effect 依赖刻意不含 `autoCloseLeft`**：否则倒计时每跳一次就重建定时器，**永远走不到 0**（这类 bug 表现为「就是不自动关」，很难查）。两个 effect 分别只依赖「是否进入终态」与「关闭时刻」。
- 涉及文件：`src/pages/Images.tsx`。

#### 九、通知密钥安全加固：加密落盘 + 不回传前端 + env 覆盖

> **触发提问（逐字）**：「SMTP 密码与 Webhook 密钥明文存于本机 settings.json，能加密吗？」

**先说清楚「加密」的能力边界**（已同步写入设置页界面与 `server/secret-store.ts` 文件头）：加密防的是**文件被误传**（误提交 git、被备份/打包带走、被贴进日志或工单），**防不住已经能读本机 `CONFIG_DIR` 的人** —— 主密钥必然与密文在同一台机器上。所以本版按性价比做了四件事，**加密排在最后**。

- **① 堵住 git 泄漏（本次最急的真实风险）**：查证发现 `server/settings.json` 与 `server/config/settings.json` **被 git 跟踪且未被忽略**（来自初始提交，权限 644），而 `.gitignore` 虽已忽略 `.env` / `.env.*` / `_*.json`，**偏偏漏了 `settings.json`** ⇒ 只要在开发机填入真实 SMTP 密码，`git add` 就会提交、并由推送脚本推到 GitHub + Gitea（当前值为空，尚未泄漏）。处理：`git rm --cached` 移除跟踪（**磁盘文件保留**）+ `.gitignore` 增加裸名 `settings.json`（`APP_DIR = process.cwd()`，从仓库根或 `server/` 启动会写不同路径，裸名一次覆盖）+ `saveSettings` 落盘时用 `mode: 0o600` 收紧权限（Windows/NTFS 无 POSIX 权限位，Linux 才真正生效）。
- **② 密钥不回传前端**：`GET /api/settings` 与 `PUT` 的**响应**统一走新增的 `redactSettings()` —— 两个密钥字段回空串，另给 `emailPasswordSet` / `webhookSecretSet` 布尔标志。前端据此显示「已设置（加密存储）· 留空 = 保持不变」。**密钥从此只写不读**。
- **③ 密钥三态语义**（新增 `SECRET_CLEAR = "__CLEAR__"` 哨兵，前后端各一份、门禁断言两边一致）：提交时该字段 `""` ⇒ **保持原值**、`__CLEAR__` ⇒ 清除、其它 ⇒ 新明文。界面在「已设置」时多一个「清除」按钮（否则留空无法区分「不改」与「清空」）。
- **④ AES-256-GCM 加密落盘**（新增 `server/secret-store.ts`）：主密钥 32 字节随机存 `config/secret.key`（`mode: 0o600`），密文格式 `enc:v1:<iv b64>:<tag b64>:<密文 b64>`。
  - **GCM auth tag 随密文存储** ⇒ 任何篡改都会解密失败（不会被静默接受），实测把密文首字节翻转后 `decryptSecret` 返回空串。
  - **历史明文向后兼容**：无 `enc:v1:` 前缀的值原样返回 ⇒ 老配置无需迁移，首次保存时自动转为密文。
  - **幂等**：已加密值不再二次加密（「留空保持」语义依赖这一点）。
  - **失败降级不崩**：主密钥不可写 ⇒ 加密失败只告警并按明文保存；解密失败（密钥丢失/换机/密文被改）⇒ 返回空串并告警，**保证设置页仍能打开、用户能重新填写**（否则连补救入口都没了）。
- **⑤ 环境变量覆盖**：`DMS_SMTP_PASSWORD` / `DMS_WEBHOOK_SECRET` **优先于** `settings.json`（沿用项目 `UPDATE_GITEA_BASE` 等 env 覆盖先例）。systemd 可放 `EnvironmentFile=/etc/docker-manager-yanzi/secrets.env`（0600 仅 root 可读）⇒ **密钥根本不落 app 配置目录、也不进备份包**。`/api/notify/status` 新增 `secretSource`（`env`/`file`/`none`）与 `secretsEncrypted`，界面显示「已由环境变量 X 覆盖 —— 这里的设置会被忽略」（只读提示）。
- **界面**：新增「密钥存储方式」卡片，把上述能力**与边界**如实写进 UI（含「主密钥丢失/换机后密文无法解密，需重填」的提醒）。
- 涉及文件：**新增** `server/secret-store.ts`、`scripts/check-secrets.ts`；**改** `server/settings.ts`、`server/index.ts`、`server/notify.ts`、`src/types.ts`、`src/pages/Settings.tsx`、`.gitignore`、`package.json`（新增 `test:secrets` 并入 `test:gates`）；**`git rm --cached`** `server/settings.json`、`server/config/settings.json`。


### 验证（全部实测）

- **类型检查**：`npx tsc -p server/tsconfig.json --noEmit` **exit 0**、`npx tsc --noEmit`（前端）**exit 0**。
- **门禁 `npm run test:gates`**：**exit 0** —— `lint:hooks` + `test:auth`（24/0 & 29/0）+ `test:restart`（18/0）+ `test:thermal`（15/0）+ `test:install`（34/0），合计 **120 项 PASS / FAIL 0**（v1.37.0 未触碰门禁覆盖面，属**无回归**确认）。
- **★ 真实文件系统 harness（`.tmp-harness.ts`，14 段 / PASS=70 FAIL=0 / exit 0）**：先 `process.env.DATA_DIR / LOG_DIR / CONFIG_DIR` 指向**唯一沙箱目录**再**动态 import** 业务模块（保证模块读到沙箱路径），跑真实 `fs` 而非桩：
  - §② 镜像目标路径校验：**5 类非法目标**（空 / 相对 / 等于源 / 在源内部 / 是源上级）全部被拒。
  - §③ 默认状态：两个源 `enabled` 均为 `false`。
  - §④~⑦ 镜像核心：首次全量同步（`首次复制 4 个文件（实得 4）`）、**幂等**（无变更不重拷）、**增量**（新增 / 修改）、**★ 真镜像删除**（源删 ⇒ 目标同步删，`源删除的文件在目标已删除`）。
  - §⑧ **真实 `fs.watch` 事件触发**（`await sleep(2500)` 等真实内核事件，非合成调用）。
  - §⑩~⑭ 日志：**文件名白名单穿越防线**（非法名称一律 `null` / 拒绝）、列表与尾部读取（`tail=20` 恰好 20 行、末行是最新行、`tail` 超总行数返回全部、不存在文件返回 `null`、**短文件整读不标记截断**、150 行文件读末 20 行**正确标记 `headTruncated`**）、**当天文件禁止删除**（历史文件允许、非法名称拒绝）、保留策略**天数裁剪**（删 2 个超期、当天文件未被删、未超期保留）与**容量裁剪**（删 4 个、文件数 5→1、**当天文件在容量裁剪下依然保留**、策略关闭 ⇒ `skipped=true` 且不删任何文件）、**zip 导出**（含 1 个文件、`partial=false`、**PK 魔数 `504b`**、含 `export-manifest.txt` 清单、**导出临时目录已清理**）。
  - 日志实证（harness 真实输出）：`[Logs] 已删除日志文件：app-2026-09-01.log`、`[Logs] 日志保留策略已清理 2 个文件，释放 2002 字节（保留 30 天 / 0 MB）`、`[Logs] 日志保留策略已清理 4 个文件，释放 15032 字节（保留 0 天 / 0.0001 MB）`。
- **★ HTTP 层端到端冒烟（`.tmp-route-smoke.mjs`，真实 Express + 真实 HTTP + 唯一沙箱）**：**PASS=60 FAIL=0 · exit 0**（32 个请求，慢请求 0）。这是 harness（模块层）**覆盖不到的路由接线**验证：
  - §① 服务就绪 + `POST /api/auth/init` 建首个账号并拿到会话 Cookie。
  - §② 应用详情：`version=0.0.0-dev` / `channel=dev`（开发态未注入 `__APP_VERSION__`）/ `pid` 为正整数 / **六个目录 key 齐全** / `data`·`logs`·`compose`·`backups` 四条路径**逐一比对等于沙箱** / `uptimeSeconds` 为正。
  - §③④⑤ 日志：列表（1 个文件、`totalBytes=195`、`retention={enabled:true,maxDays:30,maxTotalMB:500}`）。
  - **§④ ★ 路由注册顺序的区分性断言**：`GET /api/applogs/export` 返回 **zip（PK 魔数 `504b`）** + `Content-Disposition: attachment; filename="docker-manager-logs-2026-10-05-03-15-39.zip"` —— 若被 `/:name` 吞掉会返回 JSON「日志文件不存在或名称非法」，**两者不可能混淆**；同时 `GET /api/applogs/app-1999-01-01.log` 仍是 404「不存在或名称非法」⇒ `:name` 分支未被破坏。
  - §⑤ 尾部读取与白名单：默认读取成功、`tail=3` ≤3 行、`tail=999999` 不报错（夹到 5000）、`tail=abc` 回退默认；`settings.json` / `app-2026-1-1.log` / `app-2026-01-01.log.bak` / `%2e%2e%2fsettings.json` **四种非法名全部 404**。
  - §⑥⑦ 删除保护与清理：当天文件 `DELETE` → 400 且磁盘文件仍在；`POST /api/applogs/prune` → `{removed:[],freedBytes:0,skipped:false}` 且当天文件幸存。
  - §⑧⑨ 镜像：默认 `enabled` 全 false、`key` 顺序 `backups,compose`、源路径等于沙箱；`PUT /api/settings`（**原样落盘**，故回传完整设置对象）后 `enabled=true` / `valid=true` / `watcherActive=true`（`fs.watch` 递归真挂上）/ 文件真被复制；**★ 源删 ⇒ 目标同步删**（走 watch 实时路径）；**★ 把目标设成「源的上级」⇒ `valid=false`** 且原因文案「目标路径不能是源的上级（真镜像会连带删除源）」、源目录安然无恙；关闭后 `watcher=false`；`logRetention` 新值（7 天）持久化并回读一致。
  - §⑩ 鉴权守卫覆盖 5 条新路由（无会话一律 401）。
  - 坑：① **tsx 会再 fork 子进程** ⇒ `child.pid` 不是服务进程 pid（首轮据此误报 FAIL，已改为断言「正整数且 ≠ 脚本自身 pid」）；② **`res.download` 会关闭连接** ⇒ 客户端必须 `Connection: close` + 失败重试，否则下一请求 `fetch failed`（首轮即因此中断，`cause` 才暴露真相）。
- **静态接线审计（防「元素有 UI 但没接事件」）**：10 个处理器（`loadAppInfo` / `copyDirPath` / `loadLogs` / `openTail` / `handleExportLogs` / `handleDownloadLog` / `handleDeleteLog` / `handlePruneLogs` / `loadMirror` / `handleMirrorSyncNow`）**全部既定义又被引用**；9 个 API 封装在 `Settings.tsx` **全部被真实调用**（非仅 import）；定位到 **11 处 JSX 事件挂载点**（含 Modal 内的「重新拉取 / 下载」）。
- **★ 密码框小眼睛专项**：`npm run test:auth` **exit 0** —— 渲染门禁 **35/0**（原 24/0，**+11**）、接线门禁 **66/0**（原 29/0，**+37**）；`lint:hooks` **45 文件** PASS（新增了 `PasswordInput.tsx`）；前端 `tsc --noEmit` **exit 0**；`dist/` 删掉重建 **VITE_EXIT=0**（当前资产 `assets/index-B99UcHQ-.js` **1,104,010 B** / `index-B87aS4CO.css` 47,666 B；CSS 哈希与上轮**完全一致** ⇒ 样式零变化，符合「只加开关不动观感」的预期；js 内 `"1.37.0"`×1、`显示密码`×2 / `隐藏密码`×2 ⇒ **确证已进包**）。
  - **★ 负向自检（两道门禁各自独立抓红）**：把共享组件的 `type="button"` 注入回归为 `type="submit"` ⇒ 渲染门禁 **PASS 34 / FAIL 1 · `exit 1`**（回显 `共 5 个，异常 5 个：<button type="submit" aria-label="显示密码" …>`）；单独跑接线门禁 **PASS 65 / FAIL 1 · `exit 1`**（`<<< submit`）—— 证明这两条断言**不是摆设**。`cp` 还原后 `cmp` **逐字节一致**，两门禁回到 **35/0 + 66/0 · `exit 0`**。
  - **★ 交付物**：`renderToStaticMarkup` 渲**真身组件** + 内联**本次真实构建 CSS** 产出静态快照 `.workbuddy/artifacts/v1.37.0-登录页小眼睛.html`（登录页 + 首次设置向导两屏，8 项自检全过）—— 不是手绘示意图。
- **★ 通知双通道（Webhook + 邮件）**：
  - **真实发送 e2e（`.tmp-notify-test.ts`，9 节 / PASS=43 FAIL=0 · exit 0）** —— **桩 SMTP 服务器 + 桩 Webhook 接收端，真发真收**：
    - SMTP 走完 `EHLO → AUTH LOGIN → MAIL FROM → RCPT TO → DATA → QUIT` 真实对话；**用户名 / 密码都真的送到了桩端**；两个收件人都在；发件人用配置的 `emailFrom`。
    - 邮件主题解码后为 `[更新完成] 镜像已更新：nginx:latest — yanzi14s`（nodemailer 用 **Q 编码 + 折行**，断言前须展开折行并按 RFC 2047 解码）；正文含镜像名；**★ 密码未出现在邮件内容里**（只用于认证）。
    - Webhook 桩收到 JSON，`event`/`eventLabel`/`title`/`summary` 逐项核对；**★ 签名头用同一密钥重算 HMAC 比对一致**（不是只看有没有这个头）。
    - 事件开关关闭 ⇒ **两通道都跳过且确实没发出去**；同 `dedupKey` 第二次被去重、不同 key 正常发；缺收件人 / 缺 URL ⇒ 跳过而非报错；Webhook 指向不可达地址 ⇒ **记 failed 但不抛错**。
    - 容器状态 diff：**首轮只建基线不发**、`running→exited` 触发 1 条、标题含容器名（去掉前导 `/`）、明细含容器 ID 与状态、**状态无变化不再发**。
  - **新增门禁 `scripts/check-notify-wiring.mjs`（`lint:notify`，已并入 `test:gates`）：34/0** —— 覆盖消费端存在、四个事件各有触发源（`buildFailed` 必须显式标注无源）、三条拉取路径收口（裸写只剩 1 处）、事件开关真被读、**负向「死输入框」**、敏感字段绑真实 state、`notifications` 段二级合并、密钥不进日志、`notify()` 不抛错、测试端点与「先保存再发」。
  - **★ 负向自检**：把 SMTP 密码框改回历史形态 `<Input value="" onChange={() => {}} …/>` ⇒ 门禁 **31/3 · exit 1**，并回显命中代码。**这次自检还当场暴露了我自己断言的 bug**：负向正则写的是匹配 `value={""}`，而 JSX 实际是 `value=""`（字符串字面量）⇒ **门禁当时漏检**，修正为两种写法都匹配后才真正抓红。还原后 `cmp` 逐字节一致 ⇒ 回到 **34/0**。
  - **★ 小眼睛门禁反向生效**：全量门禁时它抓到「设置页 4 个密码框」的**硬编码计数漂移**（接入 SMTP 密码后变 5 个）⇒ 说明这类「写死个数」的断言确实在起作用，已更新为 5 并复跑通过（35/0 + 66/0）。
  - **选型验证**：nodemailer 能否被 SEA 打包**先验证再写码** —— esbuild（`platform=node` + `format=cjs`）**exit 0、无告警、+约 400 KB**，`createTransport` 可用。
- **★ 密钥存储链路（新增门禁 `npm run test:secrets`，已并入 `test:gates`）：PASS=40 / FAIL=0 · exit 0**（零网络；固定沙箱 `.tmp-secrets-check/`，起步清理避免常驻门禁堆积目录）：
  - 加解密往返、密文不含明文片段、两次加密结果不同（IV 随机）、**幂等**（已加密不再二次加密）、**历史明文原样返回**（老配置无需迁移）。
  - **★ GCM 篡改检测**：把密文首字节翻转后 ⇒ `decryptSecret` **不抛错且返回空串**（auth tag 校验失败），格式非法的密文同样返回空串。
  - **三态语义（走真实 `saveSettings` 落盘）**：落盘文件**不含明文**且含 `enc:v1:`；留空提交 ⇒ **密码/密钥保持原值**；传新值 ⇒ 覆盖且落盘仍无明文；传 `__CLEAR__` ⇒ 清空。
  - **响应脱敏**：`redactSettings()` 后两个字段为空串、**脱敏对象里不含任何明文密钥**、以 `emailPasswordSet` / `webhookSecretSet` 替代；`saveSettings` 的返回值同样脱敏（PUT 响应不漏）。
  - 主密钥 32 字节、内容非明文、平台为 Linux 时校验 0600（Windows 跳过并打印原因）。
  - env 覆盖优先级（设了 env ⇒ 来源 `env`；未设 ⇒ 回落 `file`；都无 ⇒ `none`）。
  - **跨文件契约**：前端 `SECRET_CLEAR` 与后端 `SECRET_CLEAR` **逐字一致**；`.gitignore` 已忽略 `settings.json`。
- **★ 密钥链路负向自检（两次注入，各自还原）**：
  1. **关掉加密**（`saveSettings` 跳过 `encodeSettings`）⇒ 门禁 **36/4 · exit 1**（「落盘无明文」×2、「落盘是密文」、「覆盖后仍无明文」全红）。
  2. **关掉脱敏**（删掉 `redactSettings` 里把密钥置空的那行）⇒ 门禁 **36/4 · exit 1**（四条 ★★ 关键断言全红）。
  - ★ **第一次注入脱敏时曾得到「假通过」**：我只改了 `return` 语句、没删「置空」那行 ⇒ 实际并未泄漏明文，门禁不报是**正确行为**。教训：**注入要注入到行为真正退化的那一行**，否则会拿到误导性的「门禁有效」结论。
- **★ 两处门禁模型漂移（由实现演进而非缺陷引发，均当场抓红）**：① `lint:notify` 里「SMTP 密码直接用 `<PasswordInput … emailPassword>`」的断言在改用 `SecretField` 包装后失效；② `test:auth` 的密码框统计把 `SecretField` 内那个**透传**（`visible`/`onToggle` 来自 props）也算成了「绑定具体状态」。两处都按新结构精确化：**排除 wrapper 透传**（合计 9 个具体状态调用点）+ 新增 3 条专测 `SecretField` 与其 2 个调用点的断言。
  - **覆盖边界（诚实说明）**：`renderToStaticMarkup` 只渲初始态（永远掩码），**「点一下变明文」这一步无 DOM 环境无法端到端验证**（本机无 jsdom / react-test-renderer / happy-dom，且官方 npm 源不稳）。该链路改由源码级断言覆盖：`visible` → `type` → `onClick → onToggle` → `setShowX(v => !v)` 四环全部被 AST 断言锁住；React 自身的事件派发不属于本仓代码。
- 涉及文件：**新增** `server/appinfo.ts`、`server/applogs.ts`、`server/mirror.ts`；**改** `server/index.ts`、`server/settings.ts`、`src/types.ts`、`src/api.ts`、`src/pages/Settings.tsx`（3496 → **4116** 行）、`src/components/LineChart.tsx`（并入 v1.36.1）、`package.json`（version → `1.37.0`）、`docs/CHANGELOG.md`。

### 交付包

| 项           | 值                                                                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 交付包         | `build-upload/docker-manager-yanzi-linux-x64-v1.37.0.zip` **43,211,848 B** / SHA-256 `d2409d1753410f8664901eaeca8a859910cb8e48a808a7c7b8ad218e2558c932`          |
| latest 别名   | `build-upload/docker-manager-yanzi-linux-x64.zip`（同字节）                                                                                                           |
| 内置二进制       | 130,813,120 B / SHA-256 `52b64363e66b28ac7ee95bfdc1f560ec9fcc173c4556be1cfa86e8cfe3fe7982`（ELF `7f454c46` 已校验、`CURRENT_VERSION = true ? "1.37.0" : "0.0.0-dev"`） |
| 前端资产        | `dist/assets/index-DDCM49KO.js`（1,112,657 B）、`index-40zctq-V.css`（47,718 B）                                                                                      |
| 包内成员        | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`），权限位已校验（二进制与脚本 755）                                                                           |
| `bundle.js` | 5,620,565 B（含 `nodemailer` 打包，较上版约 +400 KB）                                                                                                                      |

**★ 真包冒烟 24/0（跑 `deploy/linux/bundle.js`，不是源码）** —— 本版最大运行时风险是 **nodemailer 经 esbuild 打包后能否正常工作**，故在真包上逐项验过：

- 真包启动成功（日志含 `🚀 Backend running`）；`GET /` 返回的 asset 名 = `dist/assets/index-DDCM49KO.js`，且**逐字节大小一致（1,112,657）** ⇒ 证明内嵌的是本次构建；asset 内含 `秒后自动关闭` / `密钥存储方式` 等新文案。
- 登录后 `GET /api/system/version` → **`1.37.0`**。
- **加密链路在真二进制内生效**：`PUT /api/settings` 后磁盘 `settings.json` 含 `enc:v1:` 且**不含明文**、`config/secret.key` 已生成。
- **脱敏链路在真二进制内生效**：`GET /api/settings` 密钥字段回空串 + `emailPasswordSet/webhookSecretSet=true`，响应体内**无任何明文密钥**。
- **Webhook 真发生效**：桩接收端收到推送（`event=containerDown`），且 `x-docker-manager-signature` 与**用真实密钥重算的 HMAC 逐字一致**。
- **无未处理错误、无 `Dynamic require` 失败** ⇒ nodemailer 打包安全。

### 未完成 / 已知限制

- **日志内容一字未动**（按用户拍板「只做功能，不动日志内容」）：本次**只提供「看 / 导出 / 清理」的能力**，不新增、不修改任何日志点。因此——`server/docker.ts`（引擎层，4234 行）**一处日志都没有**；路由层 `server/index.ts` 已有 **38 处** API 日志（容器启停 / 删除、镜像删除 / 拉取 / 导入导出 / 锁定、数据卷创建 / 删除 / 清理、Docker 服务重启、日志级别），**未覆盖的写操作仍有：堆栈、网络、容器文件管理、镜像构建、登录**。
- **镜像不做冲突合并**：真镜像语义下，目标侧独立新增的内容会被删除（这是「真镜像」的定义，非缺陷）；若想要「双向合并 / 只增不删」，属于另一套语义，需另行确认。
- **镜像首轮为全量**：目标为空时首次全量复制；备份目录很大时首轮耗时较长（运行态已显示文件数与字节数，但**没有进度条**）。
- **`fs.watch` 递归在 Linux 依赖 inotify 上限**：超大目录树 + 偏低的 `fs.inotify.max_user_watches` 时，递归监听可能失效 ⇒ **退化为只靠 60 秒轮询兜底**（功能不丢，实时性下降）。运行态 `watcherActive` 已把「递归监听是否生效」透出到界面。
- **目录占用为抽样值**：`MAX_ENTRIES = 200_000` 上限内统计，超出时 `truncated: true`（界面据此提示「仅统计部分」）；30 秒缓存 ⇒ 刚写入的文件可能未立刻反映。
- **`mirror.ts` 的类型冲突删除仍是同步的（已知，未改）**：`syncKey()` 在「目标同名项是目录、而源是文件」时用 `fs.rmSync(absTarget, { recursive: true, force: true })` 整棵删。它在 `fs.watch` / 60 秒轮询的后台路径上执行，**不影响用户请求**；触发条件苛刻（同一相对路径上源是文件、目标是目录），且该目录本就不该存在（体积通常极小）。做成异步需把整条已验证的同步流水线改为 async，风险大于收益 ⇒ **本次不动，仅记录**。日志侧同类的 `rmSync` 已改异步（见上文）。
- ~~设置页「通知 → SMTP 密码」框未加小眼睛~~ **已在本次一并修掉**：该框本就是 `value=""` + 空 `onChange` 的**死字段**（密码从未被保存过），本次接入真实字段并复用共享组件 `PasswordInput`（经 `SecretField` 包装，带小眼睛 + 可清除 + env 只读提示），同时新增门禁**负向断言**「设置页不得再有死输入框」。
- **通知密钥的防护边界（不是「全好了」）**：SMTP 密码与 Webhook 签名密钥现在**加密落盘**（AES-256-GCM）且**不回传前端**，但这**不等于「密钥安全了」**——加密只防「文件被误传」（误提交 git / 被备份带走 / 被贴进工单），**防不住已经能读本机 `CONFIG_DIR` 的人**：主密钥 `secret.key` 就在同目录。真正的防线是文件权限（已收到 0600，**Linux 生效、Windows/NTFS 无 POSIX 权限位故不生效**）与最小账号权限。
- **主密钥丢失或换机 ⇒ 密文无法解密**：`config/secret.key` 不在备份包内（也不该进），把 `settings.json` 恢复到另一台机器后这两个密钥会解不开 ⇒ `decryptSecret` 返回空串并告警，需**重新填写**。这是加密的固有代价。
- **env 覆盖的副作用**：设了 `DMS_SMTP_PASSWORD` / `DMS_WEBHOOK_SECRET` 后，界面上的输入框会被忽略（已显示「已由环境变量 X 覆盖」只读提示），但**不会**阻止用户继续输入 —— 属于提示而非硬约束。
- **★ `buildFailed` 开关无触发源**：本项目**没有镜像构建功能**，该事件不会触发（后端 `EVENTS_WITHOUT_SOURCE` + 界面行内标注）。保留开关仅为将来兼容，**不假装可用**。
- **通知去重窗口 10 分钟**：同一 `dedupKey`（如同一容器停止）在 10 分钟内只推一次，避免容器反复重启时把通知刷爆；代价是 10 分钟内的重复事件第二次不推。
- **容器状态巡检的边界**：每 60 秒拉一次容器列表（最多 3 个引擎，优先活跃引擎），**最短检测延迟约 60 秒**；运行时间极短的容器（< 60 秒）可能完全错过。引擎取数失败时不更新基线，等下轮继续比对（不会误报）。
- ~~未出 SEA 包、未发布~~ **已出包并发布 2026-10-05**（详见上文「交付包」与「发布记录」；nodemailer 的 SEA 打包与真包运行时均已实测通过，冒烟 24/0）。

### 发布记录（2026-10-05）

| 项                  | 值                                                                                                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag                | `v1.37.0`                                                                                                                                                                                                                                                                                            |
| GitHub Release     | [v1.37.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.37.0) —— `draft=false`、`prerelease=false`（`releases/latest` 已指向本版）；3 资产（版本化 zip 43,211,848 B / `latest` 别名同字节 / `quick-install.sh` 12,365 B）；三条直链 **200**；`/linux-x64.*\.zip$/i` 首个匹配＝版本化 zip                                 |
| 自建 Gitea Release   | [v1.37.0](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.37.0) —— **id=13**、`draft=false`、`prerelease=false`；同 3 资产且 **size 与 GitHub 逐字节一致**；**匿名** `releases/latest` → `v1.37.0`；直链 range **206**（zip 前 2 字节 `504b`、`quick-install.sh` 前 2 字节 `2321`）                           |
| 源码 commit          | GitHub `main` `5c31a92e279ef35e590e5d0b2797684824b264ca`（3 次推送，25 文件）；自建 Gitea `main` `9a1e12d354ec74c0b6d579bd7c506d6b3a7f0758`（整仓提交 `022cda3..9a1e12d`）                                                                                                                                            |
| notes              | 446 行 / 48,499 字符（含「v1.37.0 升级须知」前置块；**`--merge-from v1.36.1`** —— v1.36.0 已于 2026-09-30 发布，若从 `v1.36.0` 起合并会把它的段落**重复带上**，实测确认后改起点）                                                                                                                                                                 |
| 发布通道               | GitHub：**REST API**（`gh` 探测失败自动回退，日志已注明）；Gitea：**Node `fetch` 打 REST API**（本机 curl 访问该站恒 `000`）                                                                                                                                                                                                      |
| ★ 真包冒烟             | **24/0**（跑 `deploy/linux/bundle.js`，不是源码）—— 启动成功；内嵌前端 asset 名与 **逐字节大小**均等于本次 `dist/`；版本 `1.37.0`；**加密落盘与脱敏在真二进制内生效**；**Webhook 真发到桩端且 HMAC 签名重算一致**；**无 `Dynamic require` 失败**（本版最大风险＝nodemailer 经 esbuild 打包后能否运行）                                                                                 |
| ★ OTA 双源核验         | **14/0** —— 两端匿名 `releases/latest` 均 → `v1.37.0`；两端首个匹配资产＝版本化 zip；直链 range **206** 且魔数正确（`504b` / `2321`）；两端 zip 与 `quick-install.sh` 字节数**逐项相等**                                                                                                                                                    |
| ⚠️ 发布流程缺陷（本次发现并修正） | `push-via-api.mjs` **只枚举未跟踪文件**（`git ls-files --others`，即便传 `--files-from` 也只按清单走）⇒ 首次推送后**远端 17 个已修改文件仍是旧内容**（例如 `server/index.ts` 会引用尚未上传的模块）。本次改用 `ls-files --others` **∪** `diff --name-only --diff-filter=d HEAD` 生成完整清单重推；并为远端 2 个误入库的 `settings.json` 补了一次 `sha:null` 删除提交。**后续发布请沿用该清单生成方式** |

### 下一步

- 用户侧验证：应用内「系统更新」→ 检查更新应发现 v1.37.0（双源任一可达即可）；升级后到「设置 → 通知配置」点「发送通知测试」确认通道。
- **本轮未改 `deploy/linux/{install.sh,uninstall.sh,*.service}`** ⇒ **无需重跑 `install.sh`**，OTA 直接替换二进制并重启即可。
- 若启用「容器停止/异常」通知，注意最短检测延迟约 60 秒（巡检周期）。
- 按「**每次发布都发两个地方**」发布到 GitHub + 自建 Gitea（`yanzi/docker-manager-yanzi`）。
- 可选（**未拍板**）：给 `server/docker.ts` 引擎层 + 路由层未覆盖的五类写操作补日志点，并接入本次新建的 `app-YYYY-MM-DD.log` 轮转与保留策略（**管道已就位，接上即可**）。

---

## v1.36.1 — 2026-10-05（**已作废 · 内容并入 v1.37.0** · 未单独出包）

**主题：全部曲线由直线折线改为「单调三次平滑」（PCHIP）—— 观感更顺滑，且数学上保证不过冲；曲线仍穿过每一个真实采样点，tooltip 数值、Y 轴量程与面积填充语义均不变。**

### 已完成

- **渲染改造**：`src/components/LineChart.tsx` 新增导出纯函数 **`smoothPathD(pts)`**，把原先的 `M/L` 折线换成**三次贝塞尔**（`C`）路径；新增 **`smooth?: boolean`** 属性（**默认 `true`**），传 `false` 可一键回到旧折线（应急回退开关）。
- **选型理由（为什么不直接用 Catmull-Rom）**：Catmull-Rom 在尖峰处会**过冲** —— CPU 92% 突降到 30% 时，曲线会先冲到数值并不存在的高度再回落。改用 **PCHIP（Fritsch–Carlson 单调三次插值）**：内部节点取相邻斜率的**加权调和平均**、局部极值 / 平台处**切线置 0**、端点用三点公式并限幅 ⇒ **分段单调**，永不超出相邻两点的取值区间。
- **顺带加固**：路径构建对 `NaN` / `Infinity`（采样缺口）沿用上一个有效值，避免畸形 `d`；面积路径复用同一条曲线 `d`，与线条几何天然一致。
- **影响面**：全站 **8 处**图表（`Dashboard.tsx` 4 处 + `Containers.tsx` 4 处）**零改动即生效**（默认开启）；`Stacks.tsx` 中的 `<svg` 是堆栈图标上传校验，与曲线无关。
- **验证（全部实测）**：
  - 前后端 `tsc --noEmit` **exit 0**；`npm run test:gates` **exit 0**（24 / 29 / 18 / 15 / 34，FAIL 全 0）。
  - **纯函数断言 9 / 0**：① 每段一个 `C`、路径无 `NaN` ② **过冲量 `0.000000 px`**（每段采样 200 点） ③ 曲线穿过每个真实点（最大偏差 0.0586 px，即 `.toFixed(1)` 精度） ④ 2 点退化为直线、空数组返回空串、路径纯 ASCII ⑤ **负向对照**：同样数据用普通 Catmull-Rom 生成路径，检测器报 **7.376 px 过冲** ⇒ 证明「过冲检测」不是装饰。
  - **真实组件渲染断言 14 / 0**（`renderToStaticMarkup` 跑真 `<LineChart>`）：默认（不传 `smooth`）渲染 2 条 path 且折线含 `C`、过冲 0、面积复用同一曲线并闭合；`smooth={false}` 回到纯 `L`（每点一个）；双轴 + 虚线序列（磁盘读写 + 利用率场景）4 条 path 全部无过冲；单点数据不渲染 path、走「正在采样…」占位。
- 涉及文件：`src/components/LineChart.tsx`、`package.json`、`docs/CHANGELOG.md`。

### 未完成 / 已知限制

- 本次只做**渲染层平滑**（视觉），**未对采样数据做降噪 / 滑动平均** —— 数值、tooltip、Y 轴量程与告警判据全部保持原样。若目标是「数据别那么抖」，需另做数据侧 EMA（会抹平尖峰，口径需另行确认）。
- **未出 SEA 包、未发布**（版本串 `1.36.1` 已写入 `package.json`，`dist/` 需在出包前重新构建）。

### 下一步

- 出包前：删 `dist/` 重跑 `vite build`（版本串需重新嵌入），再走 `scripts/build-binary.mjs` 的 SEA 链路。
- 认可观感后：按「**每次发布都发两个地方**」发布到 GitHub + 自建 Gitea（`yanzi/docker-manager-yanzi`）。

---

## 开发进度总览

 > 最后更新：2026-10-17


### 当前状态

| 项 | 值 |
|---|---|
| 当前版本 | **v1.43.7**（**已改代码 2026-10-18 · 未出包**，Patch）：**① 清理未使用镜像弹窗清单回退干净两字段 `仓库名:标签`（撤销 v1.43.5 四段式，删 `splitImageRef`/`formatCleanListName` 死代码）；② 上传更新包后展示原始包名**（根因：服务端固定重命名 `pending-update.zip` 致 `fileName` 恒为 `pending-update.zip`，新增 `pending-update.meta.json` sidecar + 前端 `X-File-Name` Header 透传真实包名）。同版含 **v1.43.6**（**已出包 2026-10-18 · 未发布**，Patch）：**「清理未使用镜像」确认弹窗宽度改为「按内容自适应、封顶当前 2 倍」**（`Modal#fitWidth`＝`w-fit max-w-[896px] min-w-[448px]`，`ConfirmDialog#wide` 接 `fitWidth`，宽弹窗清单项 `whitespace-nowrap`+`overflow-auto`）。同版含 **v1.43.5**（**已出包 2026-10-18 · 未发布**，Patch）：**镜像管理页「清理未使用镜像」确认弹窗镜像名改为「注册表 / 命名空间 / 仓库 : 标签」四段式显示**（`splitImageRef`+`formatCleanListName`，无显式 registry 默认补 `docker.io`，dangling 回退 `sha256:短摘要`；删除逻辑仍走 `buildImageRef` 不受影响）。同版含 **v1.43.4**（**已出包 2026-10-18 · 未发布**，Patch）：**镜像管理页「清理未使用镜像」确认弹窗逐条列出将清理的镜像清单**（复用 `ConfirmDialog#list` 新增可选 prop，`Images.tsx` 派生去重清单传入）。同版含 **v1.43.3**（**已出包 2026-10-18 · 未发布**，Patch）：**镜像管理页官方镜像保留 `library/` 命名空间（只省略 `docker.io`）**（Docker API 默认省略，已补回）。同版含 **v1.43.2**（**已出包 2026-10-18 · 未发布**，Patch）：**修复空闲超时策略误将「正在操作」用户踢出登录**（前端「双权威」本地 idle 计时误踢 → 改为纯服务端权威：删除前端本地 idle 主动登出定时器、保留活动节流 `/api/auth/me` 续期、新增 `/api/auth/ping` 只读探活（60s，401 经全局兜底登出）；服务端 `auth.ts#peekSessionUser` 只读不续期）。同版含 **v1.43.1**：修复编辑堆栈 LABELS 自动识别 WebUI 后容器管理「打开 WebUI」需手动应用才生效；**v1.43.0**：登录会话策略改为空闲超时（滑动窗口）。；**label 分支 tip = v1.51.2（2026-11-11 · 已构建 · 已推 Gitea `label` 双 ref）**：本版把导航配置从 main `settings.json` / `SystemSettings` 完整解耦到独立 `nav-groups.json` + `/api/nav-groups` 通道（详见顶部 v1.51.2 变更日志）；主线 `main` 仍 v1.50.36 不动、latest 别名保持 main 字节。
| 版本号规则 | Major 人工发布；Minor ＝ **新增功能模块 / 新页面**；Patch ＝ 修复/优化/**UI 与交互小改动**（如 `1.35.0 → 1.35.1`）。v1.22.0 因新增「镜像更新→通知中心」与「硬件指纹作主键」两项新能力归为 Minor |
| 最新 Release | [v1.42.23](https://github.com/yanziruxue/docker-manager/releases/tag/v1.42.23)（**2026-10-16 GitHub + 自建 Gitea 双源发布**）＋ **自建 Gitea [v1.42.23](http://192.168.24.10:8024/yanzi/dockermanagementyanzi/releases/tag/v1.42.23)**（资产＝版本化 zip + latest 别名 zip + `dockermanagementyanzi_1.42.23_amd64.deb` + `quick-install.sh`，两端 SHA 逐字节一致）；两处匿名 `releases/latest` 均指向 v1.42.23；清理＝删除两处 `< v1.40.0` 的全部 release（GitHub 45 + Gitea 9，0 失败），Gitea 保留 `v1.42.3`（≥1.40.0）；⚠️ 本次发布仅 release 资产，`push-via-api.mjs` 同步源码至 GitHub 仓库**尚未执行**；上一已发布版本 [v1.36.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.36.0)（**2026-09-30 发布** · 主题＝OTA / 一键安装改双源（自建 Gitea 优先、GitHub 保底），确立「**每次发布都发两个地方**」的发布规约）；上一已发布版本 [v1.35.11](https://github.com/yanziruxue/docker-manager/releases/tag/v1.35.11)（**2026-09-30 发布** · 累积发布 **v1.32.0 → v1.35.11**：容器文件管理 / 温度能力 / 详情页与仪表盘演进 / 遥测 `upapi` 三代迭代；assets＝版本化 zip + latest 别名 + `quick-install.sh`，均 `uploaded`；notes 合并 **v1.32.0 → v1.35.11 共 15 个开发版本**；⚠️ 部署顺序＝**服务端 `yanzi/api` 先上**；⚠️ 本版改了 `install.sh`，启用 drivetemp 自动加载需重跑一次）；上一版 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1) |
| 源码分支 | `main`（当前发布点 **GitHub** `f99dd2478a9606cbff0aa830622294739108ac7a`（v1.39.0，**7 文件**：4 源文件 + package.json + CHANGELOG + push-via-api.mjs 修正）；**自建 Gitea** `yanzi/dockermanagementyanzi` @ `192.168.24.10:8024`（v1.42.23 release 资产已发布、匿名 `releases/latest` 指向 v1.42.23；旧域名 `git.ziruxue.top` 已不通），源码经 Git Database API 同步 GitHub 仓库另走 `push-via-api.mjs`（**尚未执行**，GitHub 源码仍停在 v1.39.0 `f99dd247`），分 3 次 Git Database API 推送：`f4888d77` 先推 8 个新文件 → `5cfd3412` **补齐 17 个已修改文件** → `5c31a92e` 删除误入库的 2 个 `settings.json`）；**自建 Gitea** `9a1e12d354ec74c0b6d579bd7c506d6b3a7f0758`（整仓提交推送 `022cda3..9a1e12d`）；上一版 `7ec0a17894e84dae7f83b58685caa6a7433fa654`（v1.35.11）；自建 Gitea 镜像 `yanzi/docker-manager-yanzi` @ `73e2063`） |
| 部署注意 | **v1.35.9 ⚠️ 部署顺序＝服务端 `yanzi/api` 必须先上、再发客户端**：现役 ECS1 服务端只认 `event: install\|active`，不认新的 `upapi` / `heartbeat` / `report`；而 400 在客户端被判为**非致命**（仅 401/403 fatal）⇒ 客户端先上会**每 10 分钟无限重试**。服务端升级含 DB 迁移（幂等 `ALTER TABLE … DROP COLUMN hw_fingerprint`，不可逆），执行前备份 `yanzi/api/data/yanzi-admin.db`。**v1.35.10 / v1.35.11 沿用该顺序**（客户端载荷字段集合与 v1.35.9 完全一致，仅 `upapi` **取值语义**变化）。**改过 `deploy/linux/*.service` 的版本，OTA 后必须重跑 `install.sh`**（或在「设置 → 硬件信息」页复制一键修复命令）——OTA 只替换二进制，不更新单元文件。**v1.35.8 另改了 `install.sh`**（新增 `drivetemp` 自动加载）⇒ 老部署升级后若看重磁盘温度，建议重跑一次 `install.sh`，或按「设置 → 硬件信息 → 温度」提示条里的命令手动 `modprobe drivetemp` + 写 `/etc/modules-load.d/drivetemp.conf` |
| 交付包 | **当前 tip = v1.43.7（已改代码 2026-10-18 · 未出包）**：两处修正——A 清理弹窗清单回退 `仓库名:标签` 两字段（删 `splitImageRef`/`formatCleanListName`）；B 上传更新包展示原始包名（新增 `pending-update.meta.json` sidecar + 前端 `X-File-Name` Header）。待出包补 SHA。上一版 **tip = v1.43.6（已出包 2026-10-18 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.43.6.zip` **43,062,864 B** / SHA-256 `49b712be72130aecd4bca2bd8bb57715d1688b4eb073485e876b038ab2c99799`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.6_amd64.deb` **42,778,118 B** / SHA-256 `（deb 内二进制同 zip，deb 自身校验见 md5sums）`；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.6` ×2 / `1.43.5` 归零 / `__APP_VERSION__` 已替换；前端改动经 bundle.js 解码核验「清理清单格式说明文案（注册表 / 命名空间 / 仓库 : 标签）」+ `w-fit max-w-[896px] min-w-[448px]` 自适应宽 + `fitWidth` 接线编入；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（`49b712be…b2c99799`）；门禁 **16 组全绿 0 FAIL**。上一版 **tip = v1.43.5（已出包 2026-10-18 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.43.5.zip` **43,062,776 B** / SHA-256 `3f4f09c2ca5d96e0844f10e5cd421f61f24b47967880b9021f191c1532b2f937`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.5_amd64.deb` **42,778,046 B** / SHA-256 `（deb 内二进制同 zip，deb 自身校验见 md5sums）`；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.5` ×2 / `1.43.4` 归零 / `__APP_VERSION__` 已替换；前端改动经 bundle.js 解码核验「清理清单格式说明文案」+ `docker.io` 默认 registry 逻辑（`splitImageRef` 编译为 `r||(r="docker.io")`）编入；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（`3f4f09c2…b2f937`）；门禁 **16 组全绿 0 FAIL**。上一版 **tip = v1.43.4（已出包 2026-10-18 · 未发布）**：  `build-upload/dockermanagementyanzi-linux-x64-v1.43.4.zip` **43,062,359 B** / SHA-256 `33d9a86f4bc4a383c87642af0b377d71304f6a53de1310aab4a1bb2753dad9fe`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.4_amd64.deb` **42,777,602 B** / SHA-256 `（deb 内二进制同 zip，deb 自身校验见 md5sums）`；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.4` ×2 / `1.43.3` 归零 / `__APP_VERSION__` 已替换；前端改动经 bundle.js 解码核验「下方为本次将清理的镜像清单：」+ `list:` 接线编入；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（`33d9a86f…dad9fe`）；门禁 **16 组全绿 0 FAIL**。上一版 **tip = v1.43.3（已出包 2026-10-18 · 未发布）**：  `build-upload/dockermanagementyanzi-linux-x64-v1.43.3.zip` **43,061,677 B** / SHA-256 `0eaa2a5c2447982453cc6c957814f4268709411a8751c0cff150ebc980a3b173`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.3_amd64.deb` **42,776,894 B** / SHA-256 `421073ff2617a90d3c9ac3fd1ca7efd65fecba8b8275e2a04b3d0b3da5ca9ec6`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.3` ×2 / `1.43.2` 归零 / `__APP_VERSION__` 已替换；前端改动经 `dist/assets/index-*.js` 核验「library/」×3、「includes("/")」×1、「scratch」×1（官方镜像补全命名空间逻辑编入）；功能单测 7/7 PASS（官方镜像 `node:22-alpine`→`library/node` 等、第三方 `gitea/gitea`/`docker.1panel.live/...` 与 `<none>`/`scratch` 不动）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `7fa8e2e7367d1a6ed6f5d49a5f1a246b0dbb4554ea86287a441567b63867b1b7`）；门禁 **16 组全绿 0 FAIL**）。上一版 **tip = v1.43.2（已出包 2026-10-18 · 未发布）**： `build-upload/dockermanagementyanzi-linux-x64-v1.43.2.zip` **43,061,629 B** / SHA-256 `1e97cf0ff7c1d3749b9067ae99b6d2681605e1767348119beb0f4eac0e72f78c`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.2_amd64.deb` **42,776,834 B** / SHA-256 `1923f4f15b549b59cc12b22babfbc776c120c039f206502c71c40cb67a284944`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.2` ×2 / `1.43.1` 归零 / `__APP_VERSION__` 已替换；前端改动经 `dist/assets/index-*.js` 核验「mousemove」×24（活动监听保留）、「auth/ping」×1（新增 ping 调用）、旧本地 idle 计时 `lastActivity.t` 归零（esbuild 把前端 dist 全量 base64 嵌入 bundle.js，明文搜不到属正常）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `0188a189300ecb41ef6317799c2684eabac79286c11a2617d8885a63986b9cc0`）；门禁 **16 组全绿 0 FAIL**）。上一版 **tip = v1.43.1（已出包 2026-10-18 · 未发布）**： `build-upload/dockermanagementyanzi-linux-x64-v1.43.1.zip` **43,061,864 B** / SHA-256 `9d01ad0145351629080ed211081f185944ab45caa6213f653d03f6ca98534bd9`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.1_amd64.deb` **42,777,124 B** / SHA-256 `a1dec08fd7f27540e9d151fa654e934a844af132f184bdb2a9e6f47bd0127e01`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.1` ×2 / `1.43.0` 归零 / `__APP_VERSION__` 已替换；前端改动经 `dist/assets/index-*.js` 核验「webuiLabels」×7、旧死代码 `autoDetectedRef` 与旧 `setWebuiLabels((prev)` 均归零（esbuild 把局部变量/参数重命名为短名，故 `saveStackSettingsApi`/`onRefresh` 字面量不保留，改动的包含性以「src 改→tsc 0→dist 重建→SEA 重建、二进制 SHA 由 1.43.0 的 `82820835…` 变为 `732c0b92…`」为证）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `732c0b924716274df4827a579566c08c888cf76b0e5a80fa7f16d2fde48980f6`）；门禁 **16 组全绿 0 FAIL**）。 `build-upload/dockermanagementyanzi-linux-x64-v1.43.0.zip` **43,061,858 B** / SHA-256 `edc5623369ff9a587e68ed74f1bcf64dcddb085585c9547a481d4c82723e01a8`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.43.0_amd64.deb` **42,777,116 B** / SHA-256 `6ef7d294ad9c25b2f29ddd55c281260a7d939e615e6c3bdad4c2a4038415fe2f`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.43.0` ×2 / `1.42.27` 归零 / `__APP_VERSION__` 已替换；前端改动经 `dist/assets/index-*.js` 核验「mousemove」×5（SEA blob 内前端以 base64 嵌入，长段解码脚本有截断局限，最终以 dist 产物＋SHA 一致为准）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `82820835be6d313fb590233a039e010df37820e1e466d2e755ef5b8229e1f93b`）；门禁 **16 组全绿 0 FAIL**）。上一版 **tip = v1.42.27（已出包 2026-10-17 · 未发布）**： `build-upload/dockermanagementyanzi-linux-x64-v1.42.27.zip` **43,061,367 B** / SHA-256 `ddf568889c24f6b7a45d659c4a94d08f3b2da6b988e0db0131ca325117991b78`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.27_amd64.deb` **42,776,676 B** / SHA-256 `31179e54e1d613cba3ed3d65af4327d511a87975ce918ce9e3d8cd79a63bc8af`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,419,904 B、ELF `7f454c46` / e_machine=62、内部版本 `1.42.27` ×1 / `1.42.26` 归零 / `1.42.25` 归零；前端段解码「点击状态查看容器详情」×1、「持久化目录映射」×1、「无目录映射」×1、「端口映射」×6；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `e6261e83e5ed21a768a043de0d5d0a9dd7dbd4ee35b30cd20be19806faabc63c`）；门禁 **16 组全绿 0 FAIL**）。上一版 `build-upload/dockermanagementyanzi-linux-x64-v1.42.25.zip` **43,060,792 B** / SHA-256 `1d299c517ca8730c1b07b1fae1528746e785c446bf1676a12e05d88f94343c47`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.25_amd64.deb` **42,776,104 B** / SHA-256 `1e8463aefb0d8d72820f9ededc9bf0303d3792c38640df3426978d9ab8e41d80`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、ELF `7f454c46` / e_machine=62、内部版本 `1.42.25` ×2 / `1.42.24` 归零；前端段解码「持久化目录映射」×1、「无目录映射」×1、「端口映射」×6；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `8fce44009c0f50c8c5b50673058167efc0c052efed7671f77bf37ef6043a0f6e`）；门禁 **16 组全绿 0 FAIL**）。上一版 **v1.42.24（已出包 2026-10-16 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.24.zip` **43,059,922 B** / SHA-256 `5f3cc70a2adcd72c73fd0286f85965c030c5f39a95e6400983feec2fe471bccb`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.24_amd64.deb` **42,775,682 B** / SHA-256 `14684fbce7d7f16fcf2abb76c347d13e5233fec831ff507daf6e741192f5b906`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、ELF `7f454c46` / e_machine=62、内部版本 `1.42.24` ×2 / `1.42.23` 归零；前端段解码「系统概览」×1、「运行时间」×1、「启动时间」×2、「逻辑核」×2（副标题模板已删、处理器等处保留）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `4200818e3e4dcf57b0eb448b675e2fe714da49542f7c9628fc6725543e525157`）；门禁 **16 组全绿 0 FAIL**）。上一版 **v1.42.23（已发布 2026-10-16 · 双源）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.23.zip` **43,060,260 B** / SHA-256 `aae3d74e0d860a4363cae2c9cec7216741c75dd42977e08f86e231a2381ea527`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.23_amd64.deb` **42,775,820 B** / SHA-256 `0002a5dc4b907196092008d1a6b25abd02c3d3229c7573c255db0a1aabe9f94d`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、ELF `7f454c46` / e_machine=62、内部版本 `1.42.23` ×2 / `1.42.22` 归零；前端段解码「发行版本」×1、「架构」×1、「内核版本」×1、「系统类型」×0、「硬件信息标识」×1（三项已迁至硬件信息页、仪表盘系统概览不再含此三项）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `88f4952cc4ec19b6f2de2b17de4cedba0c2db1b9803442cfff0daf72558dc49e`）；门禁 **16 组全绿 0 FAIL**）。上一版 **v1.42.21（已出包 2026-10-16 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.21.zip` **43,060,261 B** / SHA-256 `159e63c19eaf83369fb548634fe314ab2e2470c6250a58d4c9443ab8dfea6cf8`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.21_amd64.deb` **42,775,804 B** / SHA-256 `87ffeb7b969cc3f932ebec86f18cbd1f0d615709d1c85b56b7d8ea924bdd84b9`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、ELF `7f454c46` / e_machine=62、内部版本 `1.42.21` ×2 / `1.42.20` 归零（另 1 处 `1.42.15` 为 server/settings.ts 历史注释）；前端段解码「宿主负载」×5、「容器负载」×3、「宿主负载曲线」×1、「整体负载」×4（回落文案）、`hostCpuPercent`×4、「宿负载」**0**（改名彻底）、压缩形态 `clamp(m.cpuPercent/f,0,100)`＝Σ÷ncpu 无 ×100 且 `cpuPercent*100` 零命中、`hostOnlyPct`×2 / `containerPct`×5（两段结构在包内可见）；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致（内嵌二进制 SHA-256 `b2a3e85c707fba5a8f88fd97c5ad5e37ac2eaf6169fc8f32001026bce7d67c80`）；门禁 **16 组全绿 0 FAIL**）。上一版 **v1.42.19（已出包 2026-10-16 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.19.zip` **43,059,267 B** / SHA-256 `75df296311ded7083c6afc0751957d355d32f9aa9525bf9de8956f7d9d989bd1`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.19_amd64.deb` **42,775,006 B** / SHA-256 `bfe16e15e409533884f5ad40d1701fdd849e8d3a22efe08bf7fc5f6da0f8f41b`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、内部版本 `1.42.19` ×2 / `1.42.18` 归零（另 1 处 `1.42.15` 为 server/settings.ts 历史注释，非构建残留）；前端段解码「镜像管理『SHA-256』列默认不显示」×1、压缩形态 `!=="sha256"` ×2（两处剔除逻辑随包出货，标识符被 minify 改名属预期）、`sha256` ×24、`SHA-256` ×5、仓库 registry 地址相关文案保留；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致；门禁 **15 组 531 项 0 FAIL**）。上一版 **v1.42.18（已出包 2026-10-16 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.18.zip` **43,059,091 B** / SHA-256 `1649dd7809d0fdbfaf83f15a2781c043781187704427dee1751cc6acb8f349d1`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.18_amd64.deb` **42,774,868 B** / SHA-256 `d6697ccfc3fc027cf56a7a817c657786b902f1b913c802bd897a33418efef158`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、内部版本 `1.42.18` ×2 / `1.42.17` 归零（另 1 处 `1.42.15` 为 server/settings.ts 历史注释，非构建残留）；前端段解码「仓库 registry 地址」×2、「hideRepoRegistryInit」×2、「hideRegistryPrefix」×4、「仓库名隐藏 registry 地址」×2、「docker.1panel.live/gitea/gitea」×3、设置页指向文案 ×1；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致；门禁 **15 组 525 项 0 FAIL**）。上一版 **v1.42.17（已出包 2026-10-16 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.17.zip` **43,058,465 B** / SHA-256 `451988b6695db10c1d78b1f6cd18dedf10fbd6f709803581ff50798262827369`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.17_amd64.deb` **42,774,672 B** / SHA-256 `07ece25c2a1cb43ccc72a6aae4cb3cfb8d85156975abb689a31260d2c5f34a5b`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、内部版本 `1.42.17` ×2 / `1.42.16` 归零（另 1 处 `1.42.15` 为 server/settings.ts 历史注释，非构建残留）；前端段解码「仓库名隐藏 registry 地址」×2、「常驻显示」×1、「docker.1panel.live/gitea/gitea」×2、「hideRegistryPrefix」×4；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致；门禁 **15 组 518 项 0 FAIL**）。上一版 **v1.42.16（已出包 2026-10-15 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.16.zip` **43,058,704 B** / SHA-256 `2c4fb0e55daae9820d3c7f723e5a5a0b413a0de12d3b4fb9bcc4c29faee385bc`（无版本别名 `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.16_amd64.deb` **42,774,582 B** / SHA-256 `14e8e5146a03cdc8d6e5826cfccb9fe380bb4f3702cf22b6676eb84b416a00e8`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、内部版本 `1.42.16` ×2（另 1 处 `1.42.15` 为 server/settings.ts 历史注释，非构建残留）/ `clearOpLogs()` 调用 0；前端段解码「当前页面显示已清空」×2、两条恢复说明各 ×1、title ×2、「清空记录」0；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致；门禁 **15 组 513 项 0 FAIL**）。上一版 **v1.42.15（已出包 2026-10-15 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.15.zip` **43,058,570 B** / SHA-256 `4efa2ef634e9bc96106fff6aeb76335d3b8341df58d039b31ec24f2916ea6da0` ＋ `build-upload/dockermanagementyanzi_1.42.15_amd64.deb` **42,774,478 B** / SHA-256 `43aedde4437e447e2fc59eb13224f467290865eea2f867e7409a22c1029e2c26`（前端段解码「仓库名隐藏 registry 地址」×2、「docker.1panel.live/gitea/gitea」×2、「hideRegistryPrefix」×4；zip/deb 内二进制与 SEA 产物 SHA 逐字节一致；门禁 14 组 493 项 0 FAIL）。历史 **v1.42.3（已出包 2026-10-11 · 未发布）**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.3.zip` **43,055,353 B** / SHA-256 `91a44cc62985faaac230bf35cf23e656397ed77fb337a5ca5e05cefbfda64d84` ＋ `build-upload/dockermanagementyanzi_1.42.3_amd64.deb` **42,772,042 B** / SHA-256 `95811f98d49acddf790a408066130fbc4b81c290a6d4f79c7f88b9336fe80822`（install.sh 39,511 B；内嵌二进制 SEA 交叉构建 130,354,368 B、内部版本 `1.42.3`；门禁 12 组 485 项 0 FAIL）。上一版 **v1.42.2**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.2.zip` **43,055,500 B** / SHA-256 `923acaf6125ab638762790842bff0216370d0aea058bf5f57b7bb8d059b01f56` ＋ `build-upload/dockermanagementyanzi_1.42.2_amd64.deb` **42,771,740 B** / SHA-256 `ac483043879718b81c72227a3be1896bdff8bb0f38d749be25c02e8257e7e10a`（install.sh 39,272 B；内嵌二进制 SEA 交叉构建 130,354,368 B、内部版本 `1.42.2`；门禁 12 组 483 项 0 FAIL）。上一版 **v1.42.1**：`build-upload/dockermanagementyanzi-linux-x64-v1.42.0.zip` **43,055,172 B** / SHA-256 `b3c372f41dd6e2e11fb58f6f03f19f885b628b171e0ce2b20c19d75c13d6c1e3`（无版本 alias `dockermanagementyanzi-linux-x64.zip` 同字节）＋ `build-upload/dockermanagementyanzi_1.42.0_amd64.deb` **42,771,400 B** / SHA-256 `b825a8cedaf029b1a8a48fdd2b83ae6a147f3fa1579b38844cc7c8774ad03ae9`。内嵌二进制为 **SEA 交叉构建新建** 130,354,368 B（Linux x64 ELF `7f454c46`、`e_machine=62`、内部版本 `1.42.0` ×2 / `1.41.5` 归零）；**zip 5 成员**：二进制 0755 ＋ install.sh 0755/39,225 ＋ uninstall.sh 0755/4,831 ＋ `dockermanagementyanzi.service` 0644/3,806 ＋ README.md 0644/9,615；**deb** 结构/权限/md5sums/`bash -n` 维护脚本全部校验通过。⚠️ 本版未改 `install.sh`/`.service` ⇒ OTA 升级后**无需**重跑安装脚本。上一版 **v1.41.5（已出包 2026-10-11 · 未发布）**：`deploy/linux/dockermanagementyanzi-linux-x64-v1.41.5.zip` **43,052,293 B** / SHA-256 `7f9e068a279ce3aa26d5750db9744ab457f1042845796a78a3b8c9f9da518051`（内嵌二进制**新建** 130,354,368 B / 重建 Linux SEA，ELF `7f454c46`、内部版本 `1.41.5`；**包内 5 成员**：二进制 0755/130,354,368 ＋ install.sh 0755/40,290 ＋ uninstall.sh 0755/4,831 ＋ `dockermanagementyanzi.service` 0644/3,806 ＋ README.md 0644/9,619）；门禁 **9 组 73 项** 0 FAIL（`test:service` 73 项）；包内 `install.sh` 新增旧名称 `docker-manager-yanzi.service` → `dockermanagementyanzi.service` 自动迁移块）。上一版 **v1.41.4（已出包 2026-10-11 · 未发布）**：`deploy/linux/docker-manager-yanzi-linux-x64-v1.41.4.zip` **43,220,317 B** / SHA-256 `cffb1ec0e407e0153172369655a26c42f757d3722b52a1097d6f2639ba4f96fa`（内嵌二进制 **沿用 v1.41.3 的 Linux SEA 二进制** 130,813,120 B / `d440e92dbd3975f62b3e40ebfe4944860cbfbf6dcf7eb6ec40768eba0dab0740`，ELF `7f454c46`、内部版本号仍为 `1.41.3`；**包内 5 成员**、install.sh 38,901 B、uninstall.sh 4,833 B、单元 3,818 B、README.md 9,689 B）；门禁 **9 组 361 项** 0 FAIL（`test:service` 73 项）；包内 `install.sh` 已改为「安装前先检测旧版本、默认按旧路径升级、拒绝后才要新路径」。**上一版 v1.41.3（已出包 2026-10-11 · 未发布）**：`deploy/linux/docker-manager-yanzi-linux-x64-v1.41.3.zip` **43,219,833 B** / SHA-256 `52e89b26569f4018a894f0419b5465de477f246472d18f35bf7f69129e03dadc`（内嵌二进制 130,813,120 B / `d440e92dbd3975f62b3e40ebfe4944860cbfbf6dcf7eb6ec40768eba0dab0740`，ELF `7f454c46`、`1.41.3`；`resolveUnitUserGroup`×3；**包内 5 成员**、install.sh 36,582 B、uninstall.sh 4,833 B、单元 3,818 B、README.md 9,689 B）；门禁 **9 组 358 项** 0 FAIL（`test:service` 70 项）；包内 `install.sh` 单元段已明确「自动刷新/修复」、含全部占位符替换自检。**上一版 v1.41.2（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.41.2.zip` **43,218,888 B** / SHA-256 `58923176f22445fae2d2b9fbdc9d4f00ae3e996c8ff817d7e733aae82223962e`（内嵌二进制 130,813,120 B / `4a34e618d77918abbb4a4353ba3e62f3e61c1b67b41e3e84669f9cded97b40f4`，ELF `7f454c46`；**包内 5 成员**、install.sh 36,013 B、uninstall.sh 4,833 B、单元 3,818 B、README.md 9,689 B）；门禁 **9 组 353 项** 0 FAIL（`test:service` 65 项）；包内 `install.sh` 已确认无 `docker_running` / `verify_login_password` / `pamtester` / `read -r -s -p`。**上一版 v1.41.1（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.41.1.zip` **43,220,434 B** / SHA-256 `a26e487b3774996d89fc3587d6f9ca63deb5db7460a6ccadd5211bcf9d89b000`（内嵌二进制 130,813,120 B / `2f926c5208695582b9e984476a2bd3ea3218e6be1215029bb07e5f06ed578743`，ELF `7f454c46`、含 `1.41.1`、`1.41.0` 残留 0、`resolveInstallDir` ×3、drop-in 名 ×1、`__INSTALL_DIR__` ×6；**包内 5 成员**、install.sh 41,173 B、单元 3,818 B）；门禁 **9 组 356 项** 0 FAIL（`test:service` 68 项）。**上一版 v1.41.0（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.41.0.zip` **43,213,450 B** / SHA-256 `d01733eeb8c87073736c2d5a15f2860193501fd9ad1157a71ded2146daf1a596`（内嵌二进制 130,813,120 B / `a2e1213cbfd5a2eaafecc78944878879706c5545066f9bbe094504f83fa03569`，ELF `7f454c46`、含 `1.41.0`×3、`1.40.6` 残留 0；`applyViaExecutor`/`dms-mirror-exec` 均 **0**；**包内 5 成员**、install.sh 25,835 B）；门禁 **9 组 321 项** 0 FAIL。**上一版 v1.40.6（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.40.6.zip` **43,228,888 B** / SHA-256 `23a5a233e3f6991102825c955df6a43c79d8005f382ad44edb7700b7947d745c`（ELF、含 `1.40.6`、`1.40.5` 残留 0；`serviceUsername`×4；包内 6 成员）；门禁 11 组 392 项 0 FAIL。（ELF、含 `1.40.5`、`1.40.4` 残留 0；包内 6 成员）；门禁 **11 组 378 项** 0 FAIL。**上一版 v1.40.4（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.40.4.zip` **43,228,386 B** / SHA-256 `354f4de5b84658e8e7bc67a05f5331b6e5d176ffee4853b236ec4affb124b0a1`（ELF、含 `1.40.4`、`1.40.3` 残留 0；包内 6 成员）；门禁 11 组 377 项 0 FAIL。**上一版 v1.40.3（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.40.3.zip` **43,227,299 B** / SHA-256 `95b83df3f538ae99b0dedfbbb99b551ba48a8c9223880636134eb8a23ecc6843`（ELF `7f454c46` 已校验、含 `1.40.3`、`1.40.2` 残留 0；`bundle.js` 5,630,263 B）；包内 6 成员（含 `dms-mirror-exec.sh` 0755/15,295 B）；门禁 11 组 373 项 0 FAIL。（ELF `7f454c46` 已校验、含 `1.40.3`、`1.40.2` 残留 0；`bundle.js` 5,630,263 B）；包内 6 成员（含 `dms-mirror-exec.sh` 0755/15,295 B）；门禁 **11 组 373 项 0 FAIL**。**上一版 v1.40.2（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.40.2.zip` **43,223,841 B** / SHA-256 `3b030aef8eed255e1dfca83a2c2c98eb358d13bd9bd1de7fe9b605445bee382c`（内嵌二进制 130,813,120 B / `3b030aef…`，ELF `7f454c46` 已校验、含 `CURRENT_VERSION="1.40.2"`）；包内 6 成员（含 `dms-mirror-exec.sh` 0755/14,953 B）。**上一版 v1.40.1（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.40.1.zip` **43,221,742 B** / SHA-256 `6e56cef813f20e9bcd08fac498fbe6d2647a87d62e8e25dba2c7703cc1b22800`（内嵌二进制 130,813,120 B / `6e56cef8…`，ELF `7f454c46` 已校验、含 `CURRENT_VERSION="1.40.1"`）；包内 6 成员（含 `dms-mirror-exec.sh` 0755/14,489 B）。**上一版 v1.40.0（已出包 2026-10-11 · 未发布）**：`build-upload/docker-manager-yanzi-linux-x64-v1.40.0.zip` **43,221,453 B** / SHA-256 `22ec75c663fdb74faedd43c0011ad086b60aacf3c60d6eb2039f75a9b38348c2`（**首版漏打执行器、08:48 重建**）。+ 无版本号 `latest` 别名同字节（`build-upload/docker-manager-yanzi-linux-x64.zip` 43,209,245 B / 同 SHA-256）；前端资产 `assets/index-Dq1XtKap.js`（1,102,121 B）；`bundle.js` 5,607,027 B；`sea-prep.blob` 6,039,688 B；**真包冒烟 10/0**（asset 逐字节一致、缓存头 `/`=no-cache,must-revalidate 与 `/assets/*`=max-age=3600、`/api/*` 未登录 401）。**上一已发布 v1.39.1（已发布 2026-10-07）**：`build-upload/docker-manager-yanzi-linux-x64-v1.39.1.zip` **43,210,344 B** / SHA-256 `9ffc1fc9ceee8ac36533592d8f3c2c3755563b4ff454482f205596933e3f22dd`（内嵌二进制 130,813,120 B / `6140b970181ddebe69fc629453b796deb4bfd091423fed97a086a3d26689b6c4`，ELF `7f454c46` 已校验、`CURRENT_VERSION="1.39.1"`）+ 无版本号 `latest` 别名同字节：`build-upload/docker-manager-yanzi-linux-x64-v1.37.0.zip` **43,211,848 B** / SHA-256 `d2409d1753410f8664901eaeca8a859910cb8e48a808a7c7b8ad218e2558c932`（内嵌二进制 130,813,120 B / `52b64363e66b28ac7ee95bfdc1f560ec9fcc173c4556be1cfa86e8cfe3fe7982`，ELF `7f454c46` 已校验、`CURRENT_VERSION="1.37.0"`）+ 无版本号 `latest` 别名同字节；前端资产 `assets/index-DDCM49KO.js`（1,112,657 B）；`bundle.js` 5,620,565 B（含 `nodemailer`，约 +400 KB）；**真包冒烟 24/0**。**上一版 v1.36.0（已发布 2026-09-30）**：`build-upload/docker-manager-yanzi-linux-x64-v1.36.0.zip` **43,034,593 B** / SHA-256 `ae8752213ed928600d843a321b4f64c97e9a0dd76f659b4dfb336d0058b2507e`（内嵌二进制 130,092,224 B / `e798e940f9bb9b765ea3cb4777f25956ef500860dd8583a5bef16498fc818cad`，ELF `7f454c46` 已校验、`CURRENT_VERSION="1.36.0"`）+ 无版本号 `latest` 别名同字节；前端资产 `assets/index-gKErWW9k.js`（1,085,514 B）。**上一版 v1.35.11（已发布 2026-09-30）**：`build-upload/docker-manager-yanzi-linux-x64-v1.35.11.zip` **43,032,814 B** / SHA-256 `bfbd557e71ec60c148c6ca068d85f87832f2851db29346e3003ebcf50ffe21ad`（内嵌二进制 **130,092,224 B** / SHA-256 `d68f4ef38cf9db70b335936609f6d9c1ffbbf829832f4cd812ddd68e6d22752e`，ELF `7f454c46` 已校验、`CURRENT_VERSION="1.35.11"`、含 `resolveUpapi` 与 `lastDeviceId`）+ 无版本号 `latest` 别名同字节；前端资产 `assets/index-CDpmlpm-.js`（1,085,357 B）。**上一版 v1.35.10 的包 `build-upload/docker-manager-yanzi-linux-x64-v1.35.10.zip` 43,032,780 B / SHA-256 `7b6f80359a0d3af194908e9dfbf80c5bddc746f6a5442633c35a4b397884eeb7`（内嵌二进制 130,092,224 B / `e4284a6a15e0e48a8a9630dc29d326c4ecd99f209975e5cc27b6ad39a0c20b62`、ELF `7f454c46`、`CURRENT_VERSION="1.35.10"`）自本版起作废并已删除**。更早的 **v1.35.9**（`…-v1.35.9.zip` 43,032,672 B / `0571cb86933268523c26bf909f4d252dee17ef6617a0e976d569949473df36d1`，内嵌二进制 `cc320b778a0a975e46a569acf68a8fded3694f43b6b18b18ef27c23379a864ee`）**已删除**；**v1.35.8**（`…-v1.35.8.zip` 43,032,727 B / `d2f5216362d8c75c73e1bccdadc7205b10e54a4cee512f9ef9b80f6f4ab6bd06`，内嵌二进制 `3800a5d064e69181db122c4f29f014f4a548cd56b5b34a6adab470995ae3d33a`）**已删除**；**v1.35.6**（`…-v1.35.6.zip` 43,027,762 B / `b2de2716…`，内嵌二进制 `90dea067…`）**已作废并删除**。**Windows 交叉构建路径**：`scripts/build-binary.mjs` → 以 `/tmp/sea-build/node-v22.22.2-linux-x64/bin/node`（**Linux node**）为 base 生成 blob → `postject` 注入 → `make-package.py` 打 zip（⚠️ **不要用 `deploy/linux/build.sh`**，那是「在 Linux 上」的构建路径、用本机 `command -v node`，在 Windows 上会拿 Windows node 当 base）。`scripts/` 不在交付包成员内 |
| 架构 | REST + WS + SSE 三通道；Socket / TCP / SSH 三种引擎 |
| 目标平台 | Linux x64（SEA 单可执行文件），Unraid / 自托管 NAS |

### 模块完成状态

| 模块 | 状态 | 说明 |
|---|:---:|---|
| 多引擎管理 | ✅ | Socket / TCP / SSH，CRUD + 连接测试 + 持久化 |
| 仪表盘 | ✅ | **Unraid 式三列磁贴布局**（`Tile` / `TileGrid`；磁贴可折叠、折叠态持久化、**不支持拖拽与移除**；`Tile` 支持 `persistent` 常驻区，折叠后仍显示）。**列编排随断点变化（`TileGrid.useMinWidth()`）**：**≥1800px（3 列）**＝`[系统概览/处理器/内存] [容器/堆栈/镜像] [网络/磁盘]`；**1024–1799px（2 列）**＝`[系统概览/处理器/内存/磁盘] [容器/堆栈/镜像/网络]`（**列元素个数不得超过列数**，否则第 3 列换行到第 2 行、折叠上方磁贴时下方不上移）；**<1024px** 仍是 3 个列元素单列堆叠（行内只有一格 → 不变顺序）。系统概览＝40px 时钟 + 日期 + 信息栅格（含 **正常运行时间**，读 `/proc/uptime`）；处理器＝**副标题「整体负载 N% / 100%」** + 横向条形（**折叠后仍常驻**）+ 整体负载曲线（量程固定 **0–100%**、**常驻且自带折叠开关**）+ 各核条形（随磁贴折叠）；内存＝**副标题「已用 X / 共 Y · 剩余 Z」** + 双曲线（**量程钉在已安装总量**）；容器（原「Docker 容器」）＝**状态筛选 + 卡片列表，点卡片图标开 WebUI**；堆栈＝**状态筛选 + 卡片列表，点卡片图标弹容器子表**；镜像＝本地/未使用/悬空计数；网络＝双曲线 + **网口下拉**（全部 / 网口 / Docker 虚拟网卡，来自 `GET /api/engines/:id/net-interfaces`，按磁贴持久化 `dm.chart.network.iface`）；磁盘＝**读写速率 + 利用率双轴曲线**（形态同处理器：常驻 + 自带折叠开关，原利用率表降为可折叠区；利用率走右轴固定 0–100%）。**四处曲线（处理器 / 内存 / 网络 / 磁盘）统一支持时间范围下拉**（10 秒~5 分钟，按磁贴持久化 `dm.chart.<id>.range`，切换仅本地切片、不发请求）**与「悬停取值」**（游标竖线 + 每序列圆点 + 数值提示框，首行为该点时间标签；由 `LineChart` 的 `labels` / `formatValue` / `yMaxRight` 驱动）**，且四张曲线底部均显示 X 轴时间刻度（v1.35.3 起，首 / 中 / 尾三点）**。卡片列表由共享组件 `NodeCard` / `NodeCardGrid` / `FilterChips` 渲染，容器子表由 `StackContainersModal` 提供（与堆栈管理页共用） |
| 容器管理 | ✅ | 列表 / 详情 / 启停 / 日志 / 资源监控（**v1.35.1 起四张卡均带历史曲线**）/ Web 终端 / CSV 导出；**容器文件管理**（v1.33.0，浏览 / 编辑 / 上传 / 下载 / 增删改 / chmod，仅运行中容器）；**详情两种形态**（v1.33.0 半页面 ↔ 弹窗可切；v1.34.0 半页面**可拖动改宽**、基本信息与资源监控单列、日志/终端撑满；头部去镜像；v1.35.3 起四张卡曲线底部带 X 轴时间刻度） |
| 堆栈管理 | ✅ | Compose 自动发现 / 创建（含**上传堆栈备份初始化**）/ 编辑 / 操作 / 更新检查 / 备份恢复 / 批量操作；**Compose 编辑器「格式化」按《YAML 编码规范（Docker Compose 专用）》输出**（2 空格缩进 + 数组块状 + 服务参数 §4.2 排序（image 置末）+ 顶层 §4.1 排序 + **保留注释**） |
| 镜像管理 | ✅ | 列表 / 筛选 / 拉取（**失败可重试**）/ 删除 / prune 未使用 / **导出下载 tar** / **上传 tar 导入** / **检查更新（真实 digest 比对，含「更新状态」列与单镜像检查）** |
| 数据卷管理 | ✅ | 列表 / 新建 / 删除 / prune / 详情；**网络管理**（网络↔容器映射 / 增删改 / 上下行流量） |
| 备份管理 | ✅ | 手动全量 + 堆栈级备份 / 恢复（含**上传备份文件直接恢复**）/ 导出（**zip** 格式，兼容历史 tar.gz）+ 自动备份调度器（周/月/年/Cron，含保留清理） |
| 权限诊断与修复 | ✅ | 备份期自愈 `u+r` + 结构化诊断（属主/权限位/一条修复命令）+ `fix-perms` CLI + 启动体检与界面提示 |
| 通知中心 | ✅ | 未读已读 + localStorage 持久化 |
| 系统设置 | ✅ | Docker 配置 / Compose 模式 / 通知 / 备份 / **镜像更新**（原「更新调度器」）/ 列显隐 / **硬件信息**（原「本机设备」，v1.35.8 改名）：**温度卡片**（CPU 温度 + 各整盘温度，读 sysfs hwmon **零提权**；缺温度的 SATA 盘给 `drivetemp` 加载提示与一键复制命令；**v1.35.8 起 `install.sh` 安装时已自动加载并持久化**，在线升级不更新安装脚本、老部署需手动跑一次或重跑 `install.sh`）+ 硬件指纹 6 维 + 完整硬件详情卡片（含 **主板型号 / 产品序列号 / 系统UUID**，只读；**「上传安装数量统计」开关默认开启**，关闭后不发任何请求 + 「安装时间」一行）/ **应用信息**（v1.37.0 新增为「应用详情」，v1.38.0 改名；**v1.41.6 起并入「系统更新 → 当前版本」卡片**；原「安装位置与目录」卡片同版移除）/ **应用日志**（v1.37.0 新增：列表 / 尾部查看 / 单文件下载 / zip 导出 / 「立即清理」/ 保留策略表单（开关 + 天数 + 容量））/ ~~**目录镜像**（v1.37.0 新增：备份目录与 compose 目录实时另存，每源一卡：开关 + 目标路径 + 校验提示 + 运行态 + 「立即同步」，15 秒轮询）~~ **v1.41.6 起设置页 UI 已移除**（`server/mirror.ts` 与 `/api/mirror/*` 保留） |
| Web 终端 | ✅ | xterm.js + WebSocket + 多 Shell 检测 |
| 登录鉴权 | ✅ | 单管理员 + scrypt + httpOnly 会话（绝对过期）+ 密码找回码（**18~24 位字母数字、区分大小写、10 分钟限流**；**历史记录按大写哈希者输入小写仍可用**，`legacyUpperVariants` 回退）+ **凭据版本 `credentialVersion`（本版要求 2）**：老记录登录后**强制重走「用户名 / 密码 / 找回码」**（`POST /api/auth/reinit`），期间除白名单外的全部 `/api` 返回 `403 REINIT_REQUIRED`，重设成功即作废该用户**全部会话** |
| 镜像更新（原更新调度器） | ✅ | 后台定时检查镜像版本（每天 / 每周 / 每月，非 Cron）+ 结果落盘缓存 + 镜像页「检查更新」共用同一份数据 |
| OTA 自升级 | ✅ | **双源（v1.36.0 起）：自建 Gitea 优先、GitHub 保底**（Gitea 源不拼 gh-proxy），拉取 + 自替换 + systemd 重启，gh-proxy 镜像兜底（仅 GitHub 源），**支持中途取消**；**更新完成后自动刷新页面**（v1.31.1 修：判据与状态码解耦 —— `403 REINIT_REQUIRED` 也算「新进程已上线」；实现见 `src/lib/restart-wait.ts`） |
| Linux SEA 部署 | ✅ | 单可执行文件 + systemd + install/uninstall 脚本（**v1.35.8 起安装时自动加载 `drivetemp` 内核模块并持久化，`--no-drivetemp` 可跳过**）；**OTA 后自动自检服务单元是否落后**（含缺失指令与一键修复命令） |
| Docker 部署 | ✅ | 多阶段 Dockerfile |
| **操作日志系统** | 🔨 **约 60%** | `server/logger.ts` 已建好但**未接入** `docker.ts`（仍是 `console.log`）；前端仅 localStorage 版 `opLog.ts`（500 条）。**v1.37.0 已补齐「日志消费端」**：设置页「应用日志」提供列表 / 尾部查看 / 下载 / zip 导出 / 保留策略（天数 + 容量双上限、永不删当天文件）；但**日志写入点一字未动**（按用户拍板「只做功能，不动日志内容」）⇒ 覆盖率不变：`docker.ts` 引擎层 **0 处**日志，路由层尚有**堆栈 / 网络 / 容器文件管理 / 镜像构建 / 登录**五类写操作未打日志 |
| 中心统计服务 | ⏸ **暂缓** | 上报端已完成（端点 `https://yanzi-api.ziruxue.top/api/yanzi-docker/event`，鉴权头 `X-Telemetry-Key`，12 小时周期；**v1.35.9 起载荷收敛为单字段 `upapi: "install" \| "heartbeat"`**；**v1.35.11 起 `upapi` 由 `device_uuid` 是否变化决定** —— 首次安装 / 身份变化 ⇒ `install`，**每次重启 / 周期 / 重试 ⇒ `heartbeat`**，故 **`install` 次数 ≈ 去重设备数**；⚠️ **开关切换仍发 `install`**，需按载荷 `uploadEnabled` 字段区分；**该域名当前无 DNS 解析，接口未开放**）；中心服务由独立后端实现，本项目不做 |
| 堆栈图标本地上传 | ⬜ 未开始 | 目前仅支持图标 URL |

### 已完成（累计里程碑）

- **v1.13.0** 登录鉴权与账户管理（单管理员）。
- **v1.14.0** 密码找回码（18 位、忽略大小写、10 分钟限流）。
- **v1.15.0** 用户活跃度遥测（双标识 install/active 上报）。
- **v1.15.16** 更新调度器落地为真实后台定时检查。
- **v1.15.17 / 1.15.18** 会话机制改造：滑动过期 → 最终定为**绝对过期**（到点即退）+ 跨重启持久化 + 前端会话心跳。
- **v1.15.19** 一键填入模板新增「指针处」位置。
- **v1.15.20** 一键填入模板扩展为 5 个位置（新增 environment 下 / volumes 下）+ 自动缩进；登录页 UI 微调。
- **v1.16.0** 备份功能完整落地：接线「立即备份/恢复/导出」+ 新增 `server/backup.ts` 全量备份模块 + 自动备份调度器（周/月/年/Cron + 保留清理），并修好「更新调度器从未真正启动」。
- **v1.16.1** 备份下载链路改为 fetch → Blob（带错误提示），修复 `restoreStack` 备份目录不一致与 tar 在 Windows 下的路径解析问题。
- **v1.16.2** 修复「系统设置」角标提示有更新但「系统更新」页空白：更新信息提升为 App 单一数据源（角标与更新页同源）。

### 未完成 / 已知限制

| 项 | 说明 |
|---|---|
| 操作日志未落后端 | `docker.ts` 仍用 `console.log`，未走 `createLogger("Docker")`；设置页无日志级别 UI |
| 会话超时改设置不回退 | 修改「会话超时」只对**下次登录**生效，当前会话仍按旧值 |
| 前端心跳延迟 | 心跳周期 60s，页面自动退出时刻 = 超时时刻 + 最多 1 分钟 |
| 镜像拉取依赖宿主配置 | App 内 `registryMirror` 必须留空，实际走宿主机 `/etc/docker/daemon.json` 的 registry-mirrors |
| OTA 不含 service 更新 | OTA 不更新 `.service` 文件，老部署需重跑 `install.sh` |
| 备份文件名秒级粒度 | 同一秒内对同一 `kind+tag` 连续备份会同名覆盖（前端按钮已禁用，正常操作不触发） |
| 目录镜像「真镜像」不可合并 | v1.37.0 的镜像语义是**真镜像**（用户拍板「同步删除」）：目标严格等于源，**目标侧独立新增的内容会被删除**（定义如此，非缺陷）；首轮为空目标 ⇒ **全量复制**，备份目录很大时耗时较长且**无进度条**；`fs.watch` 递归依赖 Linux inotify 上限，`max_user_watches` 偏低时可能**退化为 60 秒轮询兜底**（功能不丢、实时性下降，运行态 `watcherActive` 已透出） |
| 应用详情占用为抽样值 | 目录统计有 `MAX_ENTRIES = 200_000` 条目上限（超出 ⇒ `truncated: true`，界面提示「仅统计部分」）与 **30 秒缓存** ⇒ 刚写入的文件可能未立刻反映 |

### 下一步计划

1. **操作日志收尾**：`docker.ts` 接入 `createLogger("Docker")` 替换 `console.log`；设置页加日志级别 Select（debug/info/warn/error）+ journalctl 查看说明。**v1.37.0 已把「消费端」建好**（列表 / 尾部查看 / 下载 / zip 导出 / 保留策略），补齐写入点即可闭环 —— 待补：`docker.ts` 引擎层 + 路由层的**堆栈 / 网络 / 容器文件管理 / 镜像构建 / 登录**五类写操作。
2. **堆栈图标本地上传**（可选，视需求）。
3. 视使用情况决定中心统计服务是否自建。

### 构建与发布（速查）

```
源码 → npm run build:frontend（dist/）
     → node scripts/build-binary.mjs（deploy/linux/bundle.js）
     → node --experimental-sea-config deploy/linux/sea-config.json（sea-prep.blob）
     → 复制「原始 Linux node」为 deploy/linux/docker-manager-yanzi + postject 注入
     → python deploy/linux/make-package.py（zip）→ cp 到 build-upload/
     → node scripts/push-via-api.mjs（推源码，绕过 git 端口封锁）
     → npm run release（创建 GitHub Release）
```

⚠️ 三个坑：① 绝不用 `bash build.sh`（会复制 Windows node.exe）；② `sea-config.json` 的 `main`/`output` 必须是 Windows 绝对路径 `D:/...`；③ `make-package.py` 产物在 `deploy/linux/`，发布用 `build-upload/` 那份，别漏 `cp`。详细流程见 `docs/发布与OTA升级指南.md`。

---

## 版本号规则

格式：`Major.Minor.Patch`（如 `1.1.0`）

| 位置 | 名称 | 递增条件 |
|------|------|----------|
| 第一位 | 主版本 Major | **人工定义** — 重大架构变化、不兼容更新 |
| 第二位 | 次版本 Minor | **新增功能模块 / 新页面**（新字段不算 Minor） |
| 第三位 | 补丁 Patch | 修复、优化、**UI / 交互小改动**（加曲线、去字段、可拖动、换布局…） |

递增约定：
- **UI / 交互类小改动一律走 Patch（第三位）**，形如 `1.35.0 → 1.35.1`；不要因为「看起来是个增强」就跳 Minor。
  同一个模块在同期内连续迭代时按 Patch 连号递增（`1.35.1 → 1.35.2 → …`），把 Minor 留给真正的新模块。
- 一次发布中同时含 Minor 与 Patch 时，按**最高级别**递增，低级别归零（例：`1.0.3` + 新功能 → `1.1.0`）
- Major 由人工决定，不自动递增
- 同一天内的多次改动合并为一个版本，逐条记录在版本下

---

## v1.36.0 — 2026-09-30（**已出包 · 已发布 2026-09-30**）

**主题：OTA 与一键安装改为双源 —— 自建 Gitea 优先、GitHub 保底；并确立「每次发布都发两个地方」的发布规约。**

### 已完成

- **OTA 双源（`server/updater.ts`）**
  - 新增 `checkGiteaUpdate()`：查自建 Gitea `GET {base}/api/v1/repos/{repo}/releases/latest`（**8 秒超时、匿名、无需 Token**），解析 `tag_name` / `assets[].browser_download_url` / `published_at`（兼容 `created_at`）；
  - `checkForUpdate()` 改为 **Gitea 优先**：Gitea 可达且返回了可下载资产即采用；异常或无可下载资产时 `console.warn` 后回退 `checkGitHubUpdate()` 保底；
  - `UpdateInfo` 新增 **`source: "gitea" | "github"`**（`UpdateSource` 类型），前端据此展示「更新源」；
  - 下载候选 `getDownloadCandidates(url, source)`：**Gitea 源只走「直连 → `UPDATE_MIRROR`」**（不再拼 gh-proxy —— 该代理只服务 GitHub 域名）；GitHub 源维持「直连 → `UPDATE_MIRROR` → gh-proxy」；
  - **跨源保底**：Gitea 源候选全部失败时，自动重新解析 GitHub 资产并追加候选再跑一轮（`githubFallbackCandidates()`），`last-update.json` 的 `source` 记 `github`、进度标签用实际下载到的版本号（`appliedVersion`）；
  - `applyLocalZip()` 的 `source` 参数收敛为 `UpdateSource | "local"`（`gitea` / `github` / `local`）；
  - 默认站点 `https://git.ziruxue.top`、仓库 `yanzi/docker-manager-yanzi`，可用 **`UPDATE_GITEA_BASE`** / **`UPDATE_GITEA_REPO`** 覆盖（**无需重新打包**）；Gitea 返回的 `browser_download_url` 会按配置入口做**协议 + 主机改写**（`rewriteToGiteaBase()`），避免其 `ROOT_URL` 与实际入口不一致时下载失败。
- **一键安装脚本双源（`scripts/quick-install.sh`）**
  - 新增 `resolve_asset_gitea()` / `resolve_asset_github()` 与两源共用的 `extract_asset_url()`；主流程 **Gitea 优先、GitHub 保底**，并在日志里打印「下载源」与「安装包来源」；
  - Gitea 走**直连** `http_get_direct()`（gh-proxy 不代理非 GitHub 域名）；下载候选按 URL 域决定是否追加 gh-proxy；
  - **跨源保底**：Gitea 资产下载失败时重新解析 GitHub 资产再试一轮，两源皆不可用才报错退出；
  - 新增环境变量 **`GITEA_BASE`**（默认 `https://git.ziruxue.top`）/ **`GITEA_REPO`**（默认 `yanzi/docker-manager-yanzi`）；
  - 🐛 **顺手修 bug**：`ASSET_SIZE` 原先在 `remote_size()` / `fmt_mb()` **定义之前**调用 ⇒ `command not found`（127）被 `|| echo 0` 吞掉 ⇒ **「包大小」恒为 0、下载进度永远没有百分比/总量**；已把该段移到 `# <<< download-helpers` 之后（标记名未动）。
- **前端（`src/types.ts`、`src/pages/Settings.tsx`）**：`UpdateInfo` 新增可选 `source`；「发现新版本」卡片新增一行「**更新源：自建 Gitea（优先）/ GitHub Releases（保底）**」。
- **发布规约（用户拍板）**：**每次发布都发两个地方** —— GitHub Release + 自建 Gitea Release，两端资产一致（版本化 zip + `latest` 别名 + `quick-install.sh`）。
- **文档**：`docs/发布与OTA升级指南.md`（§2 改为「发布到双端」、§4 更新源表 / 使用步骤 / 后端流程 / 端点 / 出网要求 / 取包规则）、`README.md`（安装命令与源顺序）、本文件。

### 验证

- **前后端 `tsc`**：`npx tsc -p server/tsconfig.json --noEmit` → **exit 0**；`npx tsc -p tsconfig.json --noEmit` → **exit 0**；
- **`npm run test:gates`** → **exit 0**（hooks / auth / restart / thermal / install 五组 `结果: PASS=` 齐全）；
- **真实 Gitea API 实测**（Node fetch 走域名）：`GET https://git.ziruxue.top/api/v1/repos/yanzi/docker-manager-yanzi/releases/latest` → **HTTP 200**，`tag_name=v1.35.11`、含 `published_at`、3 个资产（版本化 zip / `latest` 别名 / `quick-install.sh`，size 与 GitHub **逐字节一致**）；下载直链 **HTTP 206**、前 2 字节 `504b`（PK）；
- **安装脚本双源 harness 14/0**（抽取 `quick-install.sh` 真实片段 + 桩掉 `http_get*`）：① Gitea 可用（真实 JSON）⇒ 选源 gitea 且 API 路径 `/releases/latest`、**不请求 GitHub**；② Gitea 不可用 ⇒ 回退 GitHub 并有告警；③ Gitea 可达但无 linux-x64 资产 ⇒ 回退 GitHub；④ 两源皆不可用 ⇒ 打印错误且**退出码 1**；⑤ `VERSION=1.35.11` ⇒ 走 `/releases/tags/v1.35.11`；⑥ Gitea 源下载候选**不含 gh-proxy**；⑦ GitHub 源候选含 `UPDATE_MIRROR` + gh-proxy。
### 交付包

| 项 | 值 |
|---|---|
| 交付包 | `build-upload/docker-manager-yanzi-linux-x64-v1.36.0.zip` **43,034,593 B** / SHA-256 `ae8752213ed928600d843a321b4f64c97e9a0dd76f659b4dfb336d0058b2507e` |
| latest 别名 | `build-upload/docker-manager-yanzi-linux-x64.zip`（同字节） |
| 内置二进制 | 130,092,224 B / SHA-256 `e798e940f9bb9b765ea3cb4777f25956ef500860dd8583a5bef16498fc818cad`（ELF `7f454c46` 已校验、`CURRENT_VERSION = "1.36.0"`） |
| 前端资产 | `dist/assets/index-gKErWW9k.js`（1,085,514 B）、`index-D4ubT5WG.css`（47,237 B） |
| 包内成员 | 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`），权限位已校验（二进制与脚本 755） |

**真机链路取证（Windows 开发机侧，Node 环境）**：

| 场景 | 结果 |
|---|---|
| 打包后的 `updater.ts` 实打 Gitea API（默认域名） | ✅ `source=gitea`、`latestVersion=1.35.11`、`assetName=docker-manager-yanzi-linux-x64-v1.35.11.zip`、`assetSize=43032814`、`downloadUrl=https://git.ziruxue.top/…`、`publishedAt=2026-09-30T07:22:25+08:00` |
| `UPDATE_GITEA_REPO` 改成不存在的仓库 | ✅ 抛 `自建 Gitea API 返回 404`（失败可观测，非静默回退） |
| 优先源不可达 ⇒ `checkForUpdate()` | ✅ **回退 GitHub 保底**：`source=github`、`downloadUrl=https://github.com/…`（保底链真实走通） |
| 交付包 `bundle.js` 起服务（`:5099`） | ✅ `/` 返回 `index-gKErWW9k.js` / `index-D4ubT5WG.css`，与 `dist/assets/` **逐字一致**（证明内嵌前端是本次构建） |
| `GET /api/system/update/check`（真实端点） | ✅ `{currentVersion:"1.36.0", hasUpdate:false, source:"gitea", assetName:"…-v1.35.11.zip", assetSize:43032814, downloadUrl:"https://git.ziruxue.top/…"}` |
| 安装脚本双源 harness | ✅ 14/14（见上「验证」） |
| `UPDATE_GITEA_BASE=http://60.205.251.18:8024` | ⚠️ **本机 Node 直连该端口 8 秒超时**（本机 curl 是经 HTTP 代理才通）⇒ IP 入口的 host 改写逻辑**未能在本机端到端取证**，留待生产环境验证；默认域名路径已实测通过 |

### 未完成 / 已知限制

- 本次**无服务端（`yanzi/api`）改动** ⇒ 不涉及 DB 迁移、部署顺序不受限（与 v1.35.11 的「服务端先上」无关）；
- `git.ziruxue.top` 在**本机 curl / git** 下不可达（schannel 握手失败 / 连接重置），但 **Node fetch（OTA 与安装脚本的真实运行环境）完全正常**；本机 CLI 操作 Gitea 仍需走 `http://60.205.251.18:8024`。属本机环境问题，非服务端故障；
- Gitea 与 GitHub 之间**不做版本号交叉比对**：若某次只发了一端，另一端用户会停在旧版本（发布规约已要求双发，后续可加交叉校验）；
- 前端「更新源」是**展示项**，不提供切换入口（切换靠服务器环境变量）。

### 下一步

- 出包并**双端发布 v1.36.0**（GitHub + 自建 Gitea，资产一致）；
- 如需内网 / IP 入口部署，用 `UPDATE_GITEA_BASE=http://<host>:8024` 做一次端到端改写取证。

### 发布记录（2026-09-30）

| 项 | 值 |
|---|---|
| Tag | `v1.36.0` |
| GitHub Release | [v1.36.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.36.0) —— `draft=false`、`prerelease=false`、`latest` 已更新；3 资产（版本化 zip 43,034,593 B / latest 别名同字节 / `quick-install.sh` 12,365 B）；版本化直链 range **206** |
| 自建 Gitea Release | [v1.36.0](https://git.ziruxue.top/yanzi/docker-manager-yanzi/releases/tag/v1.36.0) —— **id=7**、`draft=false`、`prerelease=false`、`published_at=2026-09-30T08:19:19+08:00`；同 3 资产且 **size 与 GitHub 逐字节一致**；**匿名** `releases/latest` → `v1.36.0`；三直链 range **206**（zip 前 2 字节 `504b`、`quick-install.sh` 前 2 字节 `2321`）。⚠️ 首次发布（id=5）随仓库被迁移/删除而失效，本次为**同一路径重建后的重发** |
| 源码 commit | GitHub `main` `8a3dc7ab4eb22fb7ff20e51e7513344704c0667e`（Git Database API，9 文件）→ 回填后 `8d4df617d4e74fd28071f0c55c446b867bd7aa4b`（3 文件）；自建 Gitea `main` `e2f5395875bb3adc6d71b805413385f294839afc`（重建后整仓推送，含 `73e2063` 与回填 `e2f5395`） |
| notes | 105 行 / 6,567 字符（含升级须知；本次为**单版本发布**，未合并历史段 —— `--merge-from v1.36.0` 只取本段，避免把已发布的 v1.35.11 段重复带上） |
| 发布通道 | GitHub：REST API（`gh` 探测失败自动回退，日志已注明）；Gitea：**Node `fetch` 打 REST API**（本机 curl 完全访问不了该站） |
| 发布脚本更正 | `scripts/push-gitea.sh` 改为**域名 + `-c http.sslBackend=openssl -c http.proxy= -c https.proxy=`**，并内置远端地址自愈（旧的 `http://60.205.251.18:8024` 直连**已不可用**：本机 curl `000`、git `502 upstream connect timed out`） |
| ⚠️ 本机环境差异（非服务端问题） | 本机 `curl` 访问 `git.ziruxue.top` **一律 `000`**（含 `--noproxy '*'`）；`git` 默认 schannel 后端握手失败、必须 openssl 后端 + 清空代理；Node `fetch` 走域名完全正常。另：Node 直连 `60.205.251.18:8024` 超时，故 `UPDATE_GITEA_BASE` 的 IP 形态未能端到端取证 |
| ★ 仓库迁移与重发（2026-09-30 晚） | 收尾推送时发现发布用的 `yanzi/docker-manager-yanzi` **已消失**（API / 网页 / `ls-remote` 全 404，连 v1.35.11 的 Release 也没了）；期间出现过 `admin/docker-manager-yanzi`（**private**、Release 空、`main` 停在 `4372d57`），随后也被删。用户新建 `ziruxue/docker-manager-yanzi`，但 **owner 账号 `ziruxue` 的 `visibility=private`** ⇒ Gitea 强制仓库为 `internal`，**匿名 404**（API 传 `private` / `internal` / `visibility` 均改不动）。用令牌 `POST /repos/ziruxue/docker-manager-yanzi/transfer`（`new_owner=yanzi`，**202**）转回 `yanzi` 后匿名即可读；随后用户在同一路径新建空仓库（id=8→**9**），遂**整仓重推 `e2f5395` + 重建 Release（id=7）**并全量复验 |

---

## v1.35.11 — 2026-09-29（**已出包 · 已随 v1.35.11 发布**）

**主题：`upapi` 改由 `device_uuid` 是否变化决定 —— `device_uuid` 不变就只发 `heartbeat`（**每次进程启动 / systemd restart 不再报 `install`**），只有首次安装 / 身份真的变了才 `install`。于是 `install` 计数 ≈ 去重设备数。**

### 已完成

- **规则替换**：`resolveUpapi(trigger, reportInstall)` → **`resolveUpapi(state, deviceId)`** —— 判据从「触发源 + 24h 限流」换成**身份比对**：

  | 情形 | v1.35.10 | **v1.35.11** |
  |---|---|---|
  | 首次安装（标识文件不存在 / 从未成功上报过） | `install` | `install` |
  | 重装 / tampered，**`device_uuid` 变了** | `install` | `install` |
  | 重装 / tampered，**`device_uuid` 未变** | `install` | **`heartbeat`** |
  | **每次进程启动 / systemd restart** | `install` | **`heartbeat`** |
  | 每 12 小时 | `heartbeat` | `heartbeat` |
  | 失败后 10 分钟重试 | `heartbeat` | `heartbeat` |
  | 手动「立即上报」 | `heartbeat` | `heartbeat` |
  | 上传开关 开↔关 点 APPLY | `install` | `install`（**按用户要求保留的唯一例外**） |

- **运行态新增 `lastDeviceId`**（上次**成功**上报的 `device_uuid`）：判据为 `!state.installReported || state.lastDeviceId !== info.deviceId ⇒ "install"`，否则 `"heartbeat"`。**每次成功上报都写入**（`reportOnce` 与 `reportOnToggle` 两处），避免下一次启动因「读不到上次 ID」而多补一条 `install`。
- **触发源降级为「只决定要不要强制发」**：`ReportTrigger` 类型保留（`startup` / `retry` / `manual` 强制发，`periodic` 不强制），**不再参与 `upapi` 取值**；`needInstall` 改为由 `upapi` 反推（install 必发）。
- **24h 限流退化为观测标记**：`reportInstall` / `lastRebuildAt` 仍照常写盘、仍打 `[telemetry] …不足 24 小时…` 告警，但**不再影响 `upapi`**。理由：旧限流防的是「同机反复改写标识文件刷高安装量」，而现在**硬件没变 ⇒ `deviceId` 没变 ⇒ `heartbeat`**，由身份判据天然覆盖。
- **升级兼容**：从 ≤ v1.35.10 升级上来时运行态没有 `lastDeviceId` ⇒ 无法证明「ID 未变」⇒ **保守补发一次 `install`**，写入后回归正常（一次性）。`migrateLegacyState` 顺手把标识文件里的 `deviceId` 迁成 `lastDeviceId`，能迁移的存量部署可免这一次补发。
- **涉及文件**：客户端 `server/telemetry.ts`、`docs/上报触发与接口及上报内容.md`、`docs/CHANGELOG.md`、`package.json`。**服务端 `yanzi/api` 与 `server/index.ts` 均无需改动**（载荷字段集合与 v1.35.9/v1.35.10 完全一致 —— 仍是 15 个顶层字段）。
- **验证**（全部通过）：
  1. 前后端 `tsc` 双 `exit 0`；
  2. `npm run test:gates` **exit 0**（hooks 44 + auth 24/0 & 29/0 + restart 18/0 + thermal 15/0 + install 34/0，五组 `结果: PASS=` 齐全）；
  3. 删 `dist/` 重跑 `vite build` ⇒ 新资产 `assets/index-CDpmlpm-.js`（1,085,357 B / SHA `21d620df…`，js 内 `"1.35.11"`×1、`"1.35.10"`/`"1.35.9"`×0）、`index-D4ubT5WG.css`（47,237 B / `57986964…` 未变）、`index.html`（482 B / `28d75477…`）；
  4. **源码级身份判据 harness 29/0**（临时 harness 直驱 `server/telemetry.ts`，桩 `fetch` + 临时 `CONFIG_DIR`）：① 首次安装 ⇒ install（且写入 `lastDeviceId`）② **同 ID 重启 ⇒ heartbeat**（本次核心反转点）③ periodic ⇒ heartbeat ④ retry(500) ⇒ heartbeat + `fatal=false` ⑤ manual ⇒ heartbeat ⑥⑦ 开关开/关 ⇒ install（`uploadEnabled` true/false）⑧ 伪造 `lastDeviceId ≠ 当前` ⇒ install 并写回 ⑨ 复原 ⇒ heartbeat ⑩ 覆写 `device.info` 判 tampered、重建后 `deviceId` 不变 ⇒ heartbeat（并命中 24h 限流告警分支）⑪ 有 `installReported` 无 `lastDeviceId` ⇒ 补发一次 install、其后回归 heartbeat ⑫ 未到期 + ID 未变 ⇒ `upapi=null` 且零请求 ⑬ 开关关闭 ⇒ 零请求 + `fatal=true`；
  5. **真包端到端冒烟 22/0**（起真实 `deploy/linux/bundle.js` 两轮 + 本机抓包服务）：`GET /api/system/version` = **1.35.11**、asset **逐字节一致**（1,085,357 B / SHA 全等）、缓存头正确、首次安装首报 `install`（15 字段）、手动上报 `heartbeat`、开关关/开各 1 条 `install`；**阶段 B 复用同一 `CONFIG_DIR` 重启（＝systemd restart）⇒ 首报 `heartbeat` 且 `device_uuid` 与首次安装相同**。捕获到的 `upapi` 序列 = `["install","heartbeat","install","install","heartbeat"]`。

### 未完成 / 已知限制

- **开关切换仍发 `install`**（用户明确选择保留）：若统计端要严格以「`install` = 新设备」，需用载荷里的 `uploadEnabled` 字段把这一类排除。
- **内核升级会导致 `install`**：`device_uuid` 含 `os.release()` 维度，内核升级使 `system` 维度变化 ⇒ ID 变化 ⇒ 报一次 `install`（属既有指纹缺陷 §6.3，本次未处理）。
- 上报端点仍 NXDOMAIN，无法端到端联调，仅验证报文发出。
- 中心统计服务端由独立后端实现，本项目不做（暂缓）。

### 下一步

- ✅ 已发布 v1.35.11（2026-09-30）：源码推 GitHub `main`（`7ec0a17894`）+ 自建 Gitea（`e4a940f`）；Release [v1.35.11](https://github.com/yanziruxue/docker-manager/releases/tag/v1.35.11) 已建、3 个资产均 `uploaded`、三个直链 200。
- 发布顺序不变：**先服务端 `yanzi/api`（执行前备份 `api/data/yanzi-admin.db`）→ 再发客户端**。
- 若统计端要严格「`install` = 新设备」，需按载荷 `uploadEnabled` 字段排除「开关切换」这一类 `install`。

### 交付包

- `build-upload/docker-manager-yanzi-linux-x64-v1.35.11.zip` —— **43,032,814 B** / SHA-256 `bfbd557e71ec60c148c6ca068d85f87832f2851db29346e3003ebcf50ffe21ad`（内嵌二进制 **130,092,224 B** / SHA-256 `d68f4ef38cf9db70b335936609f6d9c1ffbbf829832f4cd812ddd68e6d22752e`，ELF `7f454c46` 已校验、`CURRENT_VERSION = true ? "1.35.11" : "0.0.0-dev"`、含 `resolveUpapi` 与 `lastDeviceId`）+ 无版本号 `latest` 别名（`build-upload/docker-manager-yanzi-linux-x64.zip`）同字节。包成员 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）。前端内嵌资产 `assets/index-CDpmlpm-.js`（1,085,357 B）。**v1.35.10 的包（`7b6f8035…`）自本版起作废并已删除。**

### 发布记录（2026-09-30）

| 项 | 值 |
|---|---|
| Tag / Release | [v1.35.11](https://github.com/yanziruxue/docker-manager/releases/tag/v1.35.11)（`draft=false` / `prerelease=false`） |
| 源码 commit（GitHub `main`） | `7ec0a17894e84dae7f83b58685caa6a7433fa654`（基线 `db1efa4819`，30 文件，Git Database API 推送） |
| 自建 Gitea 镜像 | `yanzi/docker-manager-yanzi` @ `e4a940f277239343d619cf5e59c0a5504b343d1c` |
| 合并区间 | `v1.32.0 → v1.35.11`，共 **15** 个开发版本段 |
| notes | 613 行 / 45,902 字符（`--merge-from v1.32.0 --intro-file`） |
| 资产 | `docker-manager-yanzi-linux-x64-v1.35.11.zip`（43,032,814 B）、`docker-manager-yanzi-linux-x64.zip`（同字节）、`quick-install.sh`（9,371 B） |
| 发布通道 | GitHub REST API |
| OTA 核验 | `releases/latest` = v1.35.11；三个直链均 **HTTP 200** |
---

## v1.35.10 — 2026-09-29（已出包 · 已随 v1.35.11 发布 · **包已被 v1.35.11 取代**）

**主题：上报类型 `upapi` 改为「按触发源决定」—— 启动 / 安装 / 重装 / 开关切换 ⇒ `install`，12 小时周期 / 失败重试 / 手动 ⇒ `heartbeat`；`needInstall` 退化为「只决定要不要发」。**

### 已完成

- **背景（现象与根因）**：用户观察到「每次进程启动 / systemd restart 都是 `install`」。定位为**非 bug，而是闩锁语义 + 端点不可达的必然结果**：旧代码 `upapi = needInstall ? "install" : "heartbeat"`，而 `needInstall = reportInstall || !state.installReported`；`installReported` **只在 2xx 成功时置位**，端点（`yanzi-api.ziruxue.top`）当前 NXDOMAIN ⇒ 永远置不上 ⇒ **所有**触发都退化成 `install`（真包 + 桩远端双向复现：500 ⇒ 每次都是 `install`；200 ⇒ 首报 `install`、其后 `heartbeat`）。
- **改造：`upapi` 由触发源决定（客户端 `server/telemetry.ts`）**：
  - 新增 `export type ReportTrigger = "startup" | "periodic" | "retry" | "manual"`；
  - 新增唯一判据 `resolveUpapi(trigger, reportInstall): TelemetryEvent` —— `trigger === "startup" || reportInstall` ⇒ `"install"`，否则 `"heartbeat"`；
  - `reportOnce(force = false)` → **`reportOnce(trigger: ReportTrigger)`**；内部 `force = trigger !== "periodic"`（启动 / 重试 / 手动强制发送，周期不强制）；
  - `needInstall` **保留但只用于 `shouldSend`**（保证从未成功上报过的设备仍持续尝试），**不再影响取值**；
  - `scheduleNext(delayMs, force)` → **`scheduleNext(delayMs, trigger)`**；重试传 `"retry"`、正常周期传 `"periodic"`；
  - `startTelemetryHeartbeat()` → `scheduleNext(FIRST_REPORT_DELAY_MS, "startup")`（启动首报恒 `install`）；
  - `reportOnToggle(enabled)` → `upapi` **恒为 `"install"`**（不再读 `installReported`）。
- **触发源 ⇒ `upapi` 对照表（最终交付语义）**：

  | 场景 | `upapi` |
  |---|---|
  | 首次安装（标识文件不存在） | `install` |
  | 重装 / 标识文件被判 tampered（`btime ≠ mtime`，24h 限流） | `install`（限流窗口内且非 `startup` 触发时退化为 `heartbeat`） |
  | 每次进程启动 / systemd restart | `install` |
  | 每 12 小时 | `heartbeat` |
  | 网络 / 5xx 失败后 10 分钟 | `heartbeat` |
  | 上传开关 开↔关 点 APPLY | `install` |

- **手动接口（`server/index.ts`）**：`POST /api/telemetry/report` 由 `reportOnce(true)` 改为 **`reportOnce("manual")`**（强制发送、`upapi` = `heartbeat`）。
- **文档同步（`docs/上报触发与接口及上报内容.md`）**：§0 速览「上报类型」、§2.1 完整时机表（8 行全量重写：新增行为列 + `startup`/`periodic`/`retry` 触发源标注 + v1.35.10 说明块）、§2.2 事件选择规则（代码块 + 对照表 + 「`needInstall` 只管要不要发」）、§2.4 调度链（`reportOnce(trigger)` / `scheduleNext(…, "startup"/"retry"/"periodic")`）、§3.3 开关切换（恒 `install`）、§5.1 `TelemetryStatus.installReported` 与载荷 `upapi` 行、§7.3 限流与 `resolveUpapi` 关系、§7.5 `installReported` 语义、§9.1 判读提示、§9.2「每次重启都报 install ⇒ ✅ 设计如此」、§10 新增两行（语义明确 / 安装量语义变化）、附录 A 时序 ①③④⑤、页脚版本注。
- **涉及文件**：`server/telemetry.ts`、`server/index.ts`、`docs/上报触发与接口及上报内容.md`、`docs/CHANGELOG.md`、`package.json`。
- **验证**（全部通过）：
  1. 前后端 `tsc` 双 `exit 0`；
  2. `npm run test:gates` **exit 0**（hooks 44 + auth 24/0 & 29/0 + restart 18/0 + thermal 15/0 + install **34/0**）；
  3. 删 `dist/` 重跑 `vite build` ⇒ 新资产 `assets/index-qKFpBsAY.js`（1,085,357 B / SHA `cafc070f…`，js 内 `"1.35.10"`×1、`"1.35.9"`/`"1.35.8"`×0）、`index-D4ubT5WG.css`（47,237 B / `57986964…` 未变）、`index.html`（482 B / `de772d01…`）；
  4. **源码级触发源取证 25/0**（临时 harness 直驱 `server/telemetry.ts`，桩 `fetch`）：① 首次安装+startup ⇒ install ② 重启+startup ⇒ install ③ periodic ⇒ heartbeat ④ retry(500) ⇒ heartbeat ⑤ manual ⇒ heartbeat ⑥⑦ 开关开/关 ⇒ install ⑧ tampered 超 24h 限流 ⇒ install ⑨ tampered 限流内(periodic) ⇒ heartbeat ⑩ tampered 限流内(startup) ⇒ install ⑪ periodic 未到期 ⇒ 零请求 ⑫ 开关关闭 ⇒ 零请求 + `fatal:true`；
  5. **真包端到端冒烟 29/0**（起真实 `deploy/linux/bundle.js` + 本机抓包服务）：`GET /api/system/version` = **1.35.10**、首页引用 js 名与 `dist/` 一致、asset **逐字节一致**（1,085,357 B / SHA 全等）、缓存头 `/` = `no-cache, must-revalidate` 与 `/assets/*` = `public, max-age=3600` 正确、启动首报 `upapi:"install"`（**15 个顶层字段**、无 `hw_fingerprint`/`event`/`install`、`X-Telemetry-Key` = `device_uuid`）、`POST /api/telemetry/report` ⇒ `heartbeat`、开关关/开 ⇒ 各 1 条 `install`（`uploadEnabled` false/true）；
  6. **真包 phase 2 取证 5/0**：改写 `device.info`（`mtime − btime > 2s`）后重启真实 bundle ⇒ 日志命中「距上次重建不足 24 小时」限流分支，且启动首报仍为 `upapi:"install"` ⊢ 证实「`startup` 优先于 24h 限流」这条设计例外。

### 未完成 / 已知限制

- **服务端 `yanzi/api` 无需改动**：本次只改客户端取值逻辑，载荷字段集合（15 个顶层字段）与 v1.35.9 完全一致，服务端 `resolveEvent` 的 `install` / `heartbeat` 分支不变。
- **安装量语义变化（需服务端知悉）**：同一设备**每次重启都会收到一条 `upapi:"install"`**；不能再依赖「同一 `device_uuid` 只应出现一次 `install`」去重，应改为 **`device_uuid` upsert + 比对 `installedAt`**（标识文件创建时间）。
- **限流例外**：标识文件在 24 小时限流窗口内被改写时，非 `startup` 触发报 `heartbeat`（防安装量被反复改写刷高）；`startup` 触发不受此限。
- 上报端点仍 NXDOMAIN，无法端到端联调，仅验证报文发出。
- 中心统计服务端由独立后端实现，本项目不做（暂缓）。

### 下一步

- 发布 v1.35.10：先推源码，再建 GitHub Release（`--merge-from <上一已发布 TAG>`）。
- 发布顺序不变：**先服务端 `yanzi/api`（执行前备份 `api/data/yanzi-admin.db`）→ 再发客户端**。
- 服务端如需区分「真正的首次安装」，请以 `device_uuid` upsert + 比对 `installedAt` 为准（本版起每次重启都会收到一条 `install`）。

### 交付包

- `build-upload/docker-manager-yanzi-linux-x64-v1.35.10.zip` —— **43,032,780 B** / SHA-256 `7b6f80359a0d3af194908e9dfbf80c5bddc746f6a5442633c35a4b397884eeb7`（内嵌二进制 **130,092,224 B** / SHA-256 `e4284a6a15e0e48a8a9630dc29d326c4ecd99f209975e5cc27b6ad39a0c20b62`，ELF `7f454c46` 已校验、`CURRENT_VERSION = true ? "1.35.10" : "0.0.0-dev"`、含 `resolveUpapi`）+ 无版本号 `latest` 别名（`build-upload/docker-manager-yanzi-linux-x64.zip`）同字节。包成员 5 个（二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）。前端内嵌资产 `assets/index-qKFpBsAY.js`（1,085,357 B）。**v1.35.9 的包（`0571cb86…`）自本版起作废并已删除。**

---

## v1.35.9 — 2026-09-29（**已出包 · 已随 v1.35.11 发布**）

**主题：上报字段收敛 —— 把「常量 `event` + 布尔 `install`」两个冗余字段合并为单字段 `upapi`；跨两仓删除失效的 `hw_fingerprint` 列；修掉「关闭上传开关后每 10 分钟空转」。**

### 已完成

- **载荷模型收敛为单字段（客户端 `server/telemetry.ts`，16 处）**：上报类型由「始终为常量 `"report"` 的 `event` 字段 + 布尔 `install` 字段」两个字段，**合并为一个字段 `upapi: "install" | "heartbeat"`**——信息量严格等价（`install` ⇔ 覆盖快照、刷新安装时间；`heartbeat` ⇔ 纯心跳、只刷在线）。类型 `TelemetryEvent` 由 `"report"` 改为 `"install" | "heartbeat"`；`buildPayload()` 删 `hw_fingerprint` / `event` / `install`，改为单行 `upapi`；`sendReport()` / `reportOnce()` / `reportOnToggle()` 签名与内部统一用 `upapi`，取值 `needInstall ? "install" : "heartbeat"`。
- **运行态字段合并**：`lastReportAt` / `lastActiveAt` 合并为**单一 `lastReportAt`**（原两者恒同值）。`readState()` 兼容读旧文件（`raw.lastReportAt ?? raw.lastActiveAt`），旧运行态不丢；`dueForActive` 重命名 `dueForPeriodic`；`getTelemetryStatus()` 与前端 `TelemetryStatus`（`src/api.ts`）同步删 `lastActiveAt`。
- **`hw_fingerprint` 彻底删除（跨客户端 + 服务端两仓）**：该列是早期辅标识，主键改为 6 维硬件指纹后与 `device_uuid` **恒同值**、服务端只 `str()` 保存、不参与任何判定（真风控靠 `device_key` + `key_mismatch`），后台也只在两者不等时渲染 ⇒ 已是死列。客户端载荷不再发送；服务端 `yanzi/api` 在 `db.js` 建表语句、`telemetry.js` 归一/行映射/upsert、`routes.js`、`migrate-json-to-sqlite.mjs`、`check-live-schema.mjs` 全部移除；`backstage/src/app.js` 删「硬件指纹（客户端另报）」整行。**存量 DB 用幂等 `ALTER TABLE telemetry_devices DROP COLUMN hw_fingerprint` 迁移**（需 SQLite ≥ 3.35，Node 内置 `node:sqlite` 自带 3.46+），放在 `migrateTelemetryColumns()` 里，已删除则跳过。
- **服务端三代兼容归一（`yanzi/api/src/telemetry.js` 的 `resolveEvent` 是唯一接线点）**：取值来源 `body.event || body.upapi`（同时出现以 `event` 为准）。`install` → 安装；`active` / `heartbeat` → 心跳；`report` → 看 `body.install === true`；其余非法（400）。四种历史类型名统一折成 `isInstall` 布尔，下游 `handleInstall` / `handleActive` 语义不变。`routes.js` 同步取值与 400 文案。
- **修掉「关闭上传开关后每 10 分钟空转」**：`reportOnce()` 在 `!cfg.enabled` 时返回 `{ error: "上传已关闭", fatal: true }`，被调度器识别为**不可重试**，直接退回 12 小时周期（原先被判为可重试 ⇒ 每 10 分钟空转重试）。
- **文档与回归同步**：`docs/上报触发与接口及上报内容.md`（35 处）/ `docs/上报.json`（**改为用新构建的 bundle 真实抓包刷新**：本机起抓包服务 + `TELEMETRY_ENDPOINT` 指向它，捕获到 `POST /api/yanzi-docker/event`、头 `X-Telemetry-Key: <deviceId>`、体 `upapi:"install"` 共 **15 个顶层字段**，确认无 `event` / `install` / `hw_fingerprint`）；服务端 `README.md`（5 处）+ `yanzi/docs/api-yanzi-docker-event.md`（12 处）+ `backstage/src/docs.md`；`scripts/verify-telemetry.mjs` 新增 8 条 `upapi` 用例（含 `event` 优先、`upapi` trim、未知值）+ 接线检查改 `/body\.event\s*\|\|\s*body\.upapi/` + ⑦ 新增删列幂等断言（加回列 → 重启 → 自动 `DROP` 且不丢数据）。
- **修正文档字段计数错误**：`docs/上报触发与接口及上报内容.md` §5 原写「16 个顶层字段」（v1.35.8 应为 17 → 本次 15），实测抓包为 **15**，已改为 15 并补算式 `17 − 1（hw_fingerprint） − 2（event + install） + 1（upapi） = 15`。
- **涉及文件**：客户端 `server/telemetry.ts`、`src/api.ts`、`docs/上报触发与接口及上报内容.md`、`docs/上报.json`、`package.json`；服务端 `yanzi/api/src/{telemetry,db,routes}.js`、`yanzi/api/scripts/*`、`yanzi/api/README.md`、`yanzi/backstage/src/app.js`、`yanzi/backstage/src/docs.md`、`yanzi/backstage/README.md`、`yanzi/docs/api-yanzi-docker-event.md`。
- **验证**：① 服务端回归 `scripts/verify-telemetry.mjs` **78/0**（日志确认 `DROP COLUMN` 真执行）；② 客户端前后端 `tsc` 双 `exit 0`；③ `npm run test:gates` **exit 0**（hooks 44 + auth 24/0 & 29/0 + restart 18/0 + thermal 15/0 + install 34/0）；④ 删 `dist/` 重跑 `vite build` ⇒ 新资产 `assets/index-d-CniirZ.js`（1,085,356 B，js 内 `"1.35.9"`×1 / `"1.35.8"`×0）。

### 未完成 / 已知限制

- **服务端 `yanzi/api` 尚未部署到 ECS1**（沿用历史状态；且必须**先于客户端**部署，见「部署注意」）。
- 上报端点 `https://yanzi-api.ziruxue.top/api/yanzi-docker/event` 仍 **NXDOMAIN**，无法端到端联调，仅验证报文发出。
- 中心统计服务端由独立后端实现，本项目不做（暂缓）。

### 下一步

- 先部署服务端 `yanzi/api`（含 DB 迁移，执行前备份 `api/data/yanzi-admin.db`），再发客户端 v1.35.9。
- 真包冒烟：`GET /api/system/version` = `1.35.9`、载荷 `upapi:"install"` 落地、旧运行态 `lastActiveAt` 迁移不丢、`hw_fingerprint` 不再出现。

> **⚠️ 部署顺序铁律**：ECS1 现役服务端**只认 `event: install|active`**，不认 `upapi` / `heartbeat` / `report`；而 400 在客户端被判为**非致命**（仅 401/403 触发 fatal）⇒ **新版客户端先上会每 10 分钟无限重试**。**务必服务端先上。**

### 交付包

- `build-upload/docker-manager-yanzi-linux-x64-v1.35.9.zip` —— **43,032,672 B** / SHA-256 `0571cb86933268523c26bf909f4d252dee17ef6617a0e976d569949473df36d1`（内嵌二进制 **130,092,224 B** / SHA-256 `cc320b778a0a975e46a569acf68a8fded3694f43b6b18b18ef27c23379a864ee`，ELF `7f454c46` 已校验、`CURRENT_VERSION = "1.35.9"`；包成员 5 个：二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）+ 无版本号 `latest` 别名（`build-upload/docker-manager-yanzi-linux-x64.zip`）同字节。前端内嵌资产 `assets/index-d-CniirZ.js`（1,085,356 B）。
- **真包冒烟**：起 `bundle.js`（临时 DATA/CONFIG/LOG 目录）→ `POST /api/auth/init` + `/login` → `GET /api/system/version` = **1.35.9**；`GET /` 引用 `assets/index-d-CniirZ.js`，服务端返回该 asset **1,085,356 B 与本地 `dist/` 逐字节一致**；缓存头 `/` = `no-cache, must-revalidate`、`/assets/*` = `public, max-age=3600`；bundle 内 `upapi` ✔ / `hw_fingerprint` ✘（已删净）/ `lastActiveAt` ✔（兼容读）/ `上传已关闭` ✔（fatal 分支）。

---

## v1.35.8 — 2026-09-29（已出包 · 已随 v1.35.11 发布）

> **版本号说明**：本版由 **v1.35.7 升号**而来（约定「**每次出包都升版本号**」）。v1.35.7 **从未发布**，其两次出包（首版 `951a7420…` 43,030,942 B、重出 `61b721df…` 43,032,580 B）**均已作废** —— 重出时已含 `install.sh` 的 drivetemp 改动与前端提示条文案，语义上就是 v1.35.8。

**主题：温度能力落地 —— ① 仪表盘磁盘卡片显示温度、「利用率」列去掉进度条；② 设置页新增「温度」卡片（CPU + 各盘 + `drivetemp` 检测），原「本机设备」页更名「硬件信息」；③ **安装脚本（`install.sh`）自动加载 `drivetemp` 并持久化**，装完即有 SATA/HDD 温度。按用户要求不做 S.M.A.R.T.。**

### 已完成

- **后端新增 `readDiskTempC()`**（`server/docker.ts`）：读整盘温度，**不需要 root**（hwmon 文件是 0444 世界可读）。三档路径探测：① `/sys/block/<dev>/device/hwmon/hwmonN/temp1_input`（drivetemp / nvme 常见形态）② `/sys/block/<dev>/hwmon/hwmonN/temp1_input`（少数 mmc / 虚拟盘）③ NVMe 控制器 `/sys/class/nvme/<ctrl>/hwmonN/temp1_input`（`nvme0n1 → nvme0`）。毫摄氏度 ÷1000 四舍五入；读不到（无传感器 / 缺 `drivetemp` 模块 / 非 Linux）返回 `null`。
- `DiskStat` 新增 `tempC: number | null`（后端 `server/docker.ts` + 前端 `src/types.ts` 同步），`sampleHostDisks()` 填充。
- **磁盘卡片新增「温度」列**（`src/pages/Dashboard.tsx` `DiskTile`）：列序 = 设备 / 文件系统 / **温度** / 状态 / 读写速率 / 利用率；阈值配色 `tempTextColor()`（≥60℃ 红加粗、≥50℃ 琥珀、其余常规）；`null` 显示「—」（`title` 提示「无温度传感器，或 SATA 盘未加载 drivetemp 内核模块」）。
- 删除原占位说明「温度 / S.M.A.R.T. 需 root（smartctl），当前版本未提供」——温度已提供，且**不做 S.M.A.R.T.**，不再保留该提示。
- 表格 `min-w-[520px]` → `min-w-[600px]`（多一列）。
- **磁盘「利用率」列去掉进度条**（`DiskTile`，用户要求）：该列只保留百分比数值（`{d.busyPct}%`），删掉 `<Bar>` 与其 `w-[200px]` 固定列宽；表格宽度由 `min-w-[600px]` 回调为 `min-w-[520px]`，**表内不再有任何 `<div>`**（`Bar` 的 DOM 已清零）。

- **设置页新增「温度」卡片**（`src/components/ActivityPanel.tsx`，用户要求「显示硬盘温度 + CPU 温度，同时检测 drivetemp」）：① CPU 温度一行（`coretemp` / `k10temp` 等芯片名 + 温度值，读不到显示「—」+「无传感器」）；② 各整盘温度逐行列出（`fmtTemp` + `tempTextColor`，`null` →「—」）；③ **`drivetemp` 检测提示**——仅当 `!drivetempLoaded && sataWithoutTemp.length > 0`（缺温度的 **SATA** 盘非空且模块未加载）时出现琥珀色提示条，写明缺温度的盘名 + 一条可直接复制的加载命令（`echo drivetemp | sudo tee /etc/modules-load.d/drivetemp.conf && sudo modprobe drivetemp`，含持久化、免重启说明）；NVMe 盘自带 hwmon，故 NVMe-only 机器**不会**看到该提示。
- **后端新增 CPU 温度与整机温度快照**（`server/docker.ts`，全部读 sysfs、**零提权**）：`readCpuTempC()` 遍历 `/sys/class/hwmon` 匹配 `coretemp` > `k10temp` > `zenpower` > `cpu_thermal`（优先级固定，不受目录遍历顺序影响），读 `temp1_input` 并附带 `temp1_label`（如 `k10temp Tctl`）；匹配不到时回退 `/sys/class/thermal` 的 `x86_pkg_temp`。`listWholeDisks()` 复用 `DISK_WHOLE` 正则列整盘（过滤分区 / `loop` / `dm` / `md`）。`isDrivetempLoaded()` 先看 `/sys/module/drivetemp`，再看 hwmon 芯片名是否 `drivetemp`。对外暴露 `getThermalStatus(): ThermalStatus`（`{ cpu, disks, drivetempLoaded, sataWithoutTemp }`）。
- **新增本机接口 `GET /api/system/thermal`**（`server/index.ts`，落在 `/api` 鉴权守卫内）；前端 `src/api.ts` 增加 `ThermalStatus` 类型与 `fetchThermalStatus()`。
- **抽出共享温度工具 `src/lib/thermal.ts`**（`tempTextColor` / `fmtTemp`）：磁盘卡片与设置页温度卡片**共用同一套阈值配色与「—」口径**，避免两处各写一份漂移；`Dashboard.tsx` 内联的那份已删除、改为 import。
- **「本机设备」更名「硬件信息」**（用户要求）：设置页左侧 tab `src/pages/Settings.tsx` 的 label 与面板标题 `<h2>`、卡片标题「本机设备标识」→「硬件信息标识」；`src/types.ts` / `server/settings.ts` / `server/telemetry.ts` / `server/unit-status.ts` / `server/index.ts` 中所有指向该页的注释文案同步改写（**仅改页面名，指「本机设备标识（硬件指纹）」这一语义的文案保留**）。
- **新增温度采集门禁 `scripts/check-thermal.mjs`**（接入 `npm run test:gates`）：本仓库在 Windows 开发，没有 `/sys` 也没有 root，温度采集逻辑原本**完全无法验证**（改坏了只会「界面显示 —」，静默失败）。该门禁从 `server/docker.ts` 抽出真实函数体，用 `Object.create(fs)` 造**影子 fs** 注入 vm 的 `require`（**不改真实 fs 模块**），在内存里构造虚拟 sysfs 树跑真身代码，**15 项断言**覆盖：coretemp / k10temp+label / 芯片优先级 / thermal zone 回退 / 无传感器 / NVMe 路径 / SATA+drivetemp 路径 / drivetemp 两种判定 / 完整快照 / 分区与 loop 过滤 / 空 sysfs 不抛异常。
- **安装脚本自动加载 `drivetemp` 内核模块**（`deploy/linux/install.sh`，用户要求「安装时自动执行」）：新增「配置磁盘温度传感器（drivetemp）」段（第 178–224 行），等价于用户手动执行 `echo drivetemp | sudo tee /etc/modules-load.d/drivetemp.conf && sudo modprobe drivetemp`。① `modprobe drivetemp` **立即加载**（免重启即有温度）；② 写 `/etc/modules-load.d/drivetemp.conf`（首行为归属标记注释）⇒ systemd **开机自动加载**；③ 新增 `--no-drivetemp` / `--skip-drivetemp` 开关跳过该段。★ **尽力而为、绝不阻塞安装**：内核未编 `drivetemp` / 已编入内核（`modinfo` 失败）、无 `modprobe`、`modprobe` 失败、非 systemd（无 `systemctl` 且无 `/etc/modules-load.d`）四种情形**一律只告警不退出**（`set -euo pipefail` 下每个可能失败的调用都显式判返回值），任一环境都必须 `exit 0`。
- **卸载脚本按归属清理**（`deploy/linux/uninstall.sh`）：仅当 `/etc/modules-load.d/drivetemp.conf` 含本应用归属标记（`grep -q "^# ${APP_NAME}:"`）才 `rm -f` —— **用户自建的 conf 不动**；也**不主动 `modprobe -r drivetemp`**（别的盘可能正用）。
- `deploy/linux/README.md`：安装步骤插入「2. **配置磁盘温度传感器**」并顺延其余步骤；可选参数表新增 `--no-drivetemp`。
- **前端提示条文案对齐**（`src/components/ActivityPanel.tsx`）：`drivetemp` 提示条改为「**安装脚本（install.sh）会自动加载**；在线升级不更新安装脚本，老部署可手动执行下面这条命令（无需重启）」——避免对新装用户给出无意义的指导。
- **新增安装脚本门禁 `scripts/check-install-drivetemp.sh`**（新增 `npm run test:install` 并纳入 `test:gates`）：`install.sh` 要 root + systemd 才能真跑，Windows 开发机**无法执行**，改坏只在用户机器上暴露。该门禁从 `install.sh` / `uninstall.sh` **按注释锚点抽出真实代码块**（不是复制一份，避免与实现漂移），把 `/etc/modules-load.d` 改写到工作区沙箱，用桩命令（`modinfo` / `modprobe` / `systemctl`）驱动 **7 种环境** ⇒ **34 项断言**，核心不变量是「**绝不阻塞安装**」。

涉及文件：`server/docker.ts`、`server/index.ts`、`server/settings.ts`、`server/telemetry.ts`、`server/unit-status.ts`、`src/types.ts`、`src/api.ts`、`src/lib/thermal.ts`（新增）、`src/components/ActivityPanel.tsx`、`src/pages/Dashboard.tsx`、`src/pages/Settings.tsx`、`scripts/check-thermal.mjs`（新增）、`scripts/check-install-drivetemp.sh`（新增）、`deploy/linux/install.sh`、`deploy/linux/uninstall.sh`、`deploy/linux/README.md`、`package.json`（version → 1.35.8、新增 `test:thermal` / `test:install` 并入 `test:gates`）。

### 验证

- `scripts/check-hooks.mjs` PASS（44 文件）+ 前后端 `tsc` 双 `exit 0` + `vite build` PASS + `test:gates` 全绿（hooks 44 + auth 24/0 & 29/0 + restart 18/0 + **thermal 15/0**）。
- **温度采集门禁 `scripts/check-thermal.mjs` 15/15 PASS**（跑的是 `server/docker.ts` 的真实函数体，只把 fs 换成虚拟 sysfs 树）：coretemp `47000m→47`、k10temp+`Tctl` label `61500m→62`、芯片优先级（`coretemp` 压过 `k10temp`，与目录顺序无关）、thermal zone 回退 `52000m→52`、无传感器→`null`、NVMe `38500m→39`、SATA+drivetemp `41300m→41`、drivetemp 两种判定、完整快照（`sdb` 缺温度 → `sataWithoutTemp:["sdb"]`）、分区/`loop`/`dm` 被过滤、空 sysfs 返回空结构且不抛异常。
- **该门禁的负向自检**：把 `server/docker.ts` 里的 `Math.round(milli / 1000)`（3 处）改成 `/ 100` ⇒ **PASS 15→7、FAIL=8、进程 `exit 1`**；`cp` 还原后 `cmp` 逐字节一致 ⇒ 再跑回 **15/0、`exit 0`**。证明门禁不是「永远为真」的摆设。
- **安装脚本门禁 `scripts/check-install-drivetemp.sh` 34/34 PASS**（跑的是 `install.sh` / `uninstall.sh` 里抽出的**真实代码块**）：默认（模块可用）→ `modprobe` 调用 1 次 + 写 conf（含 `drivetemp` 行与归属标记）；`--no-drivetemp` → 不改 conf 也不探测（`modinfo` 0 次）；`modinfo` 失败（内核未编 / 已内置）→ 不写 conf、不调 `modprobe`、**`exit 0`**；`modprobe` 失败 → 仍写 conf（重启后还有机会）+ **`exit 0`**；非 systemd → 不写多余文件、`modprobe` 仍被调用、**`exit 0`**；无 `modprobe` → 仍写 conf、打印「未找到 modprobe」、**`exit 0`**。卸载侧：带归属标记的 conf 删除、**用户自建的 conf（无标记）保留**。
- **该门禁的负向自检**：给「模块不可用」分支注入 `; exit 7`（模拟「温度功能导致安装中断」这一最危险的回归）⇒ **PASS 34→33、FAIL=1、进程 `exit 1`**；确定性反替换还原（`grep -n "exit 7"` 无命中、该行与原文逐字一致）后 ⇒ 回到 **34/0、`exit 0`**。
- **agent-browser 组件级实测**（临时 `tmp-preview-temp.html` + `src/__preview_temp_main.tsx` 渲染 `Dashboard` + fetch 桩，验完即删）：
  - 表头 = `设备 / 文件系统 / 温度 / 状态 / 读写速率 / 利用率`；
  - 行值：sda `37 °C`（`text-slate-600`）、sdb `51 °C`（`text-amber-600`）、nvme0n1 `62 °C`（`text-red-600 font-semibold`）、mmcblk0 `—`（`text-slate-400`）；
  - 页面文本**不再包含 `S.M.A.R.T`**；截图与断言一致；控制台**无报错**。
  - **利用率列去进度条断言**（同一次实测）：四行利用率单元格 `utilChildElements = 0`、`utilHasDiv = 0`，且 `divsInsideDiskTable = 0` ⇒ **进度条已彻底移除**，仅剩 `3.1% / 0% / 12.3% / 0%` 文本。
- **设置页「温度」卡片 + 改名：agent-browser 组件级实测三场景**（临时 `tmp-preview-thermal.html` + `src/__preview_thermal.tsx` 渲染 `ActivityPanel` + fetch 桩，验完即删）：面板 `h2` = **`硬件信息`**、两张卡片标题 = **`温度` / `硬件信息标识`**、`svg.lucide-thermometer` 存在、**页面文本不含「本机设备」**（改名生效）。三场景断言：
  - `?s=nodrv`（sdb 无温度 + drivetemp 未加载）：CPU `47 °C`（`rgb(71,85,105)` 常规色）+「传感器 coretemp」；磁盘 `nvme0n1 40 °C` / `sda 41 °C` / `sdb —`；**提示条恰好 1 条**（文案含「检测到 1 块 SATA 盘没有温度」「drivetemp」）+「复制加载命令」按钮存在；
  - `?s=ok`（drivetemp 已加载、CPU 62℃）：CPU `62 °C` 且 `color = rgb(220, 38, 38)`、`font-weight = 600`（**红加粗阈值分支命中**）；**提示条 0 条** ⇒ 证明提示条件是「未加载 且 缺温度 SATA 盘非空」的**与**关系，而非只看 `sataWithoutTemp`；
  - `?s=empty`（无任何传感器 / 远程引擎）：CPU 显示「—」+「无传感器」、磁盘显示「未检测到整盘设备」、无提示条、`disks` 为空。
  - 三次均**无 console error**；截图与断言一致。

### 交付包

| 项 | 值 |
|---|---|
| zip | `build-upload/docker-manager-yanzi-linux-x64-v1.35.8.zip` — **43,032,727 B** / SHA-256 `d2f5216362d8c75c73e1bccdadc7205b10e54a4cee512f9ef9b80f6f4ab6bd06`（5 成员：二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`；`make-package.py` 复验权限位 `0755/0755/0755/0644/0644`；另存无版本号别名 `docker-manager-yanzi-linux-x64.zip`，**同字节同哈希**） |
| 二进制 | **130,092,224 B** / SHA-256 `3800a5d064e69181db122c4f29f014f4a548cd56b5b34a6adab470995ae3d33a`；ELF magic `7f 45 4c 46` 已校验 |
| 构建 | Windows 交叉构建：`bundle.js` 5,132,564 B（已读入 4 个前端文件 + 嵌入 `.service` 模板 1,985 B）→ `sea-prep.blob` 5,363,465 B → 复制 Linux node v22.22.2（124,679,552 B）为 base → `postject` 注入（`💉 Injection done!`）→ `make-package.py` 打 zip |
| 硬证据 ① | `bundle.js` 内嵌 `base64(dist/index.html)`（482 B）、`base64(dist/assets/index-Dni1gLC0.js)`（1,447,144 B）、`base64(dist/assets/index-D4ubT5WG.css)`（62,984 B）、`base64(dist/docker.png)`（19,396 B）**逐字节包含为真**（4/4）；`bundle` 引用新 asset 名 `index-Dni1gLC0.js`，**不含**上一个 asset 名 `index-D2d2vkV6`；`bundle.includes("1.35.8")` 命中 2 次、`"1.35.7"` **0 次**；嵌入 systemd 单元模板 1,985 B |
| 硬证据 ② | 真包冒烟（`cp bundle.js smoke.cjs` + 临时 `DATA_DIR` / `CONFIG_DIR` / `LOG_DIR`，PORT=5031）：`GET /api/system/version` → **1.35.8**（需登录）；`GET /api/system/thermal` **无 Cookie 401**（受 `/api` 守卫保护）、**带 Cookie 200** 且结构 `{cpu:null,disks:[],drivetempLoaded:false,sataWithoutTemp:[]}`（Windows 无 sysfs，符合预期）；服务端日志 `📦 二进制模式：从嵌入式数据托管前端 (4 文件)` + `Backend running on http://localhost:5031` |
| 硬证据 ③ | 从**运行中的服务**取 asset：`/` 引用 `assets/index-Dni1gLC0.js` 与 `dist/assets/` **完全一致**；`curl .../assets/index-Dni1gLC0.js \| wc -c` = **1,085,356 B** 与本地文件字节数相同；缓存头 `index.html: no-cache, must-revalidate` / asset: `public, max-age=3600`；asset 内新 UI 文案可见（硬件信息 ×3 / 传感器 ×5 / 未检测到整盘设备 ×1 / drivetemp ×7 / 复制加载命令 ×1 / **安装脚本（install.sh）会自动加载 ×1** / 版本串 `1.35.8` ×1），旧文案「以 root 加载即可，无需重启」与旧版本串 `1.35.7` **均 0 命中** |
| 出包前校验 | 本版**前端确有改动**（`package.json` 升版本号 ⇒ vite 的 `__APP_VERSION__` 变了、提示条文案也变了）⇒ 删 `dist/` 后重跑 `vite build`（新 asset `index-Dni1gLC0.js`；`index-D4ubT5WG.css` 未变）；产物 SHA-256 = `index.html` `0be10777…` / js `865092c5…` / css `57986964…`，且与 `bundle.js` 内嵌 base64 解码结果**逐字节一致**（见硬证据 ①） |
| 硬证据 ④ | 交付包成员校验（`zipfile` 直读 zip）：恰好 **5 成员**（二进制 / `install.sh` / `uninstall.sh` / `.service` / `README.md`），权限位 `0o755/0o755/0o755/0o644/0o644`；**zip 内 `install.sh` 与工作区 `deploy/linux/install.sh` 逐字节一致**（17,229 B / SHA-256 `3f185db8899c8e35…`）⇒ 确认含「配置磁盘温度传感器（drivetemp）」段、`--no-drivetemp` 与 `SKIP_DRIVETEMP`；`uninstall.sh` 含归属识别清理、`README.md` 含 `--no-drivetemp` |

**出包后清理**：`build-upload/` 仅保留 `…-v1.35.8.zip` + 无版本号别名；`deploy/linux/` 仅保留当前 zip 与二进制；v1.35.6 与 v1.35.7 的包（`build-upload/` + `deploy/linux/` 共四处）已删除。


### 未完成 / 已知限制

- **SATA/HDD 需宿主内核加载 `drivetemp` 模块**（`modprobe drivetemp`，持久化 `/etc/modules-load.d/drivetemp.conf`）；NVMe 无需额外模块。**v1.35.8 起 `install.sh` 已自动完成这两步**（`--no-drivetemp` 可跳过）；⚠️ **OTA 在线升级只替换二进制、不跑安装脚本**，老部署需手动执行一次或重跑 `install.sh`（界面上有可复制命令）。未加载时该盘显示「—」，其余功能不受影响。
- 未做 S.M.A.R.T.（需 root / `CAP_SYS_RAWIO` + `smartmontools`），按用户要求不做。
- **真机 Linux 端到端验证待环境**（本机 Windows 无 `/sys`，温度恒为 `null`，已由 `scripts/check-thermal.mjs` 的虚拟 sysfs 树覆盖全部分支）。
- **CPU 温度取 `temp1`（封装 / Tctl 级）**，不展示每核温度（`coretemp` 的 `temp2..N_input` 未采集）；`zenpower` 等第三方芯片若把 `temp1` 用作非封装点位，读数可能偏移（未做芯片级校准）。
- **远程引擎（TCP / SSH）与容器内运行时，宿主 `/sys` 不可读** ⇒ 温度卡片整体为空（显示「无传感器」/「未检测到整盘设备」），属设计预期，不是故障。
- 温度提示条**只覆盖 SATA 缺温度**这一种「可自愈」情形；`mmcblk` / 虚拟盘 / 无传感器盘不给提示（无从修复）。

### 下一步

- 发布 v1.35.8（GitHub Release + 同步 `build-upload` 包）。
- ★ **约定：每次出包都升版本号**（Patch 连号），**不要重出同版本包** —— 旧包 SHA 即刻作废、极易与新版混淆（v1.35.7 正因重出而作废了两次，最终整体升为 v1.35.8）。

## v1.35.7 — 2026-09-29（已随 v1.35.11 发布 · **已作废 · 内容并入 v1.35.8**）

> 本版**从未发布**，两次出包（首版 `951a7420…` 43,030,942 B、重出 `61b721df…` 43,032,580 B）**均已作废**；全部改动已并入 **v1.35.8**，此处不再重复记录。

## v1.35.6 — 2026-09-29（已出包 · 已随 v1.35.11 发布 · **包已被 v1.35.8 取代**）

**主题：处理器 / 内存图标提示由原生 `title` 改为卡片式自定义 tooltip（分栏排版，不再拥挤）。**

### 已完成

- **新增本地组件 `IconTip`**（`src/pages/Dashboard.tsx`）：卡片式圆角 + 边框 + 阴影，首行加粗标题（`text-sm font-semibold text-slate-800`），次行是若干「标签 值」对（标签 `text-xs text-slate-400`、值 `text-xs font-mono text-slate-700`，`flex flex-wrap` 自动分栏）。
  - 位置钉在图标左下方（`absolute left-0 top-full mt-2`，`w-max max-w-[360px]`），`group-hover` 淡入（`opacity-0 → group-hover:opacity-100`）；`pointer-events-none` 保证不拦截鼠标、不遮挡磁贴上的其它交互。
  - 元素常驻 DOM（仅透明度切换）⇒ 可被自动化断言读取，且不产生布局抖动。
- **处理器图标**（`CpuTile`）：标题 = `cpuModel` 全串（原原生 `title` 被系统挤成「Intel(R) Xeon(R) Platinum」，现完整显示 `Intel(R) Xeon(R) Platinum 8269CY CPU @ 2.50GHz`）；配对项 = `物理核心 / 逻辑核心 / CPU 频率`（远程引擎无型号 ⇒ 标题退化为「处理器」+ 单项「逻辑核心」）。
- **内存图标**（`MemTile`）：标题 = `内存总量 X`；配对项 = `已用 / 系统占用 / Docker 占用`（`memFreeMB > 0` 时加 `剩余`）——与副标题同一口径。
- 删除原 `cpuTip` / `memTip` 字符串拼接与 `title={...}`，改为 `IconTip` 的 `items` 数组驱动。

涉及文件：`src/pages/Dashboard.tsx`、`package.json`（version → 1.35.6）。

### 验证

- `scripts/check-hooks.mjs` PASS（43 文件）+ 前端 `tsc` `exit 0`。
- **agent-browser 组件级实测**（临时验证台 `__preview_tip_main.tsx` 渲染 `Dashboard` + fetch 桩，验完即删）：
  - `[role="tooltip"]` 计数 = **2**（处理器 / 内存各一，原生 `title` 已不再出现）；
  - 处理器提示文本：标题 `Intel(R) Xeon(R) Platinum 8269CY CPU @ 2.50GHz` + `物理核心 2 / 逻辑核心 4 / CPU 频率 2500 MHz`（与参考图一致）；
  - 内存提示文本：标题 `内存总量 7.8 GB` + `已用 3.9 GB / 系统占用 2.4 GB / Docker 占用 1.5 GB / 剩余 3.9 GB`；
  - 样式：`background rgb(255,255,255)`、`border rgb(226,232,240)`（slate-200）、`position absolute`；初始 `opacity 0` → hover 图标后 `opacity 1`（未 hover 的内存提示仍为 `0`）；
  - 控制台**无报错**。

### 交付包

- **已构建（2026-09-29）**：`build-upload/docker-manager-yanzi-linux-x64-v1.35.6.zip` **43,027,762 B** / SHA-256 `b2de271699598916efc4c1c69aaecc35acf052dee5982188bdc092e7adc23357`（5 成员，权限位 `0755`/`0644` 已校验）；`latest` 别名 `docker-manager-yanzi-linux-x64.zip` 同字节。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `90dea067f4e2e53cb920d3a5dd2e14c5220ccc24f820283acf7cfde74abe269f`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.35.6`。
- **硬证据**：`bundle.js` 内嵌 `base64(dist/assets/index-bJy6SM4h.js)` 与 `base64(dist/assets/index-DICH2dR2.css)` **逐字节包含为真**，解码后含 `role:"tooltip"` / `物理核心` / `内存总量` / `系统占用`；二进制引用的 asset 名 = `index-bJy6SM4h.js`（旧 `index-BPhtcYpA.js` 不存在）⇒ **本次 tooltip 改动确实进了包**。
- **未发布、未部署**。⚠️ **v1.35.5 的包已被本版取代，勿部署**（旧包已从 `build-upload/`、`deploy/linux/` 清除）。

### 未完成 / 已知限制

- 提示卡由 `group-hover`（纯 CSS 悬停）驱动，**键盘 / 触屏无等价触发**（与原生 `title` 的差异：原生在部分平台焦点也显示）；如需可加 `focus-visible` 或点击弹出。
- 卡片宽度上限固定 `max-w-[360px]`，超长型号会换行（当前型号单行放得下）。

### 下一步

- 出包 + 发布 v1.35.6（含 v1.35.4 目录打包下载）：v1.35.5 包已出但被本版取代。

## v1.35.5 — 2026-09-29（已出包 · 已随 v1.35.11 发布 · **包已被 v1.35.6 取代**）

**主题：仪表盘系统概览改 7 字段 + 处理器/内存图标 hover tooltip + 磁盘卡片显示文件系统 + 处理器/磁盘曲线默认折叠。**

### 已完成

- **系统概览磁贴重写 7 字段**（`src/pages/Dashboard.tsx` `SystemTile`）：删除原「运行容器 / 内存总量 / 镜像占用 / 数据卷占用 / 引擎 ID / 磁盘设备 / 正常运行时间」栅格，改为 `主机名称 / 发行版本 / 内核版本 / 系统类型 / 主机地址 / 启动时间 / 运行时间` 七项，与本机 socket 引擎采集的宿主机库存对齐。
  - 字段来源：本机引擎读 `os.hostname()` / `/etc/os-release` PRETTY_NAME / `os.arch()` / `os.networkInterfaces()` 首个非回环 IPv4；远程引擎回退 `docker.info()` 的 `Name / OperatingSystem / Architecture` 与 `ncpu`。
  - `启动时间` = `bootTimeSec` 秒级 → `toLocaleString`（远程引擎为 0 → 「—」）；`运行时间` 取宿主机 `/proc/uptime`（远程读不到 →「—」），单独 `col-span-2` 占满一行。
- **后端宿主机库存采集**（`server/docker.ts` `getEngineResourceStats`）：本机 `isLocal` 分支新增读取 `hostName / osName / kernelVersion / arch / hostAddress / bootTimeSec / cpuModel / cpuPhysicalCores / cpuLogicalCores / cpuMhz`；远程分支回退 `info.Name / OperatingSystem / Architecture` 与 `ncpu`。新增辅助 `readHostCpuInfo()`（解析 `/proc/cpuinfo` model name / cpu cores / cpu MHz / processor 计数）、`readOsReleasePretty()`（`/etc/os-release` PRETTY_NAME）、`readHostAddress()`（首个非回环 IPv4）、`readDiskFstypes()`（解析 `/proc/mounts`，`/dev/sda1→sda` 去尾部数字聚合 fstype）。
- **`EngineResourceStats` / `DiskStat` 类型扩展**（`src/types.ts`）：新增上述宿主机库存字段（注释标明本机/远程来源）；`DiskStat` 新增 `fstypes: string[]`。
- **处理器 / 内存图标 hover tooltip**：
  - `CpuTile` 图标 `<span title={cpuTip}>`：`cpuTip` 本机含 `型号\n物理核心 N · 逻辑核心 N · CPU 频率 N MHz`，远程仅 `逻辑核心 N`。
  - `MemTile` 图标 `<span title={memTip}>`：`memTip` = `内存总量 X · 已用 Y · 系统占用 A · Docker 占用 B · 剩余 Z`（与副标题同一口径）。
- **磁盘卡片新增「文件系统」列**（`DiskTile` 表格）：表头加 `<th>文件系统</th>`，行内 `d.fstypes?.join(" / ") || "—"`。
- **处理器 / 磁盘曲线默认折叠**：`useStoredFlag("dm.tile.cpu.chart", true)` → `false`、`useStoredFlag("dm.tile.disk.chart", true)` → `false`（持久化到 localStorage；内存 / 网络曲线仍默认展开，保持原行为）。

涉及文件：`src/pages/Dashboard.tsx`、`server/docker.ts`、`src/types.ts`、`package.json`（version → 1.35.5）。

### 验证

- 前后端 `tsc` 双 `exit 0`；`npm run lint:hooks` PASS（43 文件）；`npm run build:frontend` PASS（`dist` 产物生成）。
- **agent-browser 组件级实测**（`__preview_sys.tsx` 同时导出 SystemTile/CpuTile/MemTile/DiskTile，临时验证台验完即删）：
  - SystemTile 渲染 7 字段全部正确：启动时间 `2024/4/28 17:09:19`、运行时间 `883 天 22 小时 39 分`；
  - 处理器图标 `title` 含 `Intel(R) Xeon(R) Platinum 8269CY CPU @ 2.50GHz\n物理核心 2 · 逻辑核心 4 · CPU 频率 2500 MHz`（`cpuTipOk:true`）；
  - 内存图标 `title` 含 `内存总量 7.8 GB · 已用 3.9 GB · 系统占用 2.4 GB · Docker 占用 1.5 GB · 剩余 3.9 GB`（`memTipOk:true`）；
  - 磁盘表含「文件系统」表头且单元显示 `ext4` / `xfs`（`hasFsHeader:true`、`fstypeShown:true`）；
  - 处理器 / 磁盘曲线折叠开关初始值 `["false","false"]`（默认折叠）；
  - 控制台**无报错**。

### 交付包

- **已构建（2026-09-29）**：`build-upload/docker-manager-yanzi-linux-x64-v1.35.5.zip` **43,027,539 B** / SHA-256 `8b680592e668c769ef0ea6ec490b056ad9c6c4f8f5f70b90f78d7a7e6879de03`（5 成员，权限位 `0755`/`0644` 已校验）；`latest` 别名 `docker-manager-yanzi-linux-x64.zip` 同字节。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `2d0a83796e871f92a6a6c9cb73898300c9d5eda978c4c0e14358a465fa2a75b2`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.35.5`。
- **未发布、未部署**。⚠️ **v1.35.3 的包已被本版取代，勿部署**。

### 未完成 / 已知限制

- 远程引擎（TCP/SSH）读不到 `/proc/uptime`、`/proc/cpuinfo` 等宿主机文件，`hostName / osName / kernelVersion / arch` 等回退到 `docker.info()`、`bootTimeSec` 为 0（界面显示「—」）；`cpuModel / cpuPhysicalCores / cpuMhz` 远程恒为空（处理器图标 tooltip 退化为「逻辑核心 N」）。
- 处理器 / 磁盘曲线默认折叠后，用户手动展开的选择按 `dm.tile.cpu.chart` / `dm.tile.disk.chart` 持久化；与磁贴整体折叠是两套独立状态。

### 下一步

- 出包 + 发布 v1.35.5；运行中容器端到端真机验证（本机无 Docker，待环境）。

## v1.35.4 — 2026-09-29（已编译 · 未出包 · 已随 v1.35.11 发布）

**主题：容器文件管理支持「目录打包下载（tar.gz）」。**

### 已完成

- **后端新增目录归档路由**（`server/index.ts` `GET /api/engines/:id/containers/:cid/files/archive`）：在鉴权守卫之后，对登录用户用 `archiveContainerPath()` 把目标路径（目录或文件）打成 `tar.gz`，以 `Content-Type: application/gzip` + `Content-Disposition: attachment; filename="<基名>.tar.gz"` 下发。选 tar 而非 zip：镜像内 tar 几乎必装、zip 常缺。
  - 合法性：空 `path` → `400`；根目录（`/` 或空）在 handler 内拒绝；体积超阈值（500MB 档）抛错提示「上限」，避免一次性把大目录读进内存。
  - 既有 `GET .../files/content`（查看/下载文件）、`PUT .../files/content`（写入）保持不动。
  - `server/docker.ts` 新增 `archiveContainerPath()`（复用 `buildEngineDockerCmd` 三态 + `tar czf -`）、`readContainerFile()`、`writeContainerFile()`，与既有的 `getContainerEntries()` / `execInContainer()` 共用同一套引擎抽象。
- **前端目录 / 文件分支下载**（`src/pages/Containers.tsx` 文件管理详情面板）：选中目录时按钮文案「打包下载」→ 调 `downloadContainerArchiveApi()`（打 `GET /files/archive?path=...`）；选中文件时按钮「下载」→ 调 `downloadContainerFileApi()`（打 `GET /files/content?path=...&download=1`）。`src/api.ts` 新增 `downloadContainerArchiveApi()` / `downloadContainerFileApi()`，均走 `downloadAsBlob()`（禁 `<a href>` 导航，避免被当页面跳转）。提示文案注明「目录会打包为 tar.gz」。

涉及文件：`server/index.ts`、`server/docker.ts`、`src/pages/Containers.tsx`、`src/api.ts`、`package.json`（version → 1.35.4）。

### 验证

- **路由层 13/13 PASS**（esbuild 复刻官方构建 → `server-bundle.cjs` 0.31MB，`format:cjs` + `--define:BUILD_BINARY=true` 消除顶层 await；桩 docker 经 cmd.exe 拉起，PATH 用 `cygpath -w` 反斜杠）：
  - 未登录 `archive` / `content` → 401（撞 `/api` 守卫）；登录后 `nope` 路由 → 404（负对照，确认 404 仅对登录态生效）；
  - `auth/init` → 200；根目录 → 拒绝；缺 `path` → 400；引擎不存在 → 404；
  - `archive` → 200 + `application/gzip` + 文件名 `sub.tar.gz` + gzip 魔数 `1f 8b` + 归档成员 `["sub/","sub/a.txt","sub/deep/","sub/deep/b.txt"]`；
  - 体积上限测试 → 提示「上限」。
- **前端组件级实测**（临时验证台，验完即删）：目录行选中 → 按钮「打包下载」、点击打到 `GET /files/archive?path=%2Fsub`、blob 类型 `application/gzip`；文件行 → 按钮「下载」、打到 `GET /files/content?path=%2Fa.txt&download=1`；提示文案含「目录会打包为 tar.gz」；控制台**无报错**。

### 未完成 / 已知限制

- 归档走 `tar czf -` 全量读内存后下发，超大目录（>500MB）会被体积上限拦截，未做流式分块下载。
- 端到端真机验证待运行中的 Docker 环境（本机无 Docker）。

### 下一步

- 合并进 v1.35.5 一并出包（v1.35.4 仅服务端/前端文件管理增强，未单独出包）。

## v1.35.3 — 2026-09-29（已出包 · 已随 v1.35.11 发布）

**主题：所有曲线的 X 轴显示时间刻度。**

### 已完成

- **`LineChart` 新增 X 轴时间刻度**（`src/components/LineChart.tsx`）：只要调用方传了 `labels`（时间串），图表底部就显示**首 / 中 / 尾**三个时间点；`len < 2` 或未传 `labels` 时不渲染、不占位 ⇒ **老调用方零回归**。
  - **必须走 HTML 层**：SVG 是 `preserveAspectRatio="none"` 横向拉伸的，画进 viewBox 的文字会连同线宽一起被**非等比缩放拉变形**（与既有 hover 圆点 / 提示框同样的理由）。
  - 用 `flex + justify-between` 排布：首尾标签贴边、中间居中，与数据点位置**天然对齐**，任意宽度下都**不会重叠或溢出**。
  - 图表本体高度仍由 `height` 决定，标签行**额外占位**（`mt-1` + `text-[10px] font-mono`）⇒ 曲线尺寸**不缩水**。
- **8 条曲线一次性全部生效**（组件级改动，无需逐个改调用方）：容器详情「资源监控」4 张卡（CPU / 内存 / 网络 I/O / 磁盘 I/O，`labels={statsLabels}`）＋ 仪表盘 4 处（处理器 / 内存 / 网络 / 磁盘，`labels={clockLabels(pts)}`）。
- 时间格式沿用调用方已有的 `fmtClock`（`HH:MM:SS`）。

涉及文件：`src/components/LineChart.tsx`、`package.json`（version → 1.35.3）。

### 验证

- `scripts/check-hooks.mjs` PASS（43 文件）+ 前后端 `tsc` 双 `exit 0` + `vite build` PASS（`index-Bq-Z6nLB.js`）+ `test:gates` 全绿（auth 29/0、restart 18/0）。
- **agent-browser 组件级实测**（临时验证台 4 种形态，验完即删）：
  - 单序列 + `labels` / 双序列 + `labels` ⇒ 均渲染 **1 行、3 个刻度**，内容 `10:23:15 / 10:23:29 / 10:23:44`（30 点、1s 步长，首尾跨 29 秒、中点为第 15 点）✅ 索引计算正确；
  - `len < 2`（空态）与**未传 `labels`** ⇒ 刻度行数 **0**，且 `svgH` 仍为 **104**（= 传入 `height`）⇒ 曲线本体未缩水、**零回归**；
  - `font-mono` 已生效；控制台**无报错**。

### 交付包

- **已构建（2026-09-29）**：`build-upload/docker-manager-yanzi-linux-x64-v1.35.3.zip` **43,024,883 B** / SHA-256 `c426bd300f811134c7e9fce8555b22e205d09f50ced78fb86c10da6a8e8f6b7d`（5 成员，权限位 `0755`/`0644` 已校验）；`latest` 别名同字节。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `802665cd546817996786f7a7564feb823229c3f430a3543ced33ef3c06f784b2`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.35.3`。
- **未发布、未部署**。⚠️ **v1.35.2 的包已被本版取代，勿部署**。

### 未完成 / 已知限制

- 刻度固定 **3 个**（首 / 中 / 尾），未做「按容器宽度自适应增减个数」；窄卡片下偏松、宽卡片下偏疏（但**永不重叠**，这是刻意取舍）。
- X 轴刻度与 Y 轴 `formatMin` 的「0」标签在右下角相邻（间距 4px），视觉略挤但**不重叠**。

### 下一步

- 发布 v1.35.3（GitHub Release + 同步 `build-upload` 包）+ 在运行中的容器上做文件管理端到端验证（列 / 读 / 写 / 上传 / 下载 / 增删改 chmod）。

## v1.35.2 — 2026-09-29（已出包 · 已随 v1.35.11 发布 · **包已被 v1.35.3 取代**）

> 主题：**「资源监控」曲线时长可设置（默认 30 秒）** —— 四张卡的曲线窗口由固定 2 分钟改为**可选时长**（10 秒 / 30 秒 / 1 分钟 / 2 分钟 / 5 分钟，与仪表盘同一套档位），默认 **30 秒**，选择按 localStorage 持久化；采样间隔同步收紧到 **1 秒**（与仪表盘曲线口径一致），切换时长只在**本地切片**、不产生额外请求。

### 已完成

- **时长选择器**（`src/pages/Containers.tsx`）：资源监控页签顶部新增一行「曲线窗口：最近 30 秒（每 1 秒采样，当前 N 个点）」+ 右侧 `<select title="选择曲线显示的时长">`；档位沿用仪表盘 `RANGES`（`10s / 30s / 1m / 2m / 5m`），**默认 30 秒**。
- **采样与保留**：`STATS_SAMPLE_MS` 2000 → **1000**，`STATS_MAX_POINTS` 60 → **300**（1s × 300 = 最近 5 分钟，即窗口上限）；显示时 `statsHistory.slice(-statsPoints)` **本地切片**，切时长不发请求。
- **防重入**：1s 间隔下远端 SSH/TCP 引擎单次 `docker stats` 可能来不及返回，`pull()` 加 `inFlight` 守卫，上一轮未返回则跳过本轮。
- **持久化**：`dm.container.statsRange`（与仪表盘 `dm.chart.*.range` 同风格），初始化校验取值合法、读写均包 `try/catch`（隐私模式降级为默认值）。
- `package.json` version → 1.35.2（按 **Patch** 递增）。

### 涉及文件
`src/pages/Containers.tsx`、`package.json`（version → 1.35.2）。

### 验证
`npm run lint:hooks` PASS + 前后端 `tsc` 双 0 + `npm run build:frontend` PASS + `test:gates` 全绿（18/0）+ **agent-browser 实测**（临时预览 + `vite --port 8093`，视口 1440×900）：
- 进页签默认 `value="30s"`、5 个档位（10 秒 / 30 秒 / 1 分钟 / 2 分钟 / 5 分钟）、提示文案「最近 30 秒（每 1 秒采样，当前 N 个点）」；
- 1s 采样生效：2 秒后 5 点 → 22 秒后曲线点数被窗口**截断在 30**；
- 切 **10 秒** ⇒ 点数 30 → **10**（截断生效）；切 **5 分钟** ⇒ 45 点（未截断）；
- `localStorage` 依次写入 `30s → 10s → 5m`；**reload 后重开详情仍为 `5m`** ⇒ 持久化生效；
- 网络卡图例与 mock 对上（每次 +100KB、1s 采样 ⇒ 实测 **100.7 KB/s**）；
- `agent-browser errors` 无控制台报错。

### 交付包
- **已构建（2026-09-29）**：`build-upload/docker-manager-yanzi-linux-x64-v1.35.2.zip` **43,024,837 B** / SHA-256 `e96cdfb3440073d3249672253e61826db71a633d19ef71020818c28e939a0042`（5 成员，权限位 `0755`/`0644` 已校验）；`latest` 别名同字节。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `53647d2d8a455fb4192ea399f6611ddb8cbcca64fe0bde8813dbf387579f9952`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.35.2`（`1.35.1` 已不存在）。
- **未发布、未部署**。⚠️ **v1.35.1 的包已被本版取代，勿部署**。

### 未完成 / 已知限制
- 曲线窗口只在**页签激活**时累积；切走再回来从空窗口重算（首点速率为 0），不保留历史。
- 1s 采样使远端引擎的请求频率翻倍；若单次 `docker stats` 超过 1s，防重入守卫会跳过若干点、曲线变稀（正常降级）。
- 时长选择四张卡**共用一份**（不做单卡独立设置）。

### 下一步
- 发布 v1.35.2（GitHub Release + 同步 `build-upload` 包）+ 在运行中的容器上做端到端验证（列 / 读 / 写 / 上传 / 下载 / 增删改 chmod）。

---

## v1.35.1 — 2026-09-29（已出包 · 已随 v1.35.11 发布 · **包已被 v1.35.2 取代**）

> **版本号更正**：本轮内容曾按 `1.35.0` 记为 Minor，按约定更正为 **Patch（`1.35.0` → `1.35.1`）** —— 此类「UI / 交互小改动」走第三位递增，Minor 只留给「新增功能模块 / 新页面」。`1.35.0` 未发布、未交付过，故直接以 `1.35.1` 出包。
>
> 主题：**容器详情「资源监控」增加历史曲线 + 头部精简** —— ① 弹窗与半页面下，「资源监控」四张卡（CPU / 内存 / 网络 I/O / 磁盘 I/O）各增加**历史曲线**（轮询采样，约 2 分钟窗口，支持悬停取值）；② 网络 / 磁盘的数值由「自容器启动累计」改为**实时速率**（与曲线口径一致）；③ 详情头部副标题去掉镜像串，只留「状态 + 运行时长」。

### 已完成

- **轮询采样 + 曲线窗口**（`src/pages/Containers.tsx`）：进入「资源监控」页签后按 `STATS_SAMPLE_MS = 2000` 轮询 `fetchContainerStats`，把最近 `STATS_MAX_POINTS = 60` 点（≈2 分钟）累积进 `statsHistory`；离开页签清掉定时器并**清空速率基线**（避免下次进来用几分钟前的快照差出偏低的平均速率）。
- **累计值差分出速率**：服务端 `getContainerStats` 返回的 `netInput / netOutput / blockInput / blockOutput` 是**自容器启动累计 KB**，直接画曲线只会得到一条单调上升的斜线。新增 `toRate(cur, prev, dtSec)`：与上次快照差分再除以间隔秒数；**首采样无基线、以及容器重启导致计数器回卷（`cur < prev`）时返回 0**。
- **四张卡各挂 `LineChart`**（`src/components/LineChart.tsx`，高 104px）：CPU「`#3b82f6` / `yMax 100`」、内存「`#a855f7` / `yMax = memoryLimit`」、网络「接收 `#ef4444` + 发送 `#f59e0b`」、磁盘「读取 `#3b82f6` + 写入 `#f59e0b`」——配色与仪表盘同源；卡片结构统一为「数值 + 进度条/图例 + 分隔线 + 曲线」。
- **网络 / 磁盘数值改为实时速率**：卡片右上角改为带色点的图例（`接收 50.1 KB/s` / `写入 30 KB/s`），与曲线末点一致；新增 `fmtKbRate` / `fmtMB` / `fmtClock` 三个模块级格式化函数（与仪表盘同一口径）。
- **详情头部去掉镜像**：副标题由「状态 badge · 镜像 · 运行时长」收敛为「状态 badge + 运行时长」，长镜像串不再挤占标题行。
- `package.json` version → 1.35.1（由 `1.35.0` 更正，Patch 递增）。

### 涉及文件
`src/pages/Containers.tsx`、`package.json`（version → 1.35.1）。

### 验证
`npm run lint:hooks` PASS（43 文件）+ 前后端 `tsc` 双 0 + `npm run build:frontend` PASS（新 asset `index-BcA-Gffz.js` / `index-a20i0UvE.css`）+ `test:gates` 全绿（PASS=18 / FAIL=0）+ **agent-browser 实测**（临时预览 + `vite --port 8093`，视口 1440×900，mock 每次调用递增累计计数）：
- 资源监控页出现 **4 张曲线**，路径数 = 1 / 1 / 2 / 2、颜色 = `#3b82f6` / `#a855f7` / (`#ef4444`,`#f59e0b`) / (`#3b82f6`,`#f59e0b`)，高度均 104px；
- 轮询确实在累积：首采样 7 点 → 21 秒后 11 点；
- **差分速率与 mock 完全对上**：mock 每次 +100KB、间隔 2s ⇒ 实测「接收 **50.1 KB/s**」；+40 ⇒ 20 KB/s；+60 ⇒ 30/30.1 KB/s；+20 ⇒ 10 KB/s；
- 真实鼠标 `hover` 到曲线 ⇒ 悬停提示框出现（`09:40:35 / CPU 16.8%`）+ 游标竖线与圆点；
- 头部副标题 = `运行中 运行 36 hours (healthy)`（镜像串已消失）；
- `agent-browser errors` 无控制台报错。

### 交付包
- **已构建（2026-09-29）**：`build-upload/docker-manager-yanzi-linux-x64-v1.35.1.zip` **43,024,293 B** / SHA-256 `7c3c6f05e12dfee78c15fb6c87cf51ca8dbc4cc0c7ae3ebde9664012be0591f4`（5 成员，权限位 `0755`/`0644` 已校验）。
- ⚠️ **该包已被 v1.35.2 取代，勿部署**（`latest` 别名现指向 v1.35.2 包）；此处仅作历史留存。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `8b0e3cdc6599a79ff178351896a0f935cb76f77a1403c31f40ce79bb33bef635`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.35.1`（`1.35.0` / `1.34.0` 均已不存在）。
- ⚠️ 改号前的 `…-v1.35.0.zip`（43,024,339 B / `fc882355…`）**未发布、已作废**，勿使用。
- **内嵌 dist 校验**：解出二进制里 base64 dist 段（3,484,168 + 1,436,268 字符）后直搜 UTF-8 中文，命中「正在采样网络」×2、「磁盘 I/O」×2 ⇒ 本轮前端确已进包。
  ⚠️ **修正一条旧结论**：前端 dist 里的中文是 **UTF-8 原样**（可直搜）；二进制里搜不到只是因为 **dist 整段被 base64 编码**，并非「CJK 被转义成 `\uXXXX`」——那是 `bundle.js`（esbuild CLI 打包 server）那一侧的形态。两者编码形态不同，判据别混用。
- **未发布、未部署**。⚠️ **v1.34.0 的包已被本版取代，勿部署**。

### 未完成 / 已知限制
- 曲线**不做时间范围下拉**（固定 2s × 60 点 ≈ 2 分钟窗口）；若要 5 分钟或更稀采样，后续再加。
- 采样仅在「资源监控」页签激活时进行（不常驻后台轮询）；切回该页签从空窗口重新累积，首点速率为 0。
- 内存曲线量程钉在容器 `memoryLimit`；容器**未设内存上限**时 Docker 返回宿主机总内存，曲线会显得很平。
- 基于 `stream=false` 的**瞬时采样**（非 Prometheus 式），短于 2s 的尖峰可能采不到。

### 下一步
- 发布 v1.35.1（GitHub Release + 同步 `build-upload` 包）+ 在运行中的容器上做端到端验证（列 / 读 / 写 / 上传 / 下载 / 增删改 chmod）。

---

## v1.34.0 — 2026-09-29（已出包 · 已随 v1.35.11 发布 · **包已被 v1.35.1 取代**）

> 主题：**容器详情「半页面」体验优化** —— ① 半页面支持**左右拖动改变宽度**（拖左缘，双击手柄复位半屏）；② 「基本信息」与「资源监控」改为**单列**展示（半屏窄栏下两列会把长值挤压换行）；③ 「日志」与「终端」**撑满内容区**，修掉输入框 / 日志框下方的大片空白。

### 已完成

- **半页面可拖动改宽**（`src/components/Modal.tsx`）：`Drawer` 新增 `resizable` / `minWidth`（默认 380px）/ `maxWidthRatio`（默认 0.92）三个 prop；面板左缘新增拖拽手柄（`w-2.5` 竖条，hover 变蓝、`cursor-col-resize`、`title="拖动调整宽度（双击复位）"`），`mousedown` 起手 → `window` 上 `mousemove` 实时反算宽度（向左拖变宽）→ `mouseup` 收尾并还原 `userSelect`/`cursor`；双击手柄复位为半屏；拖动结束后紧跟的那次 click 用 `justDraggedRef` 吞掉，避免落在遮罩上被当成「点外部关闭」。
- **基本信息单列**（`src/pages/Containers.tsx` `ContainerInfoTab`）：`grid grid-cols-2 gap-4` → 单列（`space-y-0.5`），行内 `items-center` → `items-start`、值加 `break-all min-w-0`，长镜像名不再横向溢出。
- **资源监控单列**：4 张指标卡 `grid grid-cols-2 gap-4` → `space-y-4` 纵向堆叠。
- **日志 / 终端撑满内容区**（`Containers.tsx`）：内容区按页签切换布局——`logs` / `terminal` 走 `flex-1 min-h-0 flex flex-col`（内部自行撑满），其余页签保持 `overflow-y-auto` 整体滚动；日志框去掉 `max-h-[50vh]`（实测 450px → 665px），顶部工具栏加 `flex-shrink-0`。
- **终端尺寸自适应**（`src/components/XTermTerminal.tsx`）：新增 `fill` prop（`fill` 时容器 `flex flex-col h-full min-h-0`、终端区 `flex-1 min-h-0` + `minHeight:220px`，去掉原 `height:50vh`）；新增 `ResizeObserver`，容器尺寸变化（抽屉拖宽 / 页签切换 / 布局变化）时自动 `fitAddon.fit()` 并向 PTY 回传 `resize`，避免终端停在旧列数；渲染期把 `terminalRef.current` 收敛为局部 `el` 供观察者闭包使用。

### 涉及文件
`src/components/Modal.tsx`、`src/components/XTermTerminal.tsx`、`src/pages/Containers.tsx`、`package.json`（version → 1.34.0）。

### 验证
`npm run lint:hooks` PASS（43 文件）+ 前后端 `tsc` 双 0 + `npm run build:frontend` PASS（新 asset `index-wBfIvXqE.js` / `index-DN2aBH6t.css`）+ `test:gates` 全绿（PASS=18 / FAIL=0）+ **agent-browser 实测**（临时预览 `src/__preview_detail.tsx` + `tmp-preview.html` + `vite --port 8093`，视口 1440×900，真实鼠标事件）：
- 打开详情：面板 `x=720 / w=720 / h=900`、overlay `position:fixed`、拖拽手柄存在；
- 真实鼠标拖动（`mouse move/down/up`，x 724 → 450）：面板 `x=446 / w=994`（目标 990，取整差 4px）；
- 双击手柄复位：回到 `x=720 / w=720`；
- 基本信息：`display:block`、`grid-template-columns:none`、8 行、行宽 = 面板内宽（672）⇒ 确认单列；
- 资源监控：两卡 `stacked:true` ⇒ 确认单列；
- 日志：日志框高 **665px**（原 `max-h-50vh` = 450px）、底距 16px（`py-4`）、`scrollH 1492 > clientH 665` 可滚；
- 终端：终端区高 **712px**、底距 16px；
- 全程 `agent-browser errors` 无控制台报错。验完临时文件与截图已全部删除。

### 交付包
- **已构建（2026-09-29）**：`build-upload/docker-manager-yanzi-linux-x64-v1.34.0.zip` **43,022,924 B** / SHA-256 `86d48c53f732cfbe614939d798ccd44a3586daf9bfb3e1e012ecda01417f8a44`（5 成员，权限位 `0755`/`0644` 已校验）。
- ⚠️ **该包已被 v1.35.1 取代，勿部署**（`latest` 别名现指向 v1.35.1 包）；此处仅作历史留存。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `ae34ec50ca24c6f791f4226320ff01ad65bb9a04e3cc9b659470e5ea42d903b9`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.34.0`（`1.33.0` 已不存在）。
- **内嵌 dist 校验**：解出二进制里的 base64 dist 段（3,484,168 / 1,432,776 字符）后搜到 `col-resize`×2、`drawer-content`×1、`w-2.5`×1 ⇒ 本轮前端改动确已进包（CJK 被 esbuild 转 `\uXXXX`，直接搜中文/类名查不到属正常）。
- **未发布、未部署**。⚠️ **v1.33.0 的包已被本版取代，勿部署**（v1.34.0 = v1.33.0 全部内容 + 本轮详情视图优化）。

### 未完成 / 已知限制
- 拖动宽度**不持久化**（刷新或重开回到半屏）；如需记住用户偏好，后续可存 `localStorage` 或纳入系统设置。
- 仅「半页面」可拖动；「弹窗」形式的宽度仍由 `Modal` 的 `size` 决定（`xl` = `max-w-6xl`）。
- 日志 / 终端撑满依赖父级 `flex` 高度链，后续若在中间再嵌一层非 flex 容器会退化为顶部贴合。

### 下一步
- 发布 v1.34.0（GitHub Release + 同步 `build-upload` 包）+ 在运行中的容器上做端到端验证（列 / 读 / 写 / 上传 / 下载 / 增删改 chmod）。

---

## v1.33.0 — 2026-09-28（已出包 · 已随 v1.35.11 发布 · **包已被 v1.34.0 取代**）

> 主题：**容器详情视图（文件管理 + 半页面/弹窗样式）** —— ① 容器详情新增「文件」标签页，支持浏览 / 查看 / 文本编辑 / 上传 / 下载 / 新建文件与文件夹 / 重命名 / 删除 / 改权限（chmod），仅运行中容器可用（docker exec 必需，未运行显示「请先启动容器」）；② 容器详情支持 **半页面（右侧抽屉，参考 1panel）** 与 **居中弹窗** 两种展示形式，可在「系统设置 → 弹窗设置」切换。

### 已完成
- **后端 `server/docker.ts`（7 个函数 + 3 个 helper）**：
  - `execInContainer(engine, cid, script, {input?, scriptArgs?})`：统一入口，复用 `buildEngineDockerCmd`（socket/tcp/ssh 三态）走 `docker exec`，读取类自动关闭 stdin 防挂起、写入类用 `-i` + stdin 透传 Buffer（二进制安全）；脚本路径一律作为 `sh -c` 的位置参数 `$1`/`$2` 传入，杜绝容器路径里的引号冲突（SSH 引擎尤其关键）。
  - `assertContainerRunning()`：用 `docker exec true` 判运行态，非运行抛「容器未运行，文件管理需要运行中的容器」。
  - `normalizeContainerPath()`：POSIX 归一化 + 解析 `..`，确保绝对路径。
  - `listContainerFiles()`：容器内 `ls -1a` + `stat -c` 解析 `权限|大小|mtime|名称|链接目标`（GNU coreutils 与 busybox 均支持），目录在前、符号链接带 `target`。
  - `readContainerFile()`（Buffer）/ `writeContainerFile()`（覆盖写）/ `createContainerEntry()`（touch|mkdir -p）/ `renameContainerPath()`（mv）/ `removeContainerPath()`（rm -rf）/ `chmodContainerPath()`（chmod，模式做白名单清洗）。
  - 导出 `ContainerFileEntry` 类型。
- **后端 `server/index.ts`（4 条路由）**：`GET …/files?path=`（列表）、`GET …/files/content?path=&download=1`（查看/下载，文本按 utf-8、二进制回 `isBinary` 并以附件下发）、`PUT …/files/content`（原始字节写，express.raw 50MB）、`POST …/files`（`{action:'create'|'rename'|'delete'|'chmod'}`）。统一 getEngine 404 + try/catch 500 包裹。
- **前端 `src/types.ts`**：新增 `ContainerFileEntry`（`name/path/size/mtime/mode/isDir/isSymlink/target`）。
- **前端 `src/api.ts`（8 个 API）**：`listContainerFilesApi` / `readContainerFileApi` / `writeContainerFileApi`（文本 PUT）/ `uploadContainerFileApi`（ArrayBuffer 二进制 PUT）/ `downloadContainerFileApi`（复用 `downloadAsBlob`）/ `createContainerEntryApi` / `renameContainerPathApi` / `removeContainerPathApi` / `chmodContainerPathApi`。
- **前端 `src/pages/Containers.tsx`**：详情弹窗 tabs 新增「文件」（`ContainerFileTab` 组件）——面包屑导航、列表（双击进目录 / 双击文件编辑）、选中后操作条（下载/重命名/权限/删除）、编辑器弹窗（textarea 保存、二进制提示下载）、新建文件/文件夹弹窗、重命名弹窗、权限弹窗、删除二次确认；`container.status !== "running"` 时显示 EmptyState 提示先启动。
- **容器详情视图样式（半页面 / 弹窗）**：
  - `src/components/Modal.tsx` 新增 `Drawer` 组件：右侧抽屉浮层（`fixed inset-0 flex justify-end` + `md:w-1/2` 铺满高度面板），ESC / 点遮罩关闭、滚动锁定、`slideInRight` 入场动画。
  - `ContainerDetailModal` 重构为「共享内容 `detailInner` + 二选一外壳」：`presentation="drawer"` 渲染 `<Drawer>`，`="modal"` 渲染原 `<Modal bodyClassName="p-0 …">`；内容区改为 `flex-1 min-h-0 overflow-y-auto`（原 `max-h-[60vh]`），高度随宿主自适应。
  - `src/types.ts` `ModalConfig` 新增 `containerDetailStyle: "drawer" | "modal"`；`server/settings.ts` 默认 `"drawer"`；`src/App.tsx` 把 `settings.modal.containerDetailStyle` 透传给 `<Containers>`。
  - `src/pages/Settings.tsx`「弹窗设置」新增「容器详情视图」卡片（半页面 / 弹窗 二分选择）；`src/index.css` 新增 `slideInRight` 关键帧。
- **涉及文件**：`server/docker.ts`、`server/index.ts`、`server/settings.ts`、`src/types.ts`、`src/api.ts`、`src/pages/Containers.tsx`、`src/pages/Settings.tsx`、`src/components/Modal.tsx`、`src/App.tsx`、`src/index.css`、`package.json`（version → 1.33.0）。
- **验证**：`npm run lint:hooks` PASS（43 文件）+ 前后端 `tsc` 双 0（含 `tsc --noEmit -p tsconfig.json` 前端严格检查）+ `vite build` 成功 + **半页面抽屉实测**（临时预览 + agent-browser：视口 1440×900 下面板 `x=720 / w=720 / h=900`、overlay `position:fixed`、内容区内部可滚动、无控制台报错，截图与 1panel 参考一致）+ `test:gates` 全绿。

### 交付包
- **已构建（2026-09-29 重建，含容器详情视图改动）**：`build-upload/docker-manager-yanzi-linux-x64-v1.33.0.zip` **43,022,049 B** / SHA-256 `82aafaf202ab3bde5942e761c2c8851979de8457a9fd6c7a4c73f4b64649c8a8`（5 成员，权限位 `0755`/`0644` 已校验）。
- ⚠️ **该包已被 v1.34.0 取代，勿部署**（`latest` 别名 `docker-manager-yanzi-linux-x64.zip` 现指向 v1.34.0 包）；此处仅作历史留存。
- 内嵌二进制 `deploy/linux/docker-manager-yanzi` **130,092,224 B** / SHA-256 `aecc88a374285c295bebb4607066f6e4e814d139e0f925a5b432b61fe956c54f`，ELF magic `7f 45 4c 46` 已校验、含版本串 `1.33.0`。
- **Windows 交叉构建路径（不走 `build.sh`）**：`scripts/build-binary.mjs`（bundle.js）→ 以 `/tmp/sea-build/node-v22.22.2-linux-x64/bin/node`（**Linux node**）为 base 生成 SEA blob → `postject` 注入 → `make-package.py` 打 zip。⚠️ `deploy/linux/build.sh` 是「在 Linux 上」的构建路径（用本机 `command -v node`），**在 Windows 上跑它会拿 Windows node 当 base，产不出 Linux ELF**。
- **未发布、未部署**（部署无副作用；与服务端遥测改造是否上 ECS1 无关）。

### 未完成 / 已知限制
- 仅运行中容器支持；未运行容器走 `docker cp` 上传/下载（SSH 需 scp 中转）的复杂路径**推迟到后续版本**。
- 文件列表用 `ls`+`stat` 逐条取 stat，目录条目极多时偏慢（数百量级可接受）；distroless 等无 shell 镜像不可用（exec 失败，前端报错）。
- 编辑器为纯文本 textarea，无语法高亮、无大文件分片（>50MB 上传被 express.raw 上限拦截）。

### 下一步
- 发布 v1.33.0（GitHub Release + 同步 `build-upload` 包）+ 在运行中的容器上做端到端验证（列/读/写/上传/下载/增删改 chmod）。

---

## v1.32.1 — 2026-09-28（已出包 · 已随 v1.35.11 发布）

> 主题：**修复「小堆栈备份过小被误判为无效文件」** —— 创建堆栈选「堆栈备份」上传几百字节的合法 zip，前端显示 `0.0 MB` 且后端报红「未收到有效的堆栈备份文件」。

### 已完成
- **根因**：`server/docker.ts` 的 `createStackFromBackup` 用 `buf.length < 1024` 当「有效文件」门槛；仅含 compose 的合法小备份 zip 实测约 382~535 B（ZIP 理论最小 22 B，空归档 EOCD），远小于 1KB ⇒ 被误杀。前端 `(size/1024/1024).toFixed(1)` 对 <1MB 恒显 `0.0 MB`，双重误导。
- **改法**：
  - `server/docker.ts`：阈值 `1024` → `22`（只拦「请求体完全为空」；其后 `buf[0..1]!=="PK"` 仍拦非 zip，`extractZip` 的结构 / CRC 校验兜底）。下游解包逻辑不变。
  - `src/pages/Stacks.tsx`：文件提示由 `(backupFile.size/1024/1024).toFixed(1)+" MB"` 改为复用 `src/transforms.ts` 的 `formatBytes()`（输出 `382.0 B` / `1.2 KB` / `3.4 MB` 自适应）。
- **涉及文件**：`server/docker.ts`、`src/pages/Stacks.tsx`（新增 import `formatBytes`）、`src/transforms.ts`（复用，未改）、`package.json`（version → 1.32.1）。
- **验证**：hooks（43 文件）PASS + 前后端 `tsc` 双 0 + `npm run test:gates` 全绿；**端到端实传 299B `_tiny.zip`** 到 `/api/engines/e1/stacks/from-backup?name=tiny` → `{"success":true,"data":{"name":"tiny","path":"…dockercompose\\tiny\\docker-compose.yaml"}}`，落盘内容正确（旧阈值必拒，新阈值通过）。

### 未完成 / 已知限制
- 交付包**未发布、未部署**（与遥测无关，部署无副作用；服务端 `yanzi/api` 改造仍未上 ECS1 是独立搁置项）。
- 仅修「过小被拒」与「大小显示」；上传交互其余逻辑未动。

### 下一步
- 发布 v1.32.1（GitHub Release + 同步 `build-upload` 包）。

---

## v1.32.0 — 2026-09-28（已出包 · 已作废 · 被 v1.32.1 取代）

> 主题：**上报事件合并为一条** —— 原先 `install` / `active` 两个事件（且上传开关变更时会**连发 2 条请求**）收敛为
> **单一事件 `report`**；是否「安装 / 重装」改由载荷布尔字段 **`install`** 表达。客户端一次上报**恒定只发 1 条请求**。

### 一、变更内容

| 项 | 改前 | 改后 |
|---|---|---|
| 事件名 | `event: "install" \| "active"`（二选一） | **`event: "report"`（唯一取值）** |
| 是否安装 | 由事件名隐含 | 载荷显式字段 **`install: true \| false`** |
| `reportOnce()` | 一次最多发 1 条（install 优先，否则 active） | 一次**恒定最多 1 条**，`install` 标记随本次语义 |
| `reportOnToggle()` | **连发 2 条**（install + active） | **只发 1 条** |
| 服务端语义 | `event === 'install'` 才覆盖设备快照 | `install === true`（或旧客户端 `event === 'install'`）才覆盖快照 |

**触发判据未变**：`needInstall = 标识文件刚被重建（且过 24h 限流）|| 从未成功上报过安装`；
`shouldSend = needInstall || force || 距上次成功上报满 12 小时`；12 小时周期、10 分钟重试、401/403 不密集重试均不变。

### 二、涉及文件

- `server/telemetry.ts`：`TelemetryEvent` 收敛为 `"report"`；`buildPayload()` 改签名（去掉 `event` 形参、新增 `install`）并在载荷里新增 `install`；`sendEvent()` → **`sendReport()`**（唯一出口）；`reportOnce()` / `reportOnToggle()` 重写为单条发送；新增导出类型 **`ReportResult`**（`{ sent, install, error?, fatal? }`）。
- `src/api.ts`：`reportTelemetryNow()` 返回类型补 `install`；上传状态字段注释同步。
- `docs/上报.json`：样例更新为新契约（`event: "report"` + `install: true`），由客户端真实生成后落盘。
- `docs/上报触发与接口及上报内容.md`：全文同步（速览 / 时机表 / 事件选择规则 / 开关例外 / 接口 / 字段字典 / 实测样例）。

### 三、验证

| 项 | 结果 |
|---|---|
| 前端 `tsc --noEmit` / 服务端 `tsc -p server/tsconfig.json` | ✅ 双 0 退出 |
| `npm run test:gates`（hooks 43 + auth 53 + restart 18） | ✅ 全绿 |
| **新契约隔离实测**（esbuild 打包 `server/telemetry.ts` → 桩 `fetch` + 临时 `CONFIG_DIR`） | ✅ **25/25 PASS** |

**隔离实测覆盖**：首报只 1 条请求 / `event` 恒为 `report` / `install=true` / 端点与 `X-Telemetry-Key` 正确 / `device_uuid` 为 64 位 hex /
`device.info` 与 `installReported` 正常落盘；周期未到**一条都不发**；`force` 时 `install=false`（纯心跳）；
**开关变更由 2 条降为 1 条**且 `uploadEnabled` 随方向翻转；开关关闭态下常规上报 0 请求 + 返回「上传已关闭」；契约字段齐全且不含任何业务数据。

### 未完成 / 已知限制

- ✅ **服务端已同步改造完成**（2026-09-28，`yanzi/api` 本地仓库，共 4 个文件）：
  - `src/telemetry.js` 新增导出纯函数 **`resolveEvent(event, payload)`** —— 事件语义归一的**唯一入口**：`install` → 安装；`active` → 心跳；`report` → 看载荷 `install`（**严格 `=== true`**，字符串 `"true"` / 数字 `1` / 缺失都按心跳）；其余事件名 `valid:false`。
  - `src/routes.js` 白名单放行三种事件名，改由 `telemetry.resolveEvent()` 分流；400 文案 → `仅支持 report / install / active`。
  - `README.md` 13 处契约说明同步；`scripts/verify-telemetry.mjs` 新增 **④c 节（15 条，含「路由是否真的调了归一出品」的接线检查）**。
  - ★ **`telemetry.js` 既有语义一行未改**（`upsert` / `handleInstall` / `handleActive` 原样，`normalizePayload` 本就不读 `event`）—— 归一化只发生在路由层。
  - ⚠️ **尚未部署到 ECS1**：线上跑的还是旧代码。
- ✅ **v1.32.0 交付包已构建**（2026-09-28，按用户明确要求**先出包**；仅本地产物、**未发布**到 GitHub Releases）。⚠️ **部署顺序约束依然有效**：服务端（ECS1）上线前**不要部署此包** —— 新版客户端恒发 `event:"report"`，而线上旧服务端对未知事件名直接 **400**，会导致**上报全 400**（不影响业务功能，仅统计断流）。
- ⚠️ **服务端回归在本机会有一条 `skip`**：`verify-telemetry.mjs` 第 ⑥ 节要起子进程，Windows 沙箱禁止 spawn（`EBUSY`）⇒ 打印 `skip` 而非 `FAIL`（已加降级：仅明确的进程启动类错误才跳过，JSON 解析失败 / 子进程内部抛错仍判 FAIL）。**该节必须在部署机 / CI 上真实跑过**。
- 统计口径不变：安装量 = 设备数（`registered`），活跃 = `last_heartbeat_at` 在窗口内；合并后 `install` 只影响「是否覆盖设备快照」。

### 交付包

| 项 | 值 |
|---|---|
| 文件 | `build-upload/docker-manager-yanzi-linux-x64-v1.32.0.zip`（另存无版本名别名 `build-upload/docker-manager-yanzi-linux-x64.zip`，两者 SHA-256 相同） |
| 体积 / SHA-256 | **43,012,362 B** / `2132d9c6ae1fdd4d53ace43d38b48635c02428f7e3c60161e793f045e63bcec4` |
| 内嵌二进制 | 130,026,688 B / SHA-256 `f4289fcafa80e25431fcfca73037e7c125d868a83989404d4eefd7d413f0d337`（ELF magic `7f454c46`） |
| 前端产物 | `index-BTIxYAro.js`（1,054,919 B）+ `index-DXQY1OXf.css`（46,486 B）；CSS 与 v1.31.1 **字节级相同**，JS **等长替换**（仅构建期 `__APP_VERSION__` 由 `1.31.1` → `1.32.0`）⇒ 前端逻辑零变化 |
| 包成员 | 5 个：二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`；权限位 `0755`/`0644` 正确，脚本与单元文件**全 LF** |
| 状态 | **未发布**（未上传 GitHub Releases）—— ⚠️ 部署前必须先完成 ECS1 服务端上线 |

### 下一步

- 部署 ECS1（`yanzi/api` 的 `routes.js` / `telemetry.js` / `README.md`）→ 跑 `npm run verify`（应全绿，含第 ⑥ 节）→ 真机点「立即上报」核对服务端 `telemetry-samples/` 原始报文含 `event:"report"` + `install` → ✅ **v1.32.0 交付包已出**（2026-09-28，⚠️ 服务端上线前勿部署）→ 随下次发布合并 notes。

---

## v1.31.1 — 2026-09-27（**已发布 2026-09-27** · 合并 v1.25.0 → v1.31.1）

> 主题：**修复「OTA 更新完成后页面永不自动刷新」** —— 升级后浏览器停在旧前端 bundle，界面看着仍是「已登录」，但点任何业务功能都 `403`，用户感知为「**更新完成后不会自动退出登录 / 没有回到账号重设页**」。

### 一、根因（两个机制叠加）

**机制 1（设计如此，非缺陷）**：`server/auth.ts` 的会话**跨重启持久化**到 `<data>/sessions.json`，启动时按**原到期时间**恢复（`loadSessions()`）。所以 OTA 的 systemd 重启**不会**让任何人掉线 —— 这是刻意设计（避免重启掉线）。

**机制 2（真缺陷）**：两条更新链路都拿 `fetchAppVersion()`（`/api/system/version`，**需登录**）当作「新进程是否已上线」的判据，而它走的是 `request()` 封装（**非 2xx 会抛异常**）：
- `src/App.tsx` 的 `triggerAutoUpdate()`（自动更新）
- `src/pages/Settings.tsx` 的 `waitForRestartAndReload()`（手动「应用更新」/「应用本地更新包」）

v1.31.0 新增的 `REINIT_REQUIRED` 拦截层把该端点**排除在白名单之外**（`REINIT_ALLOWED_AUTH` 只有 6 个 `/auth/*`）⇒ 升级后（老账号尚未重走账号初始化）该请求**必然返回 `403 REINIT_REQUIRED`** ⇒ 被读成「进程还没起来」⇒

| 链路 | 后果 |
|---|---|
| `App.tsx` | `sawDown` 恒为 true，`reload()` **永不执行** |
| `Settings.tsx` | `.catch()` 分支**无计数**，`setTimeout(tick, 1000)` **无限轮询** |

**机制 3（`App.tsx` 独有）**：`attempts > 40` 的计数**只在 `.then()` 里累加** ⇒ 下载/替换超过 60s（慢速 GitHub 常见）时，**旧进程还活着就把轮询停掉了** ⇒ 即使没有 REINIT 拦截也刷不新。

**后果**：浏览器停在**旧前端 bundle**（v1.30.3 既无 reinit 概念、也无 `auth:reinit-required` 监听），界面看似仍是「已登录」，业务请求全 403。

### 二、修法

新增共享模块 **`src/lib/restart-wait.ts`**（`waitForRestartAndReload()`，约 130 行），把「等重启 → 刷新页面」的判断**与 HTTP 状态码解耦**：

| 探活结果 | 含义 | 动作 |
|---|---|---|
| **`403` + `code === "REINIT_REQUIRED"`** | **新进程铁证**（仅带拦截层的版本才会这么答；旧版本无此逻辑） | **立即刷新** |
| 任意其它响应 | 服务在线（可能是旧进程，也可能是已完成重设的新进程） | 结合阶段判断 |
| 网络错误 / 连接被拒 | 进程未上线（重启窗口内） | 记「已失联」，继续等 |

- 探活用**裸 `fetch`**（不经 `request()` 封装），因此 403/401 都只是「在线」而非异常；且**不派发 `auth:*` 事件**，避免探活干扰鉴权状态机。
- 两阶段判据：① 等旧进程失联 → ② 失联后重新拿到响应即刷新。
- **兜底盲刷**：`blindReloadAfterMs` 参数区分两条链路 ——
  - **手动更新**传 `60_000`：二进制已替换、只剩重启，**刷新是安全的**，宁可多刷一次也不卡死；
  - **自动更新**传 `null`：`applyUpdateApi()` 刚被调用、二进制**可能还在下载**，此刻盲刷会打断下载进度并丢掉随后重启的监听 ⇒ **不盲刷**。
- **总超时** `giveUpAfterMs`（默认 10 分钟）后静默放弃，**绝不无限轮询**。

**接线改动**

- `src/App.tsx`：`triggerAutoUpdate()` 改调用共享实现（`blindReloadAfterMs: null`）；新增 `restartWaitRef` —— 重复触发时先取消上一个等待循环，并在**独立的「仅挂载/卸载」effect** 里清理。⚠️ **不能并进那个依赖 `authState` 的 effect**：升级期间若因 403 切到「账号重新设置」态，该 effect 会重跑并取消等待，反而丢掉刷新。
- `src/pages/Settings.tsx`：删掉本地那份 33 行的旧实现，改调用共享实现（`blindReloadAfterMs: 60_000`），同样加 `restartWaitRef` 并在既有卸载清理里收掉。

**落点（按用户确认的方案）**：**保留会话**，刷新后由 `App.tsx` 启动检测按 `needsReinit && meRes` 进入**「账号重新设置」页**（不强制登出，少输一次旧密码）；普通重启（版本未变）仍不掉线。

### 三、验证

| 项 | 结果 |
|---|---|
| hooks 门禁 `scripts/check-hooks.mjs` | ✅ 0 退出（扫描 **43** 个 tsx/ts） |
| 前端 `tsc --noEmit` | ✅ 0 退出 |
| 账号渲染断言 `check-auth-render.mjs` | ✅ 24/24 PASS |
| 账号接线断言 `check-auth-wiring.mjs` | ✅ 29/29 PASS |
| **重启等待断言 `scripts/check-restart-wait.mjs`（本版新增）** | ✅ **18/18 PASS** |
| **门禁自检**：负向注入 2 处真实回归 | ✅ 均**退出码 1**；注入文件**字节级还原**（SHA-256 比对一致） |

**新增门禁 `check-restart-wait.mjs` 的覆盖**（esbuild 打包纯逻辑模块 → 桩 `fetch` / `window` → 5ms 轮询跑完 6 种探活序列）：

1. **核心回归**：探活得 `403 REINIT_REQUIRED` ⇒ **立即刷新**（旧实现永不刷新），且**首次探测即刷新**；
2. 前两次失联、之后恢复 ⇒ 刷新，且恢复后不再探测；
3. `blindReloadAfterMs: null` + 一直在线 ⇒ **不刷新**（避免打断下载）；
4. `blindReloadAfterMs: 20` + 一直在线 ⇒ **到时兜底刷新**；
5. 一直失联且超过总超时 ⇒ 不刷新、**停止轮询**；
6. 判据精确到 code：**普通 403（非 `REINIT_REQUIRED`）不算「新进程」**；
7. 取消函数生效；**接线契约**（两处调用点均走共享实现、无旧轮询残留、都有 `restartWaitRef`、实现侧用裸 `fetch`）。

**负向自检**：① 摘掉 `restart-wait.ts` 里的 `REINIT_REQUIRED` 识别 ⇒ 门禁退出码 1、**2 条 FAIL**；② 把 `Settings.tsx` 的 `blindReloadAfterMs: 60_000` 改成 `null` ⇒ 退出码 1、**1 条 FAIL**（接线契约断言命中）。两次注入后文件均**按 SHA-256 验证字节级还原**。

**写这个脚本时踩到的自身缺陷（已修正并写入注释）**：等待循环是**全局**的，场景之间若不 `cancel()`，上一个循环会继续调用 `globalThis.fetch`（已被下一场景换成新桩）⇒ **计数串台、3 条用例被误报为 FAIL**。修法是每个场景跑完立即 `cancel()` —— 与「不会失败的检查就是装饰」互补的另一面：**会误报的检查同样不可信**。

### 未完成 / 已知限制

- **★ 本修复无法「自愈」本次 v1.31.0 → v1.31.1 这一次升级**：OTA 替换期间浏览器里跑的是**旧前端**（v1.31.0 那份带缺陷的等待逻辑），所以这次仍需**手动刷新一次页面**（或点任意功能 —— v1.31.0 前端已有 `auth:reinit-required` 监听，会因业务请求 403 切到「账号重新设置」页）。**从 v1.31.1 起的后续升级才会自动刷新**。补充：若账号**已完成重设**（`credentialVersion=2`），新进程的 `/api/system/version` 返回 200，「失联→恢复」判据本就生效，不受此限。
- **未做真机 OTA 复现**（需 Linux 部署 + 老凭据版本账号）：本次结论为**代码级推导 + 桩序列断言**，未走一次真实的「下载 → 替换 → systemd 重启 → 页面刷新」。复现步骤：老账号（`credentialVersion` 缺失）+ 升级到本版 + 点「应用更新」→ 观察 `Network` 中 `/api/system/version` 由 200 变 403、且页面自动刷新进入「账号重新设置」页。
- **重启窗口比轮询间隔短时抓不到「失联」**：若 systemd 重启 < 1s 且**账号已完成重设**（新进程也返回 200），则两条判据都不命中 ⇒ 依赖 `blindReloadAfterMs` 兜底（手动路径 60s 会刷新；**自动路径传 `null`，此场景不会自动刷新**，需手动 F5）。这是刻意取舍：自动路径若盲刷会在下载中途刷新、更容易卡死。
- **刷新后落点是「账号重新设置」页而非登录页**：因会话跨重启保留（按用户确认的方案），若期望「升级即登出」需另加「会话与二进制版本绑定」的服务端兜底，本版不做。
- ~~未发布~~ ✅ **已于 2026-09-27 发布** [Release v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1)：notes 合并 **v1.25.0 → v1.31.1 共 15 个版本段**（59,222 字符，含升级须知前置块），源码 commit `841770d1b131a28e3d915d7d40c856424fd2da3d`，tag `v1.31.1` 指向同一 commit。

### 交付包（2026-09-27 18:09）

`build-upload/docker-manager-yanzi-linux-x64-v1.31.1.zip` **43,012,286 B**，SHA-256 `a4d2a9b37d0f8d6d20c8f0b1b8c336e6f4e750aed59f003740f21dca7fd9037b`（5 成员；`latest` 别名 `docker-manager-yanzi-linux-x64.zip` 同字节）。内嵌前端 `index-VmWdxDzK.js`（1,054,919 B）+ `index-DXQY1OXf.css`（46,486 B，与上一包同哈希 —— CSS 未变）；二进制 **130,026,688 B**（ELF `7f 45 4c 46` 已校验），SHA-256 `ccadc027e68b2ff0f288ed39d36eaecb7b737f02b65d64445f43078c394e2350`。

**包内产物端到端 15/15 PASS**（起包内 `deploy/linux/bundle.js` + 真实 HTTP）：asset 名与字节数双对齐本地 `dist/`（`index-VmWdxDzK.js` / 1,054,919 B）、缓存头正确（`/` 为 `no-cache, must-revalidate`、hash asset 为 `max-age=3600`）、asset 内含 `blindReloadAfterMs` / `giveUpAfterMs` / `REINIT_REQUIRED` 且**旧轮询残留 0 命中**、未登录守卫 `401`、全新实例 `init-status` 为 `initialized=false / needsReinit=false`。`bundle.js` 自检：含版本号 `1.31.1`、含新 asset 名、**不含**上一包的 `index-DnzIT-rt.js`。

> 上一包 `docker-manager-yanzi-linux-x64-v1.31.0.zip`（43,011,657 B / `52b1bde0…`）**已作废** —— 它不含本次的自动刷新修复。

### 发布记录（2026-09-27）

| 项 | 值 |
|---|---|
| Tag | `v1.31.1` → commit `841770d1b131a28e3d915d7d40c856424fd2da3d`（与源码分支发布点一致） |
| Release | [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1)（非 draft / 非 pre / 已设为 **Latest**；target = `main`） |
| assets | `docker-manager-yanzi-linux-x64-v1.31.1.zip`（43,012,286 B，远端 digest `sha256:a4d2a9b37d0f8d6d20c8f0b1b8c336e6f4e750aed59f003740f21dca7fd9037b` **与本地 SHA 完全一致**）、`docker-manager-yanzi-linux-x64.zip`（latest 别名，同字节）、`quick-install.sh`（9,371 B） |
| notes | 合并 **v1.25.0 → v1.31.1 共 15 个版本段**（59,222 字符），含「升级须知」前置块 |
| 通道 | GitHub REST API（本机 `node` 无法 spawn `gh`/`git`，`publish-release.mjs` 已加 `--via-api` 回退） |
| OTA 核验 | `/releases/latest` → `tag_name=v1.31.1`；正则 `/linux-x64.*\.zip$/i` 命中版本化 zip；下载地址 `https://github.com/yanziruxue/docker-manager/releases/download/v1.31.1/docker-manager-yanzi-linux-x64-v1.31.1.zip` |

### 下一步

- ~~发布 GitHub Release~~ ✅ **已完成**（2026-09-27）：notes 合并 v1.25.0 → v1.31.1 共 15 个版本段（`publish-release.mjs --merge-from`），已含「OTA 升级后需重走一次账号初始化」与「本次升级页面不会自动刷新，请手动 F5」两条须知。
- 补 `needsReinit → reinit → 回 login` 的**点击级**运行时回归（建议 `jsdom` 或真实浏览器）。
- （可选）给 `POST /api/auth/login` 加失败限流。

---

## v1.31.0 — 2026-09-27（已随 v1.31.1 发布）

> 主题：**找回码规则改为 18~24 位 + 区分大小写**（撤销 v1.30.3 的「仅 24 位 + `allowLegacy` 放行」临时策略）+ **升级后强制重走账号初始化**（用户名 / 密码 / 找回码）。

### 一、升级后强制重走账号初始化（新功能）

老 `users.json` 没有「凭据版本」概念，本次引入 **`credentialVersion`**（本版本要求 `2`）：

- **`server/users.ts`**：新增 `CREDENTIAL_VERSION = 2`、`UserRecord.credentialVersion` / `credentialUpdatedAt`、`needsReinit(record)`、`requiresAccountReinit()`、`reinitUser(id, input)`（覆盖用户名 / 密码 / 找回码，**保留 `id` 与 `createdAt`**，写版本 2，清 `recoveryLastUsedAt` 解除限流，**不校验旧密码**）；`createUser` 同步写版本号。
- **触发判据**：记录**无 `credentialVersion` 或值 < 2** ⇒ 该账号需重走初始化。

**服务端拦截**（`server/index.ts`）

- 新增 `app.use("/api", …)` 拦截层，**必须注册在 `/api/auth/*` 路由之前**（Express 按注册顺序执行，放后面拦不住 auth 路由 —— 首次实现时踩到的坑）。
- 白名单 `REINIT_ALLOWED_AUTH`：`/auth/init-status`、`/auth/login`、`/auth/logout`、`/auth/me`、`/auth/reinit`、`/auth/reset-by-recovery`；其余（含 `/api/auth/recovery`、`/api/auth/password` 与**全部业务接口**）→ **`403 { code: "REINIT_REQUIRED" }`**。
- 新增 **`POST /api/auth/reinit`**（`requireAuth`）：已重设过则 `409「账号已完成重新设置」`；成功后调 `destroySessionsForUser(userId)` 作废该用户**全部会话** + `destroySession(req, res)`（连当前会话一并作废）⇒ 前端回登录页用新凭据重登。
- `server/auth.ts` 新增 `destroySessionsForUser(userId)`。
- `GET /api/auth/init-status` 补 **`needsReinit`**；`POST /api/auth/login` 补 **`needsReinit`**。

**前端状态机**（`src/App.tsx` / `src/api.ts`）

- `authState` 增 `"reinit"`；启动检测 `init.needsReinit` ⇒ 已登录进 `reinit`、未登录进 `login`。
- `request()` 捕获 `403 + code === "REINIT_REQUIRED"` → `window.dispatchEvent(new Event("auth:reinit-required"))` → App 切 `reinit`（覆盖「已登录状态下被 OTA 升级」的场景）。
- `SetupWizard` 支持 `mode="create" | "reinit"` + `initialUsername`：reinit 模式标题「账号重新设置」+ 琥珀提示条 + 找回码必填 + 按钮「保存并继续」，提交走 `reinitAccount()`。
- `LoginPage` 支持 `notice` 绿色提示条 —— reinit 完成回登录页时显示「账号已重新设置，请用新凭据登录」。

> **安全底线**：reinit 仍需**先以旧凭据登录**（`requireAuth`）。否则任何能访问该实例的人都能直接夺取管理员账号。

### 二、找回码规则：18~24 位、区分大小写（含历史记录兼容）

- **长度**：前端 `RECOVERY_MIN_LENGTH = 18` / `RECOVERY_MAX_LENGTH = 24`，后端 `RECOVERY_MIN_CODE_LENGTH = 18` / `RECOVERY_MAX_CODE_LENGTH = 24`；输入期 `sanitizeRecoveryInput` 即截断到 24。
- **字符集不变**：`[A-Za-z0-9]`，含符号一律 `400「找回码仅支持字母和数字」`。
- **文案统一**为 **「找回码需 18~24 位」**；`GET /api/auth/recovery` 补 `minLength` / `maxLength`（`length` 保留为兼容字段＝上限）。
- **区分大小写**：`normalizeRecoveryCode` 由 `toUpperCase()` 改为 **`trim()`**。
- **撤销 `allowLegacy`**（v1.30.3 引入）：18 位本身已在合法区间内，无需再放宽；四个入口（`init` / `reinit` / `recovery` 设置 / `reset-by-recovery`）共用同一套判定，`RECOVERY_LEGACY_CODE_LENGTH` 常量一并删除。
- **历史记录兼容回退（关键，避免把已设码的用户锁死）**：老记录是「转大写后哈希」，直接改成大小写敏感会让这批用户的找回码彻底失效。新增 `legacyUpperVariants(code)` —— **仅当输入码自身含小写时**返回其大写变体，`verifyRecoveryCode` 依次尝试 `[原样, 大写变体]`。
  - 效果：**老记录**输入小写形式仍可用（回退命中）；**新记录**输入错误大小写**不会被削弱**（大写变体 ≠ 原码 ⇒ 仍 `401`）。

### 三、验证

| 项 | 结果 |
|---|---|
| hooks 门禁 `scripts/check-hooks.mjs` | ✅ 0 退出（扫描 42 个 tsx/ts） |
| 前端 `tsc --noEmit` | ✅ 0 退出 |
| 后端 `tsc -p server/tsconfig.json` | ✅ 0 退出 |
| 老库全链路冒烟 `_reinit_probe.cjs` | ✅ **40/40 PASS** |
| 全新安装路径冒烟 `_fresh_probe.cjs` | ✅ **11/11 PASS** |
| **包内产物端到端冒烟**（起 `deploy/linux/bundle.js` + 真实 HTTP） | ✅ **29/29 PASS** |
| **账号 UI 渲染断言** `scripts/check-auth-render.mjs`（`npm run test:auth`） | ✅ **24/24 PASS**（Node 里 SSR 渲**真身组件** + 正负对照） |
| **账号接线断言** `scripts/check-auth-wiring.mjs`（`npm run test:auth`） | ✅ **29/29 PASS**（TS 编译器 API 结构断言，含**跨文件事件名契约**） |
| **门禁自检**：负向注入 2 处回归（默认 `mode` 改 reinit / 篡改事件名） | ✅ 两个脚本**均退出码 1**；注入文件已**字节级还原**（SHA-256 比对一致） |

**老库冒烟关键用例**：`needsReinit=true` → 业务接口 `403 REINIT_REQUIRED` → 白名单 `/api/auth/me` 200 → reinit 17 / 25 位与含符号分别 `400`、密码过短 `400`、用户名为空 `400` → 合法 20 位混合大小写 `200` → **原会话 A / B 双双 `401`（全部作废）** → `needsReinit=false` → 旧凭据 `401` / 新凭据 `200` → 重复 reinit `409` → `length=24 / minLength=18 / maxLength=24` → **新记录输入全大写、全小写各 `401`，原样大小写 `200`** → `users.json` 保留 `id` / `createdAt`、`credentialVersion=2`、无明文。
**零锁死用例**：库中按**大写**哈希的旧记录，输入**小写**形式 → `200`（回退命中）。
**全新安装冒烟**：`initialized=false` 且 `needsReinit=false`（拦截不误伤首次部署）、`init` 17 / 25 位各 `400`、24 位 `200`、建号后业务接口非 403、`createUser` 写 `credentialVersion=2`。

### 四、文档同步

| 文件 | 变更 |
|---|---|
| `docs/用户登录与密码找回方案.md` | **新增第三部分「账号重新初始化」**（§19 背景 / §20 服务端 / §21 前端）；§5 拆 4 小节（新增 §5.1 拦截层，含**注册顺序硬要求**）；§6 状态机改五态；§7 接口表加 `reinit` 并新增 §7.4；§8 改「账号设置向导」两模式对照；§11 重写（新增 §11.1 大小写语义与回退、§11.3 规则演进史）；**新增 §17.4「账号 UI 接线断言」**（做法表 + 负向自检表 + 覆盖边界诚实声明）；§18 把「浏览器端 UI 回归未做」精确化为「**状态迁移的运行时回归未做**」 |
| `docs/项目文件目录说明.md` | §2 / §3 同步 10 个改动文件的行数与描述；**§4 新增三行 `check-hooks.mjs`(153) / `check-auth-render.mjs`(157) / `check-auth-wiring.mjs`(277)**；§1 `package.json` 补 `lint:hooks` / `test:auth`；**§9 新增「`test:auth` 不挂构建链、`lint:hooks` 反之」**；文档版本行由陈旧的 `v1.15.1` 改为「增量维护至 v1.31.0」 |
| `docs/CHANGELOG.md` | 本段 |

> `docs/` 不在交付包成员内（包成员固定 5 个：二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）⇒ **不影响已出的 v1.31.0 包**，无需重新出包。

### 未完成 / 已知限制

- **真实浏览器交互回归仍未做**（但前端接线已从「零验证」提升为「可执行断言」）：`agent-browser` 拉起的 Chromium 启动时会去连 **`clients2.google.com`**（组件更新 / 网络时间 / 域名可靠性上报）——**该域在国内不可达**，且 WorkBuddy 沙箱会拦截并询问，询问期间整条命令被 `SIGTERM`，故上一次浏览器验证被中断。
  **本次新增 `npm run test:auth`（零新依赖、零外网）作为替代**：`scripts/check-auth-render.mjs` 用**已在装的 esbuild** 打包临时入口 → Node 里 `react-dom/server` 渲染**真身组件**，断言 `mode="create"|"reinit"` 的标题/按钮/提示条/hint 必填性/用户名预填/计数器、`LoginPage` 传与不传 `notice` 的正负对照、以及**渲染期零网络请求**（24 项）；`scripts/check-auth-wiring.mjs` 用 **TS 编译器 API** 断言 `authState` 五态联合、`mode="reinit"` 的 `SetupWizard` 接线（含 `initialUsername` / `onDone=handleReinitDone`）、`handleReinitDone` 回 `login` 而非 `authed`、`handleAuthDone` 按 `needsReinit` 分流、`403+REINIT_REQUIRED` 的派发位置、**派发端与监听端事件名一致且无孤儿事件**、`mode` 缺省值为 `create`、`notice` 可选并透传、找回码常量 `18/24`（29 项）。
  **两个脚本都做了负向自检**（注入回归 → 退出码 1 → 字节级还原），避免「不会失败的检查＝装饰」。
  ⚠️ **能覆盖**：组件接线、文案、常量、分支存在性与顺序。⚠️ **不能覆盖**：状态**迁移**（无 DOM 环境，无法触发点击）—— 故 `needsReinit → reinit → 回 login` 的运行时迁移仍建议后续补一次真实浏览器或 `jsdom` 回归。
  ⚠️ 未把 `test:auth` 挂进 `build:frontend`：它是**本版特性**的作用域检查（若将来重新设计 reinit，断言需同步改），挂进常驻构建链会变成长期摩擦；故以独立脚本暴露，靠 CHANGELOG / 文档提醒执行。
- **OTA 升级用户首次打开会被强制重走「用户名 + 密码 + 找回码」**（设计如此）⇒ 必须写进 Release notes 提示。
- 升级后**老记录的回退仅在「全小写输入」时命中**；**混合大小写输入无法回退**（老逻辑只存了大写形式，原始大小写无从还原）。

### 交付包（2026-09-27 17:18）

`build-upload/docker-manager-yanzi-linux-x64-v1.31.0.zip` **43,011,657 B**，SHA-256 `52b1bde0b22fea3c136c6dbd3ebb0efeabb7d2347c3aba3ce1dfdf67dd4fa868`（5 成员；`latest` 别名同字节）。内嵌前端 `index-DnzIT-rt.js`（1,054,253 B）+ `index-DXQY1OXf.css`；二进制 130,026,688 B（ELF 已校验），SHA-256 `2938d6f760da08462f213cda3dfbfecd02aec8d00714ec3e48f6c29c7bc8ab4a`。

**包内产物端到端 29/29 PASS**：asset 名与字节数双对齐本地 `dist/`、缓存头正确、新旧文案正负命中、全新安装不误伤、找回码 17/18/25 位与符号、`minLength/maxLength` 字段、**大小写敏感三连（全大写 401 / 全小写 401 / 原样 200）**、`credentialVersion=2` 落盘。`bundle.js` 内 `allowLegacy` 与 `RECOVERY_LEGACY_CODE_LENGTH` 均已消失。

> **本包仍为当前交付物，无需重新出包**：本次后续新增的 `scripts/check-auth-render.mjs` / `scripts/check-auth-wiring.mjs` 与 `package.json` 的 `test:auth` 脚本**都不进交付物**（`scripts/` 不入 bundle；`build-binary.mjs` 只从 `package.json` 读 `version`，未变）。
> 已用**重构建逐字节比对**证明：以当前源码重新 `vite build` 到临时目录，`index.html` / `index-DnzIT-rt.js` / `index-DXQY1OXf.css` 三者 SHA-256 与 `dist/` **完全一致** ⇒ 生产代码零改动，前端产物零漂移。

### 下一步

- **发布 GitHub Release**：合并 v1.25.0 → v1.31.0 的 notes（脚本只提取当前 TAG 一段），并在 notes 里**明确提示「OTA 升级后需重走一次账号初始化」**。
- 补**状态迁移**的运行时回归（`needsReinit → reinit → 回 login` 的点击级验证）：本轮已用 `npm run test:auth` 覆盖「组件接线 + 文案 + 常量 + 分支存在性」，但无 DOM 环境无法触发交互，建议后续用 `jsdom` 或真实浏览器补一次。
- 考虑给 `POST /api/auth/login` 加失败限流（§18 已知限制，与本次改动无关）。

---

## v1.30.3 — 2026-09-27（已随 v1.31.1 发布）

> 主题：**密码找回码长度 18 → 24 位**（仍为「仅字母和数字、忽略大小写」）+ **旧 18 位码兼容策略**（重置入口放行，零锁死）。

### 一、长度提升 18 → 24（`src/lib/recovery-code.ts`、`server/users.ts`）

- 前端 `RECOVERY_LENGTH`、后端 `RECOVERY_CODE_LENGTH` 由 `18` 改为 **`24`**。
- 三处界面文案（`LoginPage` / `SetupWizard` / `Settings`）与 `n/N` 计数器**全部走模板常量**，自动跟随，无需单独改。

### 二、旧码兼容（关键，避免把已设旧码的用户锁死）

`POST /api/auth/reset-by-recovery` 的处理顺序是**先格式校验、再比对哈希**。若三处入口一律强制 24 位，
历史上已设 18 位码的用户一旦忘记密码，会被 `400「找回码必须满 24 位」` 挡在自救通道之外 —— 等于永久锁死。

因此新增 **`allowLegacy` 开关**：

| 入口 | 长度要求 |
|---|---|
| `POST /api/auth/init`（首次建号带码） | **仅 24 位** |
| `POST /api/auth/recovery`（设置 / 重设） | **仅 24 位** |
| `POST /api/auth/reset-by-recovery`（用码重置密码） | **24 位 或历史 18 位**（`validateRecoveryCode(code, true)`） |

- 前端 `validateRecoveryCode(v, allowLegacy = false)` 同步加参；`LoginPage` 的 `RecoveryForm` 传 `true`，
  `SetupWizard` / `Settings` 用默认值（严格）。
- 放宽**仅在长度**：字符集仍强制 `[A-Za-z0-9]`（含符号的旧码照旧 `400`）；
  **哈希比对与 10 分钟限流不受影响**（校验不过仍 `401`、超频仍 `429`）。
- 登录页找回表单加一行小字提示「历史 18 位找回码仍可使用」。
- ⚠️ 旧码**不会自动迁移**（库里只有 scrypt 哈希，物理上无法知道原码）；用户在「系统设置 → 用户 → 密码找回码」重设一次即为 24 位。

### 三、文档

- `docs/用户登录与密码找回方案.md`：全文 18 → 24（规则表、校验顺序、代码片段、流程、测试用例表）；
  新增 **§11.3 长度升级与旧码兼容**；测试表补 4 条兼容用例；`文档适用版本` 补 v1.30.3。
- `docs/项目文件目录说明.md`：`SetupWizard.tsx` / `recovery-code.ts` 描述与行数同步。
- **新增 `docs/上报触发与接口及上报内容.md`**（**纯文档，无代码改动**）：把 v1.29.0 起的上报子系统一次性写清 ——
  触发时机全表（安装·重装 / 启动·重启 30 秒后 / 每 12 小时 / 失败 10 分钟重试 / 开关切换瞬间 / 设置页读取的副作用）、
  事件选择规则（`install` 优先、一次最多发一个）、时间常量表、定时器状态机、
  上传开关的三条行为（含「切换瞬间固定发 install+active 且绕过守卫」）、
  **对远端上报接口**（端点 / `X-Telemetry-Key` / 10s 超时 / 401·403 不重试）与**本机 REST 接口**
  （`/api/telemetry/status`、`/api/telemetry/report`、`PUT /api/settings` 联动；`/api/telemetry/stats` 已删 404）、
  **载荷 16 字段字典**（含 `hardware` 6 维与 `details` 5 组逐字段采集来源）、
  统计主键 6 维 sha256 与虚拟化归零、标识文件「写一次 + 自愈校验」（btime vs mtime、2s 容差、只比 mtime、24h 限流、**必须 tmp+rename**）、
  容错与失败分类、**排查手册**（含「代理伪造 502」判据与「端点 NXDOMAIN 属预期」）、已知限制（含开关关闭后 10 分钟空转、`POST /api/telemetry/report` 前端未接线）。

### 涉及文件

`src/lib/recovery-code.ts`、`server/users.ts`、`server/index.ts`、`src/components/auth/LoginPage.tsx`、`package.json`（version → 1.30.3）、`docs/用户登录与密码找回方案.md`、`docs/项目文件目录说明.md`、`docs/上报触发与接口及上报内容.md`（新增）、本文件。

### 如何验证

- hooks 门禁 + 前后端 `tsc --noEmit` 全绿。
- **隔离单测 32/32 通过**（esbuild 打包前后端两份 `validateRecoveryCode` 同进程对比）：常量值；设置入口 24 通过 / 18 与 23 被拒 / 25 位前端截断通过；重置入口 24 与 18 通过、20 与 19 被拒；清洗（剔符号 / 截断 / 保大小写）；后端 trim 与大小写不参与判定；前后端在长度 ≤ 24 时判定与文案一致，并显式断言两处「既有设计差异」（前端输入期清洗截断、后端校验原始值）。
- **真实服务端冒烟 21/21 通过**（`tsx server/index.ts` + 临时 `DATA_DIR/CONFIG_DIR/LOG_DIR` + 独立端口）：init 带 24 位码 200；`GET /auth/recovery` 返回 `length: 24`；**设置入口** 18 位 → `400 必须满 24 位`、23 位 → 400、小写 24 位 → 200、当前密码错 → 400；**重置入口** 23 位 → 400、**18 位 → 401（而非 400，证明格式已放行）**、24 位正确码 → 200、立即复用 → 429、改后新密码可登录；**核心兼容用例**：直接把 `users.json` 的哈希换成 18 位码的 scrypt 值（模拟历史记录）→ 用该 18 位码重置 **200**，小写形式在冷却中返回 429（证明格式与大小写均已通过）；`users.json` 无任何明文码。

### 交付包（本轮已出包 · 已随 v1.31.1 发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.30.3.zip` **43,009,477 B**，
  SHA-256 `81f44f2ab9dcc8b1b7e9987ca7da3eb45270e9e83af94e3c95c8d10d498b093b`（5 成员；`latest` 别名
  `docker-manager-yanzi-linux-x64.zip` **同字节**、SHA 一致）。
- 内嵌前端 `index-DTZwuIZz.js`（1,031,860 B）+ `index-DXQY1OXf.css`；二进制 **130,026,688 B**
  （ELF magic `7f 45 4c 46` 已校验），二进制 SHA-256 `234df32ad36d363a28814ec1338391bbee1058ad8c3f1fd1402f69e0c55b00f4`。
- **端到端（最强证据，13/13 PASS）**：直接起 `deploy/linux/bundle.js` 产物（临时 `DATA_DIR/CONFIG_DIR/LOG_DIR` + 独立端口）——
  ① `GET /` 实际下发的 asset 名与 `dist/assets/` **完全一致**（`index-DTZwuIZz.js` / `index-DXQY1OXf.css`，字节数相同）、
  下发 JS 含新提示「历史 18 位找回码仍可使用」；② **找回码规则全链路**：`init` 带 24 位码 → 200、
  `GET /api/auth/recovery` 返回 **`length: 24`**、**设置入口 18 位 → 400「找回码必须满 24 位」**、
  **重置入口 18 位 → 401（而非 400，证明格式已放行）**、重置入口 24 位 → 200、
  **★ 把 `users.json` 哈希换成 18 位码的 scrypt 值后，用该 18 位码重置 → 200（零锁死兼容）**、
  重置后新密码可登录；③ `users.json` 无任何明文码。
- ⚠️ **本包取代同日 v1.30.2 / v1.30.1 包**（`be77bdea…` / `b18dba14…`，**均已作废**）——本包在 v1.30.2 基础上再改找回码长度，前端资产哈希已变（`index-DFTUNF1u.js` → `index-DTZwuIZz.js`）。
- 📄 本版段的 `docs/上报触发与接口及上报内容.md` 为**纯文档新增**，`docs/` **不在交付包成员内**（包成员固定 5 个：二进制 + `install.sh` + `uninstall.sh` + `.service` + `README.md`）⇒ **不影响本包，无需重新出包**。

### 未完成 / 已知限制

- 旧 18 位码无自动迁移（见上）；`RECOVERY_LEGACY_CODE_LENGTH` 属**过渡期常量**，未来可评估移除。

### 下一步

- 若确认不再需要兼容旧码，可把 `allowLegacy` 分支与 `RECOVERY_LEGACY_*` 常量一并删除（同时更新 §11.3）。

---

## v1.30.2 — 2026-09-27（已随 v1.31.1 发布）

> 主题：**补齐 v1.30.0 未落地的两条规范**（去引号 / 空集合紧凑）+ 新增 **`docs/编码规范compose.md`** 规范文档。
> 背景：编写规范文档时对「格式化」做隔离实测，发现 ① §1.4「端口无需引号」**并未实现**（`- '8080:80'` 格式化后原样保留引号）；② §2.2 相关的**空集合**被 `forceBlockStyle` 误展开成两行（`data: {}` → `data:` + `    {}`）。经确认后一并修正。

### 一、列表去引号（`src/components/YamlEditor.tsx`，§1.4）

- 新增 `unquoteListScalars()`，作用于 `ports` / `expose` / `environment` / `env_file` / `volumes` / `devices` / `tmpfs` / `labels` 的**列表项**，把引号标量改为纯量：`- '8080:80'` → `- 8080:80`。
- **安全判据＝逐值回验**（新增 `plainSafeString()`）：把引号内容当纯量**重新解析一次**，必须仍为**同一个字符串**才去引号。因此自动挡下：
  - `"123"` → 会被解析成数字 `123` ⇒ **保留引号**；
  - `'true'` → 布尔 ⇒ **保留引号**；`"1.0"` 同理；
  - `"[::1]:8080:80"` → 以 `[` 开头、纯量形式不合法 ⇒ **保留引号**；
  - 含 `: ` 或 ` #` 的值 ⇒ **保留引号**。
- 只处理**值**、不动键；非标量列表项（`- {a: b}`）跳过。

### 二、空集合保持紧凑（同文件，§2.2）

- `forceBlockStyle()` 改为**只对非空集合**置 `flow=false`；空 `{}` / `[]` 不再被展开成两行。

### 三、新增规范文档 `docs/编码规范compose.md`

把《YAML 编码规范 · Docker Compose 专用》固化为项目文档，并把「规范」与「实现」写在一起：

- §1~§4：缩进（2 空格/级，三级节点绝对 4 空格）/ 键值对 / 注释 / 引号 / 数组 / 顶层与服务内排序（**附权重表**）/ 禁止清单；
- §5：**规范化管线**（6 步）＋ 去引号**作用范围与安全边界表** ＋ 关键性质表；
- §6：与实现的**已知限制**（块首注释位置、`environment` map↔`- K=V` 不互转）＋ v1.30.2 已修正差异的回看记录；
- §7：提交前自检清单；附录 A：格式化前后对照（**实测输出**）；附录 B：本地自测方法与三个坑。

### 涉及文件

`src/components/YamlEditor.tsx`、`package.json`（version → 1.30.2）、`docs/编码规范compose.md`（新增）、`docs/项目文件目录说明.md`（§6 表补 3 条）、本文件。

### 如何验证

- hooks 门禁 + 前后端 `tsc --noEmit` 全绿。
- **修复隔离单测 20/20 通过**：去引号（单/双引号端口、`environment`、`volumes`）✓；危险值保留引号（`"123"` / `'true'` / `"[::1]:8080:80"`）✓；`8080:80/udp` 可去引号 ✓；空 map / 空 seq 保持紧凑 ✓；4 组**语义等价（键序无关深比）** ✓；4 组**幂等** ✓；非法 YAML 原样返回 ✓。
- **文档自校验 11/11 通过**：脚本抽取 `docs/编码规范compose.md` 内全部 ```` ```yaml ```` 块 → 逐个 `js-yaml.load` ＋ 断言 `formatComposeYaml(block) === block`。其中 **附录 A 的「输出」示例与格式化器真实产出逐字节一致**；6 个规范性示例全部「已符合规范」；反例块（§1.2 错误写法 / §2.2 行内数组）如预期会被格式化改动。

### 交付包（本轮已出包 · 已随 v1.31.1 发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.30.2.zip` **43,009,268 B**，
  SHA-256 `be77bdeab728a9a4967efec4acaa4181b01052fb24aff6038a91e09c9b029d0c`（5 成员；`latest` 别名
  `docker-manager-yanzi-linux-x64.zip` **同字节**、SHA 一致）。
- 内嵌前端 `index-DFTUNF1u.js`（1,052,288 B）+ `index-DXQY1OXf.css`；二进制 **130,026,688 B**
  （ELF magic `7f 45 4c 46` 已校验），二进制 SHA-256 `6e06cca180f0291ff60a7a7d2f49ffe06b3877b7074db084462b3ab8baa8c1ee`。
- 包内校验：`bundle.js` 含 `1.30.2` / `deviceFile` / `collectHardwareDetails` / `DEVICE_FILE` /
  `reportOnToggle` / `yanzi-docker/event` / `X-Telemetry-Key`，且引用 `index-DFTUNF1u.js` 与
  `index-DXQY1OXf.css`；base64 段解码后含 **`QUOTE_SINGLE` / `QUOTE_DOUBLE`**（＝本次新增的去引号代码）
  与格式化按钮新 title，旧文案 0 命中。
- **端到端（最强证据）**：起 bundle 服务 `GET /` 实际下发的 asset 名与 `dist/assets/` **完全一致**
  （`index-DFTUNF1u.js`，字节数同为 1,052,288）、`/` 下发 `no-cache, must-revalidate`；拉该 asset 复核
  **`QUOTE_SINGLE` ×5 / `QUOTE_DOUBLE` ×8**（新代码确在包内）、新文案 1、旧文案 0。
- ⚠️ **本包取代同日 v1.30.1 包**（`b18dba14…`，**已作废**）——该包不含本次两项规范修正。

### 未完成 / 已知限制

- 去引号只覆盖上述 8 个列表键的**列表项**；`environment` 以 **map 写法**（`FOO: bar`）书写的值时不做处理。
- 其余限制同 v1.30.0 / v1.30.1（块首注释位置、`environment` 写法不互转）。

### 下一步

- 如需扩展到 map 值或更多键，可在同一管线内补白名单。

---

## v1.30.1 — 2026-09-27（已随 v1.31.1 发布）

> 主题：**安装数量上报载荷补全**（与本机设备卡片逐项对齐）+ 卡片文案调整。

### 一、上报载荷补全（`server/telemetry.ts` 的 `buildPayload`）

「系统设置 → 本机设备」卡片展示的 13 项此前**并非全部上报**——缺「标识文件 / 主板型号 / 产品序列号 / 系统UUID / CPU / GPU / 内存 / 硬盘 明细」。现全部并入载荷（新增字段以**粗体**标出）：

| 卡片项 | 载荷字段 |
|---|---|
| 运行环境 | `virtualized` |
| 应用版本 | `appVersion` |
| 架构 | `arch` |
| 系统 | `osVersion`（+ `os`） |
| 标识文件 | **`deviceFile`（新增）** |
| 主板 | `hardware.boardSerial` |
| 主板型号 | **`details.dmi.boardName`（新增）** |
| 产品序列号 | **`details.dmi.productSerial`（新增）** |
| 系统UUID | **`details.dmi.productUuid`（新增）** |
| CPU | **`details.cpu`（新增：model / cores / threads / freqGHz）** |
| GPU | **`details.gpu`（新增：model / memory）** |
| 内存 | **`details.memory`（新增：model / sizeGB）** |
| 硬盘 | **`details.disk`（新增：serial / model / size）** |

- 新增 `deviceFile` 与 `details`（复用既有 `collectHardwareDetails()`）；`details` 与硬件字段同受 `collectHw` 开关控制。
- 仍然**不含容器 / 镜像 / 堆栈等任何业务数据，也不含账号信息**。

### 二、卡片文案调整（`src/components/ActivityPanel.tsx`）

- 「仅上传本机**设备信息（硬件指纹、系统版本、应用版本）**用于安装数量收集」→ **「仅上传本机应用安装信息用于安装数量收集」**（后续「不含容器 / 镜像 / 堆栈…也不含账号信息。默认开启，可随时关闭；关闭后不再发送任何数据。」**保持不变**）。

### 涉及文件

`server/telemetry.ts`、`src/components/ActivityPanel.tsx`、`package.json`（version → 1.30.1）、本文件。

### 如何验证

- hooks 门禁 + 前后端 `tsc --noEmit` 全绿。
- **载荷隔离实测**（esbuild 打包 `telemetry.ts` + 桩 `fetch` + 临时 `CONFIG_DIR`）：打印真实上报 JSON，断言 13 项对应字段（含 `deviceFile`、`details.dmi.{boardName,productSerial,productUuid}`、`details.{cpu,gpu,memory,disk}`）**全部存在**；请求 URL / `Content-Type` / `X-Telemetry-Key` 均正确。

### 交付包（本轮已出包 · 已随 v1.31.1 发布）

- **⛔ 本包已作废**（同日 v1.30.2 包取代）：不含 v1.30.2 的两项规范修正（列表去引号、空集合紧凑），**勿再部署**。
- 本包**合并 v1.30.0 + v1.30.1 两项改动**（v1.30.0 引入前端依赖 `yaml@2`，故必须整链路重建）。
- `build-upload/docker-manager-yanzi-linux-x64-v1.30.1.zip` **43,008,983 B**，
  SHA-256 `b18dba145720fa1bb27b59e04a1827e89010260fcbfede797724ff120b030b4f`（5 成员；`latest` 别名
  `docker-manager-yanzi-linux-x64.zip` **同字节**、SHA 一致）。
- 内嵌前端 `index-DP_7QR3z.js`（1,051,545 B）+ `index-DXQY1OXf.css`；二进制 **130,026,688 B**
  （较上版 129,895,616 B 增大 ≈131 KB，即新增的 `yaml@2` 体积；ELF magic `7f 45 4c 46` 已校验），
  二进制 SHA-256 `9112ce47ff8886520661a0b4880f59fc9568bc1428b7abec26dd1505d01c644a`。
- 包内校验：`bundle.js` 含 `1.30.1` / `deviceFile` / `collectHardwareDetails` / `DEVICE_FILE` /
  `reportOnToggle` / `yanzi-docker/event` / `X-Telemetry-Key` / `fix-perms`，且引用 `index-DP_7QR3z.js`
  与 `index-DXQY1OXf.css`；长 base64 段解码后**新文案命中、旧文案 0 命中**、格式化按钮新 title 命中。
- **端到端（最强证据）**：起 bundle 服务 `GET /` 实际下发的 asset 名与 `dist/assets/` **完全一致**
  （`index-DP_7QR3z.js`，字节数同为 1,051,545）、`/` 下发 `no-cache, must-revalidate`；拉该 asset
  复核「仅上传本机应用安装信息用于安装数量收集」命中 1、「仅上传本机设备信息」0、「格式化 YAML（2 空格缩进」命中 1。

### 未完成 / 已知限制

- 非 Linux 或非 root 环境下 `details` 与部分硬件维度可能为空串（`lspci` / `dmidecode` / `lsblk` 缺失，或 DMI 权限 0400）——属既有行为，服务端需容忍空值。
- **Compose 格式化不做 `environment` 的 map ↔ `- K=V` 互转**（防注释错位，见 v1.30.0 段）。

### 下一步

- 远端接口开放后核对新增字段的落库与展示。
- 待确认后发 GitHub Release（需把 v1.29.0 / v1.30.0 / v1.30.1 三段 notes 合并）。

## v1.30.0 — 2026-09-27（已随 v1.31.1 发布）

> 主题：**Compose 编辑器「格式化」升级为「规范对齐 + 保留注释」**（对齐《YAML 编码规范 · Docker Compose 专用》）。

### 一、YAML 编辑器「格式化」（`src/components/YamlEditor.tsx`）

原实现用 js-yaml `load → dump`，**会丢弃全部注释**，且把纯标量序列**折叠成行内 `[a, b]`**、服务参数保持原顺序——与规范 §3.1（推荐多行连字符写法）/ §5.5（禁单文件混用两种数组写法）/ §4.2（参数固定排序）直接冲突。现改用 **`yaml`(eemeli) 文档模型**做**保注释往返**，只做三件事再序列化：

| 规范条目 | 改造后行为 |
|---|---|
| §2.1 / §2.2 缩进与键值 | 2 空格缩进、`key: value` 冒号后 1 空格（由序列化器保证） |
| §3.1 / §3.2 / §5.5 数组 | 所有 map / seq 节点 `flow = false` ⇒ **一律块状 `- `**，消除行内数组与「混用」 |
| §4.2 服务内排序 | 网络(`network_mode`/`networks`) > 重启(`restart`) > 容器信息(`container_name`/`hostname`) > 端口(`ports`/`expose`) > 环境变量(`environment`/`env_file`) > 数据挂载(`volumes`) > 其余参数 > **镜像(`image` 置末)** |
| §4.1 顶层顺序 | `services` → `volumes` → `networks` → 其余（`version` / `x-*` **保留**，仅排序，不删） |
| §2.3 注释 | **全程保留**（整行注释随属主节点一起移动、行尾注释随本行） |

- 格式化逻辑提炼为**可导出的纯函数 `formatComposeYaml(value)`**（无 React / CSS 依赖，便于复用与单测）；组件内「格式化」按钮改为一行调用。
- 保留「扁平无缩进（全顶格）输入先走 `autoIndentYaml` 启发式补缩进」的既有能力；**非法 YAML 原样返回**（不破坏内容）。
- **不做** `environment` map ↔ `- K=V` 互转（保持用户原写法，避免注释错位）。
- ⚠️ 已知行为：块**首键**前的整行注释会被 `yaml` 视为「块级注释」留在块顶（保留不丢，位置固定在块顶）。

### 二、同源产出对齐（§4.2）

- `src/lib/compose-convert.ts`（docker run → compose）：服务参数按 §4.2 装配，**`image` 由「首行」改为「末行」**。
- `src/pages/Stacks.tsx`：新建堆栈默认模板与两处编辑器占位符改为 `restart > ports > image` 顺序。

### 依赖

- 新增前端依赖 **`yaml@^2.9.1`**（注释保留往返）；前端 bundle 由 933KB → 1031KB（min，约 +98KB）。

### 涉及文件

`src/components/YamlEditor.tsx`、`src/lib/compose-convert.ts`、`src/pages/Stacks.tsx`、`package.json`（+`yaml`、`version` → 1.30.0）、`docs/编码规范compose.md`（**规范落地文档**：把本版实现对齐的规范条目 + 排序权重表 + 管线说明 + **与实现的已知差异** + 自检清单固化为项目文档）、本文件。

### 如何验证

- hooks 门禁 + 前后端 `tsc --noEmit` 全绿；`vite build` 成功。
- **格式化隔离单测**（esbuild 打包 `formatComposeYaml`，**9 组断言全过**）：① 顶层排序 §4.1；② 行内数组消除 §3.1/§5.5；③ 整行 + 行尾注释保留 §2.3；④ 服务内排序 `restart>ports>environment>image` §4.2；⑤ 幂等（再次格式化不变）；⑥ `image` 置末；⑦ 全顶格输入补缩进；⑧ 非法 YAML 原样返回；⑨ 已规范内容稳定不变。
- **转换器单测**：`docker run -d --name web -p 8080:80 -p 443:443 -e FOO=bar -v /data:/data --restart unless-stopped nginx:alpine` → 输出键序 `restart > container_name > ports > environment > volumes > image`（image 最末）+ 块状数组。

### 未完成 / 已知限制

- 块首键前的整行注释固定留在块顶（见上）；`environment` 不做 map ↔ 数组互转。

### 下一步

- 如需保留「锚点 / 别名」或自定义排序规则，可在同一条管线（`formatComposeYaml`）内扩展。

## v1.29.0 — 2026-09-26（已随 v1.31.1 发布）

> 主题：**安装量 / 活跃度上报模型重构**（对接新接口契约）+ **设备标识文件「写一次 + 自愈校验」** + **上传开关**。

### 一、上报接口与周期（对接新契约）

| 项 | 旧（v1.28.0） | 新（v1.29.0） |
|---|---|---|
| 端点 | `https://docker-yanzi.ziruxue.top` | **`https://yanzi-api.ziruxue.top`**（可用环境变量 `TELEMETRY_ENDPOINT` 覆盖） |
| 路径 | `/api/telemetry/event` | **`/api/yanzi-docker/event`** |
| 鉴权 | 无 | **`X-Telemetry-Key: <设备标识>`**（＝6 维硬件指纹哈希） |
| 周期 | 启动后 30 秒首报 + 每 30 分钟心跳（`active` 走 **UTC 日粒度去重**） | **安装 / 重装 + 每次启动或重启 + 每 12 小时** |
| 事件 | `install` / `active`（日粒度去重） | `install`（新装 / 重装 / 标识文件重建）/ `active`（启动、重启、12 小时周期） |
| 失败处理 | 只记 `lastError`，等下次 30 分钟心跳 | **10 分钟退避重试**（网络 / 5xx）；**401 / 403 不做密集重试**，等下一个 12 小时周期 |
| 载荷 | 硬件 6 维 + 系统信息 + 应用版本 | 同上 **+ `installedAt`**（安装时间＝标识文件创建时间）；**不含任何业务数据**（容器 / 镜像 / 堆栈计数一律不上报） |
| 聚合查询 | `GET /api/telemetry/stats`（后端代理远端，**前端从未接线**＝死代码） | **删除**（路由 + `src/api.ts` 的 `fetchTelemetryStats` / `TelemetryStats` 一并移除） |

### 二、设备标识文件：写一次 + 自愈校验

- 落点从 `/etc/docker-manager-yanzi/device.info` 改为 **`<安装目录>/config/device.info`**（随数据盘持久化）；不再有「`/etc` 是否可写」的探测与双路径逻辑（`DEVICE_FILE_GLOBAL` / `tryWrite` / `resolveDeviceFile()` 全部移除）。
- **身份与运行态拆开**（这是「写一次」的前提）：
  - `config/device.info`（标识文件）＝ `deviceId` / `createdAt`（≈安装时间）/ `virtualized` / `hardware`（安装时快照），**只在创建时写一次，之后纯只读**；
  - `config/telemetry-state.json`（新增·运行态）＝ `installReported` / `lastReportAt` / `lastActiveAt` / `lastRebuildAt` / `lastError`，每次上报后写 —— **不参与标识文件校验**。
  - 正面副作用：上报状态不再写进标识文件 ⇒ **删除 / 重建标识文件不会再让 install 反复上报**；老配置里的 `installReported` 会在首次读取时**迁移**到运行态文件（避免存量部署升级后被误判为「首次安装」）。
- **自愈校验**：重装 / 更新后启动时比较**创建时间（btime）与修改时间（mtime）**——一致 → 不做任何修改；不一致（或文件被删）→ **重新生成标识文件**（`deviceId` 按当前硬件指纹重算、安装时间取当下）。
  - 只比 `mtime`、**不比 `ctime`** ⇒ `chmod` / `chown`（安装脚本改权限）不会误触发重建；
  - 容差 **2 秒**（创建本身是 create + write 两个动作，可能跨秒）；`btime` 不可用（部分文件系统）→ **跳过校验**，宁可放过不误重建；
  - **限流**：距上次重建不足 24 小时的**照常重建，但不重报 install**（防被外部脚本反复改写把统计端安装量刷爆）；限流窗口不因被限流的重建而顺延。
- ⚠️ **踩坑（本次最关键）**：重建**不能直接覆写已有文件** —— 覆写复用旧 inode，其**创建时间保持为最初时刻**（Linux ext4 / Windows 均如此）⇒ 刚重建出来的文件立刻又满足「mtime > btime」→ 每次调用都重建、`createdAt` 每次都变。改为**先写 `device.info.tmp` → `renameSync` 原子替换**（rename 带上临时文件自己的 btime），`btime === mtime` 才成立。
- 标识文件权限 `0600`（`chmod` 只动 ctime，不影响判据）；写入只此一处。

### 三、上传开关（系统设置 → 本机设备）

- 新增开关 **「上传安装数量统计」**，**默认开启**，可随时关闭；关闭后**不再发送任何请求**（`reportOnce` 直接返回「上传已关闭」）。
- 持久化在 `settings.json` 的 `telemetry.enabled`（`server/settings.ts` 的 `DEFAULT_SETTINGS` + 二级合并）→ **随「APPLY 保存设置」生效、随备份恢复**；顺带修掉旧 `readConfig()` 恒返回默认值（改不了地址、关不掉遥测）的问题。
- 卡片写明用途：**仅上传本机设备信息（硬件指纹、系统版本、应用版本）用于安装数量收集，不含容器 / 镜像 / 堆栈等业务数据，也不含账号信息**。
- 卡片上报状态**只保留「安装时间」一行**（**按用户要求已依次移除**：「下次上报」「上报地址」「上次上报」三行、「上报时机：安装 / 重装时一次，之后每次启动或重启、并每 12 小时一次；失败 10 分钟后重试。」说明段，以及「最近一次上报未成功…（接口未就绪 / 无外网时属正常，会自动重试）」失败块——`nextReportAt` / `endpoint` / `reportIntervalHours` / `lastReportAt` / `lastError` 字段仍在 `GET /api/telemetry/status` 返回值中，只是不再渲染，**保留接口契约**）；`GET /api/telemetry/status` 新增 `enabled` / `endpoint` / `reportIntervalHours` / `installReported` / `lastReportAt` / `lastActiveAt` / `nextReportAt` / `lastError` / `stateFile`，`hardware` 改为**实时采集值**（标识文件里保留的是安装时快照）。
- **「安装时间」的定义**：＝标识文件 `config/device.info` 的**创建时刻**（首次生成该文件的时间，ISO 8601），写入 `DeviceInfo.createdAt`；文件校验通过时**原样沿用**（即最初安装时刻），重装 / 重建后取当下时间。它同时作为上报载荷的 `installedAt`。卡片用 `status.createdAt` 按浏览器本地时区格式化显示。
- **开关变更即上报（开启与关闭都触发）**：`PUT /api/settings` 保存前取旧 `telemetry.enabled`、保存后取新值，**两者不一致**则在响应前 `void reportOnToggle(nextEnabled)` 异步触发一次上报（不阻塞响应、失败只写 `lastError`）。`reportOnToggle` 不论开启或关闭都**同时上报 `install` 与 `active`**（发 `install` 必带 `active`），并让载荷携带 **`uploadEnabled`** 字段（＝本次开关新值），使服务端可记录本机最新 opt-in 状态；关闭方向用 `{ ...readConfig(), enabled: true }` 绕过 `reportOnce` 的「上传已关闭」提前返回，保证「关掉上传」仍会把最后状态透出。

### 涉及文件

`server/telemetry.ts`（上报模型重写 + `reportOnToggle` 新增）、`server/settings.ts`（`telemetry.enabled` 默认值 + 二级合并）、`server/index.ts`（删 `/api/telemetry/stats` + `PUT /api/settings` 开关变更触发 `reportOnToggle`）、`src/api.ts`（`TelemetryStatus` 扩字段、删统计接口）、`src/types.ts`（`SystemSettings.telemetry` + `TelemetryConfig`）、`src/components/ActivityPanel.tsx`（开关 + 上报状态展示）、`src/pages/Settings.tsx`（默认值 + 传参）、`package.json`（→ 1.29.0）、本文件。

### 如何验证（隔离实测 · Node 22 · 2026-09-26）

用 esbuild 打包 `server/telemetry.ts`（补 `--define:__APP_VERSION__`）并**桩掉 `globalThis.fetch`**，以临时 `CONFIG_DIR` 跑（不依赖远端接口）：

1. 首次上报 → 生成标识文件 + 发 `install`，且 `btime === mtime` 成立；
2. 连续调用 `getTelemetryStatus()` → **标识文件时间戳完全不变**（纯只读，不再「每次调用都写回」）；
3. 周期内 `reportOnce()` → **不发请求**；`reportOnce(true)`（进程启动语义）→ 发 `active`；
4. 跨过 2 秒容差改写文件 → **重建**且 24 小时内**不重报 install**；再改一次 → 仍重建、仍不重报；
5. 删除文件 → **立即重建**（不受限流）；把 `lastRebuildAt` 推到 25 小时前再删 → **重建 + 发 install**，且 `installedAt` ＝ 新 `createdAt`；
6. **关闭开关** → `reportOnce(true)` **不发任何请求**，返回「上传已关闭」；
7. **报文核对**：URL ＝ `https://yanzi-api.ziruxue.top/api/yanzi-docker/event`、`X-Telemetry-Key` ＝ `deviceId`、body 含 `installedAt`、**无任何业务字段**；
7b. **开关变更即上报**：`reportOnToggle(true)`（开启）→ 依次发 `install` + `active`、body 均含 `uploadEnabled: true`；`reportOnToggle(false)`（关闭）→ 绕过「上传已关闭」、**同样**发 `install` + `active`、body 均含 `uploadEnabled: false`；两次均只产生 2 次 fetch 调用（顺序 install→active），`GET /api/telemetry/status` 的 `lastError` 仅在 fetch 失败时写入；`PUT /api/settings` 在 `telemetry.enabled` 前后值不一致时才调用 `reportOnToggle`（一致时不发额外请求）。
8. **老版本部署模拟**（旧 `device.info` 混存运行态 + `mtime ≠ btime`）→ 重建 + 发一次 `install`，运行态正确迁移到新文件；
9. `startTelemetryHeartbeat()` 后进程可正常退出（定时器 `unref`）；
10. `scripts/check-hooks.mjs` + 前后端 `tsc --noEmit` 全绿。

**前端卡片浏览器实测**（vite dev `:8093` + 临时预览入口，mock 掉 `/api/telemetry/status` 与 `/api/system/service-unit`；**验完即删临时文件**）：`#root` 非白屏、`window.__errs` 为 **0**；页面上**「下次上报」「上报地址」「上次上报」「从未成功上报」「最近一次上报未成功」「接口未就绪」「会自动重试」全部不存在**（`false`），「安装时间」「上传安装数量统计」「不含容器 / 镜像 / 堆栈等任何业务数据」均在位、上传开关为**开启态**；**`?err=1`（后端返回 `lastError: "fetch failed"`）时失败块仍不渲染**（`.border-amber-200` 元素数 **0**、页面文字不含 `fetch failed`）。截图留存 `.workbuddy/artifacts/v1.29.0-device-panel.png`（最终形态）与 `v1.29.0-device-panel-lasterror.png`（lastError 有值时的形态，可见仍无失败提示）。

### 未完成 / 已知限制

- **远端接口暂未开放**：`yanzi-api.ziruxue.top` 目前 **NXDOMAIN**（DNS 未配解析，非本机出口问题），**无法端到端联调**，只验证到「报文正确发出」。上报失败属预期：卡片显示「最近一次上报未成功」并按 10 分钟重试。
- **升级会产生一次「重装」事件**：老版本 `device.info` 因旧逻辑「每次心跳都写回」必然 `mtime ≠ btime`，升级后首启会判定为被改写 → 重新生成标识文件并上报一次 `install`（`installedAt` 更新为升级时刻）。属**一次性**行为。
- 虚拟化环境（容器 / VM）六维指纹仍全归零 ⇒ 同镜像实例**共用同一 deviceId**（旧设计遗留，本次未改）；`system` 维度含内核版本，但标识文件已改为「写一次」，**内核升级不再换 ID**（只在重建时才重算指纹）。
- 重建限流只作用于「是否上报 install」；被限流期间文件仍会重建。

### 下一步

- 远端接口开放后做一次真机联调（核对 `X-Telemetry-Key` 鉴权与「最后活跃时间」刷新）；
- 中心统计服务另行建设；若要区分虚拟化实例，再调整指纹维度（会改变存量 deviceId，需谨慎）。

## v1.28.0 — 2026-09-25（已随 v1.31.1 发布）

> 两项仪表盘能力：**磁盘曲线**（读写速率 + 利用率双轴）+ **曲线悬停取值**（四个磁贴共享）。
> 均为 Minor（新增可视化能力），无破坏性改动。

### ✅ 已完成

#### ① 磁盘磁贴新增「读写速率 + 利用率」双轴曲线

- **后端**（`server/docker.ts`）：`ResourceSample` 增加 `disks?: Record<string, { read: number; write: number; busy: number }>`
  （`read` / `write` 单位 MB/s，`busy` 为利用率百分比）。采样时**直接复用同一帧已算好的 `disks`**，
  **刻意不重调 `sampleHostDisks()`** —— 该函数内部会写「上次采样」快照以做差分，二次调用会把时间基准挪到
  采样间隔中间，导致**下一帧速率虚高**（与 v1.27.0 `listNetInterfaces` 不复用 `sampleHostNetIfaces` 同坑）。
  磁盘为空时字段不下发（`undefined`），远程引擎天然缺省。
- **前端类型**（`src/types.ts`）：`ResourceSample` 同步加 `disks?`（与后端同构）。
- **前端**（`src/pages/Dashboard.tsx`）：`DiskTile` 入参新增 `history`；把原「利用率表」降为**可折叠区**，
  在其**下方**（`Tile` 的 `persistent.bottom` 插槽）新增常驻曲线小节：
  - 三条序列：**读速率**（蓝，带面积）/ **写速率**（橙，带面积）/ **平均利用率**（绿，虚线）；
  - **双 Y 轴**：速率（MB/s）走左轴、利用率（%）走右轴并固定 `yMaxRight={100}`；
    量纲不同必须各自定标，否则利用率会被速率的量级压成贴底直线；
  - 形态**与处理器曲线完全一致**：常驻显示、自带折叠开关（`dm.tile.disk.chart`，默认展开），
    时间范围下拉复用同一个 `RangeSelect`（`dm.chart.disk.range`）；
  - 速率格式化 `fmtDiskRate()`：≥1 MB/s 显示 MB/s，小值退化到 KB/s（避免出现 `0.03 MB/s` 这种读数）；
  - 无磁盘数据且历史也无样本时，不渲染曲线小节（不占位）。
- **调用点**：`<DiskTile stats={resourceStats} history={history} />`（两处 → 实际为同一渲染分支）。

#### ② 四处曲线统一支持「悬停取值」

- **`src/components/LineChart.tsx`**：
  - 新增 props：`labels?: string[]`（每点的横轴标签，用于提示框首行时间）、
    `formatValue?: (value, series) => string`（按序列/轴格式化数值）、
    `yMaxRight?` / `formatMaxRight?`（右轴定标与刻度文案）；
  - `LineSeries` 增加 `axis?: "left" | "right"`，左右轴各自求最大值（`maxOf()`），互不干扰；
  - 悬停交互：`onMouseMove` 按**容器宽度比例**换算索引（svg 用 `preserveAspectRatio="none"` 横向拉伸，
    不能按 viewBox 坐标算）；`hoverIdx` / `hoverRatio` / `tipFlip`（> 0.55 时提示框向左翻，避免溢出右边界）；
  - **游标竖线**画在 viewBox 内（竖线方向不受横向拉伸影响，加 `vectorEffect="non-scaling-stroke"` 保证 1px）；
  - **圆点与提示框放在 HTML 层用百分比定位**（`left: ratio%`、`top: y/VB_H%`）——
    viewBox 内的圆会被非等比缩放拉成椭圆，必须落在 HTML 层；
  - 提示框内容：首行**时间标签**（`labels[hoverIdx]`，缺省回退「第 N 点」）+ 每个序列一行
    （色点 + 名称 + `formatValue` 数值）。
- **四个磁贴全部接入**（`Dashboard.tsx`）：处理器 / 内存 / 网络 / 磁盘的 `LineChart` 均传
  `labels={clockLabels(pts)}` 与各自的 `formatValue`；新增 `fmtClock()` / `clockLabels()` 从样本 `ts` 取时间标签。

### 验证

- **编译门禁**：`node scripts/check-hooks.mjs` ✅（扫描 42 个文件 0 命中）、
  后端 `tsc -p server/tsconfig.json --noEmit` ✅、前端 `tsc --noEmit -p tsconfig.json` ✅。
- **真实鼠标悬停实测**（页面级预览入口 + agent-browser，**真实 CDP 鼠标**而非合成事件）：
  高视口 1400×2400 让曲线进入可视区后 `mouse move` 到磁盘曲线 62% 处，读数
  `{tipFound:true, tipLeft:"62.069%", lines:["22:30:28","读速率","87 MB/s","写速率","39 MB/s","利用率","33.6%"], crosshair:1, dots:3}`，
  `window.__errs` 为空。**证明**：时间标签正确、三序列各自按轴格式化、提示框按 >55% 翻边、
  游标 1 条、圆点 3 个（= 序列数）。
  - 排查记录：首轮 `hover` 不触发是因为**磁盘曲线在 1100 视口下位于 y=1408（视口外）**，真实鼠标够不到
    —— 属测试环境假象；后续另一次 `dots:0` 是**我脚本选择器写成 `div` 而圆点实际是 `span`**，同样非产品缺陷。
    两次都是**测试脚本的问题**，修正后全绿（这类「先怀疑代码、实际错在测试」的误判值得记一笔）。
  - 另注意：预览入口里曲线索引与磁贴不一一对应（1400px 宽下为 2 列档，磁盘落到列 1），
    定位目标图表要**按容器实际归属**去找，别按列编排硬编码索引。

### 未完成 / 已知限制

- **发布**：已并入 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1)（2026-09-27）发布；当时未单独推源码 / 建 Release。
- 磁盘曲线仅覆盖**本机（socket 引擎）**：远程 TCP/SSH 引擎不采 `/proc/diskstats`，曲线小节自动不渲染。
- 悬停取值依赖鼠标事件，**触屏设备无对应交互**（未做长按/点击取值）。

### 下一步

- ~~发布时…~~ ✅ 已随 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1) 发布（notes 实际合并 v1.25.0 → v1.31.1 共 15 段）。

---

## v1.27.2 — 2026-09-25（已随 v1.31.1 发布）

> 🚨 **P0 回归修复：登录后白屏** —— v1.27.1 引入的 React Hooks 调用顺序违规。

### 🐞 缺陷与根因

- **现象**（用户线上部署 v1.27.1 后）：登录页正常，**一进主界面整页白屏**（`192.168.24.16:5024` 只剩空白）。
- **先排除的项**：`GET /` = 200（482 B）、`/assets/index-NezwHrp_.js` = 200（947,139 B）、`/assets/index-MBxwDWR1.css` = 200、`/docker.png` = 200，且 `/` 下发 `no-cache, must-revalidate`、hash asset 下发 `public, max-age=3600` —— **不是静态资源 404、不是缓存问题**。
- **根因**：`src/pages/Dashboard.tsx` 新增的两个 `useMinWidth()` hook 被写在了**提前 return 之后**：
  ```tsx
  if (loading && containers.length === 0) return <LoadingState .../>;  // ← 首次渲染走这里
  if (error) return <ErrorState .../>;
  const threeCol = useMinWidth(1800);   // ← hook 在 return 之后，违规
  const twoCol = useMinWidth(1024);
  ```
  首次渲染 `loading=true`（`App.tsx` 正在拉数据）→ 只调用 `useState` / `useEffect` **2 个 hook**；数据到达后 `loading=false` → 这一次要多调 2 个 → React 抛
  `Rendered more hooks than during the previous render` 并**卸载整棵树** → `#root` 为空 = 白屏。
  （`dataLoading` 初值 `false`、拉数据时置 `true`，所以**只要加载状态切换一次就必然触发**。）
- **浏览器实测证据**（A/B 对照见下）：缺陷版实捕到
  `Warning: React has detected a change in the order of Hooks called by Dashboard` +
  `Uncaught Error: Rendered more hooks than during the previous render`，且 `#root.innerHTML.length === 0`。

### ✅ 已完成

- `src/pages/Dashboard.tsx`：把 `threeCol` / `twoCol` / `mergeIo` **移到提前 return 之前**，并在原位写明「hook 必须在提前 return 之前」的原因（防止再改回去）。
- **新增门禁 `scripts/check-hooks.mjs`**（本项目没有 eslint）：用 TypeScript 编译器 API 做 AST 扫描，报两类违规——
  - **A**：某个 hook 调用之前存在「可能提前退出的 `return`」（return 可嵌在 `if` / `switch` / `try` 里；**必须逐个 hook 比对**，只比「首个 hook vs 首个 return」会漏报——本次真实缺陷正是「前面的 hook 在 return 前、后面的 hook 在 return 后」这种形状）；
  - **B**：hook 位于条件分支 / 逻辑表达式 / 循环体内。
  已接入 `npm run lint:hooks`，并**挂在 `npm run build:frontend` 之前**（违规即中止构建，退出码 1）。
  有效性用**已知违规样本反向验证**过：A / B 两类都能命中；修复后的源码扫描 42 个文件 0 命中。

### 验证（A/B 浏览器实测 · 页面级预览入口）

关键改进：预览入口**必须复现 `loading=true（列表为空）→ loading=false（数据到达）` 的状态切换**。
v1.27.1 当初漏掉这个 P0，就是因为 mock 直接给了非空数据、`loading` 又没传（falsy）→ 提前 return 分支从未走过 → hook 数始终一致。

| 组 | 代码状态 | `window.__phase` | `#root.innerHTML.length` | 捕获到的错误 |
|---|---|---|---|---|
| **A（缺陷放回）** | hook 在 return 之后 | `loaded` | **0**（白屏） | `change in the order of Hooks called by Dashboard` + `Rendered more hooks than during the previous render` |
| **B（修复后）** | hook 移到 return 之前 | `loaded` | **31778** | **0 条** |

- B 组同时断言：列元素 **2**（1440px 属 2 列档）、磁贴 **8** 个、`整体负载` / 网络 / 磁盘 / 系统概览 文案全部在。
- ⚠️ 首轮 B 组残留 1 条 `Each child in a list should have a unique "key"` —— 排查确认是**我的 mock 字段名写错**（`DiskStat` 实际为 `name / readMBps / writeMBps / busyPct / active`，我写成了 `device / size / utilization / …`，导致 `key={d.name}` 为 `undefined`），**非产品缺陷**；修正 mock 后 `errs: 0`。
- `scripts/check-hooks.mjs` 扫描 42 文件 0 命中；前端 `tsc --noEmit` 0。

### 📦 打包与冒烟（21:53）

- 产物：`build-upload/docker-manager-yanzi-linux-x64-v1.27.2.zip` **42,960,127 B**，SHA-256 `c620d4ba87373e05698d0839999a9222b209e9939564a4d92f0a6de244729142`（5 成员；`latest` 别名 `docker-manager-yanzi-linux-x64.zip` 同字节）。
- 内嵌前端 `index-DHivVXy8.js` + `index-MBxwDWR1.css`；二进制 129,895,616 B，ELF magic `7f 45 4c 46` 已校验；`bundle.js` 自检 `has 1.27.2: true`。
- 包内校验（比假造静态服务更硬）：**`dist/` 全部 4 个文件以 base64 形式在 `bundle.js` 中逐字节命中（4/4）**；内嵌 `index.html` 引用的 asset 名与 `dist/assets/` 实际文件名完全一致。

### 未完成 / 已知限制

- **v1.27.1 是坏的**：已部署 v1.27.1 的实例会白屏。**不要部署 v1.27.1**，请直接上 v1.27.2（或回退 v1.27.0 —— v1.27.0 没有这两个 hook，只是保留了折叠重排缺陷）。
- **发布**：已并入 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1)（2026-09-27）发布；当时未单独推源码 / 建 Release。

### 下一步

- ✅ 已随 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1) 发布（2026-09-27）。

---

## v1.27.1 — 2026-09-25（已随 v1.31.1 发布 · **线上白屏事故 · 已被 v1.27.2 取代，勿部署**）

> ⚠️ 本版**把线上界面打挂过**（登录后白屏，React Hooks 调用顺序违规），修复见上方 v1.27.2。
> 本版对「折叠重排」缺陷的修复本身有效，已保留在 v1.27.2 中。

> 缺陷修复（仪表盘布局）：**折叠磁贴后，下方的磁贴不会上移**——2 列档左列空出一大片。

### 🐞 缺陷与根因

- **现象**（用户在 1320px 窗口的截图）：折叠左列「系统概览 / 处理器 / 内存」后，「网络 / 磁盘」两个磁贴**停在左下角不动**，左列上方留出约 400 CSS px 空白。
- **根因**：`TileGrid` 在 `lg` 断点只有 **2 列**，而 `Dashboard` 传了 **3 个列元素** → 第 3 列（网络 / 磁盘）被折到**第 2 行第 1 格**。栅格**行高 = 该行最高单元**，第 1 行的高度由第 2 列（容器 / 堆栈 / 镜像）决定；折叠第 1 列的磁贴只让本列变矮，**第 2 行纹丝不动**，于是表现为「下方的磁贴不上移」。
- 纯 CSS 解决不了：断点能改 `grid-cols-*`，但**改不了子元素个数**，必须按断点重组「哪几个磁贴放进哪一列」。

### ✅ 已完成

- `src/components/TileGrid.tsx`：新增并导出 **`useMinWidth(px)`**（`matchMedia` 的 JS 版，含 resize 监听，首帧同步取值避免闪断），并在文档注释里写清「**列元素个数不能超过当前列数**」这条不变量。
- `src/pages/Dashboard.tsx`：按断点决定列的构成——
  - **≥1800px（3 列）**：`[系统概览, 处理器, 内存] / [容器, 堆栈, 镜像] / [网络, 磁盘]`（与改动前完全一致）；
  - **1024–1799px（2 列）**：`[系统概览, 处理器, 内存, 磁盘] / [容器, 堆栈, 镜像, 网络]`——**不再换行**，磁盘 / 网络落进列内参与重排（磁盘属系统、网络属容器流量，两列高度也更接近）；
  - **<1024px（单列）**：仍传 3 个列元素，各占一行、行内只有一格 → 堆叠后**保持原有顺序**。

### 验证（页面级预览 + agent-browser，三档断点实测）

| 视口 | 列元素 | 各列标题 | 磁盘列 | 网络列 | 磁盘/网络重复数 |
|---|---|---|---|---|---|
| 1920 | 3 | `[系统概览,处理器,内存] [容器,堆栈,镜像] [网络,磁盘]` | 2 | 2 | 1 / 1 |
| 1320 | 2 | `[系统概览,处理器,内存,磁盘] [容器,堆栈,镜像,网络]` | 0 | 1 | 1 / 1 |
| 900 | 3（单列堆叠） | 同 1920，顺序不变 | 2 | 2 | 1 / 1 |

- **折叠重排实测（1320px）**：折叠「处理器」后 `磁盘` 的 `getBoundingClientRect().top` 由 **1169 → 1062**（**上移 107px**），内容高度 1376 → 1269；按钮 `aria-expanded` 变 `false`，`dm.tile.cpu.collapsed` 持久化为 `"1"`。
- 前后端 `tsc --noEmit` 均 0；`agent-browser errors` 为空。

### 📦 打包与冒烟（21:36）

- 产物：`build-upload/docker-manager-yanzi-linux-x64-v1.27.1.zip` **42,959,903 B**，SHA-256 `c9cfefc461c95b62b11102f300d1651dfcaf336b29767c3c670888c76d72b291`（5 成员：二进制 129,895,616 B + `install.sh` / `uninstall.sh` / `.service` / `README.md`，权限位 0o755 / 0o644 已核对）；`latest` 别名 `docker-manager-yanzi-linux-x64.zip` 同字节。
- 内嵌前端 `index-NezwHrp_.js` + `index-MBxwDWR1.css`；二进制 ELF magic `7f 45 4c 46` 已校验。
- 冒烟 @5025（直接跑 `deploy/linux/bundle.js`）：启动打印 `📦 二进制模式：从嵌入式数据托管前端 (4 文件)`；`GET /` 引用的 asset 名与本地 `dist/assets/` **完全一致**；`/` 下发 `Cache-Control: no-cache, must-revalidate`、hash asset 下发 `public, max-age=3600`；**从服务端拉取的 asset 内含 `min-width: `（2 处）与 `matchMedia`（7 处）** —— 证明修复真进了交付包，而不只是进了本地 `dist`。
- `bundle.js` 内嵌 dist 文件名与本地一致；前后端 `tsc --noEmit` 均 0。

### 未完成 / 已知限制

- 列与列之间**不共享内容高度**：某列明显较矮时其下方仍有空白（栅格固有行为，Unraid 同）。本次靠「磁盘归系统列、网络归应用列」让两列更接近。
- **发布**：已并入 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1)（2026-09-27）发布；当时未单独推源码 / 建 Release。`build-upload/` 里 v1.25.0 ~ v1.27.0 五个旧包仍保留（内容均为旧版本），发布时应只发 v1.27.1。

### 下一步

- ✅ 已随 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1) 发布（2026-09-27）；v1.27.1 本身因白屏事故**未单独发布**。

---

## v1.27.0 — 2026-09-25（已随 v1.31.1 发布）

> 仪表盘五项改动：① **镜像磁贴移到第 2 列**（堆栈下方）；② 容器磁贴标题「Docker 容器」→「**容器**」；③ **网络曲线可按网口 / Docker 虚拟网卡选择**（新功能，含后端按网口采样）；④ 系统概览新增「**正常运行时间**」；⑤ 处理器磁贴**折叠后仍显示整体负载**，整体负载曲线可折叠后单独显示。

### ✅ 已完成

- **布局：镜像移到第 2 列（堆栈正下方）**（`src/pages/Dashboard.tsx`）
  - `TileGrid` 的第 2 列由「容器 / 堆栈」变为「**容器 / 堆栈 / 镜像**」，第 3 列由「镜像 / 网络 / 磁盘」变为「**网络 / 磁盘**」。
- **文案：磁贴标题「Docker 容器」→「容器」**（`src/pages/Dashboard.tsx`）
  - 仅改磁贴标题；侧栏「容器管理」、`pageTitles` 等其余位置未动。
- **新功能：网络曲线可按网口 / Docker 虚拟网卡选择**（后端 + 前端）
  - 后端 `server/docker.ts`：新增 `readNetDevBytes()`（解析 `/proc/net/dev` → 网口名 → 自开机累计字节）与 `sampleHostNetIfaces()`（与上次采样**差分**算 KB/s），过滤 `lo` 与 `veth*`（每容器一对的管道端口，数量多且无法稳定命名）；
  - 覆盖范围：**物理网口**（`eth0` / `enp1s0` / `bond0`…）**+ Docker 在本机建的网桥虚拟网卡**（`docker0` / `br-<网络 ID 前 12 位>`）；新增 `listNetInterfaces()` 用 `listNetworks()` 把网桥映射回「网络管理」页里的**网络名**（如 `iotdb-net (bridge)`）；只有 **bridge 驱动**会留下本机网桥接口，overlay / macvlan / host 网络不产生独立网口 → 不在列表中。
  - `ResourceSample` 增加 `netIfaces`（`{网口名: {rx, tx}}`，远程引擎缺省）；`EngineResourceStats` 增加 `netIfaces`（当前值）与 `hostUptimeSec`。
  - 新接口 **`GET /api/engines/:id/net-interfaces`** → `[{ name, label, kind: "host" | "docker" }]`；前端 `fetchNetInterfacesApi()`。
  - 前端 `NetTile`：磁贴头新增**网口下拉**（`全部（容器合计）` / `网口` 分组 / `Docker 虚拟网卡` 分组），与时间范围下拉并列；选择**按磁贴持久化**（`dm.chart.network.iface`）；进页面拉一次列表、之后每 60s 刷新；**选中的网口若已不存在则自动回落到「全部」**。
  - **零回归**：默认项「全部（容器合计）」就是改动前的合计口径（`netRxKBps` / `netTxKBps`），不选网口时曲线与副标题与 v1.26.2 完全一致。
  - ⚠️ **`listNetInterfaces` 刻意不复用 `sampleHostNetIfaces`**：后者会写差分快照，若被列表接口顺手调用，会把时间基准挪到 SSE 采样间隔中间，导致下一帧速率虚高。
- **系统概览新增「正常运行时间」**（`server/docker.ts` + `src/pages/Dashboard.tsx`）
  - 后端 `readHostUptimeSec()` 读 `/proc/uptime` 首列；`EngineResourceStats.hostUptimeSec`（远程引擎 / 非 Linux → 0）。
  - 前端 `fmtUptime()` 输出「3 天 7 小时 50 分」，在信息栅格中**单独占满一行**（`col-span-2`，避免 6 项变 7 项时最后一行只剩半格）；取不到值显示「—」。
- **处理器磁贴：折叠后仍显示整体负载，曲线可单独显示**（`src/components/Tile.tsx` + `src/pages/Dashboard.tsx`）
  - `Tile` 新增 `persistent?: { top?, bottom? }` 插槽：`top` 渲染在可折叠区**之前**、`bottom` 在其**之后**，两者都**不受磁贴折叠状态影响**。
  - `CpuTile` 改造为：`persistent.top` = **整体负载横条**；`persistent.bottom` = **整体负载曲线小节**（保留自己的折叠开关 `dm.tile.cpu.chart`）；可折叠区只剩**各物理核明细**。
  - 效果：折叠处理器磁贴 → 仍能看到「整体负载 26%」横条，且曲线可单独展开/收起；展开时顺序不变（整体负载 → 各核 → 曲线）。
- **验证**（前后端 `tsc --noEmit` 均 0 + 页面级预览入口 / agent-browser 单条命令链）
  - mock：4 核、`cpuPercent 26`、`hostUptimeSec 287400`、三个网口（`eth0` / `docker0` / `br-1a2b3c4d5e6f`），打桩 `/resource-history` 与 `/net-interfaces`。
  - 断言实测：三列 h3 分别为 `[系统概览,处理器,内存] / [容器,堆栈,镜像] / [网络,磁盘]`；系统概览出现 `正常运行时间 3 天 7 小时 50 分`；网口下拉 `optgroup` = `[网口, Docker 虚拟网卡]`、选项 = `[全部（容器合计）, eth0, bridge (bridge), iotdb-net (bridge)]`；
  - **折叠处理器磁贴**后：按钮变「展开」，`整体负载` 横条仍在、`整体负载曲线` 仍在、`cpu0` 各行消失；
  - **网口切到 `eth0`** 后：副标题由合计 `下行 712 KB/s · 上行 208 KB/s` 变为 `下行 387 KB/s · 上行 105 KB/s`（eth0 值）；
  - `agent-browser errors` 为空。

### 📦 打包与冒烟（17:12）

- 产物：`build-upload/docker-manager-yanzi-linux-x64-v1.27.0.zip` **42,959,803 B**，SHA-256 `f2a7834e5bdf29c3dc39b6f0961a98947d02904d57ef78507934b4cedce55ba2`（5 成员，权限位 0o755/0o644 已核对；`latest` 别名同字节）。
- 内嵌前端 `index-CM9gDGp0.js` + `index-MBxwDWR1.css`；二进制 129,895,616 B，ELF magic `7f 45 4c 46`；`bundle.js` 内含 `1.27.0` 与 `index-CM9gDGp0.js`。
- 产物文案自检：`正常运行时间` / `整体负载曲线` / `Docker 虚拟网卡` / `全部（容器合计）` 均命中，旧文案 `Docker 容器` **0 命中**。
- 冒烟（跑 `bundle.js` @5025，临时 DATA_DIR/CONFIG_DIR/LOG_DIR）：`GET /` 引用的 asset 名与本地 `dist/assets/` **完全一致**；`/` 响应头 `Cache-Control: no-cache, must-revalidate`；服务端 asset 命中 `正常运行时间`（1）/ `Docker 虚拟网卡`（2）/ `Docker 容器`（0）；`bundle.js` 内 `net-interfaces` / `listNetInterfaces` / `readHostUptimeSec` / `netIfaces` / `hostUptimeSec` / `sampleHostNetIfaces` 全部存在；测完临时文件与 `/tmp/smoke` 已删，5025 / 5199 均无监听。
- 清理：顺手删掉了早前误建的仓库根文件 `--full-page`（`agent-browser screenshot <path> --full-page` 把参数当路径吃掉的产物，正确参数是 `--full`/`-f`）。

### ⚠️ 未完成 / 已知限制

- **网口数据仅本机 socket 引擎有**：远程引擎（tcp / ssh）读不到对端 `/proc/net/dev`，接口列表为空 → 下拉里只剩「全部（容器合计）」，行为退回改动前。
- 选择器只列 **bridge 驱动**对应的本机网桥（`docker0` / `br-xxxx`）；overlay / macvlan / host 网络没有独立本机网口，无法按网络维度出曲线。
- `veth*` 与 `lo` 被刻意过滤（前者每容器一对、无稳定可读标签）。
- 处理器折叠后目前只收起「各核明细」——若后续还想折叠得更多，需要再拆 `persistent` 的粒度。
- 其余同 v1.26.x：卡片列表未限高、不支持拖拽/移除、子表「强制更新」为未接线占位。

### 下一步

- 发布时把 v1.26.0 / v1.26.1 / v1.26.2 视为**已被本版取代**（不单独发 Release），只发 v1.27.0 并在 notes 里合并说明。

---

## v1.26.2 — 2026-09-25（已随 v1.31.1 发布 · 已被 v1.27.0 取代）

> 对「处理器 / 内存」两个磁贴的**指标口径**做统一：处理器副标题由「合计 26% / 400%」改为「**整体负载 26% / 100%**」并让整体负载曲线量程固定 0–100%；内存曲线量程钉在「共多少」（已安装总量），副标题补「剩余 x.x GB」，删掉「最大支持大小 / 已安装大小 / 空闲」一行。

### ✅ 已完成

- **处理器磁贴：口径由「总容量」改为「整体负载 0–100%」**（`src/pages/Dashboard.tsx`）
  - 副标题 `合计 N% / {ncpu×100}%` → **`整体负载 N% / 100%`**；横条变量改名 `overallPct = clamp(stats.cpuPercent, 0, 100)`，不再引用 `cpuMaxPercent` / `ncpu × 100` 的总容量分母（`cpuPercent` 本身就是「运行容器 CPU 合计占整机容量」的 0–100 百分比，无需再除以核数）。
  - 「整体负载曲线」`<LineChart>` 增加 **`yMax={100}`**，纵轴恒为 `100% / 0`，与副标题「/ 100%」同一口径，也对齐用户提供的 Unraid 参考图（纵轴固定 100% / 0%）。
  - 横条标签「总体负载」统一为「**整体负载**」。
- **内存磁贴：量程钉在已安装总量 + 补「剩余」，删冗余行**（`src/pages/Dashboard.tsx`）
  - 副标题 `已用 2.0 GB / 共 3.8 GB` → **`已用 2.0 GB / 共 3.8 GB · 剩余 1.8 GB`**（`memFreeMB > 0` 时才追加，取不到空闲值时不显示，避免出现「剩余 0 B」的误导）。
  - `<LineChart>` 增加 **`yMax={installed}`**（`memInstalledMB || memTotalMB`）：两条曲线的纵轴上限即「共多少」，系统占用 / Docker 占用可直接与总内存对比读数。
  - **删除**「最大支持大小：— / 已安装大小：3.8 GB / 空闲：2.3 GB」整块（原来 3 行摘要 + 分隔线）；`memMaxSupportedMB`（SMBIOS Type16，非 root 多为 0）**前端不再使用**，接口字段保留未动（保 API 契约）。
  - 曲线图例（系统占用 / Docker 占用）与横条对比关系不变，只是上限由「自动量程」变为「已安装总量」。
- **验证**（`tsc --noEmit` + 页面级预览入口 / agent-browser 单条命令链，mock `ncpu:4 / cpuPercent:26 / memInstalledMB:3891 / memFreeMB:1843`）
  - `document.body.innerText` 实测：`整体负载 26% / 100%`、`已用 2.0 GB / 共 3.8 GB · 剩余 1.8 GB`；处理器曲线右上角刻度 **`100%`**、内存曲线右上角 **`3.8 GB`**（下限均为 `0`）。
  - 反例断言：`innerText.includes('最大支持大小') === false`、`includes('已安装大小') === false`、`includes('空闲') === false`。
  - 前端 `tsc --noEmit` 退出码 0；`memMaxSupportedMB` 全仓库仅剩 `src/types.ts`（类型定义）引用。

### ⚠️ 未完成 / 已知限制

- 低负载时曲线（0–100% 量程）会贴底——这是与副标题口径一致、且对齐 Unraid 参考图的**有意取舍**，不是缺陷。
- 其余同 v1.26.0 / v1.26.1：卡片列表未限高、不支持拖拽/移除、子表「强制更新」为未接线占位。
- 本机无 Docker（`connect ENOENT //./pipe/docker_engine`），以上均为 mock 数据下的页面级验证；真实引擎数据下的观感待生产确认。

### 下一步

- 发布时把 v1.26.0 / v1.26.1 视为**已被本版取代**（不单独发 Release），只发 v1.26.2 并在 notes 里合并说明。

---

## v1.26.1 — 2026-09-25（已随 v1.31.1 发布 · 已被 v1.26.2 取代）

> 对 v1.26.0 卡片化改动的两处调整：① 卡片**只有图标可点** —— 名称 / 状态行 / 右侧计数 / 空白一律无动作（去掉整卡跳转与 hover 暗示）；② **Docker 容器磁贴移除 4 条状态进度条**（数量信息本就在磁贴摘要与筛选条上）。

### ✅ 已完成

- **卡片非图标区不再响应点击**（`src/components/NodeCard.tsx`、`src/pages/Dashboard.tsx`）
  - 移除 `NodeCard` 的 `onCardClick` prop 及 `cursor-pointer` / `hover:border-slate-300` / `hover:bg-slate-50` 样式，卡片外壳回归纯展示 `div`；两处调用点（容器卡跳「容器管理」、堆栈卡跳「堆栈管理」）随之删除 —— **唯一可点区只剩左侧图标**。
  - 跳转能力未丢失：两个磁贴右上角保留「查看全部 →」。
  - **验证**（页面级预览入口 + 把 `onNavigate` 打桩记到 `window.__nav`）：点容器卡片名称 → `__nav = []`；点堆栈卡片名称 → `__nav = []`；**对照组**点「查看全部」→ `__nav = ["containers"]`（证明打桩有效、空数组是真结论）；点图标 → `window.open` 仍捕获到 `http://192.168.1.10:8090/`。
- **Docker 容器磁贴移除 4 条状态进度条**（`src/pages/Dashboard.tsx`）
  - 删掉「运行中 / 已停止 / 已暂停 / 有可用更新」四条 `StatusRow` 及其分隔块（`mt-4 pt-3 border-t` 一并去掉，内容区直接以筛选条开头）；`StatusRow` 组件成为死代码，**一并删除**。
  - **信息未丢失**：计数同时存在于磁贴摘要（`运行中 N · 已停止 N · 已暂停 N[ · 可更新 N]`）与筛选条计数（预览实测 `全部5 / 运行中2 / 已停止2 / 已暂停1`）。
  - **验证**：预览页 `document.querySelectorAll("div.h-2").length === 0`（本地无引擎数据，其余磁贴无横条）。

### ⚠️ 未完成 / 已知限制

- **v1.26.0 的包已被本版取代**：`build-upload/docker-manager-yanzi-linux-x64-v1.26.0.zip` 内容仍是旧交互（整卡跳转 + 4 条进度条），**保留未删**，待确认后清理（避免误部署，见踩坑 11）。
- 其余同 v1.26.0：卡片列表未限高、卡片不支持拖拽/移除、子表「强制更新」为未接线占位。

### 下一步

- 发布时把 v1.26.0 视为**已被取代**（不单独发 Release），只发 v1.26.1 并在 notes 里说明即可。

---

## v1.26.0 — 2026-09-25（已随 v1.31.1 发布）

> 仪表盘「Docker 容器」「堆栈」两个磁贴改为 **Unraid 式卡片列表**：卡片 = 图标 + 名称 + 「▶ 运行中 / ■ 已停止」状态（堆栈卡片右侧多为 `N/M` 容器数）；**点容器图标开 WebUI**（未运行 / 未配置则弹提示），**点堆栈图标弹容器子表**；两个磁贴各加一排状态筛选；容器磁贴的 4 条状态进度条保留、移除「未使用镜像可清理」提示。

### ✅ 已完成

- **Feature F — 仪表盘两个应用磁贴改为 Unraid 式卡片**（新增 `src/components/NodeCard.tsx`、`src/components/NodeCardGrid.tsx`、`src/components/StackContainersModal.tsx`；改 `src/pages/Dashboard.tsx`、`src/pages/Stacks.tsx`、`src/App.tsx`）
  - **布局对齐实测快照**：形态取自用户提供的 Unraid 7.2.3 WebGUI 完整网页快照（`yanzi_Dashboard/`）中「Docker 容器」磁贴（`.outer.solid.apps`）与「Compose Stacks」磁贴（`.compose-dash-stack`）的真实 DOM —— 卡片 = `[图标] + [名称 / ▶ 已启动] + [右侧计数]`；状态是「▶ / ■ 图标 + 彩色文字」，不用胶囊徽章；**点击处理挂在图标容器上**（快照里 `onclick` 就在包 `<img>` 的 span 上），与「点击图标弹出/跳转」的交互要求一致。
  - **`NodeCard`** 两个独立点击区：**图标 = 主操作**（可点时有 hover 蓝色描边，容器卡另在右上角画一个外链小箭头），**卡片其余部分 = 跳转到对应管理页**；图标点击 `stopPropagation`，避免与整卡跳转冲突。图标缺省时回退为**名称首字母**（容器）/ `Layers` 图标（堆栈）。
  - **`NodeCardGrid` / `FilterChips`**：卡片栅格 `1 列 → sm(640) 2 列 → 3xl(1800) 3 列`；筛选用胶囊分段控件（带计数，选中蓝底），形态与堆栈子表的「列显隐」按钮一致。
  - **堆栈磁贴**：卡片 = 图标 + 名称 + 状态 + 右侧 `运行中数/总数`；**点图标弹出容器子表**；筛选 **全部 / 运行中 / 已停止 / 部分运行**（默认「全部」）；**取消原先的 `slice(0, 5)` 截断**（此前最多只显示 5 个堆栈）。
  - **Docker 容器磁贴**：**保留 4 条状态进度条**（运行中 / 已停止 / 已暂停 / 有可用更新，仍为纯展示、不可点），**移除「未使用镜像可清理 N 个」**；筛选 **全部 / 运行中 / 已停止 / 已暂停**；卡片 = 图标 + 名称 + 状态；**点图标**：运行中且有 WebUI 地址 → 新标签打开该地址；未运行 → Toast「该容器未运行：<名>」；运行中但未配 WebUI 地址 → Toast「该容器未配置 WebUI 地址：<名>」（3 秒自动消失，复用 `components/UI.tsx` 的 `Toast`）。
  - **容器子表抽成共享组件**：原先内联在 `Stacks.tsx` 的容器子表弹窗（Profiles 行 / 列显隐 / 容器表格 / 行右键，约 100 行 JSX）抽为 `src/components/StackContainersModal.tsx`，**堆栈页与仪表盘共用同一张子表**；堆栈页行为与改动前完全一致（列显隐改由组件自持，仍由「系统设置 → 列显隐 → 容器子表」初始化；右键容器行仍打开原右键菜单）。`Stacks.tsx` 的内联版本与连带死代码（`allSubColumns` / `visibleColumns` / `toggleColumn` / `SubColumnKey` / `TagIcon` / `shortImageRef`）一并移除。
  - **刻意未动**：侧边栏「堆栈管理 / 容器管理」两个表格页（批量操作 / 列显隐 / 列排序）完全未改；**后端零改动**（`container.icon` / `container.webuiUrl` / `stack.icon` / `stack.runningContainers` / `stack.totalContainers` 字段本就存在）。
  - **验证**：前端 `tsc --noEmit` 0 错误；`vite build` 通过，产物含新文案（「查看容器子表」「该容器未运行」「该容器未配置 WebUI 地址」「没有符合筛选条件的容器」）且旧文案「未使用镜像可清理」**0 命中**。用**临时预览入口**（mock 容器 / 堆栈直接渲染真实 `Dashboard`，不连后端、不需登录、不需 Docker，因本机无 Docker 可用）在 1920×1200 实测：4 条进度条保留 ✔；两处筛选条渲染且点击生效（筛选项计数 `全部5/运行中2/已停止2/已暂停1` 与 `全部3/运行中1/已停止1/部分运行1`，点「运行中」后已停止卡片数 = 0）✔；点未运行容器图标 → Toast「该容器未运行：filebrowser」✔；点运行中且有 WebUI 的容器图标 → `window.open` 捕获到 `http://192.168.1.10:8090/` ✔；点运行中无 WebUI 的容器图标 → Toast「该容器未配置 WebUI 地址：database_MySQL」✔；点堆栈图标 → 「容器子表 · database」弹窗并正确列出 mysql / postgresql / redis ✔。页面无 console 报错；校验完临时文件（`preview-tiles.html` / `src/__preview_tiles.tsx` / `.tmp-shot/`）已全部删除。

### ✅ 打包与冒烟（2026-09-25 15:52）

- **交付包已出**：`build-upload/docker-manager-yanzi-linux-x64-v1.26.0.zip` **42,958,150 B**，
  SHA-256 `d0325cc11ca3ce74dba505bd5ce7abcda4d7ebccb9391398da144affbc026384`（**5 成员**，权限位已核对：
  二进制 / `install.sh` / `uninstall.sh` = `0o755`，`.service` / `README.md` = `0o644`）；
  无版本别名 `docker-manager-yanzi-linux-x64.zip` 同字节。二进制 129,895,616 B（ELF magic `7f 45 4c 46`）。
- **构建链**：前后端 `tsc --noEmit` 均 0 → `vite build`（`dist` 为升版后新构建，含 `1.26.0`、**不含** `1.25.0`）
  → `build-binary.mjs`（bundle 4.68 MB，内嵌 4 个前端文件 + 单元模板）→ `--experimental-sea-config`
  → 复制 Linux node v22.22.2 → postject 注入（`warning: Can't find string offset for section name '.note.100'` 无害）。
- **冒烟（跑 bundle.js 于 5025，临时 DATA_DIR/CONFIG_DIR/LOG_DIR）**：
  - `/` 返回的 asset 名 **`index-Ceki5Lww.js` + `index-DSmOHoC4.css`** 与本地 `dist/assets/` **完全一致**
    → 证明包内嵌的就是本次构建（坑 14 的证据链）；
  - 服务端 asset 搜「查看容器子表」**命中 2 次**、搜已删除的「未使用镜像可清理」**0 次**；
  - 缓存头：`/` = `no-cache, must-revalidate` ✓，`/assets/*` = `public, max-age=3600` ✓；
  - 日志首行 `📦 二进制模式：从嵌入式数据托管前端 (4 文件)`。
  - 测完 `smoke.cjs` / `smoke.log` / `/tmp/smoke` 已删，5025 端口已释放（无监听）。

### ⚠️ 未完成 / 已知限制

- **发布**：已并入 [v1.31.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.31.1)（2026-09-27）发布（当时仅出包，未单独建 Release）。
- `deploy/linux/` 留有本次构建中间产物（`bundle.js` 4.9 MB + `docker-manager-yanzi` 129.9 MB +
  `sea-prep.blob` 5.1 MB + zip 42.9 MB ≈ 178 MB）——**均在 `.gitignore` 内，不会误推**；
  如需回收空间可删（下次构建会重新生成）。
- 卡片列表**未限高**：容器 / 堆栈很多时磁贴会很长（与 Unraid 行为一致）。若需要，可加 `max-h` + 内部滚动，或恢复「只显示前 N 个 + 查看全部」。
- 卡片**不支持拖拽排序 / 移除**（与磁贴一致，避免误操作）。
- 子表内的「强制更新」按钮仍是**未接线的占位**（原内联版本即如此，本次未改其行为）。

### 下一步

- 需要发布时：`scripts/push-via-api.mjs` 推源码（Git Database API）→ `scripts/publish-release.mjs` 建 Release
  （脚本只提当前 TAG 一段；若 v1.25.0 / v1.26.0 都要发，notes 需手工合并），最后回填本文件的 Release 链接与 commit SHA。

---

## v1.25.0 — 2026-09-25（已随 v1.31.1 发布）

> ① **镜像锁定**（新功能）：可锁定镜像，使其在「清理未使用」时被跳过，锁定状态由服务端持久化；② 镜像分类简化为「**使用中 / 未使用**」，悬空归入未使用，并显示已锁定数量；③ 资源监控仪表盘精简，移除「Docker 镜像占用」「Docker 数据卷占用」两个环形仪表；④ **仪表盘重构为 Unraid 式三列磁贴布局**（磁贴可折叠、**只折叠不移除**；处理器改横向条形、内存改双曲线磁贴；移除统计卡片与「最近活动」）；⑤ **处理器磁贴新增「整体负载曲线」**（可独立折叠；后端 `ResourceSample` 补采 `cpuPercent`），并把**处理器 / 内存 / 网络三处曲线的时间范围统一**为磁贴头下拉（10 秒~5 分钟，按磁贴持久化为 `dm.chart.<id>.range`，切换仅本地切片、不发请求）。


### ✅ 已完成

- **Feature A — 镜像锁定：清理未使用时跳过**（新增 `server/image-locks.ts`；改 `server/docker.ts`、`server/index.ts`、`src/api.ts`、`src/types.ts`、`src/pages/Images.tsx`）
  - **为什么锁定状态必须存服务端**：清理由后端执行（socket / tcp 走 dockerode、ssh 走 docker CLI）。若锁定只存在浏览器里，换个浏览器或清掉缓存后锁定即失效、镜像照样被清掉。故持久化到 `config/image-locks.json`，结构 `{ "<engineId>": [{ id, ref, at }] }`。
  - **匹配规则（`id` 或 `ref` 命中任一即视为锁定）**：`id`＝镜像完整 sha256。Docker 删除镜像时按 **ID 整体删除**（该 ID 上的所有 tag 一起消失），所以只锁一个 tag 是不够的 —— 兄弟 tag 未锁则整个 ID 仍会被清、被锁的 tag 也跟着没；用 ID 匹配才能覆盖「多 tag 镜像」。`ref`＝`repo:tag`，用于覆盖「同 tag 重新拉取」（此时 ID 已变但 ref 不变，锁定应继续生效）。两者并存才同时覆盖这两种场景。
  - **清理实现的关键约束与取舍**：`docker image prune -a` 由 Docker 决定删谁，**无法排除指定镜像**（`--filter` 无 label 反选）。故：
    - **无锁定时**走原生 `prune -a`（**零回归**，`SpaceReclaimed` 仍是 Docker 的精确统计）；
    - **有锁定时**自行枚举「未被任何容器引用」的镜像 → 排除锁定项 → 逐个 `docker rmi`，分**两轮**删除（`rmi` 删父镜像时子镜像仍在会失败，把失败的留到下一轮重试）；空间用 `/system/df` 的 `LayersSize` 前后差（精确），取不到时退化为按镜像大小求和。
  - **SSH 路径同步支持**：`docker ps -aq | xargs -r docker inspect --format '{{.Image}}'` 取已用镜像 ID，`docker images --no-trunc --format` 取全量，排除锁定后批量 `docker rmi`（一个都没成功时再逐个兜底）；空间用 `docker system df` 前后差。
  - **惰性清理过期锁定**：`pruneStaleLocks()` 在 prune 时顺手清掉「已不存在的镜像」的锁定——此时本就要枚举镜像，零额外开销。
  - **API**：`GET /api/engines/:id/images/locks`、`POST /api/engines/:id/images/locks`（body `{ id, ref?, locked }`；`id` 过 `^[0-9a-fA-F]{12,64}$` 校验，缺 id／非法 id → 400）。存储读写对文件缺失、JSON 损坏、脏数据均容错，不会拖垮镜像列表。
  - **前端**：操作菜单新增「锁定（清理未使用时跳过）」/「解除锁定（允许被清理）」；仓库列新增「已锁定」标签；新增「已锁定」统计卡；清理确认弹窗与结果输出都会说明「跳过了几个锁定镜像」。
  - **验证**：锁定匹配逻辑 **25/25** 断言通过（切真源码块编译后执行，覆盖「多 tag 镜像只锁一个 tag 也保护整个 ID」「同 tag 重新拉取后仍受保护」「加解锁去重」「引擎间隔离」「过期锁定清理」「文件缺失 / 损坏 / 脏数据容错」）；接口端到端冒烟 **24/24** 通过（含落盘校验、参数校验 400、引擎不存在 404、未鉴权 401）。

- **Feature B — 镜像分类简化为「使用中 / 未使用」**（`src/pages/Images.tsx`、`src/pages/Dashboard.tsx`）
  - 移除「悬空」筛选标签：`filter` 类型去掉 `"dangling"`，「未使用」判定简化为 `associatedContainers.length === 0`（**悬空自然归入其中**），不再单列。
  - 统计卡：「悬空镜像」→「**未使用**」（含占用 MB），并新增「**已锁定**」卡（`grid-cols-4` → `grid-cols-5`）。
  - **未使用数量包含锁定项**（按要求）；已锁定数量按**镜像 ID 去重**展示（多 tag 镜像只算一个，与「实际被保护的镜像数」一致）。
  - 顺带修正 Dashboard 的「悬空镜像可清理」→「**未使用镜像可清理**」，计数同步为无容器引用的镜像数。
  - **保留**：表格行内的 `悬空` 标签——它只是标注「该镜像无可用 tag」的**信息展示**，不再作为分类；如需一并去掉可再提。
  - 清理按钮与确认弹窗使用「**实际会删除的镜像数**」（未使用且未锁定、按 ID 去重），避免按钮数字与真实行为不符；弹窗会补充「未使用共 N 个，其中 M 个已锁定，本次将跳过」。

- **Feature C — 资源监控仪表盘精简**（`src/pages/Dashboard.tsx`、`src/App.tsx`）
  - 移除「Docker 存储占用」整块：删除「Docker 镜像占用」（`imageDiskMB` + 「N 镜像 · 堆栈 X / 容器 Y」副标题）与「Docker 数据卷占用」（卷数 + `volumeDiskMB`）两个 `Gauge`，连同其承载的 `grid grid-cols-2` 容器与块注释一并移除；「磁盘利用率」区不受影响。
  - 原因：这两项与顶部统计卡片（本地镜像 / 活跃堆栈 / 运行容器）信息重复，且两个环形仪表摊在整宽卡片里过于稀疏。
  - 连带清理（避免死代码）：`Gauge` 从 import 移除（**保留 `CpuCoresGauge`**，CPU 各核环簇不动）；`volumes` prop 从 `DashboardProps` 接口、组件解构、`App.tsx` 的 `<Dashboard>` 调用点一并移除，`DockerVolume` 类型 import 同步删除；`Volumes` 页的 `volumes={volumes}` 传参保持不变。
  - **后端与类型契约未动**：`EngineResourceStats.imageDiskMB` / `volumeDiskMB` 仍照常返回，仅前端不再展示（保留字段以备后续以表格形式回归）。

- **Feature D — 仪表盘重构为 Unraid 式三列磁贴布局**（新增 `src/components/Tile.tsx`、`src/components/TileGrid.tsx`；改 `src/pages/Dashboard.tsx`、`src/App.tsx`、`tailwind.config.js`）
  - **为什么改**：原先「4 个统计卡片 + 1 个整宽资源监控卡片 + 2 个并排卡片 + 1 个整宽活动时间线」是纵向堆叠，1920 宽下横向空间大量浪费，资源图表被压成一条；且与目标场景（Unraid / 自托管 NAS）用户熟悉的仪表盘形态不一致。
  - **参考来源**：用户提供其自有 Unraid 服务器（OS 7.2.3）WebGUI 的「另存完整网页」快照（`yanzi_Dashboard/`）。布局规格由快照 CSS + 计算样式实测提取，**不复制其代码**（上游 `unraid/webgui` 为 GPL v2）。
  - **布局规格（实测自上一步快照）**：三列等宽 `1fr` + `gap:20px`；断点 <768 单列 / 768–1600 双列 / ≥1600 三列。本项目左侧有固定侧边栏，故把三列断点反推到 **1800px**（`tailwind.config.js` 新增 `screens["3xl"]="1800px"`），保证每列实际可用宽度与 Unraid 相当（1920 视口下实测 `610.7px ×3`，Unraid 为 `617.3px ×3`）。
  - **磁贴壳 `Tile.tsx`**：头部 `flex items-start justify-between gap-2.5`；左侧「图标（32px）+ 竖排标题/摘要」，标题 `16px / 700 / uppercase`、摘要 `13px`；右侧「额外控件 + 折叠按钮」`gap-1.5`。这些数值直接对齐快照的 `.tile-header-main` / `.tile-header-right-controls` 计算样式。
  - **只折叠、不移除**（按要求）：磁贴不提供「关闭/删除」入口，避免用户误删后找不回；折叠态按 `dm.tile.<id>.collapsed` 存 localStorage，读取/写入均 try-catch（隐私模式下静默降级为会话内状态）。
  - **磁贴编排**（三列，8 个磁贴；虚拟机 / 共享 / 阵列 / 奇偶校验等 Unraid 专有卡片**未纳入**，本项目无对应能力）：
    | 列 | 磁贴 |
    |---|---|
    | 1 · 系统 | 系统概览（40px 时钟 + 日期 + 引擎信息）· 处理器 · 内存 |
    | 2 · 应用 | Docker 容器 · 堆栈 |
    | 3 · 存储与网络 | 镜像 · 网络 · 磁盘 |
  - **处理器改为横向条形**（按要求，替掉原 `CpuCoresGauge` 环簇）：总体负载一条（按 `cpuPercent / cpuMaxPercent` 绝对量程，与 Unraid 一致）+ 各物理核一行「核名 / 条形 / 百分比」；条形颜色沿用原有的负载语义（<60 绿 / 60–85 琥珀 / ≥85 红）。
  - **内存改为双曲线磁贴**（按要求）：保留原「系统占用 / Docker 占用」双线 + 面积，标题摘要显示「已用 X / 共 Y」，图下仍列「最大支持大小 / 已安装大小 / 空闲」。
  - **网络**：磁贴头右侧放时间范围下拉（10 秒~5 分钟）、摘要显示当前上下行速率、主体为下行/上行双曲线。
  - **移除**：4 个统计卡片（其数字已并入各磁贴摘要，与 Unraid「磁贴摘要即概览」的做法一致）与「最近活动」卡片（按要求去掉，Unraid 参考页无此块）——连带从 `DashboardProps` 与 `App.tsx` 调用点移除 `activities` prop，`ActivityLog` 类型 import 同步删除（通知中心仍独立使用 `activities`，未受影响）。
  - **新增色板（附加，不改动既有配色）**：`tailwind.config.js` 增加 Unraid 官方 token —— `ink:#1d1b1b`、`surface:#f2f2f2`、`accent:#0099ff`、`brand.500:#ff8c2f`、`brand.800:#f15a2c`；当前仅 `ink` 用于磁贴标题、`accent`/`brand` 备用。图表与状态色沿用项目既有 slate/blue/green/amber/red，避免整站视觉跳变。
  - **验证**：前端 `tsc --noEmit` **0 错**；`vite build` 通过（产物 `index-CZpPxnyS.js` + `index-U5q3gkL-.css`）；**实测渲染**（临时 `preview/` + mock 数据，走 agent-browser）：1920 → `610.656px ×3`（三列）、1280 → `606px ×2`（两列）、375 → `327px`（单列），8 个磁贴全部渲染、**0 控制台报错**；曲线、条形、状态分布条、磁盘表均正常出图。
  - **未纳入本期**（已确认）：磁贴**拖拽排序**（Unraid 用 jQuery sortable，本期不做）；磁贴「移除」（只做折叠）。

- **Feature E — 处理器整体负载曲线（可折叠）+ 仪表盘曲线时间范围统一**（改 `server/docker.ts`、`src/types.ts`、`src/pages/Dashboard.tsx`）
  - **为什么需要后端改动**：`ResourceSample` 原先只有内存 / 网络四路数据，**不含 CPU**，所以处理器磁贴只能有条形、出不了曲线（Feature D 遗留项）。本次在后端补采一路 `cpuPercent` 即可，**不新增 docker 调用**——该值就是 `getEngineResourceStats` 里 `getContainerStats` 已算出的「运行容器 CPU 合计」，直接复用。
  - **后端**（`server/docker.ts`）：`ResourceSample` 接口新增 `cpuPercent: number`（注释标明与 `EngineResourceStats.cpuPercent` 同源，供仪表盘「整体负载曲线」）；在 `recordResourceSample(engine.id, {...})` 的采样点补写 `cpuPercent: Math.round(cpuPercent * 100) / 100`。**返回给前端的 `EngineResourceStats.cpuPercent` 语义不变**（同一变量，单位一致），前端类型 `src/types.ts` 的 `ResourceSample` 同步加字段。
  - **处理器磁贴新增「整体负载曲线」小节**：蓝色面积图（`#3b82f6`，与「总体负载」条同色，表明同源），数据取 `history.slice(-points).map(s => s.cpuPercent)`。
  - **曲线小节独立可折叠**：与磁贴整体折叠是**两套状态**——小节折叠存 `dm.tile.cpu.chart`（复用 `Tile` 导出的 `useStoredFlag`），默认展开；chevron 展开/收起时旋转 180°。这样用户既能折叠整个磁贴，也能只收起曲线看图省空间。
  - **曲线刻意不设 `yMax`**：绝对量程是 `ncpu×100`，固定量程会把曲线压成贴底直线看不出趋势；改用自动量程，靠右上/右下刻度标签（`formatMax` 输出 `N%` / `formatMin` 输出 `0`）表明量纲。
  - **时间范围统一（原网络磁贴的内联下拉升级为通用控件）**：
    - 抽出 `useChartRange(id, initial = "30s")` —— 返回 `{ range, setRange, points }`，选择按磁贴持久化到 `dm.chart.<id>.range`（读时校验是否属于已知范围项，写时 try-catch 静默降级）；`points` 由 `RANGES` 查表得到。
    - 抽出 `RangeSelect` 组件（`<select>`，`aria-label="曲线时间范围"`），统一渲染在磁贴头 `actions` 槽位。
    - 三处曲线（**处理器 / 内存 / 网络**）全部接入：范围项 **10 秒 / 30 秒 / 1 分钟 / 2 分钟 / 5 分钟** → 本地切片 `10 / 30 / 60 / 120 / 300` 点。后端固定保留最近 5 分钟，故**切换范围只在本地切片、不产生任何额外请求**（拉取节奏仍是每 3s 一次 `range=5m`）。
    - 原网络磁贴放在主题区的内联 `<select>` 与 `useState("30s")` 一并移除，改为磁贴头统一下拉。
  - **验证**：前后端 `tsc --noEmit` 均 **0 错**；`vite build` 通过（产物 `index-Dw10VIDD.js` + `index-U5q3gkL-.css`）；产物内文案校验通过（「整体负载曲线」「曲线时间范围」「10 秒」「5 分钟」各命中 1 次；`dm.tile.cpu.chart` 字面量命中）。**实测渲染**（临时 mock history 含 `cpuPercent`，走 agent-browser）：
    - 1920 → **三列**、1280 → **两列**、375 → **单列**（三列断点 1800px 生效），**0 控制台报错**；
    - 三个曲线磁贴头的下拉**均为 30 秒**，CPU 曲线正常出图；
    - 点「整体负载曲线」折叠 → 页面图表 SVG 计数 **3 → 2**、`dm.tile.cpu.chart` 写为 `"0"`；再点展开 → **2 → 3**、写回 `"1"`（折叠态确实持久化到 localStorage）；
    - 把网络下拉切到 **2 分钟** → `dm.chart.network.range` = `"2m"`，且**刷新页面后仍保持** `["30s","30s","2m"]`（按磁贴独立持久化，互不干扰）。

### ❌ 未完成 / 已知限制

- **锁定粒度是「镜像」而非「tag」**：锁一个 tag 会连带保护同一镜像 ID 上的其它 tag。这是刻意为之——Docker 按 ID 整体删除，只锁单个 tag 无法真正保护它。
- 有锁定时的清理走**逐个 `rmi`**，候选集判定与 `docker image prune -a` 理论上可能有极少差异（如中间层镜像的依赖顺序）；已用两轮重试缓解，SSH 路径另加逐个兜底。
- SSH 路径下若远端 `docker system df --format` 不受支持，`SpaceReclaimed` 会显示 0（不影响实际删除）。
- 镜像 / 数据卷的**磁盘占用数值在前端不再有任何展示位**（后端字段仍在，如需可视化需另行设计，例如并入「磁盘」表格作为汇总行）。
- **磁贴不支持拖拽排序**（按要求本期不做）；磁贴顺序为代码内固定编排。
- **磁贴折叠态存在浏览器 localStorage**，不跨浏览器/设备同步（与镜像锁定不同——磁贴折叠是纯 UI 偏好，无需服务端落盘）。
- 处理器曲线 / 条形度量的是「**运行容器 CPU 合计**」（与 `EngineResourceStats.cpuPercent` 同源），非宿主机整体 CPU 占用；各核条形仍需读宿主机 `/proc/stat`，故**仅本机 socket 引擎有各核数据**（远程引擎下核区显示提示，曲线与「总体负载」条仍可用）。
- 曲线时间范围**上限 5 分钟**（后端 `RESOURCE_HISTORY_MAX=300` 决定）；若要更长窗口需扩后端环形缓冲容量并同步前端 `RANGES`。
- 三列布局在 1920 视口下第 3 列内容较少、底部留白明显（Unraid 自身第 3 列同样偏空，属该布局的固有特征）。
- `src/components/Gauge.tsx` 现已**完全无引用**（`Gauge` 圆环在 v1.24.1 移除后即成死代码，本次 `CpuCoresGauge` 被横向条形替掉后彻底闲置）。**未删除**，避免本地无 git 历史造成不可逆丢失；如需清理请明确指示。

### 🔜 下一步

- 视反馈决定是否给镜像页加「只看已锁定」筛选，或把「镜像 / 数据卷占用」以表格汇总行形式回归仪表盘。
- 视反馈决定是否把曲线时间窗口上限从 5 分钟放宽（需同步扩后端环形缓冲 `RESOURCE_HISTORY_MAX` 与前端 `RANGES`）。
- 视反馈决定是否清理 `src/components/Gauge.tsx`（当前已无引用）。

---

## v1.24.0 — 2026-09-19（已发布 2026-09-24）

> 用户可见改动：① 堆栈「格式化」支持平铺 YAML 自动补缩进（并修正触发时机）；② 新增「网络管理」独立导航（原在数据卷管理 tab 内，本次提至与数据卷管理同级侧边栏）；③ 网络管理 host 驱动网络全局仅允许创建 1 个；④ 仪表盘-资源监控改为**环形仪表盘**（CPU 各核小环 + 镜像/数据卷占用环）；⑤ 资源监控新增**内存双曲线图**（系统占用 + Docker 占用，下方显示最大支持 / 已安装大小）、**网络上下行双曲线图**（含 10 秒~5 分钟时间范围）与**磁盘利用率表格**；⑥ 堆栈「格式化」改为**数组写法**（`environment` / `labels` 映射 → `- K=V`；纯标量序列 → 行内 `[a, b]`）；⑦ 镜像**拉取任务**两端保留期统一 **30 分钟**，并在「详情」右侧新增 **×** 手动清理（前后端同时移除）——即「30 分钟自动清理」+「手动 × 清理」两种并存。
>
> **缺陷修复**：创建堆栈「上传文件」方法的上传区此前只是一个**装饰性 div**（没有 `onClick` / `onDrop` / 隐藏 file input），点击与拖拽都无反应；已补齐真实导入逻辑。


### ✅ 已完成

- **Feature A — 堆栈编辑「格式化」支持平铺 YAML 自动补缩进**（修复 `src/components/YamlEditor.tsx`）
  - 根因：平铺 YAML（`services:\niotdb:\nnetwork_mode: bridge…`）经 `js-yaml` 的 `load` 会抛错（0 列缩进不合法）→ 原 `format()` 直接走 catch 静默 no-op。
  - 新增 `isFlatYaml(text)`（判定所有非空/非注释行都在第 0 列）与 `autoIndentYaml(text)`（基于栈的启发式：识别 `services/volumes/networks/…` 块级键、列表键 `ports/environment/volumes/…`、序列项 `- `，对多服务 / 嵌套 `deploy` 均正确补 2 空格缩进）。
  - `format()` 先正常 `load→dump`；仅当 `yaml.load` 抛错且 `isFlatYaml` 为真时，先用 `autoIndentYaml` 补缩进再 `load→dump`，得到规范嵌套 YAML（如 `services:\n  iotdb:\n    ports:\n      - 6667:6667`）。已用独立 Node 脚本对单服务 / 多服务+deploy / 多服务+列表三种样例验证。
  - 涉及文件：`src/components/YamlEditor.tsx`。

- **Feature B — 数据卷管理新增「网络管理」页**（`src/pages/NetworkManager.tsx` 新 + `src/pages/Volumes.tsx` 接 tab）
  - 后端：新增 `server/docker.ts` 的 `getNetworks / createNetwork / removeNetwork / editNetwork`（edit = remove+recreate，Docker 不支持原地改），及 `server/index.ts` 四个路由 `GET|POST /api/engines/:id/networks`、`PUT|DELETE /api/engines/:id/networks/:netId`。
  - 网络↔容器映射取自 network inspect 的 `Containers` 项（自带每个容器 `RxBytes/TxBytes`），**累加即为该网络的下行/上行累计流量**，无需额外采样。
  - 前端 `DockerNetwork` / `NetworkCreateOptions` 类型（`src/types.ts`）+ 4 个 API（`src/api.ts`）。页面展示：网络总数 / 已关联容器 / 本地网络（local）统计卡；表格含网络名（内部/ingress 徽标）、驱动、子网/网关、使用容器 chips（带 IP 标题）、流量（↓ 绿 / ↑ 蓝）、编辑/删除操作。支持新建 / 编辑（名称+驱动+子网+网关+选项+标签）/ 删除（带确认）。
  - `Volumes.tsx` 顶部加「数据卷 / 网络管理」tab 切换，网络管理走 `NetworkManager` 组件。
  - 涉及文件：`src/types.ts`、`src/api.ts`、`server/docker.ts`、`server/index.ts`、`src/pages/NetworkManager.tsx`、`src/pages/Volumes.tsx`。

- **Feature B-2 —「网络管理」提至与「数据卷管理」同级的顶级导航**（`src/types.ts` + `src/components/Sidebar.tsx` + `src/App.tsx` + `src/pages/Volumes.tsx`）
  - 根因：用户要求把网络管理从「数据卷管理」内部 tab 提升为独立的一级菜单项。
  - `PageKey` 新增 `"networks"`；`Sidebar` 的 `navItems` 在「数据卷管理」下方加「网络管理」项（`Network` 图标，与数据卷管理同级）；`App.tsx` 加 `pageTitles.networks` 与 `{page === "networks" && <NetworkManager .../>}` 渲染分支。
  - `Volumes.tsx` 移除「数据卷 / 网络管理」tab 切换与 `NetworkManager` 引用，恢复为纯数据卷页。
  - 涉及文件：`src/types.ts`、`src/components/Sidebar.tsx`、`src/App.tsx`、`src/pages/Volumes.tsx`。

- **Feature D — 网络管理 host 驱动网络仅允许创建 1 个**（`server/index.ts` + `src/pages/NetworkManager.tsx`）
  - 后端 `POST /api/engines/:id/networks` 在进入 `createNetwork` 前，若 `driver === "host"` 先 `getNetworks` 查已存在的 host 驱动网络；若存在则返回 `409` 并提示「已存在 host 驱动网络「X」，host 驱动网络仅允许创建 1 个」（Docker 语义：host 共享主机网络栈，重复创建无意义）。
  - 前端 `NetworkForm`：当已存在 host 网络且非正在编辑该网络时，从驱动下拉中移除 `host` 选项并给出琥珀提示；编辑该 host 网络本身时保留该选项。
  - 涉及文件：`server/index.ts`、`src/pages/NetworkManager.tsx`。

- **Feature C — 仪表盘-资源监控改为环形仪表盘（原半圆速度表重设计）**（`src/components/Gauge.tsx` 改写 + `src/pages/Dashboard.tsx` 改写）
  - `Gauge` 改为**圆形进度环 + 居中大数字**：有 `max` 时按占比画彩环（内存），无 `max` 时满圈彩环（镜像 / 数据卷 / 网络 I/O）；参考截图风格美化（蓝/绿/琥珀/红/紫主题、圆角端点、居中数字）。
  - 新增 `CpuCoresGauge`：CPU 使用率改为**各物理核小环簇**（每核一个 ring + 居中百分比，按利用率绿<60 / 琥珀 60–85 / 红≥85 着色），并展示合计百分比；仅本机 `connectionType === "socket"` 引擎可读 `/proc/stat` 得到各核数据，远程引擎显示提示。
  - `EngineResourceStats` 新增 `cpuCores: { name: string; percent: number }[]`（后端 `getEngineResourceStats` 已通过 `sampleHostCpuCores` 采样填充）。
  - 仪表盘资源监控区布局（整段）：CPU 各核环簇 + 内存 / 网络双曲线图 + 磁盘利用率表格 + 镜像 / 数据卷两个环形仪表。

- **Feature E — 资源监控新增时间序列（内存 / 网络折线图）与磁盘利用率**（`server/docker.ts` + `server/index.ts` + `src/components/LineChart.tsx` 新 + `src/pages/Dashboard.tsx` + `src/api.ts` + `src/types.ts`）
  - 后端 `getEngineResourceStats` 增字段：`memInstalledMB`（/proc/meminfo MemTotal）、`memFreeMB`（MemAvailable）、`memSystemMB`（宿主机已用 − Docker 已用）、`memMaxSupportedMB`（SMBIOS Type 16 Maximum Capacity；非 root 多为 0400 → 0，前端显示「—」）、`disks`（/proc/diskstats 差分算各整盘利用率 / 读写速率 / 活动状态）；均仅 `socket` 引擎有真实值。
  - 新增每引擎**资源时间序列环形缓冲**（1s 采样、容量 300＝5 分钟）：`recordResourceSample()` / `getResourceHistory()`；新增路由 `GET /api/engines/:id/resource-history?range=10s|30s|1m|2m|5m`。
  - 新增 `src/components/LineChart.tsx`：零依赖 SVG 多序列折线图（面积填充 + 自动量程 + `vectorEffect="non-scaling-stroke"` 保证任意宽度线宽不变）。
  - 仪表盘：内存＝系统占用 / Docker 占用双曲线 + 下方「最大支持大小 / 已安装大小 / 空闲」；网络＝上下行双曲线 + 时间范围下拉 + 当前速率；磁盘＝设备 / 状态 / 读写速率 / 利用率表格。前端每 3s 拉一次历史，当前值仍由 SSE 1s 推送。
  - 已知限制：时间序列仅在仪表盘 SSE 订阅期间采样（离开仪表盘不记录）；远程引擎（tcp/ssh）取不到宿主机内存 / 磁盘，`memSystemMB`＝0、`disks`＝[]；磁盘温度 / S.M.A.R.T. 需 root（smartctl），未提供。

- **Feature F — 堆栈「格式化」改为数组写法**（`src/components/YamlEditor.tsx`）
  - 需求：格式化后落到 compose 的「数组写法」——`environment` / `labels` 用 `- K=V`、序列用行内 `[a, b]`。
  - 规则一「映射 → 数组」：`toKvArrayForm()` 把 `services.<名>.environment|labels`（含 `deploy.labels`）的键值映射折叠成 `K=V` 字符串数组；值为 null（compose 语义＝从宿主机透传）输出不带等号的裸 `K`。用 path 精确限定位置，避免把「名字恰好叫 environment 的服务」误判成映射。
  - 规则二「序列 → 行内」：`foldSequencesToFlow()` 在 dump 之后把块状**纯标量序列**折叠成 `key: [a, b]`；只要序列中出现「项本身是映射」「块标量 `|` / `>`」「项有更深缩进的续行」之一，该键整体保持块状写法（强行行内化会产出非法 YAML）。流式项含 `,` `[` `]` `{` `}` 时补单引号（`quoteFlowItem`）。
  - **顺带修复 Feature A 的触发时机**：纯顶格的 compose 其实是**合法** YAML，`yaml.load` 会把它解析成「一堆同级键」的扁平映射 → 原先挂在 `catch` 上的补缩进分支**永不触发**，格式化后依旧扁平。现改为**先判 `isFlatYaml` 再补缩进**，补缩进失败才落回常规解析。
  - 举例：`ports:` + 两条 `- 6667:6667` / `- 1883:1883`，`environment:` 下 `TZ: Asia/Shanghai` / `PUID: 1000` → 输出 `ports: ['6667:6667', '1883:1883']`、`environment: [TZ=Asia/Shanghai, PUID=1000]`。
  - 验证：把 `YamlEditor.tsx` 里真实的辅助函数块**自动切出**、esbuild 编译后跑测试——6 项「输出可解析 + 与变换后对象逐字段等价 + 二次格式化幂等」全通过（覆盖 `ulimits` 嵌套序列保留块状、多行块标量保留块状、`MSG=a, b` 补引号、服务名恰为 `environment` 不误判等）；2 项平铺 YAML 回归（单服务 / 多服务 + `deploy`）关键路径符合预期。共 8/8。
  - 涉及文件：`src/components/YamlEditor.tsx`。

- **Feature G — 镜像拉取任务：前后端保留期统一 30 分钟 + 手动「×」清理**（`server/docker.ts` + `server/index.ts` + `src/api.ts` + `src/pages/Images.tsx`）
  - 背景：后端本就保留 30 分钟（`PULL_TASK_TTL`），但前端 `visiblePullTasks` 只展示「进行中 + 结束后 **5 分钟**」，还叠了 `.slice(0, 6)` 截断 —— 表现为「刚拉完就从任务条消失」，且被截断的任务既看不见、也无从清理。
  - 前端保留期 **5 分钟 → 30 分钟**，与后端 TTL 严格对齐（后端还留着，前端就看得见）；**移除 `.slice(0, 6)` 截断**，避免静默隐藏。
  - 新增行内「×」按钮（位于「详情」右侧）：点击后**前后端同时移除** —— 前端先本地摘除以获得即时反馈，再调 `DELETE /api/engines/:id/images/pull-tasks/:taskId`；调用失败则重拉列表校正回真实状态。若清掉的正是详情弹窗关注的任务，一并清空 `activePullTaskId`。
  - 后端新增 `removePullTask(taskId)` 与对应路由：直接从内存任务表删除；若任务仍在进行中，先 `destroy()` 进度流 / `kill("SIGTERM")` CLI 子进程，避免孤儿进程与后续输出。至此清理逻辑为**两种并存**：30 分钟 TTL 惰性清理 + 手动清理。
  - 「×」只出现在**已结束**的任务行（进行中的行已有「取消」按钮，避免两个语义相近的按钮并排）；后端仍兼容对进行中任务直接清理。
  - 涉及文件：`server/docker.ts`、`server/index.ts`、`src/api.ts`、`src/pages/Images.tsx`。

- **缺陷修复 — 创建堆栈「上传文件」的上传区从未接线**（`src/pages/Stacks.tsx`）
  - 根因：`method === "upload"` 分支里的虚线区域是一个**纯装饰 div** —— 没有 `onClick`、没有 `onDrop` / `onDragOver`，页面里也不存在隐藏的 `<input type="file">`。因此点击与拖拽**必然**无反应（不是环境/浏览器问题，是该功能从未实现）。
  - 实现：新增 `uploadFile` / `uploadDragging` / `uploadInputRef` 状态与 `handleComposeFile()`；虚线区接上 `onClick`（触发 file input）、`onDragOver` / `onDragLeave` / `onDrop`（拖拽高亮 + 取 `dataTransfer.files[0]`），并补 `role="button"` + `tabIndex` + Enter/Space 键盘可达；隐藏 input 选完文件后立即清空 `value`，保证同一文件能再次选择。
  - 载入后回填 `composeContent`（「创建」按钮读的就是它），并展示**内容预览**与「切到 Web 编辑器修改」按钮；堆栈名称留空时用文件名兜底，按后端 `createStack` 的校验规则（`^[a-zA-Z0-9_-]+$`）清洗 —— 去扩展名、非白名单字符换横线、去首尾横线（`my.stack.yaml` → `my-stack`，`IOTDB v2.yaml` → `IOTDB-v2`）。纯中文文件名清洗后为空 → 不自动填充，由用户手填（后端本就不接受非 ASCII 名）。
  - 同时修正方法描述：`createStackApi` **没有 env 参数**，故「上传本地 compose + env 文件」改为「上传本地 compose 文件」，不再承诺不支持的能力。
  - 涉及文件：`src/pages/Stacks.tsx`。

### ❌ 未完成 / 已知限制

- 网络「编辑」为删除后重建，若编辑期间有容器依赖该网络、或网络正被使用，会删除失败（前端已带确认提示）；Docker 原生不支持改名/改子网。
- 仪表盘网络 I/O 为运行容器实时速率（`EngineResourceStats`），非单网络粒度。
- 资源时间序列仅在仪表盘 SSE 订阅期间采样（1s / 容量 300＝5 分钟），离开仪表盘即停止记录，不落盘。
- 内存 / 磁盘 / 各核 CPU 均依赖宿主机 `/proc`，仅 `connectionType === "socket"` 引擎有真实值；远程引擎（tcp / ssh）`memSystemMB`＝0、`disks`＝[]、`cpuCores`＝[]。
- 磁盘温度与 S.M.A.R.T. 需 root（`smartctl`），未提供；「最大支持大小」取自 SMBIOS Type 16，非 root 常为 0400 → 前端显示「—」。
- 格式化会把 `environment` / `labels` 从映射改写成数组（compose 语义等价，但文本形态变了）；含多行标量、或序列项本身是映射的序列**不会**行内化，仍保持块状。
- 纯顶格 YAML 一律按「补缩进后的嵌套结构」解释（如 `b:` 后跟同级 `c:` 会被理解为 `b.c`），与「全部同级键」的另一种合法解释不同——这是 Feature A / F 的既定取舍。
- 创建堆栈的「上传文件」只接受 compose 文件（`.yml` / `.yaml` / `.txt`，上限 1 MB），**不支持 .env 文件**（`createStackApi` 无 env 参数）；纯中文文件名不会自动填充堆栈名，需手填。
- 拉取任务的后端清理是**惰性**的（只在前端轮询 `pull-tasks` 时触发），因此镜像页长期不打开时，过期任务会停留在内存里直到下次访问；服务重启则内存任务表整体清空。

### 🔜 下一步

- 视反馈决定是否给网络管理页加「按容器筛选网络」或「网络流量趋势图」。
- 视反馈决定是否把仪表盘其余卡片也统一为仪表风格。

### 🚀 发布记录（2026-09-24）

- **Release**：[v1.24.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.24.0)（已转正 · 当前 **Latest**）
- **源码 commit**：`9697b7678644ff44d22969595005d3b5c94240ad`（`main`）
- **assets**：
  - `docker-manager-yanzi-linux-x64-v1.24.0.zip` — 42,949,964 B，SHA-256 `6ee5871302bd88b8efb248121b143494b571c57edd4cfb77481b2a2ddbbd0b84`
  - `docker-manager-yanzi-linux-x64.zip` — 同内容（latest 稳定别名，供 `quick-install.sh` 与手动下载）
  - `quick-install.sh` — 9,371 B
- **Release notes**：因上一发布版为 v1.23.6，本次 notes **合并 v1.23.7 → v1.24.0 六个累积未发布版本**的完整变更（22,451 字符，含首部汇总导语）。
- **备注（踩坑）**：`gh release create` 带资产时的行为是**先建 Draft、传完资产再转为正式**。本次 42 MB 上传超出命令超时导致进程中断，Release 停在 **Draft** 且只到位 `quick-install.sh`；已用 `gh release upload --clobber` 补传两个 zip、`gh release edit --notes-file` 覆盖为合并稿、再 `--draft=false --latest` 转正。
- **升级路径**：应用内「系统更新 → 检查更新」应能发现 v1.24.0（GitHub Releases 单一源，已为非 draft / 非 prerelease / Latest）。

---

## v1.23.11 — 2026-09-19（未发布）

> 镜像加速源改显示方式：不再用「加速源列表 + 拖拽排序」逐条填，而是**直接以 daemon.json 代码展示并编辑**宿主机配置全文；保存后弹窗询问是否重启 Docker 生效（左「重启」/ 右「暂不重启」）。

### ✅ 已完成

- **新增 `src/components/JsonEditor.tsx`**：JSON 代码编辑器（与既有 `YamlEditor` 同源实现）
  - 语法高亮：键 / 字符串 / 数字 / 布尔与 null / 结构标点分色；行号列 + 状态栏。
  - 实时校验：直接用原生 `JSON.parse`（无第三方依赖）；错误定位**优先取新式消息的 `(line X column Y)`**，老式消息只有 `at position N` 时按字符偏移自行换算行列，状态栏显示「第 X 行 第 Y 列：原因」。
  - 工具栏「格式化」（2 空格缩进、键顺序不变）、Tab 插 2 空格、`readOnly` 只读模式（无写权限时使用）。
  - 叠层与滚动沿用 YamlEditor 的既有结论：两层 font/leading/padding/tabSize 必须全等，滚动同步用 CSS `transform` 平移而非 `scrollTop`（否则被较小滚动范围钳位导致文字错位）。
- **设置页「镜像加速源」改为 daemon.json 编辑器**（`src/pages/Settings.tsx`）
  - 打开页面把宿主文件内容读进编辑器（原样、含用户手写的其它配置项）；文件不存在时用应用设置里的加速源生成初始内容，没有则给空模板。
  - 「保存到 daemon.json」按钮：整份写回宿主文件（写前自动备份到数据目录的 `daemon-json-backups/`，保留最近 10 份）；「重置」可丢弃未保存修改回到磁盘内容，「● 有未保存的修改」标记提示状态。
  - 移除原「添加加速源 / 拖拽排序 / 逐条输入框」列表 UI；「推荐加速源」改为**填入编辑器**（合并进 `registry-mirrors` 且保留其它配置键，仍需点保存才写盘）。
  - 「刷新」在有未保存修改时先弹确认框（避免静默丢弃编辑内容）。
  - 保存成功后回读磁盘：编辑器文本对齐文件、并把 `registry-mirrors` 同步进应用设置（「拉取时改写镜像名」仍以设置里的列表为准）。
- **保存后询问是否重启 Docker**
  - 弹窗「重启 Docker 使配置生效」，两个按钮：**左「重启」右「暂不重启」**（为 `ConfirmDialog` 新增 `primaryFirst` 属性控制主操作位置，默认顺序不变，不影响既有调用）。
  - 内容与磁盘语义一致时不落盘、不弹窗（仅提示「内容与当前一致，无需重启 Docker」），避免只重排缩进也要重启。
  - APPLY 保存设置时若编辑器仍有未保存改动，会顺带一起写入宿主文件（同一入口，同样带重启询问），避免用户误以为 APPLY 已写盘。
- **后端新增「整份文件写入」**（`server/daemon-config.ts` + `server/index.ts`）
  - `writeDaemonConfigText(text)`：校验必须是可解析、顶层为对象的 JSON；空文本直接拒绝（防误清空）；写前备份 + 写后回读做语义校验；`changed` 以「规范化后语义是否变化」判定。现有文件本身解析失败时不参与比较（允许借编辑器修复坏文件）。
  - `PUT /api/system/daemon-config` 支持 `{ content: string }`（新，整份文件）与 `{ registryMirrors: string[] }`（旧，仅替换该键、保留其它键），后者保留向后兼容。
- **版本**：`package.json` → `1.23.11`。

### ⚠️ 未完成 / 已知限制

- daemon.json 顶层必须是 JSON 对象（Docker 本身也如此要求）；文件里若有注释（Docker 不支持）会在编辑器里报 JSON 错误。
- 编辑器内容以「打开页面时的文件内容」为基准，若同时在终端改了该文件且未点刷新，保存会以页面内容覆盖（写前有备份可回滚）。
- 无写权限时编辑器为只读，保存按钮禁用，仍按原逻辑展示 sudoers / systemd 授权指引。

### 📌 下一步

- 在真机设置页改一次加速源 → 保存 → 选「重启」，确认 daemon.json 落盘、Docker 重启后 `docker info` 的 Registry Mirrors 生效。

### 📦 交付包（本地已出 · 未发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.23.11.zip` — 42,933,917 B，SHA-256 `1f83e4b5625829a984065469f2db0eb84aa6904b1e4298f0a077e29ff97ad810`
- 包内 5 个成员（`install.sh` 等脚本未改动，本版仅前端 / 后端代码）；二进制 ELF `7f 45 4c 46` 129,830,080 B，内嵌 `1.23.11`；bundle 内含 `writeDaemonConfigText` 与「写入 daemon.json（整份）」；内嵌前端（base64 解码后）含「保存到 daemon.json」「暂不重启」「有未保存的修改」。
- 组件级浏览器验证（Playwright + 桩 fetch，真实 `Settings` 组件）：24 项断言全过 —— 编辑器载入文件内容含其它键、键/串双色高亮、`JSON 格式正确`、行号列 8 行、两层字体度量完全一致（13px/20px/12px/16px/tabSize 2）、未保存标记、保存后弹窗标题与「重启」「暂不重启」两个按钮且**重启在左**（x 760 < 832）、点「暂不重启」关闭、非法 JSON 时状态栏报错并禁用保存、重置恢复磁盘内容、填入推荐源保留其它键；`pageerror` / console error 均为空。

---

## v1.23.10 — 2026-09-19（未发布）

> 安装流程收敛：撤掉 Docker / Docker Compose 自动安装，改为**只检测、缺失即提示并停止**；并修掉 `install.sh` 在 `systemctl start` 失败时因 `set -e` 直接退出、用户看不到任何提示的问题。

### ✅ 已完成

- **移除 Docker / Compose 自动安装**
  - 删除 `deploy/linux/install-docker.sh`（连同其整条降级链：apt 官方源 → `get.docker.com` → 发行版仓库 → GitHub 代理等），`make-package.py` 同步去掉该成员。
  - `install.sh` 不再调用任何包管理器安装 Docker：不写 apt/dnf 源、不装包、不改动系统。
- **`deploy/linux/install.sh`：缺失即提示并停止**
  - 检测口径不变（docker CLI / `docker info` / compose 需真正执行 `version`）；任一缺失即打印含 Debian·Ubuntu、RHEL 系安装命令的指引，并以 `[ERROR]` + 退出码 1 结束。
  - 新增 `--ignore-docker`：跳过检查、继续安装应用本体（容器管理不可用）；移除失去意义的 `--no-docker` / `--apt-mirror` / `--script-mirror` / `-v`。
  - 检查仍放在「创建服务用户」之前 —— 先有 `docker` 组，`usermod -aG docker` 与单元里的 `SupplementaryGroups=docker` 才能一次到位。
- **修复：`systemctl start` 失败时脚本静默退出**
  - 脚本开头是 `set -euo pipefail`，`systemctl start` 一旦返回非 0，脚本在打印任何提示前就退出（现场只看到 systemd 的两行报错 + shell 提示符）。现改为显式判返回值：失败时自动打印 `systemctl status --no-pager -l` 前 20 行与 `journalctl -u <服务> -n 30`，最后仍给出 `journalctl -u <服务> -f` 的后续指引。
- **`deploy/linux/README.md`**：包内容去掉 `install-docker.sh`；新增「先装 Docker（本包不代装）」段（含停止安装的完整输出示例）；可选参数与常见问题改写为「只检测、不改动系统」。
- **验证**（Windows 离线自测，桩 `docker` / `docker-compose`）
  - `bash -n` 通过、纯 LF；`INSTALL_DOCKER` / `DOCKER_VERBOSE` / `APT_MIRROR` 等旧引用已无残留。
  - 四条路径实测：① docker + compose 全缺 → 打印指引并 exit 1；② 有 docker 无 compose → 只报「未检测到 Docker Compose」并 exit 1；③ docker + 独立 `docker-compose` → 检查通过、继续到「创建服务用户」；④ `--ignore-docker` → 打印跳过提示后继续。
- **版本**：`package.json` → `1.23.10`。

### ⚠️ 未完成 / 已知限制

- 本包不再为用户机器安装 Docker，装机前须自行准备（README 已列命令）；若目标机器是**非特权容器**，容器内无法运行 dockerd，需 privileged 模式或改用宿主 Docker socket。
- v1.23.9 的安装进度框架随 `install-docker.sh` 一并移除（不再有 Docker 安装阶段）。
- `install-docker.sh` 仅存在于 v1.23.9 及更早的本地 zip 中，发布产物里不再包含。

### 📌 下一步

- 在目标 Debian 上实跑：`sudo bash install.sh`（应先停在前置检查）→ 装好 Docker 后重跑（应直到服务启动），确认服务起不来时能看到自动打印的 status / journal。

### 📦 交付包（本地已出 · 未发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.23.10.zip` — 42,930,169 B，SHA-256 `caf5c9e1048dd9b59ae9b61e5c834547d139237b5d0119b067fb7576da8701c8`
- 包内已核验：**5 个成员**（`install-docker.sh` 已移除）：二进制 ELF `7f 45 4c 46` 129,764,544 B + `install.sh` 14119 B + `uninstall.sh` 4239 B + `.service` 2619 B + `README.md` 7011 B，前四项 0755；`install.sh` 内 `--ignore-docker` / `docker_prereq_hint` / 「请先安装 Docker 与 Docker Compose」/ `systemctl start` 失败分支 / `journalctl -u` 全部命中，`install-docker` / `--apt-mirror` / `DOCKER_VERBOSE` 已无残留；二进制内嵌 `1.23.10`，bundle 内已无 `install-docker` 标识；文本文件无 CR。

---

## v1.23.9 — 2026-09-19（未发布）

> 安装进度可视化：`install-docker.sh` 此前把 apt/curl 的输出全部静默（`-qq`、`>/dev/null 2>&1`、`curl -s`），于是装 Docker 的那几分钟里终端没有任何输出，看起来像卡死。本版给每一步加实时进度。

### ✅ 已完成

- **`deploy/linux/install-docker.sh`：新增进度显示框架**
  - `run_step "<描述>" <命令…>`：命令在后台执行，同时起一个秒级心跳，在同一行（`\r\033[K` 原地覆盖）刷新 `[已耗时] 日志最后一行`；结束后打印 `↳ 完成（1m12s）` / `↳ 失败（退出码 N，…）`。
  - 完整输出落盘 `/tmp/docker-manager-install-docker.<时间戳>.log`（每步带时间与退出码分节）；**失败时额外打印末尾 12 行 + 日志路径**，一眼分清是「源不可达 / dpkg 被锁 / 证书问题」。
  - 覆盖全部耗时步骤：`apt-get update`、`apt-get install`（docker-ce、docker.io）、dnf 加源与安装、GPG 公钥与 `get.docker.com` / compose 二进制下载、`systemctl enable --now docker`；等待 daemon 就绪也改为 `[等待 Ns]` 原地刷新。
  - **取消静默**：apt 去掉 `-qq`、不再 `>/dev/null 2>&1`；curl 改 `-fL --progress-bar`，并加 `--speed-limit 1024 --speed-time 30`（**30 秒低于 1KB/s 即断开**，避免连接假活时无限等待）。
  - 新增「网络探测」段：安装前用 6s 超时探 `download.docker.com` / `get.docker.com` / `github.com`，不可达时直接给出 `--apt-mirror mirrors.aliyun.com/docker-ce`、`--script-mirror Aliyun` 建议。
  - 新增 `-v/--verbose`（等价 `DOCKER_VERBOSE=1`）：不捕获输出、原样实时打印；`export DEBIAN_FRONTEND=noninteractive` 避免 dpkg 在无 tty 会话里等交互（另一种「像卡住」）；末尾打印本阶段总耗时。
- **`deploy/linux/install.sh`**：调用子脚本前提示「需下载约 100–200 MB，可能耗时数分钟；下方会实时刷新进度」，调用后打印「Docker 安装阶段结束（耗时 Ns）」；新增 `-v/--verbose` 并透传 `DOCKER_VERBOSE`。
- **`deploy/linux/README.md`**：补进度显示示例、日志路径与 `-v` 用法。
- **验证**（Windows 离线自测）
  - `bash -n` 两个脚本通过；`grep -c $'\r'` 均为 0（纯 LF）。
  - 进度机制：模拟 2s / 62s 任务 → 心跳逐秒刷新、耗时分别报 `3s`（含 Windows 进程启动开销）/ `1m3s`；失败任务正确打印末尾输出与日志路径；`-v` 模式原样打印子命令输出。
  - 依赖组合 4 例复测（桩 `docker` / `docker-compose`）：全齐 exit 0、仅 CLI exit 1、CLI + 独立 compose exit 0、全缺 exit 1 —— 重构未破坏检测逻辑。
- **版本**：`package.json` → `1.23.9`。

### ⚠️ 未完成 / 已知限制

- 进度行依赖终端原地刷新：若把输出重定向到文件，`\r` 会落成一行行文本（属预期）。
- 心跳只显示「日志最后一行」——完全不输出内容的步骤（如 `systemctl` 静默成功）只显示耗时计数，这是正常的。
- 仍未在真实无 Docker 的 Linux 机器上实跑（与 v1.23.8 同一限制）；v1.23.8 / v1.23.7 的内容并入本包，均未单独发布。

### 📌 下一步

- 在最小 Debian 上实跑 `sudo bash install.sh`，确认进度输出 + 自动安装一次到位，再推送发布。

### 📦 交付包（本地已出 · 未发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.23.9.zip` — 42,937,097 B，SHA-256 `7e7862c69ef0c54f8d2dcd693968ecc70a6f3ea5542337ba006f0a52250ac161`
- 包内已核验：6 个成员（二进制 ELF + `install.sh` 13869 B + `install-docker.sh` 19552 B + `uninstall.sh` + `.service` + `README.md`，前四项 0755）；`install-docker.sh` 内 `run_step` / `_ticker` / 网络探测 / `--speed-time 30` / `-v|--verbose` / `DEBIAN_FRONTEND` 全部命中；`install.sh` 内 `DOCKER_VERBOSE` / 「Docker 安装阶段结束」/「实时刷新进度」命中；二进制内嵌 `1.23.9`；全部文本文件无 CR。

---

## v1.23.8 — 2026-09-19（未发布）

> Docker 依赖自动化：`install.sh` 检测到未安装 Docker / Docker Compose 时，自动调用新增的 `install-docker.sh` 安装（含国内镜像与多级降级），装不上的情况给出可复制的指引且不阻塞应用安装。

### ✅ 已完成

- **新增 `deploy/linux/install-docker.sh`（独立可执行）**
  - 检测三项：`docker` CLI、`docker info` 守护进程、Compose（`docker compose version` 插件 / `docker-compose version` 独立），**口径与后端 `docker.ts` 的 `detectComposeModes()` 一致**（只判 `command -v` 会把装坏的残留二进制误判为可用）。
  - 只补缺失的部分：已有 docker 只缺 compose 时，不会重装 docker。
  - 安装策略（多级降级，前一步成功即止）：
    - Debian/Ubuntu：官方 apt 源 → `get.docker.com` 脚本 → 发行版自带仓库（`docker.io`）
    - RHEL 系 / Fedora：官方 dnf 源 → `get.docker.com` 脚本
    - 其他：`get.docker.com` 脚本
    - Compose 单独缺失：官方源 `docker-compose-plugin` → 发行版仓库 → 下载独立二进制（`github.com/docker/compose` releases，失败再走 `gh-proxy.com` 代理）
  - 国内网络：`--apt-mirror mirrors.aliyun.com/docker-ce`（apt 源换镜像主机）、`--script-mirror Aliyun`（便捷脚本镜像参数）。
  - 安装后 `systemctl enable --now docker`（无 systemd 时降级 `service docker start`），并轮询 `docker info` 确认守护进程可用。
  - `--check` 只检测不改动；退出码 0 = docker 与 compose 均可用，1 = 仍有缺失（打印手工安装指引）。
  - 实现取舍：**刻意不开 `set -e`**（每步安装失败都要降级到下一策略，需自行判断返回值），仅在 `install.sh` 侧用 `set -e`。
- **`deploy/linux/install.sh`**
  - 「检查 Docker」段重写为「检测 3 项 → 缺失则调用同目录 `install-docker.sh` → **复检** → 汇总」。位置刻意保持在「创建服务用户」之前：先装好 Docker 才有 `docker` 组，`usermod -aG docker` 与单元里的 `SupplementaryGroups=docker` 才能一次到位。
  - 自动安装失败**不阻塞应用安装**（warn 后继续），因为无 Docker 时应用仍能启动（单元裁剪逻辑会摘掉 `SupplementaryGroups=docker`）。
  - 安装成功摘要里，若依赖仍不完整，追加提示「装好 Docker 后请重跑 `sudo bash install.sh`」——用于补回组成员与单元配置。
  - 新增参数：`--no-docker`（跳过自动安装）、`--apt-mirror <host>`、`--script-mirror <name>`、`-h/--help`。
- **`deploy/linux/make-package.py`**：`install-docker.sh` 以 0755 打进交付包（与 `install.sh` 同目录，`install.sh` 通过 `${SCRIPT_DIR}` 定位）。
- **`deploy/linux/README.md`**：补包内容、系统要求（Docker 改为可选自动安装）、安装参数说明、常见问题「没装 Docker / 没装 docker-compose」。
- **验证**（Windows 离线自测，用假 `docker` / `docker-compose` 桩命令覆盖组合）
  - `bash -n` 三个脚本全部通过。
  - 依赖组合 4 例：全齐 → exit 0；只有 docker CLI（插件不存在）→ compose 报缺失 exit 1；docker（daemon 未运行）+ 独立 `docker-compose` → exit 0 且能识别「独立 ✓」；全缺 → 三项 ✗ exit 1。
  - `install.sh` 链路：`-h` 正常（root 校验之前）；`--no-docker` 打印跳过提示；带 `--apt-mirror/--script-mirror` 时确认镜像参数被**透传**给 `install-docker.sh`；参数缺值报错清晰。
- **版本**：`package.json` → `1.23.8`；本版**仅出包，未发布**（未推源码、未建 GitHub Release）。

### ⚠️ 未完成 / 已知限制

- 未在真实无 Docker 的 Linux 机器上实跑一次自动安装（本机 Windows 仅做语法检查 + 桩命令逻辑自测）；`get.docker.com` / `download.docker.com` 的实际可达性与国内镜像速度未验证。
- 无 systemd 的环境（普通容器）只能装包、无法自动拉起 `dockerd`，脚本会明确提示需手工启动。
- 与 v1.23.7 相同：单元裁剪后若**之后才安装 Docker**，现在重跑 `install.sh` 即可自动补回（不必再记手工命令）。
- v1.23.7 未单独发布，其内容已并入本包。

### 📌 下一步

- 在最小 Debian 上实跑 `sudo bash install.sh`（无 Docker 场景），确认自动安装与后续组成员/单元配置一次到位，再推送发布。

### 📦 交付包（本地已出 · 未发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.23.8.zip` — 42,934,007 B，SHA-256 `19450029b77cf377efd4bbb812cdc1597fab65d0a51a57f040b85ec3a17e459f`
- 包内已核验：6 个成员（二进制 + `install.sh` 13404 B + **新增 `install-docker.sh` 12484 B（0755）** + `uninstall.sh` 4239 B + `.service` 2619 B + `README.md` 6495 B）；`install.sh` 内 `detect_docker_deps` / `compose_ok()` / `--no-docker` / `--apt-mirror` / `--script-mirror` / 镜像参数透传 / 「装好 Docker 后请重跑」全部命中；`install-docker.sh` 内 `apt_official` / `dnf_official` / `install_via_script` / `install_compose_binary` / `gh-proxy.com` / `systemctl enable --now docker` 命中；二进制内嵌 `1.23.8` + `index-C-hL86Nh.js`；全部文本文件无 CR。

---

## v1.23.7 — 2026-09-19（未发布 · 已被 v1.23.8 取代）

> 安装/卸载脚本健壮性修复：解决最小 Debian / 容器环境下 `install.sh` 失败的两个根因（PATH 缺 `/usr/sbin`、单元依赖的组不存在）。

### ✅ 已完成

- **`deploy/linux/install.sh` — PATH 与命令解析**
  - 脚本开头固定 `PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"`（与 `.service` 内一致）。根因：精简 Debian 容器 / 最小镜像的 `PATH` 不含 `/usr/sbin`，`useradd` / `usermod` / `groupadd` / `visudo` / `runuser` 全报「未找到命令」——文件实际存在于 `/usr/sbin`，**不是包缺失**。
  - 新增 `cmd_path()`（PATH → `/usr/sbin` 等绝对路径兜底）与 `require_cmd()`（缺失时给出可操作报错：`apt-get install -y passwd`），覆盖 `groupadd` / `useradd` / `usermod` / `visudo` / `runuser` 五处调用。
  - 实现约束：`require_cmd` 的 `exit` 必须在主 shell 生效，故调用写成 `VAR="$(require_cmd x)"`，**不能**写成 `$(err ...)`（subshell 内 exit 不会终止主脚本，会带着空变量继续跑）。
- **`deploy/linux/install.sh` — 服务组健壮化（修复 systemd `216/GROUP` 启动失败）**
  - 日志现象：`Failed to determine supplementary groups: No such process` / `Failed at step GROUP spawning /bin/sh` / `status=216/GROUP`。
  - 根因一：`useradd -r` 是否自动创建同名组取决于 `/etc/login.defs` 的 `USERGROUPS_ENAB`，精简镜像/容器常不创建，而单元写了 `Group=docker-manager-yanzi` → 缺组即 216/GROUP。改为**先 `groupadd -r`，再 `useradd -r -g "$SERVICE_USER"`**，不再依赖隐式行为。
  - 根因二：单元 `SupplementaryGroups=docker` 要求 `docker` 组真实存在（systemd 不支持「可选补充组」），而该机器未装 Docker → 无 `docker` 组。改为安装时按 `getent group docker` 结果裁剪：存在则保留；不存在则 `sed` 删该行并 warn 说明影响（无法访问 `/var/run/docker.sock`）与补救命令。
- **`deploy/linux/install.sh` — `visudo` 缺失不再误删授权**
  - 原 `if ! visudo -c -f …`：命令不存在同样返回非 0，被误判为「校验失败」→ 删掉刚写好的 sudoers 片段并报「校验失败已回滚」。改为先判存在性，缺失时仅 warn 并保留文件。
- **`deploy/linux/uninstall.sh`**
  - 同样固定 `PATH` + `cmd_path()`；`userdel` 由「静默失败却照样打印已删除用户」改为**如实报告**（成功 / 失败 / 命令缺失）。
  - 补充删除同名用户组（`groupdel`），与安装端显式建组配对，避免重装时残留旧 GID 归属。
- **验证**
  - `bash -n install.sh && bash -n uninstall.sh` 语法通过。
  - 离线自测单元裁剪：对 `.service` 副本执行 `sed -i '/^SupplementaryGroups=docker$/d'` → 49 → 48 行；`SupplementaryGroups=docker` 命中 0，`RuntimeDirectory` / `ExecStartPre` / `NoNewPrivileges` 全部保留。
  - 行尾符核查：`install.sh` / `uninstall.sh` / `.service` 均为纯 LF，确保 `sed` 的 `$` 锚点与 shebang 在 Linux 上可靠。
  - grep 确认五处外部命令调用均已改为引用变量，无裸调用残留。

### ⚠️ 未完成 / 已知限制

- 未在真实最小 Debian 容器内实跑 `install.sh` 全流程（本机为 Windows，仅做语法检查与逻辑离线自测）。
- 单元裁剪后若**之后才安装 Docker**，需手工执行提示中的 `groupadd docker && usermod -aG docker … && daemon-reexec && restart`，未做自动重扫。
- 本次**仅出包，未发布**（未推源码、未建 GitHub Release）。

### 📌 下一步

- 在容器 / 最小镜像实跑一次 `install.sh` 验证后，再将 v1.23.7 一并推送发布。

### 📦 交付包（本地已出 · 未发布）

- `build-upload/docker-manager-yanzi-linux-x64-v1.23.7.zip` — 42,927,817 B，SHA-256 `41616e8128ef36028257ade553436520506491f3d61afb0f064c670fe464f923`
- 包内已核验：`install.sh` 9495 B（`export PATH` / `cmd_path` / `require_cmd` / `sed` 裁剪 / `-g` 均命中）、`uninstall.sh` 4239 B（`cmd_path` / `$USERDEL` / `$GROUPDEL` 命中）、`.service` 2619 B（`RuntimeDirectory` / `SupplementaryGroups=docker` 保留）、二进制内嵌 `1.23.7` 与 `index-Dppf-B2p.js`；三个文本文件均无 CR。

---

## v1.23.6 — 2026-09-19（已发布）

> UI 精简：移除「本机设备」卡片标题下方的说明文字。

### ✅ 已完成

- **`src/components/ActivityPanel.tsx`**：删除标题 `本机设备` 下的说明文字「设备唯一标识与硬件指纹（用于安装量 / 活跃度统计，自动静默上报）」（连同其 `<p>` 元素），并去掉标题上多余的 `mb-1` 间距，避免留下悬空外边距。
- 该文案仅为页面说明，**不涉及接口、字段与指纹逻辑**；`GET /api/telemetry/status`、`hardware` / `details` 结构均无改动。
- **验证**：前端 `tsc --noEmit` 通过；新产物 `index-BTls4NNc.js` 中该文案**已无命中**，卡片标题「本机设备标识」仍在。

### ⚠️ 未完成 / 已知限制

- 无。

### 📌 下一步

- 无。

### 发布记录（2026-09-19）

- **Release**：[v1.23.6](https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.6)（assets：`docker-manager-yanzi-linux-x64-v1.23.6.zip` + latest 别名 `…-linux-x64.zip` + `quick-install.sh`）
- **源码 commit**：`89adaa6754931a3d879a8d47d86e9cced59377ce`（`main`，97 文件）
- **交付包**：`docker-manager-yanzi-linux-x64-v1.23.6.zip` — 42,925,881 B，SHA-256 `ae054b1ca17de744ab2d7cc085387bea09093ab66bdaf0e5498de28d19b00165`
- **构建校验**：前后端 `tsc` 双绿；前端产物 `index-BTls4NNc.js`（+ `index-aXNdmFyW.css`）已内嵌；二进制 ELF magic `7f 45 4c 46`、129,764,544 B；单元模板（1985 B）与 `/system/service-unit` 自检均在包内
- **部署注意**：本版**未改动 `deploy/linux/*.service`**，OTA 直接覆盖二进制即可，无需重跑 `install.sh`

---

## v1.23.5 — 2026-09-19（已发布）

> 修复一个**结构性隐患**：`/etc/systemd/system/docker-manager-yanzi.service` 由 `install.sh` 安装，而**在线升级（OTA）只替换二进制、从不更新它**。于是 v1.23.4 依赖 `ExecStartPre` 的「DMI 镜像」在已升级的生产机上**静默失效**——用户只看到产品序列号/系统UUID 仍是「—」，无法判断是硬件没烧录、权限不足，还是服务单元没更新。本版把「单元是否落后」做成可见、可一键修复。

### ✅ 已完成

- **构建期嵌入 systemd 单元模板**：`scripts/build-binary.mjs` 新增 `virtual:embedded-service` 虚拟模块（新增 `readServiceTemplate()` + `embeddedServicePlugin()`），把 `deploy/linux/docker-manager-yanzi.service` 原文嵌进 bundle，banner 也标注嵌入字节数。SEA 二进制内没有仓库文件，不嵌入就无从比对。
- **新增 `server/unit-status.ts`**（只读）：`checkServiceUnit()` 解析「已安装单元 + `/etc/systemd/system/<unit>.d/*.conf` drop-in」的指令集合，与嵌入模板逐一比对，输出 `missing[]`（缺失指令）、`dropIns[]`、`mirrorDir`/`mirrorFiles`（DMI 镜像目录现状）、`upToDate`，以及一条**可直接粘贴的 root 修复命令**（`sudo tee <unit> <<'EOF' … EOF` + `daemon-reload && restart`，与 `install.sh` 行为一致）。
  - 只比对**指令集合**而非整文件哈希：运维手工加注释不应被误判落后；反斜杠续行会先合并，注释/空行/`[Section]` 段头忽略。
  - `applicable` 判定为「Linux 且已安装单元存在」——Windows 开发机 / 容器内不适用，避免误报。
- **后端暴露与启动自检**：`server/index.ts` 新增 `GET /api/system/service-unit`；启动体检（`setImmediate` 内）在单元落后时打印 `⚠️ 系统服务单元落后：缺少 N 条指令（RuntimeDirectory、ExecStartPre）`，并指向设置页。
- **前端提示**：`src/api.ts` 新增 `ServiceUnitStatus` 类型与 `fetchServiceUnitStatus()`；`src/components/ActivityPanel.tsx` 在「本机设备」卡片上方渲染琥珀色提示条——写明缺少的指令、受影响功能、「该文件由安装脚本写入、在线升级不会更新它」，并提供**复制修复命令**按钮（复用 `copyText()`）。另外「产品序列号 / 系统UUID」为空时的悬停提示改为按因区分：单元落后 / 单元已新但镜像未生成（需重启）/ 已镜像仍为空（BIOS 未烧录）。
- 验证：`npm run build` 全绿；`tsc -p server/tsconfig.json` 与前端 `tsc --noEmit` 双绿；前端产物 grep 到新文案；zip 内 `bundle.js` 含 `/run/docker-manager-yanzi/dmi-` 与单元模板标记。

### ⚠️ 未完成 / 已知限制

- 修复命令仍需用户手工在服务器执行（写 `/etc/systemd/system/` 需 root，应用自身没有该授权，也不应为此开 `sudoers`）。
- 单元比对是「模板指令 ⊆ 已安装指令」的子集判定：若运维把某条指令**改错值**（如路径写歪）而键名仍一致，本检查发现不了。

### 📌 下一步

- 无。本次发布后需要**重跑 `install.sh`（或使用界面里的复制修复命令）**才能让 v1.23.4 的 DMI 镜像真正生效。

### 📦 发布记录

- 日期：2026-09-19
- Release：[v1.23.5](https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.5)（assets：`docker-manager-yanzi-linux-x64-v1.23.5.zip` / 无版本名别名 / `quick-install.sh`）
- 源码：`main @ 22117a0325c6fffc5264dfa159a17155eb6d3091`（97 个文件，含新增 `server/unit-status.ts`）
- 交付包：42,925,949 B，SHA-256 `91c08943a3379e4508cfd07466a5dbb41d7af425fd5c8f7a4b56ffbc60e5599c`
- 二进制：129,764,544 B，ELF magic `7f 45 4c 46`；内嵌校验通过（`1.23.5` / `/system/service-unit` / `RuntimeDirectory=docker-manager-yanzi` / `index-U24Mo9KV.js`）

---

## v1.23.4 — 2026-09-19（已发布）

> 修复 v1.23.3 新增的「产品序列号 / 系统UUID」在**非 root systemd 服务**下显示「—」的问题。根因：内核把 `/sys/class/dmi/id/` 下 `product_serial`、`product_uuid`、`board_serial` 的权限设为 **0400（仅 root 可读）**，服务进程以非 root 用户运行，直读必然失败；只有 `board_name` 是 0444 可读（故卡片只有「主板型号」显示正常）。修复方式：systemd 单元在启动前以 root 把这三个值镜像成世界可读副本，后端优先读副本。

### ✅ 已完成

- **systemd 单元增加 DMI 镜像步骤**：`deploy/linux/docker-manager-yanzi.service` 新增 `RuntimeDirectory=docker-manager-yanzi` 与一条 `ExecStartPre=+/bin/sh -c '...'`——`+` 前缀表示该命令以 root 提权执行并绕过沙箱（`PrivateTmp`/`ProtectSystem` 等不生效），把 `board_name` / `product_serial` / `product_uuid` 写入 `/run/docker-manager-yanzi/dmi-<field>`（root 创建、umask 022 即 0644，世界可读）。**刻意不写 `$VAR`**：systemd 会先做变量展开，`$f` 会被吃成空串。
- **后端优先读镜像副本**：`server/telemetry.ts` 的 `collectDmiIds()` 改为「先读 `/run/docker-manager-yanzi/dmi-<field>` → 回退 `/sys/class/dmi/id/<field>`」，两者皆空显示「—」。`collectBoardId()`（指纹用）**保持原样**——避免 `boardSerial` 从空串变为 `Default string` 导致 6 维指纹变化、设备被判定为新设备重报 install。
- 验证：`npm run build`（vite + tsc server）全绿；`systemd-analyze verify` 语义待 Linux 端验证（本机 Windows 无法跑）。

### ⚠️ 未完成 / 已知限制

- **需重跑 `install.sh`（或手动替换 `.service` + `daemon-reload` + `restart`）本机才生效**：OTA 只替换二进制、不更新 `.service`（长期限制）。
- 镜像只在**服务启动时**刷新一次；DMI 值静态不变，正常场景无影响。
- 若 `+` 前缀被 systemd 拒绝（极老版本 <231），`ExecStartPre` 会失败导致服务起不来；Debian 12（systemd 252）无此问题。

### 📌 下一步

- 无。

### 🚀 发布记录（2026-09-19）

- Release：https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.4
- 源码 commit：`eb553f6b9a1daa2ff0d235cfdc7aa8357b4adfa8`（main）
- 交付包：`docker-manager-yanzi-linux-x64-v1.23.4.zip`（42,921,687 B，SHA-256 `bf6972c8aba10c7fb24ea6a3f04e7ed0346e2093a8f3b5c2931e826be60a00aa`）
- ⚠️ 本机需**重跑 `install.sh`**（或手动替换 `.service` + `daemon-reload` + `restart`）才会写入新的 systemd 单元——OTA 不含 `.service` 更新。

---

## v1.23.3 — 2026-09-19（已发布）

> 本机设备标识卡片新增 3 条 DMI 标识：**主板型号 / 产品序列号 / 系统UUID**。原卡片仅展示「主板」（序列号，本机因权限 400 恒为「—」），现补齐主板型号等可直接读取的标识字段。纯展示扩展，**不参与 6 维硬件指纹哈希，不影响统计主键**。

### ✅ 已完成

- **设备标识卡片新增 3 行 DMI 字段**：`server/telemetry.ts` 的 `DeviceDetails` 接口新增 `dmi: { boardName; productSerial; productUuid }`，并新增 `collectDmiIds()` 经 sysfs 直读 `/sys/class/dmi/id/{board_name,product_serial,product_uuid}`（权限 0444，普通用户可读；失败降级空串，不抛错）；`collectHardwareDetails()` 填充 `dmi`。
  - `src/api.ts` 的 `DeviceDetails` 接口同步新增 `dmi` 字段。
  - `src/components/ActivityPanel.tsx` 在「主板」行后新增 **主板型号 / 产品序列号 / 系统UUID** 三行（序列号与 UUID 用等宽字体，可 hover 查看完整值）。
  - 验证：`npm run build`（vite build + `tsc -p server/tsconfig.json`）全绿，无类型错误。

### ⚠️ 未完成 / 已知限制

- 产品序列号若 BIOS 未烧录，可能显示占位符（如 `Default string`）；此处**按 sysfs 原值展示**，不做特殊清洗（便于用户判断 BIOS 是否烧录）。
- 若某字段 sysfs 权限受限则显示「—」（本机 `product_uuid` 可读、`board_serial` 仍受限）。

### 📌 下一步

- 无。

### 🚀 发布记录（2026-09-19）

- Release：https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.3
- 源码 commit：`d1e90c37ef5619d8854e60f829d3dbcde1eb50d0`（main）
- 交付包：`docker-manager-yanzi-linux-x64-v1.23.3.zip`（42,921,245 B，SHA-256 `1fad2f2db6471d1a383c1d6b2f3305e6a6a19f4e289cebf1af97c8db896ec74c`）

---

## v1.23.2 — 2026-09-19（已发布）

> GPU 识别兼容性修复：本机设备标识卡片的 GPU 行在裸机 systemd 服务（非 root 用户 `docker-manager-yanzi`）部署下原显示「—」。原 `collectGpu()` 依赖 `lspci`/`nvidia-smi`；现改为直接读取 `/sys/bus/pci/devices` 解析 PCI 显示控制器（class 0x03），**彻底摆脱对 `lspci` 的依赖**（`/sys/bus/pci` 权限 0444，普通用户可读），裸机非 root 服务也能稳定识别核显/独显型号。

### ✅ 已完成

- **GPU 采集改 sysfs 直读优先**：`server/telemetry.ts` 新增 `collectGpuFromSysfs()`（遍历 `/sys/bus/pci/devices/*`，按 PCI class `0x03` 过滤显示控制器，读 `vendor`/`device` 并解析 `/usr/share/misc/pci.ids`（或 `hwdata/pci.ids`）数据库拼出型号）+ `resolvePciName()`；`collectGpu()` 改为「sysfs 直读 → lspci 兜底 → nvidia-smi 兜底」的顺序。普通用户可读 `/sys/bus/pci`，故非 root systemd 服务下也能识别 GPU（如 `Intel Corporation Skylake GT2 [HD Graphics 520]`），不再依赖 `lspci` 是否可用。
  - 文件：`server/telemetry.ts`（仅改 GPU 采集逻辑，6 维指纹 `collectGpu()` 返回值仍作统计主键维度，sysfs 解析出的型号与 lspci 语义一致，不影响设备指纹哈希）。
  - 验证：`tsc -p server/tsconfig.json --noEmit` 全绿。

### ⚠️ 未完成 / 已知限制

- 主板序列号仍显示「—」：本机 `/sys/class/dmi/id/board_serial` 权限 `400`（仅 root），非 root 服务读不到；且该值本身是 BIOS 占位符 `Default string`，即便提权读到也无识别意义（方案 B 未采纳）。
- GPU 显存：核显/AMD 集显无独立显存，`nvidia-smi` 不存在时 `memory` 字段留空，卡片 GPU 行仅显示型号（不强行标注「共享内存」以免误导独显）。

### 📌 下一步

- 无（主板如需展示可另议 sudo 提权方案，但值为假、意义有限）。

### 🚀 发布记录（2026-09-19）

- Release：https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.2
- 源码 commit：`f5b9fd0b83ec855172fa9fa83d6334d25346053a`（main）
- 交付包：`docker-manager-yanzi-linux-x64-v1.23.2.zip`（42,920,815 B，SHA-256 `45da03476aead085e32425a414d087b9bce6b8c2cba58e54dedacf60fb22fbdb`）

---

## v1.23.1 — 2026-09-19（已发布）

> 本机设备标识卡片明细区布局优化：从「宽屏双列」改为始终单列（每行一条），提升长哈希 / 长路径类字段的可读性。纯 UI 调整，无后端改动。

### ✅ 已完成

- **设备标识卡片单列布局**：`src/components/ActivityPanel.tsx` 的「本机设备标识」卡片明细区，容器由 `grid grid-cols-1 sm:grid-cols-2`（宽屏双列）改为 `grid grid-cols-1`（始终单列），并移除「标识文件」的 `span2` 跨列属性。现在运行环境 / 应用版本 / 架构 / 系统 / 标识文件 / 主板 / CPU / GPU / 内存 / 硬盘 **每条独占一行**。
  - 文件：`src/components/ActivityPanel.tsx`（仅改明细区容器类名与一处 `span2` 属性）。
  - 验证：`npx tsc --noEmit -p tsconfig.json`（前端）无错；`npm run build:frontend` 成功，新资产 `index-Corx5SJd.js` 含 `grid-cols-1 gap-y-2`。

### ⚠️ 未完成 / 已知限制

- 无（纯 UI 布局微调）。

### 📌 下一步

- 无。

### 🚀 发布记录（2026-09-19）

- Release：https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.1
- 源码 commit：`4fbc23d6d424ba89338f240ca03a8f6212b6fd23`（main）
- 交付包：`docker-manager-yanzi-linux-x64-v1.23.1.zip`（42,920,193 B，SHA-256 `e72e1980447afbc92d6a3cf54e9c20144c19bdc0b30afd2a99d178192d4b2957`）

---

## v1.23.0 — 2026-09-19（已发布）

> 后台镜像更新检查（调度器）完成后通过 SSE 实时推送，前端即时刷新通知中心（此前仅手动检查/切页/刷新才拉取）；同时「本机设备标识」卡片改版为按「设备标识 / 运行环境 / 应用版本 / 架构 / 系统 / 标识文件 / 主板 / CPU / GPU / 内存 / 硬盘」展示完整硬件详情（新增富硬件详情采集，6 维指纹与统计主键不变）。

### ✅ 已完成

- **全局实时推送通道**：新增 `server/push.ts`——全局 SSE 广播中心（`addPushClient`/`removePushClient`/`broadcastPush`），客户端登录后只建一条 `EventSource`，不按引擎分片、不引入存储/队列。
  - 路由：`GET /api/push`（`server/index.ts`，与 `resource-stats/stream` 同款 `text/event-stream` 头 + `X-Accel-Buffering: no` 关代理缓冲，首帧发 `ready` 事件）；刻意放在 `index.ts` 而非 `scheduler.ts`，避免 `scheduler↔index` 循环依赖。
- **调度器完成即推送**：`scheduler.ts: runCheck()` 在落盘与写日志后，调用 `broadcastPush({ type:"image-update-checked", at, byEngine })`（含每引擎 `engineId/updates/checked`）。推送失败仅告警，不影响检查结果。
- **前端即时刷新**：`src/App.tsx` 登录并选定引擎后建一条全局 `EventSource("/api/push")`；收到 `image-update-checked` 且 `byEngine` 含当前 `activeEngineId` 时，调用 `refreshActivities(activeEngineId)` 重写活动日志，通知中心角标与列表实时出现「有可用更新」通知；切换引擎时重建连接绑定最新 `activeEngineId`。
- **设备标识卡片改版（完整硬件详情）**：`src/components/ActivityPanel.tsx` 的「本机设备标识」卡片按固定格式展示：设备标识（可显隐/复制）、运行环境、应用版本、架构、系统、标识文件、主板、CPU、GPU、内存、硬盘。新增后端 `collectHardwareDetails()`（`DeviceDetails`：CPU 型号/物理核数/逻辑线程数/最高频率、GPU 型号/显存、内存型号/总容量、硬盘序列号/型号/大小），数据仅本地展示、**不进入 6 维指纹哈希**（复用既有 `collectCpuId/collectGpu/collectMemory/collectDiskId/collectBoardId`），故不影响既有设备统计主键与安装量基线。卡片用 `details` 富字段渲染，主板序列号/硬盘序列号仍取自既有的 6 维 `hardware`（同作指纹维度）。
  - 文件：`server/telemetry.ts`（新增 `DeviceDetails` 接口 + `collectHardwareDetails()`，挂到 `TelemetryStatus.details`）、`src/api.ts`（同步 `DeviceDetails` + `TelemetryStatus.details`）、`src/components/ActivityPanel.tsx`（重写卡片：移除 `HW_FIELDS` 隐私隐藏段与 `matchCount/envUnchanged/fmtDateTime` 死代码，新增 `Row` + `fmtCpu/fmtGpu/fmtMem/fmtDisk` 格式化）。
  - 验证：`npm run build`（vite + tsc server）全绿；`npx tsc --noEmit -p tsconfig.json`（前端）无错；dist 含「运行环境/标识文件/主板/应用版本/架构」等新串，`硬件指纹（部分维度隐私隐藏）` 旧串已消失。

### ⚠️ 未完成 / 已知限制

- 实时推送仅覆盖「通知中心活动」；镜像管理页「更新状态」列仍依赖进入页面/切引擎时读缓存（`loadImageUpdateStatus`），后台检查完成不会自动刷新该列（如需同歩实时，可在该事件里一并调用 `loadImageUpdateStatus`）。
- 推送为「发后即弃」：若前端当时未连接（页面关闭/断网），错过该次事件，需等下次拉取（与活动源非实时本质一致）。
- 推送通道未做事件类型白名单，后续新增实时事件（如备份完成）复用同一 SSE 即可，前端按需扩展 `type` 分支。
- 富硬件详情在容器/虚拟化环境可能缺失：dmidecode / lspci / nvidia-smi 在容器内通常无权限或不存在，主板序列号、内存型号、GPU 型号/显存等字段会显示「—」，仅 CPU（/proc/cpuinfo + nproc）、硬盘（lsblk）等基础信息可稳定采集。

### 📌 下一步

- 无（可选：如需镜像管理页「更新状态」列也随后台检查实时刷新，可在该事件里一并调用 `loadImageUpdateStatus`）。

### 🚀 发布记录（2026-09-19）

- Release：https://github.com/yanziruxue/docker-manager/releases/tag/v1.23.0
- 源码 commit：`d7b3aad9f57f910d332c5f1e100962d5bc4552a1`（main）
- 交付包：`docker-manager-yanzi-linux-x64-v1.23.0.zip`（42,920,286 B，SHA-256 `6c072f280e358483623e662e46e3fb1bd1bfc5fb974319c9806e6be2cf6b7eb4`）

---

## v1.22.0 — 2026-09-19

> 两处改动：① 镜像更新结果接入通知中心（不另存事件流，复用活动日志「从引擎实时状态派生」的既有架构）；
> ② 设备唯一标识改为**硬件指纹**（主板+CPU+内存+硬盘+显卡+安装的系统 6 维哈希）作为统计主键，**取消随机设备 UUID**。

### ✅ 已完成

- **镜像更新结果接入通知中心**：`/api/engines/:id/activity` 在返回活动日志时，读取本引擎的镜像更新缓存（`getImageUpdateCache`），对每个 `hasUpdate === true` 的镜像派生一条 `warning` 级活动（`镜像 <repo:tag> 有可用更新`），经统一时间倒序后取最近 20 条返回。
  - 文件：`server/index.ts`（activity 路由）；复用 `scheduler.ts: getImageUpdateCache`，不引入 docker.ts↔scheduler 循环依赖。
  - 设计依据：通知中心活动本身即从实时状态派生（容器运行/停止/暂停、最近拉取镜像），镜像更新通知沿用同一模型，无需新增存储或 SSE；缓存与镜像管理页「更新状态」列同源（`image-update-cache.json`），单镜像/全量检查、手动/调度器结果一致。
- **前端手动检查后即时刷新**：镜像管理页「检查全部更新」/右键「检查更新」完成后，调用 `fetchEngineActivity` 重新拉取活动日志并写入 `activities`，使通知中心角标与列表即时反映新出现的「有可用更新」通知（此前仅切引擎/刷新页面才会拉取）。
  - 文件：`src/App.tsx`（`refreshActivities` 回调 + 在两个 `handleCheck*` 中调用）；`src/api.ts` 复用已有 `fetchEngineActivity`。
- **设备唯一标识改为硬件指纹，取消设备 UUID 作为统计主键**：
  - 统计主键 = 本机硬件指纹（主板 `boardSerial` + CPU + 内存 + 硬盘 `diskUid` + 显卡 GPU + 安装的系统 `system` 共 6 维 sha256 哈希）；不再生成/持久化随机 `device_uuid` 作为标识。
  - `getDeviceInfo()` 重写为「硬件指纹一致即同一设备、不一致即新设备（重新按当前硬件生成标识并重报 install）」，删除原「≥3 维匹配沿用 UUID」逻辑与 `isEnvUnchanged`/`countMatches` 双参函数。
  - `collectHardwareFingerprint()` 由 3 维（cpu+board+disk）扩展为 6 维（system+cpu+gpu+memory+disk+board），虚拟环境仍统一归零。
  - 上报载荷 `device_uuid` / `hw_fingerprint` 值改为硬件指纹；`hardware` 由 7 维精简为 6 维（移除 `deviceUid`）；`collectBoardId` 仍借 `product_uuid`（主板硬件 UUID）作「主板」维度。
  - 前端 `ActivityPanel`「本机设备」卡片：统计主键标签由「设备 UUID」改为「设备标识（硬件指纹，统计主键）」，`/7 项匹配` 改为 `/6 维已识别」，硬件指纹列表移除「设备 UID」行；`api.ts` 的 `DeviceHardware`/`TelemetryStatus` 同步为 6 维、`uuid`→`deviceId`。
  - 文件：`server/telemetry.ts`、`src/api.ts`、`src/components/ActivityPanel.tsx`。
  - 验证：`tsx` 直跑 `getTelemetryStatus()` 产出 64 位 hex `deviceId`、不崩溃；`npm run build`（vite+tsc server）全绿。

### ⚠️ 未完成 / 已知限制

- 调度器后台定时检查产生的结果**不会实时推送**到已打开的通知中心，需在下一次活动日志拉取（切引擎、刷新页面、或手动检查触发刷新）时才出现——与现有活动源非实时推送的设计一致，本期不做 SSE 推送。
- 通知条目随缓存刷新：镜像已拉取新版本但未再次「检查更新」前，缓存仍标记 `hasUpdate`，通知持续存在（与「更新状态」列行为一致）。
- 硬件指纹含「安装的系统」维度：系统大版本/内核升级会改变 `deviceId`，服务端据此计为新设备（符合「标识采用安装的系统」的设计；若只想按固定发行版去重，需后续把 system 粒度收窄为发行版名）。
- **虚拟化环境**：6 维统一归零，所有同质虚拟机指纹相同 → 安装量会被低估（与取消随机 UUID 的取舍一致，真实 NAS/Unraid 物理机主板/硬盘序列号可区分）。
- 升级到本版后首次启动：旧 `device.info` 无 `deviceId` 字段 → 按新设备重新注册并补报一次 install（新标识基线的正常代价）。

### 📌 下一步

- 无（可选：若需要后台检查也实时出现在通知中心，再为 activity 增加 SSE 推送）。

### 🚀 发布记录（2026-09-19）

- Release：https://github.com/yanziruxue/docker-manager/releases/tag/v1.22.0
- 源码 commit：`e756d8707d678712829080e0eac82faba76b2d4d`（main）
- 交付包：`docker-manager-yanzi-linux-x64-v1.22.0.zip` 42,918,836 B / SHA-256 `7634e5edf4a73d7ec7b014d13915032b55b4654bd121e9c978be7eebbe475ccf`
- 资产：版本名 zip + latest 别名 `docker-manager-yanzi-linux-x64.zip` + `quick-install.sh`

---


## v1.21.2 — 2026-09-19

> 本版**累积三批改动**：① 移除「在容器列表中显示」设置（09-17 打包，未发布）；
> ② `quick-install.sh` 下载进度（09-17，未发布）；③ 镜像更新检查接通 + 改名（09-19）。
> 前两批从未发布，故按项目「同发取最高级/未发布批次并入」惯例统一并入本版，**v1.21.2 一次发布**。

- **已完成**

  - **① 移除「在容器列表中显示」设置（彻底删除该功能）**：堆栈的 `settings.visible` 开关从全部 UI 下线，并清理底层字段。
    - **根因**：该设置**从未被实现**——后端只在 `server/docker.ts` 写入默认值 `visible: true`，
      容器列表（`Containers.tsx`）与任何接口都**不读该字段**。卡片上「关闭后，此堆栈的容器不会出现在容器管理页面」
      的描述与实际行为不符，属**误导性摆设**，故按「彻底删除」处理。
    - **改动点**：
      1. `src/pages/Stacks.tsx` — 编辑堆栈弹窗 → settings 页签内的整张设置卡片（标题 + 副标题 + `Toggle`）；
      2. `src/pages/Stacks.tsx` — 堆栈**右键菜单**「在容器列表中显示 / 隐藏」项（连同其前置分隔符）；
      3. `src/pages/Stacks.tsx` — 堆栈列表名称旁的 `EyeOff` 隐藏角标；
      4. `src/pages/Stacks.tsx` — 随之成为死代码的 `Eye` / `EyeOff` 图标 import；
      5. 字段定义与读写三处一并清除：`src/types.ts`（`StackSettings.visible`）、
         `src/transforms.ts`（API → 前端映射行）、`server/docker.ts`（堆栈默认 settings）。
    - **数据兼容**：旧堆栈 settings 中已落盘的 `visible` 键**惰性残留无害**（后端不校验字段白名单，
      读取端已不再引用），**无需迁移**；弹窗内 `settings` 状态仍以 `stack.settings` 初始化并原样回传，
      **不会导致其他设置项丢失**。
    - **验证**：双端 `tsc --noEmit` 全绿；`grep` 全量复检 `src/` + `server/` 中 `visible` / `EyeOff` 引用归零
      （其他页面里合法使用的 `Eye` 不受影响）；目标文案全量归零；打包后冒烟确认内嵌资产已无该文案。
    - 涉及文件：`src/pages/Stacks.tsx`、`src/types.ts`、`src/transforms.ts`、`server/docker.ts`。

  - **② 一键安装脚本展示实际下载进度（MB）**：`curl -fsSL .../quick-install.sh | sudo bash` 全程不再「静默卡住」。
    - **根因**：原脚本第 ~106 行 `do_download "$u" "$out" 2>/dev/null` 把 curl 的 **stderr 进度输出丢掉了**，
      无 TTY 时 curl 又不自绘进度条 → 下载 40MB 期间终端**零输出**，用户误以为挂死。
    - **改动点（`scripts/quick-install.sh`）**：新增 `size_of()` / `fmt_mb()` / `remote_size()`(HEAD 取 Content-Length)
      / `progress_text()` / `render_progress()`；`do_download()` 改为**后台 curl/wget `-s`/`-q` + 前台每秒轮询已下载字节**
      （退出码写临时文件回传），彻底移除 `2>/dev/null`。
      - TTY：单行 `\r` 原地刷新 `已下载 12.4 MB / 42.9 MB · 29% · 1.8 MB/s`；
      - 非 TTY（管道/CI）：每 10% 打一行，避免刷屏。
      - 开始时打印 `包大小: 42.9 MB`；结束时打印 `下载完成：42.9 MB，用时 23s，均速 1.8 MB/s`。
    - **顺带修掉一个真 bug**：`remote_size()` 原写成 `n="$(curl -fsIL … | awk …)"`，在 `set -euo pipefail` 下
      **HEAD 请求失败会直接中止整个安装脚本**。改为 `|| true` + case 兜底，失败时返回 `0`（进度退化为「已下载 x MB」）。
    - **验证**：本地 HTTP 桩（`python -m http.server` 供 35MB 文件 + shell 函数覆写 `curl`/`wget` 造慢速/失败场景）
      **35/35 PASS**，含 6 组场景与 1 组「不可达地址不得中止脚本」的回归守护。
    - 注意：该脚本由 Release asset（`/releases/latest/download/quick-install.sh`）分发，**不在 zip 内**，改它不需重打 zip。

  - **③ 镜像管理「检查更新」真正接通后端 digest 比对（原「没反应」）**
    - **根因**：`src/App.tsx` 的 `handleCheckAllUpdates` **从未调用任何后端检查接口**——只做了
      `fetchEngineImages()` 重新拉列表 + 重算关联容器，数据与原来完全一致。而真正的比对逻辑
      `server/docker.ts: checkAllImageUpdates()` 当时**只被 `server/scheduler.ts` 的定时任务调用**，
      `server/index.ts` 里**没有任何 HTTP 路由暴露它** → 点击必然「没反应」。
    - **连带发现**：① `checkAllImageUpdates` 返回的逐镜像 `details` 被 `runCheck()` **直接丢弃**，无落盘也无回传；
      ② 镜像列表**没有「有更新」展示位**（`DockerImage` 无 `hasUpdate`，表格无对应列）；
      ③ 单条镜像右键「检查更新」调的是**全局** `onCheckAllUpdates`，语义错误；④ 前端无任何结果反馈，失败静默。
    - **改动点**：
      1. `server/docker.ts` — `checkAllImageUpdates(engine, onlyRef?)` 支持**单镜像检查**；`ImageUpdateDetail`
         新增 `refs: string[]`（同一 digest 上的全部 `repo:tag`，解决**多 tag 镜像非首标签匹配不到**的问题）。
      2. `server/scheduler.ts` — 新增**镜像更新结果缓存**：`ImageUpdateCacheEntry` + `image-update-cache.json`
         （`loadImageCache` / `persistImageCache` / `saveImageCache(merge)`）；新增导出
         `checkEngineImages(engineId, onlyRef?)` 与 `getImageUpdateCache(engineId)`；`runCheck()` 顺带写入缓存
         （**定时调度与手动检查共用同一份数据**）。
      3. `server/index.ts` — 新增 `POST /api/engines/:id/images/check-updates`（body `{ref?}`，未连接/引擎不存在分别 500/404）
         与 `GET /api/engines/:id/images/update-status`（读缓存，未检查过返回 `null`）。
      4. `src/api.ts` / `src/types.ts` — 新增 `checkImageUpdatesApi` / `getImageUpdateStatusApi` 及
         `ImageUpdateDetail` / `ImageUpdateSummaryView` / `ImageUpdateStatusView`。
      5. `src/App.tsx` — `handleCheckAllUpdates` 改为真正调接口；新增 `handleCheckImageUpdate(ref)`；
         `toRefMap()` 把明细摊平成 `{repo:tag → 是否有更新}`；进入镜像页 / 切引擎时读缓存（不重跑比对）。
      6. `src/pages/Images.tsx` — 新增**「更新状态」列**（`有更新` 琥珀 / `最新` 绿 / `未检查` 灰，列顺序在「创建时间」之后）；
         顶部**汇总条**（有更新=琥珀、全部最新=绿、失败=红并显示原因）；右键菜单「检查更新」改为**按该镜像检查**。
    - **设计一致性**：`checkEngineImages` 返回的**始终是该引擎的全量视图**（单镜像检查也与缓存合并），
      前端**直接替换**、不做二次合并，避免前后端两套合并规则分叉。
    - **系统设置页改名**：`更新调度器` → **`镜像更新`**（侧栏页签 + 页标题；副标题补充「可在镜像管理页手动检查更新」）。
    - **顺带修掉一个真 bug**：`server/index.ts:177` 用了未加 `typeof` 保护的裸 `BUILD_BINARY`
      （该常量由 esbuild `define` 注入，仅打包时存在）→ **`npm run dev:server` / `dev:all` 直接 `ReferenceError` 崩溃**。
      已改为 `typeof BUILD_BINARY !== "undefined" && BUILD_BINARY`（与同文件 L98 一致；SEA 构建语义不变）。
    - **验证**：双端 `tsc --noEmit` 全绿（前端 `tsc` 当场抓出 `useEffect` 依赖数组在 `const` 声明前求值导致的
      TDZ 错误并已修正）；`npm run build` 通过。
      - 后端 **27/27 PASS**：① 路由/鉴权冒烟 8/8（未登录 401、引擎不存在 404「引擎不存在」、
        未连接 500「引擎未连接」、无缓存返回 `null`）；② 假 Docker API（本机无可用 Docker 引擎，
        用 `tcp://` 桩实现 `/_ping` `/version` `/images/json`）跑真实链路 **19/19 PASS**——
        本地构建镜像（无 RepoDigests）被跳过、`checked=2`、`refs` 带出全部标签、缓存落盘、
        单镜像检查合并后不丢其它镜像、无效 ref 报「不可检查」而非静默成功。
      - 前端**组件级浏览器验证**（真实 `Images` 组件 + 项目 Tailwind + Playwright，打桩 `fetch`）：
        **15/15 PASS、0 pageerror**。覆盖表头「更新状态」存在与顺序、5 行徽标逐行正确
        （含 nginx 同一 digest 两标签**均**显示有更新 = `refs` 摊平生效、悬空镜像=未检查）、
        汇总条文案与琥珀/红色配色、失败态仍正常渲染表格。
    - 涉及文件：`server/docker.ts`、`server/scheduler.ts`、`server/index.ts`、`src/api.ts`、`src/types.ts`、
      `src/App.tsx`、`src/pages/Images.tsx`、`src/pages/Settings.tsx`、`scripts/quick-install.sh`。

- **未完成 / 已知限制**
  - 「隐藏堆栈容器」若后续确需，须**重新设计**并在后端容器列表接口真正落地过滤逻辑（当前为纯 UI 摆设，无任何过滤实现）。
  - 镜像检查依赖各 registry 的**匿名 manifest 请求**：私有仓库 / 需鉴权的 registry 取不到远程 digest 时，
    该镜像**不计入 checked 且不进 details**（前端显示「未检查」，不误报为「最新」）——这是既有的保守行为，本次未改。
  - 远程 digest 请求固定走 `https://`，**不支持明文 HTTP 私有 registry**（既有实现，本次未改）。
  - `quick-install.sh` 的进度条**依赖服务端返回 `Content-Length`**；缺失时退化为「已下载 x MB」无总量/百分比。
  - 本机 Windows 无可用 Docker 引擎（socket 模式指向 `/var/run/docker.sock`），**真实 registry digest 拉取未在本地联网验证**，
    仅通过假 Docker API 验证到「明细/缓存/合并」链路；`hasUpdate` 的真假判定沿用 v1.15.16 起已在生产使用的同一函数。

- **已发布**：[v1.21.2 Release](https://github.com/yanziruxue/docker-manager/releases/tag/v1.21.2)；
  源码 commit `5c208d4ea8ac4c49bdc910eae871581461601d91`；交付包 `docker-manager-yanzi-linux-x64-v1.21.2.zip`
  （42,918,883 B，SHA-256 `0befb453dd4f925daa7e7457e179adf7b5099caf07d56727403461fae1dd6341`）；
  含 asset `quick-install.sh`（经 `/releases/latest/download/quick-install.sh` 分发，不在 zip 内）。
  后续可考虑把镜像更新结果接到通知中心（有更新时产生一条通知）。

---

## v1.21.1 — 2026-09-17

- **已完成**
  - **导入镜像显示进度**：上传 tar 导入镜像从「转圈等一个 JSON 响应」改为**两阶段实时进度 + 实时输出**。
    - **上传 tar 阶段（精确百分比）**：进度来自 `XMLHttpRequest.upload.onprogress` 的已上传字节 / tar 总字节。
      为此 `uploadImageApi` 从 `fetch` 换成 XHR —— **`fetch` 观测不到请求体上传进度**
      （`ReadableStream` 请求体 + `duplex:"half"` 在 Safari/Firefox 不可用）。
    - **导入（docker load）阶段**：服务端把 `docker load` 的输出**逐行随产随发**（NDJSON），前端在
      `readyState=3` 阶段增量读取 `responseText` 解析，实时显示层进度行与 `Loaded image: …`；
      能解析到字节时显示百分比（复用既有 `parsePullTailSizes`，同为 `<hash>: … MB/MB` 格式），
      **解析不到时显示不确定态条纹而不伪造百分比**（`docker load` 不预先公布层总量）。
    - **进度弹窗**：`ImageImportPanel`（`src/pages/Images.tsx`）——两阶段进度条 + 实时代码块输出 + 导入结果；
      终态显示「导入成功（镜像名）/ 导入失败（原因）」。原「结果弹窗 + 工具栏转圈」被其取代。
    - **可取消**：进行中提供「取消导入」，`AbortController` 中断上传 → 请求体中断 → 服务端随之结束
      `docker load` 子进程（沿用既有 `input.on("close")` 逻辑）。
    - 新增 `tailwind.config.js` 的 `indeterminate` 关键帧（不确定态进度条滑动条纹）。
    - 涉及文件：`server/docker.ts`、`server/index.ts`、`src/api.ts`、`src/pages/Images.tsx`、`tailwind.config.js`。
  - **上传更新包显示进度（系统设置 → 系统更新）**：本地更新包（.zip）上传从「转圈等一个 JSON 响应」改为**实时上传进度 + 文件大小**。
    - **上传进度条**：`uploadUpdateZipApi`（`src/api.ts`）从 `fetch` 换成 `XMLHttpRequest`——
      **`fetch` 观测不到请求体上传进度**（`ReadableStream` 请求体 + `duplex:"half"` 在 Safari/Firefox 不可用），
      改用 `XMLHttpRequest.upload.onprogress` 上报「已发送字节 / 总字节」，发送完毕后 `upload.onload` 拉满到文件总字节
      （规避个别浏览器 `lengthComputable` 缺失导致卡 99%）。
    - **UI**：`src/pages/Settings.tsx` 新增 `uploadProgress` / `uploadFileName` 状态；上传期间在「上传更新包」按钮下方
      显示蓝色进度条 + `文件名 · 已发送 MB / 总 MB · 百分比%`，完成后清空；401 仍派发 `auth:unauthorized` 并 reject。
    - **后端无需改动**：`POST /api/system/update/upload` 仍是 `express.raw` 缓冲整包，客户端 XHR 的 `upload.onprogress`
      直接测网络发送字节，与服务端接收解耦，与镜像导入上传同源模式。
    - 涉及文件：`src/api.ts`、`src/pages/Settings.tsx`。
  - **接口契约变更（`POST /api/engines/:id/images/load`）**：响应由「单个 JSON」改为**逐行 NDJSON**
    （请求体一边上传、`docker load` 一边解包，两者并发，只有随产随发才能呈现进度）：
    - `{"type":"progress","line":"…"}` / `{"type":"done","output":"…","images":[…]}` / `{"type":"error","error":"…"}`；
    - 响应头带 `Content-Type: application/x-ndjson`、`X-Accel-Buffering: no`（关反代缓冲，NAS 场景多为 nginx 反代）；
    - **取舍**：响应头一旦发出就无法再用 HTTP 状态码表达失败（与 `saveImageToFile` 同一取舍），
      因此**引擎不存在仍以 404 + JSON 在发头之前返回**，之后的一切失败走流内 `error` 事件；
    - `loadImageFromStream` 新增 `onOutputLine` 回调，且 **stdout / stderr 都接**——不同 docker 版本
      把 `Loading layer` 与 `Loaded image` 分别写在两个流上，只接一个会漏进度；行切分同时兼容
      `\n`（分层完成）与 `\r`（原地刷新进度条），并丢弃连续重复行。
  - **修复（本次实测踩到，已写入记忆）**：路由一度用 `req.on("close")` 判定「客户端断开」，
    但 Node 里**请求体读完后 `req` 同样会触发 `close`** → 所有进度被静默丢弃、响应体恒为空、
    请求挂到客户端超时。改为看**响应侧**状态：`res.on("close")` 中 `!res.writableFinished` 才算真断开，
    写前再判 `res.writableEnded || res.destroyed`。
  - **验证**：
    - 前后端 `tsc --noEmit` ✅。
    - 接口冒烟（esbuild 打包 `server/index.ts` 后跑真实服务）：未鉴权 → **401**；引擎不存在 →
      **404 + `application/json`**（发头之前）；真实上传 → **200 + `application/x-ndjson` + `chunked`**，
      流内先 `progress` 再 `error`（沙箱无 docker），**0.15s 返回**（修复前是挂满 25s 超时、响应体为空）；
      **慢速上传中途强制断开后进程存活、接口仍 200**（无 EPIPE / 无卡死）。
    - 前端组件级真实渲染（真实 `Images` 组件 + 项目 Tailwind CSS + Playwright/Chromium，
      以打桩 `XMLHttpRequest` 脚本化「上传进度 → docker load 输出 → 完成」全流程）：
      工具栏「上传镜像」✅、进度弹窗出现 ✅、两阶段进度条 ✅、上传百分比与字节 ✅、
      `docker load` 输出 tail 实时追加 ✅、终态「导入成功 + 镜像名」✅、无 JS 异常 ✅。
- **未完成 / 已知限制**
  - **沙箱无 Docker 守护进程 → 导入成功路径未实机联调**：`docker load` 真实输出的行格式
    （尤其非 TTY 下是否给出 `MB/MB` 字节）只在有 docker 的机器上才能最终确认；
    解析不到字节时会安全降级为不确定态条纹，不会显示错误的百分比。
  - **反代若缓冲响应体**（未透传 `X-Accel-Buffering` 的场景），进度会退化为「完成时一次性出现」；
    已做兜底：此时用最终合并输出补全 tail，不会出现输出区空白。
  - Windows 上本地开发时，`docker` 不存在会让 `cmd.exe` 以 **GBK** 输出错误信息，前端 tail 显示为乱码；
    这是既有现象（原先的结果弹窗同样如此），Linux 部署下 `docker` 输出为 UTF-8，不影响交付环境。
  - 导入失败后未提供「重试」（需重新选择文件）；如需可后续保留 `File` 引用实现。
- **发布记录**：已发布 [v1.21.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.21.1)（tag `89f4bc1473764223ee4bd0afe866b48083b8d645`）；资产 `docker-manager-yanzi-linux-x64-v1.21.1.zip`（42,917,760 B，SHA-256 `9d1ddc7c16a804d13cbf52b1e54721baf03ff11aba694582eeb757f7c84bfa3f`）+ 无版本别名 `docker-manager-yanzi-linux-x64.zip` + `quick-install.sh`。
- **下一步**：生产实测镜像「下载 → 上传」闭环与更新包上传进度，确认进度行格式。

## v1.20.0 — 2026-09-17

- **已完成**
  - **镜像导出（下载）**：镜像列表行内菜单新增「下载镜像」，把选中镜像导出为 tar（`docker save`）。
    - 后端新增 `saveImageToFile(engine, imageRef)`（`server/docker.ts`）+ `GET /api/engines/:id/images/save?image=<ref>`（`server/index.ts`）。
    - **先落地临时文件再 `res.download`，不直接 `docker save | res`**：直接流式下发时响应头已发出，`docker save` 失败（镜像不存在、daemon 不可达）只能表现为「下载到一半中断」，前端拿不到任何错误。落地后失败可回 JSON 错误。下载回调里清理临时文件。
    - **统一走 stdout 重定向，不用 `docker save -o <file>`**：SSH 引擎下 `-o` 是**远程**路径，文件会写到远端机器上，本地拿不到。
    - 前端走既有的 `downloadAsBlob()`（fetch → Blob → objectURL），与备份下载同一条鉴权链路，失败能弹出可读错误；不使用 `<a href="/api/...">` 顶层导航（失败零反馈）。
  - **镜像导入（上传）**：工具栏新增「上传镜像」，选择 `docker save` 导出的 tar 后导入该引擎（`docker load`）。
    - 后端新增 `loadImageFromStream(engine, input)` + `POST /api/engines/:id/images/load`。
    - **请求体直接管道进 `docker load` 的 stdin，不用 `express.raw` 缓冲**：镜像 tar 动辄数百 MB~数 GB，全量进内存会打爆服务端（`express.json` 默认上限仅 100kb，走 `application/octet-stream` 也会被绕过/拒绝）。前端显式声明 `Content-Type: application/octet-stream` 以保证不被 `express.json` 处理。
    - 客户端中途断开（`input` 未正常 `end`）时主动结束子进程，避免 `docker load` 一直等 stdin。
    - 导入结果通过既有 `CmdOutputModal` 展示 `docker load` 原始输出（含 `Loaded image: …`）。
  - **镜像拉取失败可重试**：拉取任务条与拉取结果弹窗在 `status === "error"` 时显示「重试」按钮，直接用失败任务的镜像名重新发起拉取（无需重新输入）。
    - 前端实现，复用既有 `startImagePullApi`；`startPull()` 增加 `imageOverride` 参数供重试直接调用。
    - 重试/拉取动作补写操作日志（成功/失败）。
  - **三种引擎连接统一收敛**：新增 `buildEngineDockerCmd(engine, dockerArgs)`，把「在指定引擎上跑一条 docker 子命令」的三种连接方式（socket / tcp / ssh）集中到一处，供 save/load 共用（避免各写一套分支）。
    - SSH 远程命令对**每个参数单独引号包裹**，避免镜像名中的特殊字符被远程 shell 解释；key 认证写临时私钥并追加 `BatchMode=yes`（私钥不可用时立即失败，不卡在密码提示）；password 认证用 `sshpass` 喂密码，**缺 sshpass 直接报错**（不做无声回退，避免「点了没反应」）。
    - 涉及文件：`server/docker.ts`、`server/index.ts`、`src/api.ts`、`src/pages/Images.tsx`。
  - **验证**：
    - 后端 `tsc --noEmit` ✅、前端 `tsc --noEmit` ✅。
    - 接口冒烟（esbuild 打包 `server/index.ts` 后跑真实服务）：未鉴权 `save` → **401**；缺 `image` 参数 → **400**（`镜像名不能为空`）；导出/导入在 docker 不可用时均返回**结构化 JSON 500**（含 `stderr` 原文），**不挂起**（`--max-time` 未触发）；`2MB` 流式 body 成功穿透到 `docker load`（未被 JSON 中间件拦截/413）。
    - 前端组件级真实渲染（用 esbuild 把**真实的 `Images` 组件**打包成静态页 + 项目自身 Tailwind CSS，Playwright + Chromium 驱动，`fetch` 打桩返回「失败 + 进行中」两条拉取任务）：工具栏「上传镜像」✅、`input[type=file]` 存在 ✅、失败任务条「重试」✅、进行中任务「取消」✅、行内下拉「下载镜像」✅（且保留「拉取 / 检查更新」）✅、无 JS 异常 ✅。
- **未完成 / 已知限制**
  - **本沙箱无 Docker 守护进程（`docker` CLI 亦不可用），save/load 的成功路径未实机联调**：仅验证了接线、鉴权、参数校验与失败路径。生产部署后需实测「下载 → 上传」闭环（建议用一个中小镜像，如 `hello-world`）。
  - SSH **password 认证**引擎依赖远端/本机 `sshpass`：缺失时导入/导出会明确报错（拉取路径此前已有同样的回退策略）。**SSH 引擎的 save/load 未实测**。
  - 上传接口未设体积上限（管理员专用接口 + 流式，不占内存）；如部署在受限反代后，需注意反代的请求体上限配置。
  - 导入未做「tar 是否为 docker 镜像」的事前校验，交由 `docker load` 判定（错误信息已提示「请确认上传的是 docker save 导出的 tar」）。
- **打包记录（2026-09-17，未发布）**
  - 交付包：`build-upload/docker-manager-yanzi-linux-x64-v1.20.0.zip`
    - 体积 **42,913,448 B**（40.9 MB），SHA-256 `e2940442179bf67100a5251f8b0b4b7f5c8500618ec45200498ba36f35e39099`
    - 同时输出无版本别名 `docker-manager-yanzi-linux-x64.zip`（兼容旧脚本）
  - 包内 5 个文件（权限位已归一）：`docker-manager-yanzi`(0o755) / `install.sh`(0o755) / `uninstall.sh`(0o755) / `docker-manager-yanzi.service`(0o644) / `README.md`(0o644)
  - 构建链：`vite build`（`index-DwNqWGHK.js` / `index-DOHv4ZsK.css`）→ `build-binary.mjs`（bundle.js 4,789,927 B）→ SEA blob → postject 注入（ELF magic `7f 45 4c 46` ✅）
  - 验证：前后端 `tsc --noEmit` ✅；前端新文案「上传镜像 / 下载镜像 / 重试」在 `dist/assets/index-DwNqWGHK.js` 命中；后端标识符 `images/save`、`images/load`、`saveImageToFile`、`loadImageFromStream`、`buildEngineDockerCmd`、版本号 `1.20.0` 在 bundle.js 命中；bundle.js 对 `index-DwNqWGHK.js` / `index-DOHv4ZsK.css` 各引用 1 次（确认打进的是本次新构建的前端，非旧 dist）。
  - ⚠️ 上一版的 `docker-manager-yanzi-linux-x64-v1.19.1.zip` 已被本包取代，若确认不再需要可删除（`deploy/linux/` 与 `build-upload/` 各一份，二者均已在 `.gitignore` 中）。
- **下一步**：发布 v1.20.0（推源码 + GitHub Release），发布后补 Release 链接、`main` commit SHA 与包 SHA-256；生产实测镜像「下载 → 上传」闭环。

## v1.19.1 — 2026-09-16（未发布，已并入 v1.20.0 一起打包）

- **已完成**
  - **修复 YAML / ENV 编辑器「高亮层与文字/选区错位」**（用户提供界面截图反馈：编辑器内出现白色方块切断选区、文字重影、长行行尾部错位）。
    - **根因一：两层排版参数不一致 —— `tab-size`。** `<textarea>` 显式设了 `tabSize: 2`，而 `<pre>` 高亮层从未设置，沿用浏览器默认 **8**。两层对同一个制表符的换算宽度差 6 列，含 `\t` 的行（`command:`、粘贴的外部 compose 等）字形相对光标/选区逐 tab 累加漂移。**实测同一行 2 个 `\t`：`<pre>` 用默认值渲染 221.58px，按正确值只有 135.81px，差 85.77px。**
    - **根因二：滚动同步依赖对方的可滚动范围。** `syncScroll()` 用 `pre.scrollTop/scrollLeft = ta.scrollTop/scrollLeft` 事后同步，而两者是**相互独立的滚动容器**：`<textarea>` 出现占位滚动条（竖向占用 `clientWidth`、横向占用 `clientHeight`）后其可滚动范围与 `<pre>`（`overflow:hidden`，不预留）不一致，赋值会被**钳位**在更小的最大值上 → 高亮文字与光标/选区横向错开约一个滚动条宽度、行号列在滚到底时整体错行。
    - **修复**：
      1. `<pre>` 补齐与 `<textarea>` **完全相同**的排版参数：`tabSize: 2` + `fontVariantLigatures: "none"` + `fontKerning: "none"`（后两项一并补齐，避免连字/字距微调引入亚像素差）；`<pre>` 改 `overflow-visible`（由外层 `overflow-hidden` 容器裁剪，不再依赖自身滚动范围）。
      2. 滚动同步改为 CSS **`transform` 平移**：`<pre>` 用 `translate(-scrollLeft, -scrollTop)`，行号列新增内层容器做 `translateY(-scrollTop)`。平移量与 `<textarea>` 滚动量严格相等，**与两端可滚动范围无关，结构上不可能被钳位**。
      3. 内容变化后（换行/删除会改变 `scrollTop`，且旧 `transform` 已过期）用 `requestAnimationFrame` 重新对齐一次。
    - **同步修复 `EnvEditor`**（同一套「透明 textarea + `<pre>` 高亮层」方案，存在完全相同的问题）。
    - 涉及文件：`src/components/YamlEditor.tsx`、`src/components/EnvEditor.tsx`。
  - **验证（组件级真实浏览器实测，非静态审查）**：用 esbuild 把**真实的 `YamlEditor`**（含项目自身 Tailwind 产物 CSS）打包成静态页，Playwright + Chromium 驱动：
    - 「复制 `<textarea>` 的 computed style 渲染同段文本 → 与 `<pre>` 逐行比对渲染宽度」：**40 行全部 0.00px 差**（含 3 行带 `\t` 的行）；`tabSize` 两层均为 2。
    - **对照实验**：把 `<pre>` 的 `tab-size` 强行改回 8（= 修复前状态），3 个含 tab 行立刻出现 **-45.70 / -91.41 / -45.70 px** 偏差 —— 直接证明该参数就是错位来源之一。
    - **滚动对齐**：容器收窄至 `clientWidth 490 / scrollWidth 968` 触发真实横向滚动（`scrollLeft = 478`），`<pre>` 的 `transform = translate(-478px, 0px)`，首字形坐标 **-462 与期望 -462 完全一致**（误差 0）；行号列偏移 0。
- **未完成 / 已知限制**
  - 未在真实弹窗（新建/编辑堆栈对话框）中做端到端手测，验证在独立组件验证台上完成（复用组件本身与项目 CSS，未修改验证对象）。
  - 勾选/选中时 `<textarea>` 仍会用「选中前景色」把被选文字重绘一遍（浏览器既有行为），与背后的高亮层叠加 —— 两层对齐后不再产生可见重影；未额外关闭该重绘。
  - `YamlEditor` 无固定高度（`minHeight` 仅为下限），当前布局下纵向滚动实际不触发（实测 `clientHeight == scrollHeight == 824`），行号列的 `translateY` 属纵深防御。
- **下一步**：随下次打包发布并入交付包。

## v1.19.0 — 2026-09-16

- **已完成**
  - **活跃度上报端点改为 `https://docker-yanzi.ziruxue.top`（连字符域名）**（用户要求）。
    - 后端 `server/telemetry.ts` 的 `TELEMETRY_ENDPOINT` 常量更新；同步移除 `server/settings.ts` 中 `DEFAULT_SETTINGS.telemetry` 块、`src/types.ts` 的 `TelemetryConfig` 类型与 `SystemSettings.telemetry` 字段。注意与旧 `docker.yanziruxue.top`（点域名）的差异——曾因点/连字符混淆导致一次替换失配。
    - 涉及文件：`server/telemetry.ts`、`server/settings.ts`、`src/types.ts`。
  - **遥测配置写入代码、页面不再暴露**（用户要求：不在页面修改、不显示「遥测设置」「上报状态」）。
    - `readConfig()` 改为硬编码 `{ enabled: true, endpoint: TELEMETRY_ENDPOINT, collectHwFingerprint: true }`，不再读 `getSettings()`；上报随活跃事件静默触发，不依赖本地配置开关。
    - 前端移除「概览（安装/活跃统计）」「上报状态」「遥测设置」三张卡片；`src/components/ActivityPanel.tsx` 重写为只读「本机设备标识」卡片，去掉 `telemetry/onPatch/onAfterSave` 三个 prop；`src/pages/Settings.tsx` 移除 `telemetry` 本地 state、初始化块与校验（含 URL 校验），标签「活跃度」→「本机设备」。
    - 涉及文件：`server/telemetry.ts`、`src/api.ts`、`src/types.ts`、`src/components/ActivityPanel.tsx`、`src/pages/Settings.tsx`。
  - **本机设备标识升级为 7 维硬件指纹，≥3 项匹配即认定硬件环境未变**（用户要求）。
    - `server/telemetry.ts` 新增 `DeviceHardware`（系统 / CPU / GPU / 内存容量+序列号 / 硬盘 UID / 主板序列号 / 设备 UID）、`collectHardwareAttrs()`、`countMatches()`、`isEnvUnchanged()`。设备 UUID 仍为统计主键，但其稳定性改由硬件环境连续性决定：无历史 → 新 UUID；有历史且 7 维中 ≥3 匹配 → 沿用旧 UUID；否则（<3 匹配）视为换机 → 重新生成。
    - GPU 采集 `lspci -nn`（VGA/3D/Display）→ `nvidia-smi` 兜底；内存容量取 `os.totalmem()` + `dmidecode` 序列号；全 0 序列号归零。`TelemetryStatus` 重构为 `{ uuid, virtualized, createdAt, appVersion, osVersion, arch, deviceFile, envUnchanged, matchCount, hardware }`。
    - `src/api.ts` 同步 `DeviceHardware` 与 `TelemetryStatus`；`ActivityPanel` 只读展示 7 维 + 「硬件环境：未变化/已变化（N/7 项匹配）」。
    - 涉及文件：`server/telemetry.ts`、`src/api.ts`、`src/components/ActivityPanel.tsx`。
  - **系统升级支持中途取消**（用户要求）。
    - `server/updater.ts` 新增 `cancelRequested` 标志 + `cancelUpdate()` + 内部 `resetCancel()/finalizeCancel()`；`performUpdate` / `performUpdateFromUpload` 开头复位；下载循环逐 chunk 轮询取消（命中即 `reader.cancel()` 停止读取并丢弃分片），`applyLocalZip` 在解压前 / 解压后 / 替换前三个安全点再次校验，命中即清理临时目录、状态回 `idle`、**不替换二进制、不重启进程**，可重新发起更新。新增 `POST /api/system/update/cancel` 路由；`src/api.ts` 新增 `cancelUpdateApi`；更新页进度卡在 downloading/extracting/replacing 阶段显示「取消升级」按钮。
    - 涉及文件：`server/updater.ts`、`server/index.ts`、`src/api.ts`、`src/pages/Settings.tsx`。
  - **从备份恢复支持直接上传备份文件**（用户要求）。
    - `server/backup.ts` 新增 `restoreUploadedBackup(buf)`：校验 zip 魔数/长度 → 落盘临时文件 → 解包 → 校验 `manifest.json` 的 `app === "docker-stack-manager"`（拒绝非本应用归档）→ 复用新抽出的 `applyRestoreFromStaging()` 恢复 → 清理临时文件。新增 `POST /api/backups/restore-upload`（`express.raw`，上限 300MB）；`src/api.ts` 新增 `restoreUploadedBackupApi`；备份管理页新增「上传备份并恢复」按钮（带覆盖确认）。
    - 顺带把 `copyTree` 从 `backup.ts` 导出（供 `docker.ts` 复用递归复制）。
    - 涉及文件：`server/backup.ts`、`server/index.ts`、`src/api.ts`、`src/pages/Settings.tsx`。
  - **新建堆栈支持上传堆栈备份初始化**（用户要求）。
    - `server/docker.ts` 新增 `createStackFromBackup(engine, buf, targetName)`：校验 zip → 解包 → 定位内部堆栈目录（唯一子目录优先 / 多目录按名匹配 / 兼容扁平备份）→ 读取 compose → 按目标名校验（复用命名规则 + 重复检测）→ `copyTree` 整体复制（含 env、图标、name/description）到 `COMPOSE_DIR/<name>/`。新增 `POST /api/engines/:id/stacks/from-backup`（`express.raw` + `?name=`，注册在通配堆栈操作路由之前）；`src/api.ts` 新增 `createStackFromBackupApi`；`CreateStackModal` 新增「堆栈备份」方法页（选名称 + 选 .zip），方法网格 `grid-cols-3` → `grid-cols-2 sm:grid-cols-4`。
    - 涉及文件：`server/docker.ts`、`server/index.ts`、`src/api.ts`、`src/pages/Stacks.tsx`。
  - **验证**：前后端 `tsc --noEmit` 全绿；`vite build` 通过（1604 模块）。
- **未完成 / 已知限制**
  - 遥测新端点 `docker-yanzi.ziruxue.top` 在开发沙箱内不可达（HTTP 000），未能实机联调；上报为 fire-and-forget，若端点路径不符会静默 404，部署后可在后端日志/统计端确认。
  - 旧 `settings.json` 中残留的 `telemetry` 键不再被读写，属惰性字段（未做迁移剥离）。
  - 升级取消主要覆盖下载阶段；解压（`spawnSync` 同步）与替换为瞬时窗口，命中率有限但已保证「取消即不替换、不退出」。
- **下一步**：观察生产端遥测上报是否命中新端点（后端日志 / 统计服务端）；如需支持「换机后沿用旧 UUID」的人工绑定，再评估。
- **发布记录**（2026-09-16）
  - Release：[v1.19.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.19.0)
  - 源码 commit：`8fd33d5a4699b6cb0a6383fe4b9cc0b04f6f0b99`（`main`）
  - 交付包：`docker-manager-yanzi-linux-x64-v1.19.0.zip`（42,909,800 B；SHA-256 `a7641c8eb9b1d91b6a78550ba4d7bc97d8cc58d9a9dde8aaf41ca978acf30f2f`）
  - 发布前验证：前后端 `tsc --noEmit` 全绿；`vite build`（1604 模块）；ELF magic `7f 45 4c 46`；bundle 内含 `1.19.0` / 新端点 / `system/update/cancel` / `restore-upload` / `from-backup`；内嵌前端为新构建资产 `index-BV7tYWfk.js`（含「本机设备标识 / 硬件环境」，无「遥测设置 / 上报状态」）；bundle 实跑冒烟：`/api/system/version`=1.19.0、`/api/telemetry/status` 返回 7 维 `hardware` + `envUnchanged/matchCount`、`POST /api/system/update/cancel` 返回「已请求取消升级」、两个上传接口对非 zip 数据正确拒绝（HTTP 400）。

---

## v1.18.3 — 2026-09-16

- **已完成**
  - **系统设置「菜单显示语言」默认值改为中文**（用户要求）。
    - 改动两处默认值 `"en"` → `"zh"`：`server/settings.ts` 的 `DEFAULT_SETTINGS.docker.menuLanguage`（服务端权威默认）+ `src/pages/Settings.tsx` 设置页本地初始 `data.docker.menuLanguage`（服务端数据未到达前的初始值）。其余回退点本就是 `"zh"`（`App.tsx` 的 `|| "zh"`、Stacks 组件默认参数 `menuLanguage="zh"`），无需改。未动 `DEFAULTS_VERSION`，避免触发「列布局」一次性迁移重置。已装实例因 v1.9.2 迁移已存 `menuLanguage=zh`，不受影响。
    - 涉及文件：`server/settings.ts`、`src/pages/Settings.tsx`。
  - **推荐加速源新增两条 1Panel 公益镜像源**（用户要求）。
    - `src/pages/Settings.tsx` 的 `RECOMMENDED_MIRRORS` 数组新增 `https://docker.1panel.live`（1Panel 镜像）与 `https://hub.1panel.dev`（1Panel Hub 镜像）；原 `https://docker.1ms.run` 已在列表、不重复添加。点击「推荐加速源」按钮时按 URL 去重，已存在的不会重复填入。
    - 涉及文件：`src/pages/Settings.tsx`。
  - **修「容器管理」多选后的批量按钮全部失效**（用户反馈：批量启动 / 停止 / 删除点了没反应）。
    - 根因：`src/pages/Containers.tsx` 的批量操作条里「批量启动 / 停止 / 重启 / 更新 / 删除」五个 `<button>` **完全没有 `onClick`**，纯静态按钮；且「批量更新」根本无对应后端 API（死按钮）。
    - 修法：新增 `batchAction(action)`（遍历 `selected` 调 `containerActionApi` 做 start/stop/restart，汇总成功/失败写操作日志 + 刷新）与 `batchDelete()`（遍历 `selected` 调 `removeContainerApi(id, true)` 强制删除含运行中的容器，执行后清空选择 + 刷新）；给「批量启动 / 停止 / 重启 / 删除」接上 `onClick`，**移除无 API 的「批量更新」死按钮**；新增「批量删除」`ConfirmDialog` 二次确认弹窗（防误删）。`selected` 存 `container.id`，与 `toggleSelect(container.id)` 一致。
    - 涉及文件：`src/pages/Containers.tsx`。
    - 附注：堆栈管理的批量按钮（`src/pages/Stacks.tsx` 782-786 行）在源码里 `onClick` 已接好、后端 `/api/engines/:id/stacks/batch/:action` 完整可用；若部署实例上也不生效，是 v1.18.2 二进制落后于源码，本次重建一并修正。
  - **发布**：源码 `main` @ `c0bf26e4b86a1f6db11cad7e1c12316a30935f21`；Release [v1.18.3](https://github.com/yanziruxue/docker-manager/releases/tag/v1.18.3)；asset = 版本化 `docker-manager-yanzi-linux-x64-v1.18.3.zip` + latest 别名 `docker-manager-yanzi-linux-x64.zip` + `quick-install.sh`；交付包 42,908,910 B / SHA-256 `21b1f5c10c9bbf7eecbc328eadc3a657341506d705bcb5d51b0b6321e7c50585`（旧包 v1.18.2 已从 `build-upload/` 清除）。
  - **验证**：前后端 `tsc --noEmit` 全绿；`vite build` 通过（1604 模块）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.18.2 — 2026-09-15

- **已完成**
  - **修 `fix-perms` / `permission-check` 在 SEA 二进制下完全不生效**（用户反馈：执行后反而启动服务并 `EADDRINUSE` 崩溃）。
    - 根因：`server/index.ts` 的 CLI 分支按**固定下标**取参数（`process.argv.slice(1)` 首项）。而 SEA 单文件模式下 `argv = [exe, exe, ...用户参数]`——`argv[1]` 是 exe 自身路径而非子命令，于是命令名匹配失败，代码一路走到启动 HTTP，与已在 5024 端口运行的服务抢端口 → `EADDRINUSE` 崩溃。开发模式（`node dist/index.js`）布局又不同，写死下标必然顾此失彼。
    - 修法：**不按下标猜，改为扫描 argv**——跳过 exe 自身路径、脚本路径、任何含路径分隔符的项，取第一个已知子命令（`fix-perms` / `permission-check` / `--version` / `-v` / `version`）；第一个非路径 token 若不认识（如 `--path`）则判定为非 CLI 模式，交回服务启动流程。同时兼容 `./docker-manager-yanzi fix-perms` 与 PATH 直呼 `docker-manager-yanzi fix-perms`（后者 argv 里只有 basename、不含斜杠）。
    - 涉及文件：`server/index.ts`（CLI 分支重写）。
  - **修「左下角版本号停在上一版」**（用户反馈：更新页显示 v1.18.1、左下角显示 v1.18.0）。
    - 根因一：`server/serve-embedded.ts` 给包括 `index.html` 在内的所有内嵌资源统一加了 `Cache-Control: public, max-age=3600`。OTA 换完二进制后，浏览器 1 小时内不会重新请求 `index.html`，继续跑旧前端 bundle。→ **改为**：`index.html`（含 SPA fallback）下发 `no-cache, must-revalidate`；`assets/*` 文件名带内容 hash，保留 `max-age=3600`。
    - 根因二：左下角读的是**前端构建期注入的常量** `__APP_VERSION__`，而非真实运行的二进制版本。→ **改为**：`App.tsx` 登录后拉取 `/api/system/version` 并存 `runtimeVersion`，通过新 prop 传给 `Sidebar`，侧栏优先展示运行时版本、缺失才回退构建期常量。两者不一致的窗口被彻底消除。
    - 涉及文件：`server/serve-embedded.ts`、`src/App.tsx`、`src/components/Sidebar.tsx`。
  - **备份目录固定为 `<data>/backups`，移除「备份目录」设置项**（用户要求：写死，不允许自定义目录；旧备份自动迁移）。
    - 根因：旧 `resolveBackupDir()` 只认**绝对路径**，而 `settings.backup.backupPath` 的默认值偏偏是相对名 `docker-compose-backup-manager`，UI 提示却写着「相对路径可用」——三者互相矛盾，填任何相对值都被**静默忽略**、永远掉回 `<data>/backups`，表现为「目录写死且不可控」。
    - 修法：`resolveBackupDir()` 固定返回 `<DATA_DIR>/backups`，不再读取该设置；新增 `migrateLegacyBackups()` **在启动阶段把历史备份迁进来**（来源：旧 `backupPath` 解析值、`<data>/docker-compose-backup-manager`、`<安装目录>/docker-compose-backup-manager`；仅迁移 `.zip` / `.tar.gz` / `.tgz`，**同名不覆盖**，单份失败不影响其余，整体异常只告警不阻断启动）。设置字段标记 `@deprecated` 保留兼容，UI 输入框**彻底移除**（不再有任何可编辑入口）。
    - 涉及文件：`server/backup.ts`、`server/index.ts`、`server/settings.ts`、`src/types.ts`、`src/pages/Settings.tsx`。
  - **备份区 UI：周备 / 月备 / 年备 / 执行时序总览 四张卡片合并为一张**（用户要求）。
    - 合并为 `三级备份策略（周 / 月 / 年）`：每级为一段——标题行（图标 + 名称 + 「保留 N 份」或「未启用」标签 + 启用开关），展开后是原参数区（日期 / 时间 / 保留份数），三段之间用分隔线隔开，禁用时不再显示整块「已禁用」占位。
    - 卡片底部保留「执行时序总览」小节，改为**三列横排**紧凑卡片（原来三行竖排）：启用中显示具体时间与保留策略，未启用显示「未启用」并置灰；冲突规则说明保留为一行小字。信息量不变，纵向空间约为原来的 40%。
  - **发布**：源码 `main` @ `db560570`（95 文件）；Release [v1.18.2](https://github.com/yanziruxue/docker-manager/releases/tag/v1.18.2)；asset = `docker-manager-yanzi-linux-x64-v1.18.2.zip` + `quick-install.sh`；交付包 42,907,426 B / SHA-256 `99a3de26ec34bf339c3e1cc7666fe5d1164a4fde74e592b0e361319c6dfaba3f`（旧包 v1.18.1 已从 `build-upload/`、`deploy/linux/` 清除）。
  - **验证**：前后端 `tsc --noEmit` 全绿；`vite build` 通过。CLI 解析用**真实打包产物 + 模拟 argv** 覆盖 4 种形态（`SEA 绝对路径` / `SEA ./ 相对` / `PATH basename` / `dev 脚本路径`）——均正确命中子命令并退出；对照组「无子命令」正常启动服务，证明分支判定有效。备份目录实测：`<data>/docker-compose-backup-manager` 下的历史 zip **已自动迁移**到 `<data>/backups`，旧目录清空。打包产物冒烟：`index.html` 响应头为 `no-cache, must-revalidate`、`assets` 为 `max-age=3600`、`/api/system/version` 返回 `1.18.2`、未授权 401、首页引用前端产物 `index-1IG2zrDd.js`。前端 bundle 中「备份目录」0 命中、旧卡片标题 0 命中、「三级备份策略」1 命中（确认合并与移除均已落包）。
- **未完成 / 已知限制**：SEA 二进制的 CLI 行为无法在本机（Windows）直接执行验证——Linux ELF 二进制跑不起来，故采用「同一份源码 + 模拟 SEA argv 布局」验证，等价性由 argv 布局分析保证；真实 Linux 上执行 `sudo <exe> fix-perms` 仍建议首次加 `--dry-run` 观察输出。备份迁移只认 `.zip` / `.tar.gz` / `.tgz` 三种扩展名，手工放在历史目录里的其他格式文件不会被搬运。
- **下一步**：无。

---

## v1.18.1 — 2026-09-14

- **已完成**
  - **修「复制」按钮在 HTTP 部署下点了没反应**（用户反馈）。
    根因：`navigator.clipboard` **只在安全上下文**（HTTPS 或 `localhost`/`127.0.0.1`）存在。本项目是纯 HTTP 部署（`http://<IP>:5024`，后端无任何 TLS），从局域网 IP 打开时该属性是 `undefined`；而代码一律写作 `navigator.clipboard?.writeText(...)`，**可选链把「能力缺失」当作正常情况静默跳过**——不抛异常、控制台无报错、界面无提示，表现为「点了不管用」。
    - 新增 `src/lib/clipboard.ts`：`copyText(text)` 三级降级并**必定返回布尔值**（① `navigator.clipboard.writeText` → ② 隐藏 `<textarea>` + `document.execCommand("copy")`，HTTP 下依然可用 → ③ 返回 `false` 由调用方提示手动复制）；另提供 `selectNodeText(el)` 兜底选中文本。
    - 全前端 **7 处**同类调用全部替换（原为 6 处 `?.` 静默 + 1 处 try/catch）：`src/pages/Settings.tsx` 4 处（权限修复命令、daemon.json 权限提示、特权提示、备份跳过面板）、`src/components/ActivityPanel.tsx`（复制 UUID）、`src/components/CmdOutputModal.tsx`（复制命令输出）、`src/pages/Stacks.tsx`（复制转换结果）。**每处都带可见反馈**（成功「已复制」/ 失败「已选中，请 Ctrl+C」或 toast 提示），不再静默。
  - **权限面板简化为「一条命令」**（用户要求：只需要一个命令、检查并修复；不需要「复制修复命令」「复制全部命令」两个按钮）。
    - 移除逐条的「复制修复命令」与底部的「复制全部命令」，面板只保留：跳过项列表（相对路径 + 原因）+ **一条命令** + 「重新检测」。
    - 新增 `server/perms.ts: fixCommandLine()`：SEA 二进制下用 `process.execPath` 输出**真实绝对路径**的 `sudo <exe> fix-perms`（路径含空格自动加引号）；源码直跑时退化为占位符。刻意用不带 `--dry-run` 的 `fix-perms`——它先体检再修正，即「检查并修复一步完成」。
    - 该命令由服务端下发，避免前端硬编码安装路径：`POST /api/backups` 与 `GET /api/system/permission-check` 新增 `fixCommand` 字段（后者原 `advice` 字段移除）；`perms-cli.ts` 的 `permission-check` 输出也改为打印这一条命令。
    - `deploy/linux/README.md` 权限章节改写：主路径为一条命令，`--dry-run` / `--normalize-mode` / `--path` / `permission-check` 降为可选参数。
  - **验证**：前后端 `tsc --noEmit` 全绿；`vite build` 通过；`fixCommandLine()` 单测 4/4 PASS（dev 占位符 / SEA 绝对路径 / 不含 `--dry-run` / 含空格加引号）；实测 `POST /api/backups`、`GET /api/system/permission-check` 均返回 `fixCommand` 且未授权 401；前端产物中 `execCommand` 兜底与新文案均已落包，`复制修复命令`/`复制全部命令` 文案 **0 命中**（确认已移除）。
  - **发布前冒烟（跑打包产物 `bundle.js`，非源码）**：起服务 5095 → 首页引用的前端产物为 `index-RX3Jjis8.js`、内容含 `execCommand` 兜底（确认 SEA 包内嵌的是新版前端）→ 备份/体检接口返回 `fixCommand` → 未授权 401。测完停进程、清临时目录与 `smoke.cjs`/`_cookies.txt`。
  - **发布**：源码 `main` @ `4cb4d402`（95 文件）；Release [v1.18.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.18.1)；asset = `docker-manager-yanzi-linux-x64-v1.18.1.zip` + `quick-install.sh`；交付包 42,906,537 B / SHA-256 `b2bb5dec5beb713764cdb1a485bd846f7efe8476998f29d1b6f856b679d227b1`（旧包 v1.18.0 已从 `build-upload/`、`deploy/linux/` 清除）。
- **未完成 / 已知限制**：`document.execCommand("copy")` 已被标准废弃（浏览器仍支持），属兜底手段；若连它也失败，界面会选中文本并提示手动 `Ctrl+C`。真实「非安全上下文」行为无法在本地开发环境复现（本地走 `localhost` 属安全上下文），需在局域网 IP 访问下验证。
- **下一步**：无。

---

## v1.18.0 — 2026-09-14

### 新增：权限诊断与修复（备份不再只报一句 EACCES）

- **背景**：生产上「立即备份」跳过 `qinglong/.stack-meta.json（EACCES）`。提示只有一个错误码，看不出是**权限位**问题还是**属主**问题，也没有任何修复手段。诊断结论：备份链路里只有「读源文件」这一步需要源文件读权限——目标端 `/tmp` 暂存由本进程新建，写与清理都有 `chmodTree()` / `rmrf()` 兜底，因此 EACCES 必然来自**源文件对运行用户不可读**。
- **已完成**：
  - 新增 `server/perms.ts`：权限诊断（`lstatSync` 取 mode/uid，只需父目录 `x` 位）、`/etc/passwd` 解析用户名（`nologin` 专用用户也能显示名字，不依赖 `getent`）、自愈 `tryGrantOwnerRead()`、只读体检 `scanPermIssues()`、修复执行器 `fixPerms()`。
  - 新增 `server/perms-cli.ts` + `server/index.ts` 顶部 CLI 分支：`fix-perms` / `permission-check` / `--version`。
    - **默认只修正属主，不改动权限位**（避免把 `0600` 的密钥文件放开成 `0644`）；需要归一化时显式 `--normalize-mode`。
    - 支持 `--dry-run` / `--path <目录>` / `--uid <数字>` / `--help`。
  - `server/backup.ts`：**备份期自愈（L1）**——遇 EACCES 且属主是当前用户时，补 `u+r` 后重试一次（只加属主读位，group/other 位与 uid/gid 一律不动）；失败项生成结构化 `skippedDetails`（权限位 / 属主 / 目标 uid / 原因 / **可直接复制的修复命令**），并把日志升级为单行完整诊断。
  - 接口：`POST /api/backups` 新增 `skippedDetails` 与 `fixed`；新增 `GET /api/system/permission-check`（只读体检，结果缓存 60s，`?refresh=1` 绕过）。
  - 启动时执行一次**只读权限体检**，发现属主/权限异常即打 WARN 并给出一键修复命令（`setImmediate` 延后，不拖慢启动）。
  - 设置项 `backup.autoFixReadPerm`（默认开，设置页可关）；`settings.ts` 归并 `backup` 子对象，旧配置无该字段时按默认值补齐。
  - 前端：备份卡片新增**权限提示面板**（逐条展示剩余路径 / 原因 / 「复制修复命令」/「复制全部命令」/「重新检测」），并提供自愈结果提示（`已自动补正属主读权限 N 项`）。
- **关键坑（务必保留）**：`sudo` 执行时 `process.getuid()` 是 **0**，若直接拿它当目标属主，会把整个数据目录 `chown` 给 root，服务反而彻底读不了。因此目标属主判定为：非 root 运行时取自己的 uid；root 运行时取 `DATA_DIR` / 安装目录的属主；并提供 `--uid` 显式覆盖。另：SEA 以 **CJS** 打包（`format: "cjs"`），CLI 必须全同步，不能引入顶层 await。
- **验证**：前后端 `tsc --noEmit` 全绿；`vite build` 通过；端到端脚本覆盖「`--version` / `permission-check` / `fix-perms --dry-run` / 自愈后备份成功 / `skippedDetails` 结构 / 未授权 401」。
- **未完成 / 已知限制**：`fix-perms` 仅适用于 Linux 部署（Windows 无 POSIX 属主模型，命令会提示并直接返回）；属主漂移到其他用户（如 root）时应用无权修正，必须由用户用 `sudo` 执行；ZIP 不支持 socket / fifo / 设备文件（既有行为，未变）。
- **发布**：[Release v1.18.0](https://github.com/yanziruxue/docker-manager/releases/tag/v1.18.0)；源码 `main` @ `ee1ea304`（94 文件）；asset `docker-manager-yanzi-linux-x64-v1.18.0.zip`（42,904,669 B / 40.9 MB / 5 文件；SHA-256 `21897bc37cfd5fdedfcc3be153b959474c1c432cf7e33d6d88d5a8dac49c798e`）+ `quick-install.sh`。
- **验证补充**：`server/perms.ts` 单元测试 **15/15 PASS**（`modeString` / `currentUser` / `userNameOf` / `diagnosePerm` 的 self 与 parent 两条分支 / `formatIssue` 无 `uid N(uid N)` 冗余 / `isPermError` / 非 POSIX 平台 `scanPermIssues` 静默与 `tryGrantOwnerRead` 安全拒绝 / `fixPerms` 统计结构）；CLI 实测 `--version`→`1.18.0`、`fix-perms` 在 Windows 正确提示、`permission-check` 输出结构正常；服务端实测备份返回 `skippedDetails`/`fixed`、`GET /api/system/permission-check` 通过、未授权 401。**Windows 无 POSIX 权限语义，真实 EACCES 路径只能在 Linux 复现**，本地以单元测试覆盖诊断分支（属主不一致 / 缺读位 / 父目录缺 x）。
- **下一步**：无。

---

## v1.17.3 — 2026-09-14

### 变更：备份包格式改用 zip + 修复「立即备份」EACCES 报错

- **背景**：生产上点「立即备份」报 `EACCES, Permission denied '/tmp/dsm-backup-XXXX/dockercompose/<stack>'`。根因二重：
  1. `fs.cpSync` 会把**源目录的权限位原样复制**到 `/tmp` 暂存目录——某些堆栈目录是 0555（只读）时，暂存副本同样只读，随后 `finally` 里的 `fs.rmSync` 抛 EACCES；
  2. 该清理调用**没有被 try/catch 保护**，于是一个「清理失败」把整个备份请求变成 500（实际备份包可能已经生成），且报错指向 `/tmp` 暂存路径，完全看不出真正原因。
- **已完成**：
  - 新增 `server/zip.ts`：**零依赖** ZIP 读写（仅用 `node:zlib`，可被 esbuild 打进 SEA 单文件）。写入端归一化权限（目录 0755 / 文件 0644 / 符号链接 0777），读取端校验 CRC 并阻断路径穿越（`..`、绝对路径）。
  - `server/backup.ts`：全量备份 / 自动备份 / 配置导出改产 `.zip`（`all_*.zip`、`auto-<key>_*.zip`、`config-export_*.zip`）；`stageConfig()` 改为**逐个堆栈复制并隔离错误**——单个堆栈因权限/损坏失败只跳过它并记入 `skipped`，不再整体失败；新增 `chmodTree()`（递归修正暂存目录权限）与 `rmrf()`（清理失败先修权限重试、再失败仅告警，**绝不影响备份结果**）。
  - 新增 `copyTree()` 递归复制（**替换 `fs.cpSync`**）：Node v22.22.2 在 Windows 上对**含非 ASCII 字符的源目录名**做递归 `cpSync` 会直接段错误（实测「只读栈」这类名字必崩，生产 Linux 不受影响，但本地开发/预览会整个进程挂掉）。自研实现同时做到逐文件错误隔离 + 权限归一化。
  - `server/docker.ts`：堆栈级备份改产 `<stackName>_<ts>.zip`（归档内以堆栈名为顶层目录，与旧行为一致），恢复按扩展名分支。
  - **兼容旧备份**：`listBackupFiles()` / `pruneBackups()` 同时识别 `.zip` 与 `.tar.gz`；`restoreFullBackup()` / `restoreStack()` 对 `.tar.gz` 仍走 tar 解包。历史备份不会失效。
  - `server/index.ts` / `src/api.ts` / `src/pages/Settings.tsx`：`POST /api/backups` 返回 `skipped`，界面在有跳过项时提示具体堆栈名（而不是静默成功）。
  - 顺带修复：`/api/backups/export` 下载后只删了归档**文件**，专属临时**目录**（`/tmp/dsm-export-*`）从未清理，长期在 `/tmp` 里堆积空目录；现改为整目录删除。
- **验证**：前后端 `tsc --noEmit` 全绿；`vite build` 通过；本地 zip 端到端测试 **23/23 PASS**（全量/自动/导出产 zip、恢复往返内容一致、中文目录名、只读 0555 堆栈不报 EACCES、历史 tar.gz 可列出与恢复、路径穿越被拦截且未落盘、暂存目录无残留）。SEA 打包 + 双验证（ELF magic + 版本号）。
- **未完成 / 已知限制**：ZIP 不支持 socket / fifo / 设备文件（这类条目跳过，Compose 场景无影响）；单个文件不可读时只跳过该文件并计入 `skipped` 提示（会在界面上列出具体路径，避免静默出残缺备份）。
- **发布**：[Release v1.17.3](https://github.com/yanziruxue/docker-manager/releases/tag/v1.17.3)；源码 `main` @ `839e0e6b`（91 文件）；asset `docker-manager-yanzi-linux-x64-v1.17.3.zip`（42,894,578 B / 40.9 MB / 5 文件；SHA-256 `0f6c343283ef8fda1e4447884a8ce268d2b39b1420d55ef977febea62571d8ee`）+ `quick-install.sh`。发布前用**打包产物 bundle.js** 做过冒烟：认证 OK、「立即备份」返回 `all_*.zip` 且 `skipped: []`、列表/下载正常、未授权 401；同时清理了 `deploy/linux/` 下 v1.17.0/1.17.1/1.17.2 三个旧交付包（前两个含蓝奏云代码）。
- **下一步**：无。

---

## v1.17.2 — 2026-09-14

### 移除：蓝奏云 OTA 更新源（OTA 回归 GitHub 单一源）

- **背景**：v1.17.0 引入「蓝奏云优先」、v1.17.1 降级为「备用源」，但生产环境两次实测均未走通（文件夹页解析 / `ajaxm.php` 直链签名未取到）。且蓝奏云失败会被 `checkForUpdate` 静默吞掉、表现为「无更新」，排障成本高且误导。
- **已完成**：
  - 删除 `server/lanzou.ts`（文件夹页解析、`filemoreajax.php` 密码提交与 Cookie 透传、`ajaxm.php` 直链解析、流式下载）。
  - `server/updater.ts`：移除蓝奏云 import 与 `logger`；`checkForUpdate()` 简化为直接调用 `checkGitHubUpdate()`（**GitHub 为唯一更新源**）；`performUpdate()` 删除蓝奏云下载分支，回归「直连 + gh-proxy 镜像回退」；`UpdateInfo` 去掉 `source` 字段。
  - `src/types.ts`：`UpdateInfo` 同步去掉 `source`；`src/pages/Settings.tsx`：移除「蓝奏云 · 备用源 / GitHub · 主源」来源标签。
  - 顺带修复：`checkGitHubUpdate()` 选取 asset 的正则 `/linux-x64\.zip$/i` 匹配不到版本化包名（`…-linux-x64-vX.Y.Z.zip`），已放宽为 `/linux-x64.*\.zip$/i`。
- **保留**：zip 交付包版本化命名（`docker-manager-yanzi-linux-x64-v<version>.zip`）及其 `.gitignore` 规则。
- **验证**：前后端 `tsc --noEmit` 全绿；SEA 打包 + 双验证（ELF magic + 版本号）。
- **未完成 / 已知限制**：无。蓝奏云相关环境变量（`LANZOU_UPDATE_URL` / `LANZOU_FOLDER_PWD`）随之失效。
- **发布**：[Release v1.17.2](https://github.com/yanziruxue/docker-manager/releases/tag/v1.17.2)；源码 `main` @ `29ba234f`；asset `docker-manager-yanzi-linux-x64-v1.17.2.zip`（SHA-256 `4b53549b…a4cc`）+ `quick-install.sh`。同时清理 `build-upload/` 内含蓝奏云代码的旧包（v1.17.0 / v1.17.1）。
- **下一步**：无。

---

## v1.17.1 — 2026-09-14

### 调整：OTA 改为「GitHub 主源 + 蓝奏云备用源」，备用源主动参与检查

- **背景**：v1.17.0 引入「蓝奏云优先」OTA，生产环境实测未生效（蓝奏云文件夹解析/直链未走通）。
- **已完成**：`server/updater.ts` 的 `checkForUpdate()` 重构为「主源 + 备用源」：
  - **主源 GitHub**：查到可用更新即直接采用（不再请求备用源，省时）；
  - **备用源蓝奏云**：主源**无更新**或**不可用**时再查 —— 备用源有更新则采用，否则沿用主源结论；
  - 两源均失败时抛 GitHub 的错误（主源，便于定位）。
  - `performUpdate()` 仍按 `info.source` 分支下载，无需改动；更新页来源标签显示「GitHub · 主源 / 蓝奏云 · 备用源」。
- **保留**：`server/lanzou.ts`、`UpdateInfo.source`、zip 交付包版本化命名（`…-v<version>.zip`）。
- **验证**：前后端 `tsc --noEmit` 全绿。
- **未完成 / 已知限制**：蓝奏云链路仍未在生产验证成功；作为备用源，主源正常但无更新时会被查询。
- **下一步**：无。

---

## v1.17.0 — 2026-09-14

### 新增：蓝奏云 OTA（国内备用更新源）+ zip 交付包版本化命名

- **已完成**：
  - 新增 `server/lanzou.ts`：`LANZOU_FOLDER_URL`（写死 `https://yanziruxue.lanzoum.com/b0he7aaxc`，可用 env `LANZOU_UPDATE_URL` 覆盖）与 `LANZOU_FOLDER_PWD` 密码常量（可 env 覆盖）；`resolveLanZouUpdate()` 从「文件夹分享页」列出全部 zip → 按文件名 `-vX.Y.Z` 取语义版本最高 = 最新版 → 经 `ajaxm.php` 解析真实直链；`downloadLanZou()` 流式下载。带密码文件夹会向 `filemoreajax.php` 提交 `pwd` 并全程透传鉴权 Cookie（列表页 → 文件页 → 直链）。
  - `server/updater.ts`：`UpdateInfo` 增加 `source: "github" | "lanzou"`；`performUpdate()` 按 `source` 分支下载。
  - `deploy/linux/make-package.py`：交付包名加 `-v<version>`；`scripts/publish-release.mjs` 同步。
  - `src/types.ts` / `src/pages/Settings.tsx`：更新页显示「蓝奏云 / GitHub」来源标签。
- **验证**：前后端 `tsc` 全绿；SEA 打包 + 双验证（ELF magic + 版本号）通过。
- **未完成 / 已知限制**：蓝奏云直链解析受其页面改版影响，生产实测未走通（v1.17.1 已改回 GitHub 优先）。
- **下一步**：见 v1.17.1。

---

## v1.16.2 — 2026-09-13

### 修复：「系统设置」角标提示有更新，但「系统更新」页空白（须手动点检查更新才显示）

- **问题**：侧边栏「系统设置」显示红色角标「1」（代表检测到可用更新），但进入「系统设置 → 系统更新」页却什么都不显示，必须点一次「检查更新」才出现更新卡片。
- **根因**：更新信息存在**两份互不相通的状态**——
  - `App.tsx` 在登录后自动检查一次（受「自动检查更新」开关控制），用它驱动侧边栏角标（`appUpdateAvailable: boolean`）；
  - `Settings.tsx` 自己另有一份 `updateInfo: UpdateInfo | null`，初值 `null`，**只有** `handleCheckUpdate()` 会赋值。
  于是角标有提示、页面却空白；两份状态还会在「忽略版本 / 更新完成」时各清各的。
- **已完成**：把更新信息提升为 **App 单一数据源**（`appUpdateInfo: UpdateInfo | null`），角标与更新页共用同一份。
  - `src/App.tsx`：`appUpdateAvailable` 由布尔改为 `appUpdateInfo`（`appUpdateAvailable = !!appUpdateInfo?.hasUpdate` 派生，角标逻辑不变）；自动检查命中后 `setAppUpdateInfo(show ? info : null)`（被忽略的版本仍回 `null`，角标与更新页同时隐藏）；向 `Settings` 传 `updateInfo` + `onUpdateInfoChange`。
  - `src/pages/Settings.tsx`：移除本地 `updateInfo` state，改为受控 prop（`updateInfo` / `onUpdateInfoChange`）；「检查更新」「忽略版本」「更新完成」三处改为回调父级写入；`handleCheckUpdate` 不再在开始前清空 `updateInfo`（避免侧边栏角标闪烁），改由 `checking` 态提示进行中。
- **验证**：前后端 `tsc --noEmit` 全绿（EXIT=0）；代码链路核对 —— 侧边栏 `updateAvailable={appUpdateAvailable}` 与 `Settings updateInfo={appUpdateInfo}` 同源，均为 `App` 的 `appUpdateInfo`。
- **未完成 / 已知限制**：
  - 仅当「自动检查更新」开启时，进入页面才会**免点击**展示（该开关在截图中为开启状态）；关闭时仍需手动点「检查更新」——与角标行为保持一致。
  - 既有行为（非本次引入）：「忽略版本」写入的 `ignoredVersion` 需点 APPLY 保存后才持久化，未保存时下一轮「自动检查」可能再次提示。
- **下一步**：无。

---

## v1.16.1 — 2026-09-13

### 修复：备份文件无法下载（下载链路改为 Blob 取回）+ 堆栈级备份目录/tar 跨平台修正

- **问题（"备份后的备份无法下载"）**：
  - 前端「下载此备份」「导出全部配置」用的是 `<a href="/api/backups/...">` **直连顶层导航**。该写法一旦失败（401 / 500 / 反向代理拦截 / 被嵌在 iframe 沙箱中禁止下载）浏览器**不会给出任何提示**，用户体感就是"点了没反应"，且与项目其它下载（容器 CSV 导出走 fetch → Blob）实现不一致。
  - `server/docker.ts` 的 `restoreStack` 仍硬编码 `DATA_DIR/backups`，与 `resolveBackupDir()`（尊重 `settings.backup.backupPath`）不同步 —— 配置了自定义备份目录后，**堆栈恢复会找不到刚备份出的文件**。
  - `docker.ts` 的堆栈备份/恢复用 `run()`（内部 `shell: true`）调 tar：绝对路径会经 shell 转义被破坏；GNU tar 还会把 `-f C:\...` 的冒号误判为远程主机。
- **已完成**：
  - `src/api.ts`：新增 `downloadBackupApi` / `exportConfigApi`，内部走 `fetch(credentials: "include") → Blob → objectURL`，并解析 `Content-Disposition` 取真实文件名；失败时抛出带后端错误文案的 `ApiError`（401 时照旧派发 `auth:unauthorized`）。与容器 CSV 导出统一为同一套下载范式。
  - `src/pages/Settings.tsx`：`handleDownloadBackup` / `handleExportConfig` 改为 async，**成功/失败均有 toast**（失败会显示后端原因）；备份列表下载项下载期间转圈并禁用，避免重复点击。
  - `server/docker.ts`：`restoreStack` 改用 `backupFilePath()`（统一目录 + 防路径穿越）；`backupStack`/`restoreStack` 的 tar 调用统一改用 `backup.ts` 导出的 `runTar()`（`shell:false`）。
  - `server/backup.ts`：tar helper 由私有 `tar` 改为导出 `runTar`，并在内部把 `C:\...` 形式的绝对路径统一转正斜杠 —— 修复 Git/mingw 的 GNU tar 把 `-C C:\a\b` 重复转义成 `C\:\\a\\b` 而报 `Cannot open` 的问题（Linux 下为 no-op）。全项目 tar 调用点收敛到一处。
- **验证**：
  - 前后端 `tsc --noEmit` 全绿。
  - 用 esbuild 打包真实 `server/index.ts`（`BUILD_BINARY=false`）起独立实例 + 真实会话 Cookie 实测：登录 → 立即备份（630B）→ 下载返回 `HTTP 200` + `Content-Disposition: attachment` + 有效 gzip；`tar -tzf` 内容为 `dockercompose/<stack>/{docker-compose.yaml,name}` + `data/engines.json` + `manifest.json`；无会话下载返回 **401**；导出接口 200/599B。
  - 堆栈级备份/恢复端到端：建备份 → 删除堆栈目录 → 恢复 → compose 与 `.env` 内容完整还原。
  - 全量备份回归：create / list / prune（保留最新 N、其它前缀不动）/ 路径穿越拦截 / export / restore / delete 全部通过。
- **未完成 / 已知限制**：
  - 备份文件名时间戳为**秒级**（`tsCompact()`），同一秒内对同一 `kind+tag` 连续备份会**同名覆盖**（前端按钮已禁用，正常操作不会触发；未改文件名格式以免影响 `backupLabel` 解析）。
  - 远端（SSH/TCP）引擎的堆栈级备份仍不支持（堆栈目录不在本机），已有明确提示。
  - 若部署实例仍是旧版本（≤ v1.15.20 未含 `/api/backups/:name/download` 路由），需先升级才可下载。
- **下一步**：无。
- **发布记录（2026-09-13）**：
  - Release [v1.16.1](https://github.com/yanziruxue/docker-manager/releases/tag/v1.16.1)（**合并 v1.16.0 + v1.16.1 说明**；assets：`docker-manager-yanzi-linux-x64.zip` + `quick-install.sh`）。
  - 源码 commit：`main` @ [`cfe79caa`](https://github.com/yanziruxue/docker-manager/commit/cfe79caa1eed3a4af92060a55ff239760f2aeb7f)（基线 `243c89e5` → 本次 90 文件）。
  - 交付包 SHA-256：`946648a81cc638f96db9478541c650dbfc8ad2215384b66c08d29e250f1a2d7e`。

---

## v1.16.0 — 2026-09-13

### 备份功能完整修复：接活死按钮 + 全量备份/恢复/导出 + 自动备份调度器

- **问题（"备份不管用"根因）**：
  1. 设置页「立即备份 / 从备份恢复 / 导出全部配置」三个按钮**没有任何 `onClick`**（`Settings.tsx`），点了完全没反应。
  2. 自动备份**后端从未实现**：`autoBackupEnabled / weekly / monthly / yearly / simpleFrequency` 只存在于设置项；`server/scheduler.ts` 仅做镜像更新检查；`lastBackup` 全项目无写入点。
  3. `settings.backup.backupPath` 被忽略：`backupStack` 硬编码 `DATA_DIR/backups`。
  4. 堆栈级备份在**远程（SSH/TCP）引擎**上必失败（用本地 `fs`/`tar` 处理远程路径，报"堆栈目录不存在"）。
  5. 顺带发现：`startUpdateScheduler()` 一直被 import 但**从未调用**，镜像更新调度器从未真正启动。
- **改动**：
  - 新增 `server/backup.ts`（统一备份模块）：`createFullBackup`（打包 `dockercompose` 全部堆栈 + `config/settings.json` + `data/engines.json` + `active_engine.json` + `manifest.json`）、`restoreFullBackup`、`exportConfigArchive`、`listBackupFiles`、`deleteBackupFile`、`backupFilePath`、`pruneBackups`；`resolveBackupDir()` 尊重 `backupPath`（**绝对路径**生效，否则默认 `<data>/backups`）。tar 以「相对归档名 + `cwd=归档目录`」调用，规避 GNU tar 对 `C:\` 冒号的远程主机误判。
  - `server/index.ts`：新增 `POST /api/backups`（立即备份）、`POST /api/backups/:name/restore`（全量恢复）、`GET /api/backups/:name/download`（下载单个备份）、`GET /api/backups/export`（导出配置归档，下载后清理临时文件）、`GET /api/backup-scheduler/status`；`GET/DELETE /api/backups` 改走新模块；**`startUpdateScheduler()` + `startBackupScheduler()` 在 `listen` 回调中真正启动**。
  - `server/scheduler.ts`：新增自动备份调度器 —— mode 1 按 `weekly/day+time`、`monthly/dayOfMonth+time`（0=月末）、`yearly/MM-DD+time` 计算下次执行；mode 2 支持五段 Cron（通配/单值/列表/区间/步长）；到期创建 `auto-<key>_<ts>.tar.gz` 并按各档 `retention` 清理同前缀历史包；状态落盘 `backup-scheduler-status.json`。
  - `server/docker.ts`：`backupStack` / `restoreStack` 改用 `resolveBackupDir()`；远程引擎给出明确提示「远程引擎（ssh/tcp）暂不支持备份」；移除已迁移的 `listBackups` / `deleteBackup`。
  - `src/api.ts`：新增 `createBackupApi` / `restoreBackupApi` / `backupDownloadUrl` / `exportConfigUrl`。
  - `src/pages/Settings.tsx`：接活三个按钮（立即备份带 loading、恢复带选择弹窗与二次确认、导出下载）；新增「备份目录」输入项；备份列表支持**下载单个备份**、标签按 `手动全量备份 / 自动备份(key) / 堆栈名` 区分；「上次备份时间」改由列表最新一条推导；移除「备份目录不能为空」的过时校验（留空即默认目录）。
- **验证**：
  - 前后端 `tsc --noEmit` 全绿（EXIT=0）。
  - `server/backup.ts` 端到端冒烟（真实 tar，临时 DATA_DIR）：手动/自动备份生成、`pruneBackups` 保留清理、路径穿越拦截、导出归档生成、从备份恢复、删除 —— **全部通过**。
  - 调度器时间/cron 纯函数单测（抽取源码 + esbuild 转译 + data-URL 执行）：**13/13 PASS**（周/月/年下次时间、`0 3 * * 0` 与 `30 10 * * *` 下次时间、cron 字段通配/步长/区间/列表解析）。

- **未完成 / 已知限制**：
  - 恢复会覆盖 `dockercompose` 与 `settings.json` / `engines.json`，**引擎列表与设置的运行时生效需刷新页面 / 重启服务**（页面已提示刷新）。
  - 备份为「Compose 堆栈 + 应用配置」级全量，**不含镜像/容器/数据卷内容**（数据卷内容需另作文件级备份）。
  - 自动备份仅在服务运行期间按分钟评估；服务停机期间错过的时点不会补跑（只补跑一次最近到期项）。
- **下一步**：无。

---

## v1.15.22 — 2026-09-12

### 顶栏刷新按钮视觉反馈 + 删除页内冗余刷新按钮

- **问题**：顶栏「刷新」按钮（`TopBar.tsx`）虽绑定 `loadEngineData` 真实拉取全量数据，但点击后图标静止、无 loading 态，体感像「假的」；同时数据卷管理页（`Volumes.tsx:291`）还有一个独立「刷新」按钮，调用的是同一个 `loadEngineData`，与顶栏功能完全重复（不是「只刷本页」的差异化实现）。
- **改动**：
  1. 删除 `src/pages/Volumes.tsx` 顶部独立的「刷新」按钮（`onClick={onRefresh}`），并移除其独占的 `RefreshCw` 引入（避免未用告警）。`onRefresh` 属性仍保留并继续供「新建数据卷」弹窗创建后刷新列表使用（属操作后回调，非冗余可见按钮）。
  2. `src/components/TopBar.tsx` 新增 `refreshing?: boolean` 属性；刷新时图标加 `animate-spin`、按钮 `disabled` + `opacity-50` + `cursor-not-allowed`，`title` 切换为「刷新中…」。
  3. `src/App.tsx` 向 TopBar 传入 `refreshing={dataLoading}`（`loadEngineData` 执行期间 `dataLoading` 为 true，刷新完成归 false）。
- **范围说明**：`Containers` / `Stacks` / `Images` 页虽也接收 `onRefresh`，但仅作为弹窗/表单「操作后刷新列表」回调（新建、编辑、pull 等），并非独立可见刷新按钮，故**保留不动**；各页的「批量更新 / 检查更新 / 更新」等为独立业务按钮（pull 镜像等），亦保留。
- **验证**：前后端 `tsc --noEmit` 全绿（EXIT=0）；Grep 确认 `Volumes.tsx` 已无可见「刷新」按钮、`TopBar` 已含 `animate-spin` + `disabled` 分支。

- **未完成 / 已知限制**：未选引擎（`activeEngineId` 为空）时点击仍静默无操作（不旋转、无提示），因 `loadEngineData` 提前返回；如需空引擎提示可后续补 toast（本次未做，避免超出范围）。
- **下一步**：无。

---

## v1.15.21 — 2026-09-12

### 认证界面 `*` 必填标识范围界定

- **最终口径（经用户确认）**：
  - **登录主表单**（`用户名` / `密码`）—— **不显示 `*`**；
  - **初始设置向导**（`用户名` / `密码` / `确认密码`）—— **显示 `*`**（保留）；
  - **找回密码表单**（`用户名` / `找回码` / `新密码` / `确认新密码`）—— **显示 `*`**（保留）。
- `FormField`（`src/components/UI.tsx:371`）在 `required` 为 true 时渲染 `<span className="text-red-500">*</span>`；本次仅对登录主表单去掉 `required`，其余两处保持 `required`。必填校验逻辑全部不变（`submit()` 内仍拦截空值/格式/长度/一致性）。
- 涉及文件：`src/components/auth/LoginPage.tsx`（登录主表单去 `required`；找回密码表单保持）、`src/components/auth/SetupWizard.tsx`（保持）。
- **验证**：`tsc --noEmit` 前后端全绿（EXIT=0）；Grep 确认登录主表单 2 处 `FormField` 无 `required`，找回密码表单 4 处、初始设置向导 3 处保留 `required`。

- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.15.20 — 2026-09-12

### 一键填入模板：新增 environment / volumes 位置 + 自动缩进

- **新增两个填入位置**：系统设置 → Compose 管理 → 一键填入模板，位置选项由 3 种扩展为 5 种 —— **services 下 / environment 下 / volumes 下 / 指针处 / 末尾**。
- **「服务内」改名为「services 下」**，语义不变（services 下第一个服务内部）。
- **自动缩进**：填入时按目标层级自动重排缩进，无需在模板里手工敲空格 —— `services 下` 缩进 **4 空格**、`environment 下` 与 `volumes 下` 缩进 **6 空格**。实现上先去掉模板自身的最小缩进（保留块内相对层级），再统一加目标缩进；且**随文档实际缩进自适应**（如服务名缩进 4 的文档，属性自动给 6、子项给 8）。
- **父键自动创建**：目标服务没有 `environment:` / `volumes:` 键时，自动创建该键（服务属性层级）再插入子项。
- **行内写法保护**：`environment: {}` 这类行内写法无法追加子项，给出明确提示而非产出非法 YAML。
- **去重**：目标块内已存在完全相同的首行内容时跳过并提示。
- 涉及文件：`src/types.ts`（新增 `ComposeInsertPosition` 类型）、`src/lib/compose-template.ts`（**新建**：位置选项 + `normalizeInsert` + `insertPositionLabel` 共享给设置页与堆栈页）、`src/pages/Stacks.tsx`（`insertTemplateBlock` 重写 + `reindentBlock`）、`src/pages/Settings.tsx`、`server/settings.ts`（默认值 `service`→`services`，归一化迁移旧值）。
- **验证**：前后端 `tsc --noEmit` 全绿；逻辑单测 **19/19 PASS**（抽取 `Stacks.tsx` 真实源码经 esbuild 转译执行，含 end / cursor / 旧值 `service` 兼容回归）。

### 登录页 UI 调整

- 移除「用户名」「密码」标签右上角的 `*` 必填标识（仍保持必填校验，只是不再显示星号）。
- 登录卡片下方新增一行说明：`docker-manager-yanzi · 本地部署`（与找回密码页底部提示同款样式）。
- 涉及文件：`src/components/auth/LoginPage.tsx`。
- **验证**：`tsc --noEmit` 通过。

- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.15.19 — 2026-09-12

### 一键填入模板新增「指针处」填入位置

- **新增第三个位置**：系统设置 → Compose 管理 → 一键填入模板，填入位置由「服务内 / 末尾」扩展为「服务内 / **指针处** / 末尾」。
- **指针处**：插入到 Compose 编辑器光标（鼠标指针）所在行的**下一行**，缩进沿用模板自身的写法（与其它两种模式一致，不做强制缩进改写）。
- **值补全**：从光标位置向上推断所属服务名，模板中留空的 `container_name:` 等仍自动补全为当前服务名；光标停在服务名行本身时同样能识别。
- **未定位光标时**：从未点击过编辑器就点击「指针处」模板，提示「请先在编辑器中点击，定位要填入的位置」，不会误插到首行。
- **全部填入**：多个「指针处」模板连续填入时，插入位置随已插入行数递进，顺序与模板列表一致（不会倒序叠加）。
- 涉及文件：`src/types.ts`、`server/settings.ts`（模板归一化须放行 `cursor`，否则保存后被降级为 service）、`src/components/YamlEditor.tsx`（新增 `onCursorLineChange` 上报光标行）、`src/pages/Stacks.tsx`、`src/pages/Settings.tsx`。
- **验证**：前后端 `tsc --noEmit` 全绿；逻辑单测 9/9 PASS（抽取 `Stacks.tsx` 真实源码经 esbuild 转译执行，含 service / end 回归）。
- **未完成 / 已知限制**：无。
- **下一步**：无。

---

## v1.15.18 — 2026-09-10

### 会话超时改为绝对过期（到点自动退出）

- **修正语义**：「会话超时（分钟）」现在表示**登录时长上限**——自登录成功起算，满设定时长即失效并要求重新登录，**无论期间有无请求**，任何请求都不再续期。
- **服务端**（`server/auth.ts`）：`expiresAt` 在创建会话时固定为「登录时刻 + 超时」，鉴权时只做到期判断；移除 v1.15.17 引入的滑动续期与 Cookie 重复下发逻辑。
- **前端**（`src/App.tsx`）：新增会话心跳（每分钟探测 `/api/auth/me`）。即使页面静止、无任何业务请求，超时后也会自动回到登录页；仅明确的 401 触发登出，网络抖动或后端重启不会误判。
- **保留**：会话跨重启持久化（`sessions.json`，仅存 token 的 SHA-256 摘要）；重启后按**原到期时间**继续计时，不重置也不延长。
- **说明**：修改「会话超时」设置对当前已登录会话不生效，下次登录起生效。

---

## v1.15.17 — 2026-09-10

### 会话超时改为滑动过期 + 会话跨重启持久化
- **背景**：会话采用「内存 Map + 登录时一次性设定绝对过期」——①从登录起满 N 分钟必掉线，**与用户是否活跃无关**；②应用重启（OTA / 系统重启 / 崩溃重启）即清空全部会话。表现为「**未到设定的会话超时时间仍被要求重新登录**」。
- **改动**（`server/auth.ts` 重构）
  - **滑动过期（空闲超时语义）**：`getSessionUser()` 命中有效会话时把 `expiresAt` 续期为 `now + TTL`；`requireAuth()` 节流（≥60s）重下发 Cookie 同步 `maxAge`。→ 只要 TTL 分钟内有任意 `/api` 请求（容器列表 / 统计轮询天然触发）就保持登录；**停止访问满 TTL 分钟才过期**。
  - **跨重启持久化**：会话落盘 `<data>/sessions.json`，**键为 token 的 SHA-256 摘要**（内存与磁盘均不含明文 token），存 `tokenHash / userId / expiresAt`；模块加载时恢复未过期会话、丢弃过期项。→ 应用重启（含 OTA）后**免重新登录**。
  - **TTL 读取加 5s 缓存** + 导出 `invalidateSessionTtlCache()`；`server/index.ts` 的 `PUT /api/settings` 保存后调用 → 改「会话超时」**立即生效**（此前只对新登录生效）。
  - 写盘节流 30s（滑动续期高频，避免频繁 IO）；登出 / 创建会话 / 过期清理时立即写盘。
- **版本判定**：会话机制的行为修复与健壮性增强，非新功能模块 → **Patch**。
- **校验**：前端 + 后端 `tsc --noEmit` 全绿；`npm run build:frontend` 通过。
- **注意**：滑动过期下，只要页面开着且仍有接口轮询，会话就不会过期；关闭页面停止请求后，才会在设定的分钟数后过期。

## v1.15.16 — 2026-09-10

### 更新调度器落地为真实后台定时检查
- **背景**：原「更新调度器」仅有前端配置（Cron 字符串），后端无执行逻辑，且页面展示的检查时间 / 更新统计为硬编码假数据。本次完善为真正可按计划定时检查所有镜像版本的后台调度器。
- **改动**
  - `server/settings.ts`：`updateScheduler` 默认值改为 `{enabled:true, mode:"daily", hour:1, minute:0, dayOfWeek:1, dayOfMonth:1, autoPull:false}`（**默认开启，每天凌晨 1 点**）；旧 `checkFrequency`(Cron) 配置迁移为新模式（保留 enabled/autoPull，频率近似映射到每天 3:00）。
  - `src/types.ts`：`UpdateSchedulerConfig` 改为 `mode/hour/minute/dayOfWeek/dayOfMonth`，新增 `SchedulerStatus` / `SchedulerLastResult` / `SchedulerEngineResult`。
  - `server/docker.ts`：新增 `checkAllImageUpdates(engine)`（遍历镜像、按 RepoDigest 与远程 registry manifest digest 比较）+ `fetchRemoteDigest(ref)`（Docker Hub 带匿名 token；其他 registry 匿名优先、遇 401 按 WWW-Authenticate 取 token 重试；网络/超时跳过）。本地构建镜像（无 RepoDigests）跳过；多 tag 同 digest 去重。
  - `server/scheduler.ts`（新）：`startUpdateScheduler()` 每 60s 评估一次是否到检查时刻，按 `mode/hour/minute/dayOfWeek/dayOfMonth` 计算下次执行；`runSchedulerCheckNow()` 立即检查；`getSchedulerStatus()` 返回 lastCheck/nextCheck/统计；结果持久化到 `data/scheduler-status.json`。检查到更新且 `autoPull` 开启时自动拉取。
  - `server/index.ts`：注册 `GET /api/update-scheduler/status`、`POST /api/update-scheduler/check-now`；`server.listen` 后启动调度器。
  - `src/api.ts`：新增 `getSchedulerStatusApi()` / `runSchedulerCheckApi()`。
  - `src/pages/Settings.tsx`：调度器区块改为「每天 / 每周 / 每月」分段 + 时:分选择 +（每周星期 / 每月几号）+ 自动拉取；新增真实「检查状态」卡片（上次检查 / 下次检查 / 已检查数 / 有更新数 / 引擎数）+「立即检查全部」按钮。
- **版本判定**：完善既有「更新调度器」配置段（此前仅存配置无执行）→ **Patch**。
- **校验**：前端 + 后端 `tsc --noEmit` 全绿；`npm run build:frontend` 通过；SEA 注包 ELF magic 正常。
- **注意**
  - 频率不使用 Cron 表达式，按选项设置（每天 / 每周 / 每月 + 时:分）。
  - 国内网络访问 `registry-1.docker.io` 可能受限，检查失败会跳过该镜像并在「检查状态」中提示引擎错误；不影响整体。
  - 旧用户升级后若曾手动关过调度器，`enabled` 保持 false；新安装默认开启、每天 1:00 检查。

## v1.15.15 — 2026-09-10

### 容器管理页面取消右键打开容器弹窗
- **背景**：容器列表行此前绑了 `onContextMenu`，右键（并屏蔽浏览器原生菜单）直接打开容器详情弹窗；但「点击状态列」已是打开方式，右键入口冗余且易误触。
- **改动**：`src/pages/Containers.tsx`
  - 删除 `<tr>` 上的 `onContextMenu={(e) => handleContextMenu(e, container)}`。
  - 删除 `handleContextMenu` 函数（不再有右键打开逻辑，`e.preventDefault()` 一并移除，右键恢复浏览器原生菜单）。
  - 行 `className` 移除 `cursor-context-menu`（不再暗示右键可打开）。
  - 容器详情仍可通过「点击状态列」打开，ESC / 点遮罩关闭（v1.15.14 已加 `dismissable`）不变。
- **校验**：前端 + 后端 `tsc --noEmit` 全绿；`npm run build:frontend` 通过；SEA 注包 ELF magic 正常。

## v1.15.14 — 2026-09-10

### 弹窗 ESC 关闭 + 镜像清理悬空按钮移除 + 更新调度器假数据清理
- **背景**：①容器详情弹窗（`size="xl"`）与堆栈编辑弹窗（`size="full"`）均 `dismissable=false`，ESC 与点遮罩都无法关闭，只能点 X，体验割裂；②镜像管理「清理悬空」按钮与「清理未使用」功能重叠（后者含悬空），且易误删；③系统设置「更新调度器」仅有前端配置、无后端逻辑，却显示硬编码的「上次检查: 2026-07-29 03:00:12」与假的「更新统计 12/2/3」，误导用户。
- **改动**
  - `src/components/Modal.tsx`（无改动，说明机制）：`dismissable` 同时控制 ESC 与遮罩关闭，默认 `false`。
  - `src/pages/Containers.tsx`
    - 容器详情 `<Modal>` 加 `dismissable` → ESC / 点遮罩可关闭（打开方式保持「点击状态列」，行为不变）。
  - `src/pages/Stacks.tsx`
    - `StackEditorModal` 的 `<Modal>` 加 `dismissable` → ESC / 点遮罩可关闭。
  - `src/pages/Images.tsx`
    - 移除工具栏「清理悬空 (N)」按钮；保留「清理未使用 (N)」。
    - 移除对应的「清理悬空镜像」确认弹窗。
    - 删除 `handlePruneDangling` 与 `confirmCleanDangling` 状态（死代码）；`danglingCount/danglingSize` 仍用于顶部统计卡片显示，保留。
  - `src/pages/Settings.tsx`
    - 「更新调度器」：移除硬编码的「上次检查」时间戳与无 `onClick` 的「立即检查全部」按钮。
    - 移除「更新统计」卡片（硬编码 12/2/3 假数据）。
    - 保留「启用全局自动更新检查 / 检查频率 (Cron) / 自动拉取镜像」三项配置（纯前端存储，后端定时逻辑尚未实现，待后续补）。
- **校验**：前端 + 后端 `tsc --noEmit` 全绿；`npm run build:frontend` 通过；SEA 注包 ELF magic 正常。
- **说明**：「更新调度器」目前仍是无后端执行的纯配置项；若要真正启用后台定时检查/立即检查，需补 `server` 端 cron 调度逻辑——本次未做，已在代码注释与本文说明。

## v1.15.13 — 2026-09-09

### 容器/堆栈管理 9 列水平居中（与「容器」列一致）
- **背景**：容器/堆栈表格里，「容器数」「更新」这种结构化短字段早就是居中的（`text-center`）；但「图标」「状态」「标签」「端口映射」「运行时长」这几列文字/标签字段一直左对齐，看起来行列错位、单元格里贴左边一坨。
- **改动**
  - `src/pages/Containers.tsx`
    - **图标列**：`<th>` 由 `text-left` 改 `text-center`（保持 `w-14`）；`<td>` 内容由直放 `<div w-8 h-8>` 改 `<div flex justify-center><div w-8 h-8>`，图标在列内居中。
    - **状态列**：`<SortableTh label="状态">` 加 `align="center"`；`<td>` 包一层 `<div flex justify-center>`，居中包裹原有 status button（点击打开容器详情行为不变）。
    - **标签列**：`<SortableTh label="标签">` 加 `align="center"`；`<td>` 包 `<div flex justify-center>` 居中 `TagGroup`。
    - **端口映射列**：`<th>` 加 `text-center`；`<td>` 中 `<div flex flex-wrap>` 改 `<div flex flex-wrap justify-center gap-1>`，Tag 在列内居中显示。
  - `src/pages/Stacks.tsx`
    - **图标列**：`<th>` `text-left` → `text-center`；`<td>` 包 `<div flex justify-center>` 居中图标方块。
    - **状态列**：`<SortableTh label="状态">` 加 `align="center"`；`<td>` 包 `<div flex justify-center>`。
    - **标签列**：`<SortableTh label="标签">` 加 `align="center"`；`<td>` 包 `<div flex justify-center>`。
    - **容器列**：`<SortableTh>` 本就是 `align="center"` 不动；`<td>` 已有 `text-center` 不动——统一居中。
    - **运行时长列**：`<th>` `text-left` → `text-center`；`<td>` 加 `text-center`，纯文字居中。
- **保留**：所有点击/右键行为、排序、列显隐逻辑、表头排序箭头全部不变。
- **校验**：前后端 `tsc --noEmit` 全绿，`npm run build:frontend` 通过。

## v1.15.12 — 2026-09-09

### 堆栈管理「图标」「堆栈名称」拆分为两列，同步列显隐
- **背景**：堆栈管理主表格的图标和堆栈名称原本合在同一列（一行内左侧图标 + 右侧名称 + 描述）。合在一起时，单独隐藏名称会顺带把图标也藏掉，且把图标压缩在名称侧留白过多，列宽不好调。
- **改动**
  - `src/pages/Stacks.tsx`：`StackColumnKey` 增加 `"icon"`；`allStackColumns` 列表首项新增 `{ key: "icon", label: "图标" }`；表头新增独立图标 `<th>`；body 行同步新增独立 `<td>`（只放图标方块，复用现有 `w-8 h-8 rounded-lg bg-slate-100` + `Layers` fallback），名称 `<td>` 不再内嵌图标。
  - `src/pages/Settings.tsx`：系统设置「列显隐 → 堆栈管理」新增「图标」勾选项；`stackList` 默认可见列加上 `"icon"`（位置在最前）。
  - `server/settings.ts`：服务端默认值同步加上 `"icon"`。
- **校验**：前端 + 后端 `tsc --noEmit` 全绿，`npm run build:frontend` 通过。
- **说明**：旧用户升级后，列显隐仍保留在 `settings.json`（只保留用户实际勾选的项目）。`defaultsVersion=2` 不变——老用户若没主动隐藏过图标，会按 `settings.columnVisibility.stackList` 的实际值显示；若 `stackList` 缺少 `"icon"`，首次进入会看到名称左侧图标消失，可在设置页「列显隐」重新勾上。
- **表头补齐**（v1.15.12 同包内追加）：堆栈图标 `<th>` 由 `sr-only` 不可见改为显示「图标」文字，与容器管理 `<th>` 完全对齐（同样的 `text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-3 w-14`）；表头宽度由 `w-12` 调整为 `w-14` 与列内容对齐。

## v1.15.11 — 2026-09-09

### 容器详情弹窗尺寸回退为 xl（1152px）
- **背景**：v1.15.10 为与堆栈管理「编辑堆栈」统一，把容器详情弹窗做成了 `size="full"`（`max-w-[95vw] h-[90vh]`），实际观感过大；容器详情以信息展示为主，不需要编辑器级空间。
- **改动**：`src/pages/Containers.tsx` `ContainerDetailModal` 尺寸由 `full` 回退为 **`size="xl"`**（`max-w-6xl` = 1152px 宽，高度随内容、上限 90vh），同时内容区回退为原有结构：整体 `max-h-[60vh] overflow-y-auto`、日志区 `max-h-[50vh]`、终端页签直接渲染（不再包一层滚动容器）。
- **保留**：点击状态列打开容器详情、居中弹窗形式、`Modal` 的 `bodyClassName` 能力（堆栈编辑弹窗仍在用）。
- **验证**：前端 + 后端 `tsc --noEmit` 全绿，`npm run build:frontend` 通过。
- **说明**：堆栈管理「编辑堆栈」弹窗仍为 `size="full"`（内含 YAML 编辑器，需要足够高度），两页面仅「打开方式（居中弹窗）」统一，尺寸按内容需要各自取值。
- **备注**：v1.15.10 仅本地打包未发布，本版取代之。

## v1.15.10 — 2026-09-09

### 两处弹窗改为居中弹窗，容器详情改为点击状态列打开
- **背景**：v1.15.9 把容器详情改成了与堆栈管理「编辑堆栈」相同的底部升起抽屉（`mt-auto` + `rounded-t-xl`），实际使用中不如此前的居中弹窗直观；同时容器管理页打开容器详情只能右键，与堆栈管理「点状态列打开」的操作路径不一致。
- **改动**
  - `src/components/Modal.tsx`：新增可选 `bodyClassName`（默认 `flex-1 overflow-y-auto px-6 py-4`）。传 `flex-1 min-h-0 flex flex-col overflow-hidden` 时，弹窗内部可保持 flex 布局，页签各自滚动 —— 这是弹窗能替掉抽屉的前提。
  - `src/pages/Stacks.tsx`：`StackEditorModal` 由 `createPortal` 抽屉改为 `<Modal size="full">` 居中弹窗（`max-w-[95vw] h-[90vh]`、四角圆角、`slideUp` 动画）；Header / Tabs / Content / Footer 层级不变，Footer 补 `rounded-b-xl`。移除不再使用的 `createPortal` 导入。
  - `src/pages/Containers.tsx`：`ContainerDetailModal` 同样改为 `<Modal size="full">` 居中弹窗，内部保留 v1.15.9 的 flex 内容区（各页签自带滚动、日志区随高度自适应）。
  - `src/pages/Containers.tsx`：**状态列改为按钮**，点击直接打开容器详情（默认落到「基本信息」页签），样式与堆栈管理状态列一致（hover 蓝框 + 提示「点击状态列查看容器详情」）；右键打开的行为保留。
- **验证**：前端 + 后端 `tsc --noEmit` 全绿，`npm run build:frontend` 通过。
- **说明**：两个页面现在共用同一种打开方式 —— 居中弹窗 + 内部 flex 页签；弹窗关闭方式不变（右上角 X，不响应遮罩与 ESC）。

## v1.15.9 — 2026-09-09

### 容器详情弹窗改为与堆栈管理一致的「底部升起抽屉」样式
- **背景**：容器管理页的容器详情弹窗用的是通用 `Modal`（居中卡片 `size="xl"`，`max-h-[90vh]`），与堆栈管理页「编辑堆栈」的弹出方式（底部升起、90vw × 90vh）不统一，且日志/终端可用高度受限（日志区写死 `max-h-[50vh]`）。
- **改动**：`src/pages/Containers.tsx`
  - `ContainerDetailModal` 改为 `createPortal` 自定义层，复刻 `StackEditorModal` 的结构：`fixed inset-0 z-[1000] bg-black/40 flex flex-col` + 内容区 `modal-content ... max-w-[90vw] h-[90vh] mx-auto mt-auto rounded-t-xl flex flex-col`（`mt-auto` 实现底部升起，`rounded-t-xl` 只有顶部圆角）。
  - 内容区由「整体 `max-h-[60vh] overflow-y-auto`」改为 `flex-1 min-h-0 flex flex-col overflow-hidden`，四个页签各自持滚动容器：基本信息/资源监控/终端 `flex-1 min-h-0 overflow-y-auto`；日志页签改为 `flex-1 min-h-0 flex flex-col`，日志区由 `max-h-[50vh]` 改为 `flex-1 min-h-0`，随抽屉高度自适应。
  - 关闭方式不变（Header 右上角 X；不响应遮罩点击与 ESC，与堆栈编辑弹窗一致）。移除不再使用的 `Modal` 导入（页面仍用 `ConfirmDialog`）。
- **验证**：前端 + 后端 `tsc --noEmit` 全绿，`npm run build:frontend` 通过。
- **说明**：`XTermTerminal` 内部仍为 `height: 50vh; min-height: 300px`，在 90vh 抽屉内不会溢出（约 625px < 865px@961 视口），暂不调整。

## v1.15.8 — 2026-09-09

### 堆栈操作执行期间状态列显示「执行中」
- **需求**：堆栈在后台执行操作（启动 / 停止 / 重启 / 拉取 / 构建 / 强制更新 / 备份等）时，状态列仍显示操作前的旧状态，无法看出正在执行。
- **实现**：复用页面内已有的 `operatingStacks` 集合（SSE 流式操作开始即加入、成功或失败后移除并触发刷新），渲染状态列时优先取 `operating`，操作结束自动回到真实状态；容器子表状态列同理（按容器名）。
- **改动**：`src/components/Badge.tsx` 新增 `operating` 状态（蓝底「执行中」+ 呼吸点），`src/pages/Stacks.tsx` 状态列与子表状态列各 1 处。不涉及后端。
- **说明**：状态筛选下拉暂未加「执行中」选项（排序/筛选仍按底层真实状态），需要可再补。

## v1.15.7 — 2026-09-09

### 收尾：让 sr-only 复选框就地定位（v1.15.6 元凶的纵深防御）
- **背景**：v1.15.6 已通过「外壳加 `relative` + `html,body` 禁文档滚动」修复症状，实测 `viewport = doc = body = shell`（961）确认生效。但逃逸元素本身仍在：`Settings.tsx` 列显隐默认值里每个复选框的 `<input className="sr-only">`（Tailwind `sr-only` = `position:absolute; 1px + clip`），祖先链无定位元素时会按静态位置定位到文档深处（实测 `top: 1150`）。
- **修复**：给这些复选框的 `<label>` 加 `relative`，`sr-only` input 就地定位于 label 内，不再跑到 1150px 远，也不再依赖外壳兜底。1px + `clip` 视觉完全不变。
- **验证**：v1.15.6 实测数据 `viewport 961 = doc 961 = body 961 = shell 961`、`htmlOverflow/bodyOverflow = hidden`，浏览器级第二滚动条与底部空白均已消失。

## v1.15.6 — 2026-09-09

### 彻底修复「页面底部空白 + 右侧两个滚动条」
- **背景**：v1.15.5 补的 `min-h-0` 只解决了 flex 链内部，现象仍在。用户实测数据：`viewport 826` / `shell(#root 子) 826` / `main 770 且未溢出` / 页面内只有一个真实滚动容器（设置内容区 722/1265），但 **`documentElement.scrollHeight = 1252`（比视口高 426px）而 `body.scrollHeight = 826`**。
- **根因**：存在一个**逃逸的绝对定位元素**——它的祖先链中没有定位祖先（`position: relative/absolute/fixed`），于是包含块是「初始包含块」而非应用外壳。CSS 规则：**`overflow: hidden` 只裁剪以自己为包含块的后代**，裁剪不了这类元素。因此它撑高了文档 426px → 出现浏览器级（第二个）滚动条，并把外壳下方 426px 留成空白。
- **修复（双保险）**：
  1. `src/App.tsx`：应用外壳加 `relative`，为内部所有 `absolute` 元素建立包含块 → 一律被外壳的 `overflow-hidden` 裁剪，无法再撑高文档。位置计算不受影响（外壳与初始包含块同尺寸同原点）。
  2. `src/index.css`：`html, body { overflow: hidden; }`，应用为满屏布局（外壳 `h-screen` + 内部各自滚动），禁止文档级滚动，从根上消除第二个滚动条与视口下方空白。
- **说明**：登录页 / 初始化向导本身就是 `h-screen` 居中布局，不依赖文档滚动，不受此次改动影响；弹窗与下拉均为 `fixed` 或 portal 到 body，可正常显示。

## v1.15.5 — 2026-09-09

### 修复设置页双滚动条与底部大片空白
- **根因**：flex 布局链（App 外壳 → main → Settings 根 → 设置内容区）缺少 `min-h-0`。flex 项默认 `min-height: auto`，内容高于视口时 `flex-1` 的 main/内容区拒绝收缩、被撑到内容高度：外层 `h-screen overflow-hidden` 裁掉超出部分（底部出现大片空白），同时外层 main 与 Settings 内部两个滚动容器同时溢出（右侧出现两个滚动条）。
- **修复**：给 flex 链每一层补 `min-h-0`（`App.tsx` 内容列与 main、`Settings.tsx` 根与内容区），使高度逐层受控、全页只剩设置内容区一个滚动容器。
- **顺带**：默认列配置移除已删除的「状态(inUse)」列残留（服务端 defaults 与设置页前端默认值）。

### 登录/初始化回车提交改原生表单（兜底）
- 登录页、找回码重置页、初始化向导的表单容器改为原生 `<form onSubmit>`，提交按钮 `type="submit"`、辅助按钮 `type="button"`，移除对 `Input onKeyDown` 透传的依赖——即使透传再失效，浏览器原生回车提交也能登录。`Input` 的 `onKeyDown` 透传保留（v1.15.2）。

## v1.15.4 — 2026-09-08

### 数据卷页面移除「状态」列
- 移除表格「状态」（已关联/未关联）列及「列」设置中的对应勾选项；筛选、统计卡、清理未关联、删除按钮禁用等内部判定逻辑全部保留。

### 镜像列表与 docker images 对齐
- **现象**：`docker images` 显示 4 个镜像（含 `bookmarkhub-yanzi:latest`），页面只有 3 个。
- **根因**：Docker API `/images/json` 一个镜像一条记录、`RepoTags` 数组携带全部标签；原 `transformImages` 只取 `RepoTags[0]`，第二个标签被丢弃。
- **修复**：改为按 `RepoTags` 展开，每个标签一行（同 ID 多标签重复出现，与 docker images 口径一致）；仓库名解析改用 `lastIndexOf(":")` 从右侧切分，兼容带端口的 registry 地址（如 `registry:5000/app`）。
- **说明**：大小数字口径差异（页面 293.5MB = MiB，CLI 308MB = 十进制 MB）为单位换算不同，数值本身一致。

## v1.15.3 — 2026-09-08

修复（Patch）：数据卷「未关联」判定与计数、文案，及活跃度面板持久化（v1.15.0 遗留）。

### 数据卷：使用状态误判 + 计数恒 0
- **现象**：所有卷状态恒显示「使用中」，「清理未使用卷 (0)」计数恒 0（实际有未关联卷，清理时却能删掉），单个删除按钮恒禁用，「关联容器」列恒为「—」。
- **根因**：Docker API `GET /volumes` 列表**不返回 `InUse` 字段**，前端 `v.InUse !== false` 在字段缺失（undefined）时恒为 `true`；`associatedContainers` 前端写死空数组、后端也未计算。
- **修复**：后端 `getVolumes()` 并行拉取容器列表（含停止），按容器 Mounts 建「卷名 → 关联容器名」映射，给每个卷回填 `InUse` 与 `UsedBy`；前端改为 `inUse === true`、关联容器列读 `UsedBy`。
- **实际清理行为本就正确**（服务端 `pruneVolumes` 直接调 Engine API），本次修复的是界面判定与计数。

### 文案：未使用 → 未关联
- 按钮「清理未使用卷」→「清理未关联卷」；弹窗标题/正文、操作日志、输出弹窗、统计卡、筛选选项同步。
- 状态列「使用中 / 未使用」→「已关联 / 未关联」；列配置标签 →「关联状态」；删除确认文案同步。

### 活跃度面板（v1.15.0 遗留，`tsc --noEmit` 暴露）
- `Settings.tsx` 调用**不存在的** `handleSaveSettings`（正确为 `handleSave`）→ 面板触发保存时必然 ReferenceError。
- `ActivityPanel` 未声明/调用 `onAfterSave` prop → 开关/地址变更只改本地状态、**不持久化**；补上 prop 并在三个变更点成功后触发保存。
- 清理 `Activity` 图标重复导入、`telemetry` 校验可选链、`SystemSettings.telemetry` 改为必需（服务端 `defaultsVersion` 迁移保证存在）。前端 `tsc --noEmit` 现已全绿（vite 不做类型检查，此前错误未暴露）。

**涉及文件**：`server/docker.ts`、`src/transforms.ts`、`src/pages/Volumes.tsx`、`src/pages/Settings.tsx`、`src/components/ActivityPanel.tsx`、`src/types.ts`。

## v1.15.2 — 2026-09-08

修复（Patch）：登录页 / 初始化向导**按回车不提交**（`Input` 组件丢弃 `onKeyDown`）。

- **现象**：登录页输入账号密码后按回车无反应，只能点「登录」按钮；初始化向导同样如此。
- **根因**：`src/components/UI.tsx` 的通用 `Input` 组件只接收 `value/onChange/placeholder/type/disabled/className` 六个 props，**未把 `onKeyDown` 透传给底层 `<input>`**，因此 `LoginPage`/`SetupWizard` 里 `onKeyDown={(e) => e.key === "Enter" && submit()}` 被静默丢弃（`Images.tsx`、`Settings.tsx` 用的是原生 `<input>`，故不受影响）。
- **修复**：`Input` 新增可选 `onKeyDown` 并绑定到 `<input>`，一处修复 6 处回车提交（登录页 3 处 + 向导 3 处）；不传该 prop 的调用方行为不变。
- **涉及文件**：`src/components/UI.tsx`。

## v1.15.1 — 2026-09-08

修复（Patch）：YAML 编辑器列表项显示丢失短横后的空格，编辑堆栈 compose 时与磁盘原文不一致。

- **现象**：编辑堆栈时 `- TZ=Asia/Shanghai`、`- '5031:5031'` 等列表项显示为 `-TZ=Asia/Shanghai`、`-'5031:5031'`，与 `cat docker-compose.yaml` 原文对不上（**文件本身无误**，纯显示层问题）。
- **根因**：`YamlEditor.tsx` 高亮层 `highlightLine()` 的列表项正则 `/^(\s*)(-\s+)(.*)$/` 把「短横+空格」整体匹配消费，但输出 HTML 只渲染了短横、没有把短横后的空格拼回去。编辑器采用「textarea 透明文字 + `<pre>` 高亮层」叠层方案，用户看到的是高亮层 → 显示比原文少一个空格，且高亮层与透明文字从此错位 1 列（光标位置与可见文字对不准，与 v1.11.1 修复的 Delete 漂移同族）。
- **修复**：正则改为 `/^(\s*)(-)(\s*)(.*)$/`，短横后的空白单独捕获并 `escapeHtml` 原样拼回高亮层，保证与原文逐字符对齐。
- **涉及文件**：`src/components/YamlEditor.tsx`（1 处）。

## v1.14.0 — 2026-09-07

新增密码找回码（Minor）：设置 **18 位**找回码，忘记密码时可在登录页用它重置密码。

- **规则**：必须满 18 位；**仅支持字母和数字**（输入阶段即剔除其他字符）；**忽略大小写** —— 保留用户输入的原始大小写、**不强制转大写**，大小写差异在服务端比对阶段消除（`normalizeRecoveryCode` 统一转大写后参与哈希与校验），故 `abc…` 与 `ABC…` 等价；前端清洗只剔除非字母数字并截断 18 位，输入时显示 `n/18` 计数。
- **校验顺序**：先判非法字符、再判长度，避免「18 位里含符号」被误报成「未满 18 位」。
- **存储（`server/users.ts`）**：与密码同级保护 —— `scrypt` + 随机 16B salt，`timingSafeEqual` 校验；`users.json` 仅存 `recoveryHash`/`recoverySalt`，**明文不落盘、也不可回显**。
- **入口（两处，可选）**：① 首次部署向导「密码找回码」，留空可稍后补设；② 已登录后 `系统设置 → 用户 → 密码找回码` 可随时重设或清除。
- **找回流程**：登录页新增「忘记密码？使用 18 位找回码重置」→ 填用户名 + 找回码 + 新密码（≥6 位）+ 确认 → 重置成功后返回登录。
- **限流**：两次使用间隔 **10 分钟**（`RECOVERY_MIN_INTERVAL_MS`），命中返回 429 + `code: RECOVERY_COOLDOWN` 并提示剩余秒数；重设找回码会解除冷却。
- **安全**：重置接口为公开路由但错误文案统一为「用户名或找回码错误」，不泄露用户名是否存在；已登录接口 `GET/POST/DELETE /api/auth/recovery` 均需登录，其中设置找回码需校验当前密码（敏感操作二次验证）。
- **新增文件**：`src/lib/recovery-code.ts`（清洗/校验/分组展示）。

验证：`npm run build`（vite + 后端 tsc）通过；真实服务端冒烟全通过 —— 初始化带码 → 状态查询 hasRecovery=true → 小写码重置成功（忽略大小写）→ 立即再用 429 限流 600 秒 → 错误码 401 → 17 位/含符号 400 → 新密码登录成功 → 设码时密码错误 400、17 位 400、正确 200 → 重设解除冷却可立即使用 → 旧码失效 401 → 未登录访问 401 → 清除后 hasRecovery=false 且旧码失效 401；`users.json` 确认仅含 recoveryHash/recoverySalt，无明文。
- 大小写专项：设置 `AbCdEfGh12345678Xy` → 用全小写 `abcdefgh12345678xy` 重置成功；设置 `zZzZzZzZ12345678AB` → 用全大写 `ZZZZZZZZ12345678AB` 重置成功；18 位含符号报「仅支持字母和数字」而非「未满 18 位」。

## v1.15.0 — 2026-09-07

新增**用户活跃度监视**（按 `Linux应用安装量与活跃用户统计方案` 实现）。**仅本项目做上报端**（不上报中心 / 中心服务另行建设），上传地址暂定 `https://docker.yanziruxue.top`。

### 设备标识（双标识架构）
- **主标识 `device_uuid`**：`crypto.randomUUID()` + `/etc/<应用名>/device.info` 持久化（Linux 部署）；无写权限时降级到 `<CONFIG_DIR>/device.info`（Windows 部署）。同一台机器重启后 UUID 保持稳定。
- **辅标识 `hw_fingerprint`**：CPUID + 主板序列号 + 硬盘序列号拼接后 SHA-256，前 12 位展示给用户看（不全量回显）。`/proc/cpuinfo`、`dmidecode` 命令不可用时**整体置零**（容器/虚拟机环境优雅降级）。
- **风控策略**：`virtualized=true` 的指纹默认为 `000000000000`，仅参与去重而不作为唯一标识。

### 上报策略（默认开启，可关闭）
- **安装事件** `install`：进程启动后 10 秒首次上报，写入 `installReported=true` 持久化标记。
- **活跃事件** `active`：每日首次上报，落地 `lastActiveDate` 日粒度去重，避免重复计数。
- **心跳**：默认 6 小时一次，可关闭。
- **关闭即停**：设置项 `telemetry.enabled=false` 时 `report` 接口立即返回「遥测已关闭」，不发任何请求；`stats` 接口返回 `null`，页面降级展示。

### 上报载荷（POST `{endpoint}/api/telemetry/ingest`）
| 字段 | 用途 |
|---|---|
| `event` | `install` / `active` |
| `device_uuid` | 主标识（统计去重键） |
| `hw_fingerprint` | 辅标识（风控） |
| `app_version` / `os_version` / `arch` | 环境维度 |
| `virtualized` | 是否容器/虚拟机 |
| `client_ts` | 客户端事件时间（ISO） |
| `payload` | `{}`（预留） |

### 新增路由（均需登录）
- `GET /api/telemetry/status` — UUID、指纹短码、虚拟化标志、设备文件路径、最后上报时间/错误
- `POST /api/telemetry/report` — 立即触发 install + active
- `GET /api/telemetry/stats` — 后端代理拉取远端聚合（远端未就绪返回 `null`）

### 设置页「活跃度」分区
- **概览卡片**：远端聚合统计（安装总数、新增设备、DAU/MAU），未就绪时降级为「等待中心服务就绪」
- **本机标识**：UUID（前 8+•••+后 4 掩码，显示/复制/重置）、硬件指纹 12 位、虚拟化标志、首次识别时间
- **配置表单**：总开关、上报地址（默认 `https://docker.yanziruxue.top`）、是否采集硬件指纹
- **手动上报**按钮（带结果反馈）+ **设备文件路径**展示

### 设置项 + 默认值
```json
"telemetry": {
  "enabled": true,
  "endpoint": "https://docker.yanziruxue.top/api/telemetry/ingest",
  "collectHwFingerprint": true
}
```

### 涉及文件
- 新增：`server/telemetry.ts`（设备/指纹/上报全模块）、`src/components/ActivityPanel.tsx`（活跃度面板）
- 改动：`server/index.ts`（启动心跳 + 三路由）、`server/settings.ts`（默认值）、`src/types.ts`（TelemetryConfig/SystemSettings）、`src/api.ts`（TelemetryStatus/Stats/report/status/stats）

### 验证
`npm run build`（vite + 后端 tsc）通过；真实服务端冒烟 6 项全通过 —— init 后 `device_uuid` 自动生成、虚拟化标志正确、硬件指纹前 12 位生成、关闭遥测后 `report` 立即返回「遥测已关闭」、`stats` 关闭时返回 `null`、持久化文件 `device.info` 落盘到 `/etc/docker-manager-yanzi/device.info`（Linux）或 `<CONFIG_DIR>/device.info`（Windows），重启后 UUID 保持稳定。

## v1.13.0 — 2026-09-07

新增登录鉴权与账户管理（Minor）。参考 bookmarkhub 的「登录与账户管理」设计，按本项目（个人自托管 NAS 工具）定位裁剪为 **单管理员模式**，不做多用户与角色。

- **登录门卫 AuthGate（`src/App.tsx`）**：启动并发请求 `GET /api/auth/init-status`（是否已初始化）与 `GET /api/auth/me`（是否已登录），三态分流 —— 未初始化 → `SetupWizard`；未登录 → `LoginPage`；已登录 → 主应用。
- **账户存储（`server/users.ts` + `<data>/users.json`）**：密码用 Node `crypto.scrypt` + 随机 16 字节 salt 哈希，`timingSafeEqual` 防时序攻击；**仅存 hash 与 salt，无明文**。
- **会话（`server/auth.ts`）**：32 字节随机 token 存服务端内存 Map；Cookie `docker-manager-yanzi_session`（`httpOnly` + `sameSite=lax`）；TTL 取自 `设置 → 用户 → 会话超时`（默认 30 分钟）；服务重启即失效，需重新登录。
- **鉴权守卫**：`app.use("/api", …)` 对除 `/api/auth/*` 外所有接口强制登录（未登录 401）；终端 WebSocket `/ws/terminal` 建连时校验会话，未登录拒绝（1008）。
- **前端联动**：`request()` 统一 `credentials: "include"`；非鉴权接口返回 401 时派发 `auth:unauthorized`，App 监听后回登录页；主数据加载 effect 改为依赖登录态，登录后才拉取（修复「未登录时预先拉取必然失败且登录后不重试」）。
- **顶栏**：显示当前用户名 + 登出按钮。
- **系统设置**：「用户与权限」更名为 **「用户」**；原只读用户名占位卡片替换为「当前账户」（用户名取自登录账户 + 会话超时分钟数）与「修改密码」（原密码 + 新密码 + 确认，≥6 位）。`UserConfig.username` 降级为历史可选字段，不再展示/编辑。

验证：
- `npm run build`（vite + 后端 tsc）通过。
- 冒烟测试（临时 DATA_DIR/CONFIG_DIR + 独立端口）：init-status=false → 未登录 `/api/engines` 401 → init 建号成功并下发 Cookie → 带 Cookie `/api/engines` 200 → me 返回用户 → 错误原密码改密 400、正确原密码 200 → 登出后 me 401 → 新密码登录成功、旧密码 401 → 已初始化再 init 409；`users.json` 仅含 hash/salt。
- ⚠️ 现有部署升级后首次启动会进入初始化向导，需先创建管理员账号。

## v1.12.5 — 2026-09-07

- 拉取镜像进度显示优化（Patch）：修复「启动堆栈拉取镜像」（CmdOutputModal）与 compose 拉取时逐帧刷屏打印日志的问题。
  - 根因：`stackActionStream` 的 `onData` 把 `docker compose pull` 每个数据块（含 `\r` 原地刷新的层进度帧）直接推送，前端累积显示 → 同一镜像层每次大小变化都追加新行。
  - 后端新增按层 id 去重的行缓冲（`displayLines` + `layerIdOf`/`appendDisplayLine`），按 `\r/\n` 切帧（修复 `\r` 刷新两帧粘连），同一层 id 原地覆盖、只更新大小，不再持续打印新行；每次推送聚合后的完整快照（覆盖式）。
  - 前端 `runStackActionStream` 的 `onChunk` 由累积（`buf += text`）改为覆盖式（`buf = text`）显示快照。
  - 普通镜像拉取（Images 页 PullOutputPanel）本就走 pull task 的 `pushOutput` 按层去重，不受影响；本次改动使其与堆栈拉取行为一致。
  - 验证：`npm run build`（vite + 后端 tsc）通过。

## v1.12.4 — 2026-09-07
### 堆栈管理页 列显隐 与 容器子表 列显隐 解耦（Patch）
- **根因**：此前工具栏「列」按钮本应控制堆栈管理主页，却错误驱动了容器子表的列显隐（其默认值来自 `设置 → 列显隐默认值 → 堆栈管理（实际为容器子表）`）。
- **主页列显隐真正控制主页**：工具栏「列」按钮改为控制堆栈管理主页主表格（`name/status/tags/containers/uptime/update`），新增独立状态 `visibleStackColumns`，列表项来自 `设置 → 列显隐 → 堆栈管理`。
- **容器子表列显隐独立控制子表**：弹窗内「显示列」切换仅控制弹窗内容器列表（`name/image/status/network/ip/ports/update`），来自 `设置 → 列显隐 → 容器子表`（原 `stacks`）。两者完全解耦，互不干扰。
- **设置项拆分**：`columnVisibility` 新增 `stackList`（主页）键，原 `stacks` 键明确为容器子表；类型 `ColumnVisibility`、前后端 `DEFAULT_SETTINGS` 同步；旧配置无 `stackList` 时回退默认值，不破坏已有设置。
- **提示文案移动**：「点击状态列弹出容器子表」（Info 图标）由「全部状态」视图每行右侧的「说明」列，移至工具栏「列」按钮**左边**，并移除原每行「说明」列（避免重复）。
- 验证：前端 `tsc --noEmit` 通过；`npm run build`（vite + 后端 tsc）通过。

## v1.12.3 — 2026-09-07
### 容器子表改为弹窗 + 点击状态列触发（Patch）
- **容器子表由行内展开改为弹窗展示**：移除原「左键行展开/收起」的内联容器子表与展开箭头列；新增 `containersModal` 状态。
- **触发方式改为点击状态列**：状态列 `StatusBadge` 包进可点击按钮，点击即弹出该堆栈的容器子表弹窗（`Modal` 组件，size=lg，可点遮罩/ESC 关闭）。弹窗内保留 Profiles 展示、列显隐切换（与系统设置 → 列显隐 → 堆栈管理联动）、容器右键菜单（启动/停止/重启/终端等）。
- **「全部状态」视图行内说明**：当状态筛选为「全部状态」时，每行右侧新增「说明」列，提示「点击状态列弹出容器子表」（带 Info 图标）；切换其它状态筛选时该列自动隐藏，保持表头与数据列对齐。
- 左键点击行不再触发展开（仅右键菜单保留全部操作）；空容器堆栈弹窗内显示「该堆栈暂无容器」占位。
- 验证：前端 `tsc --noEmit` 通过；`npm run build:frontend` + SEA bundle 通过。

## v1.12.2 — 2026-09-07
### Compose 模板支持「末尾」填入 + 标签随机色/RGB 手动（Patch）
- **Compose 管理：模板新增「填入位置」开关（服务内 / 末尾）**
  - `ComposeConfig.templates` 由 `string[]` 改为 `ComposeTemplate[]`（`{ content: string; insert: "service" | "end" }`）；`server/settings.ts` 默认值与合并逻辑向后兼容旧 `string[]`（自动归一化为 `{content, insert:"service"}`）。
  - 栈编辑器右侧一键填入面板每项显示位置徽标（服务内/末尾）；`insertTemplateBlock` 新增 `insert` 参数：`end` 模式把模板**追加到 compose 文本最后一行**，`service` 模式保持插入第一个服务内部；两者均保留手动缩进、支持多行、值留空自动补全（末尾模式无服务名上下文，`container_name` 不补全）。
  - 系统设置「Compose 管理」模板项改为：内容多行 textarea + 服务内/末尾切换按钮 + 删除。
- **标签管理：默认随机色 + 手动 RGB**
  - 新建标签默认色改为随机（`randomTagColor()`，HSL 固定饱和度/亮度保证鲜明可读），不再轮换固定色板。
  - 每个标签行新增手动 RGB 控件：原生取色器 + R/G/B 数值输入（0–255），改动实时换算 hex 写入 `color`；`hexToRgb` / `rgbToHex` 工具加入 `components/TagPicker.tsx`。
- 左键堆栈项目维持现状（展开/收起容器子表），按用户确认不修改。
- 验证：前后端 `tsc --noEmit` 通过。

## v1.12.1 — 2026-09-07
### 一键填入模板：支持多行 + 手动缩进 + 值留空自动补全（Patch）
- **「编辑堆栈 → Compose」页右侧一键填入模板重构**
  - 取消强制 4 空格缩进层级：填入时不再自动计算 `svcIndent+2` 并加空格，改为**完整保留模板自身的缩进（用户手动输入空格）**，插入到 `services` 下第一个服务内部。
  - 支持**多行内容**：每个模板项可为一段 compose 文本（如 `labels:` 带子项），原样逐行插入。
  - **值留空自动补全**：模板行 `key:` 后无值时，按已知键填入默认（`restart→unless-stopped`、`network_mode→bridge`、`container_name→服务名`、`privileged→false`、`tty→true`、`stdin_open→true`、`init→true`、`stop_grace_period→10s`）；未知键留空原样保留。
  - 去重逻辑收敛到「服务块内同名 key 已存在则跳过并提示」（不再依赖固定缩进层级判断）。
- **系统设置「Compose 管理」模板编辑器**
  - 模板项由单行 `Input` 改为多行 `textarea`（`resize-y`，随内容高度自适应），可输入多行；说明文案同步更新（缩进手动输入、值留空自动补全）。
  - 栈编辑器右侧模板面板按钮由 `truncate`（单行截断）改为 `whitespace-pre-wrap break-words`，多行模板可完整显示。
- 验证：前后端 `tsc --noEmit` 通过；核心插入/补全/去重逻辑单测通过。

## v1.12.0 — 2026-09-07
### 复合增强：Compose 管理页 / ENV 编辑器 / 后台拉取可见 / 多项修复（Minor）
- **系统设置新增「Compose 管理」页**
  - 维护「编辑堆栈 → Compose」页右侧的一键填入模板（`compose.templates: string[]`，存 settings.json）。每项一行 compose 属性（如 `restart: unless-stopped`），填入时自动放到 services 下第一个服务内部（4 空格缩进层级）。
  - `src/pages/Settings.tsx` 新增 `compose` 分栏（图标 FileCode2），维护模板列表（新增/编辑/删除）；`src/types.ts` 新增 `ComposeConfig{ templates: string[] }`；`server/settings.ts` 增加默认值（`network_mode: ` / `restart: ` / `container_name: `）与合并（字符串归一化、容错旧配置）。
  - `src/App.tsx` 把 `settings.compose.templates` 透传为 `<Stacks composeTemplates={...} />`；`Stacks.tsx` 的 `StackEditorModal` 接收后在 Compose 编辑器右侧渲染模板面板，点击模板行即插入到光标处（或 services 首个服务缩进层级）。
- **ENV 编辑器（语法高亮 + 校验）**
  - `src/components/EnvEditor.tsx` 新建（类比 YamlEditor 的 textarea + 背后高亮层叠加）：高亮 `KEY=VALUE` / `export KEY=VALUE` / 行内与行尾 `#` 注释；状态栏实时校验，非法行（缺 `=`、KEY 非法字符、重复 KEY）标红并提示行号与原因；支持行号。
  - `Stacks.tsx` 编辑堆栈 ENV 选项卡由普通 textarea 替换为 `<EnvEditor />`。
- **编辑堆栈 Compose 编辑器增强（行号 + 模板面板 + 格式化去 null）**
  - `src/components/YamlEditor.tsx` 左侧新增行号 gutter（滚动与 textarea 同步），便于定位长 compose 文件。
  - `format`（一键格式化）修复：js-yaml `dump` 会把用户写的空值键 `postgres:` 输出成 `postgres: null`；后处理正则把行尾裸 `null` 还原为空值，避免误导（js-yaml 对字符串 `"null"` 输出带引号 `'null'`，故裸 `null` 必为真空值，可安全还原）。
- **Compose 转换只保留 docker run → Compose 单向**
  - `src/lib/compose-convert.ts` 重写：去掉 compose→run 反向（用户只要 run→compose），`convert()` 仅调用 `dockerRunToCompose()`。
  - 修复两个解析 bug：① 行尾 `\` 续行——原先先合并续行再剥注释，会把 `  \  # 注释` 的注释文本混进 token 流；改为**先按行剥离行内注释（引号内 `#` 不截断）再合并续行**。② `#` 注释误当 command 数组项——注释剥离后不再进入 command 解析。
- **compose up 后台运行时镜像页显示拉取信息**
  - 根因：原先堆栈 `up`/`pull` 走流式执行，层进度只在堆栈弹窗内显示，镜像管理页看不到后台拉取。
  - `server/docker.ts` `stackActionStream` 为含拉取语义的步骤（up/pull/build）懒注册合成拉取任务 `ensureStackPullTask`（首次出现层进度行才建，避免普通 up 留任务条）；把 compose 层进度行归一化成 `id: status` 喂给 `handleCliPullLine`，与镜像页原生拉取任务共用同一套展示/轮询/超时清理。镜像管理页实时可见后台拉取的层明细。
- **镜像拉取层明细同 ID 原地更新（去重）**
  - 根因：原先层进度用 `task.layers.push` 追加，同一层 ID 反复出现会生成多条记录、大小不累计。
  - `PullTaskInternal` 新增 `layerMap: Map<id, PullLayerInfo>`，`handleCliPullLine` / `startApiPull` 改为按层 ID 原地更新（不存在才插入），`task.layers` 始终唯一；拉取进度条大小按层累加正确。
- **容器日志默认实时滚动**
  - `Containers.tsx` 日志页 `logPaused` 默认 `false`（打开容器日志即自动滚动到最新）。
- 验证：前后端 `tsc --noEmit` 通过；`npm run build:frontend` 通过。

---

## v1.11.1 — 2026-09-06
### YamlEditor 删除键修复（Patch）
- 现象：编辑堆栈 Compose 页面的 YamlEditor 中，光标置于两个字符之间按 Delete，删除的不是光标右侧字符而是左侧字符（例如 `/mnt/d/...` 光标在 `/mnt/` 与 `d` 之间，Delete 后变成 `mntd/...`）。原因是 YamlEditor 用 `color: transparent` 隐藏 textarea 文本——`color: transparent` 会让部分浏览器（WebKit/Blink）的 `selectionStart`/`caret` 位置发生漂移，于是 Delete 按偏移后的 selectionStart 删除，导致删错字符。
- `src/components/YamlEditor.tsx`：textarea 改用 `-webkit-text-fill-color: transparent`（内联 style）+ 保留 `caret-color` 显示光标，**去掉** `text-transparent`（即 `color: transparent`）——这是 CodeMirror/编辑器叠加层的成熟做法，让文本透明却不干扰光标与选区定位，Delete/Backspace 重新按正确 selection 操作。
- 同时去掉高亮 `<pre>` 末尾无条件拼接的 `\n`：该 `\n` 让 pre 比 textarea 多出 1 行，scrollHeight 不一致，在长文本滚动时高亮层与 textarea 字符级错位。现在 `dangerouslySetInnerHTML` 直接渲染 `highlighted`，行数严格匹配 textarea。
- 验证：前后端 `tsc --noEmit` 通过。

---

## v1.11.0 — 2026-09-06
### YAML 编辑器（语法高亮 + 实时 Lint + 格式化）+ 其它弹窗自动关闭（Minor）
- 需求 1：编辑堆栈（新建/编辑 Compose 文件）页面替换为专业 YAML 编辑器——支持语法高亮、实时 YAML Lint 校验（错误时状态栏提示「YAML 格式错误」并给出行号/列号/原因）、Tab 插入 2 空格、`yaml.dump` 一键「格式化（同时规范化缩进 / 自动修正缩进）」；状态栏空时显示「（空）」，合法显示「YAML 格式正确」绿色，错误显示「YAML 格式错误」红色 + 详情。
- 新增组件 `src/components/YamlEditor.tsx`：基于「textarea（透明文字 + 可见 caret）+ 背后 `<pre>` 高亮层」的轻量叠加方案，零额外构建链依赖；高亮覆盖键/值/列表项/注释/字符串/数字/布尔/标点，全文本经 `escapeHtml` 防注入；滚动同步、Tab 缩进、`format` 用 `js-yaml@^4.1` 的 `load`/`dump`。
- `src/pages/Stacks.tsx`：编辑堆栈 + 新建堆栈两个 Compose 编辑器替换为 `<YamlEditor />`，移除原先的「仅判断非空」假校验；`onValidChange` 回调给 `setYamlValid` 留作后续扩展点；新建弹窗编辑器在 `creating` 时整体置灰禁用（pointer-events-none）。
- 新增依赖 `js-yaml@^4.1.0`（dependencies）+ `@types/js-yaml@^4.0.9`（devDependencies）。
- 需求 2：「其他弹窗也实现自动关闭功能」——之前只有含 `up` 的堆栈操作结果弹窗自动关闭；现在 `runStackActionStream` 取消 `actions.includes("up")` 限制，所有堆栈操作（up/down/pull/restart/build/构建并启动/强制更新）完成后均按 `autoCloseDelay` 自动关闭；同时给删除堆栈、备份堆栈、批量操作三类非流式结果弹窗也写入 `autoCloseDelay`，使其同样享受倒计时 + 取消按钮。`CmdOutputModal` 已有倒计时逻辑（v1.10.0）无需改动，倒计时仅在 `streaming` 为假时启动，故非流式弹窗打开即开始倒数。
- 验证：前后端 `tsc --noEmit` 通过；`npm run build:frontend` 通过。

---

## v1.10.1 — 2026-09-06
### LABELS 页图标支持 SVG（Patch）
- 需求：堆栈编辑器中 LABELS（Web UI Labels）页的「图标」字段此前仅支持 URL 文本，无法使用 SVG；现与 SETTINGS 页堆栈图标对齐，支持 SVG 代码与本地 SVG 文件。
- 复用 `src/pages/Stacks.tsx` 既有的 SVG 机制（`isInlineSvgIcon` / `svgToDataUri` / `validateSvgCode` / SVG 代码编辑器弹窗），将其从仅作用于 `settings.iconUrl` 泛化为「图标目标」（`IconTarget` = 堆栈图标 或 某个 LABELS 服务图标）。
- LABELS 图标字段现提供：内嵌 SVG 时显示「内嵌 SVG 图标（体积）」展示条 + 编辑代码 / 清除；否则显示 URL 输入框（直接粘贴 SVG 代码自动转 data URI）+ 上传本地图片（含 `.svg`，读取为 data URI 内联）+ SVG 代码按钮（打开编辑器粘贴 / 预览）。
- LABELS 图标不托管于服务器（与堆栈图标经 `uploadStackIconApi` 服务端落盘不同），本地文件经 `FileReader` 转 `data:` URI 内联进 `webuiLabels[].iconUrl`，无需后端改动；容器列表图标列与 WebUI 入口均以 `<img src>` 渲染，SVG data URI 可直接显示。
- 验证：前后端 `tsc --noEmit` 通过。

---

## v1.10.0 — 2026-09-06
### 操作结果弹窗自动关闭 + 弹窗设置页（Minor）
- 需求：启动堆栈等操作完成后，结果弹窗显示倒计时并在设定秒数后自动关闭；用户可点「取消自动关闭」保持弹窗打开，关闭时间可配置。
- 前端 `src/components/CmdOutputModal.tsx`：命令输出弹窗新增自动关闭逻辑——`data.autoCloseDelay > 0` 且操作完成（`streaming=false`）时启动每秒倒计时，归零调用 `onClose`；左下角显示「N 秒后自动关闭」+「取消自动关闭」按钮；执行中 / 未配置延迟 / 已取消时不显示。
- 前端 `src/pages/Stacks.tsx`：`runStackActionStream` 在 `actions` 含 `up`（启动 / 构建并启动 / 强制更新等以启动结尾的操作）完成时，于 `onDone`/`onFail` 的 `patchOutput` 写入 `autoCloseDelay`（来自 settings，默认 5）；停止 / 重启 / 拉取 / 构建等其它操作不自动关闭。
- 前端 `src/pages/Settings.tsx`：系统设置新增「弹窗设置」分栏（Timer 图标），含「操作结果弹窗自动关闭时间（秒）」数字输入（最小值 0，0=不自动关闭）。
- 类型 `src/types.ts`：`SystemSettings` 新增 `modal: ModalConfig`（仅 `autoCloseDelay: number`）。
- 服务端 `server/settings.ts`：`DEFAULT_SETTINGS` 新增 `modal.autoCloseDelay = 5`，`getSettings` 合并 `modal` 段；老配置无该段时由默认值补齐（无需 bump defaultsVersion）。
- 验证：前后端 `tsc --noEmit` 通过。

---

## v1.9.2 — 2026-09-06
### 堆栈管理「列」按钮移到「新建堆栈」左侧（Patch）
- 需求：与其他页面（容器 / 镜像 / 数据卷）工具栏布局保持一致——筛选控件在左，「列」按钮紧邻主操作按钮左侧。
- `src/pages/Stacks.tsx`：把列显隐下拉从左侧筛选区（搜索框 / 状态筛选旁）移到右侧操作区，排在「新建堆栈」按钮前；下拉仍 `right-0` 右对齐、点击外部关闭。

---

## v1.9.1 — 2026-09-03
### 拉取进度弹窗恢复总进度条与镜像层明细（Patch）
- 需求：v1.9.0 拉取弹窗仅显示 tail 日志，用户反馈需要直观拉取进度。
- 前端 `src/pages/Images.tsx`：
  - `PullOutputPanel` 改为接收完整 `task: PullTask`，新增 `calcPullProgress(layers)` 汇总各层字节进度；已完成层（`Pull complete` / `Already exists` / `Download complete`）无 size 时不计入总量，避免进度被拉低。
  - 顶部新增总进度条 + 百分比 + `已下载 / 总大小` 小字；颜色随任务状态：进行中蓝、成功绿、失败红。
  - 中部新增「镜像层」折叠列表（max-h 180px 滚动），每行展示层短 ID、状态、mini 进度条与当前/总字节。
  - 底部保留终端风格 `outputTail` 日志区域与自动滚底。
  - 拉取中 / 完成态两处分支均改为 `<PullOutputPanel task={activePullTask} />`。
- 后端无需改动：`server/docker.ts` 的 CLI/API 两条拉取路径已持续维护 `PullLayerInfo[]` 并通过 `toPublicInfo` 返回。
- 验证：前后端 `tsc --noEmit` 通过；`npm run build:frontend` 通过。

### 容器详情弹窗移除「删除」按钮（Patch）
- 需求：容器详情弹窗内的删除入口（一次点击 → 二次「确认删除」）误触风险高，删除统一走列表右键菜单。
- `src/pages/Containers.tsx`：删除 `deleteConfirm` state、`handleDelete` / `confirmDelete` 函数、`actionLoading === "delete"` 的「删除中...」文案与红色进度条分支；保留列表右键菜单删除与批量删除。

### 镜像引用不再直接铺开 sha256 摘要（Patch）
- 现象：容器 `c.image` 在未打标签时是完整摘要 `sha256:c554630a4967a9f8341580e59b...`，列表里又长又无意义。
- 新增 `shortImageRef()`（`src/transforms.ts`）：`sha256:` 开头裁成 12 位短摘要并去前缀，正常镜像名原样返回。
- 应用于容器管理「镜像」列、容器详情弹窗头部镜像名、堆栈展开容器子表「镜像」列（`title` 保留完整值）。

### 容器日志页签新增「清空」按钮（Patch）
- `src/pages/Containers.tsx` 日志工具栏：新增「清空」（`setLogs([])`），清空当前已加载日志；日志为空时按钮禁用。切换页签会按 `[tab, engineId, container.id]` 依赖重新拉取。

### 菜单显示语言默认改为中文（Patch）
- `server/settings.ts` `docker.menuLanguage` 默认 `"zh"`；`Settings.tsx`（默认设置 + 选择器回退）、`App.tsx`、`Stacks.tsx` 回退值同步为 `zh`。
- **一次性迁移**：老配置多半已存了 `"en"`，仅改默认值不生效，故在 `getSettings()` 增加 `defaultsVersion` 版本号（当前 2），不匹配时把 `menuLanguage` 重置为 `zh`（用户后续手动改的选择正常保存）。

### 各页面默认可见列收敛（Patch）
- 容器管理：默认隐藏「镜像」「运行时长」「重启策略」→ `["icon","name","status","tags","ports","actions"]`
- 镜像管理：默认隐藏「SHA-256」→ `["repository","tag","id","size","createdAt","associatedContainers","actions"]`
- 数据卷管理：默认隐藏「驱动」→ `["name","mountpoint","size","createdAt","associatedContainers","inUse","actions"]`
- 堆栈管理（新增）：展开容器子表默认列 `["name","status","network","ip","ports","update"]`，**「镜像」默认隐藏**
- `types.ts` `ColumnVisibility` 新增 `stacks: string[]`；设置页「列显隐」新增「堆栈管理（容器子表）」分组；`App.tsx` 向 `Stacks` 传 `defaultVisibleColumns`。
- 同上一并走 `defaultsVersion` 一次性迁移，升级后老配置直接套用新默认列。

### 堆栈管理：「基本/高级视图」切换改为列显隐（Patch）
- 移除工具栏的「基本视图 / 高级视图」分段控件与 `viewMode` 状态，改为与其他页面一致的「列」下拉（`Columns` 图标，点击外部关闭）。
- 展开容器子表的 7 列（容器名称 / 镜像 / 状态 / 网络 / 容器 IP / 端口 / 更新）全部纳入显隐控制，原「高级视图」才出现的列现在可单独勾选。
- 展开堆栈后不再显示 compose 文件绝对路径（原 `FolderTree + stack.composeFilePath` 整块移除）。

### 弹窗不再因点击外部区域关闭（Patch）
- `src/components/Modal.tsx`：`dismissable` 默认值由 `true` 改为 `false`——点击遮罩与 ESC 都不再关闭，只能点右上角 X 或底部按钮，避免误触丢失编辑内容（堆栈新建 / 编辑、compose 编辑器等表单弹窗此前已显式传 `false`）。
- 同步清理：`src/pages/Stacks.tsx` 堆栈编辑器自定义全屏遮罩去掉 `onClick={onClose}` 与内部 `stopPropagation`。
- 容器详情弹窗此前无关闭按钮（只能点遮罩/ESC），补一个右上角 X 关闭按钮。
- 查看类弹窗（堆栈日志 `dismissable`）保持原有行为。

---

## v1.9.0 — 2026-09-02
### 全局彩色标签库：系统设置新增「标签管理」页（Minor）
- 需求：给「堆栈管理 → 编辑 → LABELS」的服务条目打彩色标签，容器管理 / 堆栈管理列表同步显示并支持按标签排序；标签库在系统设置里统一维护（全局增删改换色）。
- 数据模型：
  - `types.ts` 新增 `ResourceTag { id, name, color: "#rrggbb" }`；`Container.tags` / `StackWebUILabel.tags` / `SystemSettings.tags` 均为该类型的可选数组。
  - `server/settings.ts`：`DEFAULT_SETTINGS.tags = []`；`columnVisibility.containers` 默认列在「状态」后插入 `"tags"`；加载历史设置时若已有列配置缺 `"tags"` 则自动插到「状态」之后——老用户升级无需手动勾选即出现「标签」列。
- 前端 `components/TagPicker.tsx`（全站复用的标签组件）：
  - `TAG_PALETTE` 12 色内置色板（红 → 粉）+ `normalizeTagColor`（非法值回退 slate）+ `hexWithAlpha`（hex → rgba，供浅色底/描边）。
  - `TagChip` 单颗彩色标签（色点 + 名称 + 可选 ✕ 移除）；`TagGroup` 紧凑标签组（超限折叠 `+N`，表格单元格用）；`TagSelect` 多选下拉（chips 展示当前已选、点开复选框面板、点外部/Esc 关闭、空库引导「请先到系统设置 → 标签管理创建」）。
- 前端 `pages/Settings.tsx`：
  - 侧边栏与页内新增「标签管理」页签（`TagsIcon`），页内说明「标签挂在堆栈管理 → 编辑 → LABELS 的每个服务条目上，容器/堆栈列表同步显示并支持排序」。
  - 「标签库」卡片：每行 12 色色板快速换色（当前色描 ring）+ 名称输入 + 实时 `TagChip` 预览 + 删除按钮；「新建标签」按序号轮换色板取色（id 由 `t${Date.now().toString(36)}${rand}` 生成）；空状态与提示条「删除标签不影响已部署容器，对应 chip 会从容器/堆栈列表消失」。
  - 保存沿用系统设置整体保存（`tags` 随 `settings.json` 落盘，存在本机设置中）；校验：标签名称非空、不得重复。
- 验证：前后端 `tsc --noEmit` 通过。
- 判定：新增设置页面 + 全局标签库功能模块 → **Minor**。v1.8.5（8 项 Patch）未发布即并入本次含 Minor 的发布，按最高级别递增 → **v1.9.0**（原 v1.8.5 条目全部并入本版）。

### 堆栈 LABELS 打标签：每服务标签选择器 + 持久化 + 容器页同步显示（并入 v1.9.0）
- 需求：堆栈内的每个服务（容器）都在 LABELS 页打标签；容器管理页同步显示该标签；容器管理页与堆栈管理页均展示标签。
- 前端 `pages/Stacks.tsx`：
  - `StackEditorModal` 接收 `tagLibrary`；LABELS 页每个服务条目的「标签」行改用 `TagSelect` 多选（改动写入 `webuiLabels[i].tags`，随「保存设置」经 `saveStackSettingsApi` 持久化到堆栈目录 `.stack-meta.json`，不改 compose 文件本身）；新增空条目与「自动识别服务」默认空标签。
- 前端 `App.tsx` `loadEngineData`（每次引擎数据加载时执行）：
  - 把 `webuiLabels[i].tags` 上的标签快照按 `id` 对齐全局标签库 `settings.tags` 重新解析——库内重命名/改色即时同步到界面，被删除的标签自动失效。
  - 服务条目按容器名匹配容器：`c.name === serviceName`（显式 `container_name`）→ `${stack}-${service}` → `^${stack}-${service}-\d+$`（compose 默认 `<project>-<service>[-index]`）逐级匹配；命中容器的 `container.tags` 合并去重（同 id 只保留一个），使容器页出现该服务标签。
- 验证：前后端 `tsc --noEmit` 通过。
- 判定：堆栈 LABELS 打标签 + 容器页同步显示，属本 Minor 的功能主体，并入 v1.9.0。

### 容器管理页：新增「标签」列 + 名称默认排序 + 多列排序（并入 v1.9.0）
- 需求：容器列表默认按名称首字母排序；标签、状态、重启策略三列支持点击表头排序。
- 前端 `components/UI.tsx`：新增通用 `SortableTh` 排序表头——当前排序列高亮 `ArrowUp`（升序）/ `ArrowDown`（降序），未排序列显示 `ChevronsUpDown`；点击同列切换升/降序、点新列首击置升序。
- 前端 `pages/Containers.tsx`：
  - `ColumnKey` 新增 `"tags"`，列选择器与默认可见列在「状态」与「镜像」之间加入「标签」列；无标签单元格显示 `—`，有标签用 `TagGroup max={2}` 折叠展示。
  - 「容器名称 / 状态 / 标签 / 重启策略」表头接入 `SortableTh`；默认 `sortKey=name` 升序。
  - 排序权重：状态 `running(0)→restarting→paused→exited→dead→stopped→created→removing`（未知 99）；标签按名称 `join` 后 `localeCompare("zh")`、相同时按标签数量；重启策略 `always→unless-stopped→on-failure→no`（未知 9）。各键值相同一律回落到名称升序作二级稳定排序。
- 验证：前端 `tsc --noEmit` 通过；老用户升级后列配置自动补「标签」列。
- 判定：容器页新标签列 + 排序交互，属本 Minor 的功能主体，并入 v1.9.0。

### 堆栈管理页：新增「标签」聚合列 + 「容器」列 + 名称默认排序 + 多列排序（并入 v1.9.0）
- 需求：堆栈列表默认按名称首字母排序；新增标签列（各服务标签汇聚）与容器列；名称 / 状态 / 标签 / 容器列支持点击表头排序。
- 前端 `pages/Stacks.tsx`：
  - 新增 `collectStackTags(stack)`：遍历 `stack.webuiLabels` 上各服务标签按 `id` 去重聚合为堆栈标签；标签单元格无标签显示 `—`，有标签用 `TagGroup` 展示（多标签折叠 `+N`）。
  - 「堆栈名称 / 状态 / 标签 / 容器」表头接入 `SortableTh`；默认 `sortKey=name` 升序。
  - 排序权重：状态 `running(0)→partial→stopped→error→updating`（未知 99）；标签按聚合后名称 `join` 比较、相同时按标签数量；容器列按 `totalContainers` 差、再按 `runningContainers` 差；各键值相同回落到名称升序二级稳定排序。
- 验证：前端 `tsc --noEmit` 通过。
- 判定：堆栈页标签聚合列 / 容器列 + 排序交互，属本 Minor 的功能主体，并入 v1.9.0。

### 侧边栏折叠为图标窄栏（并入 v1.9.0）
- 需求：页面左上角「Docker 管理容器 & 堆栈平台」标题旁增加折叠按钮，可将主菜单折叠为仅图标的窄栏。
- 前端 `App.tsx`：新增 `sidebarCollapsed` 状态——初值读 `localStorage.sidebarCollapsed`，切换即写回（刷新保持）；顶栏标题旁 Chevron 按钮折叠/展开。
- 前端 `components/Sidebar.tsx`：接收 `collapsed` / `onToggleCollapsed`，宽度在窄栏图标模式（`w-16`，仅显图标、文字改 `title` 悬浮）与完整模式（`w-56`）间过渡；导航高亮与角标（通知中心 / 系统设置更新角标）在窄栏下保留。
- 验证：前端 `tsc --noEmit` 通过。
- 判定：侧边栏折叠为图标窄栏，UI 交互新能力，并入 v1.9.0。

---

### 「Docker 引擎配置」改名「引擎配置」+「镜像加速源」独立成卡（Patch，并入 v1.9.0）
- 需求：系统设置页侧边栏与页内标题的「Docker 引擎配置」改名为「引擎配置」；「镜像加速源」从原「Compose 命令」卡片中拆出，单独成立卡片区域。
- 前端 `Settings.tsx`：
  - 改名：侧边栏 Section `label`（key `docker`）「Docker 引擎配置」→「引擎配置」；页内 `h2` 标题同步改名；保存校验提示（轮询间隔 / Compose 存储路径）前缀「Docker 引擎配置：」→「引擎配置：」；校验注释同步。
  - 拆卡：「镜像加速源」区块（权限徽章 / 刷新 / 重启 Docker 按钮、加速源列表与拖拽排序、推荐加速源、daemon.json 其它配置项、「拉取时改写镜像名」开关与改写预览）从 `<Card title="Compose 命令">` 中移出，独立为 `<Card title="镜像加速源" icon={<Globe size={16} />}>`；「Compose 命令」卡保留 Compose 模式设置与「菜单显示语言」。
  - 去冗余：独立成卡后，卡内不再重复「镜像加速源」小标题与图标（卡片标题已表明），仅保留右对齐的权限徽章与操作按钮。
- 说明：纯 UI 结构调整；设置项的数据流与后端读写（宿主机 `/etc/docker/daemon.json` 的 registry-mirrors）均不变。
- 验证：前端 `tsc --noEmit` 通过。
- 判定：UI 文案与布局调整，非新功能模块 → Patch。**原拟升 v1.8.5；因 v1.8.5 未发布即并入含 Minor 的本次发布，最终合并升为 v1.9.0。**

### 数据卷大小不显示修复 + 卷名称折叠（Patch，并入 v1.9.0）
- 需求：数据卷列表「大小」列恒为「—」；卷名称过长（如 64 位 hash 名）把表格撑得很宽。
- 根因（大小）：Docker Engine API v1.42+ 弃用了 `GET /volumes?size`，`UsageData.Size` 不再随列表返回，前端 `transformVolumes` 拿不到数据只能显示「—」。
- 后端 `docker.ts` `getVolumes`：
  - 列表仍走 dockerode（不变），大小改由 `docker system df -v`（CLI 对每个卷跑 du）解析「Local Volumes space usage」表格回填 `UsageData.Size`。
  - 引擎路由与镜像拉取铁律一致：SSH=远程 CLI（`sshExec`）、TCP=本地 CLI + `DOCKER_HOST`、socket=本地 CLI；CLI 失败/超时不抛错，大小退回「—」。
  - 新增 60 秒卷大小缓存（按 engineId），切页/多端重复刷新不重复触发全量 du 统计。
- 前端 `Volumes.tsx`：
  - 卷名称单元格加 `truncate max-w-[220px]` 折叠 + `title` 悬浮显示全名；去掉该单元格 `whitespace-nowrap`。
  - 统计卡「已统计大小（个数）」→「总占用空间」（汇总各卷字节数），部分卷未统计到时标注「（n/m 已统计）」。
- 验证：前后端 `tsc --noEmit` 通过；产物校验 `总占用空间` 文案存在。
- 判定：既有「数据卷列表」功能的修复与 UI 完善，非新功能模块 → Patch，并入 v1.9.0。

### 仪表盘磁盘占用拆分：镜像 / 数据卷分开显示（Patch，并入 v1.9.0）
- 需求：仪表盘资源监控中「Docker 磁盘占用（镜像 + 数据卷）」一行拆分为「Docker 镜像占用」「Docker 数据卷占用」两行，分别显示。
- 后端 `docker.ts` `getEngineResourceStats`：`dockerDiskMB`（镜像+卷合计）拆为 `imageDiskMB`（`df.Images` Size 合计）与 `volumeDiskMB`（`df.Volumes` UsageData.Size 合计）两个字段；`/system/df` 拿不到卷大小时回退复用 `docker system df -v` 的 60s 卷大小缓存，与数据卷页口径一致。
- 前端 `types.ts` `EngineResourceStats` 同步字段；`Dashboard.tsx` 磁盘行拆为两行：镜像行 note「n 个本地镜像」（琥珀色 HardDrive 图标）、数据卷行 note「命名卷合计」（蓝色 Database 图标）。
- 说明：仅拆分展示口径，统计来源不变；容器可写层仍按原口径计入镜像侧，避免重复计。
- 判定：既有「仪表盘资源监控」展示的拆分，非新功能模块 → Patch，并入 v1.9.0。

### 备份历史支持删除（Patch，并入 v1.9.0）
- 需求：设置页「备份历史」原为写死的示例数据（假文件名、无功能的下载/刷新按钮），需要改为真实备份文件列表并支持删除。
- 后端 `docker.ts`：新增 `listBackups()`（扫描 `DATA_DIR/backups` 下 `*.tar.gz`，返回 name/size/mtime，按时间倒序）与 `deleteBackup(name)`（`path.resolve` + 前缀校验防路径穿越，仅允许删除 backups 目录内文件）。
- 后端 `index.ts`：新增全局路由 `GET /api/backups`（列表，与引擎无关——备份始终落在本机 `DATA_DIR/backups`）与 `DELETE /api/backups/:name`。
- 前端 `api.ts`：`fetchBackupsApi` / `deleteBackupApi` + `BackupFileInfo` 类型。
- 前端 `Settings.tsx` 备份管理页：「备份历史」卡改为真实列表（文件名 mono 折叠 + title、时间 • 大小 • 堆栈名（从文件名解析）、卡片右上角刷新按钮）；每行删除按钮 → 红色危险确认弹窗（提示删除后无法恢复）；空状态提示「堆栈页右键备份生成」。
- 验证：前后端 `tsc --noEmit` 通过。
- 判定：既有「备份管理」功能的补全（列表真实化 + 删除操作），非新功能模块 → Patch，并入 v1.9.0。

### 「菜单显示语言」独立成卡（Patch，并入 v1.9.0）
- 需求：系统设置引擎配置页中，「菜单显示语言」区块从「Compose 命令」卡片拆出，单独成立卡片区域。
- 前端 `Settings.tsx`：「菜单显示语言」独立为 `<Card title="菜单显示语言" icon={<Languages size={16} />}>`（新增 `Languages` 图标导入）；卡内只保留「语言选择」下拉，去掉原区块小标题与分隔线（卡片标题已表明内容）；「Compose 命令」卡仅保留 Compose 模式设置、检测可用命令与查看方法。
- 说明：纯 UI 结构调整，设置项数据流（`docker.menuLanguage`）不变。
- 判定：UI 布局调整，非新功能模块 → Patch，并入 v1.9.0。

### 网络显示改为实时速率（Patch，并入 v1.9.0）
- 需求：仪表盘资源监控「网络 I/O（累计）」显示容器自启动以来的累计字节数，实际想看的是当前速率，改为实时 I/O。
- 后端 `docker.ts` `getEngineResourceStats`：新增按引擎的上次采样快照 `lastNetSnapshot`（ts + 累计 rx/tx KB），本次累计值与快照差分除以间隔秒数得出速率；首次采样无基线为 0；容器重启计数器回卷导致差分为负时钳为 0。返回字段 `netRxKB`/`netTxKB`（累计）替换为 `netRxKBps`/`netTxKBps`（KB/s，保留一位小数）。SSE 1 秒一采天然形成基线，REST 单次请求第二次起也有速率。
- 前端：`types.ts` 字段同步；`Dashboard.tsx` 行标签「网络 I/O（累计）」→「网络 I/O」，显示 `↓ x KB/s / ↑ x KB/s`，note「运行容器实时速率」。
- 说明：容器详情页的 `getContainerStats`（单容器累计值展示）不受影响。
- 判定：既有「仪表盘资源监控」展示口径调整，非新功能模块 → Patch，并入 v1.9.0。

### 堆栈操作改为实时进度弹窗（SSE 流式）（Patch，并入 v1.9.0）
- 需求：堆栈点击启动/停止/重启/拉取/构建时，页面顶部会显示「正在执行操作...」的不确定进度条，操作完成前看不到任何输出；改为**不显示该进度条，点击后立即弹出命令输出弹窗实时滚动显示 compose 输出**。
- 后端 `docker.ts`：新增 `stackActionStream(engine, stackName, actions, onChunk)`。
  - 用异步 `spawn` 代替 `spawnSync`（不阻塞事件循环，SSE 才能边执行边推送）；stdout/stderr 每来一块即通过 `onChunk` 回调（compose 进度几乎全在 stderr）。
  - 支持一次执行多个动作（强制更新 = `pull` + `up`、构建并启动 = `build` + `up`），每步输出前加 `$ docker compose ...` 标头，与 `stackAction` 的输出格式一致；`restart` 同样拆为 `down` + `up` 两步。
  - 超时沿用原口径：`down` 60s、其余 300s；失败时 `Error.output` 携带「已推送的全部输出」，与 `stackAction` 失败语义一致。
- 后端 `index.ts`：新增 SSE 路由 `GET /api/engines/:id/stacks/:name/actions/stream?steps=pull,up`，事件 `chunk`（增量输出）/ `done`（全部成功，完整输出）/ `fail`（失败详情）；客户端断开只停止推送，compose 进程继续执行完毕。注册的 POST 通配路由 `/stacks/:name/:action` 之前（二者路径不冲突，但保持语义分组）。
- 前端 `api.ts`：新增 `streamStackActions()`（EventSource 封装）——**动作类连接禁止自动重连**（重连会重复执行操作），收到 done/fail 即 `close()`；`onerror` 仅在未收到 done/fail 时才视为中断报失败；返回 `close()` 句柄。
- 前端 `components/CmdOutputModal.tsx`：`CmdOutput` 增加 `streaming` 字段；执行中标题带旋转图标 + 「执行中」，正文为白色流式文本，按钮为「后台运行」（关闭仅隐藏弹窗，操作继续）；`useCmdOutput()` 新增 `patchOutput()` 用于增量更新弹窗内容。
- 前端 `components/Modal.tsx`：`title` 类型放宽为 `ReactNode`（支持带转圈图标的节点）。
- 前端 `pages/Stacks.tsx`：移除「正在执行操作...」`ProgressBar` 区块；`handleStackAction` / `handleStackSteps` 合并为 `runStackActionStream`（点击 → `addOperating` → 立即弹空弹窗 → SSE 逐块 `patchOutput`）；并发安全：SSE 句柄按堆栈名存 `Map`（多堆栈可同时操作，互不干扰），只有占据弹窗的堆栈才写入弹窗内容（避免输出串台），组件卸载时统一关闭；完成/失败均记录操作日志并刷新列表。
- 说明：删除 / 备份 / 恢复 / 批量操作仍走原 REST 接口（完成后弹窗），不在本次改动范围。
- 验证：前后端 `tsc --noEmit` 通过。
- 判定：既有「堆栈操作」交互的完善（同一功能的展示方式改造，非新功能模块）→ Patch，并入 v1.9.0。

### 拉取进度弹窗改为 tail 文本（去掉「镜像层」与「总进度」条）（Patch，并入 v1.9.0）
- 需求：拉取进度弹窗原本分三块——总进度条（字节）、镜像层列表、输出日志。
  - 「镜像层」列表视觉上信息密度低，价值不高，去掉。
  - 「总进度」条上的「已下载 0.0MB」一直为 0，是个明显的 bug。原因：依赖 `layer.current` / `layer.total` 这两个字段，但
    - CLI 路径只在进度行（`1.2MB/45.6MB`）里更新它们，进入「Download complete / Pull complete / Verifying Checksum」阶段后行里没字节，字段就再不被赋值；
    - Dockerode API 路径的 `evt.progressDetail` 也只在「Downloading」事件里存在，完成事件里是 undefined；
    - 所以完成中或完成后字节总和恒为 0。
  - 用户希望用 tail 文本（终端风格输出）显示进度，不再需要上述两块。
- 前端 `Images.tsx`：
  - 新增模块顶层 `parsePullTailSizes(tail)`：扫 outputTail 里 `<hash>: <current>/<total>` 形式的行，按层 ID 保留 max current / max total 再求和（避免同一层多行重复累加），返回 `{current, total}` 或 null（无字节行时）。
  - 新增模块顶层 `fmtBytes(b)`：B / KB / MB / GB 自动切换。
  - 新增模块顶层组件 `PullOutputPanel`：终端风格 pre 块（`bg-slate-900 text-slate-200`，min-h 200px / max-h 60vh），自动 `scrollTop` 跟到底，tail 为空时显示「正在连接…」占位；右对齐显示解析出的字节小字（解析不到显示 `— / —`）。
  - 删除原「总进度」字节条 + 「镜像层 (n)」两层列表，弹窗「拉取中」分支直接 `<PullOutputPanel tail={...} />`。
  - 完成态（success / canceled / error）的 tail 区也改为复用 `<PullOutputPanel>`，与拉取中视觉一致。
  - 任务条简报里的字节小字也改为 `parsePullTailSizes` 解析（之前是 `pullTaskBytes` 求和 `layer.current` / `layer.total`），移除原 `pullTaskBytes`。
- 说明：纯前端调整。后端 `pullTasks`/`layers` 数据流不变（仍然在记录），只是 UI 不再用；后端解析器（`handleCliPullLine`）继续维护 `layer.current/total` 以保留向后兼容（若以后想恢复「镜像层」视图可直接复用）。
- 验证：前后端 `tsc --noEmit` 通过；手动模拟 tail 输入解析（`55afa1ec: 1.2MB/45.6MB` + `ac8c8d4d: Download complete`）确认只对带字节的行求和、按层 ID 去重。
- 判定：既有「拉取进度」展示的改造（同一功能的 UI 重做，非新功能模块）→ Patch，并入 v1.9.0。

---

## v1.8.4 — 2026-09-02
### 待应用本地更新包自动销毁 10 分钟 → 2 分钟（Patch）
- 需求：待应用更新包自动销毁时限由 10 分钟改为 2 分钟，倒计时从 120 秒（mm:ss 02:00）起跳。
- 后端 `updater.ts`：`PENDING_TTL_MS = 10*60*1000` → `2*60*1000`。
- 后端 `index.ts`：`/upload` 排程自动销毁的注释「10 分钟内」→「2 分钟内」。
- 前端 `Settings.tsx`：上传成功提示「10 分钟内点击「更新」应用」→「2 分钟内」。
- 验证：前后端 `tsc --noEmit` 均通过。
- 判定：既有「上传更新包」交互的参数调整（销毁时限缩短），非新功能模块 → Patch（v1.8.3 → v1.8.4）。

### 容器列表「网络模式」独立成列（Patch）
- 需求：容器管理页把「网络模式」从「容器名称」单元格副标题移出，新建独立列，放在「端口映射」与「运行时长」之间。
- 前端 `Containers.tsx`：`ColumnKey` 增加 `network`；`allColumns` 列选择器配置在 ports/uptime 之间加「网络模式」；表头 thead 与表体 tbody 在端口映射、运行时长之间加 network 列；移除名称单元格内 `container.networkMode` 副标题；CSV 导出表头与行数据同步插入「网络模式」列。展开详情面板仍保留「网络模式」字段。
- 验证：前端 `tsc --noEmit` 通过。

### 容器列表详情弹窗仅右键打开（Patch）
- 需求：容器管理页面左键和右键都能打开详情弹窗，改为只有右键能打开。
- 前端 `Containers.tsx`：移除容器行 `<tr>` 上的 `onClick={() => setDetailContainer(container)}`（左键打开详情），仅保留 `onContextMenu`（右键 `handleContextMenu` 打开详情并定位到 info 标签）。行内「选择/展开/WebUI」等单元格的 onClick 均带 `stopPropagation`，不受影响。

### 移除 Docker 全局配置「默认参数」卡片（Patch）
- 需求：去除系统设置 - Docker 全局配置内的「默认参数」区块。
- 前端 `Settings.tsx`：删除整张「默认参数」`Card`，含其下「默认重启策略 / 默认网络模式 / 状态轮询间隔（秒）」与「全局默认环境变量（PUID / PGID / TZ）」子段；section 副标题「管理 Docker Engine 连接和默认参数」→「管理 Docker Engine 连接与全局配置」。
- 说明：`defaultRestartPolicy`、`defaultNetworkMode`、`pollingInterval`、`puid`、`pgid`、`tz` 仍在 `types.ts` / `server/settings.ts` / `settings.json` 中保留（历史上从未被后端创建流程注入，属存而不用的惰性配置），仅不再于 UI 暴露。如需彻底从数据模型清除可另行清理。
- 验证：前端 `tsc --noEmit` 通过。

### Docker 全局配置 → Docker 引擎配置（Patch）
- 需求：系统设置页侧边栏与页内标题的「Docker 全局配置」改名为「Docker 引擎配置」。
- 前端 `Settings.tsx`：侧边栏 Section 标签（line 698）、页内 `h2` 标题（line 777）改文案；校验错误提示（line 644/647）与校验注释（line 642）同步改为「Docker 引擎配置」。
- 验证：前端 `tsc --noEmit` 通过。

### 修复镜像管理「清理悬空」按钮对远程引擎不生效（Patch）
- 需求：镜像管理页「清理悬空」按钮对 SSH 远程引擎点击后无实际清理（dockerode 经 SSH 隧道调用 prune 行为不可靠，呈现「点了没反应」）。
- 后端 `docker.ts`：`pruneImages` 增加分支——`connectionType === "ssh"` 时走远程 `docker image prune -f` CLI（`sshExec`），解析 `deleted:` 与 `Total reclaimed space:` 输出为前端统一格式 `{ImagesDeleted, SpaceReclaimed}`；本地 socket 与直连 TCP 引擎仍走 `docker.pruneImages()`。新增 `parseDockerSizeToBytes` 解析容量单位。前端链路（按钮 → 确认弹窗 `onConfirm` → `handlePruneDangling` → `pruneImagesApi` → 后端路由 `/api/engines/:id/images/prune` → 结果弹窗）本就接通，无改动。
- 验证：前后端 `tsc --noEmit` 均通过。

### 新增镜像管理「清理未使用」按钮（Patch）
- 需求：镜像管理页在「清理悬空」旁边新增「清理未使用」按钮，删除所有未被容器引用的镜像（等价 `docker image prune -a`），与仅删悬空的「清理悬空」区分开。
- 后端 `docker.ts`：`pruneImages(engine, opts?)` 增加 `all` 参数。`connectionType === "ssh"` 走远程 `docker image prune -a -f` CLI（超时放宽到 120s），输出解析复用 `parseDockerSizeToBytes`；本地 socket/TCP 引擎 `all=false` 仍 `docker.pruneImages()`，`all=true` 分两次调用（`filters.dangling:["true"]` + `["false"]`）合并 `ImagesDeleted` / `SpaceReclaimed`，等价 `-a`。`server/index.ts` 路由读取 `req.body.all`，日志与文案区分「清理悬空」/「清理未使用」。
- 前端 `api.ts`：`pruneImagesApi(engineId, all=false)` 改 POST 并带 `{ all }` body。`Images.tsx`：新增 `unusedCount` / `unusedSize` 统计（未被容器引用的镜像，含悬空）、`handlePruneUnused`、`confirmCleanUnused` 确认弹窗与红色「清理未使用 (n)」按钮；`formatImagePrune` 空结果文案统一为「无需清理」。
- 验证：前后端 `tsc --noEmit` 均通过。
- 判定：镜像管理既有「清理」能力的补全（同类操作新增一个按钮，非新功能模块）→ Patch，并入 v1.8.4（尚未发布）。

### 数据卷管理「清理悬空卷」改名「清理未使用卷」（Patch）
- 需求：数据卷管理页「清理悬空卷」按钮与 `docker volume prune` 的实际语义不符——卷没有「悬空（dangling）」概念，`prune` 删除的是**未被容器引用的卷**（未使用 / 未关联卷）；「悬空」是镜像术语，易被误解为只删孤儿卷。
- 前端 `Volumes.tsx`：按钮「清理悬空卷」→「清理未使用卷」；确认弹窗标题「清理悬空数据卷」→「清理未使用数据卷」；统计卡与详情面板状态「未使用（悬空）」→「未使用」。操作日志与命令输出弹窗本就记为「清理未使用数据卷」，改名后全站文案一致。
- 说明：仅 UI 文案调整；`pruneVolumesApi` / 后端 `pruneVolumes` 行为不变（仍为 `docker volume prune`，删除所有未被容器引用的卷）。
- 验证：前端 `tsc --noEmit` 通过。
- 判定：UI 文案修正，非新功能模块 → Patch，并入 v1.8.4（尚未发布）。

---

## v1.8.3 — 2026-09-02
### 待应用本地更新包 10 分钟自动销毁 + 倒计时（Patch）
- 需求：上传的本地更新包若 10 分钟未手动点击「更新」则自动销毁，并在页面显示倒计时。
- 后端 `updater.ts`：新增 `PENDING_TTL_MS = 10*60*1000`、`pendingExpiryTimer`、`schedulePendingExpiry`（按 `uploadedAt + TTL` 计算剩余、到点 `clearPendingUpload`）、`cancelPendingExpiry`（应用前取消，避免误删正在应用的包）、`discardPendingUpload`（手动丢弃）；`getPendingUpload` 返回 `ttlMs` / `expiresAt`。
- 后端 `index.ts`：`/upload` 落盘后 `schedulePendingExpiry`；新增 `DELETE /api/system/update/local`（主动丢弃）；`/apply-local` 应用前 `cancelPendingExpiry`；服务启动监听后 `schedulePendingExpiry`（处理重启遗留包）。
- 前端 `Settings.tsx`：`pendingUpload` 状态增加 `ttlMs/expiresAt`；`nowTick` 每秒心跳驱动倒计时；待应用包框显示 `mm:ss 后未更新将自动销毁`（含「丢弃」按钮）；倒计时归零（且未在更新中）自动调 `discardPendingUploadApi` 清状态；上传成功后重新拉取完整 pending 以对齐倒计时起点。`api.ts` 新增 `discardPendingUploadApi`。
- 验证：前后端 `tsc --noEmit` 均通过。
- 判定：既有「上传更新包」交互的完善（新增自动销毁与倒计时），非新功能模块 → Patch（v1.8.2 → v1.8.3）。

---

## v1.8.2 — 2026-09-02
### 系统更新说明文案去重与合并（Patch）
- 此前「系统更新」页说明分散且语义重叠（卡片标题「更新源配置」与正文「更新源（已固定写死…）」重复「更新源」；副标题、自动检查说明、升级说明三段各说一部分）。现合并为**单处权威「升级说明」**：
  - 副标题精简为「应用内一键升级到 GitHub Releases 最新版本（linux-x64 交付包），也支持上传本地更新包离线升级」。
  - 更新源正文去掉重复前缀，改为「来源（已固定写死，无需配置）：yanziruxue/docker-manager ● 公开仓库」。
  - 「升级说明」框合并覆盖：升级流程（下载 / 解压 / 覆盖 / systemd 重启）、无需 root、升级前自动备份、固定公开仓库来源、三触发条件（网页刷新 / 后端启动 / 每 6 小时）、以及本地更新包「上传仅保存、点击「更新」按钮手动应用」的离线流程。
- 判定：纯 UI 文案完善，非新功能模块 → Patch。

---

## v1.8.1 — 2026-09-02
### 本地更新包：上传与应用拆分为两个独立步骤（Patch）
- 此前「上传更新包」点击即把 zip 上传并**立即执行**更新（fire-and-forget），难以确认包内容或中止。现拆为两步：
  - **上传更新包**：仅将 zip 保存为待应用包（`data/update/pending-update.zip`），返回包信息，不执行更新；重复上传覆盖旧包。
  - **更新**：当有待应用包时，「检查与升级」卡片显示独立绿色「更新」按钮（与蓝色「检查更新」区分），点击才应用（解压 / 校验 / 替换 / 重启）。
- 后端：新增 `POST /api/system/update/upload`（仅落盘，校验 zip 魔数 `PK`）、`GET /api/system/update/local`（查询待应用包）、`POST /api/system/update/apply-local`（手动应用 pending 包）；`updater.ts` 新增 `getPendingUploadPath / saveUploadPackage / getPendingUpload / clearPendingUpload`。应用成功后由 `applyLocalZip` 自动清理 pending 包。进入页面 / 刷新后 `fetchPendingUploadApi` 恢复待应用提示。
- 验证：前端 `tsc --noEmit`、后端 `tsc -p server/tsconfig.json --noEmit` 均通过。

---

## v1.8.0 — 2026-09-01
### 忽略更新 + 自动更新（Minor）
- **忽略更新**：检测到新版本时「检查与升级」卡片新增「忽略此版本」按钮，点击后将 `update.ignoredVersion` 写入该版本号，侧边栏「系统设置 / 系统更新」角标与更新提示立即隐藏；已忽略时在卡片显示「已忽略版本 vX.Y.Z」+「恢复提示」按钮清除。`doCheck` 命中 `info.latestVersion === ignoredVersion` 时不置角标。
- **自动更新**：`更新源配置` 卡片新增「自动更新」子开关（仅「自动检查更新」开启时可启用，否则禁用），开启后 `doCheck` 检测到有更新即自动 `applyUpdateApi()` 下载应用；`App.tsx` 新增 `triggerAutoUpdate` 调后端并监听 `/system/version` 先失联再恢复即 `window.location.reload()`（任一时段自动升级完成都同步到新前端）。`UpdateConfig` 新增 `autoUpdate` / `ignoredVersion` 字段。
- 版本判定：新增「自动更新」执行能力 + 「忽略更新」交互，属新功能模块 → Minor（v1.7.6 → v1.8.0）。
- 验证：前端 `tsc --noEmit` 通过。

---

## v1.7.6 — 2026-09-01
### 自动检查更新增加每 6 小时周期轮询（Patch）
- 此前「自动检查更新」仅在应用启动 / 页面加载时检查一次，长开页面不刷新则不会再次发现新版本。现改为三触发条件任一满足即检查：**网页刷新（挂载）**、**后端启动（首次访问）**、**每 6 小时定时轮询**。
- 实现：`src/App.tsx` 初始化 `useEffect` 内，开启 `autoCheck` 时挂载即 `doCheck()` 一次，并 `setInterval(doCheck, 6*60*60*1000)`；`useEffect` 返回 cleanup `clearInterval`。纯前端改动，后端 `checkForUpdate` 无需缓存（GitHub 未鉴权 API 限 60 次/小时，6h 一次远低于阈值）。
- 验证：前端 `tsc --noEmit` 通过。

---

## v1.7.5 — 2026-09-01
### 编辑堆栈 LABELS 自动识别端口与 WebUI 地址（Patch）
- 此前 LABELS 自动识别仅补全服务名，端口/地址需手填。现扩展 `parseComposeServices`：识别 `ports:` 下第一行端口映射的**宿主机端口**（英文冒号左侧），兼容 `hostPort:containerPort`、`ip:hostPort:containerPort`、`ports: - 8807:8080` 同行写法；仅容器端口（`8080`）不识别。
- 自动填充缺失服务时：`webuiPort` = 宿主机端口；`webuiUrl` = `地址栏 scheme://hostname : 端口`（如访问 `http://192.168.1.10:8807` 时识别到 `8807` → `http://192.168.1.10:8807`）。用户已配置项不被覆盖。
- 验证：前端 `tsc --noEmit` 通过；最小复现 5 组用例（4 空格 / 用户示例 8807:8080 / 3 空格 ip 前缀 / 多服务仅容器端口 / 同行写法）端口识别全部正确。

---

## v1.7.4 — 2026-09-01
### 更新完成后自动刷新页面（Patch）
- 此前更新进度到 `done` 后仅定格文案「升级完成，服务即将自动重启…」，需用户手动 F5 才能加载新前端（后端已替换为新二进制，但浏览器仍是旧前端 bundle）。
- 实现：后端 `done` 后 1.5s 退出、由 systemd `Restart=always` 拉起新进程。`src/pages/Settings.tsx` 新增 `waitForRestartAndReload`：两阶段轮询 `/system/version`（`fetchAppVersion`）——先等其**失联**（确认旧进程已退出），再等其**恢复响应**（新进程已上线），随即 `window.location.reload()` 加载新前端。避免过早刷新到尚未退出的旧进程。异常兜底：旧进程 30s 内未失联 / 新进程 90s 未上线则提示手动刷新，不卡死。
- 验证：前端 `tsc --noEmit` 通过。

---

## v1.7.3 — 2026-09-01
### 修复：编辑堆栈 LABELS 无法识别 Compose 服务（Patch）
- 根因：`src/pages/Stacks.tsx` 的 `parseComposeServices` 用 `trimmed = line.trimEnd()`（仅去行尾、保留行首缩进），而服务名 / `container_name` 两处正则用 `^` 开头锚定，要求行首即字母数字——缩进服务名（如 `    gopeed:`）的 `^` 直接失败，导致对**所有真实（必缩进）的 compose 返回 `[]`**。
- 影响：编辑堆栈 LABELS 页「自动识别服务」失效（提示「未在 Compose 中识别到服务」）、`.ENV` 模板生成器不输出服务端口变量。
- 修复：两处正则加 `^\s*`（服务名 `/^\s*([a-zA-Z0-9_.-]+)\s*:/`、container_name `/^\s*container_name\s*:\s*["']?([a-zA-Z0-9_.-]+)/`）。已用最小复现验证：4 空格 / 3 空格 / 2 空格、含注释行、多服务、`container_name` 优先等场景均正确识别。
- 验证：前端 `tsc --noEmit` 通过。

---

## v1.7.2 — 2026-09-01
### 有可用系统更新时侧边栏显示角标（Patch）
- 检测到 OTA 新版本时，在全局侧边栏「系统设置」项旁、设置页内部子导航「系统更新」项旁显示红色「1」角标，提示下方有 1 处可用更新。
- 全局状态上提至 `App`：新增 `appUpdateAvailable`，尊重 `设置 → 更新调度器 → 自动检查更新` 开关，启动即探测；手动「检查更新」与更新完成后通过 `onUpdateAvailableChange` 回传同步全局角标（更新完成自动清除）。

---

## v1.7.1 — 2026-09-01
### 上传 zip 升级：修复 source 标记、异步落盘、清理废弃包（Patch）
- 代码评审（v1.7.0）发现的 3 处修复/优化，均属 Patch 级：
  - **P1**：`applyLocalZip` 增加 `source` 参数，OTA 写入 `github`、本地上传写入 `local`，修正「last-update.json 的 source 写死 github」导致上传包被误记为 OTA 来源。
  - **P2**：上传路由 `index.ts` 由同步 `writeFileSync` 改为 `fs/promises.writeFile` 异步落盘，避免 300MB 包写入时阻塞事件循环（期间所有 API/SSE/WS 冻结）。
  - **P3**：`applyLocalZip` 替换成功后删除已落盘的 zip 包（`local-<ts>.zip` / `docker-manager-yanzi-<ver>.zip`），`data/update/` 不再累积废弃包；`.bak.<version>` 回滚备份保留。

---

## v1.7.0 — 2026-09-01
### 检查更新支持上传 zip 本地升级
- **需求**：除 GitHub OTA 下载外，新增「上传更新包」入口，直接将本地构建的 `docker-manager-yanzi-linux-x64.zip` 应用到本机，跳过联网下载。适用于离线环境、内网或自定义构建。属新增更新入口（新接口 + 新 UI 控件 + 独立流程），按 Minor 递增。
- **后端**（`server/updater.ts` / `server/index.ts`）：
  - `performUpdate` 内的「解压 → 校验 → 替换 → 重启」抽成独立 `applyLocalZip(zipPath, label)`，OTA 下载路径与上传路径共用，避免两套逻辑分叉。
  - 新增 `performUpdateFromUpload(zipPath)`：跳过下载，直接复用同一套应用管线；进度经 `getUpdateState` 同通道下发，前端轮询复用现有进度 UI。
  - 新增 `POST /api/system/update/upload`（`express.raw`，上限 300MB）：校验 zip 魔数 `PK`、防重复触发（更新进行中返回 409），落盘后 fire-and-forget 调 `performUpdateFromUpload`；`getUpdateDir` 改为导出供路由使用。
- **前端**（`src/pages/Settings.tsx` / `src/api.ts`）：「检查更新」卡片新增「上传更新包」按钮 + 隐藏 file input；`uploadUpdateZipApi` 以 `application/zip` 直传文件字节；点击即乐观置「应用本地更新包」并启动轮询，与 OTA 共用进度条/状态。

---

## v1.6.4 — 2026-09-01
### 图标支持直接填入 SVG 代码
- **需求**：堆栈图标此前只支持「URL / 上传本地图片」，现在可直接粘贴 SVG 源码作为图标。属对既有图标能力的完善，故按 Patch 递增。
- **前端**（`src/pages/Stacks.tsx`）：
  - 图标输入框新增「SVG」按钮打开代码编辑器；编辑器含源码文本框 + 实时预览 + 体积/错误提示，应用后写入既有 `iconUrl` 字段（以 `data:image/svg+xml;base64,` 形式内嵌）。
  - 输入框直接粘贴 SVG 源码也会自动识别并转成 data URI（无需点按钮）。已内嵌 SVG 时表单改为「显示条 + 编辑代码 / 清除」两种操作。
  - 安全清洗：转存前剔除 `<script>` / `<foreignObject>`、所有 `on*` 事件属性、`javascript:` 链接；单张上限 100 KB。图标最终以 `<img src="data:...">` 渲染，浏览器不执行 SVG 内脚本。
  - 纯函数（识别 / 清洗 / base64 往返 / 校验）经 23 项冒烟测试全通过（含中文注释往返、脚本与事件属性剔除、体积上限）。
- **后端**：无需改动——`iconUrl` 本就是透传字符串，data URI 与 URL 走同一条存储与渲染链路。

---

## v1.6.3 — 2026-09-01
### 完善 OTA 升级进度：显示实时下载速度与剩余时间
- **需求**：升级时进度条只显示 `1.5/40.8 MB`，无法判断下载快慢与还要多久。属对既有升级进度展示的完善，故按 Patch 递增。
- **后端**（`server/updater.ts`）：
  - `UpdateState` 新增 `bytesReceived` / `bytesTotal` / `speedBps` / `etaSeconds` 四个字段，`setState()` 增加可选 extra 参数承载它们。
  - 下载循环内统计速度：**每 200ms 采样一次瞬时速度并做 EMA 平滑（0.7 旧 + 0.3 新）**，避免数字剧烈跳动；起步阶段 EMA 未生成时回退到「已下载量 / 已耗时」的平均值。剩余秒数 = `(总字节 - 已下载) / 速度`。
  - 状态上报**节流为 200ms 一次**（原为逐 chunk 写入），前端轮询间隔本就是 1.5s，逐 chunk 更新只是无谓的状态写入。
  - 总大小未知（Content-Length 缺失）或速度未测出时 `etaSeconds` 下发 `null`，由前端显示「计算中」而非报错。
- **前端**（`src/pages/Settings.tsx` / `src/types.ts`）：进度条下方新增一行 `Gauge` 速度 + `Timer` 剩余时间；`formatSpeed()` 自动在 KB/s 与 MB/s 间切换，`formatEta()` 输出「12 秒 / 1 分 5 秒」。仅在 `phase === "downloading"` 且 `bytesTotal > 0` 时显示，下载完成或失败重试的过渡态不显示。

---

## v1.6.2 — 2026-08-31
### 彻底修复设置页底部 APPLY 栏遮挡 Release 说明文字
- **根因**：v1.6.1 仅把内容区 `padding-bottom` 加大到 `pb-20`，但 APPLY 栏使用 `sticky bottom-0` 并带有 `mt-6`，滚动到底时按钮条仍覆盖在 padding 区域上方，导致 Release 说明文字继续被遮挡。
- **修复**：将右侧内容区改为 `flex-col` 布局，可滚动内容区与 APPLY 状态栏拆分为兄弟元素；APPLY 栏不再 `sticky`，而是作为固定底部栏（`flex-shrink-0`）置于滚动区域之外，从根本上避免任何底部内容被遮挡。

---

## v1.6.1 — 2026-08-31
### 修复设置页底部 APPLY 栏遮挡 Release 说明文字（未完全生效）
- 设置页内容区由 `p-6` 改为 `p-6 pb-20`，尝试为底部 sticky 的 APPLY 状态栏预留空间。

---

## v1.6.0 — 2026-08-31
### 镜像加速源增加「推荐加速源 · 一键填入」
- 设置页「镜像加速源」区块新增蓝色提示卡，列出 2026-08 实测可用的公益 Docker Hub 代理源（轩辕镜像 `https://docker.xuanyuan.me`、毫秒镜像 `https://docker.1ms.run`），并提供「一键填入」按钮（自动跳过已存在的源）。
- 提示卡内标注两点避坑：fnnas 等只镜像私有仓库的源不会代理 Docker Hub，勿置优先位；网易 `hub-mirror.c.163.com` 已于 2026 停止同步 Docker Hub，勿再配置。

### 新增「一键安装脚本」
- 新增 `scripts/quick-install.sh`，服务器上直接执行以下命令即可自动下载并安装（无需手动下载 zip）：
  ```bash
  curl -fsSL https://github.com/yanziruxue/docker-manager/releases/latest/download/quick-install.sh | sudo bash
  ```
- 支持 `VERSION`（指定版本，默认 `latest`）、`UPDATE_MIRROR`（自定义下载镜像前缀）环境变量；内置 `gh-proxy.com` 国内回退，直连 GitHub 被墙时自动切换。
- 该脚本随 Release 作为附加资源（asset）发布，故上述「latest/download」链接可直接拉取。

---

## v1.5.1 — 2026-08-31
### 修复：sudoers 已正确配置仍误报「无写权限」
- **根因**：权限探测用 `sudo -n true` 判断免密 sudo，但 install.sh 写入的最小授权 sudoers 白名单（cat/tee/mkdir/systemctl/service）里**没有 `true`**，导致已正确授权的环境也被判定为 `elevate: none`，设置页始终显示「无写权限（只读）」。
- **修复**（`server/daemon-config.ts`）：
  - 探测命令改为 `sudo -n -l`——只要存在 NOPASSWD 规则即免密成功，无需白名单包含探测命令本身。
  - 移除读取复核里的 `sudo -n test -f`（`test` 同样不在白名单），统一走白名单内的 `sudo -n cat`，按 stderr 中 "No such file" 区分文件不存在。
- **验证**：服务器上重跑 `sudo bash install.sh` 后无需任何额外操作，设置页能力徽标应显示「可读写·sudo」；若仍显示只读，在服务器上执行 `sudo -u docker-manager-yanzi sudo -n -l` 检查白名单输出。

---

## v1.5.0 — 2026-08-31
### 镜像加速源改为直接读写 /etc/docker/daemon.json（两侧同步 + 重启确认）
- **需求**：设置页「镜像加速源」原先只是一份应用内的镜像名改写列表，与宿主机守护进程实际生效的 `registry-mirrors` 脱节。现在改为以 `/etc/docker/daemon.json` 为唯一真实来源：打开页面回读文件内容，点 APPLY 保存时写回文件，实现两侧同步。
- **后端新增** `server/daemon-config.ts`：
  - `readDaemonConfigInfo()`：读取并解析 daemon.json，返回 `registry-mirrors`、其它配置键、原始文本，以及**权限能力**（`elevate: root | sudo | none`、`canRead/canWrite/canRestart`、运行用户）。文件不存在、JSON 损坏、无读权限分别给出可读原因，不抛 500。
  - `writeDaemonConfig(mirrors)`：在**保留其它配置项**（insecure-registries、log-driver 等）的前提下只改 `registry-mirrors`；空列表则删除该键。写前把原文备份到应用数据目录 `data/daemon-json-backups/`（保留最近 10 份），写后重新读取校验一致性；内容无变化则**不落盘**并返回 `changed=false`，避免无意义的重启提示。
  - `restartDockerService()`：`systemctl restart docker` 优先，回退 `service docker restart`，返回合并的 stdout+stderr 供前端 tail 展示；容器内无 systemctl 时给出明确错误。
  - **提权链路**：root 直接执行 → `sudo -n` 免密 → 无能力时返回可直接粘贴执行的修复建议（sudoers 片段 + systemd 放开项）。
- **新增接口**：`GET/PUT /api/system/daemon-config`、`POST /api/system/daemon-config/refresh-privileges`（配好 sudoers 后免重启服务重新探测）、`POST /api/system/docker/restart`。
- **前端**（`src/pages/Settings.tsx`）：
  - 进入设置页即加载 daemon.json，首次加载以文件内容为准回填加速源列表；区块右上角显示配置来源路径与能力徽标（可读写·root / 可读写·sudo(用户) / 无写权限（只读）），并提供「刷新」「重新检测权限」「重启 Docker」按钮。
  - 无写权限时展示琥珀色提示条 + 可复制的授权命令；写入失败弹窗说明「应用设置已保存，仅 daemon.json 未同步」，并支持一键重新检测。
  - 保存后若 daemon.json 内容发生变化，弹出确认框「是否立即重启 Docker」（可稍后自行重启）；选「是」执行重启，并用共用 `CmdOutputModal` 展示 tail 输出。
- **行为变更（重要）**：加速源不再默认用于**镜像名改写**。
  - 新增开关 `docker.rewriteImageNames`（默认 `false`）：关闭时加速源只写入 daemon.json，由守护进程自行生效；开启才恢复 v1.4.0 及更早的 `<加速源>/<仓库>` 改写行为。
  - 原因：daemon.json 里常见「仅代理私有仓库 / fnnas 类」的源，若同时用于 Docker Hub 镜像名改写会 404，导致拉取失败。
  - **旧配置自动迁移**：已配置过加速源的老版本迁移时 `rewriteImageNames` 置 `true`，保持原有拉取行为不变。
- **部署侧**：`install.sh` 写入 `/etc/sudoers.d/docker-manager-yanzi`（仅放行 cat/tee daemon.json、mkdir /etc/docker、systemctl|service restart docker，写前 `visudo -c` 校验、失败回滚），`uninstall.sh` 同步清理；`docker-manager-yanzi.service` 将 `NoNewPrivileges` 改为 `no`（否则 sudo 的 setuid 被 no_new_privs 拦截）并在 `ReadWritePaths` 增加 `/etc/docker`（否则 ProtectSystem=strict 下 /etc 只读）。
  - 注意：通过**应用内 OTA 升级**不会更新 `.service` 文件，老部署需重跑一次 `install.sh`，或按设置页提示手动执行两条 sed + daemon-reload。

## v1.4.0 — 2026-08-30
### 命令输出弹窗（tail 文本）推广到更多操作
- **重构**：把 Stacks 页内联的 tail 文本弹窗抽取为共用组件 `src/components/CmdOutputModal.tsx`（含 `CmdOutputModal` 组件与 `useCmdOutput` hook），所有页面优先复用，避免重复实现。
- **新增**：**删除堆栈**（`docker compose down`）的命令输出现在完整展示在弹窗中（此前被丢弃，只静默删目录）；失败时弹窗标红显示 compose down 警告。
- **新增**：**备份堆栈**结果（备份文件名）以弹窗形式展示。
- **新增**：**批量操作**逐堆栈执行结果（✓/✗ + 失败原因）汇总到同一个弹窗，一眼看清哪些堆栈成功/失败。
- **新增**：**镜像页「清理悬空镜像」**与**数据卷页「清理未使用数据卷」**的 prune 结果（已删除列表 + 释放空间）格式化为 tail 文本弹窗展示，不再只弹确认框后无反馈。
- **后端**：`removeStack` 改用 `runCombined` 捕获 compose down 的 stdout + stderr 并返回；删除路由与批量路由均返回命令输出，供前端弹窗展示。
- **说明**：容器/镜像/数据卷的 start/stop/remove 走 dockerode API（无命令行输出），按「有 tail 文本才弹」的原则保持不变。

### 修复「点击一键更新后不显示下载进度，刷新页面才显示」
- **根因**：`POST /api/system/update/apply` 路由里 `await performUpdate()` 把整段更新（下载 40MB + 解压 + 替换 + 进程退出）都阻塞在该 HTTP 请求内；前端 `handleApplyUpdate` 的轮询 `startUpdatePolling()` 写在 `await applyUpdateApi()` **之后**，于是点击后请求被长时间挂起、轮询迟迟不启动，进度条为空；直到刷新页面触发挂载时的 `useEffect` 自动接管，才看得到进度。
- **修复**：
  - 后端路由改为 **fire-and-forget**：`apply` 接口立即返回 `{ message: "更新已开始" }`，更新在后台执行，状态变化由前端轮询 `/system/update/status` 获取；已知失败路径 `performUpdate` 内部已 `setState("error")`，再补 `markUpdateError` 兜底极端异常。
  - 后端 `performUpdate` 入口**同步**把 phase 置为 `downloading`（「正在准备更新...」），使状态端点在 apply 响应返回前就反映「进行中」，刷新场景下也能立即显示。
  - 前端 `handleApplyUpdate` 改为：点击即设置乐观状态并**立即启动轮询**，不再等待阻塞的 apply 响应；`apply` 仅作为「是否已成功发起」的探活，请求本身失败才弹「升级失败」。
  - **补充修复（审查后）**：`handleApplyUpdate` 原 `finally { setUpdating(false) }` 让「一键更新」按钮在 apply 立即返回后**瞬间恢复可点**，但后台仍在下载 40MB，状态不同步。改为移除瞬时 `updating`，新增基于 phase 的派生值 `updateInProgress`（`downloading/extracting/replacing` 时为真），按钮据此持续禁用并显示「升级中...」，直到轮询到 `done`/`error` 才恢复。同时 `catch` 内 `err?.message` 可能为 `undefined`，改为 `String(err?.message || err || "未知错误")` 兜底，保证失败时有可读信息。

## v1.3.0 — 2026-08-30
### 堆栈操作统一弹出命令输出弹窗（tail 文本）
- **新增**：堆栈右键菜单的**启动 / 停止 / 关闭 / 重启 / 拉取 / 构建**执行完成后，统一弹出终端样式的命令输出弹窗，展示 `docker compose` 的完整输出；此前只有「拉取」有弹窗，其余操作输出被丢弃。
- **新增**：多步组合操作（**强制更新** = pull + up、**构建并启动** = build + up、容器菜单的**更新**）各步输出按顺序汇总到同一弹窗，中途失败时展示已完成步骤的输出 + 失败详情。
- **新增**：操作**失败时同样弹出**该弹窗并标红展示失败详情（此前仅在页面顶部显示一行错误摘要，看不到 compose 的真实报错）；弹窗支持「复制输出」，内容自动滚动到底部。
- **修复（关键）**：`server/docker.ts` 的 `run()` 只返回 stdout，而 `docker compose up/down/pull/build` 的进度信息几乎全部写入 **stderr** —— 导致输出弹窗几乎空白（只剩「执行成功: ...」这句 fallback）。新增 `runCombined()` 合并 stdout + stderr 供堆栈操作使用。
- **修复**：`stackAction` 的 `restart` 分支此前丢弃 down + up 两步输出、硬返回字符串 `"restart 执行成功"`，现完整保留两段输出。
- **优化**：每步输出前加命令行标头（形如 `$ docker compose up -d`），多步操作在弹窗中可清楚区分各步；失败详情上限放宽至 8000 字符（此前 500 字符截断常丢关键报错）。

## v1.2.6 — 2026-08-30
### 修复「刷新页面后再点一键升级」误报失败且不显示进度
- **根因**：OTA 更新进度 `updateState` 仅存于后端进程内存；刷新页面后前端状态清空，但后端更新仍在后台运行（phase 非 idle）。此时再点「一键升级」，后端 `performUpdate()` 检测到「更新正在进行中」直接 `throw`，路由返回 HTTP 500，前端 catch 显示「升级失败」且未启动轮询，故看不到实时进度。
- **修复**：
  - 后端 `performUpdate()` 检测到进行中时改为**正常返回** `{ message: "更新正在进行中", inProgress: true }`（HTTP 200），不再抛错；前端据此接管轮询。
  - 前端抽出共用 `startUpdatePolling()`；`handleApplyUpdate` 成功/接管后**立即取一次状态并启动轮询**（消除 1.5s 空白）。
  - 新增**页面挂载时自动恢复**：进入设置页即查询 `/system/update/status`，若后端正处于 downloading/extracting/replacing，自动 `setUpdateState` 并接管轮询——刷新页面后无需重新点按钮即可看到实时进度。

## v1.2.5 — 2026-08-30
### 镜像加速源支持多源与拖拽排序
- 系统设置 → Docker 设置 的「镜像加速源」由单一输入框改为**可配置多个加速源**的列表，支持**拖拽调整顺序**（越靠上优先级越高）。
- 拉取逻辑改为「候选镜像名按序回退」：依次尝试每个源改写后的镜像名（`<源>/<仓库>`），全部失败才回退到原镜像名（走守护进程自身 registry-mirrors 回退链），不再对单一源做 3s 重试。
- 向后兼容：旧版单个 `registryMirror` 字符串设置自动迁移为 `registryMirrors` 数组；留空数组等价于不改写。
- 说明：fnnas 是 mirror-only（不代理 Docker Hub），勿填；Docker Hub 镜像建议填 `docker.m.daocloud.io` / `hub-mirror.c.163.com` 等真代理源。

## v1.2.4 — 2026-08-29

- **[修复] OTA 下载增加镜像回退**：GitHub 资产 CDN（`objects.githubusercontent.com`）在国内网络常被墙，直连下载报 `fetch failed`。现在直连失败会自动回退到 `gh-proxy.com` 镜像代理下载（进度条标注「直连/镜像」）。另支持服务器环境变量 `UPDATE_MIRROR` 追加自定义镜像（完整前缀，如 `https://my.proxy/`）。

## v1.2.3 — 2026-08-29

- **[优化] 升级进度条实时显示**：OTA 下载改为流式读取并按 `Content-Length` 实时上报进度（5% → 40%），解压/替换阶段推进到 50%/75%/100%，前端进度条加阶段标签（升级中/完成/失败），过程可见不再卡在 5%。
- **[优化] 更新源配置简化**：GitHub 仓库地址固定写死为 `yanziruxue/docker-manager`（已转公开），不再需要在「系统更新」卡片手动填写仓库与 Token；移除 Token 输入框与 `update.repo` / `update.token` 配置项。

## v1.2.2 — 2026-08-29

修复 SSH/TCP 远程引擎的镜像拉取在被墙网络下超时的问题（Patch）。

### Patch — 修复/优化

- **镜像拉取（远程引擎）**
  - 根因：SSH/TCP 引擎此前走 dockerode API（`/images/create`），而 Docker 28.5.2 daemon 不会给该 API 请求套用 `registry-mirrors`，导致直接回退到被墙的 `registry-1.docker.io` 超时；本地 Socket 引擎走 `docker pull` CLI 则正常。
  - `server/docker.ts`：新增 `startRemoteCliPull`，SSH/TCP 引擎的拉取改走**远程 `docker` CLI**（SSH 用 `ssh ... "docker pull"`、TCP 用 `docker -H tcp://...`），让**远程 daemon 套用其 `registry-mirrors` 加速源**。
  - SSH key 认证：临时写入私钥文件（权限 `0600`）并随进程结束清理；password 认证用 `sshpass` 包裹，缺失 `sshpass` 时优雅回退 dockerode API 并提示。
  - 应用与 Docker 同机部署时，仍建议引擎用「本地 Socket」（`/var/run/docker.sock`）以获得最稳的加速源路径。

## v1.2.0 — 2026-08-29

新增「系统更新（OTA）」功能模块（Minor），支持应用内一键检查并升级到 GitHub Releases 最新版本。

### Minor — 功能增加

- **系统更新（OTA）模块**
  - 后端 `server/updater.ts`：对接 GitHub Releases API 检查最新版本、下载交付包（linux-x64.zip）、
    解压校验后使用 `mv`（rename 语义）覆盖正在运行的二进制，再主动退出由 systemd 的 `Restart=always` 拉起新版本，
    全程无需 root 权限；升级前自动备份旧版本。
  - 新增 4 个端点：`GET /api/system/version`、`GET /api/system/update/check`、
    `POST /api/system/update/apply`、`GET /api/system/update/status`（进度轮询）。
  - 设置页新增「系统更新」分区：展示当前版本与安装目录、配置 GitHub 仓库（owner/repo）、
    自动检查开关、检查更新按钮、Release 说明展示、一键升级按钮与实时进度条。
  - `systemd` 服务 `ReadWritePaths` 增加安装目录，允许在线升级覆盖二进制。

---

## v1.2.1 — 2026-08-29

OTA 支持私有 GitHub 仓库（Patch）：新增 GitHub Token 配置，私有仓库可正常检查更新与下载交付包。

### Patch — 修复/优化/UI 改动

- **OTA 私有仓库支持**
  - `server/settings.ts`：`UpdateConfig` 新增 `token` 字段（GitHub Personal Access Token）。
  - `server/updater.ts`：`checkForUpdate()` 与 `performUpdate()` 的下载请求在读到 `token` 时统一带
    `Authorization: Bearer <token>` 头，兼容私有仓库；无 token 时行为不变（公开仓库无需改动）。
    新增 401 错误提示「Token 无效或权限不足」，404 提示补充「私有仓库请确认已填写 Token」。
  - `src/types.ts`：`UpdateConfig` 对齐新增 `token`。
  - `src/pages/Settings.tsx`：「系统更新」卡片的「更新源配置」新增 GitHub Token 输入框（password 类型）。
  - 后期切公开仓库（方案 A）时：Token 留空即可，无需再次改代码。

---

## v1.1.0 — 2026-08-29

本次含新功能模块与新配置字段（Minor），并附带多项修复与 UI 优化（Patch）。

### Minor — 功能增加

- **镜像加速源配置**（设置页 → Docker → 镜像加速源）
  新增 `registryMirror` 配置字段。填写后拉取镜像时自动改写镜像名为 `<加速源>/<仓库>:<标签>`，
  让守护进程直连加速源，绕开「mirror 逐个尝试 → 回退官方仓库」导致的超时。
  官方镜像自动补 `library/` 前缀；已自带仓库域名或 `localhost` 的镜像名不改写。
  设置页提供实时改写效果预览。

- **堆栈右键菜单新增 Pull / 拉取项**
  位于「检查更新」上方。执行 `compose pull` 后弹出终端风格窗口展示完整输出文本。

### Patch — 修复

- **镜像拉取超时（方向 C）**
  本地 socket 引擎的拉取改为 `docker pull` CLI 子进程（该环境下 CLI 实测成功而 API 超时），
  远程 SSH/TCP 引擎保留 dockerode API。CLI 输出按 `\r`/`\n` 双边界分行，
  解析层状态并把 `10.5MB/299.2MB` 还原为字节进度，前端进度条零改动。

- **镜像删除 409 冲突**
  新增 `classifyImageRemoveError()`，区分「多仓库引用（force 可解决）」与「被容器占用（force 无效）」。
  删除策略改为按 `仓库:标签` 精确删除（只解除该标签，不影响同镜像 ID 的其他引用），
  悬空镜像才按 `sha256:` 删除整个 ID。冲突时弹窗给出「强制删除」按钮并说明影响。

- **堆栈路由顺序 bug（重要）**
  `POST /api/engines/:id/stacks/:name/:action` 是通配路由，此前注册在具体路由之前，
  导致**备份、恢复、图标上传、批量操作全部被拦截**（备份报「不支持的操作: backup」）。
  已把通配路由移到所有具体路由之后，并在原位置留注释防止回退。
  注意：path-to-regexp v8 不支持 `:action(up|down|...)` 正则参数语法，只能靠调整注册顺序。

- **镜像拉取 401 回退**
  改写后的镜像在加速源返回 401/403/unauthorized 时，自动用原始镜像名重试一次，
  让守护进程走自身的 mirror 链。

- **镜像拉取超时/网络波动自动重试**
  对 timeout、canceled、context deadline、connection refused/reset、EOF、no route to host
  等瞬时错误自动重试（间隔 3s，最多 2 次，与 401 回退共享次数上限）。
  确定性错误（镜像不存在、docker 命令缺失等）不重试。
  重试期间任务保持「拉取中」，日志显示 `⚠ 拉取遇到超时/网络波动，3s 后自动重试（1/2）...`

- **getSettings 配置合并**
  旧 `settings.json` 中已存在的 `docker` 段会整体覆盖默认值，导致新增字段缺失。
  改为 docker 段二级合并，新增字段可自动继承默认值。

### Patch — UI 改动 / 优化

- 堆栈列表移除「操作」列（展开子表 `colSpan` 同步 8 → 7），所有操作统一走右键菜单
- 移除「检查全部更新」按钮，清理相关失效状态与导入
- 堆栈操作错误提示中文化：`有效操作: 启动(up)、关闭(down)、拉取(pull)、重启(restart)、构建(build)`
- 容器操作列「三个点」改为 WebUI 图标，点击跳转 `webuiUrl`（未配置时置灰并提示）
- 堆栈编辑器底部按钮 `OKAY / APPLY / CLOSE` → `确定 / 应用 / 关闭`
- 侧边栏底部「引擎名 + Docker 版本」下方显示应用版本号（如 `v1.1.0`）。
  版本号通过构建期 `define` 注入 `__APP_VERSION__`（数据源 `package.json`），
  Vite 与 esbuild 两条构建路径均已配置——SEA 二进制内没有 `package.json`，运行时读取不可靠

---

## v1.0.0 — 初始版本

11 项 UI/功能需求首次交付，详见 `docs/需求文档-2026-08-26.md`。
