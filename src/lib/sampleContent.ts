import type { SampleStyle, ThemeConfig } from './types';
import { sanitizeRoleName } from './yamlGenerator';

export interface SampleDocument {
  title: string;
  subtitle: string;
  author: string;
  revnumber: string;
  revdate: string;
  chapters: {
    h1Title: string;
    intro: string;
    h2Title: string;
    bodyParagraphs: string[];
    bullets: string[];
    h3Title: string;
    h3Paragraph: string;
    h4Title: string;
    h4Paragraph: string;
    admonitionType: 'TIP' | 'NOTE' | 'IMPORTANT' | 'WARNING';
    admonitionTitle: string;
    admonitionBody: string;
    quoteText: string;
    quoteAuthor: string;
    codeLang: string;
    codeCaption: string;
    codeSnippet: string;
    tableCaption: string;
    tableHeaders: string[];
    tableRows: string[][];
    figureCaption: string;
    linkText: string;
    linkUrl: string;
  }[];
}

interface ContentPool {
  titles: string[];
  subtitles: string[];
  authors: string[];
  chapters: SampleDocument['chapters'];
}

const POOLS: Record<SampleStyle, ContentPool> = {
  'zh-tech': {
    titles: [
      '分布式文档引擎架构与排版规范指南',
      '下一代云原生可观测性平台设计手册',
      '企业级 AsciiDoc 自动化文档工程白皮书',
      '高性能跨平台桌面应用研发与交付规范',
    ],
    subtitles: [
      '从纯文本标记到出版级中文 PDF / LaTeX 的完整工程实践',
      '基于声明式主题配置与多路径编译链路的标准化方案',
      '涵盖字体适配、章节编排、自定义角色与持续集成发布',
    ],
    authors: ['林致远 · 文档工程组', '陈思源 · 系统架构部', '周清澜 · 研发效能团队'],
    chapters: [
      {
        h1Title: '系统架构与核心设计原则',
        intro:
          '在现代软件工程实践中，文档即代码（Docs-as-Code）已成为保障知识资产长期演进的关键基石。通过将 AsciiDoc 内容与 YAML 主题样式彻底解耦，团队可以在 Git 仓库中像管理源代码一样审阅、对比并回滚每一处排版变更。',
        h2Title: '中文排版引擎与字体回退机制',
        bodyParagraphs: [
          '中文混排场景下的常见痛点在于西文符号、等宽代码与汉字基线的视觉平衡。本配置工具自动扫描本机已安装字体，识别 TrueType Collection（.ttc）多字面索引，并生成完整的 font.catalog 与 fallbacks 链路，确保在无额外折腾的情况下输出印刷级清晰度。',
          '通过勾选章节编号（sectnums）与目录引导线（dot_leader），长篇技术文档可以自动维护严谨的层级索引。同时，结合自定义角色（Role）语法，作者可以在正文中灵活嵌入高亮强调、状态标签与警示说明。',
        ],
        bullets: [
          '零记忆负担：所有 YAML 键名通过可视化表单、滑块与拖拽插槽实时生成。',
          '双向编译链路：支持 asciidoctor-pdf 直接渲染与 DocBook → Pandoc → XeLaTeX 精排双路径。',
          '跨平台脚本同步：同时导出适配 Windows PowerShell 与类 Linux Makefile 的构建入口。',
        ],
        h3Title: '多级章节编号与锚点联动',
        h3Paragraph:
          '当开启 :sectnums: 属性并将 :sectnumlevels: 设为 3 或 4 时，文档中的所有二级、三级乃至四级小节都会按层级自动编号，并在目录与交叉引用中保持严格一致。',
        h4Title: '四级子节微排版细节',
        h4Paragraph:
          '四级标题通常用于描述具体参数表、边界条件或异常恢复步骤，宜采用略大于正文或加粗的字号以保持清晰呼吸感。',
        admonitionType: 'TIP',
        admonitionTitle: '中文换行与 CJK 标点挤压建议',
        admonitionBody:
          '在 AsciiDoc 文档头部添加 :scripts: cjk 后，asciidoctor-pdf 会启用符合东亚阅读习惯的断行策略，避免在句号、逗号或右括号处发生异常折行。',
        quoteText:
          '优秀的排版应当像一块晶莹剔透的水晶玻璃——读者透过它直接触达思想本身，而几乎察觉不到器皿的存在。',
        quoteAuthor: 'Beatrice Warde ·《水晶高脚杯》',
        codeLang: 'yaml',
        codeCaption: '示例 1：由本工具自动生成的 CJK 字体目录片段',
        codeSnippet: `font:\n  catalog:\n    merge: true\n    "Microsoft YaHei":\n      normal: { path: "msyh.ttc", index: 0 }\n      bold: { path: "msyhbd.ttc", index: 0 }\n  fallbacks:\n    - "SimSun"\n    - "Segoe UI Symbol"`,
        tableCaption: '表 1：直接 PDF 与 LaTeX 两条编译路径能力对比',
        tableHeaders: ['编译路径', '底层引擎', '中文支持方案', '适用场景'],
        tableRows: [
          ['直接输出 PDF', 'asciidoctor-pdf', 'YAML font.catalog + :scripts: cjk', '技术手册、接口文档、快速预览'],
          ['转译 LaTeX 编译', 'Pandoc + XeLaTeX', 'xeCJK / ctex 宏包 + 系统字体', '学术论文、数学公式、精细出版'],
          ['双链路 CI/CD', 'PowerShell / Makefile', '统一源码，双产线自动归档', '企业级文档仓库、跨平台团队'],
        ],
        figureCaption: '图 1：AsciiDoc 源码经由 YAML 主题与双编译路径产出 PDF 的处理流程',
        linkText: 'Asciidoctor PDF 官方主题参考手册',
        linkUrl: 'https://docs.asciidoctor.org/pdf-converter/latest/theme/',
      },
      {
        h1Title: '构建流水线与自定义角色实战',
        intro:
          '完成样式可视化定制后，可通过顶部「一键导出项目包」直接生成包含 theme.yml、示例文档、Windows build.ps1 与 Linux Makefile 的完整工作区。',
        h2Title: '双平台构建命令速览',
        bodyParagraphs: [
          '在 Windows 环境下打开 PowerShell 执行 .\\build.ps1 -Target pdf 即可直出 PDF；若需要 LaTeX 精排，执行 .\\build.ps1 -Target latex-pdf 即可自动完成转译与 XeLaTeX 二次编译。',
          '在 Linux 或 macOS 终端中，只需输入 make pdf 或 make latex-pdf 即可获得完全一致的构建体验，且内置 make check 自动诊断缺失依赖。',
        ],
        bullets: [
          'PowerShell：支持 -Target pdf / latex / latex-pdf / all / check / clean。',
          'Makefile：支持自定义 DOC=、THEME=、FONTS_DIR= 覆盖默认变量。',
          'XeLaTeX 模板：自动注入当前选定的主中文字体、等宽字体与页边距参数。',
        ],
        h3Title: '自定义角色（Custom Roles）规范',
        h3Paragraph:
          '在 AsciiDoc 正文中只需使用 [.角色名]#包裹文本# 即可触发下方展示的定制字体、色彩、背景与圆角边框样式。',
        h4Title: '命名与维护约定',
        h4Paragraph:
          '建议使用小写字母与连字符命名角色（例如 highlight、tag-info、warn-red），避免与内置工具类冲突。',
        admonitionType: 'IMPORTANT',
        admonitionTitle: '字体路径（pdf-fontsdir）提示',
        admonitionBody:
          '请确保构建命令中传入的 pdf-fontsdir 末尾保留 GEM_FONTS_DIR，以便 Asciidoctor PDF 在渲染数学符号或图标时能够回退到内置字体集。',
        quoteText:
          '自动化构建脚本的价值在于把一次性踩坑的经验沉淀为团队共享的可重复资产。',
        quoteAuthor: '《现代文档工程实践》',
        codeLang: 'powershell',
        codeCaption: '示例 2：Windows PowerShell 一键双路径构建命令',
        codeSnippet: `# 路径一：直接输出 PDF\n.\\build.ps1 -Target pdf\n\n# 路径二：转译为 LaTeX 并调用 XeLaTeX 编译\n.\\build.ps1 -Target latex-pdf`,
        tableCaption: '表 2：导出项目包文件清单',
        tableHeaders: ['文件名', '作用说明', '运行平台'],
        tableRows: [
          ['*-theme.yml', 'Asciidoctor PDF 完整 YAML 主题配置', '全平台'],
          ['build.ps1', 'PowerShell 构建脚本（PDF + LaTeX）', 'Windows'],
          ['Makefile', 'GNU Make 构建工具（PDF + LaTeX）', 'Linux / macOS'],
          ['latex-preamble.tex', 'XeLaTeX 中文排印与页边距宏包配置', '全平台'],
        ],
        figureCaption: '图 2：自定义角色与主题预设在多页版面中的视觉层次示意',
        linkText: 'XeLaTeX 与 xeCJK 中文排印文档',
        linkUrl: 'https://ctan.org/pkg/xecjk',
      },
    ],
  },
  'zh-academic': {
    titles: [
      '面向复杂多模态知识图谱的自适应推理框架研究',
      '基于形式化验证的分布式共识协议容错边界分析',
      '大语言模型驱动的自动化软件文档生成与评估方法',
    ],
    subtitles: [
      '理论模型推导、实验基准评测与跨领域泛化能力验证',
      '研究生学位论文与学术期刊标准中文排印样张',
    ],
    authors: ['张明远，李清禾 · 计算机科学与技术学院', '王书瑶 · 信息与通信工程研究所'],
    chapters: [
      {
        h1Title: '绪论与研究背景',
        intro:
          '随着人工智能系统在关键基础设施中的广泛部署，如何构建可解释、可验证且具备高鲁棒性的推理架构成为学术界关注的核心问题。本文提出一种融合符号约束与神经表征的双通道建模范式，并在公开基准上验证了其显著优势。',
        h2Title: '问题形式化定义',
        bodyParagraphs: [
          '在传统中文学术论文排版中，正文通常采用宋体或仿宋并设置首行缩进两字符，章节标题则采用黑体以突出逻辑层次。通过本工具生成的 YAML 与 XeLaTeX 模板，研究者可以无缝兼顾快速审阅与最终期刊投稿需求。',
          '为确保跨章节图表、公式与参考文献编号的一致性，本文档启用了三级自动章节编号及点状目录引导线，方便审稿人快速定位核心结论。',
        ],
        bullets: [
          '提出统一的多粒度表征对齐目标函数，降低跨域迁移方差 18.4%。',
          '构建包含 12,000 条双语标注样本的评测集，覆盖六类典型推理场景。',
          '提供完整的复现脚本与 LaTeX 自动化编译流程，保证实验结果透明可验证。',
        ],
        h3Title: '相关工作评述',
        h3Paragraph:
          '既有方法大多局限于单一模态的静态嵌入，难以应对动态演化知识库中的结构漂移现象。',
        h4Title: '符号约束与神经检索的边界',
        h4Paragraph:
          '结合轻量级规则验证器可在毫秒级延迟内过滤 92% 以上的逻辑矛盾候选解。',
        admonitionType: 'NOTE',
        admonitionTitle: '符号约定说明',
        admonitionBody:
          '如无特殊声明，文中粗体小写字母表示列向量，粗体大写字母表示矩阵，花体字母表示有限集合或分布空间。',
        quoteText:
          '科学方法的精髓不在于提出无可挑剔的假说，而在于建立能够不断自我修正的严谨验证体系。',
        quoteAuthor: '卡尔·波普尔（Karl Popper）',
        codeLang: 'python',
        codeCaption: '算法 1：自适应置信度校准核心迭代过程',
        codeSnippet: `def calibrate_scores(logits, prior_weights, tau=0.85):\n    scaled = logits / tau\n    probs = softmax(scaled, axis=-1)\n    return normalize(probs * prior_weights)`,
        tableCaption: '表 1：各基线模型在标准评测集上的准确率与延迟对比',
        tableHeaders: ['模型方法', 'Macro-F1 (%)', '推理延迟 (ms)', '显存占用 (GB)'],
        tableRows: [
          ['Baseline-LSTM', '78.42', '14.2', '1.8'],
          ['Graph-Transformer', '84.95', '29.6', '4.3'],
          ['本文方法 (Ours)', '91.38', '18.5', '2.9'],
        ],
        figureCaption: '图 1：不同温度系数下验证集准确率与校准误差变化曲线',
        linkText: 'CTAN 中文学术排版宏包 ctex 手册',
        linkUrl: 'https://ctan.org/pkg/ctex',
      },
      {
        h1Title: '实验分析与结论展望',
        intro:
          '本章通过消融实验系统评估各模块对整体性能的边际贡献，并讨论模型在低资源场景下的适用边界与未来研究方向。',
        h2Title: '消融实验与误差诊断',
        bodyParagraphs: [
          '移除符号一致性约束模块后，模型在长程多跳问答上的准确率下降 6.7 个百分点，印证了显式结构引导的重要性。',
          '在排版输出环节，若论文包含大量 LaTeX 数学公式，推荐优先使用本工具导出的 Makefile 或 build.ps1 中的 latex-pdf 路径进行 XeLaTeX 精排。',
        ],
        bullets: [
          '主实验全部经过 5 组不同随机种子重复评测并报告均值。',
          '显著性检验表明改进结果满足 p < 0.01 统计显著水平。',
        ],
        h3Title: '自定义批注角色展示',
        h3Paragraph:
          '在论文草稿审阅阶段，利用自定义角色可以直观标记导师意见、待补充数据与关键创新点。',
        h4Title: '投稿前样式一键切换',
        h4Paragraph:
          '只需在配置面板中切换主题预设或调整页边距，即可在审阅版与正式出版版之间秒级切换。',
        admonitionType: 'WARNING',
        admonitionTitle: '字体版权提示',
        admonitionBody:
          '向外部期刊或公开平台发布 PDF 时，请注意核查所选商业字体的嵌入授权，推荐使用思源宋体、思源黑体或霞鹜文楷等开源中文字体。',
        quoteText: '实事求是的数据分析与清晰克制的版面呈现，同样是严谨学术表达的重要组成。',
        quoteAuthor: '《学术写作与排印规范》',
        codeLang: 'bash',
        codeCaption: '代码 2：类 Linux 环境下使用 Makefile 执行 XeLaTeX 编译',
        codeSnippet: `make check\nmake latex-pdf DOC=thesis.adoc THEME=cjk-academic-theme.yml`,
        tableCaption: '表 2：消融实验定量评估结果',
        tableHeaders: ['实验变体', '准确率 (%)', '变化幅度'],
        tableRows: [
          ['完整模型', '91.38', '—'],
          ['w/o 符号验证器', '84.68', '-6.70%'],
          ['w/o 跨模态对齐', '87.12', '-4.26%'],
        ],
        figureCaption: '图 2：消融实验各项指标柱状对比示意',
        linkText: 'Pandoc 官方用户指南',
        linkUrl: 'https://pandoc.org/MANUAL.html',
      },
    ],
  },
  'zh-en-mixed': {
    titles: [
      'Tauri v2 + Rust Cross-Platform Engineering Handbook（跨平台实战指南）',
      'Modern AsciiDoc & LaTeX Dual-Pipeline Publishing Guide（双引擎出版指南）',
    ],
    subtitles: [
      'Designing Resilient Bilingual Documentation with CJK Typography & Custom Roles',
      '面向国际化研发团队的中英混排样式系统与 CI 自动化方案',
    ],
    authors: ['Alex Chen / 陈明轩 · Platform DX Team', 'Maya Lin / 林未央 · Docs Infra'],
    chapters: [
      {
        h1Title: 'Bilingual Typography & Font Fallback（中英混排与字体回退）',
        intro:
          'In modern engineering teams, technical specs frequently mix Simplified Chinese prose with English identifiers, CLI flags, and YAML schemas. A well-crafted AsciiDoc PDF theme balances x-height, line height, and monospace alignment seamlessly.',
        h2Title: 'Font Catalog Resolution（字体目录解析策略）',
        bodyParagraphs: [
          '当西文字体与中文字体混排时，选择合适的 CJK 主字体（如 Microsoft YaHei、Source Han Sans 或 PingFang）并搭配清晰的等宽字体（如 Consolas / JetBrains Mono）能显著提升代码与正文的阅读舒适度。',
          'AsciiDoc Theme Studio scans local `.ttf`, `.otf`, and `.ttc` collections natively via Rust `ttf-parser`, detecting true CJK glyph coverage and emitting ready-to-compile YAML catalogs.',
        ],
        bullets: [
          'Automatic `.ttc` collection face index detection for Windows CJK fonts.',
          'Drag-and-drop fallback priority list for Emoji, Math, and Symbol coverage.',
          'Live paginated A4/B5/Letter preview with customizable sectnums and headers.',
        ],
        h3Title: 'Section Numbering & TOC Sync（章节编号联动）',
        h3Paragraph:
          'Enabling `:sectnums:` and `:toc:` ensures both HTML/PDF direct outputs and XeLaTeX outputs share an identical hierarchical outline.',
        h4Title: 'Inline Code & Role Styling（行内代码与自定义角色）',
        h4Paragraph:
          'Use custom roles like `[.tag-info]#v2.5#` or `[.warn-red]#Breaking Change#` to establish semantic visual cues across release notes.',
        admonitionType: 'TIP',
        admonitionTitle: 'Cross-Platform Build Tip（跨平台构建提示）',
        admonitionBody:
          'Export both `build.ps1` (Windows PowerShell) and `Makefile` (Linux/macOS) into your repository root so every contributor builds identical PDFs with one command.',
        quoteText: 'Good documentation is a love letter that you write to your future self and your teammates.',
        quoteAuthor: 'Damian Conway',
        codeLang: 'rust',
        codeCaption: 'Listing 1: Scanning CJK glyph support in Rust with ttf-parser',
        codeSnippet: `fn detect_cjk(face: &ttf_parser::Face<'_>) -> bool {\n    face.glyph_index('中').is_some()\n        && face.glyph_index('文').is_some()\n}`,
        tableCaption: 'Table 1: Recommended Font Pairings for Bilingual Docs（中英混排字体搭配建议）',
        tableHeaders: ['Role', 'Windows', 'Linux / Open Source', 'Usage'],
        tableRows: [
          ['Main CJK', 'Microsoft YaHei / SimSun', 'Noto Sans CJK SC', '正文与标题'],
          ['Monospace', 'Consolas / Cascadia Mono', 'JetBrains Mono / Sarasa Mono', '代码块与终端命令'],
          ['Fallback', 'Segoe UI Symbol', 'Noto Color Emoji / Symbola', '特殊符号与图标'],
        ],
        figureCaption: 'Figure 1: Real-time preview architecture linking Svelte 5 state to YAML & LaTeX generators',
        linkText: 'Asciidoctor Documentation Portal',
        linkUrl: 'https://docs.asciidoctor.org/',
      },
      {
        h1Title: 'Dual Export Toolchain（双路径构建工具链）',
        intro:
          'Switch effortlessly between instant `asciidoctor-pdf` rendering and publication-grade `DocBook -> Pandoc -> XeLaTeX` typesetting from the same `.adoc` source.',
        h2Title: 'Custom Roles Showcase（自定义角色实时预览）',
        bodyParagraphs: [
          'Below you can inspect every custom role defined in the studio panel. Reorder roles via drag-and-drop to organize your YAML output.',
        ],
        bullets: [
          'Direct PDF: fast iteration with full YAML theme fidelity.',
          'LaTeX -> PDF: unbeatable math rendering and academic bibliography support.',
        ],
        h3Title: 'Exporting Ready-to-Run Bundles',
        h3Paragraph: 'Click "一键导出项目包" in the top bar to save all configuration and build files together.',
        h4Title: 'Git-Friendly Diffs',
        h4Paragraph: 'Deterministic YAML formatting keeps pull-request diffs clean and reviewable.',
        admonitionType: 'NOTE',
        admonitionTitle: 'UTF-8 Encoding',
        admonitionBody: 'All generated `.yml`, `.adoc`, `.ps1`, `Makefile`, and `.tex` files are strictly UTF-8 encoded.',
        quoteText: 'Simplicity is prerequisite for reliability.',
        quoteAuthor: 'Edsger W. Dijkstra',
        codeLang: 'makefile',
        codeCaption: 'Listing 2: Dual-path Makefile targets',
        codeSnippet: `make pdf        # Direct asciidoctor-pdf\nmake latex-pdf  # DocBook -> Pandoc -> XeLaTeX`,
        tableCaption: 'Table 2: Toolchain Requirements',
        tableHeaders: ['Path', 'Required CLI Tools'],
        tableRows: [
          ['Direct PDF', 'asciidoctor-pdf (Ruby gem)'],
          ['LaTeX PDF', 'asciidoctor, pandoc, xelatex (TeX Live / MiKTeX)'],
        ],
        figureCaption: 'Figure 2: Dual compilation pipeline comparison',
        linkText: 'Tauri v2 Official Documentation',
        linkUrl: 'https://v2.tauri.app/',
      },
    ],
  },
  'en-classic': {
    titles: [
      'A Practical Guide to Automated Technical Publishing',
      'Declarative Typography & Document Engineering Systems',
    ],
    subtitles: [
      'Crafting Clean, Maintainable AsciiDoc Themes for PDF and LaTeX Pipelines',
    ],
    authors: ['Eleanor Vance · Technical Publications'],
    chapters: [
      {
        h1Title: 'Foundations of Structured Authoring',
        intro:
          'Structured authoring separates semantic meaning from visual presentation. By defining typography, page geometry, running headers, and reusable roles in a declarative YAML theme, teams guarantee consistent branding across every manual and specification.',
        h2Title: 'Page Geometry & Visual Rhythm',
        bodyParagraphs: [
          'Harmonious margins, balanced line-height ratios, and restrained heading accents allow readers to scan complex hierarchies effortlessly without visual fatigue.',
          'Interactive sliders and drag-and-drop slot builders eliminate trial-and-error editing of raw YAML syntax while preserving full compatibility with Asciidoctor PDF.',
        ],
        bullets: [
          'Predictable typography scale from H1 through H6.',
          'Configurable running headers and footers with dynamic page tokens.',
          'First-class custom roles with custom fonts, borders, badges, and colors.',
        ],
        h3Title: 'Section Numbering Depth',
        h3Paragraph:
          'Configure numbering depth from top-level chapters down to fourth-level subclauses with instant feedback in the paginated preview.',
        h4Title: 'Micro-Typography Notes',
        h4Paragraph:
          'Consistent caption styling and subtle zebra-striped tables improve readability in data-dense appendices.',
        admonitionType: 'TIP',
        admonitionTitle: 'Reusable Presets',
        admonitionBody:
          'Start from a built-in preset and fine-tune colors, margins, and fonts to match your organization style guide.',
        quoteText: 'Typography exists to honor content.',
        quoteAuthor: 'Robert Bringhurst, The Elements of Typographic Style',
        codeLang: 'asciidoc',
        codeCaption: 'Listing 1: Sample AsciiDoc Document Header',
        codeSnippet: `= Technical Specification\n:sectnums:\n:sectnumlevels: 3\n:toc:\n:title-page:`,
        tableCaption: 'Table 1: Standard Paper Sizes Supported',
        tableHeaders: ['Format', 'Dimensions (mm)', 'Common Region'],
        tableRows: [
          ['A4', '210 × 297', 'International / ISO 216'],
          ['Letter', '215.9 × 279.4', 'North America'],
          ['B5', '176 × 250', 'Books & Academic Monographs'],
        ],
        figureCaption: 'Figure 1: Schematic of paper margins, running header, body frame, and footer region',
        linkText: 'Asciidoctor PDF Theming Guide',
        linkUrl: 'https://docs.asciidoctor.org/pdf-converter/latest/theme/',
      },
      {
        h1Title: 'Compilation & Distribution Workflows',
        intro:
          'Exporting both PowerShell and GNU Make build scripts allows seamless compilation across developer workstations and CI runners.',
        h2Title: 'Direct PDF vs. LaTeX Pipeline',
        bodyParagraphs: [
          'Direct PDF compilation offers immediate visual parity with your YAML theme, whereas the LaTeX pipeline unlocks advanced mathematical typesetting via XeLaTeX.',
        ],
        bullets: [
          'One-click bundle export writes theme YAML, sample .adoc, build.ps1, Makefile, and latex-preamble.tex.',
        ],
        h3Title: 'Role Definitions',
        h3Paragraph: 'Every custom role created in the editor appears live in the preview and generated YAML.',
        h4Title: 'Version Control Best Practices',
        h4Paragraph: 'Commit your generated theme YAML alongside your build scripts for reproducible releases.',
        admonitionType: 'IMPORTANT',
        admonitionTitle: 'Font Portability',
        admonitionBody: 'Ensure team members install the selected fonts or bundle open-source font files in a project fonts/ folder.',
        quoteText: 'Details are not the details. They make the design.',
        quoteAuthor: 'Charles Eames',
        codeLang: 'sh',
        codeCaption: 'Listing 2: Building all outputs with Make',
        codeSnippet: `make all`,
        tableCaption: 'Table 2: Output Artifacts',
        tableHeaders: ['Target', 'Artifact'],
        tableRows: [
          ['pdf', 'build/sample.pdf'],
          ['latex', 'build/sample.tex'],
          ['latex-pdf', 'build/sample-latex.pdf'],
        ],
        figureCaption: 'Figure 2: Build artifact dependency graph',
        linkText: 'AsciiDoc Language Documentation',
        linkUrl: 'https://docs.asciidoctor.org/asciidoc/latest/',
      },
    ],
  },
};

