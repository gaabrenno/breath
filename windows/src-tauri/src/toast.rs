//! Toasts nativos do Windows (o aviso de 90%).

/// Toast simples. `app_id` é o AUMID, igual ao `identifier` do Tauri: o
/// instalador NSIS grava esse AUMID no atalho do Menu Iniciar.
#[cfg(windows)]
pub fn show(app_id: &str, title: &str, body: &str) -> Result<(), String> {
    use tauri_winrt_notification::Toast;
    Toast::new(app_id)
        .title(title)
        .text1(body)
        .show()
        .map_err(|e| format!("toast: {e:?}"))
}

/// Fora do Windows não há toast (o crate só precisa compilar).
#[cfg(not(windows))]
pub fn show(_app_id: &str, _title: &str, _body: &str) -> Result<(), String> {
    Ok(())
}
