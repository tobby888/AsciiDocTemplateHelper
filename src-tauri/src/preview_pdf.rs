use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewEnginesInfo {
    pub has_asciidoctor_pdf: bool,
    pub has_xelatex: bool,
    pub has_pandoc: bool,
    pub asciidoctor_pdf_path: Option<String>,
    pub xelatex_path: Option<String>,
    pub recommended_engine: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TtcExtractionItem {
    pub source_path: String,
    pub face_index: u32,
    pub output_file_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompilePreviewRequest {
    pub engine: String, // "auto" | "asciidoctor-pdf" | "xelatex"
    pub theme_name: String,
    pub theme_yaml: String,
    pub sample_adoc: String,
    pub latex_source: String,
    pub fonts_dir: String,
    pub scripts: String,
    pub two_pass: bool,
    #[serde(default)]
    pub ttc_extractions: Vec<TtcExtractionItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompilePreviewResult {
    pub pdf_base64: String,
    pub pdf_path: String,
    pub engine_used: String,
    pub duration_ms: u64,
    pub file_size_bytes: usize,
    pub logs: String,
}

#[cfg(target_os = "windows")]
fn win_ext_priority(path: &Path) -> u8 {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("exe") => 1,
        Some("bat") => 2,
        Some("cmd") => 3,
        Some("com") => 4,
        Some("ps1") => 5,
        None => 6,
        _ => 9,
    }
}

#[cfg(target_os = "windows")]
fn resolve_windows_candidate(raw_lines: Vec<String>) -> Option<String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    for line in raw_lines {
        let p = PathBuf::from(line.trim());
        if !p.exists() {
            continue;
        }
        // If `where.exe` returned an extensionless POSIX script (like Ruby's `asciidoctor-pdf`),
        // also check sibling `.bat` / `.cmd` / `.exe` wrappers in the same folder.
        if p.extension().is_none() {
            for ext in ["exe", "bat", "cmd"] {
                let sibling = p.with_extension(ext);
                if sibling.exists() {
                    candidates.push(sibling);
                }
            }
        }
        candidates.push(p);
    }

    candidates.sort_by_key(|p| win_ext_priority(p));
    candidates.into_iter().next().map(|p| p.to_string_lossy().to_string())
}

fn find_executable(name: &str) -> Option<String> {
    let mut cmd = {
        #[cfg(target_os = "windows")]
        {
            let mut c = Command::new("where.exe");
            c.arg(name).creation_flags(CREATE_NO_WINDOW);
            c
        }
        #[cfg(not(target_os = "windows"))]
        {
            let mut c = Command::new("which");
            c.arg(name);
            c
        }
    };

    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&out.stdout);
    let lines: Vec<String> = stdout
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect();

    if lines.is_empty() {
        return None;
    }

    #[cfg(target_os = "windows")]
    {
        resolve_windows_candidate(lines)
    }

    #[cfg(not(target_os = "windows"))]
    {
        lines.into_iter().next()
    }
}

fn new_hidden_command(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

/// Build an OS-safe command that handles Windows `.bat`/`.cmd`/`.ps1` wrappers
/// and extensionless Ruby shebang scripts without triggering Win32 `os error 193`.
fn build_tool_command(exe_path: &str, args: &[String]) -> Command {
    #[cfg(target_os = "windows")]
    {
        let path = Path::new(exe_path);
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase());

        match ext.as_deref() {
            Some("bat") | Some("cmd") => {
                let mut cmd = new_hidden_command("cmd.exe");
                cmd.arg("/C").arg(exe_path).args(args);
                return cmd;
            }
            Some("ps1") => {
                let mut cmd = new_hidden_command("powershell.exe");
                cmd.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", exe_path])
                    .args(args);
                return cmd;
            }
            None => {
                // Check if sibling `.bat`/`.cmd`/`.exe` exists
                for sib_ext in ["exe", "bat", "cmd"] {
                    let sib = path.with_extension(sib_ext);
                    if sib.exists() {
                        return build_tool_command(&sib.to_string_lossy(), args);
                    }
                }
                // Check for Ruby shebang script (`#!/usr/bin/env ruby` etc.)
                if let Ok(head) = fs::read(path) {
                    let first_line = String::from_utf8_lossy(&head[..head.len().min(128)]);
                    if first_line.starts_with("#!") && first_line.to_ascii_lowercase().contains("ruby") {
                        let ruby_exe = find_executable("ruby").unwrap_or_else(|| "ruby".to_string());
                        let mut cmd = new_hidden_command(&ruby_exe);
                        cmd.arg(exe_path).args(args);
                        return cmd;
                    }
                }
            }
            _ => {}
        }
    }

    let mut cmd = new_hidden_command(exe_path);
    cmd.args(args);
    cmd
}