function pick<T>(arr: T[], index: number): T {
  return arr[Math.abs(index) % arr.length];
}

export function generateSampleDocument(style: SampleStyle, seed: number): SampleDocument {
  const pool = POOLS[style];
  const today = new Date().toISOString().slice(0, 10);
  return {
    title: pick(pool.titles, seed),
    subtitle: pick(pool.subtitles, seed + 1),
    author: pick(pool.authors, seed + 2),
    revnumber: `v${1 + (seed % 3)}.${seed % 5}.0`,
    revdate: today,
    chapters: pool.chapters,
  };
}

export function generateSampleAdoc(
  config: ThemeConfig,
  sample: SampleDocument,
  fontsDir: string
): string {
  const lines: string[] = [];
  const docTitle = sample.title;
  const authorText = config.meta.author || sample.author;
  const revText = config.meta.version || sample.revnumber;
  const alignRole =
    config.titlePage.align === 'center'
      ? '.text-center'
      : config.titlePage.align === 'right'
        ? '.text-right'
        : '.text-left';

  lines.push(`= ${docTitle}: ${sample.subtitle}`);
  lines.push(`${authorText}`);
  lines.push(`${revText}, ${sample.revdate}`);
  lines.push(`:doctype: article`);
  lines.push(`:encoding: utf-8`);
  lines.push(`:lang: ${config.document.scripts === 'cjk' ? 'zh-CN' : 'en'}`);
  if (config.document.scripts === 'cjk') {
    lines.push(`:scripts: cjk`);
  }
  if (config.titlePage.enabled) {
    // Use custom composable cover page so blockOrder, accent bar, badge, and divider
    // are rendered in the exact user-dragged order by asciidoctor-pdf
    lines.push(`:notitle:`);
  }
  if (config.document.sectnums) {
    lines.push(`:sectnums:`);
    lines.push(`:sectnumlevels: ${config.document.sectnumlevels}`);
  }
  if (config.document.toc) {
    lines.push(config.titlePage.enabled ? `:toc: macro` : `:toc:`);
    lines.push(`:toc-title: ${config.document.tocTitle}`);
    lines.push(`:toclevels: ${config.document.tocLevels}`);
  }
  if (config.blocks.admonition.useIcons) {
    lines.push(`:icons: font`);
  }
  lines.push(`:source-highlighter: rouge`);
  lines.push(`:pdf-theme: ${config.meta.themeName}-theme.yml`);
  lines.push(`:pdf-fontsdir: ${fontsDir}`);
  lines.push(``);

  if (config.titlePage.enabled) {
    lines.push(`// --- 自定义可排序封面（严格遵循 Studio 拖拽顺序） ---`);
    lines.push(`[.cover-spacer]`);
    lines.push(`{nbsp}`);
    lines.push(``);

    for (const blockId of config.titlePage.blockOrder) {
      switch (blockId) {
        case 'accent-bar':
          lines.push(`[${alignRole}]`);
          lines.push(`[.cover-accent-bar]#{nbsp}{nbsp}{nbsp}{nbsp}{nbsp}{nbsp}{nbsp}{nbsp}#`);
          lines.push(``);
          break;
        case 'badge':
          if (config.titlePage.badgeText.trim()) {
            lines.push(`[${alignRole}]`);
            lines.push(`[.cover-badge]#${config.titlePage.badgeText.trim()}#`);
            lines.push(``);
          }
          break;
        case 'title':
          lines.push(`[.cover-title${alignRole}]`);
          lines.push(`${docTitle}`);
          lines.push(``);
          break;
        case 'subtitle':
          lines.push(`[.cover-subtitle${alignRole}]`);
          lines.push(`${sample.subtitle}`);
          lines.push(``);
          break;
        case 'divider':
          lines.push(`'''`);
          lines.push(``);
          break;
        case 'authors':
          lines.push(`[.cover-authors${alignRole}]`);
          lines.push(`${authorText}`);
          lines.push(``);
          break;
        case 'revision':
          lines.push(`[.cover-revision${alignRole}]`);
          lines.push(`${revText} · ${sample.revdate}`);
          lines.push(``);
          break;
      }
    }

    lines.push(`<<<`);
    lines.push(``);
    if (config.document.toc) {
      lines.push(`toc::[]`);
      lines.push(``);
    }
  }

  for (const ch of sample.chapters) {
    lines.push(`== ${ch.h1Title}`);
    lines.push(``);
    lines.push(ch.intro);
    lines.push(``);

    lines.push(`=== ${ch.h2Title}`);
    lines.push(``);
    for (const p of ch.bodyParagraphs) {
      lines.push(p);
      lines.push(``);
    }

    for (const b of ch.bullets) {
      lines.push(`* ${b}`);
    }
    lines.push(``);

    lines.push(`==== ${ch.h3Title}`);
    lines.push(``);
    lines.push(ch.h3Paragraph);
    lines.push(``);

    lines.push(`===== ${ch.h4Title}`);
    lines.push(``);
    lines.push(ch.h4Paragraph);
    lines.push(``);

    lines.push(`[${ch.admonitionType}]`);
    lines.push(`.${ch.admonitionTitle}`);
    lines.push(`====`);
    lines.push(ch.admonitionBody);
    lines.push(`====`);
    lines.push(``);

    lines.push(`[quote, ${ch.quoteAuthor}]`);
    lines.push(`____`);
    lines.push(ch.quoteText);
    lines.push(`____`);
    lines.push(``);

    lines.push(`.${ch.codeCaption}`);
    lines.push(`[source,${ch.codeLang}]`);
    lines.push(`----`);
    lines.push(ch.codeSnippet);
    lines.push(`----`);
    lines.push(``);

    lines.push(`.${ch.tableCaption}`);
    lines.push(`[options="header",grid="${config.blocks.table.grid}"]`);
    lines.push(`|===`);
    lines.push(ch.tableHeaders.map((h) => `| ${h}`).join(' '));
    for (const row of ch.tableRows) {
      lines.push(``);
      for (const cell of row) {
        lines.push(`| ${cell}`);
      }
    }
    lines.push(`|===`);
    lines.push(``);

    lines.push(`更多参考资料请查阅：${ch.linkUrl}[${ch.linkText}]。`);
    lines.push(``);
  }

  if (config.roles.length > 0) {
    lines.push(`== 自定义角色样式展示（Custom Roles）`);
    lines.push(``);
    lines.push(`以下展示了当前主题 YAML 中定义的所有自定义角色（使用 \`[.role-name]#文本#\` 语法）：`);
    lines.push(``);
    for (const role of config.roles) {
      const safeName = sanitizeRoleName(role.name);
      lines.push(`* *${role.label}* (\`[. ${safeName}]#...#\`): [.${safeName}]#${role.sampleText}#`);
    }
    lines.push(``);
  }

  return lines.join('\n');
}
