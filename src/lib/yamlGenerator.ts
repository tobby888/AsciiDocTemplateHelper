import type {
  FontVariant,
  RunningSlots,
  SystemFontFamily,
  ThemeConfig,
  TtcExtractionItem,
} from './types';

function hex(color: string): string {
  const cleaned = color.trim().replace(/^#/, '');
  return `'#${cleaned}'`;
}

function quoteYaml(val: string): string {
  const escaped = val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

export function ttcExtractedFileName(variant: FontVariant): string {
  const stem = variant.fileName.replace(/\.[^.]+$/, '');
  return `${stem}-face${variant.faceIndex}.ttf`;
}

function formatVariantSpec(variant: FontVariant | null, fallback: FontVariant | null): string {
  const chosen = variant ?? fallback;
  if (!chosen) return 'GEM_FONTS_DIR/notoserif-regular-subset.ttf';
  if (chosen.isCollection) {
    // Asciidoctor PDF (Prawn/TTFunk) requires standalone .ttf/.otf strings;
    // our preview compiler automatically unpacks .ttc collections into extracted-fonts/
    return quoteYaml(ttcExtractedFileName(chosen));
  }
  return quoteYaml(chosen.fileName);
}

export function collectTtcExtractions(
  config: ThemeConfig,
  systemFonts: SystemFontFamily[]
): TtcExtractionItem[] {
  const seen = new Set<string>();
  const items: TtcExtractionItem[] = [];
  for (const famName of collectUsedFamilies(config)) {
    const info = findFont(systemFonts, famName);
    if (!info) continue;
    const variants = [info.normal, info.bold, info.italic, info.boldItalic];
    for (const v of variants) {
      if (!v || !v.isCollection) continue;
      const outName = ttcExtractedFileName(v);
      if (seen.has(outName)) continue;
      seen.add(outName);
      items.push({
        sourcePath: v.fullPath,
        faceIndex: v.faceIndex,
        outputFileName: outName,
      });
    }
  }
  return items;
}

function findFont(fonts: SystemFontFamily[], familyName: string): SystemFontFamily | undefined {
  const target = familyName.trim().toLowerCase();
  return fonts.find((f) => f.family.toLowerCase() === target);
}

export function sanitizeRoleName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'custom-role';
}

export function collectUsedFamilies(config: ThemeConfig): string[] {
  const names = new Set<string>();
  if (config.fonts.baseFamily) names.add(config.fonts.baseFamily);
  if (!config.fonts.headingFollowBase && config.fonts.headingFamily) {
    names.add(config.fonts.headingFamily);
  }
  if (config.fonts.monoFamily) names.add(config.fonts.monoFamily);
  for (const fb of config.fonts.fallbackFamilies) {
    if (fb.trim()) names.add(fb.trim());
  }
  for (const role of config.roles) {
    if (role.fontFamily.trim()) names.add(role.fontFamily.trim());
  }
  return Array.from(names);
}

export function computeFontsDir(config: ThemeConfig, systemFonts: SystemFontFamily[]): string {
  if (config.fonts.fontsDirMode === 'custom' && config.fonts.customFontsDir.trim()) {
    const custom = config.fonts.customFontsDir.trim();
    return config.fonts.includeGemFontsDir && !custom.includes('GEM_FONTS_DIR')
      ? `${custom};GEM_FONTS_DIR`
      : custom;
  }

  const dirs = new Set<string>();
  const used = collectUsedFamilies(config);
  for (const famName of used) {
    const found = findFont(systemFonts, famName);
    if (found) {
      for (const d of found.fontDirs) {
        if (d) dirs.add(d);
      }
    }
  }
  if (dirs.size === 0) {
    dirs.add('C:\\Windows\\Fonts');
  }
  const list = Array.from(dirs);
  if (config.fonts.includeGemFontsDir) {
    list.push('GEM_FONTS_DIR');
  }
  return list.join(';');
}

function formatSlotContent(items: string[]): string | null {
  const joined = items.map((s) => s.trim()).filter(Boolean).join('  ');
  return joined ? quoteYaml(joined) : null;
}

function emitRunningSection(
  lines: string[],
  name: 'header' | 'footer',
  section: {
    enabled: boolean;
    height: number;
    fontSize: number;
    fontColor: string;
    borderColor: string;
    borderWidth: number;
    slots: RunningSlots;
  },
  baseFontFamily: string
) {
  lines.push(`${name}:`);
  if (!section.enabled) {
    lines.push(`  height: 0`);
    lines.push(`  recto:`);
    lines.push(`    left:`);
    lines.push(`      content: ''`);
    lines.push(`    center:`);
    lines.push(`      content: ''`);
    lines.push(`    right:`);
    lines.push(`      content: ''`);
    lines.push(`  verso:`);
    lines.push(`    left:`);
    lines.push(`      content: ''`);
    lines.push(`    center:`);
    lines.push(`      content: ''`);
    lines.push(`    right:`);
    lines.push(`      content: ''`);
    return;
  }

  lines.push(`  height: ${section.height}mm`);
  lines.push(`  font_family: ${quoteYaml(baseFontFamily)}`);
  lines.push(`  font_size: ${section.fontSize}`);
  lines.push(`  font_color: ${hex(section.fontColor)}`);
  lines.push(`  border_color: ${hex(section.borderColor)}`);
  lines.push(`  border_width: ${section.borderWidth}`);
  lines.push(`  vertical_align: middle`);

  const left = formatSlotContent(section.slots.left);
  const center = formatSlotContent(section.slots.center);
  const right = formatSlotContent(section.slots.right);

  for (const side of ['recto', 'verso'] as const) {
    lines.push(`  ${side}:`);
    lines.push(`    left:`);
    lines.push(`      content: ${left ?? "''"}`);
    lines.push(`    center:`);
    lines.push(`      content: ${center ?? "''"}`);
    lines.push(`    right:`);
    lines.push(`      content: ${right ?? "''"}`);
  }
}

export function generateThemeYaml(config: ThemeConfig, systemFonts: SystemFontFamily[]): string {
  const lines: string[] = [];
  const usedFamilies = collectUsedFamilies(config);
  const headingFamily = config.fonts.headingFollowBase
    ? config.fonts.baseFamily
    : config.fonts.headingFamily || config.fonts.baseFamily;

  lines.push(`# ==============================================================================`);
  lines.push(`# AsciiDoc PDF Theme: ${config.meta.themeName}`);
  lines.push(`# Generated by AsciiDoc Theme Studio (${config.meta.version})`);
  lines.push(`# Usage: asciidoctor-pdf -a pdf-theme=${config.meta.themeName}-theme.yml -a pdf-fontsdir="${computeFontsDir(config, systemFonts)}" ${config.meta.docFilename}`);
  lines.push(`# ==============================================================================`);
  lines.push(`extends: default`);
  lines.push(``);

  // 1. Font Catalog & Fallbacks (CJK Adaptation)
  lines.push(`font:`);
  lines.push(`  catalog:`);
  lines.push(`    merge: true`);
  for (const famName of usedFamilies) {
    const info = findFont(systemFonts, famName);
    lines.push(`    ${quoteYaml(famName)}:`);
    if (info) {
      const normal = info.normal;
      lines.push(`      normal: ${formatVariantSpec(normal, normal)}`);
      lines.push(`      bold: ${formatVariantSpec(info.bold, normal)}`);
      lines.push(`      italic: ${formatVariantSpec(info.italic, normal)}`);
      lines.push(`      bold_italic: ${formatVariantSpec(info.boldItalic ?? info.bold ?? info.italic, normal)}`);
    } else {
      lines.push(`      normal: ${quoteYaml(`${famName}.ttf`)}`);
      lines.push(`      bold: ${quoteYaml(`${famName}.ttf`)}`);
      lines.push(`      italic: ${quoteYaml(`${famName}.ttf`)}`);
      lines.push(`      bold_italic: ${quoteYaml(`${famName}.ttf`)}`);
    }
  }
  if (config.fonts.fallbackFamilies.length > 0) {
    lines.push(`  fallbacks:`);
    for (const fb of config.fonts.fallbackFamilies) {
      if (fb.trim()) {
        lines.push(`    - ${quoteYaml(fb.trim())}`);
      }
    }
  }
  lines.push(``);

  // 2. Page Layout
  const u = config.page.marginUnit;
  const pageSizeValue =
    config.page.size === 'Custom'
      ? `[${config.page.customWidth}mm, ${config.page.customHeight}mm]`
      : config.page.size;
  lines.push(`page:`);
  lines.push(`  size: ${pageSizeValue}`);
  lines.push(`  layout: ${config.page.orientation}`);
  lines.push(
    `  margin: [${config.page.marginTop}${u}, ${config.page.marginRight}${u}, ${config.page.marginBottom}${u}, ${config.page.marginLeft}${u}]`
  );
  lines.push(`  background_color: ${hex(config.page.backgroundColor)}`);
  lines.push(``);

  // 3. Base Typography & CJK Prose
  lines.push(`base:`);
  lines.push(`  font_family: ${quoteYaml(config.fonts.baseFamily)}`);
  lines.push(`  font_size: ${config.base.fontSize}`);
  lines.push(`  line_height_length: ${Number((config.base.fontSize * config.base.lineHeight).toFixed(2))}`);
  lines.push(`  line_height: ${config.base.lineHeight}`);
  lines.push(`  font_color: ${hex(config.base.fontColor)}`);
  lines.push(`  align: ${config.base.textAlign}`);
  lines.push(`  border_color: ${hex(config.blocks.table.borderColor)}`);
  lines.push(``);

  lines.push(`prose:`);
  lines.push(`  margin_bottom: ${config.base.paragraphSpacing}`);
  if (config.base.textIndent > 0) {
    const indentPt = Number((config.base.fontSize * config.base.textIndent).toFixed(1));
    lines.push(`  text_indent: ${indentPt}`);
  }
  lines.push(``);

  // 4. Title Page
  lines.push(`title_page:`);
  if (!config.titlePage.enabled) {
    lines.push(`  # Title page disabled in studio`);
    lines.push(`  align: ${config.titlePage.align}`);
  } else {
    const titleOrderIdx = Math.max(0, config.titlePage.blockOrder.indexOf('title'));
    const computedTopPct = Math.min(55, 18 + titleOrderIdx * 5);
    lines.push(`  # Cover block order: ${config.titlePage.blockOrder.join(' -> ')}`);
    lines.push(`  align: ${config.titlePage.align}`);
    lines.push(`  background_color: ${hex(config.titlePage.backgroundColor)}`);
    lines.push(`  title:`);
    lines.push(`    top: ${computedTopPct}%`);
    lines.push(`    font_family: ${quoteYaml(headingFamily)}`);
    lines.push(`    font_size: ${config.titlePage.titleFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.titleColor)}`);
    lines.push(`    font_style: ${config.titlePage.titleBold ? 'bold' : 'normal'}`);
    lines.push(`    line_height: 1.25`);
    lines.push(`  subtitle:`);
    lines.push(`    font_family: ${quoteYaml(headingFamily)}`);
    lines.push(`    font_size: ${config.titlePage.subtitleFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.subtitleColor)}`);
    lines.push(`    margin_top: 10`);
    lines.push(`  authors:`);
    lines.push(`    font_size: ${config.titlePage.authorsFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.authorsColor)}`);
    lines.push(`    margin_top: 24`);
    lines.push(`  revision:`);
    lines.push(`    font_size: ${config.titlePage.revisionFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.revisionColor)}`);
    lines.push(`    margin_top: 8`);
  }
  lines.push(``);

  lines.push(`thematic_break:`);
  lines.push(`  border_color: ${hex(config.titlePage.accentColor)}`);
  lines.push(`  border_width: 1.5`);
  lines.push(`  border_style: solid`);
  lines.push(`  margin_top: 12`);
  lines.push(`  margin_bottom: 14`);
  lines.push(``);

  // 5. Headings
  lines.push(`heading:`);
  lines.push(`  font_family: ${quoteYaml(headingFamily)}`);
  lines.push(`  font_color: ${hex(config.headings.fontColor)}`);
  lines.push(`  font_style: ${config.headings.fontWeight}`);
  lines.push(`  line_height: ${config.headings.lineHeight}`);
  lines.push(`  margin_top: ${config.headings.marginTop}`);
  lines.push(`  margin_bottom: ${config.headings.marginBottom}`);
  lines.push(`  h1_font_size: ${config.headings.h1Size}`);
  lines.push(`  h1_font_color: ${hex(config.headings.h1Color)}`);
  lines.push(`  h2_font_size: ${config.headings.h2Size}`);
  lines.push(`  h2_font_color: ${hex(config.headings.h2Color)}`);
  if (config.headings.borderBottom) {
    lines.push(`  h2_border_bottom_color: ${hex(config.headings.borderBottomColor)}`);
    lines.push(`  h2_border_bottom_width: 0.75`);
    lines.push(`  h2_padding_bottom: 4`);
  }
  lines.push(`  h3_font_size: ${config.headings.h3Size}`);
  lines.push(`  h4_font_size: ${config.headings.h4Size}`);
  lines.push(`  h5_font_size: ${config.headings.h5Size}`);
  lines.push(`  h6_font_size: ${config.headings.h6Size}`);
  lines.push(``);

  // 6. TOC
  lines.push(`toc:`);
  lines.push(`  font_family: ${quoteYaml(config.fonts.baseFamily)}`);
  lines.push(`  indent: ${config.document.tocIndent}`);
  lines.push(`  line_height: 1.55`);
  lines.push(`  dot_leader:`);
  if (config.document.tocDotLeader) {
    lines.push(`    content: '. '`);
    lines.push(`    font_color: ${hex(config.document.tocDotColor)}`);
  } else {
    lines.push(`    content: ''`);
  }
  lines.push(``);

  // 7. Running Header & Footer
  lines.push(`running_content:`);
  lines.push(`  start_at: ${config.titlePage.enabled ? 2 : 1}`);
  lines.push(``);
  emitRunningSection(lines, 'header', config.header, config.fonts.baseFamily);
  lines.push(``);
  emitRunningSection(lines, 'footer', config.footer, config.fonts.baseFamily);
  lines.push(``);

  // 8. Code, Table, Blockquote, Admonition, Link, Caption
  lines.push(`codespan:`);
  lines.push(`  font_family: ${quoteYaml(config.fonts.monoFamily)}`);
  lines.push(`  font_size: ${Number((config.blocks.code.fontSize / config.base.fontSize).toFixed(2))}em`);
  lines.push(`  font_color: ${hex(config.blocks.code.fontColor)}`);
  lines.push(`  background_color: ${hex(config.blocks.code.backgroundColor)}`);
  lines.push(`  border_radius: 2`);
  lines.push(`  padding: [1, 3]`);
  lines.push(``);

  lines.push(`code:`);
  lines.push(`  font_family: ${quoteYaml(config.fonts.monoFamily)}`);
  lines.push(`  font_size: ${config.blocks.code.fontSize}`);
  lines.push(`  font_color: ${hex(config.blocks.code.fontColor)}`);
  lines.push(`  background_color: ${hex(config.blocks.code.backgroundColor)}`);
  lines.push(`  border_color: ${hex(config.blocks.code.borderColor)}`);
  lines.push(`  border_width: 0.75`);
  lines.push(`  border_radius: ${config.blocks.code.borderRadius}`);
  lines.push(`  padding: ${config.blocks.code.padding}`);
  lines.push(`  line_height: 1.45`);
  lines.push(``);

  lines.push(`table:`);
  lines.push(`  background_color: ${hex(config.page.backgroundColor)}`);
  lines.push(`  border_color: ${hex(config.blocks.table.borderColor)}`);
  lines.push(`  border_width: 0.5`);
  lines.push(`  cell_padding: ${config.blocks.table.cellPadding}`);
  lines.push(`  head:`);
  lines.push(`    background_color: ${hex(config.blocks.table.headBgColor)}`);
  lines.push(`    font_color: ${hex(config.blocks.table.headFontColor)}`);
  lines.push(`    font_style: bold`);
  lines.push(`  body:`);
  lines.push(`    stripe_background_color: ${hex(config.blocks.table.stripeBgColor)}`);
  lines.push(``);

  lines.push(`blockquote:`);
  lines.push(`  font_color: ${hex(config.blocks.blockquote.fontColor)}`);
  lines.push(`  background_color: ${hex(config.blocks.blockquote.backgroundColor)}`);
  lines.push(`  border_color: ${hex(config.blocks.blockquote.borderColor)}`);
  lines.push(`  border_width: ${config.blocks.blockquote.borderWidth}`);
  lines.push(`  padding: [8, 12, 8, 14]`);
  lines.push(`  cite_font_color: ${hex(config.blocks.blockquote.citeColor)}`);
  lines.push(`  cite_font_size: 0.9em`);
  lines.push(``);

  lines.push(`admonition:`);
  lines.push(`  border_color: ${hex(config.blocks.admonition.borderColor)}`);
  lines.push(`  border_width: 2`);
  lines.push(`  background_color: ${hex(config.blocks.admonition.backgroundColor)}`);
  lines.push(`  padding: [8, 12]`);
  lines.push(`  label:`);
  lines.push(`    font_style: ${config.blocks.admonition.labelWeight}`);
  lines.push(`    font_color: ${hex(config.blocks.admonition.borderColor)}`);
  lines.push(``);

  lines.push(`link:`);
  lines.push(`  font_color: ${hex(config.blocks.link.fontColor)}`);
  lines.push(`  text_decoration: ${config.blocks.link.underline ? 'underline' : 'none'}`);
  lines.push(``);

  lines.push(`caption:`);
  lines.push(`  align: ${config.blocks.caption.align}`);
  lines.push(`  font_color: ${hex(config.blocks.caption.fontColor)}`);
  lines.push(`  font_style: ${config.blocks.caption.italic ? 'italic' : 'normal'}`);
  lines.push(`  margin_inside: 4`);
  lines.push(``);

  // 9. Cover Layout Roles & Custom Roles
  lines.push(`role:`);
  if (config.titlePage.enabled) {
    lines.push(`  cover-spacer:`);
    lines.push(`    font_size: 48`);
    lines.push(`    font_color: ${hex(config.page.backgroundColor)}`);
    lines.push(`  cover-accent-bar:`);
    lines.push(`    font_size: 4`);
    lines.push(`    font_color: ${hex(config.titlePage.accentColor)}`);
    lines.push(`    background_color: ${hex(config.titlePage.accentColor)}`);
    lines.push(`    border_radius: 2`);
    lines.push(`    padding: [1, 36]`);
    lines.push(`  cover-badge:`);
    lines.push(`    font_family: ${quoteYaml(headingFamily)}`);
    lines.push(`    font_size: 9`);
    lines.push(`    font_color: ${hex(config.titlePage.accentColor)}`);
    lines.push(`    font_style: bold`);
    lines.push(`    border_color: ${hex(config.titlePage.accentColor)}`);
    lines.push(`    border_width: 1`);
    lines.push(`    border_radius: 8`);
    lines.push(`    padding: [2, 8]`);
    lines.push(`  cover-title:`);
    lines.push(`    font_family: ${quoteYaml(headingFamily)}`);
    lines.push(`    font_size: ${config.titlePage.titleFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.titleColor)}`);
    lines.push(`    font_style: ${config.titlePage.titleBold ? 'bold' : 'normal'}`);
    lines.push(`    line_height: 1.25`);
    lines.push(`    text_align: ${config.titlePage.align}`);
    lines.push(`  cover-subtitle:`);
    lines.push(`    font_family: ${quoteYaml(headingFamily)}`);
    lines.push(`    font_size: ${config.titlePage.subtitleFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.subtitleColor)}`);
    lines.push(`    line_height: 1.4`);
    lines.push(`    text_align: ${config.titlePage.align}`);
    lines.push(`  cover-authors:`);
    lines.push(`    font_family: ${quoteYaml(config.fonts.baseFamily)}`);
    lines.push(`    font_size: ${config.titlePage.authorsFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.authorsColor)}`);
    lines.push(`    font_style: bold`);
    lines.push(`    text_align: ${config.titlePage.align}`);
    lines.push(`  cover-revision:`);
    lines.push(`    font_family: ${quoteYaml(config.fonts.baseFamily)}`);
    lines.push(`    font_size: ${config.titlePage.revisionFontSize}`);
    lines.push(`    font_color: ${hex(config.titlePage.revisionColor)}`);
    lines.push(`    text_align: ${config.titlePage.align}`);
  }
  for (const role of config.roles) {
    const safeName = sanitizeRoleName(role.name);
    lines.push(`  ${safeName}:`);
    if (role.fontFamily.trim()) {
      lines.push(`    font_family: ${quoteYaml(role.fontFamily.trim())}`);
    }
    lines.push(`    font_color: ${hex(role.fontColor)}`);
    if (role.fontSize.trim()) {
      lines.push(`    font_size: ${role.fontSize.trim()}`);
    }
    const styleToken =
      role.fontWeight === 'bold' && role.fontStyle === 'italic'
        ? 'bold_italic'
        : role.fontWeight === 'bold'
          ? 'bold'
          : role.fontStyle === 'italic'
            ? 'italic'
            : 'normal';
    lines.push(`    font_style: ${styleToken}`);
    if (role.textDecoration !== 'none') {
      lines.push(`    text_decoration: ${role.textDecoration}`);
    }
    if (role.useBackground) {
      lines.push(`    background_color: ${hex(role.backgroundColor)}`);
    }
    if (role.useBorder) {
      lines.push(`    border_color: ${hex(role.borderColor)}`);
      lines.push(`    border_width: ${role.borderWidth}`);
    }
    if (role.useBackground || role.useBorder) {
      lines.push(`    border_radius: ${role.borderRadius}`);
      lines.push(`    padding: [${role.paddingV}, ${role.paddingH}]`);
    }
  }
  lines.push(``);

  return lines.join('\n');
}
