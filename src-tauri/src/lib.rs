#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // NOAA sends no CORS headers; the HTTP plugin fetches from Rust instead.
        .plugin(tauri_plugin_http::init())
        .run(tauri::generate_context!())
        .expect("error while running MPAS Reader");
}
