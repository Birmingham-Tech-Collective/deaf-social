using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class UserRepositoryTests(TestFixture testFixture) : IAsyncDisposable
{
    
    [Fact]
    public async Task AddUserPersists()
    {
        // Arrange
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        
        //Act
        var result = await userRepository.AddUser(
            name: "Test",
            email: "email@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "tester");

        // Assert
        var saved = await dbContext.Users.FirstOrDefaultAsync(x => x.Id == result.Id, 
            cancellationToken: TestContext.Current.CancellationToken);

        saved.ShouldBeEquivalentTo(result);
    }

    [Fact]
    public async Task GetByCognitoSubReturnsUser()
    {
        // Arrange
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var sub = Guid.NewGuid();

        var created = await userRepository.AddUser(
            name: "Test",
            email: "email2@gmail.com",
            sub: sub,
            displayName: "tester");

        // Act
        var fetched = await userRepository.GetByCognitoSub(sub);

        // Assert
        fetched.ShouldNotBeNull();
        fetched!.Id.ShouldBe(created.Id);
        fetched.Email.ShouldBe(created.Email);
    }

    public async ValueTask DisposeAsync()
    {
        using var scope = testFixture.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await dbContext.Users.ExecuteDeleteAsync(TestContext.Current.CancellationToken);
    }
}


