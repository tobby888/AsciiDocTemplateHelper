<script lang="ts">
  import { onMount } from 'svelte';
  import CodeInspectorPane from './components/CodeInspectorPane.svelte';
  import CustomRolesPanel from './components/CustomRolesPanel.svelte';
  import FontPickerPanel from './components/FontPickerPanel.svelte';
  import HeadingsAndBlocksPanel from './components/HeadingsAndBlocksPanel.svelte';
  import PageAndTypographyPanel from './components/PageAndTypographyPanel.svelte';
  import PreviewPane from './components/PreviewPane.svelte';
  import {
    generateLatexPreamble,
    generateMakefile,
    generatePowerShellScript,
  } from './lib/buildScripts';
  import { generatePreviewLatexDocument } from './lib/latexPreviewGenerator';
  import { createBaseConfig, THEME_PRESETS } from './lib/presets';
  import { generateSampleAdoc, generateSampleDocument } from './lib/sampleContent';
  import {
    exportProjectBundle,
    isTauriRuntime,
    saveSingleTextFile,
    scanSystemFonts,
  } from './lib/tauriBridge';
  import type { FontScanResult, SampleStyle, ThemeConfig, ThemePreset } from './lib/types';
  import { collectTtcExtractions, computeFontsDir, generateThemeYaml } from './lib/yamlGenerator';

  type NavSection = 'page' | 'fonts' | 'headings' | 'blocks' | 'roles';

  let activeNav = $state<NavSection>('fonts');
  let activePresetId = $state<string>('tech-modern');
  let config = $state<ThemeConfig>(createBaseConfig());

  let scanResult = $state<FontScanResult | null>(null);
  let scanning = $state(false);

  let sampleStyle = $state<SampleStyle>('zh-tech');
  let sampleSeed = $state(0);

  let showInspector = $state(true);
  let editorWidth = $state(430);
  let inspectorWidth = $state(410);
  let draggingPane = $state<'editor' | 'inspector' | null>(null);

  let toastMsg = $state<string | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function notify(msg: string) {
    toastMsg = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMsg = null;
    }, 3200);
  }

  async function runFontScan(silent = false) {
    scanning = true;
    try {
      const res = await scanSystemFonts();
      scanResult = res;

      // Auto-pick best installed CJK & Mono fonts if current defaults aren't installed
      const names = new Set(res.fonts.map((f) => f.family.toLowerCase()));
      if (!names.has(config.fonts.baseFamily.toLowerCase())) {
        const preferredCjk =
          res.fonts.find((f) => f.supportsCjk && /yahei|noto sans cjk|source han sans|pingfang|simsun/i.test(f.family)) ??
          res.fonts.find((f) => f.supportsCjk);
        if (preferredCjk) {
          config.fonts.baseFamily = preferredCjk.family;
          if (config.fonts.headingFollowBase) {
            config.fonts.headingFamily = preferredCjk.family;
          }
        }
      }
      if (!names.has(config.fonts.monoFamily.toLowerCase())) {
        const preferredMono = res.fonts.find((f) => f.isMonospace);
        if (preferredMono) {
          config.fonts.monoFamily = preferredMono.family;
        }
      }

      if (!silent) {
        notify(`扫描完成：共 ${res.fonts.length} 个字体族（含 ${res.cjkCount} 个中文字体）`);
      }
    } catch (err) {
      notify(`字体扫描失败：${String(err)}`);
    } finally {
      scanning = false;
    }
  }

  onMount(() => {
    runFontScan(true);
  });

  const systemFonts = $derived(scanResult?.fonts ?? []);
  const sampleDoc = $derived(generateSampleDocument(sampleStyle, sampleSeed));
  const computedFontsDir = $derived(computeFontsDir(config, systemFonts));
  const ttcExtractions = $derived(collectTtcExtractions(config, systemFonts));
  const yamlText = $derived(generateThemeYaml(config, systemFonts));
  const adocText = $derived(generateSampleAdoc(config, sampleDoc, computedFontsDir));
  const ps1Text = $derived(generatePowerShellScript(config, computedFontsDir));
  const makefileText = $derived(generateMakefile(config, computedFontsDir));
  const latexPreambleText = $derived(generateLatexPreamble(config));
  const previewLatexText = $derived(generatePreviewLatexDocument(config, sampleDoc));

  function applyPreset(preset: ThemePreset) {
    const next = structuredClone(preset.config);
    // Keep user's already-configured font choices if preset font is unavailable
    const installed = new Set(systemFonts.map((f) => f.family.toLowerCase()));
    if (installed.size > 0 && !installed.has(next.fonts.baseFamily.toLowerCase())) {
      next.fonts.baseFamily = config.fonts.baseFamily;
    }
    if (installed.size > 0 && !installed.has(next.fonts.headingFamily.toLowerCase())) {
      next.fonts.headingFamily = config.fonts.headingFamily;
    }
    if (installed.size > 0 && !installed.has(next.fonts.monoFamily.toLowerCase())) {
      next.fonts.monoFamily = config.fonts.monoFamily;
    }
    config = next;
    activePresetId = preset.id;
    notify(`已应用预设主题：${preset.name}`);
  }

  function resetAll() {
    config = createBaseConfig();
    activePresetId = THEME_PRESETS[0].id;
    notify('已重置为默认主题配置');
  }

  async function handleCopy(label: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      notify(`已复制 ${label} 到剪贴板`);
    } catch {
      notify('复制失败，请手动选中代码复制');
    }
  }

  async function handleSaveSingle(
    filename: string,
    content: string,
    filterName: string,
    exts: string[]
  ) {
    try {
      const saved = await saveSingleTextFile(filename, content, filterName, exts);
      if (saved) notify(`已保存文件：${saved}`);
    } catch (err) {
      notify(`保存失败：${String(err)}`);
    }
  }

  async function handleExportBundle() {
    try {
      const themeFile = `${config.meta.themeName}-theme.yml`;
      const docFile = config.meta.docFilename || 'sample.adoc';
      const result = await exportProjectBundle(
        [
          { relativePath: themeFile, content: yamlText },
          { relativePath: docFile, content: adocText },
          { relativePath: 'build.ps1', content: ps1Text },
          { relativePath: 'Makefile', content: makefileText },
          { relativePath: 'latex-preamble.tex', content: latexPreambleText },
        ],
        ttcExtractions
      );
      if (result) {
        notify(`导出成功（${result.filesWritten.length} 个文件）→ ${result.targetDir}`);
      }
    } catch (err) {
      notify(`导出项目包失败：${String(err)}`);
    }
  }

  // Resizable Split Panes (Pointer Events for rock-solid WebView2 drag)
  function startResize(e: PointerEvent, pane: 'editor' | 'inspector') {
    if (e.button !== 0) return;
    e.preventDefault();
    draggingPane = pane;
    const prevSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const onMove = (ev: PointerEvent) => {
      if (pane === 'editor') {
        editorWidth = Math.min(620, Math.max(320, ev.clientX - 74));
      } else {
        inspectorWidth = Math.min(620, Math.max(300, window.innerWidth - ev.clientX));
      }
    };
    const onUp = () => {
      draggingPane = null;
      document.body.style.userSelect = prevSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
  }
</script>

<div class="studio-shell">
  <!-- Top Bar -->
  <header class="topbar">
    <div class="brand">
      <div class="brand-logo">A</div>
      <div>
        <div class="brand-title">AsciiDoc Theme Studio</div>
        <div class="brand-sub">
          可视化 YAML 主题配置 · 中文字体适配 · 双路径 PDF/LaTeX 构建
          {#if !isTauriRuntime()} · (Web 预览模式){/if}
        </div>
      </div>
    </div>

    <div class="topbar-actions">
      <button type="button" class="btn btn-dark btn-sm" onclick={resetAll}>
        ↺ 重置默认
      </button>
      <button
        type="button"
        class="btn btn-dark btn-sm"
        onclick={() => (showInspector = !showInspector)}
      >
        {showInspector ? '◧ 隐藏代码栏' : '◨ 显示 YAML / 脚本栏'}
      </button>
      <button
        type="button"
        class="btn btn-dark btn-sm"
        onclick={() => handleCopy(`${config.meta.themeName}-theme.yml`, yamlText)}
      >
        📋 复制 YAML
      </button>
      <button type="button" class="btn btn-primary btn-sm" onclick={handleExportBundle}>
        📦 一键导出项目包
      </button>
    </div>
  </header>

  <div class="workspace-body">
    <!-- Left Navigation Rail -->
    <nav class="nav-rail" aria-label="主题配置分类">
      <button
        type="button"
        class="nav-item"
        class:active={activeNav === 'fonts'}
        onclick={() => (activeNav = 'fonts')}
      >
        <span class="nav-icon">🔤</span>
        <span>中文字体</span>
      </button>

      <button
        type="button"
        class="nav-item"
        class:active={activeNav === 'page'}
        onclick={() => (activeNav = 'page')}
      >
        <span class="nav-icon">📄</span>
        <span>页面封面</span>
      </button>

      <button
        type="button"
        class="nav-item"
        class:active={activeNav === 'headings'}
        onclick={() => (activeNav = 'headings')}
      >
        <span class="nav-icon">🧲</span>
        <span>标题页眉</span>
      </button>

      <button
        type="button"
        class="nav-item"
        class:active={activeNav === 'blocks'}
        onclick={() => (activeNav = 'blocks')}
      >
        <span class="nav-icon">🧱</span>
        <span>块级元素</span>
      </button>

      <button
        type="button"
        class="nav-item"
        class:active={activeNav === 'roles'}
        onclick={() => (activeNav = 'roles')}
      >
        <span class="nav-icon">🎭</span>
        <span>自定义角色</span>
      </button>
    </nav>

    <!-- Left Configuration Editor Pane -->
    <aside class="editor-pane" style:width={`${editorWidth}px`}>
      <div class="pane-scroll">
        {#if activeNav === 'fonts'}
          <FontPickerPanel
            bind:config
            {scanResult}
            {scanning}
            {computedFontsDir}
            onRescan={() => runFontScan(false)}
          />
        {:else if activeNav === 'page'}
          <PageAndTypographyPanel
            bind:config
            {activePresetId}
            onApplyPreset={applyPreset}
          />
        {:else if activeNav === 'headings'}
          <HeadingsAndBlocksPanel bind:config mode="headings-hf" />
        {:else if activeNav === 'blocks'}
          <HeadingsAndBlocksPanel bind:config mode="blocks" />
        {:else if activeNav === 'roles'}
          <CustomRolesPanel bind:config {systemFonts} onNotify={notify} />
        {/if}
      </div>
    </aside>

    <!-- Drag Handle: Editor <-> Preview -->
    <button
      type="button"
      class="split-handle"
      class:dragging={draggingPane === 'editor'}
      aria-label="左右拖拽调整配置栏宽度"
      title="左右拖拽调整配置栏宽度"
      onpointerdown={(e) => startResize(e, 'editor')}
    ></button>

    <!-- Center Live Compiled PDF Preview -->
    <main class="preview-column">
      <PreviewPane
        {config}
        {sampleStyle}
        themeYaml={yamlText}
        sampleAdoc={adocText}
        latexSource={previewLatexText}
        {computedFontsDir}
        {ttcExtractions}
        onStyleChange={(s) => (sampleStyle = s)}
        onRandomize={() => {
          sampleSeed += 1;
          notify('已随机刷新预览文档示例文本，正在重新编译 PDF');
        }}
        onNotify={notify}
      />
    </main>

    <!-- Right Resizable YAML & Build Script Inspector -->
    {#if showInspector}
      <button
        type="button"
        class="split-handle"
        class:dragging={draggingPane === 'inspector'}
        aria-label="左右拖拽调整代码栏宽度"
        title="左右拖拽调整代码栏宽度"
        onpointerdown={(e) => startResize(e, 'inspector')}
      ></button>

      <aside class="inspector-pane" style:width={`${inspectorWidth}px`}>
        <CodeInspectorPane
          bind:config
          {yamlText}
          {adocText}
          {ps1Text}
          {makefileText}
          {latexPreambleText}
          onCopy={handleCopy}
          onSaveSingle={handleSaveSingle}
          onExportBundle={handleExportBundle}
        />
      </aside>
    {/if}
  </div>

  {#if toastMsg}
    <div class="toast" role="status">
      <span>✅</span>
      <span>{toastMsg}</span>
    </div>
  {/if}
</div>
