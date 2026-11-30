<script lang="ts">
  import { startPointerDrag } from '../lib/pointerDrag';
  import type { FontScanResult, SystemFontFamily, ThemeConfig } from '../lib/types';

  interface Props {
    config: ThemeConfig;
    scanResult: FontScanResult | null;
    scanning: boolean;
    computedFontsDir: string;
    onRescan: () => void;
  }

  let { config = $bindable(), scanResult, scanning, computedFontsDir, onRescan }: Props = $props();

  let filterMode = $state<'all' | 'cjk' | 'mono'>('cjk');
  let searchQuery = $state('');
  let previewPhrase = $state('天地玄黄 宇宙洪荒 · AsciiDoc PDF 中文排版预览 0123456789');
  let draggedFbIndex = $state<number | null>(null);
  let dragOverFbIndex = $state<number | null>(null);
  let selectedFallbackToAdd = $state('');

  const fonts = $derived(scanResult?.fonts ?? []);

  const filteredFonts = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    return fonts.filter((f) => {
      if (filterMode === 'cjk' && !f.supportsCjk) return false;
      if (filterMode === 'mono' && !f.isMonospace) return false;
      if (!q) return true;
      return (
        f.family.toLowerCase().includes(q) ||
        f.displayName.toLowerCase().includes(q)
      );
    });
  });

  function getCssForFamily(family: string): string {
    const found = fonts.find((f) => f.family.toLowerCase() === family.toLowerCase());
    return found ? `${found.cssFamily}, sans-serif` : `"${family}", sans-serif`;
  }

  function assignBaseFont(font: SystemFontFamily) {
    config.fonts.baseFamily = font.family;
    if (config.fonts.headingFollowBase) {
      config.fonts.headingFamily = font.family;
    }
  }

  function assignHeadingFont(font: SystemFontFamily) {
    config.fonts.headingFollowBase = false;
    config.fonts.headingFamily = font.family;
  }

  function assignMonoFont(font: SystemFontFamily) {
    config.fonts.monoFamily = font.family;
  }

  function addFallbackFont(family: string) {
    if (!family || config.fonts.fallbackFamilies.includes(family)) return;
    config.fonts.fallbackFamilies = [...config.fonts.fallbackFamilies, family];
    selectedFallbackToAdd = '';
  }

  function removeFallbackFont(idx: number) {
    config.fonts.fallbackFamilies = config.fonts.fallbackFamilies.filter((_, i) => i !== idx);
  }

  function handleFbPointerDown(e: PointerEvent, idx: number, fb: string) {
    if ((e.target as HTMLElement)?.closest('button')) return;
    draggedFbIndex = idx;
    startPointerDrag({
      event: e,
      label: `⋮⋮ ${fb}`,
      payload: idx,
      targetAttr: 'data-fb-drop-idx',
      onHoverChange: (val) => {
        dragOverFbIndex = val !== null ? Number(val) : null;
      },
      onDrop: (val, fromIdx) => {
        const toIdx = Number(val);
        if (Number.isNaN(toIdx) || fromIdx === toIdx) return;
        const next = [...config.fonts.fallbackFamilies];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        config.fonts.fallbackFamilies = next;
      },
      onEnd: () => {
        draggedFbIndex = null;
        dragOverFbIndex = null;
      },
    });
  }
</script>

