; Ganchos do instalador NSIS do Tauri (bundle.windows.nsis.installerHooks).
;
; Desinstalação limpa: tira o Breath do início com o Windows e apaga as
; preferências. O state.json fica de propósito: guarda a calibração, que volta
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
  ${EndIf}
!macroend
