<script lang="ts">
  import { startPointerDrag } from '../lib/pointerDrag';
  import type { RunningSlots, ThemeConfig } from '../lib/types';

  interface Props {
    config: ThemeConfig;
    mode: 'headings-hf' | 'blocks';
  }

  let { config = $bindable(), mode }: Props = $props();

  const TOKEN_PALETTE = [
    { label: '文档标题', token: '{document-title}' },
    { label: '章节标题', token: '{section-or-chapter-title}' },
    { label: '页码/总页', token: '第 {page-number} / {page-count} 页' },
    { label: '仅页码', token: '- {page-number} -' },
    { label: '作者', token: '{author}' },
    { label: '修订版本', token: '{revnumber}' },
    { label: '修订日期', token: '{revdate}' },
  ];

  interface DragTokenPayload {
    token: string;
    sourceSection?: 'header' | 'footer';
    sourceSlot?: keyof RunningSlots;
    sourceIndex?: number;
  }

  let customTokenText = $state('');
  let activeDropZone = $state<string | null>(null);

  function applySlotDrop(zoneId: string, payload: DragTokenPayload) {
    const [targetSection, targetSlot] = zoneId.split('-') as ['header' | 'footer', keyof RunningSlots];
    if (!targetSection || !targetSlot || !payload.token.trim()) return;

    if (
      payload.sourceSection &&
      payload.sourceSlot !== undefined &&
      payload.sourceIndex !== undefined
    ) {
      // Dropping onto the same slot does nothing
      if (payload.sourceSection === targetSection && payload.sourceSlot === targetSlot) return;
      const srcSlots = config[payload.sourceSection].slots;
      srcSlots[payload.sourceSlot] = srcSlots[payload.sourceSlot].filter(
        (_, i) => i !== payload.sourceIndex
      );
    }

    const dstSlots = config[targetSection].slots;
    dstSlots[targetSlot] = [...dstSlots[targetSlot], payload.token];
  }

  function startPalettePointerDrag(e: PointerEvent, label: string, token: string) {
    startPointerDrag<DragTokenPayload>({
      event: e,
      label: `🧲 ${label}`,
      payload: { token },
      targetAttr: 'data-hf-drop-zone',
      onHoverChange: (zone) => (activeDropZone = zone),
      onDrop: (zone, payload) => applySlotDrop(zone, payload),
    });
  }

  function startSlotChipPointerDrag(
    e: PointerEvent,
    section: 'header' | 'footer',
    slot: keyof RunningSlots,
    idx: number,
    token: string
  ) {
    if ((e.target as HTMLElement)?.closest('button')) return;
    startPointerDrag<DragTokenPayload>({
      event: e,
      label: `🧲 ${token}`,
      payload: { token, sourceSection: section, sourceSlot: slot, sourceIndex: idx },
      targetAttr: 'data-hf-drop-zone',
      onHoverChange: (zone) => (activeDropZone = zone),
      onDrop: (zone, payload) => applySlotDrop(zone, payload),
    });
  }

  function removeSlotChip(section: 'header' | 'footer', slot: keyof RunningSlots, idx: number) {
    config[section].slots[slot] = config[section].slots[slot].filter((_, i) => i !== idx);
  }

  function quickAddCustomToken(section: 'header' | 'footer', slot: keyof RunningSlots) {
    const t = customTokenText.trim();
    if (!t) return;
    config[section].slots[slot] = [...config[section].slots[slot], t];
    customTokenText = '';
  }
</script>

