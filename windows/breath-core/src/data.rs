//! Leitura e gravação atômica de `state.json` e `prefs.json`.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::Path;

/// Únicos arquivos que a interface pode ler ou gravar.
pub const DATA_FILES: [&str; 2] = ["state.json", "prefs.json"];

fn check(name: &str) -> Result<(), String> {
    if DATA_FILES.contains(&name) {
        Ok(())
    } else {
        Err(format!("arquivo não permitido: {name}"))
    }
}

/// Conteúdo de `dir/name`; `Ok(None)` se o arquivo não existe.
pub fn load(dir: &Path, name: &str) -> Result<Option<String>, String> {
    check(name)?;
    match fs::read_to_string(dir.join(name)) {
        Ok(text) => Ok(Some(text)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("ler {name}: {}", e.kind())),
    }
}

/// Grava `text` em `dir/name` via `name.tmp` + rename (cria `dir` se preciso).
pub fn save(dir: &Path, name: &str, text: &str) -> Result<(), String> {
    check(name)?;
    let io = |e: std::io::Error| format!("gravar {name}: {}", e.kind());
    fs::create_dir_all(dir).map_err(io)?;
    let tmp = dir.join(format!("{name}.tmp"));
    let result = (|| {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(text.as_bytes())?;
        f.sync_all()?;
        drop(f);
        fs::rename(&tmp, dir.join(name))
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result.map_err(io)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn load_missing_is_none() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(load(dir.path(), "state.json"), Ok(None));
    }

    #[test]
    fn save_then_load_roundtrip_without_tmp() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path().join("Breath");
        save(&dir, "prefs.json", "{\"a\":1}").unwrap();
        assert_eq!(load(&dir, "prefs.json"), Ok(Some("{\"a\":1}".to_string())));
        save(&dir, "prefs.json", "{}").unwrap();
        assert_eq!(load(&dir, "prefs.json"), Ok(Some("{}".to_string())));
        assert!(!dir.join("prefs.json.tmp").exists());
        let names: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .map(|e| e.unwrap().file_name())
            .collect();
        assert_eq!(names, vec![std::ffi::OsString::from("prefs.json")]);
    }

    #[test]
    fn names_outside_list_are_rejected() {
        let dir = tempfile::tempdir().unwrap();
        assert!(load(dir.path(), "../x").is_err());
        assert!(save(dir.path(), "../x", "y").is_err());
        assert!(save(dir.path(), "other.json", "y").is_err());
        assert!(!dir.path().join("other.json").exists());
    }
}
