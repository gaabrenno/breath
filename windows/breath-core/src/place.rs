//! Onde abrir o painel: perto do ícone da bandeja, dentro da área de trabalho.

/// Retângulo em pixels físicos.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

/// Folga entre o painel e o ícone/borda.
pub const GAP: i32 = 8;

fn clamp(v: i32, lo: i32, hi: i32) -> i32 {
    // hi < lo quando o painel é maior que a área: encosta no início.
    v.min(hi).max(lo)
}

/// Canto superior esquerdo do painel `(pw, ph)`.
///
/// Centraliza no ícone na horizontal. Abre acima do ícone se houver espaço na
/// área de trabalho (barra embaixo); senão, abaixo (barra em cima). Por fim,
/// prende tudo dentro da área de trabalho com uma folga de [`GAP`].
pub fn panel_position(icon: Rect, pw: i32, ph: i32, work: Rect) -> (i32, i32) {
    let x = icon.x + icon.w / 2 - pw / 2;
    let above = icon.y - GAP - ph;
    let y = if above >= work.y {
        above
    } else {
        icon.y + icon.h + GAP
    };
    let x = clamp(x, work.x + GAP, work.x + work.w - pw - GAP);
    let y = clamp(y, work.y + GAP, work.y + work.h - ph - GAP);
    (x, y)
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn r(x: i32, y: i32, w: i32, h: i32) -> Rect {
        Rect { x, y, w, h }
    }

    // 1920×1080 com a barra de 48 px embaixo.
    const WORK: Rect = r(0, 0, 1920, 1032);

    #[test]
    fn barra_embaixo_abre_acima_do_icone() {
        let icon = r(1700, 1040, 32, 40);
        let (x, y) = panel_position(icon, 360, 300, WORK);
        assert_eq!(x, 1716 - 180);
        assert_eq!(y, 1032 - 300 - GAP);
    }

    #[test]
    fn icone_no_canto_fica_dentro_da_area() {
        let icon = r(1900, 1040, 20, 40);
        let (x, _) = panel_position(icon, 360, 300, WORK);
        assert_eq!(x, 1920 - 360 - GAP);
    }

    #[test]
    fn barra_em_cima_abre_abaixo_do_icone() {
        let work = r(0, 48, 1920, 1032);
        let icon = r(1700, 4, 32, 40);
        let (_, y) = panel_position(icon, 360, 300, work);
        assert_eq!(y, 48 + GAP);
    }

    #[test]
    fn segundo_monitor_com_coordenadas_negativas() {
        let work = r(-1280, 0, 1280, 984);
        let icon = r(-1290, 990, 32, 40);
        let (x, y) = panel_position(icon, 360, 200, work);
        assert_eq!(x, -1280 + GAP);
        assert_eq!(y, 984 - 200 - GAP);
    }

    #[test]
    fn painel_maior_que_a_area_encosta_no_inicio() {
        let work = r(0, 0, 300, 200);
        let icon = r(100, 210, 32, 32);
        assert_eq!(panel_position(icon, 360, 400, work), (GAP, GAP));
    }
}
