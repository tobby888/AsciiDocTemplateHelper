mod exporter;
mod fonts;
mod preview_pdf;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            fonts::scan_system_fonts,
            exporter::export_bundle_with_dialog,
            exporter::save_text_file_with_dialog,
            preview_pdf::detect_preview_engines,
            preview_pdf::compile_preview_pdf,
            preview_pdf::open_preview_pdf_external,
            preview_pdf::save_compiled_pdf_with_dialog,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
