using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using System;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class UserRepositoryTests(TestFixture testFixture)
{
    
    [Fact]
    public async Task AddUserPersists()
    {
        // Arrange
        var userRepository = testFixture.ServiceProvider.GetRequiredService<IUserRepository>();
        var dbContext = testFixture.ServiceProvider.GetRequiredService<AppDbContext>();
        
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
}


