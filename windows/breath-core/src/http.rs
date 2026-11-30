//! GET do uso na API da Anthropic. O token nunca aparece nos erros e os
//! redirects não são seguidos (o token só vai para o host de `USAGE_URL`).

use serde::Serialize;
use std::time::Duration;

pub const USAGE_URL: &str = "https://api.anthropic.com/api/oauth/usage";

#[derive(Debug, Serialize)]
pub struct HttpReply {
    pub status: u16,
    pub body: String,
}

/// Texto genérico, sem URL, headers ou o `Display` do reqwest.
fn net_error(e: &reqwest::Error) -> String {
    let kind = if e.is_timeout() {
        "timeout"
    } else if e.is_connect() {
        "conexão"
    } else {
        "outro"
    };
    format!("rede: {kind}")
}

pub async fn fetch_usage(token: &str) -> Result<HttpReply, String> {
    fetch_usage_at(USAGE_URL, token).await
}

pub async fn fetch_usage_at(url: &str, token: &str) -> Result<HttpReply, String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| net_error(&e))?;
    let mut auth = reqwest::header::HeaderValue::from_str(&format!("Bearer {token}"))
        .map_err(|_| "token inválido".to_string())?;
    auth.set_sensitive(true);
    let resp = client
        .get(url)
        .header("Authorization", auth)
        .header("anthropic-beta", "oauth-2025-04-20")
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| net_error(&e))?;
    let status = resp.status().as_u16();
    let body = resp.text().await.map_err(|e| net_error(&e))?;
    Ok(HttpReply { status, body })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{ErrorKind, Read, Write};
    use std::net::{TcpListener, TcpStream};
    use std::thread;
    use std::time::{Duration, Instant};

    const TOKEN: &str = "sk-ant-oat-SECRET";

    fn read_request(s: &mut TcpStream) -> String {
        let mut buf = Vec::new();
        let mut tmp = [0u8; 1024];
        while !buf.windows(4).any(|w| w == b"\r\n\r\n") {
            let n = s
                .read(&mut tmp)
                .expect("leitura da requisição (timeout de 2 s)");
            if n == 0 {
                break;
            }
            buf.extend_from_slice(&tmp[..n]);
        }
        String::from_utf8_lossy(&buf).into_owned()
    }

    /// Servidor de um disparo: responde `response` à primeira requisição e
    /// devolve (requisição, quantas conexões extras chegaram depois).
    fn one_shot(
        response: impl FnOnce(&str) -> String,
    ) -> (String, thread::JoinHandle<(String, usize)>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let response = response(&base);
        let h = thread::spawn(move || {
            listener.set_nonblocking(true).unwrap();
            let deadline = Instant::now() + Duration::from_secs(5);
            let mut s = loop {
                match listener.accept() {
                    Ok((s, _)) => break s,
                    Err(e) if e.kind() == ErrorKind::WouldBlock && Instant::now() < deadline => {
                        thread::sleep(Duration::from_millis(5))
                    }
                    Err(e) => panic!("servidor de teste sem requisição: {e}"),
                }
            };
            s.set_nonblocking(false).unwrap();
            s.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
            let req = read_request(&mut s);
            s.write_all(response.as_bytes()).unwrap();
            drop(s);
            let mut extra = 0;
            for _ in 0..30 {
                if listener.accept().is_ok() {
                    extra += 1;
                }
                thread::sleep(Duration::from_millis(10));
            }
            (req, extra)
        });
        (base, h)
    }

    #[tokio::test]
    async fn ok_returns_status_and_body_with_headers() {
        let body = "{\"five_hour\":{}}";
        let (base, h) = one_shot(|_| {
            format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            )
        });
        let r = fetch_usage_at(&format!("{base}/api/oauth/usage"), TOKEN)
            .await
            .unwrap();
        assert_eq!(r.status, 200);
        assert_eq!(r.body, body);
        let (req, _) = h.join().unwrap();
        let lower = req.to_ascii_lowercase();
        assert!(req.starts_with("GET /api/oauth/usage HTTP/1.1"));
        assert!(lower.contains(&format!(
            "authorization: bearer {}",
            TOKEN.to_ascii_lowercase()
        )));
        assert!(lower.contains("anthropic-beta: oauth-2025-04-20"));
        assert!(lower.contains("accept: application/json"));
    }

    #[tokio::test]
    async fn redirect_is_not_followed() {
        let (base, h) = one_shot(|base| {
            format!(
                "HTTP/1.1 302 Found\r\nLocation: {base}/again\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
            )
        });
        let r = fetch_usage_at(&format!("{base}/api/oauth/usage"), TOKEN)
            .await
            .unwrap();
        assert_eq!(r.status, 302);
        let (req, extra) = h.join().unwrap();
        assert!(req.starts_with("GET /api/oauth/usage "));
        assert_eq!(extra, 0, "o redirect não pode ser seguido");
    }

    #[tokio::test]
    async fn connection_error_hides_token() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = l.local_addr().unwrap();
        drop(l);
        let err = fetch_usage_at(&format!("http://{addr}/api/oauth/usage"), TOKEN)
            .await
            .unwrap_err();
        assert!(
            ["rede: timeout", "rede: conexão", "rede: outro"].contains(&err.as_str()),
            "{err}"
        );
        assert!(!err.contains(TOKEN));
        assert!(!err.contains("SECRET"));
    }

    #[test]
    fn usage_url_is_anthropic() {
        assert_eq!(USAGE_URL, "https://api.anthropic.com/api/oauth/usage");
    }
}
