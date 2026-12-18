# AGENTS.md — Gemini UI Development Guide

本仓库是一个**零构建 Chrome 扩展（Manifest V3）**，用于将 Google Gemini 网页版（`https://gemini.google.com/*`）精调为克制、利落的 **ChatGPT 网页风格**，支持浅色 / 深色双主题和一键即时恢复原版。

任何 Agent 在修改本仓库代码前，请先阅读并严格遵守以下工作流与约束。

---

## 1. 项目架构与硬约束

### 目录职责
- `manifest.json`：MV3 清单（`toggle.js` 与 4 个 CSS 均在 `document_start` 注入，避免首屏闪烁）。
- `src/toggle.js`：同步读取 `localStorage` 缓存设置 `html[data-gemini-ui="on"]`，并与 `chrome.storage.local` 保持实时同步，实现无需刷新页面秒切自定义 / 原版样式。
- `popup/`：工具栏极简开关弹窗（`popup.html` / `popup.css` / `popup.js`）。
- `styles/tokens.css`：全部设计变量（ChatGPT 字体栈、字号、行高、`--gui-content-width: 768px`、圆角、浅色/深色色板以及 Gemini 官方 `--gem-sys-*` / `--lumi-sys-*` 令牌桥接）。
- `styles/typography.css`：正文、标题、列表、引用块、行内代码、表格、首页欢迎语与输入框文字排版。
- `styles/layout.css`：解除 Gemini `708px` 内层宽度锁、统一 `768px` 阅读列与输入框宽度、对话轮次间距、SSR 骨架框对齐与滚动条。
- `styles/components.css`：侧边栏、输入框（含 SSR 无重影水合切换）、用户气泡、用户消息内联编辑卡片、代码块、思考折叠块与菜单/弹窗圆角。

### 绝对不能违反的原则
1. **保持零构建**：纯原生 CSS + 原生 JS，不要随意引入 Vite / Webpack / React / Tailwind 等构建链。
2. **全量开关门控**：`styles/*.css` 中的**每一条 CSS 规则都必须以 `html[data-gemini-ui="on"]` 开头**。移除 `data-gemini-ui` 属性后，页面必须 100% 瞬间还原为未受任何影响的 Gemini 原版样式。
3. **不绑混淆类名**：不要依赖 `_ngcontent-ng-cXXXX` 或短随机哈希类，优先使用自定义元素标签（`user-query`、`model-response`、`input-area-v2`、`code-block`、`table-block`、`bard-sidenav`、`thinking-overlay`）、语义类名及官方 CSS 变量（`--gem-sys-*`、`--lumi-sys-*`）。

---

## 2. 调试与 DOM 排查工作流（必读）

> **严禁在未看清真实 DOM / 计算样式的情况下盲猜 Gemini 选择器。**
> **不要启动未登录的内置 `browser` 子代理去访问 `gemini.google.com`**——未登录 Google 账号既看不到真实对话 DOM，也无法加载本地未打包扩展。

### 首选方式：通过 `chrome-devtools-mcp` 直连用户当前 Chrome
1. 先调用 `chrome-devtools-mcp` 的 `list_pages`，找到用户已登录的 `https://gemini.google.com/...` 标签页（如需 1:1 核对样式基准，也可顺便查看用户打开的 `https://chatgpt.com/...` 标签页）。
2. 使用 `evaluate_script`（读数据务必传 `waitForStableDom: false`）直接读取：
   - 目标元素及其祖先/子节点的 `getComputedStyle`、`getBoundingClientRect()`；
   - 伪元素 `getComputedStyle(el, '::before')` / `::after`（Gemini 大量用伪元素画线、画圆点、画渐变）；
   - `document.styleSheets` 中 Gemini 原生规则（排查高优先级规则、容器查询 `@container`、写死的 `708px` 等）。
3. **排查 SSR / 刷新闪烁类问题（如 `.initial-input-area`）**：Angular 水合后会删掉 SSR 内联 `<style>` 和骨架节点。可在 `evaluate_script` 中同源执行 `await (await fetch(location.href, { credentials: 'include' })).text()` 直接提取原始 SSR HTML 与内联 CSS，**不要擅自刷新用户当前标签页**。

