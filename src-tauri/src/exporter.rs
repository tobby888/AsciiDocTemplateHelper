use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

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

#[tauri::command]
pub fn export_bundle_with_dialog(
    files: Vec<ExportFile>,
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
        fs::write(&target, file.content.as_bytes())
            .map_err(|e| format!("写入文件 {} 失败: {}", target.display(), e))?;
        files_written.push(file.relative_path);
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

    fs::write(&path, content.as_bytes())
        .map_err(|e| format!("保存文件失败 {}: {}", path.display(), e))?;

    Ok(Some(path.to_string_lossy().to_string()))
}
