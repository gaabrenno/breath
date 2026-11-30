//! App Tauri do Breath: dois anéis na bandeja, menu, painel e toasts.
//! A lógica testável fica em `breath-core`; aqui só a cola com o Tauri e o Windows.

mod commands;
mod toast;
mod tray;

use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};

use breath_core::{logs::LogReader, paths};
use tauri::{Manager, RunEvent};

/// Caminhos e estado compartilhado pelos comandos.
pub struct AppState {
    pub credentials: PathBuf,
    pub data_dir: PathBuf,
    /// Serializa `data_load`/`data_save` (`data::save` usa um `.tmp` de nome fixo).
    pub data_lock: Mutex<()>,
    /// Offsets por arquivo; `logs_read` e `logs_reset` passam por aqui.
    pub logs: Mutex<LogReader>,
}

/// Trava ignorando envenenamento: um pânico antigo não deve parar o app.
pub(crate) fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let home = app.path().home_dir()?;
            let env = |k: &str| std::env::var(k).ok();
            app.manage(AppState {
                credentials: paths::credentials_path(&env, &home),
                data_dir: paths::data_dir(&env, &home),
                data_lock: Mutex::new(()),
                logs: Mutex::new(LogReader::new(&paths::projects_dir(&env, &home))),
            });
            app.manage(tray::PanelState::default());
            tray::setup_panel(app.handle());
            Ok(())
        })
        .on_menu_event(tray::on_menu_event)
        .invoke_handler(tauri::generate_handler![
            commands::read_credentials,
            commands::fetch_usage,
            commands::data_load,
            commands::data_save,
            commands::logs_read,
            commands::logs_reset,
            commands::init_ui,
            commands::set_rings,
            commands::notify,
            commands::open_usage,
            commands::panel_resize,
            commands::panel_hide,
        ])
        .build(tauri::generate_context!())
        .expect("falha ao iniciar o Breath")
        .run(|_app, event| {
            // O app vive na bandeja: só sai por "Sair" (app.exit, que traz um código).
            if let RunEvent::ExitRequested {
                code: None, api, ..
            } = event
            {
                api.prevent_exit();
            }
        });
}
