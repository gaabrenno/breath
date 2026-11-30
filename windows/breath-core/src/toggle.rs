//! O que um clique no anel (ou a perda de foco) faz com o painel.
//!
//! Dois cliques seguidos no anel (um duplo clique, ou um clique repetido sem
//! querer) chegam como dois `Click`: o primeiro abre o painel e o segundo, logo
//! depois, o fecharia. Um clique no anel logo depois de o painel fechar por
//! perda de foco é o mesmo clique que tirou o foco: fecha, não reabre.

use std::time::Duration;

/// Depois de o painel fechar por perda de foco, um clique no anel não o reabre.
pub const REOPEN_GUARD: Duration = Duration::from_millis(500);
/// Depois de o painel abrir, um clique no anel ou uma perda de foco não o fecha.
pub const SHOW_GUARD: Duration = Duration::from_millis(400);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    Show,
    Hide,
    Ignore,
}

fn within(since: Option<Duration>, guard: Duration) -> bool {
    since.is_some_and(|d| d < guard)
}

/// Clique esquerdo no anel. `since_shown`/`since_hidden`: tempo desde que o
/// painel abriu / fechou por perda de foco (`None` se nunca).
pub fn on_click(
    visible: bool,
    since_shown: Option<Duration>,
    since_hidden: Option<Duration>,
) -> Action {
    if visible {
        if within(since_shown, SHOW_GUARD) {
            Action::Ignore
        } else {
            Action::Hide
        }
    } else if within(since_hidden, REOPEN_GUARD) {
        Action::Ignore
    } else {
        Action::Show
    }
}

/// O painel perdeu o foco. Logo depois de abrir, é o segundo clique de um
/// duplo clique no anel (a barra de tarefas toma o foco): o painel fica e pega
/// o foco de volta (`Ignore`). Fora disso, fecha.
pub fn on_blur(visible: bool, since_shown: Option<Duration>) -> Action {
    if visible && !within(since_shown, SHOW_GUARD) {
        Action::Hide
    } else {
        Action::Ignore
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ms(v: u64) -> Option<Duration> {
        Some(Duration::from_millis(v))
    }

    #[test]
    fn clique_abre_quando_fechado() {
        assert_eq!(on_click(false, None, None), Action::Show);
        assert_eq!(on_click(false, ms(5000), ms(5000)), Action::Show);
    }

    #[test]
    fn clique_fecha_quando_aberto_ha_tempo() {
        assert_eq!(on_click(true, ms(400), None), Action::Hide);
        assert_eq!(on_click(true, None, None), Action::Hide);
    }

    #[test]
    fn duplo_clique_nao_fecha_o_que_acabou_de_abrir() {
        assert_eq!(on_click(true, ms(0), None), Action::Ignore);
        assert_eq!(on_click(true, ms(399), None), Action::Ignore);
    }

    #[test]
    fn clique_que_tirou_o_foco_nao_reabre() {
        assert_eq!(on_click(false, ms(2000), ms(100)), Action::Ignore);
        assert_eq!(on_click(false, ms(2000), ms(499)), Action::Ignore);
        assert_eq!(on_click(false, ms(2000), ms(500)), Action::Show);
    }

    #[test]
    fn perda_de_foco_logo_depois_de_abrir_nao_fecha() {
        assert_eq!(on_blur(true, ms(50)), Action::Ignore);
        assert_eq!(on_blur(true, ms(400)), Action::Hide);
        assert_eq!(on_blur(true, None), Action::Hide);
        assert_eq!(on_blur(false, ms(50)), Action::Ignore);
    }
}
