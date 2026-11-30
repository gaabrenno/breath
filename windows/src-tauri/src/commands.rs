//! Comandos chamados pela WebView (`invoke`). Nomes em snake_case; o Tauri
//! converte os argumentos camelCase do JS (`mtimeFloorMs` → `mtime_floor_ms`).

use breath_core::{data, http, logs::LogBatch};
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::{autostart, lock, pin, toast, tray, AppState};

/// Página de uso, a mesma do Linux.
pub const USAGE_PAGE: &str = "https://claude.ai/settings/usage";

/// Texto de `.credentials.json`. Só leitura; o conteúdo nunca vai para log ou erro.
#[tauri::command]
pub async fn read_credentials(state: State<'_, AppState>) -> Result<String, String> {
    std::fs::read_to_string(&state.credentials).map_err(|e| format!("credenciais: {}", e.kind()))
}

#[tauri::command]
pub async fn fetch_usage(token: String) -> Result<http::HttpReply, String> {
    http::fetch_usage(&token).await
}

#[tauri::command]
pub async fn data_load(name: String, state: State<'_, AppState>) -> Result<Option<String>, String> {
    let _guard = lock(&state.data_lock);
    data::load(&state.data_dir, &name)
}

#[tauri::command]
pub async fn data_save(
    name: String,
    text: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let _guard = lock(&state.data_lock);
    data::save(&state.data_dir, &name, &text)
}

#[tauri::command]
pub async fn logs_read(
    mtime_floor_ms: f64,
    state: State<'_, AppState>,
) -> Result<LogBatch, String> {
    Ok(lock(&state.logs).read(mtime_floor_ms))
}

/// Esquece os offsets: a próxima leitura entrega cada arquivo desde o início.
/// O JS chama uma vez ao carregar, para o cache dele e os offsets daqui andarem juntos.
#[tauri::command]
pub async fn logs_reset(state: State<'_, AppState>) -> Result<(), String> {
    lock(&state.logs).offsets.clear();
    Ok(())
}

/// Cria os dois anéis (primeiro "session", depois "weekly") e o menu nativo.
#[tauri::command]
pub fn init_ui(app: AppHandle, labels: tray::MenuLabels) -> Result<(), String> {
    tray::init(&app, &labels).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_rings(app: AppHandle, payload: tray::RingsPayload) -> Result<(), String> {
    tray::set_rings(&app, &payload).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    toast::show(&app.config().identifier, &title, &body)
}

#[tauri::command]
pub fn open_usage(app: AppHandle) -> Result<(), String> {
    app.opener()
        .open_url(USAGE_PAGE, None::<&str>)
        .map_err(|e| e.to_string())
}

/// Altura do conteúdo do painel em pixels lógicos (a largura é fixa).
#[tauri::command]
pub fn panel_resize(app: AppHandle, height: f64) -> Result<(), String> {
    tray::panel_resize(&app, height).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn panel_hide(app: AppHandle) {
    tray::hide_panel(&app);
}

/// Liga o início com o Windows (`HKCU\...\Run\Breath`). O JS chama só na
/// primeira execução (`prefs.autostartSet` ausente).
#[tauri::command]
pub async fn autostart_enable() -> Result<(), String> {
    autostart::enable()
}

/// Anéis escondidos no estouro da bandeja? `None` = não deu para saber.
/// Experimental (veja `pin.rs`). Assíncrono: `TrayIcon::rect` pede a resposta
/// à thread principal.
#[tauri::command]
pub async fn rings_hidden(app: AppHandle) -> Option<bool> {
    pin::rings_hidden(&app)
}

#[tauri::command]
pub async fn pin_prompt(app: AppHandle, texts: toast::PinTexts) -> Result<(), String> {
    toast::pin_prompt(&app, &texts)
}

/// Item "Fixar na barra…" do menu: abre as Configurações da barra de tarefas.
#[tauri::command]
pub fn open_pin_settings(app: AppHandle) -> Result<(), String> {
    pin::open_settings(&app)
}
