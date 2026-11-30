use crate::preview_pdf::{extract_ttc_face_to_ttf, TtcExtractionItem};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportFile {
    pub relative_path: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportBundleResult {
    pub target_dir: String,
    pub files_written: Vec<String>,
}

/// Write UTF-8 text; automatically emit UTF-8 BOM (EF BB BF) for `.ps1` files
/// so Windows PowerShell 5.1 parses Chinese characters cleanly instead of GBK.
fn write_text_with_os_encoding(path: &Path, content: &str) -> Result<(), String> {
    let is_ps1 = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.eq_ignore_ascii_case("ps1"))
        .unwrap_or(false);

    if is_ps1 {
        let stripped = content.strip_prefix('\u{FEFF}').unwrap_or(content);
        // Normalize to CRLF for maximum Windows PowerShell 5.1 compatibility
        let crlf = stripped.replace("\r\n", "\n").replace('\n', "\r\n");
        let mut bytes = Vec::with_capacity(3 + crlf.len());
        bytes.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
        bytes.extend_from_slice(crlf.as_bytes());
        fs::write(path, &bytes)
            .map_err(|e| format!("写入 PowerShell 文件 {} 失败: {}", path.display(), e))
    } else {
        fs::write(path, content.as_bytes())
            .map_err(|e| format!("写入文件 {} 失败: {}", path.display(), e))
    }
}

#[tauri::command]
pub fn export_bundle_with_dialog(
    files: Vec<ExportFile>,
    ttc_extractions: Option<Vec<TtcExtractionItem>>,
) -> Result<Option<ExportBundleResult>, String> {
    let Some(folder) = rfd::FileDialog::new()
        .set_title("选择导出 AsciiDoc 主题与构建工具目录")
        .pick_folder()
    else {
        return Ok(None);
    };

    let mut files_written = Vec::new();
    for file in files {
        let safe_rel = PathBuf::from(&file.relative_path);
        if safe_rel.is_absolute()
            || safe_rel
                .components()
                .any(|c| matches!(c, std::path::Component::ParentDir))
        {
            return Err(format!("非法的相对路径: {}", file.relative_path));
        }

        let target = folder.join(&safe_rel);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("无法创建目录 {}: {}", parent.display(), e))?;
        }
        write_text_with_os_encoding(&target, &file.content)?;
        files_written.push(file.relative_path);
    }

    // Automatically unpack any selected .ttc fonts into `<export_dir>/fonts/`
    // so `asciidoctor-pdf` works out of the box when running build.ps1 / Makefile!
    let extractions = ttc_extractions.unwrap_or_default();
    if !extractions.is_empty() {
        let fonts_dir = folder.join("fonts");
        for item in extractions {
            let src = PathBuf::from(&item.source_path);
            if !src.exists() {
                continue;
            }
            let dst = fonts_dir.join(&item.output_file_name);
            extract_ttc_face_to_ttf(&src, item.face_index, &dst)?;
            files_written.push(format!("fonts/{}", item.output_file_name));
        }
    }

    Ok(Some(ExportBundleResult {
        target_dir: folder.to_string_lossy().to_string(),
        files_written,
    }))
}

#[tauri::command]
pub fn save_text_file_with_dialog(
    default_name: String,
    content: String,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
    let mut dialog = rfd::FileDialog::new()
        .set_title("保存文件")
        .set_file_name(&default_name);
    if !ext_refs.is_empty() {
        dialog = dialog.add_filter(&filter_name, &ext_refs);
    }

    let Some(path) = dialog.save_file() else {
        return Ok(None);
    };

    write_text_with_os_encoding(&path, &content)?;

    Ok(Some(path.to_string_lossy().to_string()))
}
