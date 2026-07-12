@echo off
REM ─────────────────────────────────────────────────────────────────────
REM Hermes Agent — Server launcher.
REM
REM Points hermes at the portable runtime profile in
REM D:\EmpireHermes\.hermes\ so skills / memories / SOUL.md / config
REM live with the source tree, not in the install dir.
REM
REM Usage:
REM   hermes-server            interactive CLI
REM   hermes-server --tui       TUI mode
REM   hermes-server gateway     gateway/messaging mode
REM   hermes-server profile ls  list profiles
REM   (any other hermes subcommand works the same way)
REM ─────────────────────────────────────────────────────────────────────

setlocal
set "HERMES_HOME=%~dp0.hermes"
set "PATH=D:\EmpireAI_Hermes\bin;%PATH%"

REM Force the managed uv.exe (so uv pip / uv run don't drift to a stale
REM venv on C: when another HERMES_HOME was active in this shell).
set "UV=%USERPROFILE%\AppData\Local\hermes\bin\uv.exe"
if exist "D:\EmpireAI_Hermes\bin\uv.exe" set "UV=D:\EmpireAI_Hermes\bin\uv.exe"

echo [hermes-server] HERMES_HOME=%HERMES_HOME%
echo [hermes-server] uv=%UV%

"D:\EmpireAI_Hermes\bin\hermes.exe" %*
endlocal
