#!/usr/bin/env bash
# Stops all Deaf Social stack processes (Aspire, API, Expo/Metro).
#
# Works on Windows (Git Bash), Linux, and macOS.

echo "==> Stopping Deaf Social stack..."

case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*)
        taskkill //F //IM "dcpctrl.exe" &>/dev/null || true
        taskkill //F //IM "dcp.exe" &>/dev/null || true

        powershell -Command "
          Get-WmiObject Win32_Process -Filter \"Name='dotnet.exe'\" |
          Where-Object { \$_.CommandLine -match 'DeafSocial' } |
          ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }
        " &>/dev/null || true

        powershell -Command "
          Get-WmiObject Win32_Process -Filter \"Name='node.exe'\" |
          Where-Object { \$_.CommandLine -match 'expo|metro|deaf-social' } |
          ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }
        " &>/dev/null || true
        ;;
    *)
        pkill -f "dcpctrl" &>/dev/null || true
        pkill -f "DeafSocial.Backend.AppHost" &>/dev/null || true
        pkill -f "expo start" &>/dev/null || true
        pkill -f "metro.*deaf-social" &>/dev/null || true
        ;;
esac

echo "==> Stack stopped."
