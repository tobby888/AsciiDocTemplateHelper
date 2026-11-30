import type { CustomRole, SystemFontFamily, ThemeConfig, ThemePreset } from './types';

export const DEFAULT_ROLES: CustomRole[] = [
  {
    id: 'role-highlight',
    name: 'highlight',
    label: '重点荧光高亮',
    sampleText: '核心配置项与关键结论',
    fontFamily: '',
    fontColor: '#7c2d12',
    useBackground: true,
    backgroundColor: '#fef08a',
    fontSize: '1em',
    fontWeight: 'bold',
    fontStyle: 'normal',
    textDecoration: 'none',
    useBorder: false,
    borderColor: '#facc15',
    borderWidth: 1,
    borderRadius: 3,
    paddingV: 1,
    paddingH: 4,
  },
  {
    id: 'role-badge-blue',
    name: 'tag-info',
    label: '信息徽章标签',
    sampleText: 'CJK 适配推荐',
    fontFamily: '',
    fontColor: '#1e40af',
    useBackground: true,
    backgroundColor: '#dbeafe',
    fontSize: '0.88em',
    fontWeight: 'bold',
    fontStyle: 'normal',
    textDecoration: 'none',
    useBorder: true,
    borderColor: '#93c5fd',
    borderWidth: 0.75,
    borderRadius: 4,
    paddingV: 1,
    paddingH: 5,
  },
  {
    id: 'role-danger',
    name: 'warn-red',
    label: '警示强调文本',
    sampleText: '切勿在生产环境跳过校验',
    fontFamily: '',
    fontColor: '#b91c1c',
    useBackground: true,
    backgroundColor: '#fee2e2',
    fontSize: '0.96em',
    fontWeight: 'bold',
    fontStyle: 'normal',
    textDecoration: 'none',
    useBorder: true,
    borderColor: '#fca5a5',
    borderWidth: 0.75,
    borderRadius: 3,
    paddingV: 1,
    paddingH: 4,
  },
  {
    id: 'role-cn-note',
    name: 'editorial-note',
    label: '编者批注斜体',
    sampleText: '（注：此处支持任意自定义中文字体与颜色）',
    fontFamily: '',
    fontColor: '#475569',
    useBackground: false,
    backgroundColor: '#f8fafc',
    fontSize: '0.92em',
    fontWeight: 'normal',
    fontStyle: 'italic',
    textDecoration: 'none',
    useBorder: false,
    borderColor: '#cbd5e1',
    borderWidth: 1,
    borderRadius: 2,
    paddingV: 0,
    paddingH: 2,
  },
];

