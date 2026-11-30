<script lang="ts">
  import { startPointerDrag } from '../lib/pointerDrag';
  import type { CustomRole, SystemFontFamily, ThemeConfig } from '../lib/types';
  import { sanitizeRoleName } from '../lib/yamlGenerator';

  interface Props {
    config: ThemeConfig;
    systemFonts: SystemFontFamily[];
    onNotify: (msg: string) => void;
  }

  let { config = $bindable(), systemFonts, onNotify }: Props = $props();

  let expandedId = $state<string | null>(config.roles[0]?.id ?? null);
  let draggedIdx = $state<number | null>(null);
  let dragOverIdx = $state<number | null>(null);

  function addRole(template?: Partial<CustomRole>) {
    const idx = config.roles.length + 1;
    const id = `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRole: CustomRole = {
      id,
      name: template?.name ?? `custom-style-${idx}`,
      label: template?.label ?? `自定义角色 ${idx}`,
      sampleText: template?.sampleText ?? '这是一段应用了自定义角色样式的演示文本',
      fontFamily: template?.fontFamily ?? '',
      fontColor: template?.fontColor ?? '#1d4ed8',
      useBackground: template?.useBackground ?? true,
      backgroundColor: template?.backgroundColor ?? '#eff6ff',
      fontSize: template?.fontSize ?? '1em',
      fontWeight: template?.fontWeight ?? 'bold',
      fontStyle: template?.fontStyle ?? 'normal',
      textDecoration: template?.textDecoration ?? 'none',
      useBorder: template?.useBorder ?? true,
      borderColor: template?.borderColor ?? '#93c5fd',
      borderWidth: template?.borderWidth ?? 0.75,
      borderRadius: template?.borderRadius ?? 4,
      paddingV: template?.paddingV ?? 1,
      paddingH: template?.paddingH ?? 5,
    };
    config.roles = [...config.roles, newRole];
    expandedId = id;
    onNotify(`已新建角色 [. ${sanitizeRoleName(newRole.name)}]`);
  }

  function duplicateRole(role: CustomRole) {
    const copy: CustomRole = {
      ...structuredClone(role),
      id: `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${role.name}-copy`,
      label: `${role.label} (副本)`,
    };
    config.roles = [...config.roles, copy];
    expandedId = copy.id;
  }

  function removeRole(id: string) {
    config.roles = config.roles.filter((r) => r.id !== id);
    if (expandedId === id) {
      expandedId = config.roles[0]?.id ?? null;
    }
  }

  function copyRoleSyntax(role: CustomRole) {
    const safe = sanitizeRoleName(role.name);
    const snippet = `[.${safe}]#${role.sampleText}#`;
    navigator.clipboard?.writeText(snippet);
    onNotify(`已复制 AsciiDoc 语法：${snippet}`);
  }

  function rolePreviewCss(role: CustomRole): string {
    const font = role.fontFamily
      ? `"${role.fontFamily}", "${config.fonts.baseFamily}", sans-serif`
      : `"${config.fonts.baseFamily}", sans-serif`;
    const bg = role.useBackground ? role.backgroundColor : 'transparent';
    const border = role.useBorder ? `${role.borderWidth}px solid ${role.borderColor}` : 'none';
    const pad = role.useBackground || role.useBorder ? `${role.paddingV}px ${role.paddingH}px` : '0';
    return [
      `font-family: ${font}`,
      `color: ${role.fontColor}`,
      `background-color: ${bg}`,
      `font-size: ${role.fontSize || '1em'}`,
      `font-weight: ${role.fontWeight}`,
      `font-style: ${role.fontStyle}`,
      `text-decoration: ${role.textDecoration}`,
      `border: ${border}`,
      `border-radius: ${role.borderRadius}px`,
      `padding: ${pad}`,
    ].join('; ');
  }

  function handleRolePointerDown(e: PointerEvent, idx: number, role: CustomRole) {
    if ((e.target as HTMLElement)?.closest('button, input, select, textarea')) return;
    draggedIdx = idx;
    startPointerDrag({
      event: e,
      label: `⋮⋮ .${sanitizeRoleName(role.name)}`,
      payload: idx,
      targetAttr: 'data-role-drop-idx',
      onHoverChange: (val) => {
        dragOverIdx = val !== null ? Number(val) : null;
      },
      onDrop: (val, fromIdx) => {
        const toIdx = Number(val);
        if (Number.isNaN(toIdx) || fromIdx === toIdx) return;
        const next = [...config.roles];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        config.roles = next;
      },
      onEnd: () => {
        draggedIdx = null;
        dragOverIdx = null;
      },
    });
  }
