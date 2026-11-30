use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};
use ttf_parser::{name_id, Face, PlatformId};
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FontVariant {
    pub file_name: String,
    pub full_path: String,
    pub dir_path: String,
    pub face_index: u32,
    pub is_collection: bool,
    pub weight: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemFontFamily {
    pub family: String,
    pub display_name: String,
    pub css_family: String,
    pub supports_cjk: bool,
    pub is_monospace: bool,
    pub normal: Option<FontVariant>,
    pub bold: Option<FontVariant>,
    pub italic: Option<FontVariant>,
    pub bold_italic: Option<FontVariant>,
    pub font_dirs: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FontScanResult {
    pub fonts: Vec<SystemFontFamily>,
    pub scanned_dirs: Vec<String>,
    pub total_files_scanned: usize,
    pub cjk_count: usize,
    pub mono_count: usize,
}

fn collect_font_directories() -> Vec<PathBuf> {
    let mut dirs = Vec::new();

    #[cfg(target_os = "windows")]
    {
        if let Ok(windir) = std::env::var("WINDIR") {
            dirs.push(PathBuf::from(windir).join("Fonts"));
        } else {
            dirs.push(PathBuf::from(r"C:\Windows\Fonts"));
        }
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            dirs.push(
                PathBuf::from(local_app_data)
                    .join("Microsoft")
                    .join("Windows")
                    .join("Fonts"),
            );
        }
    }

    #[cfg(target_os = "macos")]
    {
        dirs.push(PathBuf::from("/System/Library/Fonts"));
        dirs.push(PathBuf::from("/Library/Fonts"));
        if let Ok(home) = std::env::var("HOME") {
            dirs.push(PathBuf::from(home).join("Library").join("Fonts"));
        }
    }

    #[cfg(target_os = "linux")]
    {
        dirs.push(PathBuf::from("/usr/share/fonts"));
        dirs.push(PathBuf::from("/usr/local/share/fonts"));
        if let Ok(home) = std::env::var("HOME") {
            let home_path = PathBuf::from(home);
            dirs.push(home_path.join(".local/share/fonts"));
            dirs.push(home_path.join(".fonts"));
        }
    }

    dirs.into_iter().filter(|d| d.exists() && d.is_dir()).collect()
}

fn is_cjk_language(lang_id: u16) -> bool {
    matches!(
        lang_id,
        0x0804 // zh-CN
            | 0x0404 // zh-TW
            | 0x0C04 // zh-HK
            | 0x1004 // zh-SG
            | 0x1404 // zh-MO
            | 0x7804 // zh-Hans
            | 0x7C04 // zh-Hant
    )
}

fn extract_names(face: &Face<'_>) -> (Option<String>, Option<String>) {
    let mut en_typo: Option<String> = None;
    let mut en_family: Option<String> = None;
    let mut zh_typo: Option<String> = None;
    let mut zh_family: Option<String> = None;
    let mut any_family: Option<String> = None;

    for name in face.names() {
        let id = name.name_id;
        if id != name_id::TYPOGRAPHIC_FAMILY && id != name_id::FAMILY {
            continue;
        }
        let Some(text) = name.to_string() else {
            continue;
        };
        let trimmed = text.trim().to_string();
        if trimmed.is_empty() {
            continue;
        }

        if any_family.is_none() {
            any_family = Some(trimmed.clone());
        }

        let is_windows = name.platform_id == PlatformId::Windows;
        let is_unicode = name.platform_id == PlatformId::Unicode;
        let lang = name.language_id;

        if is_windows && is_cjk_language(lang) {
            if id == name_id::TYPOGRAPHIC_FAMILY {
                zh_typo = Some(trimmed);
            } else if zh_family.is_none() {
                zh_family = Some(trimmed);
            }
        } else if (is_windows && lang == 0x0409) || is_unicode {
            if id == name_id::TYPOGRAPHIC_FAMILY {
                en_typo = Some(trimmed);
            } else if en_family.is_none() {
                en_family = Some(trimmed);
            }
        }
    }

    let english = en_typo.or(en_family).or(any_family);
    let chinese = zh_typo.or(zh_family);
    (english, chinese)
}

fn extract_subfamily(face: &Face<'_>) -> String {
    for name in face.names() {
        if name.name_id == name_id::TYPOGRAPHIC_SUBFAMILY || name.name_id == name_id::SUBFAMILY {
            if name.platform_id == PlatformId::Windows && name.language_id == 0x0409 {
                if let Some(s) = name.to_string() {
                    return s.to_lowercase();
                }
            }
        }
    }
    String::new()
}

fn detect_cjk(face: &Face<'_>) -> bool {
    face.glyph_index('中').is_some()
        && face.glyph_index('文').is_some()
        && face.glyph_index('的').is_some()
}

fn detect_monospace(face: &Face<'_>, family: &str) -> bool {
    if face.is_monospaced() {
        return true;
    }
    let lower = family.to_lowercase();
    let mono_hints = [
        "mono",
        "consolas",
        "courier",
        "cascadia",
        "jetbrains",
        "fira code",
        "source code",
        "sarasa mono",
        "sarasa term",
        "hack",
        "inconsolata",
        "menlo",
        "monaco",
        "iosevka",
        "ubuntu mono",
        "dejavu sans mono",
    ];
    mono_hints.iter().any(|hint| lower.contains(hint))
}

fn choose_better_variant(existing: Option<FontVariant>, candidate: FontVariant, target_weight: u16) -> FontVariant {
    match existing {
        None => candidate,
        Some(prev) => {
            let prev_diff = prev.weight.abs_diff(target_weight);
            let cand_diff = candidate.weight.abs_diff(target_weight);
            if cand_diff < prev_diff {
                candidate
            } else {
                prev
            }
        }
    }
}

fn process_font_file(
    path: &Path,
    map: &mut BTreeMap<String, (SystemFontFamily, BTreeSet<String>)>,
) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    let ext_lower = ext.to_lowercase();
    if !matches!(ext_lower.as_str(), "ttf" | "otf" | "ttc") {
        return false;
    }

    let Ok(data) = fs::read(path) else {
        return false;
    };

    let is_collection = ext_lower == "ttc";
    let face_count = if is_collection {
        ttf_parser::fonts_in_collection(&data).unwrap_or(0)
    } else {
        1
    };

    if face_count == 0 {
        return false;
    }

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or_default()
        .to_string();
    let full_path = path.to_string_lossy().to_string();
    let dir_path = path
        .parent()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();

    let mut parsed_any = false;

    for idx in 0..face_count {
        let Ok(face) = Face::parse(&data, idx) else {
            continue;
        };

        let (english_opt, chinese_opt) = extract_names(&face);
        let Some(raw_family) = english_opt.or_else(|| chinese_opt.clone()) else {
            continue;
        };

        // Skip vertical-only CJK @-prefixed Windows alias fonts
        if raw_family.starts_with('@') {
            continue;
        }

        parsed_any = true;
        let subfamily = extract_subfamily(&face);
        let weight = face.weight().to_number();
        let is_bold = face.is_bold()
            || weight >= 600
            || subfamily.contains("bold")
            || subfamily.contains("demi")
            || subfamily.contains("heavy");
        let is_italic = face.is_italic()
            || face.is_oblique()
            || subfamily.contains("italic")
            || subfamily.contains("oblique");

        let supports_cjk = detect_cjk(&face);
        let is_monospace = detect_monospace(&face, &raw_family);

        let display_name = match &chinese_opt {
            Some(zh) if zh != &raw_family => format!("{} ({})", zh, raw_family),
            Some(zh) => zh.clone(),
            None => raw_family.clone(),
        };

        let css_family = match &chinese_opt {
            Some(zh) if zh != &raw_family => format!("\"{}\", \"{}\"", raw_family, zh),
            _ => format!("\"{}\"", raw_family),
        };

        let variant = FontVariant {
            file_name: file_name.clone(),
            full_path: full_path.clone(),
            dir_path: dir_path.clone(),
            face_index: idx,
            is_collection,
            weight,
        };

        let key = raw_family.to_lowercase();
        let entry = map.entry(key).or_insert_with(|| {
            (
                SystemFontFamily {
                    family: raw_family.clone(),
                    display_name: display_name.clone(),
                    css_family: css_family.clone(),
                    supports_cjk,
                    is_monospace,
                    normal: None,
                    bold: None,
                    italic: None,
                    bold_italic: None,
                    font_dirs: Vec::new(),
                },
                BTreeSet::new(),
            )
        });

        let (fam, dirs_set) = entry;
        if supports_cjk {
            fam.supports_cjk = true;
        }
        if is_monospace {
            fam.is_monospace = true;
        }
        if let Some(zh) = &chinese_opt {
            if zh != &fam.family && !fam.display_name.contains(zh) {
                fam.display_name = format!("{} ({})", zh, fam.family);
                fam.css_family = format!("\"{}\", \"{}\"", fam.family, zh);
            }
        }
        if !dir_path.is_empty() {
            dirs_set.insert(dir_path.clone());
        }

        match (is_bold, is_italic) {
            (false, false) => {
                fam.normal = Some(choose_better_variant(fam.normal.take(), variant, 400));
            }
            (true, false) => {
                fam.bold = Some(choose_better_variant(fam.bold.take(), variant, 700));
            }
            (false, true) => {
                fam.italic = Some(choose_better_variant(fam.italic.take(), variant, 400));
            }
            (true, true) => {
                fam.bold_italic = Some(choose_better_variant(fam.bold_italic.take(), variant, 700));
            }
        }
    }

    parsed_any
}

