export interface FontVariant {
  fileName: string;
  fullPath: string;
  dirPath: string;
  faceIndex: number;
  isCollection: boolean;
  weight: number;
}

export interface SystemFontFamily {
  family: string;
  displayName: string;
  cssFamily: string;
  supportsCjk: boolean;
  isMonospace: boolean;
  normal: FontVariant | null;
  bold: FontVariant | null;
  italic: FontVariant | null;
  boldItalic: FontVariant | null;
  fontDirs: string[];
}

export interface FontScanResult {
  fonts: SystemFontFamily[];
  scannedDirs: string[];
  totalFilesScanned: number;
  cjkCount: number;
  monoCount: number;
}

export type PageSize = 'A4' | 'A5' | 'B5' | 'Letter' | 'Legal' | 'Executive' | 'Custom';
export type PageOrientation = 'portrait' | 'landscape';
export type MarginUnit = 'mm' | 'in' | 'pt';
export type TextAlign = 'justify' | 'left' | 'right' | 'center';
export type TableGrid = 'all' | 'rows' | 'cols' | 'none';
export type SampleStyle = 'zh-tech' | 'zh-academic' | 'zh-en-mixed' | 'en-classic';

export type TitleBlockId =
  | 'accent-bar'
  | 'badge'
  | 'title'
  | 'subtitle'
  | 'divider'
  | 'authors'
  | 'revision';

export interface RunningSlots {
  left: string[];
  center: string[];
  right: string[];
}

export interface CustomRole {
  id: string;
  name: string;
  label: string;
  sampleText: string;
  fontFamily: string; // empty = inherit base font
  fontColor: string;
  useBackground: boolean;
  backgroundColor: string;
  fontSize: string; // e.g. '1em', '0.92em', '11pt'
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline' | 'line-through';
  useBorder: boolean;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  paddingV: number;
  paddingH: number;
}

export interface ThemeConfig {
  meta: {
    themeName: string;
    author: string;
    version: string;
    docFilename: string;
    outputDir: string;
  };
  page: {
    size: PageSize;
    customWidth: number;
    customHeight: number;
    orientation: PageOrientation;
    marginTop: number;
    marginRight: number;
    marginBottom: number;
    marginLeft: number;
    marginUnit: MarginUnit;
    backgroundColor: string;
  };
  document: {
    scripts: 'cjk' | 'latin';
    sectnums: boolean;
    sectnumlevels: number;
    sectnumPrefix: 'decimal' | 'chapter' | 'bracket';
    toc: boolean;
    tocTitle: string;
    tocLevels: number;
    tocDotLeader: boolean;
    tocDotColor: string;
    tocIndent: number;
  };
  fonts: {
    baseFamily: string;
    headingFollowBase: boolean;
    headingFamily: string;
    monoFamily: string;
    fallbackFamilies: string[];
    fontsDirMode: 'auto' | 'custom';
    customFontsDir: string;
    includeGemFontsDir: boolean;
  };
  base: {
    fontSize: number;
    lineHeight: number;
    fontColor: string;
    textAlign: TextAlign;
    textIndent: number; // em, e.g. 2 for Chinese paragraph first-line indent
    paragraphSpacing: number; // pt
  };
  titlePage: {
    enabled: boolean;
    align: 'left' | 'center' | 'right';
    backgroundColor: string;
    accentColor: string;
    badgeText: string;
    blockOrder: TitleBlockId[];
    titleFontSize: number;
    titleColor: string;
    titleBold: boolean;
    subtitleFontSize: number;
    subtitleColor: string;
    authorsFontSize: number;
    authorsColor: string;
    revisionFontSize: number;
    revisionColor: string;
  };
  headings: {
    fontColor: string;
    fontWeight: 'bold' | 'normal';
    lineHeight: number;
    borderBottom: boolean;
    borderBottomColor: string;
    h1Size: number;
    h2Size: number;
    h3Size: number;
    h4Size: number;
    h5Size: number;
    h6Size: number;
    h1Color: string;
    h2Color: string;
    marginTop: number;
    marginBottom: number;
  };
  header: {
    enabled: boolean;
    height: number;
    fontSize: number;
    fontColor: string;
    borderColor: string;
    borderWidth: number;
    slots: RunningSlots;
  };
  footer: {
    enabled: boolean;
    height: number;
    fontSize: number;
    fontColor: string;
    borderColor: string;
    borderWidth: number;
    slots: RunningSlots;
  };
  blocks: {
    code: {
      fontSize: number;
      fontColor: string;
      backgroundColor: string;
      borderColor: string;
      borderRadius: number;
      padding: number;
      lineNumbersColor: string;
    };
    table: {
      headBgColor: string;
      headFontColor: string;
      stripeBgColor: string;
      borderColor: string;
      grid: TableGrid;
      cellPadding: number;
    };
    blockquote: {
      borderColor: string;
      borderWidth: number;
      backgroundColor: string;
      fontColor: string;
      citeColor: string;
    };
    admonition: {
      useIcons: boolean;
      borderColor: string;
      backgroundColor: string;
      labelWeight: 'bold' | 'normal';
    };
    link: {
      fontColor: string;
      underline: boolean;
    };
    caption: {
      align: 'left' | 'center' | 'right';
      fontColor: string;
      italic: boolean;
    };
  };
  roles: CustomRole[];
}

export interface ThemePreset {
  id: string;
  name: string;
  tag: string;
  description: string;
  swatch: [string, string, string];
  config: ThemeConfig;
}

export interface ExportFilePayload {
  relativePath: string;
  content: string;
}

export interface ExportBundleResult {
  targetDir: string;
  filesWritten: string[];
}

export type PreviewEngineChoice = 'auto' | 'asciidoctor-pdf' | 'xelatex';

export interface PreviewEnginesInfo {
  hasAsciidoctorPdf: boolean;
  hasXelatex: boolean;
  hasPandoc: boolean;
  asciidoctorPdfPath: string | null;
  xelatexPath: string | null;
  recommendedEngine: string;
}

export interface TtcExtractionItem {
  sourcePath: string;
  faceIndex: number;
  outputFileName: string;
}

export interface CompilePreviewRequest {
  engine: PreviewEngineChoice;
  themeName: string;
  themeYaml: string;
  sampleAdoc: string;
  latexSource: string;
  fontsDir: string;
  scripts: string;
  twoPass: boolean;
  ttcExtractions: TtcExtractionItem[];
}

export interface CompilePreviewResult {
  pdfBase64: string;
  pdfPath: string;
  engineUsed: string;
  durationMs: number;
  fileSizeBytes: number;
  logs: string;
}
