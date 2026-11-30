//! O anel está na área visível da bandeja ou no estouro ("ícones ocultos")?
//! Experimental: o roteiro manual numa máquina real decide se fica.

use crate::place::Rect;

fn center_inside(icon: Rect, area: Rect) -> bool {
    let cx = icon.x as i64 + icon.w as i64 / 2;
    let cy = icon.y as i64 + icon.h as i64 / 2;
    cx >= area.x as i64
        && cx < area.x as i64 + area.w as i64
        && cy >= area.y as i64
        && cy < area.y as i64 + area.h as i64
}

/// `Some(true)` se o ícone está fora da área visível da bandeja, `Some(false)`
/// se está dentro, `None` se falta um dos retângulos (ou ele é vazio).
pub fn classify(icon: Option<Rect>, area: Option<Rect>) -> Option<bool> {
    let (icon, area) = (icon?, area?);
    if icon.w <= 0 || icon.h <= 0 || area.w <= 0 || area.h <= 0 {
        return None;
    }
    Some(!center_inside(icon, area))
}

/// Junta os anéis: qualquer um fora → `Some(true)`; todos dentro →
/// `Some(false)`; qualquer um desconhecido (ou nenhum) → `None`.
pub fn any_hidden(each: &[Option<bool>]) -> Option<bool> {
    if each.is_empty() {
        return None;
    }
    let mut hidden = false;
    for v in each {
        hidden |= (*v)?;
    }
    Some(hidden)
}

#[cfg(test)]
mod tests {
    use super::*;

    const AREA: Rect = Rect {
        x: 1500,
        y: 1032,
        w: 300,
        h: 48,
    };
    const fn icon(x: i32, y: i32) -> Rect {
        Rect { x, y, w: 24, h: 24 }
    }

    #[test]
    fn inside_is_visible() {
        assert_eq!(classify(Some(icon(1600, 1044)), Some(AREA)), Some(false));
    }

    #[test]
    fn outside_is_hidden() {
        // no flyout de ocultos, acima da barra
        assert_eq!(classify(Some(icon(1600, 900)), Some(AREA)), Some(true));
        // à esquerda da área
        assert_eq!(classify(Some(icon(100, 1044)), Some(AREA)), Some(true));
    }

    #[test]
    fn missing_or_empty_is_unknown() {
        assert_eq!(classify(None, Some(AREA)), None);
        assert_eq!(classify(Some(icon(1600, 1044)), None), None);
        assert_eq!(classify(None, None), None);
        let empty = Rect {
            x: 0,
            y: 0,
            w: 0,
            h: 0,
        };
        assert_eq!(classify(Some(empty), Some(AREA)), None);
    }

    #[test]
    fn any_hidden_combines() {
        assert_eq!(any_hidden(&[Some(false), Some(false)]), Some(false));
        assert_eq!(any_hidden(&[Some(false), Some(true)]), Some(true));
        assert_eq!(any_hidden(&[Some(true), None]), None);
        assert_eq!(any_hidden(&[]), None);
    }
}
