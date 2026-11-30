import { invoke } from '@tauri-apps/api/core';
import { BROWSER_FALLBACK_FONTS } from './presets';
import type {
  CompilePreviewRequest,
  CompilePreviewResult,
  ExportBundleResult,
  ExportFilePayload,
  FontScanResult,
  PreviewEnginesInfo,
  TtcExtractionItem,
} from './types';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function scanSystemFonts(): Promise<FontScanResult> {
  if (!isTauriRuntime()) {
    return {
      fonts: BROWSER_FALLBACK_FONTS,
      scannedDirs: ['C:\\Windows\\Fonts (浏览器预览回退列表)'],
      totalFilesScanned: BROWSER_FALLBACK_FONTS.length,
      cjkCount: BROWSER_FALLBACK_FONTS.filter((f) => f.supportsCjk).length,
      monoCount: BROWSER_FALLBACK_FONTS.filter((f) => f.isMonospace).length,
    };
  }
  return invoke<FontScanResult>('scan_system_fonts');
}

function browserDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function saveSingleTextFile(
  defaultName: string,
  content: string,
  filterName: string,
  extensions: string[]
): Promise<string | null> {
  if (!isTauriRuntime()) {
    browserDownload(defaultName, content);
    return defaultName;
  }
  return invoke<string | null>('save_text_file_with_dialog', {
    defaultName,
    content,
    filterName,
    extensions,
  });
}

export async function exportProjectBundle(
  files: ExportFilePayload[],
  ttcExtractions: TtcExtractionItem[] = []
): Promise<ExportBundleResult | null> {
  if (!isTauriRuntime()) {
    for (const f of files) {
      browserDownload(f.relativePath.replace(/[\\/]/g, '_'), f.content);
    }
    return {
      targetDir: '浏览器默认下载目录',
      filesWritten: files.map((f) => f.relativePath),
    };
  }
  return invoke<ExportBundleResult | null>('export_bundle_with_dialog', {
    files,
    ttcExtractions,
  });
}

export async function detectPreviewEngines(): Promise<PreviewEnginesInfo> {
  if (!isTauriRuntime()) {
    return {
      hasAsciidoctorPdf: false,
      hasXelatex: false,
      hasPandoc: false,
      asciidoctorPdfPath: null,
      xelatexPath: null,
      recommendedEngine: 'none',
    };
  }
  return invoke<PreviewEnginesInfo>('detect_preview_engines');
}

export async function compilePreviewPdf(
  req: CompilePreviewRequest
): Promise<CompilePreviewResult> {
  if (!isTauriRuntime()) {
    throw new Error('PDF 实时编译需要在 Tauri 桌面应用中运行（请使用 pnpm tauri dev 启动）。');
  }
  return invoke<CompilePreviewResult>('compile_preview_pdf', { req });
}

export async function openPreviewPdfExternal(pdfPath: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('open_preview_pdf_external', { pdfPath });
}

export async function saveCompiledPdf(
  pdfPath: string,
  defaultName: string
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string | null>('save_compiled_pdf_with_dialog', { pdfPath, defaultName });
}
