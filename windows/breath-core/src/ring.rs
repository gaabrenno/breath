//! Desenho do anel da bandeja: o mesmo `draw()` de `linux/icon.js`.

use ab_glyph::{point, Font, FontRef, Glyph, PxScale, ScaleFont};
use serde::Deserialize;
use std::f32::consts::{FRAC_PI_2, TAU};
use tiny_skia::{
    Color, FillRule, LineCap, Paint, PathBuilder, Pixmap, Stroke, StrokeDash, Transform,
};

/// O que o JS manda para desenhar um anel. A cor já vem decidida (`colorFor`).
#[derive(Debug, Clone, Deserialize)]
pub struct RingSpec {
    pub pct: Option<f64>,
    pub color: String,
    pub approx: bool,
}

// Mesma escala de linux/icon.js: anel fino e número grande.
const BASE: f32 = 22.0;
const LINE: f32 = 2.0;
const GRAY: (u8, u8, u8) = (0x88, 0x88, 0x88);

static FONT_BYTES: &[u8] = include_bytes!("../assets/DejaVuSans-Bold.ttf");

/// "#rrggbb" → RGB; qualquer outra coisa vira cinza.
fn parse_color(s: &str) -> (u8, u8, u8) {
    let Some(hex) = s.trim().strip_prefix('#') else {
        return GRAY;
    };
    if hex.len() != 6 || !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
        return GRAY;
    }
    let v = u32::from_str_radix(hex, 16).unwrap_or(0x888888);
    ((v >> 16) as u8, (v >> 8) as u8, v as u8)
}

fn paint(r: f32, g: f32, b: f32, a: f32) -> Paint<'static> {
    let mut p = Paint::default();
    p.set_color(Color::from_rgba(r, g, b, a).unwrap_or(Color::BLACK));
    p.anti_alias = true;
    p
}

/// Arco do círculo (c, c, rad) de `start` a `end` (radianos, sentido horário na
/// tela, como o `cr.arc` do cairo), em curvas cúbicas de até 90°.
fn arc_path(c: f32, rad: f32, start: f32, end: f32) -> Option<tiny_skia::Path> {
    let mut pb = PathBuilder::new();
    let segs = ((end - start) / FRAC_PI_2).ceil().max(1.0) as usize;
    let step = (end - start) / segs as f32;
    let k = 4.0 / 3.0 * (step / 4.0).tan();
    pb.move_to(c + rad * start.cos(), c + rad * start.sin());
    for i in 0..segs {
        let a0 = start + step * i as f32;
        let a1 = a0 + step;
        let (s0, c0) = a0.sin_cos();
        let (s1, c1) = a1.sin_cos();
        pb.cubic_to(
            c + rad * (c0 - k * s0),
            c + rad * (s0 + k * c0),
            c + rad * (c1 + k * s1),
            c + rad * (s1 - k * c1),
            c + rad * c1,
            c + rad * s1,
        );
    }
    pb.finish()
}

