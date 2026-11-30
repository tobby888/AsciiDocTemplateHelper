<script lang="ts">
  import type { ThemeConfig } from '../lib/types';

  interface Props {
    config: ThemeConfig;
    yamlText: string;
    adocText: string;
    ps1Text: string;
    makefileText: string;
    latexPreambleText: string;
    onCopy: (label: string, content: string) => void;
    onSaveSingle: (filename: string, content: string, filterName: string, exts: string[]) => void;
    onExportBundle: () => void;
  }

  let {
    config = $bindable(),
    yamlText,
    adocText,
    ps1Text,
    makefileText,
    latexPreambleText,
    onCopy,
    onSaveSingle,
    onExportBundle,
  }: Props = $props();

  type TabId = 'yaml' | 'adoc' | 'ps1' | 'makefile' | 'latex';
  let activeTab = $state<TabId>('yaml');

  const activeMeta = $derived.by(() => {
    switch (activeTab) {
      case 'yaml':
        return {
          label: `${config.meta.themeName}-theme.yml`,
          content: yamlText,
          filterName: 'YAML Theme',
          exts: ['yml', 'yaml'],
        };
      case 'adoc':
        return {
          label: config.meta.docFilename || 'sample.adoc',
          content: adocText,
          filterName: 'AsciiDoc Document',
          exts: ['adoc'],
        };
      case 'ps1':
        return {
          label: 'build.ps1',
          content: ps1Text,
          filterName: 'PowerShell Script',
          exts: ['ps1'],
        };
      case 'makefile':
        return {
          label: 'Makefile',
          content: makefileText,
          filterName: 'Makefile',
          exts: ['mk', ''],
        };
      case 'latex':
        return {
          label: 'latex-preamble.tex',
          content: latexPreambleText,
          filterName: 'LaTeX Preamble',
          exts: ['tex'],
        };
    }
  });
</script>

<div class="inspector-header">
  <div class="tab-bar">
    <button class:active={activeTab === 'yaml'} onclick={() => (activeTab = 'yaml')}>
      YAML 主题
    </button>
    <button class:active={activeTab === 'adoc'} onclick={() => (activeTab = 'adoc')}>
      示例 .adoc
    </button>
    <button class:active={activeTab === 'ps1'} onclick={() => (activeTab = 'ps1')}>
      Win PS1
    </button>
    <button class:active={activeTab === 'makefile'} onclick={() => (activeTab = 'makefile')}>
      Linux Make
    </button>
    <button class:active={activeTab === 'latex'} onclick={() => (activeTab = 'latex')}>
      XeLaTeX
    </button>
  </div>
</div>

<div class="meta-strip">
  <label class="meta-mini">
    <span>主题名</span>
    <input type="text" bind:value={config.meta.themeName} />
  </label>
  <label class="meta-mini">
    <span>文档名</span>
    <input type="text" bind:value={config.meta.docFilename} />
  </label>
  <label class="meta-mini">
    <span>输出目录</span>
    <input type="text" bind:value={config.meta.outputDir} />
  </label>
</div>

<div class="code-action-bar">
  <span class="file-pill">{activeMeta.label}</span>
  <div class="action-btns">
    <button
      type="button"
      class="btn btn-xs btn-dark"
      onclick={() => onCopy(activeMeta.label, activeMeta.content)}
    >
      📋 复制
    </button>
    <button
      type="button"
      class="btn btn-xs btn-dark"
      onclick={() =>
        onSaveSingle(activeMeta.label, activeMeta.content, activeMeta.filterName, activeMeta.exts)}
    >
      💾 另存此文件
    </button>
  </div>
</div>

<div class="code-scroll">
  <pre><code>{activeMeta.content}</code></pre>
</div>

<div class="inspector-footer">
  <button type="button" class="btn btn-primary bundle-btn" onclick={onExportBundle}>
    📦 一键导出整套项目包（YAML + .adoc + PS1 + Makefile + TeX）
  </button>
</div>

<style>
  .inspector-header {
    padding: 8px 10px 0;
    background: #0b1120;
    border-bottom: 1px solid #1e293b;
  }

  .tab-bar {
    display: flex;
    gap: 4px;
    overflow-x: auto;
  }

  .tab-bar button {
    border: none;
    background: transparent;
    color: #94a3b8;
    padding: 7px 10px;
    font-size: 11.5px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
    transition: color 0.15s ease, border-color 0.15s ease;
  }

  .tab-bar button:hover {
    color: #f8fafc;
  }

  .tab-bar button.active {
    color: #60a5fa;
    border-bottom-color: #3b82f6;
  }

  .meta-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    padding: 8px 10px;
    background: #111827;
    border-bottom: 1px solid #1e293b;
  }

  .meta-mini {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 10.5px;
    color: #94a3b8;
  }

  .meta-mini input {
    background: #1e293b;
    border-color: #334155;
    color: #f8fafc;
    font-size: 11.5px;
    padding: 4px 6px;
    font-family: var(--font-mono);
  }

  .code-action-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 10px;
    background: #0f172a;
    border-bottom: 1px solid #1e293b;
    gap: 8px;
  }

  .file-pill {
    font-family: var(--font-mono);
    font-size: 11.5px;
    color: #93c5fd;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .action-btns {
    display: flex;
    gap: 5px;
    flex-shrink: 0;
  }

  .code-scroll {
    flex: 1;
    overflow: auto;
    padding: 12px;
    background: #0b1120;
  }

  .code-scroll pre {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 11.5px;
    line-height: 1.55;
    color: #e2e8f0;
    white-space: pre;
    tab-size: 2;
  }

  .inspector-footer {
    padding: 10px;
    background: #0f172a;
    border-top: 1px solid #1e293b;
  }

  .bundle-btn {
    width: 100%;
    padding: 9px 12px;
    font-size: 12px;
  }
</style>
