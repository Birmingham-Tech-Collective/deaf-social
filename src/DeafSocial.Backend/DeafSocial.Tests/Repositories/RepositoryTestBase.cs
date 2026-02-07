using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Tests.Repositories;

public abstract class RepositoryTestBase(TestFixture testFixture) : IAsyncDisposable
{
    protected IServiceScope CreateScope() => testFixture.CreateScope();

    public async ValueTask DisposeAsync()
    {
        using var scope = CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await dbContext.EventBookings.ExecuteDeleteAsync();
        await dbContext.Events.ExecuteDeleteAsync();
        await dbContext.Users.ExecuteDeleteAsync();
    }
}
