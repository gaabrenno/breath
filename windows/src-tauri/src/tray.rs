//! Os dois anéis na bandeja, o menu nativo e a janela do painel.

use std::sync::Mutex;
use std::time::Instant;

use breath_core::place::{panel_position, Rect as PlaceRect};
use breath_core::ring::{render_ring, RingSpec};
use breath_core::toggle::{self, Action};
use serde::Deserialize;
use tauri::image::Image;
use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, WindowEvent,
};

use crate::lock;

/// Ids dos ícones, nesta ordem de criação: o Windows guarda a escolha de
/// "fixado" por executável + id do ícone, então a ordem nunca muda.
pub const RING_IDS: [&str; 2] = ["session", "weekly"];
pub const PANEL: &str = "panel";
pub const PANEL_WIDTH: f64 = 360.0;
/// Cinza de "sem dados" (`COLORS.gray` de thresholds.js).
const GRAY: &str = "#888888";

#[derive(Debug, Deserialize)]
pub struct MenuLabels {
    pub refresh: String,
    pub usage: String,
    pub pin: String,
    pub quit: String,
    pub session: String,
    pub weekly: String,
}

/// `RingSpec` + tooltip, como sai de `ringsPayload` (rings.js).
#[derive(Debug, Deserialize)]
pub struct RingPayload {
    #[serde(flatten)]
    pub spec: RingSpec,
    pub tooltip: String,
}

#[derive(Debug, Deserialize)]
pub struct RingsPayload {
    pub session: RingPayload,
    pub weekly: RingPayload,
}

#[derive(Default)]
pub struct PanelState {
    /// Quando o painel fechou por perda de foco.
    hidden_at: Mutex<Option<Instant>>,
    /// Quando o painel abriu pela última vez (guarda do duplo clique).
    shown_at: Mutex<Option<Instant>>,
    /// Retângulo (físico) do último anel clicado, para reposicionar ao redimensionar.
    anchor: Mutex<Option<PlaceRect>>,
    /// Altura lógica do conteúdo, informada pelo JS.
    height: Mutex<Option<f64>>,
}

/// Lado do ícone pequeno da bandeja no DPI do sistema (16 px a 100%, 24 a 150%…).
#[cfg(windows)]
fn icon_size() -> u32 {
    use windows_sys::Win32::UI::HiDpi::{GetDpiForSystem, GetSystemMetricsForDpi};
    use windows_sys::Win32::UI::WindowsAndMessaging::SM_CXSMICON;
    // SAFETY: funções sem ponteiros; só leem métricas do sistema.
    let px = unsafe { GetSystemMetricsForDpi(SM_CXSMICON, GetDpiForSystem()) };
    if px > 0 {
        px as u32
    } else {
        32
    }
}

#[cfg(not(windows))]
fn icon_size() -> u32 {
    32
}

fn ring_image(spec: &RingSpec) -> Image<'static> {
    let size = icon_size();
    Image::new_owned(render_ring(spec, size), size, size)
}

fn build_menu(app: &AppHandle, labels: &MenuLabels) -> tauri::Result<Menu<tauri::Wry>> {
    Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "refresh", &labels.refresh, true, None::<&str>)?,
            &MenuItem::with_id(app, "usage", &labels.usage, true, None::<&str>)?,
            &MenuItem::with_id(app, "pin", &labels.pin, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", &labels.quit, true, None::<&str>)?,
        ],
    )
}

/// Cria os dois anéis (cinza, "sem dados") com o mesmo menu. Idempotente: um
/// reload da WebView não duplica os ícones.
pub fn init(app: &AppHandle, labels: &MenuLabels) -> tauri::Result<()> {
    let tooltips = [&labels.session, &labels.weekly];
    let empty = RingSpec {
        pct: None,
        color: GRAY.into(),
        approx: false,
    };
    for (id, tooltip) in RING_IDS.into_iter().zip(tooltips) {
        if app.tray_by_id(id).is_some() {
            continue;
        }
        TrayIconBuilder::with_id(id)
            .icon(ring_image(&empty))
            .tooltip(tooltip)
            .menu(&build_menu(app, labels)?)
            .show_menu_on_left_click(false)
            .on_tray_icon_event(on_tray_event)
            .build(app)?;
    }
    Ok(())
}