export function createBaseConfig(): ThemeConfig {
  return {
    meta: {
      themeName: 'cjk-modern',
      author: '文档作者',
      version: 'v1.0.0',
      docFilename: 'sample.adoc',
      outputDir: 'build',
    },
    page: {
      size: 'A4',
      customWidth: 210,
      customHeight: 297,
      orientation: 'portrait',
      marginTop: 22,
      marginRight: 20,
      marginBottom: 22,
      marginLeft: 20,
      marginUnit: 'mm',
      backgroundColor: '#ffffff',
    },
    document: {
      scripts: 'cjk',
      sectnums: true,
      sectnumlevels: 3,
      sectnumPrefix: 'decimal',
      toc: true,
      tocTitle: '目 录',
      tocLevels: 3,
      tocDotLeader: true,
      tocDotColor: '#cbd5e1',
      tocIndent: 14,
    },
    fonts: {
      baseFamily: 'Microsoft YaHei',
      headingFollowBase: true,
      headingFamily: 'Microsoft YaHei',
      monoFamily: 'Consolas',
      fallbackFamilies: ['SimSun', 'Segoe UI Symbol'],
      fontsDirMode: 'auto',
      customFontsDir: '',
      includeGemFontsDir: true,
    },
    base: {
      fontSize: 10.5,
      lineHeight: 1.65,
      fontColor: '#1e293b',
      textAlign: 'justify',
      textIndent: 0,
      paragraphSpacing: 10,
    },
    titlePage: {
      enabled: true,
      align: 'left',
      backgroundColor: '#ffffff',
      accentColor: '#2563eb',
      badgeText: 'TECHNICAL SPECIFICATION',
      blockOrder: ['accent-bar', 'badge', 'title', 'subtitle', 'divider', 'authors', 'revision'],
      titleFontSize: 28,
      titleColor: '#0f172a',
      titleBold: true,
      subtitleFontSize: 14,
      subtitleColor: '#475569',
      authorsFontSize: 11.5,
      authorsColor: '#334155',
      revisionFontSize: 10,
      revisionColor: '#64748b',
    },
    headings: {
      fontColor: '#0f172a',
      fontWeight: 'bold',
      lineHeight: 1.3,
      borderBottom: true,
      borderBottomColor: '#e2e8f0',
      h1Size: 22,
      h2Size: 17,
      h3Size: 13.5,
      h4Size: 11.5,
      h5Size: 10.5,
      h6Size: 10,
      h1Color: '#1d4ed8',
      h2Color: '#0f172a',
      marginTop: 18,
      marginBottom: 8,
    },
    header: {
      enabled: true,
      height: 14,
      fontSize: 8.5,
      fontColor: '#64748b',
      borderColor: '#e2e8f0',
      borderWidth: 0.5,
      slots: {
        left: ['{document-title}'],
        center: [],
        right: ['{section-or-chapter-title}'],
      },
    },
    footer: {
      enabled: true,
      height: 14,
      fontSize: 8.5,
      fontColor: '#64748b',
      borderColor: '#e2e8f0',
      borderWidth: 0.5,
      slots: {
        left: ['{author}'],
        center: ['{revnumber}'],
        right: ['第 {page-number} / {page-count} 页'],
      },
    },
    blocks: {
      code: {
        fontSize: 9,
        fontColor: '#1e293b',
        backgroundColor: '#f8fafc',
        borderColor: '#cbd5e1',
        borderRadius: 4,
        padding: 10,
        lineNumbersColor: '#94a3b8',
      },
      table: {
        headBgColor: '#eff6ff',
        headFontColor: '#1e3a8a',
        stripeBgColor: '#f8fafc',
        borderColor: '#cbd5e1',
        grid: 'all',
        cellPadding: 6,
      },
      blockquote: {
        borderColor: '#2563eb',
        borderWidth: 3.5,
        backgroundColor: '#f8fafc',
        fontColor: '#334155',
        citeColor: '#64748b',
      },
      admonition: {
        useIcons: true,
        borderColor: '#3b82f6',
        backgroundColor: '#eff6ff',
        labelWeight: 'bold',
      },
      link: {
        fontColor: '#2563eb',
        underline: false,
      },
      caption: {
        align: 'center',
        fontColor: '#64748b',
        italic: true,
      },
    },
    roles: structuredClone(DEFAULT_ROLES),
  };
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'tech-modern',
    name: '现代技术手册',
    tag: '推荐 · 蓝调',
    description: '清晰层级、现代无衬线中文、柔和代码块与结构化页眉页脚，适合架构文档与开发手册。',
    swatch: ['#2563eb', '#0f172a', '#eff6ff'],
    config: createBaseConfig(),
  },
  {
    id: 'academic-cn',
    name: '中文学术论文',
    tag: '论文 · 宋体',
    description: '经典中文论文排版：宋体正文、首行缩进两字、黑体章节标题、居中封面与简洁三线表风格。',
    swatch: ['#111827', '#374151', '#f3f4f6'],
    config: (() => {
      const cfg = createBaseConfig();
      cfg.meta.themeName = 'cjk-academic';
      cfg.fonts.baseFamily = 'SimSun';
      cfg.fonts.headingFollowBase = false;
      cfg.fonts.headingFamily = 'SimHei';
      cfg.fonts.monoFamily = 'Consolas';
      cfg.base.fontSize = 10.5;
      cfg.base.lineHeight = 1.75;
      cfg.base.textIndent = 2;
      cfg.base.fontColor = '#111827';
      cfg.titlePage.align = 'center';
      cfg.titlePage.accentColor = '#111827';
      cfg.titlePage.badgeText = '学术研究报告 · ACADEMIC PAPER';
      cfg.titlePage.titleFontSize = 24;
      cfg.headings.h1Color = '#111827';
      cfg.headings.h2Color = '#1f2937';
      cfg.headings.borderBottom = false;
      cfg.blocks.table.headBgColor = '#f3f4f6';
      cfg.blocks.table.headFontColor = '#111827';
      cfg.blocks.table.grid = 'rows';
      cfg.blocks.blockquote.borderColor = '#4b5563';
      cfg.blocks.admonition.borderColor = '#374151';
      cfg.blocks.admonition.backgroundColor = '#f9fafb';
      cfg.blocks.link.fontColor = '#1d4ed8';
      cfg.blocks.link.underline = true;
      cfg.header.slots = { left: [], center: ['{document-title}'], right: [] };
      cfg.footer.slots = { left: [], center: ['- {page-number} -'], right: [] };
      return cfg;
    })(),
  },
  {
    id: 'classic-book',
    name: '典雅书籍出版',
    tag: '暖纸 · 文学',
    description: 'B5 开本暖调米白纸张，朱红点缀与楷体批注，适合书籍、教程与专栏长文。',
    swatch: ['#9f1239', '#44403c', '#faf7f2'],
    config: (() => {
      const cfg = createBaseConfig();
      cfg.meta.themeName = 'cjk-classic-book';
      cfg.page.size = 'B5';
      cfg.page.backgroundColor = '#fdfbf7';
      cfg.page.marginTop = 20;
      cfg.page.marginBottom = 20;
      cfg.page.marginLeft = 18;
      cfg.page.marginRight = 18;
      cfg.fonts.baseFamily = 'SimSun';
      cfg.fonts.headingFollowBase = false;
      cfg.fonts.headingFamily = 'KaiTi';
      cfg.base.fontColor = '#292524';
      cfg.base.lineHeight = 1.72;
      cfg.base.textIndent = 2;
      cfg.titlePage.backgroundColor = '#faf5eb';
      cfg.titlePage.accentColor = '#9f1239';
      cfg.titlePage.titleColor = '#450a0a';
      cfg.titlePage.badgeText = '典藏版 · BOOK EDITION';
      cfg.titlePage.align = 'center';
      cfg.headings.h1Color = '#9f1239';
      cfg.headings.h2Color = '#78350f';
      cfg.headings.borderBottomColor = '#e7e5e4';
      cfg.blocks.blockquote.borderColor = '#9f1239';
      cfg.blocks.blockquote.backgroundColor = '#f7f1e6';
      cfg.blocks.table.headBgColor = '#f5ebe0';
      cfg.blocks.table.headFontColor = '#7c2d12';
      cfg.blocks.code.backgroundColor = '#f5f2eb';
      cfg.blocks.admonition.borderColor = '#b45309';
      cfg.blocks.admonition.backgroundColor = '#fef3c7';
      cfg.blocks.link.fontColor = '#9f1239';
      return cfg;
    })(),
  },
  {
    id: 'corporate-emerald',
    name: '企业商务白皮书',
    tag: '商务 · 翠青',
    description: '深青绿色视觉体系，大气左对齐封面与清晰表格配色，适合方案书、产品白皮书与交付报告。',
    swatch: ['#0f766e', '#134e4a', '#f0fdfa'],
    config: (() => {
      const cfg = createBaseConfig();
      cfg.meta.themeName = 'cjk-corporate-teal';
      cfg.titlePage.accentColor = '#0f766e';
      cfg.titlePage.titleColor = '#134e4a';
      cfg.titlePage.badgeText = 'ENTERPRISE WHITEPAPER';
      cfg.headings.h1Color = '#0f766e';
      cfg.headings.h2Color = '#115e59';
      cfg.headings.borderBottomColor = '#99f6e4';
      cfg.blocks.table.headBgColor = '#0f766e';
      cfg.blocks.table.headFontColor = '#ffffff';
      cfg.blocks.table.stripeBgColor = '#f0fdfa';
      cfg.blocks.blockquote.borderColor = '#0d9488';
      cfg.blocks.blockquote.backgroundColor = '#f0fdfa';
      cfg.blocks.admonition.borderColor = '#0f766e';
      cfg.blocks.admonition.backgroundColor = '#ccfbf1';
      cfg.blocks.link.fontColor = '#0f766e';
      return cfg;
    })(),
  },
  {
    id: 'swiss-minimal',
    name: '极简瑞士工程师',
    tag: '极简 · 高对比',
    description: '克制黑白灰配以高对比紫罗兰高亮，紧凑高效，适合 RFC、API 规范与工程笔记。',
    swatch: ['#6d28d9', '#18181b', '#f4f4f5'],
    config: (() => {
      const cfg = createBaseConfig();
      cfg.meta.themeName = 'cjk-swiss-minimal';
      cfg.base.fontSize = 10;
      cfg.base.lineHeight = 1.55;
      cfg.base.fontColor = '#18181b';
      cfg.titlePage.accentColor = '#6d28d9';
      cfg.titlePage.titleColor = '#09090b';
      cfg.titlePage.badgeText = 'ENGINEERING RFC';
      cfg.headings.h1Color = '#09090b';
      cfg.headings.h2Color = '#27272a';
      cfg.headings.borderBottom = true;
      cfg.headings.borderBottomColor = '#18181b';
      cfg.blocks.code.backgroundColor = '#f4f4f5';
      cfg.blocks.code.borderColor = '#d4d4d8';
      cfg.blocks.table.headBgColor = '#18181b';
      cfg.blocks.table.headFontColor = '#ffffff';
      cfg.blocks.table.stripeBgColor = '#fafafa';
      cfg.blocks.blockquote.borderColor = '#6d28d9';
      cfg.blocks.blockquote.backgroundColor = '#faf5ff';
      cfg.blocks.admonition.borderColor = '#6d28d9';
      cfg.blocks.admonition.backgroundColor = '#f5f3ff';
      cfg.blocks.link.fontColor = '#6d28d9';
      return cfg;
    })(),
  },
];

