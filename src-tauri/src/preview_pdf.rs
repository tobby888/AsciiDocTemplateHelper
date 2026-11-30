use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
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
pub struct CompilePreviewRequest {
    pub engine: String, // "auto" | "asciidoctor-pdf" | "xelatex"
    pub theme_name: String,
    pub theme_yaml: String,
    pub sample_adoc: String,
    pub latex_source: String,
    pub fonts_dir: String,
    pub scripts: String,
    pub two_pass: bool,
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
    stdout
        .lines()
        .map(|l| l.trim())
        .find(|l| !l.is_empty())
        .map(|s| s.to_string())
}

fn new_hidden_command(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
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
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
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
        fs::write(&theme_path, req.theme_yaml.as_bytes())
            .map_err(|e| format!("写入临时主题文件失败: {}", e))?;
        fs::write(&adoc_path, req.sample_adoc.as_bytes())
            .map_err(|e| format!("写入临时 AsciiDoc 失败: {}", e))?;

        let exe = engines
            .asciidoctor_pdf_path
            .as_deref()
            .unwrap_or("asciidoctor-pdf");

        let output = new_hidden_command(exe)
            .current_dir(&work_dir)
            .args([
                "-a",
                &format!("scripts={}", req.scripts),
                "-a",
                &format!("pdf-theme={}-theme.yml", safe_theme),
                "-a",
                &format!("pdf-fontsdir={}", req.fonts_dir),
                "-o",
                "preview.pdf",
                "preview.adoc",
            ])
            .output()
            .map_err(|e| format!("启动 asciidoctor-pdf 失败: {}", e))?;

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

        for pass in 1..=passes {
            let output = new_hidden_command(exe)
                .current_dir(&work_dir)
                .args([
                    "-interaction=nonstopmode",
                    "-halt-on-error",
                    "-jobname=preview",
                    "preview.tex",
                ])
                .output()
                .map_err(|e| format!("启动 xelatex 失败: {}", e))?;

            let pass_out = String::from_utf8_lossy(&output.stdout);
            let pass_err = String::from_utf8_lossy(&output.stderr);
            logs.push_str(&format!("--- XeLaTeX Pass {} ---\n", pass));
            logs.push_str(&pass_out);
            if !pass_err.trim().is_empty() {
                logs.push_str("\n");
                logs.push_str(&pass_err);
            }
            logs.push('\n');

            if !output.status.success() {
                // Keep tail of log for readable diagnostics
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

    // Trim huge logs while preserving useful tail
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
}