pub fn set_rings(app: &AppHandle, payload: &RingsPayload) -> tauri::Result<()> {
    for (id, ring) in RING_IDS
        .into_iter()
        .zip([&payload.session, &payload.weekly])
    {
        if let Some(tray) = app.tray_by_id(id) {
            tray.set_icon(Some(ring_image(&ring.spec)))?;
            tray.set_tooltip(Some(&ring.tooltip))?;
        }
    }
    Ok(())
}

pub fn on_menu_event(app: &AppHandle, event: MenuEvent) {
    match event.id().as_ref() {
        "refresh" => {
            let _ = app.emit("menu-refresh", ());
        }
        "usage" => {
            let _ = crate::commands::open_usage(app.clone());
        }
        "pin" => {
            let _ = app.emit("menu-pin", ());
        }
        "quit" => app.exit(0),
        _ => {}
    }
}

fn on_tray_event(tray: &TrayIcon, event: TrayIconEvent) {
    if let TrayIconEvent::Click {
        rect,
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
    } = event
    {
        toggle_panel(tray.app_handle(), place_rect(&rect));
    }
}

pub(crate) fn place_rect(rect: &tauri::Rect) -> PlaceRect {
    let pos = rect.position.to_physical::<i32>(1.0);
    let size = rect.size.to_physical::<i32>(1.0);
    PlaceRect {
        x: pos.x,
        y: pos.y,
        w: size.width,
        h: size.height,
    }
}

fn panel(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window(PANEL)
}

fn since(at: &Mutex<Option<Instant>>) -> Option<std::time::Duration> {
    lock(at).map(|t| t.elapsed())
}

fn toggle_panel(app: &AppHandle, icon: PlaceRect) {
    let Some(win) = panel(app) else { return };
    let state = app.state::<PanelState>();
    let visible = win.is_visible().unwrap_or(false);
    match toggle::on_click(visible, since(&state.shown_at), since(&state.hidden_at)) {
        Action::Show => show_at(app, &win, icon),
        Action::Hide => hide_panel(app),
        Action::Ignore => {}
    }
}

fn show_at(app: &AppHandle, win: &WebviewWindow, icon: PlaceRect) {
    *lock(&app.state::<PanelState>().anchor) = Some(icon);
    mark_shown(app);
    if let Err(e) = place(app, win) {
        eprintln!("breath: posicionar o painel: {e}");
    }
    let _ = win.show();
    let _ = win.set_focus();
    let _ = app.emit("panel-shown", ());
}

/// Mostra o painel (sem alternar): é o que acontece quando o Breath é aberto de
/// novo com ele já rodando. Fica junto do anel da sessão; sem o retângulo dele,
/// usa o último anel clicado ou o canto inferior direito da área de trabalho.
pub fn show_panel(app: &AppHandle) {
    let Some(win) = panel(app) else { return };
    let icon = app
        .tray_by_id(RING_IDS[0])
        .and_then(|t| t.rect().ok().flatten())
        .map(|r| place_rect(&r))
        .or(*lock(&app.state::<PanelState>().anchor))
        .or_else(|| corner_of_work_area(app));
    match icon {
        Some(icon) => show_at(app, &win, icon),
        None => {
            mark_shown(app);
            let _ = win.show();
            let _ = win.set_focus();
            let _ = app.emit("panel-shown", ());
        }
    }
}

fn mark_shown(app: &AppHandle) {
    *lock(&app.state::<PanelState>().shown_at) = Some(Instant::now());
}

