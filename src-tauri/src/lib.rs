mod exporter;
mod fonts;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            fonts::scan_system_fonts,
            exporter::export_bundle_with_dialog,
            exporter::save_text_file_with_dialog,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