#[tauri::command]
pub fn scan_system_fonts() -> Result<FontScanResult, String> {
    let dirs = collect_font_directories();
    let scanned_dirs: Vec<String> = dirs
        .iter()
        .map(|d| d.to_string_lossy().to_string())
        .collect();

    let mut map: BTreeMap<String, (SystemFontFamily, BTreeSet<String>)> = BTreeMap::new();
    let mut total_files_scanned = 0usize;

    for dir in &dirs {
        for entry in WalkDir::new(dir)
            .follow_links(true)
            .max_depth(4)
            .into_iter()
            .filter_map(|e| e.ok())
        {
            if entry.file_type().is_file() {
                if process_font_file(entry.path(), &mut map) {
                    total_files_scanned += 1;
                }
            }
        }
    }

    let mut fonts: Vec<SystemFontFamily> = map
        .into_values()
        .map(|(mut fam, dirs_set)| {
            // Ensure normal variant exists if only bold/italic was found
            if fam.normal.is_none() {
                fam.normal = fam
                    .bold
                    .clone()
                    .or_else(|| fam.italic.clone())
                    .or_else(|| fam.bold_italic.clone());
            }
            fam.font_dirs = dirs_set.into_iter().collect();
            fam
        })
        .filter(|f| f.normal.is_some())
        .collect();

    // Sort: CJK fonts first, then alphabetically by display_name
    fonts.sort_by(|a, b| {
        b.supports_cjk
            .cmp(&a.supports_cjk)
            .then_with(|| a.family.to_lowercase().cmp(&b.family.to_lowercase()))
    });

    let cjk_count = fonts.iter().filter(|f| f.supports_cjk).count();
    let mono_count = fonts.iter().filter(|f| f.is_monospace).count();

    Ok(FontScanResult {
        fonts,
        scanned_dirs,
        total_files_scanned,
        cjk_count,
        mono_count,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scans_local_fonts_and_detects_cjk() {
        let res = scan_system_fonts().expect("scan_system_fonts should succeed");
        println!(
            "Scanned {} files -> {} font families (CJK: {}, Mono: {})",
            res.total_files_scanned,
            res.fonts.len(),
            res.cjk_count,
            res.mono_count
        );
        for f in res.fonts.iter().filter(|f| f.supports_cjk).take(8) {
            println!("  CJK font: {} -> {:?}", f.display_name, f.normal.as_ref().map(|v| (&v.file_name, v.face_index)));
        }
        assert!(!res.fonts.is_empty(), "Expected at least one system font");
    }
}