fn corner_of_work_area(app: &AppHandle) -> Option<PlaceRect> {
    let monitor = app.primary_monitor().ok().flatten()?;
    let area = monitor.work_area();
    Some(PlaceRect {
        x: area.position.x + area.size.width as i32 - 1,
        y: area.position.y + area.size.height as i32 - 1,
        w: 1,
        h: 1,
    })
}

/// Põe o painel perto do anel, dentro da área de trabalho do monitor do anel.
fn place(app: &AppHandle, win: &WebviewWindow) -> tauri::Result<()> {
    let state = app.state::<PanelState>();
    let Some(icon) = *lock(&state.anchor) else {
        return Ok(());
    };
    let monitor = match app.monitor_from_point(icon.x as f64, icon.y as f64)? {
        Some(m) => Some(m),
        None => app.primary_monitor()?,
    };
    let Some(monitor) = monitor else {
        return Ok(());
    };
    let scale = monitor.scale_factor();
    let height = lock(&state.height).unwrap_or_else(|| {
        win.outer_size()
            .map(|s| s.height as f64 / scale)
            .unwrap_or(240.0)
    });
    let area = monitor.work_area();
    let work = PlaceRect {
        x: area.position.x,
        y: area.position.y,
        w: area.size.width as i32,
        h: area.size.height as i32,
    };
    let pw = (PANEL_WIDTH * scale).round() as i32;
    let ph = (height * scale).round() as i32;
    let (x, y) = panel_position(icon, pw, ph, work);
    // Posição e tamanho em pixels físicos do monitor de destino: com DPIs
    // diferentes entre monitores, um tamanho lógico seria convertido pela
    // escala do monitor atual da janela e não bateria com a posição calculada.
    win.set_position(PhysicalPosition::new(x, y))?;
    win.set_size(PhysicalSize::new(pw.max(1) as u32, ph.max(1) as u32))?;
    Ok(())
}

pub fn panel_resize(app: &AppHandle, height: f64) -> tauri::Result<()> {
    if !height.is_finite() || height <= 0.0 {
        return Ok(());
    }
    let height = height.min(2000.0);
    *lock(&app.state::<PanelState>().height) = Some(height);
    let Some(win) = panel(app) else { return Ok(()) };
    if win.is_visible().unwrap_or(false) {
        place(app, &win)
    } else {
        // Escondido não há monitor de destino; usa a escala atual da janela.
        // place() recalcula o tamanho físico ao mostrar.
        let scale = win.scale_factor().unwrap_or(1.0);
        win.set_size(PhysicalSize::new(
            (PANEL_WIDTH * scale).round() as u32,
            (height * scale).round().max(1.0) as u32,
        ))
    }
}

pub fn hide_panel(app: &AppHandle) {
    if let Some(win) = panel(app) {
        let _ = win.hide();
    }
}

/// O painel some ao perder o foco; fechar (Alt+F4) só esconde, porque a
/// WebView dele é onde o runtime roda (por isso o `additionalBrowserArgs` do
/// tauri.conf.json desliga o freio de contadores de páginas escondidas).
pub fn setup_panel(app: &AppHandle) {
    let Some(win) = panel(app) else { return };
    let handle = app.clone();
    win.on_window_event(move |event| match event {
        WindowEvent::Focused(false) => {
            let Some(w) = panel(&handle) else { return };
            let state = handle.state::<PanelState>();
            let visible = w.is_visible().unwrap_or(false);
            match toggle::on_blur(visible, since(&state.shown_at)) {
                Action::Hide => {
                    let _ = w.hide();
                    *lock(&state.hidden_at) = Some(Instant::now());
                }
                // Segundo clique de um duplo clique no anel: fica e pega o foco de volta.
                Action::Ignore if visible => {
                    let _ = w.set_focus();
                }
                _ => {}
            }
        }
        WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            hide_panel(&handle);
        }
        _ => {}
    });
}
