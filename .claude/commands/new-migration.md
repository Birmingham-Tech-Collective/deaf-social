Add a new EF Core migration called "$ARGUMENTS".

1. **Make the schema change first** — update the relevant entity in `DeafSocial.Domain/Entities/` and its EF Core configuration in `DeafSocial.Infrastructure/Postgres/EntityConfigurations/`. Do not generate the migration until the model changes are in place.

2. **Generate the migration** by running:
   ```bash
   dotnet ef migrations add $ARGUMENTS \
     --project src/DeafSocial.Backend/DeafSocial.Infrastructure \
     --startup-project src/DeafSocial.Backend/DeafSocial.API \
     --output-dir Postgres/Migrations
   ```

3. **Review the generated migration** file in `src/DeafSocial.Backend/DeafSocial.Infrastructure/Postgres/Migrations/`. Check:
   - The `Up()` method matches the intended schema change
   - The `Down()` method correctly reverses it
   - Spatial columns use `geography` type with SRID 4326 if adding geometry (see existing migrations for reference)

4. **Verify** by running the tests:
   ```bash
   dotnet test src/DeafSocial.Backend/DeafSocial.Tests
   ```

Migration naming convention: `PascalCase` description of what changed, e.g. `AddEventImages`, `AddSeriesIdToEvents`.