{#if mode === 'headings-hf'}
  <!-- 标题层级样式 -->
  <div class="section-card">
    <div class="section-header">
      <div class="section-title">🏷️ 章节标题样式 (H1 ~ H6)</div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="h1-color">一级标题颜色 (H1)</label>
        <div class="color-input-row">
          <input id="h1-color" type="color" bind:value={config.headings.h1Color} />
          <input type="text" bind:value={config.headings.h1Color} />
        </div>
      </div>

      <div class="field">
        <label for="h2-color">二级标题颜色 (H2)</label>
        <div class="color-input-row">
          <input id="h2-color" type="color" bind:value={config.headings.h2Color} />
          <input type="text" bind:value={config.headings.h2Color} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="h-color">H3~H6 默认颜色</label>
        <div class="color-input-row">
          <input id="h-color" type="color" bind:value={config.headings.fontColor} />
          <input type="text" bind:value={config.headings.fontColor} />
        </div>
      </div>

      <div class="field">
        <label for="h-weight">标题粗细</label>
        <select id="h-weight" bind:value={config.headings.fontWeight}>
          <option value="bold">加粗 (Bold)</option>
          <option value="normal">常规 (Normal)</option>
        </select>
      </div>
    </div>

    <div class="toggle-row">
      <div>
        <div class="toggle-label">二级标题下划线分割线</div>
        <div class="toggle-desc">在主要章节标题下方添加一条细横线增强层级感</div>
      </div>
      <label class="switch">
        <input type="checkbox" bind:checked={config.headings.borderBottom} />
        <span class="slider"></span>
      </label>
    </div>

    {#if config.headings.borderBottom}
      <div class="field">
        <label for="h-border-color">标题底边框颜色</label>
        <div class="color-input-row">
          <input id="h-border-color" type="color" bind:value={config.headings.borderBottomColor} />
          <input type="text" bind:value={config.headings.borderBottomColor} />
        </div>
      </div>
    {/if}

    <div class="heading-scales">
      <div class="field">
        <label for="h1-sz">H1 字号 <span class="field-val">{config.headings.h1Size} pt</span></label>
        <input id="h1-sz" type="range" min="14" max="32" step="0.5" bind:value={config.headings.h1Size} />
      </div>
      <div class="field">
        <label for="h2-sz">H2 字号 <span class="field-val">{config.headings.h2Size} pt</span></label>
        <input id="h2-sz" type="range" min="12" max="26" step="0.5" bind:value={config.headings.h2Size} />
      </div>
      <div class="field">
        <label for="h3-sz">H3 字号 <span class="field-val">{config.headings.h3Size} pt</span></label>
        <input id="h3-sz" type="range" min="10" max="22" step="0.5" bind:value={config.headings.h3Size} />
      </div>
      <div class="field">
        <label for="h4-sz">H4 字号 <span class="field-val">{config.headings.h4Size} pt</span></label>
        <input id="h4-sz" type="range" min="9" max="18" step="0.5" bind:value={config.headings.h4Size} />
      </div>
    </div>
  </div>

  <!-- 页眉与页脚拖拽插槽 -->
  <div class="section-card">
    <div class="section-header">
      <div class="section-title">🧲 页眉与页脚拖拽编排器</div>
    </div>
    <p class="section-hint">
      把下方内容令牌芯片 <strong>拖拽</strong> 放入页眉或页脚的「左 / 中 / 右」插槽，也可跨栏拖动或点击 × 移除。
    </p>

    <div class="palette-box">
      <div class="palette-title">可拖拽内容令牌（按住芯片拖入下方任意插槽）</div>
      <div class="token-chips">
        {#each TOKEN_PALETTE as item (item.token)}
          <div
            class="token-chip"
            role="button"
            tabindex="0"
            onpointerdown={(e) => startPalettePointerDrag(e, item.label, item.token)}
          >
            <span class="chip-grip">⋮⋮</span>
            <span>{item.label}</span>
          </div>
        {/each}
      </div>

      <div class="custom-token-bar">
        <input
          type="text"
          placeholder="输入自定义静态文字（如：机密文档 · 内部传阅）..."
          bind:value={customTokenText}
        />
        {#if customTokenText.trim()}
          <div
            class="token-chip token-chip-custom"
            role="button"
            tabindex="0"
            onpointerdown={(e) => startPalettePointerDrag(e, customTokenText.trim(), customTokenText.trim())}
            title="按住拖拽此自定义标签到任意插槽"
          >
            ⋮⋮ 拖我: {customTokenText.trim()}
          </div>
          <button
            type="button"
            class="btn btn-xs"
            onclick={() => quickAddCustomToken('header', 'center')}
          >
            +页眉中
          </button>
          <button
            type="button"
            class="btn btn-xs"
            onclick={() => quickAddCustomToken('footer', 'center')}
          >
            +页脚中
          </button>
        {/if}
      </div>
    </div>

    <!-- 页眉插槽 -->
    <div class="hf-block">
      <div class="hf-head">
        <span class="hf-title">⬆️ 页眉 (Header)</span>
        <label class="switch">
          <input type="checkbox" bind:checked={config.header.enabled} />
          <span class="slider"></span>
        </label>
      </div>

      {#if config.header.enabled}
        <div class="field-grid-3" style="margin-bottom: 8px;">
          <div class="field" style="margin-bottom: 0;">
            <label for="hd-sz">字号 (pt)</label>
            <input id="hd-sz" type="number" min="6" max="14" step="0.5" bind:value={config.header.fontSize} />
          </div>
          <div class="field" style="margin-bottom: 0;">
            <label for="hd-col">文字色</label>
            <div class="color-input-row">
              <input id="hd-col" type="color" bind:value={config.header.fontColor} />
            </div>
          </div>
          <div class="field" style="margin-bottom: 0;">
            <label for="hd-bw">底线粗细</label>
            <input id="hd-bw" type="number" min="0" max="3" step="0.25" bind:value={config.header.borderWidth} />
          </div>
        </div>

        <div class="slots-grid">
          {#each (['left', 'center', 'right'] as const) as slotKey}
            {@const zoneId = `header-${slotKey}`}
            <div
              class="drop-slot"
              class:drop-active={activeDropZone === zoneId}
              data-hf-drop-zone={zoneId}
              role="region"
              aria-label={`页眉${slotKey}插槽`}
            >
              <div class="drop-slot-label">
                {slotKey === 'left' ? '左栏 Left' : slotKey === 'center' ? '中栏 Center' : '右栏 Right'}
              </div>
              <div class="slot-items">
                {#if config.header.slots[slotKey].length === 0}
                  <span class="slot-placeholder">拖入令牌</span>
                {:else}
                  {#each config.header.slots[slotKey] as tok, i}
                    <span
                      class="placed-chip"
                      role="button"
                      tabindex="0"
                      onpointerdown={(e) => startSlotChipPointerDrag(e, 'header', slotKey, i, tok)}
                    >
                      <span class="placed-text">{tok}</span>
                      <button
                        type="button"
                        class="chip-x"
                        onclick={() => removeSlotChip('header', slotKey, i)}
                      >
                        ×
                      </button>
                    </span>
                  {/each}
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- 页脚插槽 -->
    <div class="hf-block">
      <div class="hf-head">
        <span class="hf-title">⬇️ 页脚 (Footer)</span>
        <label class="switch">
          <input type="checkbox" bind:checked={config.footer.enabled} />
          <span class="slider"></span>
        </label>
      </div>

      {#if config.footer.enabled}
        <div class="field-grid-3" style="margin-bottom: 8px;">
          <div class="field" style="margin-bottom: 0;">
            <label for="ft-sz">字号 (pt)</label>
            <input id="ft-sz" type="number" min="6" max="14" step="0.5" bind:value={config.footer.fontSize} />
          </div>
          <div class="field" style="margin-bottom: 0;">
            <label for="ft-col">文字色</label>
            <div class="color-input-row">
              <input id="ft-col" type="color" bind:value={config.footer.fontColor} />
            </div>
          </div>
          <div class="field" style="margin-bottom: 0;">
            <label for="ft-bw">顶线粗细</label>
            <input id="ft-bw" type="number" min="0" max="3" step="0.25" bind:value={config.footer.borderWidth} />
          </div>
        </div>

        <div class="slots-grid">
          {#each (['left', 'center', 'right'] as const) as slotKey}
            {@const zoneId = `footer-${slotKey}`}
            <div
              class="drop-slot"
              class:drop-active={activeDropZone === zoneId}
              data-hf-drop-zone={zoneId}
              role="region"
              aria-label={`页脚${slotKey}插槽`}
            >
              <div class="drop-slot-label">
                {slotKey === 'left' ? '左栏 Left' : slotKey === 'center' ? '中栏 Center' : '右栏 Right'}
              </div>
              <div class="slot-items">
                {#if config.footer.slots[slotKey].length === 0}
                  <span class="slot-placeholder">拖入令牌</span>
                {:else}
                  {#each config.footer.slots[slotKey] as tok, i}
                    <span
                      class="placed-chip"
                      role="button"
                      tabindex="0"
                      onpointerdown={(e) => startSlotChipPointerDrag(e, 'footer', slotKey, i, tok)}
                    >
                      <span class="placed-text">{tok}</span>
                      <button
                        type="button"
                        class="chip-x"
                        onclick={() => removeSlotChip('footer', slotKey, i)}
                      >
                        ×
                      </button>
                    </span>
                  {/each}
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
{:else}
  <!-- 代码块 -->
  <div class="section-card">
    <div class="section-header">
      <div class="section-title">💻 代码块与行内代码 (Code)</div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="code-bg">代码块背景色</label>
        <div class="color-input-row">
          <input id="code-bg" type="color" bind:value={config.blocks.code.backgroundColor} />
          <input type="text" bind:value={config.blocks.code.backgroundColor} />
        </div>
      </div>
      <div class="field">
        <label for="code-border">边框颜色</label>
        <div class="color-input-row">
          <input id="code-border" type="color" bind:value={config.blocks.code.borderColor} />
          <input type="text" bind:value={config.blocks.code.borderColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="code-fg">代码文字颜色</label>
        <div class="color-input-row">
          <input id="code-fg" type="color" bind:value={config.blocks.code.fontColor} />
          <input type="text" bind:value={config.blocks.code.fontColor} />
        </div>
      </div>
      <div class="field">
        <label for="code-sz">字号 <span class="field-val">{config.blocks.code.fontSize} pt</span></label>
        <input id="code-sz" type="range" min="7" max="13" step="0.5" bind:value={config.blocks.code.fontSize} />
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="code-rad">圆角 <span class="field-val">{config.blocks.code.borderRadius} px</span></label>
        <input id="code-rad" type="range" min="0" max="12" step="1" bind:value={config.blocks.code.borderRadius} />
      </div>
      <div class="field">
        <label for="code-pad">内边距 <span class="field-val">{config.blocks.code.padding} pt</span></label>
        <input id="code-pad" type="range" min="4" max="20" step="1" bind:value={config.blocks.code.padding} />
      </div>
    </div>
  </div>

  <!-- 表格样式 -->
  <div class="section-card">
    <div class="section-header">
      <div class="section-title">📊 表格样式 (Table)</div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="tbl-hbg">表头背景色</label>
        <div class="color-input-row">
          <input id="tbl-hbg" type="color" bind:value={config.blocks.table.headBgColor} />
          <input type="text" bind:value={config.blocks.table.headBgColor} />
        </div>
      </div>
      <div class="field">
        <label for="tbl-hfg">表头文字色</label>
        <div class="color-input-row">
          <input id="tbl-hfg" type="color" bind:value={config.blocks.table.headFontColor} />
          <input type="text" bind:value={config.blocks.table.headFontColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="tbl-stripe">斑马纹行背景色</label>
        <div class="color-input-row">
          <input id="tbl-stripe" type="color" bind:value={config.blocks.table.stripeBgColor} />
          <input type="text" bind:value={config.blocks.table.stripeBgColor} />
        </div>
      </div>
      <div class="field">
        <label for="tbl-border">边框颜色</label>
        <div class="color-input-row">
          <input id="tbl-border" type="color" bind:value={config.blocks.table.borderColor} />
          <input type="text" bind:value={config.blocks.table.borderColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="tbl-grid">网格线模式</label>
        <select id="tbl-grid" bind:value={config.blocks.table.grid}>
          <option value="all">完整网格 (All)</option>
          <option value="rows">仅横线 / 三线表风 (Rows)</option>
          <option value="cols">仅竖线 (Cols)</option>
          <option value="none">无网格线 (None)</option>
        </select>
      </div>
      <div class="field">
        <label for="tbl-pad">单元格内边距 <span class="field-val">{config.blocks.table.cellPadding} pt</span></label>
        <input id="tbl-pad" type="range" min="3" max="14" step="1" bind:value={config.blocks.table.cellPadding} />
      </div>
    </div>
  </div>

  <!-- 引用块 & 提示框 -->
  <div class="section-card">
    <div class="section-header">
      <div class="section-title">💬 引用块与提示框 (Quote & Admonition)</div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="bq-border">引用左边框色</label>
        <div class="color-input-row">
          <input id="bq-border" type="color" bind:value={config.blocks.blockquote.borderColor} />
          <input type="text" bind:value={config.blocks.blockquote.borderColor} />
        </div>
      </div>
      <div class="field">
        <label for="bq-bg">引用背景色</label>
        <div class="color-input-row">
          <input id="bq-bg" type="color" bind:value={config.blocks.blockquote.backgroundColor} />
          <input type="text" bind:value={config.blocks.blockquote.backgroundColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="adm-border">提示框主题色</label>
        <div class="color-input-row">
          <input id="adm-border" type="color" bind:value={config.blocks.admonition.borderColor} />
          <input type="text" bind:value={config.blocks.admonition.borderColor} />
        </div>
      </div>
      <div class="field">
        <label for="adm-bg">提示框背景色</label>
        <div class="color-input-row">
          <input id="adm-bg" type="color" bind:value={config.blocks.admonition.backgroundColor} />
          <input type="text" bind:value={config.blocks.admonition.backgroundColor} />
        </div>
      </div>
    </div>

    <div class="toggle-row">
      <div>
        <div class="toggle-label">提示框启用图标 (:icons: font)</div>
        <div class="toggle-desc">为 NOTE / TIP / WARNING / IMPORTANT 显示图标徽章</div>
      </div>
      <label class="switch">
        <input type="checkbox" bind:checked={config.blocks.admonition.useIcons} />
        <span class="slider"></span>
      </label>
    </div>
  </div>

  <!-- 链接与图注 -->
  <div class="section-card">
    <div class="section-header">
      <div class="section-title">🔗 超链接与图表标题 (Link & Caption)</div>
    </div>

    <div class="field-grid">
      <div class="field">
        <label for="lnk-color">链接颜色</label>
        <div class="color-input-row">
          <input id="lnk-color" type="color" bind:value={config.blocks.link.fontColor} />
          <input type="text" bind:value={config.blocks.link.fontColor} />
        </div>
      </div>
      <div class="field">
        <label for="cap-color">图注/表注颜色</label>
        <div class="color-input-row">
          <input id="cap-color" type="color" bind:value={config.blocks.caption.fontColor} />
          <input type="text" bind:value={config.blocks.caption.fontColor} />
        </div>
      </div>
    </div>

    <div class="field-grid">
      <div class="toggle-row" style="padding: 2px 0;">
        <span class="toggle-label" style="font-size: 12px;">链接下划线</span>
        <label class="switch">
          <input type="checkbox" bind:checked={config.blocks.link.underline} />
          <span class="slider"></span>
        </label>
      </div>
      <div class="toggle-row" style="padding: 2px 0;">
        <span class="toggle-label" style="font-size: 12px;">图注斜体显示</span>
        <label class="switch">
          <input type="checkbox" bind:checked={config.blocks.caption.italic} />
          <span class="slider"></span>
        </label>
      </div>
    </div>

    <div class="field" style="margin-top: 6px;">
      <label for="cap-align">图注对齐</label>
      <select id="cap-align" bind:value={config.blocks.caption.align}>
        <option value="left">左对齐</option>
        <option value="center">居中</option>
        <option value="right">右对齐</option>
      </select>
    </div>
  </div>
{/if}

<style>
  .heading-scales {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-top: 8px;
  }

  .palette-box {
    background: var(--bg-subtle);
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-sm);
    padding: 10px;
    margin-bottom: 12px;
  }

  .palette-title {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--text-secondary);
    margin-bottom: 7px;
  }

  .token-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 8px;
  }

  .token-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    background: #ffffff;
    border: 1px solid var(--accent-border);
    color: #1e40af;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: grab;
    user-select: none;
    touch-action: none;
    box-shadow: 0 1px 2px rgba(37, 99, 235, 0.08);
    transition: transform 0.12s ease, box-shadow 0.12s ease;
  }

  .token-chip:hover {
    transform: translateY(-1px);
    box-shadow: 0 3px 6px rgba(37, 99, 235, 0.14);
  }

  .token-chip-custom {
    background: #fef3c7;
    border-color: #fcd34d;
    color: #92400e;
  }

  .chip-grip {
    font-size: 11px;
    opacity: 0.55;
  }

  .custom-token-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  .custom-token-bar input {
    flex: 1;
    min-width: 140px;
  }

  .hf-block {
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 10px;
    margin-bottom: 10px;
    background: #ffffff;
  }

  .hf-block:last-child {
    margin-bottom: 0;
  }

  .hf-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .hf-title {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--text-primary);
  }

  .slots-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }

  .drop-slot {
    min-height: 62px;
    border: 1.5px dashed var(--border-strong);
    border-radius: var(--radius-sm);
    padding: 6px;
    background: var(--bg-subtle);
    transition: all 0.15s ease;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .drop-slot.drop-active {
    border-color: var(--accent);
    background: var(--accent-soft);
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.16);
  }

  .drop-slot-label {
    font-size: 10px;
    font-weight: 700;
    color: var(--text-muted);
    text-transform: uppercase;
  }

  .slot-items {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    flex: 1;
    align-items: flex-start;
  }

  .slot-placeholder {
    font-size: 10.5px;
    color: #94a3b8;
    align-self: center;
    margin: auto;
  }

  .placed-chip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    background: var(--accent);
    color: #ffffff;
    border-radius: 5px;
    padding: 2px 5px;
    font-size: 10.5px;
    font-family: var(--font-mono);
    max-width: 100%;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }

  .placed-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 82px;
  }

  .chip-x {
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.85);
    cursor: pointer;
    padding: 0 2px;
    font-size: 12px;
    line-height: 1;
  }

  .chip-x:hover {
    color: #ffffff;
  }
</style>
