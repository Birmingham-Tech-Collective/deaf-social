#!/usr/bin/env bash
# Runs endpoint tests inside a .NET SDK container.
#
# The container mounts the repo at the *same absolute path* as on the host so
# that Aspire's WithBindMount("wiremock", ...) resolves identically when the
# host Docker daemon starts the WireMock sidecar container.
#
# Requirements: Docker with host-networking support (Linux / GitHub Actions).
# On macOS/Windows use WSL2 or rely on the CI job.

set -euo pipefail

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
BACKEND="$REPO_ROOT/src/DeafSocial.Backend"

echo "==> Running endpoint tests in Docker (repo: $REPO_ROOT)"

docker run --rm \
  --network=host \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v "$REPO_ROOT:$REPO_ROOT" \
  -w "$BACKEND" \
  -e DOTNET_CLI_TELEMETRY_OPTOUT=1 \
  -e ASPIRE_ALLOW_UNSECURED_TRANSPORT=true \
  mcr.microsoft.com/dotnet/sdk:10.0 \
  bash -c "
    set -euo pipefail

    echo '--- Installing Docker CLI ---'
    apt-get update -qq && apt-get install -y -qq docker.io

    echo '--- Installing Aspire CLI ---'
    curl -fsSL https://aspire.dev/install.sh | bash
    export PATH=\"/root/.aspire/bin:\$PATH\"

    echo '--- Restoring solution ---'
    dotnet restore DeafSocial.Backend.slnx

    echo '--- Building solution ---'
    dotnet build DeafSocial.Backend.slnx -c Release --no-restore

    echo '--- Running endpoint tests ---'
    dotnet test DeafSocial.Tests/DeafSocial.Tests.csproj \
      -c Release \
      --no-build \
      --filter 'FullyQualifiedName~DeafSocial.Tests.Endpoints' \
      --logger 'console;verbosity=normal'
  "