/// Escreve `text` centrado (pela caixa da tinta, como o `textExtents` do cairo)
/// em (c, c), em branco com opacidade `alpha`, direto nos pixels pré-multiplicados.
fn draw_text(pixmap: &mut Pixmap, text: &str, font_px: f32, c: f32, alpha: f32) {
    let Ok(font) = FontRef::try_from_slice(FONT_BYTES) else {
        return;
    };
    // Tamanho do cairo = em em pixels; o PxScale do ab_glyph é a altura da linha.
    let upem = font.units_per_em().unwrap_or(2048.0);
    let scaled = font.as_scaled(PxScale::from(font_px * font.height_unscaled() / upem));

    let mut glyphs: Vec<Glyph> = Vec::new();
    let mut x = 0.0;
    let mut prev = None;
    for ch in text.chars() {
        let id = scaled.glyph_id(ch);
        if let Some(p) = prev {
            x += scaled.kern(p, id);
        }
        glyphs.push(id.with_scale_and_position(scaled.scale(), point(x, 0.0)));
        x += scaled.h_advance(id);
        prev = Some(id);
    }
    let outlined: Vec<_> = glyphs
        .into_iter()
        .filter_map(|g| font.outline_glyph(g))
        .collect();
    let Some(first) = outlined.first() else {
        return;
    };
    let mut bounds = first.px_bounds();
    for g in &outlined[1..] {
        let b = g.px_bounds();
        bounds.min.x = bounds.min.x.min(b.min.x);
        bounds.min.y = bounds.min.y.min(b.min.y);
        bounds.max.x = bounds.max.x.max(b.max.x);
        bounds.max.y = bounds.max.y.max(b.max.y);
    }
    // px_bounds já vem em pixels inteiros; o deslocamento também, para não borrar.
    let dx = (c - (bounds.min.x + bounds.max.x) / 2.0).round();
    let dy = (c - (bounds.min.y + bounds.max.y) / 2.0).round();

    let (w, h) = (pixmap.width() as i32, pixmap.height() as i32);
    let data = pixmap.data_mut();
    for g in &outlined {
        let b = g.px_bounds();
        g.draw(|gx, gy, cov| {
            let x = (b.min.x + dx) as i32 + gx as i32;
            let y = (b.min.y + dy) as i32 + gy as i32;
            if x < 0 || y < 0 || x >= w || y >= h {
                return;
            }
            let a = (cov.clamp(0.0, 1.0) * alpha * 255.0).round() as u32;
            let i = ((y * w + x) * 4) as usize;
            for ch in &mut data[i..i + 4] {
                // Branco pré-multiplicado: src = (a, a, a, a); "over".
                *ch = (a + (*ch as u32 * (255 - a) + 127) / 255).min(255) as u8;
            }
        });
    }
}