</script>

<div class="section-card">
  <div class="section-header">
    <div class="section-title">🎭 自定义角色管理器 (Custom Roles)</div>
    <button type="button" class="btn btn-sm btn-primary" onclick={() => addRole()}>
      + 新建角色
    </button>
  </div>
  <p class="section-hint">
    自由创建、命名、增删及 <strong>拖拽排序</strong> AsciiDoc 角色。在文档中用 <code>[.角色名]#文本#</code> 即可调用对应样式。
  </p>

  <div class="quick-templates">
    <span class="qt-label">快捷模板：</span>
    <button
      type="button"
      class="btn btn-xs"
      onclick={() =>
        addRole({
          name: 'kbd-chip',
          label: '快捷键按键',
          sampleText: 'Ctrl + Shift + P',
          fontFamily: config.fonts.monoFamily,
          fontColor: '#0f172a',
          useBackground: true,
          backgroundColor: '#f1f5f9',
          fontSize: '0.88em',
          fontWeight: 'bold',
          useBorder: true,
          borderColor: '#94a3b8',
          borderWidth: 1,
          borderRadius: 4,
          paddingV: 1,
          paddingH: 5,
        })}
    >
      + 按键胶囊
    </button>
    <button
      type="button"
      class="btn btn-xs"
      onclick={() =>
        addRole({
          name: 'success-pill',
          label: '通过状态',
          sampleText: '已验证 PASS',
          fontColor: '#065f46',
          useBackground: true,
          backgroundColor: '#d1fae5',
          fontSize: '0.88em',
          fontWeight: 'bold',
          useBorder: true,
          borderColor: '#6ee7b7',
          borderRadius: 8,
        })}
    >
      + 绿标状态
    </button>
    <button
      type="button"
      class="btn btn-xs"
      onclick={() =>
        addRole({
          name: 'deprecated',
          label: '废弃删除线',
          sampleText: '旧版配置键已弃用',
          fontColor: '#64748b',
          useBackground: false,
          fontWeight: 'normal',
          fontStyle: 'italic',
          textDecoration: 'line-through',
          useBorder: false,
        })}
    >
      + 废弃删除线
    </button>
  </div>
</div>

