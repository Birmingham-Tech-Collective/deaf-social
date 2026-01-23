using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using NetTopologySuite;

namespace DeafSocial.Infrastructure.Postgres;

public class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<AppDbContext>();

        // Prefer an env var so you don't commit secrets.
        var cs = Environment.GetEnvironmentVariable("APPDB_CONNECTION_STRING")
                 ?? "Host=localhost;Port=5432;Database=app;Username=postgres;Password=postgres";

        optionsBuilder
            .UseNpgsql(cs, opt => opt.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention();

        return new AppDbContext(optionsBuilder.Options);
    }
}