/// Pure-Rust TrueType Collection (`.ttc`) single-face extractor -> standalone `.ttf`.
/// Needed because Asciidoctor PDF (Prawn / TTFunk) cannot read `.ttc` collections directly.
pub fn extract_ttc_face_to_ttf(ttc_path: &Path, face_index: u32, out_path: &Path) -> Result<(), String> {
    if out_path.exists() {
        return Ok(());
    }
    let data = fs::read(ttc_path)
        .map_err(|e| format!("读取字体集合 {} 失败: {}", ttc_path.display(), e))?;

    if data.len() < 16 || &data[0..4] != b"ttcf" {
        return Err(format!("{} 不是有效的 TrueType Collection (.ttc) 文件", ttc_path.display()));
    }

    let num_fonts = u32::from_be_bytes([data[8], data[9], data[10], data[11]]);
    if face_index >= num_fonts {
        return Err(format!(
            "字体索引 {} 越界（{} 仅包含 {} 个字面）",
            face_index,
            ttc_path.display(),
            num_fonts
        ));
    }

    let offset_pos = 12 + (face_index as usize) * 4;
    if offset_pos + 4 > data.len() {
        return Err("TTC 偏移表损坏".to_string());
    }
    let sfnt_offset = u32::from_be_bytes([
        data[offset_pos],
        data[offset_pos + 1],
        data[offset_pos + 2],
        data[offset_pos + 3],
    ]) as usize;

    if sfnt_offset + 12 > data.len() {
        return Err("TTC sfnt 头部偏移越界".to_string());
    }

    let num_tables = u16::from_be_bytes([data[sfnt_offset + 4], data[sfnt_offset + 5]]) as usize;
    let dir_end = sfnt_offset + 12 + num_tables * 16;
    if dir_end > data.len() {
        return Err("TTC 表目录越界".to_string());
    }

    struct TableEntry {
        tag: [u8; 4],
        checksum: [u8; 4],
        orig_offset: usize,
        length: usize,
    }

    let mut tables = Vec::with_capacity(num_tables);
    for i in 0..num_tables {
        let rec = sfnt_offset + 12 + i * 16;
        let tag = [data[rec], data[rec + 1], data[rec + 2], data[rec + 3]];
        let checksum = [data[rec + 4], data[rec + 5], data[rec + 6], data[rec + 7]];
        let orig_offset =
            u32::from_be_bytes([data[rec + 8], data[rec + 9], data[rec + 10], data[rec + 11]]) as usize;
        let length =
            u32::from_be_bytes([data[rec + 12], data[rec + 13], data[rec + 14], data[rec + 15]]) as usize;
        if orig_offset + length > data.len() {
            return Err("TTC 字表数据越界".to_string());
        }
        tables.push(TableEntry {
            tag,
            checksum,
            orig_offset,
            length,
        });
    }

    let header_and_dir_len = 12 + num_tables * 16;
    let total_data_len: usize = tables.iter().map(|t| (t.length + 3) & !3).sum();
    let mut out = Vec::with_capacity(header_and_dir_len + total_data_len);

    // Copy 12-byte sfnt header
    out.extend_from_slice(&data[sfnt_offset..sfnt_offset + 12]);

    // Write updated table directory with recalculated sequential 4-byte-aligned offsets
    let mut cur_offset = header_and_dir_len;
    for t in &tables {
        out.extend_from_slice(&t.tag);
        out.extend_from_slice(&t.checksum);
        out.extend_from_slice(&(cur_offset as u32).to_be_bytes());
        out.extend_from_slice(&(t.length as u32).to_be_bytes());
        cur_offset += (t.length + 3) & !3;
    }

    // Write table payloads padded to 4-byte boundaries
    for t in &tables {
        out.extend_from_slice(&data[t.orig_offset..t.orig_offset + t.length]);
        let pad = (4 - (t.length % 4)) % 4;
        for _ in 0..pad {
            out.push(0);
        }
    }

    if let Some(parent) = out_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("无法创建字体缓存目录: {}", e))?;
    }
    fs::write(out_path, &out)
        .map_err(|e| format!("写入解包字体 {} 失败: {}", out_path.display(), e))?;
    Ok(())
}

#[tauri::command]
pub fn detect_preview_engines() -> PreviewEnginesInfo {
    let asciidoctor_pdf_path = find_executable("asciidoctor-pdf");
    let xelatex_path = find_executable("xelatex");
    let pandoc_path = find_executable("pandoc");

    let has_asciidoctor_pdf = asciidoctor_pdf_path.is_some();
    let has_xelatex = xelatex_path.is_some();
    let has_pandoc = pandoc_path.is_some();

    let recommended_engine = if has_asciidoctor_pdf {
        "asciidoctor-pdf".to_string()
    } else if has_xelatex {
        "xelatex".to_string()
    } else {
        "none".to_string()
    };

    PreviewEnginesInfo {
        has_asciidoctor_pdf,
        has_xelatex,
        has_pandoc,
        asciidoctor_pdf_path,
        xelatex_path,
        recommended_engine,
    }
}

