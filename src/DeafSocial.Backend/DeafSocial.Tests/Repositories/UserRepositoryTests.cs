using AutoFixture;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using DeafSocial.Tests.Support;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class UserRepositoryTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    private readonly IFixture _fixture = TestFixtureFactory.Create();

    [Fact]
    public async Task AddUserPersists()
    {
        // Arrange
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = _fixture.CreatePersistedUser();

        //Act
        var result = await userRepository.AddUser(
            name: user.Name,
            email: user.Email,
            sub: user.CognitoSub,
            displayName: user.DisplayName);

        // Assert
        var saved = await dbContext.Users.FirstOrDefaultAsync(x => x.Id == result.Id,
            cancellationToken: TestContext.Current.CancellationToken);

        saved.ShouldNotBeNull();
        var actual = new
        {
            saved!.Id,
            saved.Name,
            saved.Email,
            saved.IsActive,
            saved.CognitoSub,
            saved.DisplayName
        };

        var expected = new
        {
            result.Id,
            result.Name,
            result.Email,
            result.IsActive,
            result.CognitoSub,
            result.DisplayName
        };

        actual.ShouldBeEquivalentTo(expected);
    }

    [Fact]
    public async Task GetByCognitoSubReturnsUser()
    {
        // Arrange
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var user = _fixture.CreatePersistedUser();

        var created = await userRepository.AddUser(
            name: user.Name,
            email: user.Email,
            sub: user.CognitoSub,
            displayName: user.DisplayName);

        // Act
        var fetched = await userRepository.GetByCognitoSub(user.CognitoSub);

        // Assert
        fetched.ShouldNotBeNull();
        fetched!.Id.ShouldBe(created.Id);
        fetched.Email.ShouldBe(created.Email);
    }
}