<div class="roles-list">
  {#if config.roles.length === 0}
    <div class="section-card empty-roles">
      暂无自定义角色，点击上方「+ 新建角色」即可创建一个专属样式！
    </div>
  {:else}
    {#each config.roles as role, idx (role.id)}
      {@const safeName = sanitizeRoleName(role.name)}
      {@const isOpen = expandedId === role.id}
      <div
        class="role-card"
        class:dragging-source={draggedIdx === idx}
        class:drag-over={dragOverIdx === idx && draggedIdx !== idx}
        class:open={isOpen}
        data-role-drop-idx={idx}
        role="listitem"
      >
        <div
          class="role-card-header"
          role="presentation"
          onpointerdown={(e) => handleRolePointerDown(e, idx, role)}
        >
          <span
            class="drag-handle"
            role="button"
            tabindex="0"
            aria-label="按住拖拽调整角色顺序"
            title="按住拖拽调整角色顺序"
            onpointerdown={(e) => {
              e.stopPropagation();
              draggedIdx = idx;
              startPointerDrag({
                event: e,
                label: `⋮⋮ .${safeName}`,
                payload: idx,
                targetAttr: 'data-role-drop-idx',
                onHoverChange: (val) => (dragOverIdx = val !== null ? Number(val) : null),
                onDrop: (val, fromIdx) => {
                  const toIdx = Number(val);
                  if (Number.isNaN(toIdx) || fromIdx === toIdx) return;
                  const next = [...config.roles];
                  const [moved] = next.splice(fromIdx, 1);
                  next.splice(toIdx, 0, moved);
                  config.roles = next;
                },
                onEnd: () => {
                  draggedIdx = null;
                  dragOverIdx = null;
                },
              });
            }}
          >⋮⋮</span>
          <button
            type="button"
            class="role-toggle-btn"
            onclick={() => (expandedId = isOpen ? null : role.id)}
          >
            <span class="role-code">.{safeName}</span>
            <span class="role-label-text">{role.label}</span>
          </button>
          <div class="role-head-actions">
            <button
              type="button"
              class="btn btn-xs"
              onclick={() => copyRoleSyntax(role)}
              title="复制 AsciiDoc 语法"
            >
              复制语法
            </button>
            <button
              type="button"
              class="btn btn-xs"
              onclick={() => duplicateRole(role)}
              title="复制此角色"
            >
              克隆
            </button>
            <button
              type="button"
              class="btn btn-xs btn-danger"
              onclick={() => removeRole(role.id)}
              title="删除此角色"
            >
              删除
            </button>
          </div>
        </div>

        <div class="role-mini-preview">
          <span style={rolePreviewCss(role)}>{role.sampleText || '示例文本'}</span>
          <code class="syntax-hint">[.{safeName}]#...#</code>
        </div>

        {#if isOpen}
          <div class="role-editor-body">
            <div class="field-grid">
              <div class="field">
                <label for={`r-name-${role.id}`}>角色标识名 (YAML 键名)</label>
                <input
                  id={`r-name-${role.id}`}
                  type="text"
                  placeholder="如：highlight, tag-blue"
                  bind:value={role.name}
                />
              </div>
              <div class="field">
                <label for={`r-label-${role.id}`}>中文备注名</label>
                <input id={`r-label-${role.id}`} type="text" bind:value={role.label} />
              </div>
            </div>

            <div class="field">
              <label for={`r-sample-${role.id}`}>预览示例文本</label>
              <input id={`r-sample-${role.id}`} type="text" bind:value={role.sampleText} />
            </div>

            <div class="field-grid">
              <div class="field">
                <label for={`r-font-${role.id}`}>专属字体（留空继承主字体）</label>
                <select id={`r-font-${role.id}`} bind:value={role.fontFamily}>
                  <option value="">继承正文主字体 ({config.fonts.baseFamily})</option>
                  {#each systemFonts as f (f.family)}
                    <option value={f.family}>
                      {f.supportsCjk ? '[中] ' : ''}{f.displayName}
                    </option>
                  {/each}
                </select>
              </div>
              <div class="field">
                <label for={`r-size-${role.id}`}>字号（如 1em / 0.9em / 11pt）</label>
                <input id={`r-size-${role.id}`} type="text" bind:value={role.fontSize} />
              </div>
            </div>

            <div class="field-grid-3">
              <div class="field">
                <label for={`r-weight-${role.id}`}>粗细</label>
                <select id={`r-weight-${role.id}`} bind:value={role.fontWeight}>
                  <option value="normal">常规 (Normal)</option>
                  <option value="bold">加粗 (Bold)</option>
                </select>
              </div>
              <div class="field">
                <label for={`r-style-${role.id}`}>斜体</label>
                <select id={`r-style-${role.id}`} bind:value={role.fontStyle}>
                  <option value="normal">正常 (Normal)</option>
                  <option value="italic">斜体 (Italic)</option>
                </select>
              </div>
              <div class="field">
                <label for={`r-deco-${role.id}`}>装饰线</label>
                <select id={`r-deco-${role.id}`} bind:value={role.textDecoration}>
                  <option value="none">无</option>
                  <option value="underline">下划线</option>
                  <option value="line-through">删除线</option>
                </select>
              </div>
            </div>

            <div class="field-grid">
              <div class="field">
                <label for={`r-fg-${role.id}`}>文字颜色</label>
                <div class="color-input-row">
                  <input id={`r-fg-${role.id}`} type="color" bind:value={role.fontColor} />
                  <input type="text" bind:value={role.fontColor} />
                </div>
              </div>

              <div class="field">
                <label for={`r-bg-${role.id}`}>
                  <span>背景填充</span>
                  <input type="checkbox" bind:checked={role.useBackground} />
                </label>
                {#if role.useBackground}
                  <div class="color-input-row">
                    <input id={`r-bg-${role.id}`} type="color" bind:value={role.backgroundColor} />
                    <input type="text" bind:value={role.backgroundColor} />
                  </div>
                {:else}
                  <div class="muted-placeholder">透明背景</div>
                {/if}
              </div>
            </div>

            <div class="field-grid">
              <div class="field">
                <label for={`r-bcol-${role.id}`}>
                  <span>启用边框</span>
                  <input type="checkbox" bind:checked={role.useBorder} />
                </label>
                {#if role.useBorder}
                  <div class="color-input-row">
                    <input id={`r-bcol-${role.id}`} type="color" bind:value={role.borderColor} />
                    <input type="text" bind:value={role.borderColor} />
                  </div>
                {:else}
                  <div class="muted-placeholder">无边框</div>
                {/if}
              </div>

              <div class="field">
                <label for={`r-rad-${role.id}`}>
                  圆角 <span class="field-val">{role.borderRadius}px</span>
                </label>
                <input id={`r-rad-${role.id}`} type="range" min="0" max="14" step="1" bind:value={role.borderRadius} />
              </div>
            </div>

            {#if role.useBackground || role.useBorder}
              <div class="field-grid-3">
                <div class="field">
                  <label for={`r-bw-${role.id}`}>边框宽 (pt)</label>
                  <input
                    id={`r-bw-${role.id}`}
                    type="number"
                    min="0.25"
                    max="4"
                    step="0.25"
                    bind:value={role.borderWidth}
                  />
                </div>
                <div class="field">
                  <label for={`r-pv-${role.id}`}>上下内边距</label>
                  <input id={`r-pv-${role.id}`} type="number" min="0" max="10" step="1" bind:value={role.paddingV} />
                </div>
                <div class="field">
                  <label for={`r-ph-${role.id}`}>左右内边距</label>
                  <input id={`r-ph-${role.id}`} type="number" min="0" max="16" step="1" bind:value={role.paddingH} />
                </div>
              </div>
            {/if}
          </div>
        {/if}
      </div>
    {/each}
  {/if}
</div>

<style>
  .quick-templates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .qt-label {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-muted);
  }

  .roles-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .empty-roles {
    text-align: center;
    color: var(--text-muted);
    font-size: 12.5px;
    padding: 24px 12px;
  }

  .role-card {
    background: #ffffff;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    overflow: hidden;
    box-shadow: var(--shadow-sm);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .role-card.open {
    border-color: var(--accent-border);
  }

  .role-card.drag-over {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.2);
  }

  .role-card-header {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 9px 10px;
    background: var(--bg-subtle);
    border-bottom: 1px solid var(--border);
  }

  .role-toggle-btn {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    text-align: left;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    font-family: inherit;
  }

  .role-code {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 2px 6px;
    border-radius: 5px;
  }

  .role-label-text {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .role-head-actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
  }

  .role-mini-preview {
    padding: 9px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: #ffffff;
  }

  .syntax-hint {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--text-muted);
    background: var(--bg-subtle);
    padding: 2px 6px;
    border-radius: 4px;
    flex-shrink: 0;
  }

  .role-editor-body {
    padding: 12px;
    border-top: 1px dashed var(--border);
    background: #fcfdff;
  }

  .muted-placeholder {
    font-size: 11.5px;
    color: #94a3b8;
    padding: 6px 8px;
    border: 1px dashed var(--border);
    border-radius: var(--radius-sm);
    text-align: center;
  }
</style>
