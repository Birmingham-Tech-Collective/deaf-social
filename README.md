# Deaf Social

A social platform application with a React Native mobile app and .NET backend API.

## Prerequisites

- Docker and Docker Compose
- .NET SDK
- Node.js and npm
- [Just](https://github.com/casey/just) command runner
- Terraform (for infrastructure setup)
- AWS CLI configured (for Terraform)

## Development Setup

### 1. Environment Configuration

Create a `.env` file in the `src/deaf-social-mobile` folder with the following variables:

```env
EXPO_PUBLIC_COGNITO_DOMAIN=https://<cognito-domain-prefix>.auth.<aws-region>.amazoncognito.com
EXPO_PUBLIC_COGNITO_CLIENT_ID=<cognito-client-id>
EXPO_PUBLIC_API_BASE_URL=https://<your-local-ip>:7077
```

#### How to derive the values:

**EXPO_PUBLIC_COGNITO_DOMAIN:**
- After running Terraform, get the value from the output:
  ```bash
  cd infra/envs/dev
  terraform output cognito_hosted_ui_base_url
  ```
- Or construct it manually: `https://<cognito_domain_prefix>.auth.<aws_region>.amazoncognito.com`
  - The `cognito_domain_prefix` is set in your Terraform variables
  - The `aws_region` defaults to `eu-west-2` (see `infra/envs/dev/variables.tf`)

**EXPO_PUBLIC_COGNITO_CLIENT_ID:**
- Get the value from Terraform output:
  ```bash
  cd infra/envs/dev
  terraform output cognito_user_pool_client_id
  ```

**EXPO_PUBLIC_API_BASE_URL:**
- For local development with Expo Go on a physical device, use your local IP address: `https://<your-local-ip>:7077`
- This matches the HTTPS port from the API's launch profile (see `src/DeafSocial.Backend/DeafSocial.API/Properties/launchSettings.json`)
- **Finding your local IP address:**
  - **Windows (PowerShell):** `(Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.254.*"}).IPAddress`
  - **Windows (Command Prompt):** `ipconfig` (look for IPv4 Address under your active network adapter)
  - **macOS/Linux:** `ipconfig getifaddr en0` (macOS) or `hostname -I | awk '{print $1}'` (Linux)
  - Example: If your IP is `192.168.1.100`, use `https://192.168.1.100:7077`
- **Note:** Make sure your phone and computer are on the same network
- **HTTPS Certificate Warning:** If using HTTPS, your phone may show a certificate warning since the local development certificate is self-signed. You may need to accept the certificate on your device, or use HTTP (`http://<your-local-ip>:5075`) if certificate issues persist

### 2. Start the Database

Start the PostgreSQL database using Docker Compose:

```bash
just db-up
```

This will start a PostgreSQL container on port 5432 with:
- Database: `deaf_social`
- User: `postgres`
- Password: `postgres`

### 3. Start the API

Navigate to the API project and run it with the HTTPS launch profile:

```bash
cd src/DeafSocial.Backend/DeafSocial.API
dotnet run --launch-profile https
```

The API will be available at:
- HTTPS: `https://localhost:7077` (or `https://<your-local-ip>:7077` for network access)
- HTTP: `http://localhost:5075` (or `http://<your-local-ip>:5075` for network access)
- Swagger UI: `https://localhost:7077/swagger` (or `https://<your-local-ip>:7077/swagger` for network access)

### 4. Start the Mobile App

In a separate terminal, navigate to the mobile app directory and start Expo:

```bash
cd src/deaf-social-mobile
npx expo start -c --tunnel
```

The `-c` flag clears the cache, and `--tunnel` uses Expo's tunnel mode for better connectivity.

## Project Structure

- `src/deaf-social-mobile/` - React Native mobile application (Expo)
- `src/DeafSocial.Backend/` - .NET backend API
- `infra/` - Terraform infrastructure as code
  - `infra/bootstrap/` - Bootstrap Terraform configuration
  - `infra/envs/dev/` - Development environment configuration
- `docker-compose.yml` - Local development database setup

## Additional Commands

### Database Management

- Start database: `just db-up`
- Stop database: `just db-down`

### Infrastructure

- View available Terraform outputs:
  ```bash
  cd infra/envs/dev
  terraform output
  ```

## Notes

- The mobile app uses AWS Cognito for authentication with Google as an identity provider
- The API uses JWT authentication validated against Cognito
- In development mode, the API uses a development auth handler that bypasses real Cognito validation
- The database connection string is configured through the API's appsettings files
