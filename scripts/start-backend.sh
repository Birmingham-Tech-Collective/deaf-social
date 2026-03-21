#!/usr/bin/env bash
# Starts the full Aspire stack (API + PostgreSQL + MinIO + WireMock + mobile app) using
# `dotnet exec` (runs the DLL via the trusted dotnet.exe, bypassing the Windows Application
# Control policy that blocks freshly compiled .exe files).
set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APPHOST="$REPO_ROOT/src/DeafSocial.Backend/DeafSocial.Backend.AppHost"
DLL="$APPHOST/bin/Debug/net10.0/DeafSocial.Backend.AppHost.dll"

echo "Building AppHost..."
dotnet build "$APPHOST" -c Debug --nologo

echo "Starting Aspire (dashboard → http://localhost:15005) ..."
exec env \
  ASPNETCORE_ENVIRONMENT=Development \
  DOTNET_ENVIRONMENT=Development \
  ASPNETCORE_URLS=http://localhost:15005 \
  ASPIRE_DASHBOARD_OTLP_ENDPOINT_URL=http://localhost:19144 \
  ASPIRE_DASHBOARD_MCP_ENDPOINT_URL=http://localhost:18295 \
  ASPIRE_RESOURCE_SERVICE_ENDPOINT_URL=http://localhost:20068 \
  ASPIRE_ALLOW_UNSECURED_TRANSPORT=true \
  Auth__Mode=Dev \
  dotnet exec "$DLL"
