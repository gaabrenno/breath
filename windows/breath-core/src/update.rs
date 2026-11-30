//! Peças puras do atualizador: a chave pública e o `justUpdated` em prefs.json.

use base64::Engine;

/// Placeholder do `tauri.conf.json` até a chave real existir (Task 10).
pub const PUBKEY_PLACEHOLDER: &str = "REPLACE_WITH_UPDATER_PUBKEY";

/// A chave do updater do Tauri é o arquivo `.pub` do minisign em base64. Com
/// o placeholder (ou qualquer chave inválida) nenhuma atualização poderia ser
/// verificada, então o app nem consulta.
pub fn pubkey_usable(pubkey: &str) -> bool {
    let pubkey = pubkey.trim();
    if pubkey.is_empty() || pubkey == PUBKEY_PLACEHOLDER {
        return false;
    }
    let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(pubkey) else {
        return false;
    };
    let Ok(text) = String::from_utf8(bytes) else {
        return false;
    };
    minisign_verify::PublicKey::decode(&text).is_ok()
}

/// prefs.json com `key: value` gravado (ou `key` removida, com `None`),
/// preservando as outras chaves. Texto ausente, inválido ou que não é objeto
/// vira `{}` (como `loadPrefs` no JS).
pub fn prefs_with(text: Option<&str>, key: &str, value: Option<serde_json::Value>) -> String {
    let mut obj = text
        .and_then(|t| serde_json::from_str::<serde_json::Value>(t).ok())
        .and_then(|v| match v {
            serde_json::Value::Object(m) => Some(m),
            _ => None,
        })
        .unwrap_or_default();
    match value {
        Some(v) => {
            obj.insert(key.to_owned(), v);
        }
        None => {
            obj.remove(key);
        }
    }
    serde_json::Value::Object(obj).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    /// Chave pública de exemplo do minisign (README do projeto minisign).
    const PUB: &str = "untrusted comment: minisign public key E7620F1842B4E81F\nRWQf6LRCGA9i53mlYecO4IzT51TGPpvWucNSCh1CBM0QTaLn73Y7GFO3\n";

    #[test]
    fn placeholder_and_garbage_are_unusable() {
        assert!(!pubkey_usable(PUBKEY_PLACEHOLDER));
        assert!(!pubkey_usable(""));
        assert!(!pubkey_usable("bm90IGEga2V5"));
        assert!(!pubkey_usable("%%%"));
    }

    #[test]
    fn real_key_is_usable() {
        let b64 = base64::engine::general_purpose::STANDARD.encode(PUB);
        assert!(pubkey_usable(&b64));
    }

    #[test]
    fn prefs_with_keeps_other_keys() {
        let out = prefs_with(
            Some(r#"{"autostartSet":true,"pinNever":true}"#),
            "justUpdated",
            Some(json!("1.4.0")),
        );
        let v: Value = serde_json::from_str(&out).unwrap();
        assert_eq!(
            v,
            json!({"autostartSet": true, "pinNever": true, "justUpdated": "1.4.0"})
        );
    }

    #[test]
    fn prefs_with_none_removes_only_that_key() {
        let out = prefs_with(
            Some(r#"{"a":1,"justUpdated":"1.4.0"}"#),
            "justUpdated",
            None,
        );
        assert_eq!(
            serde_json::from_str::<Value>(&out).unwrap(),
            json!({"a": 1})
        );
    }

    #[test]
    fn prefs_with_missing_or_invalid_starts_empty() {
        for text in [None, Some("{x"), Some("[1]"), Some("null")] {
            let v: Value = serde_json::from_str(&prefs_with(text, "k", Some(json!(1)))).unwrap();
            assert_eq!(v, json!({"k": 1}));
        }
    }
}
