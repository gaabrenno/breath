//! Toasts nativos do Windows: o aviso de 90%, o "atualizado" e o convite para fixar.

use serde::Deserialize;
use tauri::AppHandle;

/// Textos do convite para fixar (vêm do `t()` do JS).
#[derive(Debug, Deserialize)]
pub struct PinTexts {
    pub title: String,
    pub body: String,
    pub now: String,
    pub later: String,
    pub never: String,
}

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

/// Convite para fixar, com três botões. "now" abre as Configurações da barra
/// de tarefas; "never" emite `pin-never` para o JS gravar `pinNever`; "later"
/// só fecha. Num app sem pacote o clique no botão chega enquanto o processo
/// vive, o que vale para o Breath (fica na bandeja o tempo todo).
#[cfg(windows)]
pub fn pin_prompt(app: &AppHandle, texts: &PinTexts) -> Result<(), String> {
    use tauri::Emitter;
    use tauri_winrt_notification::Toast;
    let handle = app.clone();
    Toast::new(&app.config().identifier)
        .title(&texts.title)
        .text1(&texts.body)
        .add_button(&texts.now, "now")
        .add_button(&texts.later, "later")
        .add_button(&texts.never, "never")
        .on_activated(move |action| {
            match action.as_deref() {
                Some("now") => {
                    if let Err(e) = crate::pin::open_settings(&handle) {
                        eprintln!("breath: abrir configurações da barra: {e}");
                    }
                }
                Some("never") => {
                    let _ = handle.emit("pin-never", ());
                }
                _ => {}
            }
            Ok(())
        })
        .show()
        .map_err(|e| format!("toast: {e:?}"))
}

#[cfg(not(windows))]
pub fn pin_prompt(_app: &AppHandle, _texts: &PinTexts) -> Result<(), String> {
    Ok(())
}
