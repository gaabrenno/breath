//! Atualização automática pelo GitHub Releases (`tauri-plugin-updater`).
//! Só existe com a feature `self-update` (padrão): o build da Store desliga.
//!
//! Na abertura (depois de 30 s) e a cada 6 h: se há versão nova, baixa,
//! verifica a assinatura, grava `justUpdated` em prefs.json e instala em
//! silêncio (NSIS `passive`, que reabre o app). Falhas são só logadas.

use std::time::Duration;

use breath_core::{data, update::prefs_with, update::pubkey_usable};
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_updater::UpdaterExt;

use crate::{lock, AppState};

const FIRST_CHECK: Duration = Duration::from_secs(30);
const CHECK_EVERY: Duration = Duration::from_secs(6 * 3600);
const PREFS: &str = "prefs.json";

pub fn plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R, tauri_plugin_updater::Config> {
    tauri_plugin_updater::Builder::new().build()
}

/// Liga a verificação periódica. Com a chave pública ainda no placeholder (ou
/// inválida) nenhuma atualização poderia ser verificada: loga uma vez e não
/// consulta nada.
pub fn start(app: &AppHandle) {
    let pubkey = app
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|v| v.get("pubkey"))
        .and_then(|v| v.as_str())
        .unwrap_or_default();
    if !pubkey_usable(pubkey) {
        eprintln!("breath: atualizador desligado (chave pública ausente ou inválida)");
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(FIRST_CHECK);
        loop {
            if let Err(e) = tauri::async_runtime::block_on(check(&app)) {
                eprintln!("breath: atualização: {e}");
            }
            std::thread::sleep(CHECK_EVERY);
        }
    });
}

async fn check(app: &AppHandle) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Ok(());
    };
    let bytes = update
        .download(|_, _| {}, || {})
        .await
        .map_err(|e| e.to_string())?;
    // Antes de instalar: no Windows `install` encerra o processo.
    if let Err(e) = set_just_updated(app, Some(&update.version)) {
        eprintln!("breath: gravar justUpdated: {e}");
    }
    if let Err(e) = update.install(&bytes) {
        let _ = set_just_updated(app, None);
        return Err(e.to_string());
    }
    // Fora do Windows `install` volta; o app reinicia na versão nova.
    app.restart();
}

/// Grava (ou remove) `justUpdated` em prefs.json sob a mesma trava de
/// `data_load`/`data_save`, mantendo as outras chaves.
fn set_just_updated(app: &AppHandle, version: Option<&str>) -> Result<(), String> {
    let state = app.state::<AppState>();
    let _guard = lock(&state.data_lock);
    let text = data::load(&state.data_dir, PREFS)?;
    let value = version.map(|v| serde_json::Value::String(v.to_owned()));
    data::save(
        &state.data_dir,
        PREFS,
        &prefs_with(text.as_deref(), "justUpdated", value),
    )
}
