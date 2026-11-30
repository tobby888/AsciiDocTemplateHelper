<script lang="ts">
  import { startPointerDrag } from '../lib/pointerDrag';
  import { THEME_PRESETS } from '../lib/presets';
  import type { ThemeConfig, ThemePreset, TitleBlockId } from '../lib/types';

  interface Props {
    config: ThemeConfig;
    activePresetId: string;
    onApplyPreset: (preset: ThemePreset) => void;
  }

  let { config = $bindable(), activePresetId, onApplyPreset }: Props = $props();

  const TITLE_BLOCK_META: Record<TitleBlockId, { label: string; icon: string }> = {
    'accent-bar': { label: '顶部主题色装饰条', icon: '▬' },
    badge: { label: '文档分类顶标徽章', icon: '🏷️' },
    title: { label: '文档主标题 (Title)', icon: '𝐓' },
    subtitle: { label: '文档副标题 (Subtitle)', icon: '𝑡' },
    divider: { label: '封面分割线', icon: '━' },
    authors: { label: '作者信息 (Authors)', icon: '👤' },
    revision: { label: '版本号与修订日期', icon: '🕒' },
  };

  let draggedIdx = $state<number | null>(null);
  let dragOverIdx = $state<number | null>(null);

  function moveBlock(fromIdx: number, delta: number) {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= config.titlePage.blockOrder.length) return;
    const next = [...config.titlePage.blockOrder];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    config.titlePage.blockOrder = next;
  }

  function handleBlockPointerDown(e: PointerEvent, idx: number, blockId: TitleBlockId) {
    if ((e.target as HTMLElement)?.closest('button')) return;
    draggedIdx = idx;
    startPointerDrag({
      event: e,
      label: `⋮⋮ ${TITLE_BLOCK_META[blockId].label}`,
      payload: idx,
      targetAttr: 'data-tp-drop-idx',
      onHoverChange: (val) => {
        dragOverIdx = val !== null ? Number(val) : null;
      },
      onDrop: (val, fromIdx) => {
        const toIdx = Number(val);
        if (Number.isNaN(toIdx) || fromIdx === toIdx) return;
        const next = [...config.titlePage.blockOrder];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        config.titlePage.blockOrder = next;
      },
      onEnd: () => {
        draggedIdx = null;
        dragOverIdx = null;
      },
    });
  }
</script>

