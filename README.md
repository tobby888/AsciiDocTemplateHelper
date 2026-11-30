# AsciiDoc Theme Studio (`AsciiDocTemplateHelper`)

基于 **Tauri v2 + Svelte 5 + TypeScript + Rust** 构建的可视化 AsciiDoc PDF YAML 主题与双路径构建脚本生成工具。告别死记硬背复杂的 `asciidoctor-pdf` YAML 键名，通过勾选、下拉、滑块与拖拽交互，实时预览多页中文文档排版效果并一键导出完整项目包。

## 核心特性

1. **系统字体自动扫描与中文（CJK）深度适配**
   - Rust 后端通过 `ttf-parser` 原生扫描 Windows / Linux / macOS 字体目录，支持 `.ttf`、`.otf` 与 Windows 常见的 `.ttc` 字体集合（自动解析 `face_index`）。
   - 自动检测汉字字形覆盖（标记 `CJK`）与等宽字体（标记 `等宽`），并提取中文本地化名称（如 `微软雅黑 (Microsoft YaHei)`、`宋体 (SimSun)`）。
   - 字体预览库支持直接以目标字体实时渲染自定义中英文例句，一键设为正文主字体、标题字体、代码字体或加入**可拖拽排序的回退字体链（Fallbacks）**。
   - 自动生成 `font.catalog`、`fallbacks`、`:scripts: cjk` 与 `pdf-fontsdir`。

2. **可视化 YAML 配置 + 拖拽交互**
   - **预设模板**：内置 5 套中文优化主题（现代技术手册、中文学术论文、典雅书籍出版、企业商务白皮书、极简瑞士工程师）。
   - **页面与封面**：纸张大小/方向/边距、中文首行缩进（`2em`）、自动章节编号（`:sectnums:` / `:sectnumlevels:`）、目录与点状引导线；支持**拖拽排序封面视觉元素**。
   - **页眉与页脚拖拽编排器**：将 `{document-title}`、`{section-or-chapter-title}`、`{page-number} / {page-count}` 等内容令牌芯片直接**拖放**到页眉/页脚的左、中、右三栏插槽。
   - **块级元素**：精细定制代码块、表格（表头/斑马纹/网格线）、引用块、提示框（Admonition）、超链接与图注样式。
   - **自由自定义角色（Custom Roles）**：支持任意增删、克隆、重命名与**拖拽排序**角色，可独立配置专属字体、颜色、背景、字号、粗细、斜体、装饰线、边框、圆角与内边距，实时输出 `role:` YAML 与 `[.role-name]#文本#` 语法。

3. **多页仿真实时预览 + 随机示例文本**
   - 按真实纸张比例分页预览：封面页、目录与多级章节编号页、代码块/表格/架构图/自定义角色展示页，带动态页眉页脚页码与缩放控制。
   - 内置 4 套风格示例文档（中文技术手册 / 中文学术论文 / 中英混排开发指南 / English Technical Doc），支持一键**随机刷新示例文本**。
   - 支持**左右拖拽分割线**自由调整配置栏、预览栏与代码检视栏宽度。

4. **跨平台双路径构建工具链（Windows PowerShell & Linux Makefile）**
   - 同时内置于仓库根目录（[`build.ps1`](build.ps1)、[`Makefile`](Makefile)）及应用内「一键导出整套项目包」功能：
     - **路径 1（直接输出 PDF）**：`asciidoctor-pdf` + 生成的 `theme.yml` + `pdf-fontsdir` + `:scripts: cjk`。
     - **路径 2（转译 LaTeX 再编译 PDF）**：`asciidoctor -b docbook5` → `pandoc` → `latex-preamble.tex`（`xeCJK` 中文支持）→ `xelatex` 二次编译（也支持切换为 `asciidoctor-latex`）。

---

## 开发与运行桌面应用

### 前置依赖
- Node.js >= 20 & pnpm >= 10
- Rust & Cargo (stable)

### 安装与启动
```bash
pnpm install

# 启动 Tauri + Svelte 桌面端开发模式
pnpm tauri dev

# 仅启动前端浏览器预览模式
pnpm dev

# 构建生产版桌面端安装包
pnpm tauri build
```

---

## 文档双路径构建命令

### Windows (PowerShell)
```powershell
# 检查依赖工具链
.\build.ps1 -Target check

# 路径 1：使用 asciidoctor-pdf 直接输出 PDF
.\build.ps1 -Target pdf

# 路径 2a：仅转译为 LaTeX (.tex)
.\build.ps1 -Target latex

# 路径 2b：转译为 LaTeX 并调用 XeLaTeX 编译中文 PDF
.\build.ps1 -Target latex-pdf

# 同时执行两条编译路径
.\build.ps1 -Target all

# 清理构建产物
.\build.ps1 -Target clean
```

### Linux / macOS (GNU Make)
```bash
# 检查依赖工具链
make check

# 路径 1：直接输出 PDF
make pdf

# 路径 2a：转译为 LaTeX (.tex)
make latex

# 路径 2b：转译为 LaTeX 并通过 XeLaTeX 编译 PDF
make latex-pdf

# 同时执行两条编译路径
make all

# 覆盖输入文档与主题文件
make pdf DOC=my-book.adoc THEME=my-theme.yml
```
