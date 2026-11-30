<script lang="ts">
  import * as pdfjsLib from 'pdfjs-dist';
  import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
  import { onDestroy, onMount, tick } from 'svelte';
  import {
    compilePreviewPdf,
    detectPreviewEngines,
    openPreviewPdfExternal,
    saveCompiledPdf,
  } from '../lib/tauriBridge';
  import type {
    CompilePreviewResult,
    PreviewEngineChoice,
    PreviewEnginesInfo,
    SampleStyle,
    ThemeConfig,
    TtcExtractionItem,
  } from '../lib/types';

  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

  interface Props {
    config: ThemeConfig;
    sampleStyle: SampleStyle;
    themeYaml: string;
    sampleAdoc: string;
    latexSource: string;
    computedFontsDir: string;
    ttcExtractions: TtcExtractionItem[];
    onStyleChange: (style: SampleStyle) => void;
    onRandomize: () => void;
    onNotify: (msg: string) => void;
  }

  let {
    config,
    sampleStyle,
    themeYaml,
    sampleAdoc,
    latexSource,
    computedFontsDir,
    ttcExtractions,
    onStyleChange,
    onRandomize,
    onNotify,
  }: Props = $props();

  let engines = $state<PreviewEnginesInfo | null>(null);
  let selectedEngine = $state<PreviewEngineChoice>('auto');
  let autoCompile = $state(true);

  let compiling = $state(false);
  let pendingCompile = $state(false);
  let compileError = $state<string | null>(null);
  let compileResult = $state<CompilePreviewResult | null>(null);
  let showLogs = $state(false);

  let zoom = $state(1.0);
  let pageCount = $state(0);
  let pagesContainer: HTMLDivElement | null = $state(null);
  let stageEl: HTMLDivElement | null = $state(null);

  let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  let pdfLoadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
  let compileSeq = 0;
  let renderSeq = 0;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastCompiledSignature = '';

  function base64ToUint8Array(b64: string): Uint8Array {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async function renderAllPages(doc: pdfjsLib.PDFDocumentProxy, scale: number) {
    const myRender = ++renderSeq;
    await tick();
    if (!pagesContainer || myRender !== renderSeq) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const fragment = document.createDocumentFragment();

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      if (myRender !== renderSeq) return;
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale });

      const wrapper = document.createElement('div');
      wrapper.className = 'pdf-page-card';

      const canvas = document.createElement('canvas');
      canvas.className = 'pdf-page-canvas';
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        }).promise;
      }

      if (myRender !== renderSeq) return;

      const label = document.createElement('div');
      label.className = 'pdf-page-label';
      label.textContent = `第 ${pageNum} 页 / 共 ${doc.numPages} 页`;

      wrapper.appendChild(canvas);
      wrapper.appendChild(label);
      fragment.appendChild(wrapper);
    }

    if (myRender !== renderSeq || !pagesContainer) return;
    pagesContainer.replaceChildren(fragment);
  }

  async function loadPdfFromBase64(b64: string) {
    const bytes = base64ToUint8Array(b64);
    const prevTask = pdfLoadingTask;
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    const nextDoc = await loadingTask.promise;
    pdfLoadingTask = loadingTask;
    pdfDoc = nextDoc;
    pageCount = nextDoc.numPages;

    await renderAllPages(nextDoc, zoom);
    if (prevTask) {
      prevTask.destroy().catch(() => {});
    }
  }

  async function runCompile(manual = false) {
    const sig = `${selectedEngine}::${config.meta.themeName}::${config.document.toc}::${computedFontsDir}::${themeYaml}::${sampleAdoc}::${latexSource}`;
    if (!manual && sig === lastCompiledSignature && compileResult) {
      pendingCompile = false;
      return;
    }

    const seq = ++compileSeq;
    pendingCompile = false;
    compiling = true;
    compileError = null;

    try {
      const res = await compilePreviewPdf({
        engine: selectedEngine,
        themeName: config.meta.themeName,
        themeYaml,
        sampleAdoc,
        latexSource,
        fontsDir: computedFontsDir,
        scripts: config.document.scripts,
        twoPass: config.document.toc || config.footer.enabled,
        ttcExtractions,
      });

      if (seq !== compileSeq) return;

      lastCompiledSignature = sig;
      compileResult = res;
      await loadPdfFromBase64(res.pdfBase64);

      if (manual) {
        onNotify(
          `PDF 编译完成（${res.engineUsed} · ${(res.durationMs / 1000).toFixed(2)}s · ${pageCount} 页）`
        );
      }
    } catch (err) {
      if (seq !== compileSeq) return;
      compileError = String(err);
    } finally {
      if (seq === compileSeq) {
        compiling = false;
      }
    }
  }

  function scheduleAutoCompile() {
    if (!autoCompile) return;
    pendingCompile = true;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      runCompile(false);
    }, 650);
  }

  async function fitWidth() {
    if (!pdfDoc || !stageEl) return;
    const firstPage = await pdfDoc.getPage(1);
    const unscaled = firstPage.getViewport({ scale: 1 });
    const available = Math.max(320, stageEl.clientWidth - 64);
    zoom = Number(Math.min(1.8, Math.max(0.5, available / unscaled.width)).toFixed(2));
    await renderAllPages(pdfDoc, zoom);
  }

  async function changeZoom(delta: number) {
    zoom = Number(Math.min(2.0, Math.max(0.5, zoom + delta)).toFixed(2));
    if (pdfDoc) {
      await renderAllPages(pdfDoc, zoom);
    }
  }

  async function handleOpenExternal() {
    if (!compileResult) return;
    try {
      await openPreviewPdfExternal(compileResult.pdfPath);
    } catch (err) {
      onNotify(`打开外部 PDF 失败：${String(err)}`);
    }
  }

  async function handleSavePdf() {
    if (!compileResult) return;
    try {
      const saved = await saveCompiledPdf(
        compileResult.pdfPath,
        `${config.meta.themeName || 'preview'}.pdf`
      );
      if (saved) onNotify(`已保存编译后的 PDF：${saved}`);
    } catch (err) {
      onNotify(`保存 PDF 失败：${String(err)}`);
    }
  }

  onMount(async () => {
    engines = await detectPreviewEngines();
    await runCompile(false);
  });

  onDestroy(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (pdfLoadingTask) pdfLoadingTask.destroy().catch(() => {});
  });

  // Automatically recompile PDF whenever theme/content/engine changes
  $effect(() => {
    // Track reactive dependencies explicitly
    void themeYaml;
    void sampleAdoc;
    void latexSource;
    void computedFontsDir;
    void selectedEngine;
    void config.document.toc;
    if (engines) {
      scheduleAutoCompile();
    }
  });
