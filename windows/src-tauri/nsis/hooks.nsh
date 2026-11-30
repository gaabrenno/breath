; Ganchos do instalador NSIS do Tauri (bundle.windows.nsis.installerHooks).
;
; Desinstalação limpa: tira o Breath do início com o Windows e apaga as
; preferências e os dados da WebView2 (pasta do identificador). O state.json fica de propósito: guarda a calibração, que volta
; numa reinstalação. Numa atualização (/UPDATE) nada disso roda, para não
; religar o autostart nem perder as preferências.

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Breath"
    ; Liga/desliga do Gerenciador de Tarefas (Inicializar) para a mesma entrada.
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Breath"
    SetShellVarContext current
    Delete "$LOCALAPPDATA\Breath\prefs.json"
    Delete "$LOCALAPPDATA\Breath\prefs.json.tmp"
    ; Só remove a pasta se ficou vazia (sem state.json).
    RMDir "$LOCALAPPDATA\Breath"
    ; Dados da WebView2 (cache, cookies) que o Tauri guarda pelo identificador:
    ; somem sempre, independente da caixa "apagar dados do app" do Tauri.
    RMDir /r "$LOCALAPPDATA\io.github.gaabrenno.breath"
  ${EndIf}
!macroend
