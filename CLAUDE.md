# Claude Code Guidelines

## Package Management

**Always use CLI tools to add packages** — never edit `.csproj` or `package.json` manually.

### .NET Backend
Use `dotnet add package` to add packages. This ensures latest stable versions are resolved correctly.

```bash
cd src/DeafSocial.Backend/DeafSocial.Backend.ServiceDefaults
dotnet add package PackageName
```

### Mobile Frontend
Use `npm add` or `bun add` (depending on package manager) to add packages.

```bash
npm add package-name
```

This prevents version conflicts, broken dependencies, and ensures compatibility with the rest of the dependency tree.

## Git Hooks

A **pre-push hook** auto-formats Terraform files before pushing. It will:
1. Format all files in `infra/`
2. Stage changes if any formatting was applied
3. Block the push and ask you to push again

No manual action needed — just push normally.
Never use a worktree, always add code to the currently checked out branch.