</script>

<div class="pdf-toolbar">
  <div class="tb-group">
    <select
      aria-label="选择 PDF 编译引擎"
      class="engine-select"
      bind:value={selectedEngine}
      title="选择用于实时预览的真实 PDF 编译引擎"
    >
      <option value="auto">
        自动引擎 ({engines?.recommendedEngine === 'asciidoctor-pdf'
          ? 'asciidoctor-pdf'
          : engines?.recommendedEngine === 'xelatex'
            ? 'XeLaTeX'
            : '未检测到'})
      </option>
      <option value="asciidoctor-pdf" disabled={engines ? !engines.hasAsciidoctorPdf : false}>
        {engines?.hasAsciidoctorPdf ? '🟢' : '⚪'} asciidoctor-pdf（原生 YAML）
      </option>
      <option value="xelatex" disabled={engines ? !engines.hasXelatex : false}>
        {engines?.hasXelatex ? '🟢' : '⚪'} XeLaTeX（TeX 实时编译）
      </option>
    </select>

    <select
      aria-label="选择示例文案风格"
      value={sampleStyle}
      onchange={(e) => onStyleChange(e.currentTarget.value as SampleStyle)}
    >
      <option value="zh-tech">📘 中文技术手册</option>
      <option value="zh-academic">🎓 中文学术论文</option>
      <option value="zh-en-mixed">🌐 中英混排指南</option>
      <option value="en-classic">📄 English Doc</option>
    </select>

    <button type="button" class="btn btn-xs" onclick={onRandomize} title="随机更换标题、作者与版本号">
      🎲 随机文本
    </button>
  </div>

  <div class="tb-group">
    <label class="auto-check" title="修改配置后自动重新编译真实 PDF">
      <input type="checkbox" bind:checked={autoCompile} />
      <span>自动编译</span>
    </label>

    <button
      type="button"
      class="btn btn-xs btn-primary"
      onclick={() => runCompile(true)}
      disabled={compiling}
    >
      {compiling ? '⏳ 编译中...' : '⚡ 编译 PDF'}
    </button>

    <div class="zoom-controls">
      <button type="button" class="btn btn-xs" onclick={() => changeZoom(-0.12)}>−</button>
      <span class="zoom-text">{Math.round(zoom * 100)}%</span>
      <button type="button" class="btn btn-xs" onclick={() => changeZoom(0.12)}>+</button>
      <button type="button" class="btn btn-xs" onclick={fitWidth}>适宽</button>
    </div>

    {#if compileResult}
      <button type="button" class="btn btn-xs" onclick={handleOpenExternal} title="用系统默认 PDF 阅读器打开">
        ↗ 打开
      </button>
      <button type="button" class="btn btn-xs" onclick={handleSavePdf} title="将当前预览 PDF 另存为文件">
        💾 存 PDF
      </button>
    {/if}
    <button
      type="button"
      class="btn btn-xs"
      class:btn-primary={showLogs}
      onclick={() => (showLogs = !showLogs)}
    >
      日志
    </button>
  </div>
</div>

<!-- Status Sub-bar -->
<div class="pdf-status-bar">
  <div class="status-left">
    {#if compiling}
      <span class="status-pill pill-busy">⏳ 正在调用本地编译器生成真实 PDF...</span>
    {:else if pendingCompile}
      <span class="status-pill pill-busy">✨ 检测到样式更新，即将重新编译 PDF...</span>
    {:else if compileError}
      <span class="status-pill pill-err">⚠️ 编译出错</span>
    {:else if compileResult}
      <span class="status-pill pill-ok">
        ✓ 真实 PDF · {compileResult.engineUsed} · {(compileResult.durationMs / 1000).toFixed(2)}s · {pageCount} 页 · {(compileResult.fileSizeBytes / 1024).toFixed(1)} KB
      </span>
    {:else}
      <span class="status-pill">准备就绪</span>
    {/if}
  </div>
  <div class="status-right">
    {#if engines}
      <span class="engine-cap" class:ok={engines.hasAsciidoctorPdf}>
        asciidoctor-pdf {engines.hasAsciidoctorPdf ? '✓' : '×'}
      </span>
      <span class="engine-cap" class:ok={engines.hasXelatex}>
        XeLaTeX {engines.hasXelatex ? '✓' : '×'}
      </span>
    {/if}
  </div>
</div>

<!-- Real PDF Stage -->
<div class="pdf-stage" bind:this={stageEl}>
  {#if compiling && compileResult}
    <div class="compiling-overlay-pill">
      <span class="spinner"></span>
      <span>正在重新编译 PDF 预览...</span>
    </div>
  {/if}

  {#if compileError}
    <div class="error-card">
      <div class="error-title">PDF 编译未能完成</div>
      <pre class="error-log">{compileError}</pre>
      <div class="error-actions">
        <button type="button" class="btn btn-sm btn-primary" onclick={() => runCompile(true)}>
          🔄 重试编译
        </button>
        {#if engines?.hasXelatex && selectedEngine !== 'xelatex'}
          <button
            type="button"
            class="btn btn-sm"
            onclick={() => {
              selectedEngine = 'xelatex';
              runCompile(true);
            }}
          >
            切换至 XeLaTeX 编译预览
          </button>
        {/if}
      </div>
    </div>
  {:else if !compileResult && compiling}
    <div class="empty-loading">
      <div class="big-spinner"></div>
      <div class="loading-title">正在编译真实 PDF 文档...</div>
      <div class="loading-sub">首次加载系统 CJK 字体与 LaTeX 宏包通常需要 2~4 秒，请稍候</div>
    </div>
  {:else if !compileResult && engines?.recommendedEngine === 'none'}
    <div class="error-card">
      <div class="error-title">未检测到本地 PDF 编译引擎</div>
      <p class="hint-text">
        实时 PDF 预览需要本机安装 <code>asciidoctor-pdf</code> 或 <code>xelatex</code>（TeX Live / MiKTeX）中的任意一个：
      </p>
      <pre class="error-log"># 方式一（原生 AsciiDoc YAML 主题编译）
gem install asciidoctor-pdf

# 方式二（LaTeX 中文编译）
安装 TeX Live 或 MiKTeX（确保 xelatex 在系统 PATH 中）</pre>
    </div>
  {/if}

  <div class="pdf-pages-host" bind:this={pagesContainer}></div>
</div>

{#if showLogs}
  <div class="log-drawer">
    <div class="log-drawer-head">
      <span>编译输出日志 ({compileResult?.engineUsed ?? selectedEngine})</span>
      <button type="button" class="btn btn-xs btn-dark" onclick={() => (showLogs = false)}>关闭</button>
    </div>
    <pre class="log-drawer-body">{compileError || compileResult?.logs || '暂无编译日志'}</pre>
  </div>
{/if}

<style>
  .pdf-toolbar {
    min-height: 44px;
    background: #ffffff;
    border-bottom: 1px solid var(--border);
    padding: 6px 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    flex-shrink: 0;
  }

  .tb-group {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .tb-group select {
    width: auto;
    padding: 4px 8px;
    font-size: 11.5px;
    max-width: 195px;
  }

  .auto-check {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-secondary);
    cursor: pointer;
    user-select: none;
  }

  .zoom-controls {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 0 4px;
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
  }

  .zoom-text {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    min-width: 38px;
    text-align: center;
    color: var(--text-secondary);
  }

  .pdf-status-bar {
    height: 30px;
    background: #1e293b;
    color: #cbd5e1;
    padding: 0 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    flex-shrink: 0;
    border-bottom: 1px solid #0f172a;
  }

  .status-left,
  .status-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-pill {
    font-weight: 600;
    font-family: var(--font-mono);
    font-size: 11px;
  }

  .pill-ok {
    color: #4ade80;
  }

  .pill-busy {
    color: #60a5fa;
  }

  .pill-err {
    color: #f87171;
  }

  .engine-cap {
    padding: 1px 7px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.16);
    color: #94a3b8;
    font-family: var(--font-mono);
    font-size: 10.5px;
  }

  .engine-cap.ok {
    background: rgba(34, 197, 94, 0.18);
    color: #86efac;
  }

  .pdf-stage {
    flex: 1;
    overflow: auto;
    position: relative;
    padding: 26px 24px 60px;
    background: #2b3544;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .pdf-pages-host {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
    width: 100%;
  }

  :global(.pdf-page-card) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  :global(.pdf-page-canvas) {
    display: block;
    background: #ffffff;
    border-radius: 2px;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.25);
  }

  :global(.pdf-page-label) {
    font-family: var(--font-mono);
    font-size: 11px;
    color: #cbd5e1;
    background: rgba(15, 23, 42, 0.55);
    padding: 2px 10px;
    border-radius: 999px;
  }

  .compiling-overlay-pill {
    position: sticky;
    top: 8px;
    align-self: flex-end;
    z-index: 20;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(15, 23, 42, 0.9);
    color: #f8fafc;
    border: 1px solid #3b82f6;
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
    margin-bottom: -34px;
  }

  .spinner,
  .big-spinner {
    border-radius: 50%;
    border-style: solid;
    border-color: #3b82f6 transparent #3b82f6 transparent;
    animation: spin 0.85s linear infinite;
  }

  .spinner {
    width: 13px;
    height: 13px;
    border-width: 2px;
  }

  .big-spinner {
    width: 34px;
    height: 34px;
    border-width: 3px;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .empty-loading {
    margin: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: #e2e8f0;
    padding: 40px 20px;
    text-align: center;
  }

  .loading-title {
    font-size: 15px;
    font-weight: 700;
  }

  .loading-sub {
    font-size: 12px;
    color: #94a3b8;
  }

  .error-card {
    max-width: 660px;
    width: 100%;
    background: #ffffff;
    border: 1px solid #fecaca;
    border-radius: var(--radius-md);
    padding: 16px;
    box-shadow: var(--shadow-md);
    margin-bottom: 20px;
  }

  .error-title {
    font-size: 14px;
    font-weight: 700;
    color: #b91c1c;
    margin-bottom: 8px;
  }

  .hint-text {
    font-size: 12.5px;
    color: var(--text-secondary);
    margin: 0 0 8px;
  }

  .error-log {
    margin: 0;
    padding: 10px;
    background: #0f172a;
    color: #fca5a5;
    border-radius: 6px;
    font-family: var(--font-mono);
    font-size: 11px;
    max-height: 240px;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .error-actions {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }

  .log-drawer {
    height: 185px;
    background: #0b1120;
    border-top: 1px solid #334155;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
  }

  .log-drawer-head {
    padding: 5px 12px;
    background: #111827;
    color: #94a3b8;
    font-size: 11.5px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid #1e293b;
  }

  .log-drawer-body {
    flex: 1;
    margin: 0;
    padding: 10px 12px;
    overflow: auto;
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.45;
    color: #cbd5e1;
    white-space: pre-wrap;
  }
</style>
