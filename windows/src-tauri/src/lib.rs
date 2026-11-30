//! App Tauri do Breath: dois anéis na bandeja, menu, painel e toasts.
//! A lógica testável fica em `breath-core`; aqui só a cola com o Tauri e o Windows.

mod autostart;
mod commands;
mod pin;
mod toast;
mod tray;
#[cfg(feature = "self-update")]
mod update;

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
    // Teste do CI: só grava Run\Breath e sai, antes de qualquer janela, bandeja
    // ou trava de instância única.
    if autostart::is_selftest(std::env::args_os().map(|a| a.to_string_lossy().into_owned())) {
        let code = match autostart::enable() {
            Ok(()) => 0,
            Err(e) => {
                eprintln!("breath: {} falhou: {e}", autostart::SELFTEST_FLAG);
                1
            }
        };
        std::process::exit(code);
    }

    let builder = tauri::Builder::default()
        // Primeiro plugin, como pede a documentação: o segundo processo sai já
        // aqui, e o primeiro mostra o painel.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            tray::show_panel(app);
        }))
        .plugin(tauri_plugin_opener::init());
    #[cfg(feature = "self-update")]
    let builder = builder.plugin(update::plugin());

    builder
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
            #[cfg(feature = "self-update")]
            update::start(app.handle());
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
            commands::autostart_enable,
            commands::rings_hidden,
            commands::pin_prompt,
            commands::open_pin_settings,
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
