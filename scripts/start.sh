#!/usr/bin/env bash
# Brings up the full Deaf Social stack and exits when it's ready.
# Aspire manages: API, PostgreSQL, MinIO, WireMock, and the Expo mobile app.
#
# Works on Windows (Git Bash), Linux, and macOS.

set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APPHOST="$REPO_ROOT/src/DeafSocial.Backend/DeafSocial.Backend.AppHost"
DLL="$APPHOST/bin/Debug/net10.0/DeafSocial.Backend.AppHost.dll"

API_URL="http://localhost:5075"
MOBILE_URL="http://localhost:8081"
TIMEOUT=180

echo "==> Checking prerequisites..."
missing=()
command -v dotnet >/dev/null 2>&1 || missing+=("dotnet (.NET SDK)")
command -v npx >/dev/null 2>&1 || missing+=("npx (Node.js)")
command -v docker >/dev/null 2>&1 || missing+=("docker (needed by Aspire for Postgres/MinIO)")
if [ ${#missing[@]} -gt 0 ]; then
    echo "ERROR: missing prerequisite(s):"
    for m in "${missing[@]}"; do echo "  - $m"; done
    echo "See README.md for setup instructions. This script cannot start the stack without them."
    exit 1
fi
if command -v docker >/dev/null 2>&1 && ! docker info >/dev/null 2>&1; then
    echo "ERROR: docker is installed but the daemon isn't running (Aspire needs it for Postgres/MinIO)."
    exit 1
fi

echo "==> Shutting down any existing stack processes..."
case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*)
        # Windows (Git Bash) — kill Aspire DCP orchestration and any dotnet/node processes holding our DLLs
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
        # Linux / macOS — match on command line instead of exact process name
        pkill -f "dcpctrl" &>/dev/null || true
        pkill -f "DeafSocial.Backend.AppHost" &>/dev/null || true
        pkill -f "expo start" &>/dev/null || true
        ;;
esac
# Give processes a moment to release file locks
sleep 3

echo "==> Restoring packages..."
dotnet restore "$APPHOST" --force-evaluate

echo "==> Building AppHost..."
dotnet build "$APPHOST" -c Debug --nologo --no-restore

echo "==> Starting Aspire (dashboard -> http://localhost:15005)..."
ASPNETCORE_ENVIRONMENT=Development \
DOTNET_ENVIRONMENT=Development \
ASPNETCORE_URLS="http://localhost:15005" \
ASPIRE_DASHBOARD_OTLP_ENDPOINT_URL="http://localhost:19144" \
ASPIRE_DASHBOARD_MCP_ENDPOINT_URL="http://localhost:18295" \
ASPIRE_RESOURCE_SERVICE_ENDPOINT_URL="http://localhost:20068" \
ASPIRE_ALLOW_UNSECURED_TRANSPORT="true" \
Auth__Mode="Dev" \
nohup dotnet exec "$DLL" &>/tmp/deaf-social-aspire.log &
disown $!

echo "==> Starting Expo mobile app..."
nohup bash -c "cd '$REPO_ROOT/src/deaf-social-mobile' && npx expo start --web" &>/tmp/deaf-social-expo.log &
disown $!

echo "==> Waiting for stack (timeout: ${TIMEOUT}s)..."
deadline=$((SECONDS + TIMEOUT))
while [ $SECONDS -lt $deadline ]; do
    api_ok=false
    mobile_ok=false
    curl -sf --max-time 2 "$API_URL/health" -o /dev/null 2>&1 && api_ok=true
    curl -sf --max-time 2 "$MOBILE_URL"    -o /dev/null 2>&1 && mobile_ok=true

    if $api_ok && $mobile_ok; then
        echo ""
        echo "==> Stack is ready!"
        echo "    API:       $API_URL"
        echo "    Mobile:    $MOBILE_URL"
        echo "    Dashboard: http://localhost:15005"
        exit 0
    fi

    remaining=$((deadline - SECONDS))
    echo "    API: $([ "$api_ok"    = true ] && echo UP || echo waiting) | Mobile: $([ "$mobile_ok" = true ] && echo UP || echo waiting) | ${remaining}s remaining..."
    sleep 5
done

echo "TIMEOUT: Stack did not become ready within ${TIMEOUT}s."
echo "Check logs: /tmp/deaf-social-aspire.log"
exit 1
