#!/usr/bin/env bash
# Stops all Deaf Social stack processes (Aspire, API, Expo/Metro).

echo "==> Stopping Deaf Social stack..."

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

echo "==> Stack stopped."
