<script lang="ts">
  import type { SampleDocument } from '../lib/sampleContent';
  import type { CustomRole, SampleStyle, SystemFontFamily, ThemeConfig } from '../lib/types';
  import { sanitizeRoleName } from '../lib/yamlGenerator';

  interface Props {
    config: ThemeConfig;
    sample: SampleDocument;
    sampleStyle: SampleStyle;
    systemFonts: SystemFontFamily[];
    onStyleChange: (style: SampleStyle) => void;
    onRandomize: () => void;
  }

  let { config, sample, sampleStyle, systemFonts, onStyleChange, onRandomize }: Props = $props();

  let zoom = $state(0.86);

  function fontCss(family: string, fallback = 'sans-serif'): string {
    const found = systemFonts.find((f) => f.family.toLowerCase() === family.toLowerCase());
    if (found) return `${found.cssFamily}, ${fallback}`;
    return `"${family}", ${fallback}`;
  }

  const baseFontStack = $derived.by(() => {
    const fbs = config.fonts.fallbackFamilies.map((f) => `"${f}"`).join(', ');
    return `${fontCss(config.fonts.baseFamily)}${fbs ? `, ${fbs}` : ''}, sans-serif`;
  });

  const headingFontStack = $derived.by(() => {
    const fam = config.fonts.headingFollowBase
      ? config.fonts.baseFamily
      : config.fonts.headingFamily || config.fonts.baseFamily;
    return `${fontCss(fam)}, ${baseFontStack}`;
  });

  const monoFontStack = $derived(`${fontCss(config.fonts.monoFamily, 'monospace')}, monospace`);

  // Paper dimensions in mm
  const paperDimsMm = $derived.by(() => {
    const map: Record<string, [number, number]> = {
      A4: [210, 297],
      A5: [148, 210],
      B5: [176, 250],
      Letter: [215.9, 279.4],
      Legal: [215.9, 355.6],
      Executive: [184.15, 266.7],
      Custom: [config.page.customWidth || 210, config.page.customHeight || 297],
    };
    const [w, h] = map[config.page.size] ?? [210, 297];
    return config.page.orientation === 'landscape' ? { w: h, h: w } : { w, h };
  });

  // Convert mm to CSS px at ~3.3px/mm for crisp preview
  const pxPerMm = 3.25;
  const pageWidthPx = $derived(Math.round(paperDimsMm.w * pxPerMm));
  const pageMinHeightPx = $derived(Math.round(paperDimsMm.h * pxPerMm));

  function marginToPx(val: number): number {
    if (config.page.marginUnit === 'in') return Math.round(val * 25.4 * pxPerMm);
    if (config.page.marginUnit === 'pt') return Math.round(val * 0.3527 * pxPerMm);
    return Math.round(val * pxPerMm);
  }

  const padTop = $derived(marginToPx(config.page.marginTop));
  const padRight = $derived(marginToPx(config.page.marginRight));
  const padBottom = $derived(marginToPx(config.page.marginBottom));
  const padLeft = $derived(marginToPx(config.page.marginLeft));

  const totalPages = $derived((config.titlePage.enabled ? 1 : 0) + 2);

  function formatSectNum(levels: number[]): string {
    if (!config.document.sectnums) return '';
    if (levels.length > config.document.sectnumlevels) return '';
    if (levels.length === 1) {
      if (config.document.sectnumPrefix === 'chapter') return `第 ${levels[0]} 章 `;
      if (config.document.sectnumPrefix === 'bracket') return `[${levels[0]}] `;
      return `${levels[0]}. `;
    }
    return `${levels.join('.')}. `;
  }

  function resolveTokens(items: string[], sectionTitle: string, pageNum: number): string {
    return items
      .join('  ')
      .replace(/\{document-title\}/g, sample.title)
      .replace(/\{section-or-chapter-title\}/g, sectionTitle)
      .replace(/\{page-number\}/g, String(pageNum))
      .replace(/\{page-count\}/g, String(totalPages))
      .replace(/\{author\}/g, config.meta.author || sample.author)
      .replace(/\{revnumber\}/g, config.meta.version || sample.revnumber)
      .replace(/\{revdate\}/g, sample.revdate);
  }

  function roleInlineStyle(role: CustomRole): string {
    const f = role.fontFamily ? `${fontCss(role.fontFamily)}, ${baseFontStack}` : baseFontStack;
    const bg = role.useBackground ? role.backgroundColor : 'transparent';
    const border = role.useBorder ? `${role.borderWidth}px solid ${role.borderColor}` : 'none';
    const pad = role.useBackground || role.useBorder ? `${role.paddingV}px ${role.paddingH}px` : '0';
    return [
      `font-family: ${f}`,
      `color: ${role.fontColor}`,
      `background-color: ${bg}`,
      `font-size: ${role.fontSize || '1em'}`,
      `font-weight: ${role.fontWeight}`,
      `font-style: ${role.fontStyle}`,
      `text-decoration: ${role.textDecoration}`,
      `border: ${border}`,
      `border-radius: ${role.borderRadius}px`,
      `padding: ${pad}`,
      `display: inline`,
    ].join('; ');
  }

  function scrollToPage(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const ch1 = $derived(sample.chapters[0]);
  const ch2 = $derived(sample.chapters[1] ?? sample.chapters[0]);
</script>

<div class="preview-toolbar">
  <div class="toolbar-left">
    <select
      aria-label="选择示例文案风格"
      value={sampleStyle}
      onchange={(e) => onStyleChange(e.currentTarget.value as SampleStyle)}
    >
      <option value="zh-tech">📘 中文技术手册样例</option>
      <option value="zh-academic">🎓 中文学术论文样例</option>
      <option value="zh-en-mixed">🌐 中英混排开发指南</option>
      <option value="en-classic">📄 English Technical Doc</option>
    </select>

    <button type="button" class="btn btn-sm" onclick={onRandomize} title="随机切换标题、作者与版本号">
      🎲 随机换一批文本
    </button>
  </div>

  <div class="toolbar-center">
    {#if config.titlePage.enabled}
      <button type="button" class="jump-pill" onclick={() => scrollToPage('preview-page-cover')}>
        封面
      </button>
    {/if}
    <button type="button" class="jump-pill" onclick={() => scrollToPage('preview-page-body1')}>
      目录与章节
    </button>
    <button type="button" class="jump-pill" onclick={() => scrollToPage('preview-page-body2')}>
      块元素与角色
    </button>
  </div>

  <div class="toolbar-right">
    <button
      type="button"
      class="btn btn-xs"
      onclick={() => (zoom = Math.max(0.5, Number((zoom - 0.1).toFixed(2))))}
    >
      −
    </button>
    <span class="zoom-readout">{Math.round(zoom * 100)}%</span>
    <button
      type="button"
      class="btn btn-xs"
      onclick={() => (zoom = Math.min(1.35, Number((zoom + 0.1).toFixed(2))))}
    >
      +
    </button>
    <button type="button" class="btn btn-xs" onclick={() => (zoom = 0.86)}>重置</button>
  </div>
</div>

<div class="preview-stage">
  <div
    class="pages-wrapper"
    style:transform={`scale(${zoom})`}
    style:transform-origin="top center"
    style:width={`${pageWidthPx}px`}
  >
    <!-- PAGE 1: TITLE PAGE -->
    {#if config.titlePage.enabled}
      <section
        id="preview-page-cover"
        class="paper-sheet cover-sheet"
        style:width={`${pageWidthPx}px`}
        style:min-height={`${pageMinHeightPx}px`}
        style:background-color={config.titlePage.backgroundColor}
        style:padding={`${padTop}px ${padRight}px ${padBottom}px ${padLeft}px`}
        style:font-family={baseFontStack}
        style:text-align={config.titlePage.align}
      >
        <div class="cover-inner" class:align-center={config.titlePage.align === 'center'} class:align-right={config.titlePage.align === 'right'}>
          {#each config.titlePage.blockOrder as blockId (blockId)}
            {#if blockId === 'accent-bar'}
              <div
                class="cover-accent-bar"
                style:background-color={config.titlePage.accentColor}
              ></div>
            {:else if blockId === 'badge'}
              {#if config.titlePage.badgeText.trim()}
                <div
                  class="cover-badge"
                  style:color={config.titlePage.accentColor}
                  style:border-color={config.titlePage.accentColor}
                >
                  {config.titlePage.badgeText}
                </div>
              {/if}
            {:else if blockId === 'title'}
              <h1
                class="cover-title"
                style:font-family={headingFontStack}
                style:font-size={`${config.titlePage.titleFontSize}pt`}
                style:color={config.titlePage.titleColor}
                style:font-weight={config.titlePage.titleBold ? '700' : '400'}
              >
                {sample.title}
              </h1>
            {:else if blockId === 'subtitle'}
              <p
                class="cover-subtitle"
                style:font-family={headingFontStack}
                style:font-size={`${config.titlePage.subtitleFontSize}pt`}
                style:color={config.titlePage.subtitleColor}
              >
                {sample.subtitle}
              </p>
            {:else if blockId === 'divider'}
              <div
                class="cover-divider"
                style:background-color={config.titlePage.accentColor}
              ></div>
            {:else if blockId === 'authors'}
              <div
                class="cover-authors"
                style:font-size={`${config.titlePage.authorsFontSize}pt`}
                style:color={config.titlePage.authorsColor}
              >
                {config.meta.author || sample.author}
              </div>
            {:else if blockId === 'revision'}
              <div
                class="cover-revision"
                style:font-size={`${config.titlePage.revisionFontSize}pt`}
                style:color={config.titlePage.revisionColor}
              >
                {config.meta.version || sample.revnumber} · {sample.revdate}
              </div>
            {/if}
          {/each}
        </div>
        <div class="sheet-corner-tag">封面 · {config.page.size} ({config.page.orientation})</div>
      </section>
    {/if}

    <!-- PAGE 2: TOC + CHAPTER 1 -->
    <section
      id="preview-page-body1"
      class="paper-sheet body-sheet"
      style:width={`${pageWidthPx}px`}
      style:min-height={`${pageMinHeightPx}px`}
      style:background-color={config.page.backgroundColor}
      style:padding={`${Math.max(24, padTop - 22)}px ${padRight}px ${Math.max(24, padBottom - 22)}px ${padLeft}px`}
      style:font-family={baseFontStack}
      style:font-size={`${config.base.fontSize}pt`}
      style:line-height={config.base.lineHeight}
      style:color={config.base.fontColor}
    >
      {#if config.header.enabled}
        <header
          class="running-header"
          style:font-size={`${config.header.fontSize}pt`}
          style:color={config.header.fontColor}
          style:border-bottom={`${config.header.borderWidth}px solid ${config.header.borderColor}`}
        >
          <span class="rh-left">{resolveTokens(config.header.slots.left, ch1.h1Title, config.titlePage.enabled ? 2 : 1)}</span>
          <span class="rh-center">{resolveTokens(config.header.slots.center, ch1.h1Title, config.titlePage.enabled ? 2 : 1)}</span>
          <span class="rh-right">{resolveTokens(config.header.slots.right, ch1.h1Title, config.titlePage.enabled ? 2 : 1)}</span>
        </header>
      {/if}

      <div class="sheet-content">
        {#if config.document.toc}
          <div class="toc-block">
            <div
              class="toc-title"
              style:font-family={headingFontStack}
              style:color={config.headings.h1Color}
              style:font-size={`${Math.max(13, config.headings.h2Size - 1)}pt`}
            >
              {config.document.tocTitle}
            </div>
            <div class="toc-entries">
              <div class="toc-row">
                <span class="toc-label"><strong>{formatSectNum([1])}{ch1.h1Title}</strong></span>
                {#if config.document.tocDotLeader}
                  <span class="toc-dots" style:border-bottom-color={config.document.tocDotColor}></span>
                {/if}
                <span class="toc-pg">{config.titlePage.enabled ? 2 : 1}</span>
              </div>
              {#if config.document.tocLevels >= 2}
                <div class="toc-row" style:padding-left={`${config.document.tocIndent}pt`}>
                  <span class="toc-label">{formatSectNum([1, 1])}{ch1.h2Title}</span>
                  {#if config.document.tocDotLeader}
                    <span class="toc-dots" style:border-bottom-color={config.document.tocDotColor}></span>
                  {/if}
                  <span class="toc-pg">{config.titlePage.enabled ? 2 : 1}</span>
                </div>
              {/if}
              {#if config.document.tocLevels >= 3}
                <div class="toc-row" style:padding-left={`${config.document.tocIndent * 2}pt`}>
                  <span class="toc-label">{formatSectNum([1, 1, 1])}{ch1.h3Title}</span>
                  {#if config.document.tocDotLeader}
                    <span class="toc-dots" style:border-bottom-color={config.document.tocDotColor}></span>
                  {/if}
                  <span class="toc-pg">{config.titlePage.enabled ? 2 : 1}</span>
                </div>
              {/if}
              <div class="toc-row">
                <span class="toc-label"><strong>{formatSectNum([2])}{ch2.h1Title}</strong></span>
                {#if config.document.tocDotLeader}
                  <span class="toc-dots" style:border-bottom-color={config.document.tocDotColor}></span>
                {/if}
                <span class="toc-pg">{config.titlePage.enabled ? 3 : 2}</span>
              </div>
            </div>
          </div>
        {/if}

        <!-- H1 -->
        <h1
          class="doc-h1"
          style:font-family={headingFontStack}
          style:font-size={`${config.headings.h1Size}pt`}
          style:color={config.headings.h1Color}
          style:font-weight={config.headings.fontWeight}
          style:line-height={config.headings.lineHeight}
          style:margin-top={`${config.headings.marginTop}pt`}
          style:margin-bottom={`${config.headings.marginBottom}pt`}
        >
          {formatSectNum([1])}{ch1.h1Title}
        </h1>

        <p
          class="doc-p"
          style:text-align={config.base.textAlign}
          style:text-indent={`${config.base.textIndent}em`}
          style:margin-bottom={`${config.base.paragraphSpacing}pt`}
        >
          {ch1.intro}
          {#if config.roles[0]}
            例如，在正文中可直接穿插
            <span style={roleInlineStyle(config.roles[0])}>{config.roles[0].sampleText}</span>
            {#if config.roles[1]}
              以及 <span style={roleInlineStyle(config.roles[1])}>{config.roles[1].sampleText}</span>
            {/if}
            以突出视觉焦点。
          {/if}
        </p>

        <!-- H2 -->
        <h2
          class="doc-h2"
          style:font-family={headingFontStack}
          style:font-size={`${config.headings.h2Size}pt`}
          style:color={config.headings.h2Color}
          style:font-weight={config.headings.fontWeight}
          style:line-height={config.headings.lineHeight}
          style:border-bottom={config.headings.borderBottom ? `1px solid ${config.headings.borderBottomColor}` : 'none'}
          style:padding-bottom={config.headings.borderBottom ? '4pt' : '0'}
          style:margin-top={`${config.headings.marginTop}pt`}
          style:margin-bottom={`${config.headings.marginBottom}pt`}
        >
          {formatSectNum([1, 1])}{ch1.h2Title}
        </h2>

        {#each ch1.bodyParagraphs as para}
          <p
            class="doc-p"
            style:text-align={config.base.textAlign}
            style:text-indent={`${config.base.textIndent}em`}
            style:margin-bottom={`${config.base.paragraphSpacing}pt`}
          >
            {para}
          </p>
        {/each}

        <ul class="doc-list">
          {#each ch1.bullets as b}
            <li>{b}</li>
          {/each}
        </ul>

        <!-- H3 & H4 -->
        <h3
          class="doc-h3"
          style:font-family={headingFontStack}
          style:font-size={`${config.headings.h3Size}pt`}
          style:color={config.headings.fontColor}
          style:font-weight={config.headings.fontWeight}
          style:margin-top={`${Math.round(config.headings.marginTop * 0.8)}pt`}
          style:margin-bottom={`${Math.round(config.headings.marginBottom * 0.7)}pt`}
        >
          {formatSectNum([1, 1, 1])}{ch1.h3Title}
        </h3>
        <p
          class="doc-p"
          style:text-align={config.base.textAlign}
          style:text-indent={`${config.base.textIndent}em`}
          style:margin-bottom={`${config.base.paragraphSpacing}pt`}
        >
          {ch1.h3Paragraph}
        </p>

        <h4
          class="doc-h4"
          style:font-family={headingFontStack}
          style:font-size={`${config.headings.h4Size}pt`}
          style:color={config.headings.fontColor}
          style:font-weight={config.headings.fontWeight}
        >
          {formatSectNum([1, 1, 1, 1])}{ch1.h4Title}
        </h4>
        <p
          class="doc-p"
          style:text-align={config.base.textAlign}
          style:text-indent={`${config.base.textIndent}em`}
          style:margin-bottom={`${config.base.paragraphSpacing}pt`}
        >
          {ch1.h4Paragraph}
        </p>

        <!-- Admonition -->
        <div
          class="doc-admonition"
          style:border-left={`3.5px solid ${config.blocks.admonition.borderColor}`}
          style:background-color={config.blocks.admonition.backgroundColor}
        >
          <div
            class="adm-label"
            style:color={config.blocks.admonition.borderColor}
            style:font-weight={config.blocks.admonition.labelWeight}
          >
            {#if config.blocks.admonition.useIcons}💡 {/if}{ch1.admonitionType} · {ch1.admonitionTitle}
          </div>
          <div class="adm-body">{ch1.admonitionBody}</div>
        </div>

        <!-- Blockquote -->
        <blockquote
          class="doc-quote"
          style:border-left={`${config.blocks.blockquote.borderWidth}px solid ${config.blocks.blockquote.borderColor}`}
          style:background-color={config.blocks.blockquote.backgroundColor}
          style:color={config.blocks.blockquote.fontColor}
        >
          <p class="quote-text">“{ch1.quoteText}”</p>
          <footer class="quote-cite" style:color={config.blocks.blockquote.citeColor}>
            — {ch1.quoteAuthor}
          </footer>
        </blockquote>
      </div>

      {#if config.footer.enabled}
        <footer
          class="running-footer"
          style:font-size={`${config.footer.fontSize}pt`}
          style:color={config.footer.fontColor}
          style:border-top={`${config.footer.borderWidth}px solid ${config.footer.borderColor}`}
        >
          <span class="rh-left">{resolveTokens(config.footer.slots.left, ch1.h1Title, config.titlePage.enabled ? 2 : 1)}</span>
          <span class="rh-center">{resolveTokens(config.footer.slots.center, ch1.h1Title, config.titlePage.enabled ? 2 : 1)}</span>
          <span class="rh-right">{resolveTokens(config.footer.slots.right, ch1.h1Title, config.titlePage.enabled ? 2 : 1)}</span>
        </footer>
      {/if}
    </section>

    <!-- PAGE 3: CODE, TABLE, FIGURE, LINK & CUSTOM ROLES SHOWCASE -->
    <section
      id="preview-page-body2"
      class="paper-sheet body-sheet"
      style:width={`${pageWidthPx}px`}
      style:min-height={`${pageMinHeightPx}px`}
      style:background-color={config.page.backgroundColor}
      style:padding={`${Math.max(24, padTop - 22)}px ${padRight}px ${Math.max(24, padBottom - 22)}px ${padLeft}px`}
      style:font-family={baseFontStack}
      style:font-size={`${config.base.fontSize}pt`}
      style:line-height={config.base.lineHeight}
      style:color={config.base.fontColor}
    >
      {#if config.header.enabled}
        <header
          class="running-header"
          style:font-size={`${config.header.fontSize}pt`}
          style:color={config.header.fontColor}
          style:border-bottom={`${config.header.borderWidth}px solid ${config.header.borderColor}`}
        >
          <span class="rh-left">{resolveTokens(config.header.slots.left, ch2.h1Title, totalPages)}</span>
          <span class="rh-center">{resolveTokens(config.header.slots.center, ch2.h1Title, totalPages)}</span>
          <span class="rh-right">{resolveTokens(config.header.slots.right, ch2.h1Title, totalPages)}</span>
        </header>
      {/if}

      <div class="sheet-content">
        <h1
          class="doc-h1"
          style:font-family={headingFontStack}
          style:font-size={`${config.headings.h1Size}pt`}
          style:color={config.headings.h1Color}
          style:font-weight={config.headings.fontWeight}
          style:line-height={config.headings.lineHeight}
          style:margin-top="6pt"
          style:margin-bottom={`${config.headings.marginBottom}pt`}
        >
          {formatSectNum([2])}{ch2.h1Title}
        </h1>

        <p
          class="doc-p"
          style:text-align={config.base.textAlign}
          style:text-indent={`${config.base.textIndent}em`}
          style:margin-bottom={`${config.base.paragraphSpacing}pt`}
        >
          {ch2.intro}
          参考文档请见
          <a
            href={ch1.linkUrl}
            target="_blank"
            rel="noreferrer"
            style:color={config.blocks.link.fontColor}
            style:text-decoration={config.blocks.link.underline ? 'underline' : 'none'}
          >
            {ch1.linkText}
          </a>。
        </p>

        <!-- Code Block -->
        <div
          class="doc-caption"
          style:text-align={config.blocks.caption.align}
          style:color={config.blocks.caption.fontColor}
          style:font-style={config.blocks.caption.italic ? 'italic' : 'normal'}
        >
          {ch1.codeCaption}
        </div>
        <pre
          class="doc-code"
          style:font-family={monoFontStack}
          style:font-size={`${config.blocks.code.fontSize}pt`}
          style:color={config.blocks.code.fontColor}
          style:background-color={config.blocks.code.backgroundColor}
          style:border={`1px solid ${config.blocks.code.borderColor}`}
          style:border-radius={`${config.blocks.code.borderRadius}px`}
          style:padding={`${config.blocks.code.padding}pt`}
        ><code>{ch1.codeSnippet}</code></pre>

        <!-- Table -->
        <div
          class="doc-caption"
          style:text-align={config.blocks.caption.align}
          style:color={config.blocks.caption.fontColor}
          style:font-style={config.blocks.caption.italic ? 'italic' : 'normal'}
        >
          {ch1.tableCaption}
        </div>
        <table
          class="doc-table"
          class:grid-all={config.blocks.table.grid === 'all'}
          class:grid-rows={config.blocks.table.grid === 'rows'}
          class:grid-cols={config.blocks.table.grid === 'cols'}
          class:grid-none={config.blocks.table.grid === 'none'}
          style:--tbl-border={config.blocks.table.borderColor}
          style:--tbl-pad={`${config.blocks.table.cellPadding}pt`}
        >
          <thead>
            <tr style:background-color={config.blocks.table.headBgColor} style:color={config.blocks.table.headFontColor}>
              {#each ch1.tableHeaders as th}
                <th>{th}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each ch1.tableRows as row, rIdx}
              <tr style:background-color={rIdx % 2 === 1 ? config.blocks.table.stripeBgColor : 'transparent'}>
                {#each row as cell}
                  <td>{cell}</td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>

        <!-- Architecture Diagram Placeholder + Caption -->
        <div class="doc-figure">
          <div class="figure-diagram" style:border-color={config.blocks.table.borderColor}>
            <div class="fig-node" style:border-color={config.titlePage.accentColor} style:color={config.titlePage.accentColor}>
              sample.adoc
            </div>
            <span class="fig-arrow">──▶</span>
            <div class="fig-node fig-accent" style:background={config.titlePage.accentColor}>
              {config.meta.themeName}-theme.yml
            </div>
            <span class="fig-arrow">──▶</span>
            <div class="fig-node" style:border-color={config.headings.h2Color}>
              PDF / XeLaTeX
            </div>
          </div>
          <div
            class="doc-caption"
            style:text-align={config.blocks.caption.align}
            style:color={config.blocks.caption.fontColor}
            style:font-style={config.blocks.caption.italic ? 'italic' : 'normal'}
          >
            {ch1.figureCaption}
          </div>
        </div>

        <!-- Custom Roles Live Showcase -->
        <h2
          class="doc-h2"
          style:font-family={headingFontStack}
          style:font-size={`${config.headings.h2Size}pt`}
          style:color={config.headings.h2Color}
          style:font-weight={config.headings.fontWeight}
          style:border-bottom={config.headings.borderBottom ? `1px solid ${config.headings.borderBottomColor}` : 'none'}
          style:padding-bottom={config.headings.borderBottom ? '4pt' : '0'}
          style:margin-top="14pt"
          style:margin-bottom="8pt"
        >
          {formatSectNum([2, 1])}自定义角色样式实时效果（Custom Roles）
        </h2>

        {#if config.roles.length === 0}
          <p class="doc-p" style="opacity: 0.65;">当前未定义自定义角色，可在左侧「角色」面板中添加。</p>
        {:else}
          <div class="roles-showcase">
            {#each config.roles as role (role.id)}
              {@const safeName = sanitizeRoleName(role.name)}
              <div class="role-demo-row">
                <code class="role-demo-syntax" style:font-family={monoFontStack}>[.{safeName}]#...#</code>
                <div class="role-demo-sample">
                  正文示例：<span style={roleInlineStyle(role)}>{role.sampleText || role.label}</span>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>

      {#if config.footer.enabled}
        <footer
          class="running-footer"
          style:font-size={`${config.footer.fontSize}pt`}
          style:color={config.footer.fontColor}
          style:border-top={`${config.footer.borderWidth}px solid ${config.footer.borderColor}`}
        >
          <span class="rh-left">{resolveTokens(config.footer.slots.left, ch2.h1Title, totalPages)}</span>
          <span class="rh-center">{resolveTokens(config.footer.slots.center, ch2.h1Title, totalPages)}</span>
          <span class="rh-right">{resolveTokens(config.footer.slots.right, ch2.h1Title, totalPages)}</span>
        </footer>
      {/if}
    </section>
  </div>
</div>

<style>
  .preview-toolbar {
    height: 44px;
    background: #ffffff;
    border-bottom: 1px solid var(--border);
    padding: 0 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }

  .toolbar-left,
  .toolbar-center,
  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .toolbar-left select {
    width: auto;
    padding: 4px 8px;
    font-size: 12px;
  }

  .jump-pill {
    border: 1px solid var(--border);
    background: var(--bg-subtle);
    color: var(--text-secondary);
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
  }

  .jump-pill:hover {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--accent-soft);
  }

  .zoom-readout {
    font-family: var(--font-mono);
    font-size: 11.5px;
    font-weight: 700;
    min-width: 40px;
    text-align: center;
    color: var(--text-secondary);
  }

  .preview-stage {
    flex: 1;
    overflow: auto;
    padding: 24px 20px 60px;
    display: flex;
    justify-content: center;
    background:
      radial-gradient(circle at 1px 1px, #cbd5e1 1px, transparent 0) 0 0 / 18px 18px,
      #e2e8f0;
  }

  .pages-wrapper {
    display: flex;
    flex-direction: column;
    gap: 26px;
    align-items: center;
  }

  .paper-sheet {
    box-shadow: var(--shadow-paper);
    border-radius: 2px;
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    transition: background-color 0.2s ease;
  }

  .sheet-corner-tag {
    position: absolute;
    bottom: 10px;
    right: 14px;
    font-size: 9.5px;
    font-family: var(--font-mono);
    color: #94a3b8;
    opacity: 0.7;
  }

  /* Cover Page */
  .cover-sheet {
    justify-content: center;
  }

  .cover-inner {
    display: flex;
    flex-direction: column;
    gap: 14px;
    align-items: flex-start;
  }

  .cover-inner.align-center {
    align-items: center;
  }

  .cover-inner.align-right {
    align-items: flex-end;
  }

  .cover-accent-bar {
    width: 72px;
    height: 6px;
    border-radius: 999px;
  }

  .cover-badge {
    font-size: 9.5pt;
    font-weight: 700;
    letter-spacing: 1.4px;
    padding: 3px 10px;
    border: 1.5px solid;
    border-radius: 999px;
  }

  .cover-title {
    margin: 0;
    line-height: 1.25;
  }

  .cover-subtitle {
    margin: 0;
    line-height: 1.45;
  }

  .cover-divider {
    width: 100%;
    height: 1.5px;
    opacity: 0.35;
    margin: 8px 0;
  }

  .cover-authors {
    font-weight: 600;
  }

  .cover-revision {
    opacity: 0.85;
  }

  /* Running Header & Footer */
  .running-header,
  .running-footer {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    align-items: center;
    padding: 6px 0;
    gap: 8px;
    flex-shrink: 0;
  }

  .running-header {
    margin-bottom: 16px;
  }

  .running-footer {
    margin-top: auto;
    padding-top: 8px;
  }

  .rh-left {
    text-align: left;
  }
  .rh-center {
    text-align: center;
  }
  .rh-right {
    text-align: right;
  }

  .sheet-content {
    flex: 1;
  }

  /* TOC */
  .toc-block {
    margin-bottom: 18px;
    padding-bottom: 12px;
    border-bottom: 1px dashed #e2e8f0;
  }

  .toc-title {
    font-weight: 700;
    margin-bottom: 8px;
  }

  .toc-entries {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.94em;
  }

  .toc-row {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .toc-dots {
    flex: 1;
    border-bottom: 1.5px dotted;
    margin: 0 4px;
    transform: translateY(-3px);
  }

  .toc-pg {
    font-family: var(--font-mono);
    font-size: 0.9em;
    opacity: 0.75;
  }

  /* Headings & Body */
  .doc-h1,
  .doc-h2,
  .doc-h3,
  .doc-h4 {
    margin: 0;
  }

  .doc-h4 {
    margin-top: 10pt;
    margin-bottom: 4pt;
  }

  .doc-p {
    margin-top: 0;
  }

  .doc-list {
    margin: 6pt 0 10pt;
    padding-left: 18pt;
  }

  .doc-list li {
    margin-bottom: 3pt;
  }

  /* Admonition & Quote */
  .doc-admonition {
    padding: 8pt 11pt;
    border-radius: 4px;
    margin: 10pt 0;
  }

  .adm-label {
    font-size: 0.92em;
    margin-bottom: 3pt;
  }

  .adm-body {
    font-size: 0.95em;
  }

  .doc-quote {
    margin: 10pt 0;
    padding: 8pt 12pt;
    border-radius: 0 4px 4px 0;
  }

  .quote-text {
    margin: 0 0 4pt;
  }

  .quote-cite {
    font-size: 0.88em;
    text-align: right;
  }

  /* Code, Table, Figure */
  .doc-caption {
    font-size: 0.88em;
    margin: 8pt 0 4pt;
  }

  .doc-code {
    margin: 0 0 12pt;
    overflow-x: auto;
    line-height: 1.48;
    white-space: pre-wrap;
  }

  .doc-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12pt;
    font-size: 0.92em;
  }

  .doc-table th,
  .doc-table td {
    padding: var(--tbl-pad);
    text-align: left;
  }

  .doc-table.grid-all th,
  .doc-table.grid-all td {
    border: 1px solid var(--tbl-border);
  }

  .doc-table.grid-rows th,
  .doc-table.grid-rows td {
    border-top: 1px solid var(--tbl-border);
    border-bottom: 1px solid var(--tbl-border);
  }

  .doc-table.grid-cols th,
  .doc-table.grid-cols td {
    border-left: 1px solid var(--tbl-border);
    border-right: 1px solid var(--tbl-border);
  }

  .doc-figure {
    margin: 12pt 0;
  }

  .figure-diagram {
    border: 1px dashed;
    border-radius: 6px;
    padding: 12pt;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: rgba(148, 163, 184, 0.06);
  }

  .fig-node {
    padding: 5px 10px;
    border: 1.5px solid;
    border-radius: 6px;
    font-size: 0.85em;
    font-weight: 700;
    background: #ffffff;
  }

  .fig-accent {
    color: #ffffff;
    border-color: transparent;
  }

  .fig-arrow {
    font-size: 0.85em;
    opacity: 0.65;
  }

  .roles-showcase {
    display: flex;
    flex-direction: column;
    gap: 7pt;
    margin-top: 6pt;
  }

  .role-demo-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5pt 8pt;
    border: 1px dashed #cbd5e1;
    border-radius: 5px;
    background: rgba(248, 250, 252, 0.65);
  }

  .role-demo-syntax {
    font-size: 0.82em;
    color: #475569;
    background: #e2e8f0;
    padding: 2px 6px;
    border-radius: 4px;
    flex-shrink: 0;
  }

  .role-demo-sample {
    flex: 1;
  }
</style>
