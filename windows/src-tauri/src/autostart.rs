//! Início com o Windows: o valor `Breath` em `HKCU\...\CurrentVersion\Run`.
//!
//! Escrito direto no registro do usuário, sem `tauri-plugin-autostart`: o
//! plugin usa o modo "Dynamic" do `auto-launch`, que grava em HKLM quando o
//! processo está elevado. Uma entrada em HKLM o desinstalador por usuário não
//! remove (nem tem permissão), e a instalação é por usuário, sem administrador.
//! O desinstalador apaga o mesmo valor (`nsis/hooks.nsh`).

use std::path::Path;

/// Subchave de `HKEY_CURRENT_USER`.
pub const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
/// Nome do valor (o mesmo que o Gerenciador de Tarefas mostra em "Inicializar").
pub const ENTRY: &str = "Breath";
/// Flag de linha de comando só para o teste do CI: liga o autostart e sai.
pub const SELFTEST_FLAG: &str = "--autostart-selftest";

/// Comando gravado em `Run`: o caminho entre aspas (o usuário pode ter espaço
/// no nome, e um caminho sem aspas seria ambíguo para o Windows).
pub fn run_command(exe: &Path) -> String {
    format!("\"{}\"", exe.display())
}

/// Só `Breath.exe --autostart-selftest`, sem mais nada.
pub fn is_selftest<I: IntoIterator<Item = String>>(args: I) -> bool {
    let rest: Vec<String> = args.into_iter().skip(1).collect();
    rest.len() == 1 && rest[0] == SELFTEST_FLAG
}

/// Grava `Run\Breath` apontando para este executável.
#[cfg(windows)]
pub fn enable() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| format!("current_exe: {}", e.kind()))?;
    windows_registry::CURRENT_USER
        .create(RUN_KEY)
        .and_then(|key| key.set_string(ENTRY, run_command(&exe)))
        .map_err(|e| format!("registro: {e}"))
}

#[cfg(not(windows))]
pub fn enable() -> Result<(), String> {
    Err("autostart só existe no Windows".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn run_command_quotes_the_path() {
        let exe = PathBuf::from(r"C:\Users\Ana Maria\AppData\Local\Breath\Breath.exe");
        assert_eq!(
            run_command(&exe),
            r#""C:\Users\Ana Maria\AppData\Local\Breath\Breath.exe""#
        );
    }

    #[test]
    fn selftest_only_with_the_exact_single_flag() {
        let args = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert!(is_selftest(args(&["Breath.exe", "--autostart-selftest"])));
        assert!(!is_selftest(args(&["Breath.exe"])));
        assert!(!is_selftest(args(&[
            "Breath.exe",
            "--autostart-selftest",
            "x"
        ])));
        assert!(!is_selftest(args(&["Breath.exe", "--autostart"])));
        assert!(!is_selftest(args(&["--autostart-selftest"])));
    }
}
