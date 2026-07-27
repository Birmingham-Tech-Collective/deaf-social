# Claude Code Guidelines

## Repo Layout

- `src/DeafSocial.Backend/` — .NET backend API. See `src/DeafSocial.Backend/CLAUDE.md` for package management, the CQRS/handler pattern, and testing.
- `src/deaf-social-mobile/` — Expo/React Native mobile app. See `src/deaf-social-mobile/CLAUDE.md` for package management and testing.
- `infra/` — Terraform infrastructure as code. See `infra/CLAUDE.md` for the API Gateway routing rule and the Terraform pre-push hook.

## Package Management

**Always use CLI tools to add packages** — never edit `.csproj` or `package.json` manually. See the backend/mobile `CLAUDE.md` files linked above for the exact commands per project.

## Git

Never use a worktree, always add code to the currently checked out branch.
