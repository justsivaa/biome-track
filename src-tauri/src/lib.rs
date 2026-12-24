mod commands;
mod db;
mod excel;
mod models;

use std::path::PathBuf;
use tauri::Manager;

pub struct AppState {
    pub pool: db::DbPool,
    pub attachments_dir: PathBuf,
    pub db_path: PathBuf,
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data directory");
            std::fs::create_dir_all(&app_data_dir)?;

            let attachments_dir = app_data_dir.join("attachments");
            std::fs::create_dir_all(&attachments_dir)?;

            let db_path = app_data_dir.join("biome-track.sqlite3");
            let legacy_db = app_data_dir.join("changetrack.sqlite3");
            if !db_path.exists() && legacy_db.exists() {
                let _ = std::fs::rename(&legacy_db, &db_path);
            }
            let pool = db::init_db(&db_path).expect("failed to initialize SQLite database");

            app.manage(AppState {
                pool,
                attachments_dir,
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_projects,
            commands::create_project,
            commands::rename_project,
            commands::delete_project,
            commands::list_items,
            commands::create_item,
            commands::update_item,
            commands::delete_item,
            commands::list_bin_items,
            commands::restore_item,
            commands::purge_item,
            commands::empty_bin,
            commands::rename_module,
            commands::bulk_update_items,
            commands::get_item_details,
            commands::add_subtask,
            commands::toggle_subtask,
            commands::delete_subtask,
            commands::add_comment,
            commands::delete_comment,
            commands::add_attachment,
            commands::add_attachments,
            commands::add_folder_attachment,
            commands::reveal_in_explorer,
            commands::delete_attachment,
            commands::list_saved_views,
            commands::create_saved_view,
            commands::delete_saved_view,
            commands::get_analytics,
            commands::create_db_backup,
            excel::export_xlsx,
            excel::export_csv,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Biome Track desktop application");
}