/// Desenha o anel de `linux/icon.js` (`draw`) em `size` × `size`.
/// RGBA8 não pré-multiplicado, `size * size * 4` bytes.
pub fn render_ring(spec: &RingSpec, size: u32) -> Vec<u8> {
    let Some(mut pixmap) = Pixmap::new(size, size) else {
        return Vec::new();
    };
    let s = size as f32 / BASE;
    let line = LINE * s;
    let c = size as f32 / 2.0;
    let rad = c - line / 2.0;
    let pct = spec.pct.filter(|p| p.is_finite());

    // Trilha cinza: aparece em bandeja clara e escura.
    let stroke = Stroke {
        width: line,
        ..Stroke::default()
    };
    if let Some(circle) = PathBuilder::from_circle(c, c, rad) {
        let p = paint(0.5, 0.5, 0.5, 0.45);
        pixmap.stroke_path(&circle, &p, &stroke, Transform::identity(), None);
    }

    if let Some(pct) = pct.filter(|&p| p > 0.0) {
        let (r, g, b) = parse_color(&spec.color);
        let alpha = if spec.approx { 0.6 } else { 1.0 };
        let p = paint(r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0, alpha);
        let mut st = Stroke {
            width: line,
            line_cap: LineCap::Round,
            ..Stroke::default()
        };
        if spec.approx {
            st.dash = StrokeDash::new(vec![2.0 * s, 1.5 * s], 0.0);
        }
        let start = -FRAC_PI_2;
        let end = start + TAU * (pct / 100.0).min(1.0) as f32;
        if let Some(arc) = arc_path(c, rad, start, end) {
            pixmap.stroke_path(&arc, &p, &st, Transform::identity(), None);
        }
    }

    // O número vai sobre um disco escuro: legível em painel claro ou escuro.
    if let Some(disc) = PathBuilder::from_circle(c, c, rad - line / 2.0) {
        let p = paint(0.12, 0.12, 0.12, 0.85);
        pixmap.fill_path(&disc, &p, FillRule::Winding, Transform::identity(), None);
    }
    let text = match pct {
        Some(p) => format!("{}", p.round() as i64),
        None => "–".to_string(),
    };
    let font_px = if text.chars().count() >= 3 { 8.5 } else { 11.5 } * s;
    draw_text(
        &mut pixmap,
        &text,
        font_px,
        c,
        if pct.is_some() { 1.0 } else { 0.8 },
    );

    pixmap
        .pixels()
        .iter()
        .flat_map(|px| {
            let u = px.demultiply();
            [u.red(), u.green(), u.blue(), u.alpha()]
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const SIZE: u32 = 32;

    fn spec(pct: Option<f64>, color: &str, approx: bool) -> RingSpec {
        RingSpec {
            pct,
            color: color.into(),
            approx,
        }
    }

    fn px(img: &[u8], x: u32, y: u32) -> [u8; 4] {
        let i = ((y * SIZE + x) * 4) as usize;
        [img[i], img[i + 1], img[i + 2], img[i + 3]]
    }

    fn near(a: u8, b: u8, tol: u8) -> bool {
        a.abs_diff(b) <= tol
    }

    /// Cinza da trilha: rgba(0.5, 0.5, 0.5, 0.45) ≈ (128, 128, 128, 115).
    fn is_track(p: [u8; 4]) -> bool {
        p[0] == p[1] && p[1] == p[2] && near(p[0], 128, 6) && near(p[3], 115, 10)
    }

    /// Disco central: rgba(0.12, 0.12, 0.12, 0.85) ≈ (31, 31, 31, 217).
    fn is_disc(p: [u8; 4]) -> bool {
        p[0] < 50 && p[1] < 50 && p[2] < 50 && near(p[3], 217, 10)
    }

    #[test]
    fn tamanho_do_vetor() {
        let img = render_ring(&spec(Some(50.0), "#3b8eea", false), SIZE);
        assert_eq!(img.len(), (SIZE * SIZE * 4) as usize);
    }

    #[test]
    fn arco_comeca_no_topo_na_cor_pedida() {
        let img = render_ring(&spec(Some(50.0), "#3b8eea", false), SIZE);
        let top = px(&img, 16, 1);
        assert!(
            near(top[0], 59, 3) && near(top[1], 142, 3) && near(top[2], 234, 3),
            "{top:?}"
        );
        assert!(top[3] > 200, "{top:?}");
    }

    #[test]
    fn fora_do_arco_fica_a_trilha() {
        let img = render_ring(&spec(Some(50.0), "#3b8eea", false), SIZE);
        // 9 horas: fora dos 50% que vão do topo até as 6 horas pelo lado direito.
        assert!(is_track(px(&img, 1, 16)), "{:?}", px(&img, 1, 16));
        // 3 horas: dentro do arco.
        let p = px(&img, 30, 16);
        assert!(near(p[2], 234, 3) && p[3] > 200, "{p:?}");
    }

    #[test]
    fn aproximado_fica_translucido() {
        // Arco com alpha 0.6 sobre a trilha (0.45): 0.6 + 0.45 * 0.4 = 0.78 ≈ 199,
        // o mesmo valor que o PNG do Linux tem nesse pixel.
        let img = render_ring(&spec(Some(50.0), "#3b8eea", true), SIZE);
        let top = px(&img, 16, 1);
        assert!(near(top[3], 199, 20), "{top:?}");
        assert!(top[2] > top[0] + 60, "ainda azul: {top:?}");
    }

    #[test]
    fn aproximado_e_tracejado() {
        // Como no cairo, o vão do tracejado (1.5s) é menor que a ponta redonda
        // (2s de largura): no meio da linha o anel fica contínuo e o tracejado
        // aparece como recortes na borda. Em 220 px (s = 10) a borda externa
        // alterna entre o azul e a trilha; sem `approx`, é azul inteira.
        let size = 220u32;
        let at = |img: &[u8], a: f64| {
            let (x, y) = (110.0 + 108.0 * a.cos(), 110.0 + 108.0 * a.sin());
            let i = ((y as u32 * size + x as u32) * 4) as usize;
            [img[i], img[i + 1], img[i + 2], img[i + 3]]
        };
        let count = |approx: bool| {
            let img = render_ring(&spec(Some(100.0), "#3b8eea", approx), size);
            let (mut azul, mut vao) = (0, 0);
            for i in 0..360 {
                let p = at(&img, (i as f64).to_radians());
                if is_track(p) {
                    vao += 1;
                } else if p[2] > p[0] + 60 {
                    azul += 1;
                }
            }
            (azul, vao)
        };
        let (azul, vao) = count(true);
        assert!(azul > 200 && vao > 10, "azul {azul}, vão {vao}");
        assert_eq!(count(false), (360, 0));
    }

    #[test]
    fn sem_dados_o_topo_e_cinza() {
        let img = render_ring(&spec(None, "#888888", false), SIZE);
        assert!(is_track(px(&img, 16, 1)), "{:?}", px(&img, 16, 1));
    }

    #[test]
    fn disco_central_escuro() {
        // (16, 16) fica sob o traço "–" quando não há dados (como no Linux), então o
        // disco é conferido acima e abaixo do texto.
        for s in [
            spec(Some(50.0), "#3b8eea", false),
            spec(None, "#888888", false),
        ] {
            let img = render_ring(&s, SIZE);
            for (x, y) in [(16, 6), (16, 25)] {
                assert!(is_disc(px(&img, x, y)), "{:?} em ({x},{y})", px(&img, x, y));
            }
            assert!(px(&img, 16, 16)[3] > 200);
        }
    }

    #[test]
    fn texto_branco_no_centro() {
        // "–" (sem dados) cruza o centro, branco com alpha 0.8 sobre o disco.
        let img = render_ring(&spec(None, "#888888", false), SIZE);
        let p = px(&img, 16, 16);
        assert!(p[0] > 180 && p[0] == p[1] && p[1] == p[2], "{p:?}");
        // Algum pixel do número é branco puro.
        let img = render_ring(&spec(Some(42.0), "#3b8eea", false), SIZE);
        let branco = (8..24)
            .flat_map(|y| (8..24).map(move |x| (x, y)))
            .any(|(x, y)| px(&img, x, y)[..3].iter().all(|&c| c > 240));
        assert!(branco);
    }

    #[test]
    fn extremos_nao_entram_em_panico() {
        for pct in [0.0, 100.0, 150.0, -5.0, f64::NAN, f64::INFINITY, 1e300] {
            let img = render_ring(&spec(Some(pct), "#e5484d", false), SIZE);
            assert_eq!(img.len(), (SIZE * SIZE * 4) as usize);
        }
        for size in [0, 1, 16, 22, 44, 64] {
            let img = render_ring(&spec(Some(100.0), "#e5484d", true), size);
            assert_eq!(img.len(), (size * size * 4) as usize);
        }
        // 0%: só a trilha.
        let img = render_ring(&spec(Some(0.0), "#3b8eea", false), SIZE);
        assert!(is_track(px(&img, 16, 1)) && is_track(px(&img, 30, 16)));
        // 100%: o anel inteiro na cor.
        let img = render_ring(&spec(Some(100.0), "#e5484d", false), SIZE);
        let p = px(&img, 1, 16);
        assert!(
            near(p[0], 229, 3) && near(p[1], 72, 3) && p[3] > 200,
            "{p:?}"
        );
    }

    #[test]
    fn cor_invalida_vira_cinza() {
        assert_eq!(parse_color("#3b8eea"), (0x3b, 0x8e, 0xea));
        assert_eq!(parse_color(" #E5484D "), (0xe5, 0x48, 0x4d));
        for bad in [
            "", "#", "blue", "#12345", "#1234567", "#gggggg", "#ééé", "3b8eea",
        ] {
            assert_eq!(parse_color(bad), (0x88, 0x88, 0x88), "{bad}");
        }
        let img = render_ring(&spec(Some(50.0), "nada", false), SIZE);
        let top = px(&img, 16, 1);
        assert!(
            near(top[0], 0x88, 3) && top[0] == top[2] && top[3] > 200,
            "{top:?}"
        );
    }

    /// Grava PNGs para conferência visual: `BREATH_RING_PNG_DIR=/tmp/x cargo test ring`.
    #[test]
    fn grava_pngs_se_pedido() {
        let Some(dir) = std::env::var_os("BREATH_RING_PNG_DIR") else {
            return;
        };
        let dir = std::path::PathBuf::from(dir);
        let cases = [
            ("0", spec(Some(0.0), "#3b8eea", false)),
            ("42", spec(Some(42.0), "#3b8eea", false)),
            ("42a", spec(Some(42.0), "#3b8eea", true)),
            ("87", spec(Some(87.0), "#f5c542", false)),
            ("100", spec(Some(100.0), "#e5484d", false)),
            ("none", spec(None, "#888888", false)),
        ];
        for (name, s) in cases {
            for size in [22u32, 32, 44] {
                let img = render_ring(&s, size);
                let f = std::fs::File::create(dir.join(format!("ring-{name}-{size}.png"))).unwrap();
                let mut enc = png::Encoder::new(std::io::BufWriter::new(f), size, size);
                enc.set_color(png::ColorType::Rgba);
                enc.set_depth(png::BitDepth::Eight);
                enc.write_header().unwrap().write_image_data(&img).unwrap();
            }
        }
    }
}