fn preview_work_dir() -> Result<PathBuf, String> {
    let dir = std::env::temp_dir().join("asciidoc-theme-studio-preview");
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建临时预览目录: {}", e))?;
    Ok(dir)
}

#[tauri::command]
pub fn compile_preview_pdf(req: CompilePreviewRequest) -> Result<CompilePreviewResult, String> {
    let start = Instant::now();
    let engines = detect_preview_engines();

    let chosen_engine = match req.engine.as_str() {
        "asciidoctor-pdf" => {
            if !engines.has_asciidoctor_pdf {
                return Err(
                    "未检测到 asciidoctor-pdf，请先安装 Ruby 后执行 `gem install asciidoctor-pdf`，或切换为 XeLaTeX 预览引擎。"
                        .to_string(),
                );
            }
            "asciidoctor-pdf"
        }
        "xelatex" => {
            if !engines.has_xelatex {
                return Err(
                    "未检测到 xelatex，请先安装 TeX Live 或 MiKTeX，或切换为 asciidoctor-pdf 引擎。"
                        .to_string(),
                );
            }
            "xelatex"
        }
        _ => {
            if engines.has_asciidoctor_pdf {
                "asciidoctor-pdf"
            } else if engines.has_xelatex {
                "xelatex"
            } else {
                return Err(
                    "本机未检测到 asciidoctor-pdf 或 xelatex 编译器，请安装任一引擎后即可实时编译预览 PDF。"
                        .to_string(),
                );
            }
        }
    };

    let work_dir = preview_work_dir()?;
    let safe_theme = if req.theme_name.trim().is_empty() {
        "preview-theme".to_string()
    } else {
        req.theme_name
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                    c
                } else {
                    '-'
                }
            })
            .collect()
    };

    let theme_path = work_dir.join(format!("{}-theme.yml", safe_theme));
    let adoc_path = work_dir.join("preview.adoc");
    let tex_path = work_dir.join("preview.tex");
    let pdf_path = work_dir.join("preview.pdf");

    // Remove previous PDF so we never return a stale file on failure
    let _ = fs::remove_file(&pdf_path);

    let mut logs = String::new();

    if chosen_engine == "asciidoctor-pdf" {
        // Extract any .ttc faces into a cached fonts folder so Prawn/TTFunk can embed them cleanly
        let extracted_fonts_dir = work_dir.join("extracted-fonts");
        let mut has_extracted = false;
        for item in &req.ttc_extractions {
            let src = PathBuf::from(&item.source_path);
            let dst = extracted_fonts_dir.join(&item.output_file_name);
            if src.exists() {
                if let Err(e) = extract_ttc_face_to_ttf(&src, item.face_index, &dst) {
                    logs.push_str(&format!("[WARN] 解包 TTC 字体失败: {}\n", e));
                } else {
                    has_extracted = true;
                }
            }
        }

        let effective_fonts_dir = if has_extracted {
            format!("{};{}", extracted_fonts_dir.to_string_lossy(), req.fonts_dir)
        } else {
            req.fonts_dir.clone()
        };

        fs::write(&theme_path, req.theme_yaml.as_bytes())
            .map_err(|e| format!("写入临时主题文件失败: {}", e))?;
        fs::write(&adoc_path, req.sample_adoc.as_bytes())
            .map_err(|e| format!("写入临时 AsciiDoc 失败: {}", e))?;

        let exe = engines
            .asciidoctor_pdf_path
            .as_deref()
            .unwrap_or("asciidoctor-pdf");

        let args = vec![
            "-a".to_string(),
            format!("scripts={}", req.scripts),
            "-a".to_string(),
            format!("pdf-theme={}-theme.yml", safe_theme),
            "-a".to_string(),
            format!("pdf-fontsdir={}", effective_fonts_dir),
            "-o".to_string(),
            "preview.pdf".to_string(),
            "preview.adoc".to_string(),
        ];

        let output = build_tool_command(exe, &args)
            .current_dir(&work_dir)
            .output()
            .map_err(|e| format!("启动 asciidoctor-pdf ({}) 失败: {}", exe, e))?;

        logs.push_str(&format!("Command: {} {:?}\n", exe, args));
        logs.push_str(&String::from_utf8_lossy(&output.stdout));
        logs.push_str(&String::from_utf8_lossy(&output.stderr));

        if !output.status.success() || !pdf_path.exists() {
            return Err(format!("asciidoctor-pdf 编译失败:\n{}", logs.trim()));
        }
    } else {
        // XeLaTeX path
        fs::write(&tex_path, req.latex_source.as_bytes())
            .map_err(|e| format!("写入临时 LaTeX 文件失败: {}", e))?;

        let exe = engines.xelatex_path.as_deref().unwrap_or("xelatex");
        let passes = if req.two_pass { 2 } else { 1 };
        let args = vec![
            "-interaction=nonstopmode".to_string(),
            "-halt-on-error".to_string(),
            "-jobname=preview".to_string(),
            "preview.tex".to_string(),
        ];

        for pass in 1..=passes {
            let output = build_tool_command(exe, &args)
                .current_dir(&work_dir)
                .output()
                .map_err(|e| format!("启动 xelatex ({}) 失败: {}", exe, e))?;

            let pass_out = String::from_utf8_lossy(&output.stdout);
            let pass_err = String::from_utf8_lossy(&output.stderr);
            logs.push_str(&format!("--- XeLaTeX Pass {} ---\n", pass));
            logs.push_str(&pass_out);
            if !pass_err.trim().is_empty() {
                logs.push('\n');
                logs.push_str(&pass_err);
            }
            logs.push('\n');

            if !output.status.success() {
                let tail: Vec<&str> = logs.lines().rev().take(35).collect();
                let summary: String = tail.into_iter().rev().collect::<Vec<_>>().join("\n");
                return Err(format!("XeLaTeX 编译失败（第 {} 遍）:\n{}", pass, summary));
            }
        }

        if !pdf_path.exists() {
            return Err("XeLaTeX 执行结束但未生成 preview.pdf。".to_string());
        }
    }

    let bytes = fs::read(&pdf_path).map_err(|e| format!("读取生成的 PDF 失败: {}", e))?;
    let file_size_bytes = bytes.len();
    let pdf_base64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    let duration_ms = start.elapsed().as_millis() as u64;

    let trimmed_logs = if logs.len() > 6000 {
        logs[logs.len() - 6000..].to_string()
    } else {
        logs
    };

    Ok(CompilePreviewResult {
        pdf_base64,
        pdf_path: pdf_path.to_string_lossy().to_string(),
        engine_used: chosen_engine.to_string(),
        duration_ms,
        file_size_bytes,
        logs: trimmed_logs,
    })
}

