//! Onde ficam os arquivos do Claude Code e os dados do Breath.

use std::path::{Path, PathBuf};

/// Leitor de variáveis de ambiente (injetável nos testes).
pub type Env<'a> = &'a dyn Fn(&str) -> Option<String>;

fn non_empty(env: Env, key: &str) -> Option<String> {
    env(key).filter(|v| !v.is_empty())
}

/// `CLAUDE_CONFIG_DIR` (se não vazio) ou `home/.claude`.
pub fn claude_dir(env: Env, home: &Path) -> PathBuf {
    match non_empty(env, "CLAUDE_CONFIG_DIR") {
        Some(dir) => PathBuf::from(dir),
        None => home.join(".claude"),
    }
}

/// `claude_dir/.credentials.json` (só leitura).
pub fn credentials_path(env: Env, home: &Path) -> PathBuf {
    claude_dir(env, home).join(".credentials.json")
}

/// `claude_dir/projects` (logs `.jsonl` do Claude Code).
pub fn projects_dir(env: Env, home: &Path) -> PathBuf {
    claude_dir(env, home).join("projects")
}

/// `%LOCALAPPDATA%\Breath`; sem a variável, `home/AppData/Local/Breath`.
pub fn data_dir(env: Env, home: &Path) -> PathBuf {
    match non_empty(env, "LOCALAPPDATA") {
        Some(dir) => PathBuf::from(dir).join("Breath"),
        None => home.join("AppData").join("Local").join("Breath"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::{Path, PathBuf};

    fn env_of(pairs: &'static [(&'static str, &'static str)]) -> impl Fn(&str) -> Option<String> {
        move |k| {
            pairs
                .iter()
                .find(|(n, _)| *n == k)
                .map(|(_, v)| v.to_string())
        }
    }

    #[test]
    fn claude_config_dir_wins() {
        let env = env_of(&[("CLAUDE_CONFIG_DIR", "C:\\x")]);
        let home = Path::new("C:\\Users\\u");
        assert_eq!(
            credentials_path(&env, home),
            PathBuf::from("C:\\x").join(".credentials.json")
        );
        assert_eq!(
            projects_dir(&env, home),
            PathBuf::from("C:\\x").join("projects")
        );
    }

    #[test]
    fn empty_claude_config_dir_falls_back_to_home() {
        let env = env_of(&[("CLAUDE_CONFIG_DIR", "")]);
        let home = Path::new("C:\\Users\\u");
        assert_eq!(claude_dir(&env, home), home.join(".claude"));
        assert_eq!(
            credentials_path(&env, home),
            home.join(".claude").join(".credentials.json")
        );
        let none = env_of(&[]);
        assert_eq!(
            projects_dir(&none, home),
            home.join(".claude").join("projects")
        );
    }

    #[test]
    fn data_dir_uses_localappdata_or_fallback() {
        let home = Path::new("C:\\Users\\u");
        let env = env_of(&[("LOCALAPPDATA", "D:\\L")]);
        assert_eq!(data_dir(&env, home), PathBuf::from("D:\\L").join("Breath"));
        let empty = env_of(&[("LOCALAPPDATA", "")]);
        assert_eq!(
            data_dir(&empty, home),
            home.join("AppData").join("Local").join("Breath")
        );
    }
}