<div class="section-card">
  <div class="section-header">
    <div class="section-title">🔤 系统字体扫描与中文字体适配</div>
    <button class="btn btn-sm" onclick={onRescan} disabled={scanning}>
      {scanning ? '扫描中...' : '🔄 重新扫描'}
    </button>
  </div>

  {#if scanResult}
    <div class="scan-summary">
      <span>共识别 <strong>{scanResult.fonts.length}</strong> 个字体族</span>
      <span class="badge badge-cjk">中文 CJK: {scanResult.cjkCount}</span>
      <span class="badge badge-mono">等宽: {scanResult.monoCount}</span>
    </div>
  {/if}

  <div class="selected-slots">
    <div class="slot-box">
      <div class="slot-head">
        <span class="slot-tag">正文主字体</span>
        <span class="slot-name">{config.fonts.baseFamily}</span>
      </div>
      <div class="slot-sample" style:font-family={getCssForFamily(config.fonts.baseFamily)}>
        春风得意马蹄疾 · AsciiDoc 正文预览 2026
      </div>
    </div>

    <div class="slot-box">
      <div class="slot-head">
        <span class="slot-tag">标题字体</span>
        <label class="inline-check">
          <input type="checkbox" bind:checked={config.fonts.headingFollowBase} />
          跟随主字体
        </label>
      </div>
      <div
        class="slot-sample slot-heading"
        style:font-family={getCssForFamily(
          config.fonts.headingFollowBase ? config.fonts.baseFamily : config.fonts.headingFamily
        )}
      >
        第一章 {config.fonts.headingFollowBase ? config.fonts.baseFamily : config.fonts.headingFamily}
      </div>
    </div>

    <div class="slot-box">
      <div class="slot-head">
        <span class="slot-tag">等宽代码字体</span>
        <span class="slot-name">{config.fonts.monoFamily}</span>
      </div>
      <div class="slot-sample slot-mono" style:font-family={getCssForFamily(config.fonts.monoFamily)}>
        const theme = "asciidoctor-pdf"; // 0O 1lI
      </div>
    </div>
  </div>
</div>

<div class="section-card">
  <div class="section-header">
    <div class="section-title">👀 字体实时预览库（点击应用）</div>
    <div class="segmented">
      <button class:active={filterMode === 'cjk'} onclick={() => (filterMode = 'cjk')}>中文 CJK</button>
      <button class:active={filterMode === 'mono'} onclick={() => (filterMode = 'mono')}>等宽</button>
      <button class:active={filterMode === 'all'} onclick={() => (filterMode = 'all')}>全部</button>
    </div>
  </div>

  <div class="field-grid" style="margin-bottom: 10px;">
    <div class="field" style="margin-bottom: 0;">
      <label for="font-search">搜索字体名（中/英文）</label>
      <input
        id="font-search"
        type="text"
        placeholder="如：微软雅黑、宋体、Source Han、Consolas..."
        bind:value={searchQuery}
      />
    </div>
    <div class="field" style="margin-bottom: 0;">
      <label for="font-sample-phrase">自定义预览样例文字</label>
      <input id="font-sample-phrase" type="text" bind:value={previewPhrase} />
    </div>
  </div>

  <div class="font-gallery">
    {#if filteredFonts.length === 0}
      <div class="empty-tip">未找到匹配的字体，请尝试切换筛选条件或清空搜索词。</div>
    {:else}
      {#each filteredFonts as font (font.family)}
        {@const isBase = config.fonts.baseFamily === font.family}
        {@const isHeading = !config.fonts.headingFollowBase && config.fonts.headingFamily === font.family}
        {@const isMono = config.fonts.monoFamily === font.family}
        <div class="font-card" class:selected={isBase || isHeading || isMono}>
          <div class="font-card-top">
            <div class="font-meta">
              <div class="font-display">{font.displayName}</div>
              <div class="font-badges">
                {#if font.supportsCjk}<span class="badge badge-cjk">CJK</span>{/if}
                {#if font.isMonospace}<span class="badge badge-mono">等宽</span>{/if}
                {#if font.normal?.isCollection}<span class="badge badge-ttc">TTC</span>{/if}
                {#if font.bold}<span class="badge">粗体</span>{/if}
                {#if font.italic}<span class="badge">斜体</span>{/if}
              </div>
            </div>
            <div class="font-actions">
              <button
                class="btn btn-xs"
                class:btn-primary={isBase}
                onclick={() => assignBaseFont(font)}
                title="设为正文主字体"
              >
                主字体
              </button>
              <button
                class="btn btn-xs"
                class:btn-primary={isHeading}
                onclick={() => assignHeadingFont(font)}
                title="设为章节标题字体"
              >
                标题
              </button>
              <button
                class="btn btn-xs"
                class:btn-primary={isMono}
                onclick={() => assignMonoFont(font)}
                title="设为代码块等宽字体"
              >
                代码
              </button>
              <button
                class="btn btn-xs"
                onclick={() => addFallbackFont(font.family)}
                title="加入回退字体列表"
              >
                +回退
              </button>
            </div>
          </div>
          <div class="font-live-preview" style:font-family={`${font.cssFamily}, sans-serif`}>
            {previewPhrase}
          </div>
          {#if font.normal}
            <div class="font-file-note">
              文件: {font.normal.fileName}{font.normal.isCollection ? ` (index=${font.normal.faceIndex})` : ''}
            </div>
          {/if}
        </div>
      {/each}
    {/if}
  </div>
</div>

<div class="section-card">
  <div class="section-header">
    <div class="section-title">🔀 回退字体链（拖拽调整优先级）</div>
  </div>
  <p class="section-hint">
    当主字体缺少特殊字符、生僻汉字或符号时，asciidoctor-pdf 会按此列表从上到下依次回退查找字形。
  </p>

  <div class="drag-list" style="margin-bottom: 10px;">
    {#each config.fonts.fallbackFamilies as fb, idx (fb)}
      <div
        class="drag-row"
        class:dragging-source={draggedFbIndex === idx}
        class:drag-over={dragOverFbIndex === idx && draggedFbIndex !== idx}
        data-fb-drop-idx={idx}
        role="listitem"
        onpointerdown={(e) => handleFbPointerDown(e, idx, fb)}
      >
        <span class="drag-handle" title="按住拖拽排序">⋮⋮</span>
        <span class="fb-rank">#{idx + 1}</span>
        <span class="fb-name" style:font-family={getCssForFamily(fb)}>{fb}</span>
        <button type="button" class="btn btn-xs btn-danger" onclick={() => removeFallbackFont(idx)}>移除</button>
      </div>
    {/each}
  </div>

  <div class="add-row">
    <select bind:value={selectedFallbackToAdd}>
      <option value="">选择系统字体添加到回退链...</option>
      {#each fonts as f (f.family)}
        {#if !config.fonts.fallbackFamilies.includes(f.family)}
          <option value={f.family}>{f.displayName}</option>
        {/if}
      {/each}
    </select>
    <button
      class="btn btn-sm btn-primary"
      disabled={!selectedFallbackToAdd}
      onclick={() => addFallbackFont(selectedFallbackToAdd)}
    >
      添加
    </button>
  </div>
</div>

<div class="section-card">
  <div class="section-header">
    <div class="section-title">🀄 CJK 引擎与 pdf-fontsdir 路径</div>
  </div>

  <div class="toggle-row">
    <div>
      <div class="toggle-label">启用东亚 CJK 断行优化（:scripts: cjk）</div>
      <div class="toggle-desc">防止中文句号、逗号或标点出现在行首，改善中文长段落换行</div>
    </div>
    <label class="switch">
      <input
        type="checkbox"
        checked={config.document.scripts === 'cjk'}
        onchange={(e) => (config.document.scripts = e.currentTarget.checked ? 'cjk' : 'latin')}
      />
      <span class="slider"></span>
    </label>
  </div>

  <div class="toggle-row">
    <div>
      <div class="toggle-label">末尾附加 GEM_FONTS_DIR</div>
      <div class="toggle-desc">保留 asciidoctor-pdf 内置字体目录以支持内置图标与符号回退</div>
    </div>
    <label class="switch">
      <input type="checkbox" bind:checked={config.fonts.includeGemFontsDir} />
      <span class="slider"></span>
    </label>
  </div>

  <div class="field" style="margin-top: 8px;">
    <label for="fontsdir-mode">字体目录解析模式</label>
    <select id="fontsdir-mode" bind:value={config.fonts.fontsDirMode}>
      <option value="auto">自动聚合已选系统字体目录（推荐）</option>
      <option value="custom">手动指定自定义字体目录</option>
    </select>
  </div>

  {#if config.fonts.fontsDirMode === 'custom'}
    <div class="field">
      <label for="custom-fontsdir">自定义 pdf-fontsdir</label>
      <input
        id="custom-fontsdir"
        type="text"
        placeholder="例如：./fonts 或 C:\Windows\Fonts"
        bind:value={config.fonts.customFontsDir}
      />
    </div>
  {/if}

  <div class="fontsdir-preview">
    <span class="fontsdir-label">生效 pdf-fontsdir：</span>
    <code>{computedFontsDir}</code>
  </div>
</div>

<style>
  .scan-summary {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 12px;
    color: var(--text-secondary);
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    padding: 7px 10px;
    border-radius: var(--radius-sm);
    margin-bottom: 12px;
  }

  .selected-slots {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .slot-box {
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 9px 11px;
    background: #fcfdff;
  }

  .slot-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 5px;
    font-size: 11.5px;
  }

  .slot-tag {
    font-weight: 700;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 2px 7px;
    border-radius: 999px;
  }

  .slot-name {
    font-family: var(--font-mono);
    color: var(--text-secondary);
    font-size: 11.5px;
  }

  .inline-check {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .slot-sample {
    font-size: 14px;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .slot-heading {
    font-weight: 700;
    font-size: 15px;
  }

  .slot-mono {
    font-size: 12.5px;
    color: #334155;
  }

  .font-gallery {
    max-height: 360px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-right: 4px;
  }

  .font-card {
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 10px 11px;
    background: #ffffff;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .font-card:hover {
    border-color: #93c5fd;
  }

  .font-card.selected {
    border-color: var(--accent);
    background: #f8fbff;
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.08);
  }

  .font-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }

  .font-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .font-display {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--text-primary);
    word-break: break-all;
  }

  .font-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .font-actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .font-live-preview {
    font-size: 15px;
    line-height: 1.5;
    padding: 6px 8px;
    background: var(--bg-subtle);
    border-radius: 5px;
    color: var(--text-primary);
    border: 1px dashed var(--border);
  }

  .font-file-note {
    margin-top: 5px;
    font-size: 10.5px;
    font-family: var(--font-mono);
    color: var(--text-muted);
  }

  .empty-tip {
    text-align: center;
    padding: 24px 12px;
    color: var(--text-muted);
    font-size: 12.5px;
  }

  .fb-rank {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
    width: 24px;
  }

  .fb-name {
    flex: 1;
    font-size: 13px;
    font-weight: 600;
  }

  .add-row {
    display: flex;
    gap: 6px;
  }

  .fontsdir-preview {
    margin-top: 8px;
    padding: 7px 9px;
    border-radius: var(--radius-sm);
    background: #f1f5f9;
    font-size: 11px;
    word-break: break-all;
  }

  .fontsdir-label {
    font-weight: 700;
    color: var(--text-secondary);
  }

  .fontsdir-preview code {
    font-family: var(--font-mono);
    color: #0f172a;
  }
</style>