<!-- 预设模板 -->
<div class="section-card">
  <div class="section-header">
    <div class="section-title">✨ 一键主题预设（中文优化）</div>
  </div>
  <div class="preset-grid">
    {#each THEME_PRESETS as preset (preset.id)}
      <button
        type="button"
        class="preset-card"
        class:active={activePresetId === preset.id}
        onclick={() => onApplyPreset(preset)}
      >
        <div class="preset-top">
          <span class="preset-name">{preset.name}</span>
          <span class="preset-tag">{preset.tag}</span>
        </div>
        <div class="preset-swatches">
          {#each preset.swatch as color}
            <span class="swatch-dot" style:background={color}></span>
          {/each}
        </div>
        <div class="preset-desc">{preset.description}</div>
      </button>
    {/each}
  </div>
</div>

<!-- 页面设置 -->
<div class="section-card">
  <div class="section-header">
    <div class="section-title">📄 页面尺寸与页边距</div>
  </div>

  <div class="field-grid">
    <div class="field">
      <label for="page-size">纸张大小</label>
      <select id="page-size" bind:value={config.page.size}>
        <option value="A4">A4 (210 × 297 mm)</option>
        <option value="B5">B5 (176 × 250 mm · 书籍常用)</option>
        <option value="A5">A5 (148 × 210 mm)</option>
        <option value="Letter">Letter (8.5 × 11 in)</option>
        <option value="Legal">Legal (8.5 × 14 in)</option>
        <option value="Executive">Executive</option>
        <option value="Custom">自定义尺寸 (mm)</option>
      </select>
    </div>

    <div class="field">
      <label for="page-orient">纸张方向</label>
      <select id="page-orient" bind:value={config.page.orientation}>
        <option value="portrait">纵向 (Portrait)</option>
        <option value="landscape">横向 (Landscape)</option>
      </select>
    </div>
  </div>

  {#if config.page.size === 'Custom'}
    <div class="field-grid">
      <div class="field">
        <label for="custom-w">自定义宽度 (mm)</label>
        <input id="custom-w" type="number" min="80" max="500" bind:value={config.page.customWidth} />
      </div>
      <div class="field">
        <label for="custom-h">自定义高度 (mm)</label>
        <input id="custom-h" type="number" min="80" max="600" bind:value={config.page.customHeight} />
      </div>
    </div>
  {/if}

  <div class="field-grid">
    <div class="field">
      <label for="margin-unit">边距单位</label>
      <select id="margin-unit" bind:value={config.page.marginUnit}>
        <option value="mm">毫米 (mm)</option>
        <option value="in">英寸 (in)</option>
        <option value="pt">磅 (pt)</option>
      </select>
    </div>

    <div class="field">
      <label for="page-bg">纸张背景色</label>
      <div class="color-input-row">
        <input id="page-bg" type="color" bind:value={config.page.backgroundColor} />
        <input type="text" bind:value={config.page.backgroundColor} />
      </div>
    </div>
  </div>

  <div class="field-grid-4">
    <div class="field">
      <label for="m-top">上边距</label>
      <input id="m-top" type="number" min="0" max="100" step="1" bind:value={config.page.marginTop} />
    </div>
    <div class="field">
      <label for="m-right">右边距</label>
      <input id="m-right" type="number" min="0" max="100" step="1" bind:value={config.page.marginRight} />
    </div>
    <div class="field">
      <label for="m-bottom">下边距</label>
      <input id="m-bottom" type="number" min="0" max="100" step="1" bind:value={config.page.marginBottom} />
    </div>
    <div class="field">
      <label for="m-left">左边距</label>
      <input id="m-left" type="number" min="0" max="100" step="1" bind:value={config.page.marginLeft} />
    </div>
  </div>
</div>

<!-- 正文排版 -->
<div class="section-card">
  <div class="section-header">
    <div class="section-title">📝 正文基础排版</div>
  </div>

  <div class="field-grid">
    <div class="field">
      <label for="base-size">
        基础字号
        <span class="field-val">{config.base.fontSize} pt</span>
      </label>
      <input id="base-size" type="range" min="8" max="16" step="0.5" bind:value={config.base.fontSize} />
    </div>

    <div class="field">
      <label for="base-lh">
        行高倍率
        <span class="field-val">{config.base.lineHeight}</span>
      </label>
      <input id="base-lh" type="range" min="1.15" max="2.4" step="0.05" bind:value={config.base.lineHeight} />
    </div>
  </div>

  <div class="field-grid">
    <div class="field">
      <label for="base-color">正文文字颜色</label>
      <div class="color-input-row">
        <input id="base-color" type="color" bind:value={config.base.fontColor} />
        <input type="text" bind:value={config.base.fontColor} />
      </div>
    </div>

    <div class="field">
      <label for="base-align">段落对齐方式</label>
      <select id="base-align" bind:value={config.base.textAlign}>
        <option value="justify">两端对齐 (Justify)</option>
        <option value="left">左对齐 (Left)</option>
        <option value="center">居中 (Center)</option>
        <option value="right">右对齐 (Right)</option>
      </select>
    </div>
  </div>

  <div class="field-grid">
    <div class="field">
      <label for="base-indent">
        段落首行缩进
        <span class="field-val">{config.base.textIndent} em</span>
      </label>
      <input id="base-indent" type="range" min="0" max="4" step="0.5" bind:value={config.base.textIndent} />
      <div class="quick-pills">
        <button type="button" class="btn btn-xs" onclick={() => (config.base.textIndent = 0)}>现代无缩进</button>
        <button type="button" class="btn btn-xs" onclick={() => (config.base.textIndent = 2)}>中文两字 (2em)</button>
      </div>
    </div>

    <div class="field">
      <label for="base-p-space">
        段落底部间距
        <span class="field-val">{config.base.paragraphSpacing} pt</span>
      </label>
      <input
        id="base-p-space"
        type="range"
        min="2"
        max="24"
        step="1"
        bind:value={config.base.paragraphSpacing}
      />
    </div>
  </div>
</div>

<!-- 章节编号与目录 -->
<div class="section-card">
  <div class="section-header">
    <div class="section-title">📑 章节编号与目录 (Sectnums & TOC)</div>
  </div>

  <div class="toggle-row">
    <div>
      <div class="toggle-label">自动章节编号 (:sectnums:)</div>
      <div class="toggle-desc">为章节标题自动添加如 1.、1.1.、1.1.1. 的多级序号</div>
    </div>
    <label class="switch">
      <input type="checkbox" bind:checked={config.document.sectnums} />
      <span class="slider"></span>
    </label>
  </div>

  {#if config.document.sectnums}
    <div class="field-grid" style="margin-top: 6px;">
      <div class="field">
        <label for="sect-lvl">
          编号深度 (:sectnumlevels:)
          <span class="field-val">{config.document.sectnumlevels} 级</span>
        </label>
        <input id="sect-lvl" type="range" min="1" max="5" step="1" bind:value={config.document.sectnumlevels} />
      </div>
      <div class="field">
        <label for="sect-style">预览编号视觉样式</label>
        <select id="sect-style" bind:value={config.document.sectnumPrefix}>
          <option value="decimal">标准数字 (1. / 1.1. / 1.1.1.)</option>
          <option value="chapter">中文章节 (第1章 / 1.1 / 1.1.1)</option>
          <option value="bracket">方括号编号 ([1] / 1.1)</option>
        </select>
      </div>
    </div>
  {/if}

  <hr class="soft-hr" />

  <div class="toggle-row">
    <div>
      <div class="toggle-label">生成文档目录 (:toc:)</div>
      <div class="toggle-desc">在封面与正文之间自动生成可跳转目录页</div>
    </div>
    <label class="switch">
      <input type="checkbox" bind:checked={config.document.toc} />
      <span class="slider"></span>
    </label>
  </div>

  {#if config.document.toc}
    <div class="field-grid" style="margin-top: 6px;">
      <div class="field">
        <label for="toc-title">目录标题 (:toc-title:)</label>
        <input id="toc-title" type="text" bind:value={config.document.tocTitle} />
      </div>
      <div class="field">
        <label for="toc-lvl">
          目录收录深度
          <span class="field-val">{config.document.tocLevels} 级</span>
        </label>
        <input id="toc-lvl" type="range" min="1" max="4" step="1" bind:value={config.document.tocLevels} />
      </div>
    </div>

    <div class="field-grid">
      <div class="toggle-row" style="padding: 0;">
        <span class="toggle-label" style="font-size: 12px;">显示点状引导线</span>
        <label class="switch">
          <input type="checkbox" bind:checked={config.document.tocDotLeader} />
          <span class="slider"></span>
        </label>
      </div>
      {#if config.document.tocDotLeader}
        <div class="field">
          <label for="toc-dot-color">引导线颜色</label>
          <div class="color-input-row">
            <input id="toc-dot-color" type="color" bind:value={config.document.tocDotColor} />
            <input type="text" bind:value={config.document.tocDotColor} />
          </div>
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- 封面 / 标题页设置 -->
<div class="section-card">
  <div class="section-header">
    <div class="section-title">🎨 封面 / 标题页 (Title Page)</div>
    <label class="switch">
      <input type="checkbox" bind:checked={config.titlePage.enabled} />
      <span class="slider"></span>
    </label>
  </div>

  {#if config.titlePage.enabled}
    <div class="field-grid">
      <div class="field">
        <label for="tp-align">封面排版对齐</label>
        <select id="tp-align" bind:value={config.titlePage.align}>
          <option value="left">左对齐（现代技术风）</option>
          <option value="center">居中对齐（论文/书籍风）</option>
          <option value="right">右对齐（设计杂志风）</option>
        </select>
      </div>
      <div class="field">
        <label for="tp-badge">顶部徽标文案</label>
        <input id="tp-badge" type="text" bind:value={config.titlePage.badgeText} />
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="tp-bg">封面背景色</label>
        <div class="color-input-row">
          <input id="tp-bg" type="color" bind:value={config.titlePage.backgroundColor} />
          <input type="text" bind:value={config.titlePage.backgroundColor} />
        </div>
      </div>
      <div class="field">
        <label for="tp-accent">主题强调色</label>
        <div class="color-input-row">
          <input id="tp-accent" type="color" bind:value={config.titlePage.accentColor} />
          <input type="text" bind:value={config.titlePage.accentColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="tp-title-size">
          主标题字号
          <span class="field-val">{config.titlePage.titleFontSize} pt</span>
        </label>
        <input id="tp-title-size" type="range" min="18" max="42" step="1" bind:value={config.titlePage.titleFontSize} />
      </div>
      <div class="field">
        <label for="tp-title-color">主标题颜色</label>
        <div class="color-input-row">
          <input id="tp-title-color" type="color" bind:value={config.titlePage.titleColor} />
          <input type="text" bind:value={config.titlePage.titleColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="tp-sub-size">
          副标题字号
          <span class="field-val">{config.titlePage.subtitleFontSize} pt</span>
        </label>
        <input
          id="tp-sub-size"
          type="range"
          min="10"
          max="24"
          step="0.5"
          bind:value={config.titlePage.subtitleFontSize}
        />
      </div>
      <div class="field">
        <label for="tp-sub-color">副标题颜色</label>
        <div class="color-input-row">
          <input id="tp-sub-color" type="color" bind:value={config.titlePage.subtitleColor} />
          <input type="text" bind:value={config.titlePage.subtitleColor} />
        </div>
      </div>
    </div>

    <div class="field" style="margin-top: 8px;">
      <span class="field-label">
        拖拽排序封面视觉元素
        <span class="field-val">支持鼠标拖放</span>
      </span>
      <div class="drag-list">
        {#each config.titlePage.blockOrder as blockId, idx (blockId)}
          <div
            class="drag-row"
            class:dragging-source={draggedIdx === idx}
            class:drag-over={dragOverIdx === idx && draggedIdx !== idx}
            data-tp-drop-idx={idx}
            role="listitem"
            onpointerdown={(e) => handleBlockPointerDown(e, idx, blockId)}
          >
            <span class="drag-handle" title="按住上下拖拽排序">⋮⋮</span>
            <span class="tp-rank">#{idx + 1}</span>
            <span class="tp-icon">{TITLE_BLOCK_META[blockId].icon}</span>
            <span class="tp-label">{TITLE_BLOCK_META[blockId].label}</span>
            <div class="tp-move-btns">
              <button
                type="button"
                class="btn btn-xs"
                disabled={idx === 0}
                onclick={() => moveBlock(idx, -1)}
                title="上移"
              >
                ↑
              </button>
              <button
                type="button"
                class="btn btn-xs"
                disabled={idx === config.titlePage.blockOrder.length - 1}
                onclick={() => moveBlock(idx, 1)}
                title="下移"
              >
                ↓
              </button>
            </div>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .preset-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .preset-card {
    text-align: left;
    border: 1px solid var(--border);
    background: var(--bg-subtle);
    border-radius: var(--radius-sm);
    padding: 9px 11px;
    cursor: pointer;
    font-family: inherit;
    transition: all 0.16s ease;
  }

  .preset-card:hover {
    border-color: #93c5fd;
    background: #ffffff;
  }

  .preset-card.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
  }

  .preset-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 5px;
  }

  .preset-name {
    font-size: 13px;
    font-weight: 700;
    color: var(--text-primary);
  }

  .preset-tag {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--accent);
    background: #ffffff;
    border: 1px solid var(--accent-border);
    padding: 1px 7px;
    border-radius: 999px;
  }

  .preset-swatches {
    display: flex;
    gap: 5px;
    margin-bottom: 5px;
  }

  .swatch-dot {
    width: 18px;
    height: 8px;
    border-radius: 999px;
    border: 1px solid rgba(15, 23, 42, 0.15);
  }

  .preset-desc {
    font-size: 11.5px;
    color: var(--text-muted);
    line-height: 1.45;
  }

  .quick-pills {
    display: flex;
    gap: 5px;
    margin-top: 4px;
  }

  .soft-hr {
    border: none;
    border-top: 1px dashed var(--border);
    margin: 10px 0;
  }

  .tp-rank {
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 700;
    color: var(--accent);
    width: 20px;
  }

  .tp-icon {
    width: 20px;
    text-align: center;
    font-size: 13px;
  }

  .tp-label {
    flex: 1;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .tp-move-btns {
    display: flex;
    gap: 3px;
  }
</style>