### 降级方式：当 `chrome-devtools-mcp` 不可用时
1. 先自查 `styles/*.css` 是否触发了下方第 3 节中的已知冲突（变量泄漏、简写覆盖、伪元素叠加等）。
2. 可参考外部开源项目 [`xyzbuddy/GeminiFX`](https://github.com/xyzbuddy/GeminiFX)（尤其是 `src/themes/gemini-bridge.css` 和 `src/content/dom-adapter.ts`）确认 Gemini Luminous (`lr26`) 的稳定变量与锚点模式。
3. 若涉及尚未见过的 Gemini 新 DOM 结构且无法连上 DevTools，**明确请用户二选一**：
   - 重新连接 Chrome DevTools MCP；
   - 或在 Chrome DevTools 中右键目标元素 → **Copy outerHTML**（连同相关 Computed 样式）粘贴到对话中，拿到真实 DOM 后再精准修改。

---

## 3. Gemini Luminous (`lr26`) 踩坑清单（严禁回退）

以下均为在真实 `gemini.google.com` 上实测验证过的关键坑点：

### 3.1 图标字体与 KaTeX 保护
- 新版 Gemini 使用 **`Luminous Symbols`（`.lumi-symbols`）** 和 `Google Symbols`（`.google-symbols`），数学公式使用 `KaTeX_*`，且 Google 随时可能重构图标组件标签或嵌套子元素（如 `mat-icon` 内套子节点或新组件）。
- **禁止**覆盖 `mat-icon` / `.mat-icon` 的 `font-family`（把 `.lumi-symbols` 覆盖成 `Google Symbols` 会导致图标变成 `_L`、`OF` 等乱码）。
- **禁止**覆盖 `--gem-sys-typography-icon-scale--*` 变量。
- **禁止**使用 `chat-app :not(...)` 或 `body *` 这类高优先级黑名单通配符覆写 `font-family`（一旦 Google 新增图标标签/类名或内部子 `<span>`，连字图标就会立刻退化成 `ni_`、`plu:`、`tu` 原始文本）。必须改用 `--gem-sys-typography-*-font-name` 官方文本变量 + 明确的白名单文本容器选择器。

### 3.2 `--gem-sys-typography-type-scale--body-l-line-height` 必须按区域隔离
- **禁止**在 `html[data-gemini-ui="on"]` 根级别覆盖 `--gem-sys-typography-type-scale--body-l-line-height: 26px !important`！
- 仅在 `model-response` 内设为 `26px`（ChatGPT 正文 `16px / 26px`）。
- `input-area-v2` 内部必须锁为 **`22px`**（与 `.ql-editor` `22px` 高度一致，否则占位符“问问 Gemini”会下沉错位）。
- `user-query` 必须保留 Gemini 原生 **`24px`**，否则长提示词 3 行折叠高度计算与展开按钮 `∨` 位置会错位压字。

### 3.3 Markdown 水平网格与 `708px` 内层锁
- Gemini 在 `.markdown.md-content > *`、`user-query`、`.response-content > *`、`thinking-overlay`、`model-thoughts`、`.response-footer`、`.response-container-header/footer` 等多处写死了 `max-width: 708px; margin-inline: auto;`。
- 修改 Markdown 元素的上下边距时，**只使用 `margin-block-start` / `margin-block-end`**，严禁用 `margin:` 简写清零 `margin-inline`。
- 放宽列宽时使用 `.markdown.md-content > *`，**不要用裸 `.md-content > *`**——因为表格的 `div.table-content` 也带有 `.md-content` 类，会误伤 `<table>` 导致假横向滚动条。

### 3.4 Gemini 伪元素“双线 / 叠字”陷阱
- **`blockquote::before`**：Gemini 用伪元素画了一条虚线竖条；加 `border-inline-start` 时必须同步 `blockquote::before, blockquote::after { display: none !important; content: none !important; }`，且把 `font-style` 改回 `normal`（原版是 `17px` 斜体）。
- **`th::after` / `td::after`**：Gemini 用 `::after` 画表格行底线；自定义 `border-bottom` 时必须隐藏 `th::after` 与 `td::after`，否则每行都会出现双横线。
- **`ul > li::before`**：Gemini 给无序列表加了 `padding-left: 36px` + `9px` 空心圆 SVG `mask-image`（包含 `li > blockquote > ul > li` 等深层嵌套）；必须对 `.markdown ul` **全层级**统一收口（`list-style: none`、`padding-inline-start: 20px`、`mask-image: none` + `5px` 实心圆点）。
- **侧边栏激活态**：`bard-sidenav .gem-nav-list-item::before` 单独带有 `border-radius: 9999px`，改圆角必须同时作用在元素本身与 `::before` / `::after`。

### 3.5 代码块（浅色模式黑底白字陷阱）
- Gemini Luminous 浅色模式下代码块默认是黑底白字（`--lumi-sys-color--code-background: #141414`、`--lumi-sys-color--code-primary-text: #fff`）。
- **禁止**只改 `<pre>` 背景色为浅灰，否则会变成白底白字 + 外层黑色 L 形边。正确做法是通过 `--lumi-sys-color--code-*` 整套变量统一切换浅色 / 深色代码色板。
- 边框只加在最外层 `code-block .code-block`，清除 `.code-block-internal-container` 与 `.formatted-code-block-internal-container` 的边框，避免多层套框。

### 3.6 首页输入框 SSR → Angular 无重影水合
- 首页刷新时 SSR 先渲染 `.initial-input-area.lm-input-redesign-ssr`（原版 `min-height: 64px`、`--ssr-sidenav-open-width: 308px` 而真实侧边栏是 `288px`），随后 Angular 挂载 `input-area-v2`（兜底 `--initial-input-half-height: 32px`）并在 `.children-ready` 就绪前短暂为空壳。
- 当前稳态方案（勿破坏）：
  - 统一 `768px` 宽、`56px` 高、`26px` 圆角、`--ssr-sidenav-open-width: 288px`、`--initial-input-half-height: 28px`（不加 `!important` 以便多行输入动态扩展）；
  - `.children-ready` 就绪前隐藏空壳 `input-area-v2:not(:has(.children-ready))`；
  - `body:has(input-area-v2 .children-ready) .initial-input-area { display: none !important; }` 同帧切换，彻底消除双框重影与空白高度跳动。

### 3.7 用户气泡与内联编辑卡片
- `.user-query-bubble-with-background` 必须同步设置 `--lumi-sys-color--surface-dim: var(--gui-bubble-bg)` 与 `--lumi-sys-color-acc-color--accent-container: var(--gui-bubble-bg)`，确保长消息折叠渐变无缝融合；避免对其 `padding` 强加 `!important` 压坏折叠展开间距。
- 编辑态中 `user-query-content > .user-query-container.edit-mode` 同时包裹编辑器和 `.edit-button-area`，直接把该容器样式化为一体式 ChatGPT 浅灰圆角编辑卡片（`22px` 圆角、右下角 `34px` `取消` / `更新` 药丸按钮）。

### 3.8 表格与横向滚动
- `table-block .table-content` 清除 `padding-inline`，并把 `::-webkit-scrollbar-track` 的 `margin` 清零（抵消 Gemini 容器查询加的轨道内缩），不要使用 `scrollbar-gutter: stable`。
- `table` 使用 `min-width: 100%; width: max-content; max-width: none;`，配合 `th { white-space: nowrap }` 和 `td { min-width: 110px; max-width: 380px }`：少列表格铺满 `768px` 无滚动条，多列宽表自然横向滚动不压折。

### 3.9 新版 Chat Island / Sidenav Island（React + StyleX + Base UI + Lexical）
Google 已将对话区、输入框和侧边栏迁移至 `islands` 架构（仍挂在 `chat-app` / `bard-sidenav` 壳内），旧 Angular 标签（`.markdown`、`user-query`、`input-area-v2`、`.conversation-container`）在新页面中不再出现，必须同时保留新旧两套规则：
- **严禁绑定 StyleX 原子类（`.x1717udv` 等）和混淆 CSS 变量（`--x...`）**，仅使用语义标签与稳定属性锚点：
  - 根与主题：`[data-chat-island-root]`、`[data-root-style="light"|"dark"]`、`[data-test-id="side-nav"]`；
  - 对话区与轮次：`[data-chat-scrollport] article > div`（原 `708px`）、`section[data-test-id="user-query"]`、`section[data-test-id="model-response"]`、`[data-inline-copy-host]`；
  - 用户气泡：`[data-testid="user-prompt-bubble"]`、`[data-testid="user-prompt-content"]`、`[data-testid="user-prompt-collapse-toggle"]`、`[data-testid="user-turn-actions"]`；
  - 输入框：`[data-chat-island-root] form`、`[data-test-id="prompt-input"][data-lexical-editor="true"]`（外层宽原 `660px`）；
  - 代码块：`[data-testid="code-block"]`、顶栏 `[data-suppress-highlight-to-ask]`、代码体 `code[data-testid="code-content"]`。
- **图标防误伤与特异性隔离**：
  - Chat Island 中的连字图标是 `<span aria-hidden="true" style="font-variation-settings: ...">`，而正文文字被包在普通 `<span>` 中；覆写正文 `p span` / `li span` 字体时，必须用 `:where(:not([aria-hidden="true"]):not([style*="font-variation-settings"]):not(.katex):not(.katex *):not(code):not(code *))`——既保证 0 图标乱码，又保持零额外特异性，防止压过表格单元格（`14px/20px`）、引用块与行内代码。
  - 行内代码 `code` 设 `font-size: 0.875em`，其内部 `code span` 必须设为 `font-size: inherit`（避免 `0.875em` 二次叠乘缩成 `12.25px`）。
- **伪元素/结构性装饰替代**：
  - 列表圆点不再用 `::before`，而是 Grid 子节点 `li > div[aria-hidden="true"][data-hide-from-message-actions] > svg > circle`；
  - 引用块竖线是 `blockquote > div[aria-hidden="true"]`；
  - 表格底线是 `<span data-table-cell-divider="true">`，自定义边框时必须隐藏它防止双横线；
  - 侧边栏行圆角只作用于包含文字 `span` 且非折叠头的项（`:has(> span:not([aria-hidden="true"])):not([aria-controls])`），避免把 `36px`/`24px` 圆形图标按钮变方。
- **DevTools 验证注意**：`side-nav` 和导航项带有 `transition: background-color 0.15s~0.3s`，注入样式后同步立即读 `getComputedStyle` 会读到过渡第 0ms 的旧值，属正常现象。

---

## 4. 后续功能边界（SVG / Mermaid 自动渲染 Roadmap）

后续实现 SVG / Mermaid 代码块渲染时，必须遵守以下安全与稳定性边界：
1. **不破坏 Angular DOM**：绝不删除或改写 `<code-block>` 内部节点；将预览卡片 `insertBefore` 挂载到 `<code-block>` 同级前方，预览态仅用 CSS 隐藏原 `<code-block>`，并定期清理 SPA 切会话后的孤立卡片。
2. **绕开 CSP 与 Trusted Types (`TrustedHTML`)**：
   - Content script 内**禁止使用 `innerHTML`**（全部用 `document.createElement` / `textContent`）。
   - `mermaid.min.js` 必须本地打包进扩展（不可加载外部 CDN）。
   - 在扩展本地沙盒 `iframe`（`viewer.html`）内运行 Mermaid 并用 `DOMParser` 清洗 SVG（剥离 `<script>`、`on*` 事件与 `javascript:` 链接），通过校验 `event.origin` 的 `postMessage` 通信并回传自适应高度。
   - 隐藏预览 `iframe` 时禁止用 `display: none`（会导致 Mermaid `getBBox()` 返回 `0`），应使用 `height: 0; overflow: hidden; visibility: hidden; pointer-events: none;`。
3. **流式防抖**：监听 `MutationObserver` 时对代码块文本做约 `550ms` 防抖，语法报错时自动保留源码不卡死。

---

## 5. 修改后自检与发布规范

每次修改完成后执行以下校验：
1. **语法校验**：
   - 校验 `manifest.json` 为合法 JSON；
   - 校验所有 `styles/*.css` 大括号配对无遗漏，且新增规则都带 `html[data-gemini-ui="on"]` 前缀；
   - 对修改过的 `.js` 文件执行 `node --check`。
2. **验证提示**：提醒用户在 `chrome://extensions/` 点击扩展刷新并刷新 Gemini 页面验证（同时用弹窗开关对比原版确认无副作用）。
3. **发版**：用户确认满意准备推送新版本时，按需递增 `manifest.json` 中的 `version` 后再 commit & push。