// Fallback mock list when previewed outside Tauri (e.g., pure web browser dev)
export const BROWSER_FALLBACK_FONTS: SystemFontFamily[] = [
  {
    family: 'Microsoft YaHei',
    displayName: '微软雅黑 (Microsoft YaHei)',
    cssFamily: '"Microsoft YaHei", "微软雅黑"',
    supportsCjk: true,
    isMonospace: false,
    normal: { fileName: 'msyh.ttc', fullPath: 'C:\\Windows\\Fonts\\msyh.ttc', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: true, weight: 400 },
    bold: { fileName: 'msyhbd.ttc', fullPath: 'C:\\Windows\\Fonts\\msyhbd.ttc', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: true, weight: 700 },
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'SimSun',
    displayName: '宋体 (SimSun)',
    cssFamily: '"SimSun", "宋体"',
    supportsCjk: true,
    isMonospace: false,
    normal: { fileName: 'simsun.ttc', fullPath: 'C:\\Windows\\Fonts\\simsun.ttc', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: true, weight: 400 },
    bold: null,
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'SimHei',
    displayName: '黑体 (SimHei)',
    cssFamily: '"SimHei", "黑体"',
    supportsCjk: true,
    isMonospace: false,
    normal: { fileName: 'simhei.ttf', fullPath: 'C:\\Windows\\Fonts\\simhei.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: null,
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'KaiTi',
    displayName: '楷体 (KaiTi)',
    cssFamily: '"KaiTi", "楷体"',
    supportsCjk: true,
    isMonospace: false,
    normal: { fileName: 'simkai.ttf', fullPath: 'C:\\Windows\\Fonts\\simkai.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: null,
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'FangSong',
    displayName: '仿宋 (FangSong)',
    cssFamily: '"FangSong", "仿宋"',
    supportsCjk: true,
    isMonospace: false,
    normal: { fileName: 'simfang.ttf', fullPath: 'C:\\Windows\\Fonts\\simfang.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: null,
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'DengXian',
    displayName: '等线 (DengXian)',
    cssFamily: '"DengXian", "等线"',
    supportsCjk: true,
    isMonospace: false,
    normal: { fileName: 'Deng.ttf', fullPath: 'C:\\Windows\\Fonts\\Deng.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: { fileName: 'Dengb.ttf', fullPath: 'C:\\Windows\\Fonts\\Dengb.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 700 },
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'Consolas',
    displayName: 'Consolas',
    cssFamily: '"Consolas"',
    supportsCjk: false,
    isMonospace: true,
    normal: { fileName: 'consola.ttf', fullPath: 'C:\\Windows\\Fonts\\consola.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: { fileName: 'consolab.ttf', fullPath: 'C:\\Windows\\Fonts\\consolab.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 700 },
    italic: { fileName: 'consolai.ttf', fullPath: 'C:\\Windows\\Fonts\\consolai.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    boldItalic: { fileName: 'consolaz.ttf', fullPath: 'C:\\Windows\\Fonts\\consolaz.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 700 },
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'Segoe UI',
    displayName: 'Segoe UI',
    cssFamily: '"Segoe UI"',
    supportsCjk: false,
    isMonospace: false,
    normal: { fileName: 'segoeui.ttf', fullPath: 'C:\\Windows\\Fonts\\segoeui.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: { fileName: 'segoeuib.ttf', fullPath: 'C:\\Windows\\Fonts\\segoeuib.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 700 },
    italic: { fileName: 'segoeuii.ttf', fullPath: 'C:\\Windows\\Fonts\\segoeuii.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    boldItalic: { fileName: 'segoeuiz.ttf', fullPath: 'C:\\Windows\\Fonts\\segoeuiz.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 700 },
    fontDirs: ['C:\\Windows\\Fonts'],
  },
  {
    family: 'Segoe UI Symbol',
    displayName: 'Segoe UI Symbol',
    cssFamily: '"Segoe UI Symbol"',
    supportsCjk: false,
    isMonospace: false,
    normal: { fileName: 'seguisym.ttf', fullPath: 'C:\\Windows\\Fonts\\seguisym.ttf', dirPath: 'C:\\Windows\\Fonts', faceIndex: 0, isCollection: false, weight: 400 },
    bold: null,
    italic: null,
    boldItalic: null,
    fontDirs: ['C:\\Windows\\Fonts'],
  },
];
