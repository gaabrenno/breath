//! Convite para fixar os anéis: os anéis estão escondidos no estouro da
//! bandeja? **Experimental**: o roteiro manual numa máquina real decide se a
//! detecção fica. Na dúvida devolve `None`, e o JS não repete o convite.

use breath_core::pin::{any_hidden, classify};
use breath_core::place::Rect;
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

use crate::tray::{place_rect, RING_IDS};

/// Página "Personalização → Barra de tarefas" das Configurações, onde ficam
/// os interruptores "Outros ícones da bandeja".
pub const TASKBAR_SETTINGS: &str = "ms-settings:taskbar";

pub fn open_settings(app: &AppHandle) -> Result<(), String> {
    app.opener()
        .open_url(TASKBAR_SETTINGS, None::<&str>)
        .map_err(|e| e.to_string())
}

/// Compara o retângulo de cada anel (`TrayIcon::rect`, via
/// `Shell_NotifyIconGetRect`) com o de `Shell_TrayWnd` → `TrayNotifyWnd`.
/// Algum fora → `Some(true)`; os dois dentro → `Some(false)`; qualquer coisa
/// não encontrada → `None`.
pub fn rings_hidden(app: &AppHandle) -> Option<bool> {
    let area = tray_area();
    let each: Vec<Option<bool>> = RING_IDS
        .into_iter()
        .map(|id| {
            let icon = app
                .tray_by_id(id)
                .and_then(|t| t.rect().ok().flatten())
                .map(|r| place_rect(&r));
            classify(icon, area)
        })
        .collect();
    any_hidden(&each)
}

/// Retângulo (físico, de tela) da área de notificação visível da barra principal.
#[cfg(windows)]
fn tray_area() -> Option<Rect> {
    use windows_sys::w;
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::{FindWindowExW, FindWindowW, GetWindowRect};

    // SAFETY: nomes de classe são literais UTF-16 terminados em nulo; `rect` é
    // um RECT local válido para escrita; janelas nulas são checadas antes.
    unsafe {
        let taskbar = FindWindowW(w!("Shell_TrayWnd"), std::ptr::null());
        if taskbar.is_null() {
            return None;
        }
        let notify = FindWindowExW(
            taskbar,
            std::ptr::null_mut(),
            w!("TrayNotifyWnd"),
            std::ptr::null(),
        );
        if notify.is_null() {
            return None;
        }
        let mut rect: RECT = std::mem::zeroed();
        if GetWindowRect(notify, &mut rect) == 0 {
            return None;
        }
        Some(Rect {
            x: rect.left,
            y: rect.top,
            w: rect.right - rect.left,
            h: rect.bottom - rect.top,
        })
    }
}

#[cfg(not(windows))]
fn tray_area() -> Option<Rect> {
    None
}
