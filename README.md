# Gemini UI

极简、零构建的 Chrome 扩展（Manifest V3），将 **Google Gemini 网页版** 的排版、留白、圆角与视觉层次精调为克制利落的 **ChatGPT 网页风格**，支持浅色 / 深色双主题与一键即时切回原版。

## 特性

- **系统原生字体栈**：复刻 ChatGPT 网页端字体栈（macOS 自动映射为 SF Pro + 苹方，Windows 为 Segoe UI），严格保留 Gemini 图标字体（`Luminous Symbols` / `Google Symbols`）与 `KaTeX` 数学公式。
- **克制文档排版**：`16px / 26px` 正文、收敛标题层级（`H1 22px` / `H2 18px` / `H3 16px`）、统一各层级列表的 `5px` 实心圆点与紧凑缩进、单竖线正体引用块、极简去竖线表格。
- **统一阅读宽度**：解除 Gemini 默认 `708px` 内层限制，统一正文、思考状态条（`thinking-overlay`）、底部操作栏与输入框为 `768px` 对齐列宽。
- **平滑无闪烁刷新**：对齐首页 SSR 骨架框与 Angular 水合后的 `56px` 高度与位置，杜绝刷新重影与跳动。
- **明暗双主题适配**：浅色 `#fcfcfc` / `#0d0d0d`、深色 `#212121` / `#171717`，通过 Gemini 原生 `--lumi-sys-color--code-*` 令牌统一代码块高亮配色。
- **一键恢复原版**：点击扩展图标弹出开关面板，无需刷新网页即可实时切换自定义样式 / Gemini 原版。

## 安装使用

1. 打开 Chrome 访问 `chrome://extensions/`
2. 开启右上角 **开发者模式（Developer mode）**
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本项目根目录
4. 刷新 `https://gemini.google.com/` 即可生效

## 自定义微调

所有可调参数（字体、字号、行高、阅读列宽 `--gui-content-width`、圆角、浅色/深色色板）集中在 `styles/tokens.css`，改完保存并在 `chrome://extensions/` 点击扩展刷新即可生效，无需任何构建工具。

## 目录结构

```text
├── manifest.json           # MV3 扩展清单
├── popup/
│   ├── popup.html          # 一键开关弹窗
│   ├── popup.css           # 弹窗样式（自适应系统深浅色）
│   └── popup.js            # 状态同步（chrome.storage.local）
├── src/
│   └── toggle.js           # document_start 零闪烁状态注入与实时响应
└── styles/
    ├── tokens.css          # 字体、字号、列宽、圆角与明暗主题变量
    ├── typography.css      # Markdown 排版、标题、列表、引用、行内代码、表格
    ├── layout.css          # 统一 768px 列宽、轮次间距、SSR 骨架框对齐
    └── components.css      # 侧边栏、输入框、用户气泡、代码块与无重影水合切换
```

## Roadmap

- [ ] SVG / Mermaid 代码块自动预览（预览/源码切换、全屏缩放拖拽、导出 SVG / PNG）