#[tauri::command]
pub fn open_preview_pdf_external(pdf_path: String) -> Result<(), String> {
    let path = PathBuf::from(&pdf_path);
    if !path.exists() {
        return Err("预览 PDF 文件不存在，请先重新编译。".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        new_hidden_command("cmd")
            .args(["/C", "start", "", &pdf_path])
            .spawn()
            .map_err(|e| format!("无法打开 PDF 文件: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&pdf_path)
            .spawn()
            .map_err(|e| format!("无法打开 PDF 文件: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&pdf_path)
            .spawn()
            .map_err(|e| format!("无法打开 PDF 文件: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub fn save_compiled_pdf_with_dialog(
    pdf_path: String,
    default_name: String,
) -> Result<Option<String>, String> {
    let src = PathBuf::from(&pdf_path);
    if !src.exists() {
        return Err("尚未生成预览 PDF，请先编译预览。".to_string());
    }

    let Some(dst) = rfd::FileDialog::new()
        .set_title("导出编译后的 PDF 文档")
        .set_file_name(&default_name)
        .add_filter("PDF Document", &["pdf"])
        .save_file()
    else {
        return Ok(None);
    };

    fs::copy(&src, &dst).map_err(|e| format!("导出 PDF 失败: {}", e))?;
    Ok(Some(dst.to_string_lossy().to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_local_preview_engines() {
        let info = detect_preview_engines();
        println!(
            "Detected engines -> asciidoctor-pdf: {:?}, xelatex: {:?}, recommended: {}",
            info.asciidoctor_pdf_path, info.xelatex_path, info.recommended_engine
        );
        assert!(
            info.has_asciidoctor_pdf || info.has_xelatex,
            "Expected at least one local PDF compiler"
        );
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn extracts_windows_ttc_into_valid_ttf() {
        let msyh = Path::new(r"C:\Windows\Fonts\msyh.ttc");
        if !msyh.exists() {
            return;
        }
        let out = std::env::temp_dir().join("test-msyh-face0.ttf");
        let _ = fs::remove_file(&out);
        extract_ttc_face_to_ttf(msyh, 0, &out).expect("TTC extraction should succeed");
        let bytes = fs::read(&out).expect("Read extracted TTF");
        let face = ttf_parser::Face::parse(&bytes, 0).expect("Extracted TTF should parse cleanly");
        assert!(face.glyph_index('中').is_some(), "Extracted TTF must contain CJK glyphs");
        let _ = fs::remove_file(&out);
    }
}
