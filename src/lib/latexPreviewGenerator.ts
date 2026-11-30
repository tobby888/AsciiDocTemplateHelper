import type { SampleDocument } from './sampleContent';
import type { CustomRole, ThemeConfig } from './types';
import { sanitizeRoleName } from './yamlGenerator';

function hex6(color: string, fallback = '1E293B'): string {
  const cleaned = color.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(cleaned)) return cleaned;
  if (/^[0-9A-F]{3}$/.test(cleaned)) {
    return cleaned
      .split('')
      .map((c) => c + c)
      .join('');
  }
  return fallback;
}

function escTex(input: string): string {
  return input
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([#$%&_{}])/g, '\\$1')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/~/g, '\\textasciitilde{}');
}

function escFontName(name: string): string {
  return name.replace(/[{}\\]/g, '').trim();
}

function mapPaperGeometry(config: ThemeConfig): string {
  const sizeMap: Record<string, string> = {
    A4: 'a4paper',
    A5: 'a5paper',
    B5: 'b5paper',
    Letter: 'letterpaper',
    Legal: 'legalpaper',
    Executive: 'executivepaper',
  };
  const paper =
    config.page.size === 'Custom'
      ? `paperwidth=${config.page.customWidth || 210}mm,paperheight=${config.page.customHeight || 297}mm`
      : sizeMap[config.page.size] ?? 'a4paper';
  const orient = config.page.orientation === 'landscape' ? ',landscape' : '';
  const u = config.page.marginUnit;
  const top = Math.max(8, config.page.marginTop);
  const right = Math.max(8, config.page.marginRight);
  const bottom = Math.max(8, config.page.marginBottom);
  const left = Math.max(8, config.page.marginLeft);
  return `${paper}${orient},top=${top}${u},right=${right}${u},bottom=${bottom}${u},left=${left}${u},headheight=24pt,headsep=12pt,footskip=22pt`;
}

function resolveRunningTokensTex(items: string[], config: ThemeConfig, sample: SampleDocument): string {
  const raw = items.map((s) => s.trim()).filter(Boolean).join('  ');
  if (!raw) return '';

  // Replace known tokens with unique placeholders before escaping
  const placeholders: Array<[string, string]> = [
    ['__TOK_DOC_TITLE__', escTex(sample.title)],
    ['__TOK_SECTION__', '\\leftmark'],
    ['__TOK_PAGE_NUM__', '\\thepage'],
    ['__TOK_PAGE_CNT__', '\\pageref{LastPage}'],
    ['__TOK_AUTHOR__', escTex(config.meta.author || sample.author)],
    ['__TOK_REVNUM__', escTex(config.meta.version || sample.revnumber)],
    ['__TOK_REVDATE__', escTex(sample.revdate)],
  ];

  let tmp = raw
    .replace(/\{document-title\}/g, '__TOK_DOC_TITLE__')
    .replace(/\{section-or-chapter-title\}/g, '__TOK_SECTION__')
    .replace(/\{page-number\}/g, '__TOK_PAGE_NUM__')
    .replace(/\{page-count\}/g, '__TOK_PAGE_CNT__')
    .replace(/\{author\}/g, '__TOK_AUTHOR__')
    .replace(/\{revnumber\}/g, '__TOK_REVNUM__')
    .replace(/\{revdate\}/g, '__TOK_REVDATE__');

  tmp = escTex(tmp);
  for (const [ph, repl] of placeholders) {
    tmp = tmp.split(escTex(ph)).join(repl);
  }
  return tmp;
}

function parseRoleSizeCmd(fontSize: string, baseSize: number): string {
  const s = fontSize.trim().toLowerCase();
  if (s.endsWith('pt')) {
    const val = parseFloat(s);
    if (!Number.isNaN(val) && val >= 5 && val <= 48) {
      return `\\fontsize{${val.toFixed(1)}pt}{${(val * 1.35).toFixed(1)}pt}\\selectfont`;
    }
  }
  if (s.endsWith('em')) {
    const mult = parseFloat(s);
    if (!Number.isNaN(mult) && mult >= 0.4 && mult <= 3) {
      const pt = baseSize * mult;
      return `\\fontsize{${pt.toFixed(1)}pt}{${(pt * 1.35).toFixed(1)}pt}\\selectfont`;
    }
  }
  return '';
}

function idxToAlpha(idx: number): string {
  let n = idx;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function formatCodeLinesTex(snippet: string): string {
  return snippet
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      if (line.length === 0) return '\\mbox{}';
      const leadingSpaces = line.match(/^ +/)?.[0].length ?? 0;
      const rest = line.slice(leadingSpaces);
      const indent = leadingSpaces > 0 ? `\\hspace*{${(leadingSpaces * 0.55).toFixed(2)}em}` : '';
      return `${indent}${escTex(rest).replace(/ {2}/g, '\\ \\ ')}`;
    })
    .join(' \\\\\n');
}

function buildRoleMacro(role: CustomRole, idx: number, config: ThemeConfig): {
  colorDefs: string;
  macroDef: string;
  macroName: string;
} {
  const alpha = idxToAlpha(idx);
  const tag = `Role${alpha}`;
  const macroName = `\\CustomRole${alpha}`;
  const fg = `RoleFg${alpha}`;
  const bg = `RoleBg${alpha}`;
  const bd = `RoleBd${alpha}`;

  const colorDefs = [
    `\\definecolor{${fg}}{HTML}{${hex6(role.fontColor, '1E293B')}}`,
    `\\definecolor{${bg}}{HTML}{${hex6(role.backgroundColor, 'EFF6FF')}}`,
    `\\definecolor{${bd}}{HTML}{${hex6(role.borderColor, '93C5FD')}}`,
  ].join('\n');

  const sizeCmd = parseRoleSizeCmd(role.fontSize, config.base.fontSize);
  const weightCmd = role.fontWeight === 'bold' ? '\\bfseries' : '\\mdseries';
  const styleCmd = role.fontStyle === 'italic' ? '\\itshape' : '\\upshape';
  const fontSwitch = role.fontFamily.trim()
    ? `\\IfFontExistsTF{${escFontName(role.fontFamily)}}{\\CJKfontspec{${escFontName(role.fontFamily)}}\\fontspec{${escFontName(role.fontFamily)}}}{}`
    : '';

  let inner = `#1`;
  if (role.textDecoration === 'underline') inner = `\\uline{${inner}}`;
  else if (role.textDecoration === 'line-through') inner = `\\sout{${inner}}`;

  const styledText = `{${fontSwitch}${sizeCmd}${weightCmd}${styleCmd}\\color{${fg}}${inner}}`;

  let macroDef: string;
  if (role.useBackground || role.useBorder) {
    const colback = role.useBackground ? bg : 'PageBg';
    const colframe = role.useBorder ? bd : colback;
    const boxrule = role.useBorder ? `${Math.max(0.4, role.borderWidth).toFixed(2)}pt` : '0pt';
    const arc = `${Math.max(0, role.borderRadius * 0.75).toFixed(1)}pt`;
    const pv = `${Math.max(0.5, role.paddingV * 0.8).toFixed(1)}pt`;
    const ph = `${Math.max(1.5, role.paddingH * 0.85).toFixed(1)}pt`;

    macroDef = `\\newcommand{${macroName}}[1]{\\tcbox[on line,box align=base,colback=${colback},colframe=${colframe},boxrule=${boxrule},arc=${arc},top=${pv},bottom=${pv},left=${ph},right=${ph},boxsep=0pt]{${styledText}}}`;
  } else {
    macroDef = `\\newcommand{${macroName}}[1]{${styledText}}`;
  }

  return { colorDefs: `% ${tag}\n${colorDefs}`, macroDef, macroName };
}

function buildTitlePageTex(config: ThemeConfig, sample: SampleDocument): string {
  if (!config.titlePage.enabled) return '';

  const alignCmd =
    config.titlePage.align === 'center'
      ? '\\centering'
      : config.titlePage.align === 'right'
        ? '\\raggedleft'
        : '\\raggedright';

  const blocks: string[] = [];
  for (const id of config.titlePage.blockOrder) {
    switch (id) {
      case 'accent-bar':
        blocks.push(
          `{\\color{CoverAccent}\\rule{68pt}{5pt}}\\par\\vspace{14pt}`
        );
        break;
      case 'badge':
        if (config.titlePage.badgeText.trim()) {
          blocks.push(
            `\\tcbox[on line,colback=CoverBg,colframe=CoverAccent,boxrule=1pt,arc=10pt,top=3pt,bottom=3pt,left=10pt,right=10pt]{\\fontsize{9pt}{11pt}\\selectfont\\bfseries\\color{CoverAccent}${escTex(config.titlePage.badgeText)}}\\par\\vspace{16pt}`
          );
        }
        break;
      case 'title':
        blocks.push(
          `{\\HeadingFont\\fontsize{${config.titlePage.titleFontSize}pt}{${(config.titlePage.titleFontSize * 1.28).toFixed(1)}pt}\\selectfont${config.titlePage.titleBold ? '\\bfseries' : ''}\\color{CoverTitle}${escTex(sample.title)}}\\par\\vspace{12pt}`
        );
        break;
      case 'subtitle':
        blocks.push(
          `{\\HeadingFont\\fontsize{${config.titlePage.subtitleFontSize}pt}{${(config.titlePage.subtitleFontSize * 1.45).toFixed(1)}pt}\\selectfont\\color{CoverSub}${escTex(sample.subtitle)}}\\par\\vspace{16pt}`
        );
        break;
      case 'divider':
        blocks.push(
          `{\\color{CoverAccent!45}\\rule{\\linewidth}{1pt}}\\par\\vspace{18pt}`
        );
        break;
      case 'authors':
        blocks.push(
          `{\\fontsize{${config.titlePage.authorsFontSize}pt}{${(config.titlePage.authorsFontSize * 1.4).toFixed(1)}pt}\\selectfont\\bfseries\\color{CoverAuthors}${escTex(config.meta.author || sample.author)}}\\par\\vspace{6pt}`
        );
        break;
      case 'revision':
        blocks.push(
          `{\\fontsize{${config.titlePage.revisionFontSize}pt}{${(config.titlePage.revisionFontSize * 1.4).toFixed(1)}pt}\\selectfont\\color{CoverRev}${escTex(config.meta.version || sample.revnumber)} \\textperiodcentered{} ${escTex(sample.revdate)}}\\par\\vspace{8pt}`
        );
        break;
    }
  }

  return `
\\begin{titlepage}
\\pagecolor{CoverBg}
\\vspace*{\\fill}
\\begingroup
${alignCmd}
${blocks.join('\n')}
\\endgroup
\\vspace*{\\fill}
\\end{titlepage}
\\pagecolor{PageBg}
`;
}

function buildTableTex(
  headers: string[],
  rows: string[][],
  config: ThemeConfig
): string {
  const cols = headers.length;
  const grid = config.blocks.table.grid;
  const vSep = grid === 'all' || grid === 'cols' ? '|' : '';
  const colSpec = vSep + Array.from({ length: cols }, () => '>{\\raggedright\\arraybackslash}X').join(vSep) + vSep;
  const hLine = grid === 'all' || grid === 'rows' ? '\\hline' : '';

  const lines: string[] = [];
  lines.push(`{\\arrayrulecolor{TblBorder}\\renewcommand{\\arraystretch}{${(1.15 + config.blocks.table.cellPadding * 0.05).toFixed(2)}}`);
  lines.push(`\\begin{tabularx}{\\linewidth}{${colSpec}}`);
  if (hLine) lines.push(hLine);
  lines.push(
    `\\rowcolor{TblHeadBg} ` +
      headers.map((h) => `{\\bfseries\\color{TblHeadFg}${escTex(h)}}`).join(' & ') +
      ' \\\\'
  );
  if (hLine) lines.push(hLine);

  rows.forEach((row, rIdx) => {
    const stripe = rIdx % 2 === 1 ? '\\rowcolor{TblStripe} ' : '';
    lines.push(stripe + row.map((c) => escTex(c)).join(' & ') + ' \\\\');
    if (hLine) lines.push(hLine);
  });

  lines.push(`\\end{tabularx}}`);
  return lines.join('\n');
}

function buildCaptionTex(text: string, config: ThemeConfig): string {
  const alignEnv =
    config.blocks.caption.align === 'center'
      ? '\\centering'
      : config.blocks.caption.align === 'right'
        ? '\\raggedleft'
        : '\\raggedright';
  const italic = config.blocks.caption.italic ? '\\itshape' : '';
  return `\\par\\vspace{4pt}{${alignEnv}\\small${italic}\\color{CaptionFg}${escTex(text)}\\par}\\vspace{4pt}`;
}

export function generatePreviewLatexDocument(
  config: ThemeConfig,
  sample: SampleDocument
): string {
  const baseFont = escFontName(config.fonts.baseFamily || 'Microsoft YaHei');
  const headingFont = escFontName(
    config.fonts.headingFollowBase
      ? config.fonts.baseFamily || 'Microsoft YaHei'
      : config.fonts.headingFamily || config.fonts.baseFamily || 'Microsoft YaHei'
  );
  const monoFont = escFontName(config.fonts.monoFamily || 'Consolas');

  const roleMacros = config.roles.map((role, idx) => buildRoleMacro(role, idx, config));

  const secnumDepth = config.document.sectnums ? config.document.sectnumlevels : -2;
  const sectionNumFmt =
    config.document.sectnumPrefix === 'chapter'
      ? `\\renewcommand{\\thesection}{第 \\arabic{section} 章}`
      : config.document.sectnumPrefix === 'bracket'
        ? `\\renewcommand{\\thesection}{[\\arabic{section}]}`
        : `\\renewcommand{\\thesection}{\\arabic{section}}`;

  const hWeight = config.headings.fontWeight === 'bold' ? '\\bfseries' : '\\mdseries';
  const h2Rule = config.headings.borderBottom
    ? `[\\vspace{2pt}{\\color{HeadingBorder}\\titlerule[0.75pt]}]`
    : '';

  const alignBody =
    config.base.textAlign === 'left'
      ? '\\raggedright'
      : config.base.textAlign === 'center'
        ? '\\centering'
        : config.base.textAlign === 'right'
          ? '\\raggedleft'
          : '';

  const hdL = resolveRunningTokensTex(config.header.slots.left, config, sample);
  const hdC = resolveRunningTokensTex(config.header.slots.center, config, sample);
  const hdR = resolveRunningTokensTex(config.header.slots.right, config, sample);
  const ftL = resolveRunningTokensTex(config.footer.slots.left, config, sample);
  const ftC = resolveRunningTokensTex(config.footer.slots.center, config, sample);
  const ftR = resolveRunningTokensTex(config.footer.slots.right, config, sample);

  const ch1 = sample.chapters[0];
  const ch2 = sample.chapters[1] ?? sample.chapters[0];

  const inlineRoleDemo =
    roleMacros.length > 0
      ? `例如在正文中可直接使用自定义角色 ${roleMacros[0].macroName}{${escTex(config.roles[0].sampleText)}}${
          roleMacros[1]
            ? ` 与 ${roleMacros[1].macroName}{${escTex(config.roles[1].sampleText)}}`
            : ''
        } 突出核心信息。`
      : '';

  const rolesShowcaseTex =
    config.roles.length === 0
      ? `当前尚未创建自定义角色，可在左侧「自定义角色」面板中自由新增。`
      : config.roles
          .map((role, idx) => {
            const safeName = sanitizeRoleName(role.name);
            return `\\item \\texttt{[.${escTex(safeName)}]\\#...\\#} \\quad {\\color{CaptionFg}(${escTex(role.label)})}：\\quad ${roleMacros[idx].macroName}{${escTex(role.sampleText || role.label)}}`;
          })
          .join('\n');

  return `% Auto-generated by AsciiDoc Theme Studio for Real PDF Preview
\\documentclass[11pt]{article}
\\usepackage[${mapPaperGeometry(config)}]{geometry}
\\usepackage{fontspec}
\\usepackage[slantfont,boldfont]{xeCJK}
\\usepackage[table]{xcolor}
\\usepackage{setspace}
\\usepackage{titlesec}
\\usepackage{fancyhdr}
\\usepackage{lastpage}
\\usepackage[most]{tcolorbox}
\\usepackage{tabularx}
\\usepackage{booktabs}
\\usepackage[normalem]{ulem}
\\usepackage{hyperref}

% --- Safe Font Resolution (CJK + Latin + Mono) ---
\\IfFontExistsTF{${baseFont}}{
  \\setCJKmainfont[AutoFakeBold=2.2,AutoFakeSlant=0.2]{${baseFont}}
  \\setmainfont{${baseFont}}
}{
  \\IfFontExistsTF{Microsoft YaHei}{
    \\setCJKmainfont[AutoFakeBold=2.2,AutoFakeSlant=0.2]{Microsoft YaHei}
    \\setmainfont{Microsoft YaHei}
  }{
    \\setCJKmainfont[AutoFakeBold=2.2,AutoFakeSlant=0.2]{FandolSong}
  }
}

\\IfFontExistsTF{${headingFont}}{
  \\newCJKfontfamily\\HeadingCJKFont[AutoFakeBold=2.4,AutoFakeSlant=0.2]{${headingFont}}
  \\newfontfamily\\HeadingLatinFont{${headingFont}}
  \\newcommand{\\HeadingFont}{\\HeadingCJKFont\\HeadingLatinFont}
}{
  \\newcommand{\\HeadingFont}{}
}

\\IfFontExistsTF{${monoFont}}{
  \\setmonofont{${monoFont}}
  \\setCJKmonofont{${monoFont}}
}{
  \\IfFontExistsTF{Consolas}{
    \\setmonofont{Consolas}
  }{}
}

% --- Theme Color Palette ---
\\definecolor{PageBg}{HTML}{${hex6(config.page.backgroundColor, 'FFFFFF')}}
\\definecolor{BaseFg}{HTML}{${hex6(config.base.fontColor, '1E293B')}}
\\definecolor{CoverBg}{HTML}{${hex6(config.titlePage.backgroundColor, 'FFFFFF')}}
\\definecolor{CoverAccent}{HTML}{${hex6(config.titlePage.accentColor, '2563EB')}}
\\definecolor{CoverTitle}{HTML}{${hex6(config.titlePage.titleColor, '0F172A')}}
\\definecolor{CoverSub}{HTML}{${hex6(config.titlePage.subtitleColor, '475569')}}
\\definecolor{CoverAuthors}{HTML}{${hex6(config.titlePage.authorsColor, '334155')}}
\\definecolor{CoverRev}{HTML}{${hex6(config.titlePage.revisionColor, '64748B')}}
\\definecolor{H1Color}{HTML}{${hex6(config.headings.h1Color, '1D4ED8')}}
\\definecolor{H2Color}{HTML}{${hex6(config.headings.h2Color, '0F172A')}}
\\definecolor{HeadingFg}{HTML}{${hex6(config.headings.fontColor, '0F172A')}}
\\definecolor{HeadingBorder}{HTML}{${hex6(config.headings.borderBottomColor, 'E2E8F0')}}
\\definecolor{HeaderFg}{HTML}{${hex6(config.header.fontColor, '64748B')}}
\\definecolor{HeaderRule}{HTML}{${hex6(config.header.borderColor, 'E2E8F0')}}
\\definecolor{FooterFg}{HTML}{${hex6(config.footer.fontColor, '64748B')}}
\\definecolor{FooterRule}{HTML}{${hex6(config.footer.borderColor, 'E2E8F0')}}
\\definecolor{CodeBg}{HTML}{${hex6(config.blocks.code.backgroundColor, 'F8FAFC')}}
\\definecolor{CodeFg}{HTML}{${hex6(config.blocks.code.fontColor, '1E293B')}}
\\definecolor{CodeBorder}{HTML}{${hex6(config.blocks.code.borderColor, 'CBD5E1')}}
\\definecolor{TblHeadBg}{HTML}{${hex6(config.blocks.table.headBgColor, 'EFF6FF')}}
\\definecolor{TblHeadFg}{HTML}{${hex6(config.blocks.table.headFontColor, '1E3A8A')}}
\\definecolor{TblStripe}{HTML}{${hex6(config.blocks.table.stripeBgColor, 'F8FAFC')}}
\\definecolor{TblBorder}{HTML}{${hex6(config.blocks.table.borderColor, 'CBD5E1')}}
\\definecolor{QuoteBg}{HTML}{${hex6(config.blocks.blockquote.backgroundColor, 'F8FAFC')}}
\\definecolor{QuoteBorder}{HTML}{${hex6(config.blocks.blockquote.borderColor, '2563EB')}}
\\definecolor{QuoteFg}{HTML}{${hex6(config.blocks.blockquote.fontColor, '334155')}}
\\definecolor{QuoteCite}{HTML}{${hex6(config.blocks.blockquote.citeColor, '64748B')}}
\\definecolor{AdmBg}{HTML}{${hex6(config.blocks.admonition.backgroundColor, 'EFF6FF')}}
\\definecolor{AdmBorder}{HTML}{${hex6(config.blocks.admonition.borderColor, '3B82F6')}}
\\definecolor{LinkFg}{HTML}{${hex6(config.blocks.link.fontColor, '2563EB')}}
\\definecolor{CaptionFg}{HTML}{${hex6(config.blocks.caption.fontColor, '64748B')}}
\\definecolor{TocDotColor}{HTML}{${hex6(config.document.tocDotColor, 'CBD5E1')}}

${roleMacros.map((r) => r.colorDefs).join('\n')}
${roleMacros.map((r) => r.macroDef).join('\n')}

% --- Hyperref ---
\\hypersetup{
  colorlinks=true,
  linkcolor=LinkFg,
  urlcolor=LinkFg,
  citecolor=LinkFg,
  pdfborder={0 0 0}
}

% --- Section Numbering & Headings ---
\\setcounter{secnumdepth}{${secnumDepth}}
\\setcounter{tocdepth}{${config.document.tocLevels}}
${sectionNumFmt}
\\renewcommand{\\contentsname}{\\HeadingFont\\color{H1Color}${escTex(config.document.tocTitle)}}
${config.document.tocDotLeader ? '' : '\\makeatletter\\renewcommand{\\@dotsep}{10000}\\makeatother'}

\\titleformat{\\section}
  {\\HeadingFont\\fontsize{${config.headings.h1Size}pt}{${(config.headings.h1Size * config.headings.lineHeight).toFixed(1)}pt}\\selectfont${hWeight}\\color{H1Color}}
  {\\thesection\\hspace{0.55em}}{0pt}{}
\\titlespacing*{\\section}{0pt}{${config.headings.marginTop}pt}{${config.headings.marginBottom}pt}

\\titleformat{\\subsection}
  {\\HeadingFont\\fontsize{${config.headings.h2Size}pt}{${(config.headings.h2Size * config.headings.lineHeight).toFixed(1)}pt}\\selectfont${hWeight}\\color{H2Color}}
  {\\thesubsection\\hspace{0.5em}}{0pt}{}${h2Rule}
\\titlespacing*{\\subsection}{0pt}{${Math.round(config.headings.marginTop * 0.85)}pt}{${config.headings.marginBottom}pt}

\\titleformat{\\subsubsection}
  {\\HeadingFont\\fontsize{${config.headings.h3Size}pt}{${(config.headings.h3Size * config.headings.lineHeight).toFixed(1)}pt}\\selectfont${hWeight}\\color{HeadingFg}}
  {\\thesubsubsection\\hspace{0.45em}}{0pt}{}
\\titlespacing*{\\subsubsection}{0pt}{${Math.round(config.headings.marginTop * 0.7)}pt}{${Math.round(config.headings.marginBottom * 0.75)}pt}

\\titleformat{\\paragraph}[block]
  {\\HeadingFont\\fontsize{${config.headings.h4Size}pt}{${(config.headings.h4Size * config.headings.lineHeight).toFixed(1)}pt}\\selectfont${hWeight}\\color{HeadingFg}}
  {\\theparagraph\\hspace{0.4em}}{0pt}{}
\\titlespacing*{\\paragraph}{0pt}{8pt}{4pt}

% --- Running Header & Footer ---
\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\sectionmark}[1]{\\markboth{#1}{}}
${
  config.header.enabled
    ? `\\fancyhead[L]{\\fontsize{${config.header.fontSize}pt}{11pt}\\selectfont\\color{HeaderFg}${hdL}}
\\fancyhead[C]{\\fontsize{${config.header.fontSize}pt}{11pt}\\selectfont\\color{HeaderFg}${hdC}}
\\fancyhead[R]{\\fontsize{${config.header.fontSize}pt}{11pt}\\selectfont\\color{HeaderFg}${hdR}}
\\renewcommand{\\headrulewidth}{${config.header.borderWidth}pt}
\\renewcommand{\\headrule}{\\hbox to\\headwidth{\\color{HeaderRule}\\leaders\\hrule height \\headrulewidth\\hfill}}`
    : `\\renewcommand{\\headrulewidth}{0pt}`
}
${
  config.footer.enabled
    ? `\\fancyfoot[L]{\\fontsize{${config.footer.fontSize}pt}{11pt}\\selectfont\\color{FooterFg}${ftL}}
\\fancyfoot[C]{\\fontsize{${config.footer.fontSize}pt}{11pt}\\selectfont\\color{FooterFg}${ftC}}
\\fancyfoot[R]{\\fontsize{${config.footer.fontSize}pt}{11pt}\\selectfont\\color{FooterFg}${ftR}}
\\renewcommand{\\footrulewidth}{${config.footer.borderWidth}pt}
\\renewcommand{\\footrule}{\\hbox to\\headwidth{\\color{FooterRule}\\leaders\\hrule height \\footrulewidth\\hfill}}`
    : `\\renewcommand{\\footrulewidth}{0pt}`
}

% --- Styled Boxes (Code, Quote, Admonition) ---
\\newtcolorbox{DocCodeBox}{
  enhanced,
  breakable,
  colback=CodeBg,
  colframe=CodeBorder,
  boxrule=0.75pt,
  arc=${Math.max(0, config.blocks.code.borderRadius * 0.75).toFixed(1)}pt,
  top=${config.blocks.code.padding}pt,
  bottom=${config.blocks.code.padding}pt,
  left=${config.blocks.code.padding}pt,
  right=${config.blocks.code.padding}pt,
  fontupper=\\ttfamily\\fontsize{${config.blocks.code.fontSize}pt}{${(config.blocks.code.fontSize * 1.45).toFixed(1)}pt}\\selectfont\\color{CodeFg}
}

\\newtcolorbox{DocQuoteBox}{
  enhanced,
  breakable,
  colback=QuoteBg,
  colframe=QuoteBg,
  borderline west={${config.blocks.blockquote.borderWidth}pt}{0pt}{QuoteBorder},
  arc=2pt,
  top=8pt,bottom=8pt,left=13pt,right=12pt,
  colupper=QuoteFg
}

\\newtcolorbox{DocAdmBox}[1]{
  enhanced,
  breakable,
  colback=AdmBg,
  colframe=AdmBg,
  borderline west={3pt}{0pt}{AdmBorder},
  arc=3pt,
  top=8pt,bottom=8pt,left=12pt,right=12pt,
  title={${config.blocks.admonition.labelWeight === 'bold' ? '\\bfseries' : ''}\\color{AdmBorder}#1},
  coltitle=AdmBorder,
  colbacktitle=AdmBg,
  boxed title style={empty,size=minimal},
  attach title to upper={\\par\\vspace{3pt}}
}

% --- Base Typography ---
\\setlength{\\parindent}{${config.base.textIndent}em}
\\setlength{\\parskip}{${config.base.paragraphSpacing}pt}
\\setstretch{${config.base.lineHeight}}

\\begin{document}
\\pagecolor{PageBg}
\\color{BaseFg}
\\fontsize{${config.base.fontSize}pt}{${(config.base.fontSize * config.base.lineHeight).toFixed(2)}pt}\\selectfont
${alignBody}

${buildTitlePageTex(config, sample)}

${config.document.toc ? `\\tableofcontents\n\\vspace{12pt}\n{\\color{HeadingBorder}\\hrule height 0.5pt}\n\\vspace{8pt}` : ''}

\\section{${escTex(ch1.h1Title)}}

${escTex(ch1.intro)} ${inlineRoleDemo}

\\subsection{${escTex(ch1.h2Title)}}

${ch1.bodyParagraphs.map((p) => escTex(p)).join('\n\n')}

\\begin{itemize}
${ch1.bullets.map((b) => `  \\item ${escTex(b)}`).join('\n')}
\\end{itemize}

\\subsubsection{${escTex(ch1.h3Title)}}

${escTex(ch1.h3Paragraph)}

\\paragraph{${escTex(ch1.h4Title)}}

${escTex(ch1.h4Paragraph)}

\\begin{DocAdmBox}{${escTex(ch1.admonitionType)} \\textperiodcentered{} ${escTex(ch1.admonitionTitle)}}
${escTex(ch1.admonitionBody)}
\\end{DocAdmBox}

\\begin{DocQuoteBox}
“${escTex(ch1.quoteText)}”
\\par\\vspace{4pt}{\\raggedleft\\small\\color{QuoteCite}--- ${escTex(ch1.quoteAuthor)}\\par}
\\end{DocQuoteBox}

\\newpage

\\section{${escTex(ch2.h1Title)}}

${escTex(ch2.intro)}
参考文档请见 \\href{${ch1.linkUrl}}{${config.blocks.link.underline ? `\\uline{${escTex(ch1.linkText)}}` : escTex(ch1.linkText)}}。

${buildCaptionTex(ch1.codeCaption, config)}
\\begin{DocCodeBox}
${formatCodeLinesTex(ch1.codeSnippet)}
\\end{DocCodeBox}

${buildCaptionTex(ch1.tableCaption, config)}
${buildTableTex(ch1.tableHeaders, ch1.tableRows, config)}

\\subsection{自定义角色样式实时效果（Custom Roles）}

以下展示了当前主题中定义的所有自定义角色（在 AsciiDoc 中使用 \\texttt{[.role-name]\\#文本\\#}）：

\\begin{itemize}
${rolesShowcaseTex}
\\end{itemize}

\\end{document}
`;
}
