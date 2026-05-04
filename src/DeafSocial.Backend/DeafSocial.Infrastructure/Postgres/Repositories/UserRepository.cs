using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal class UserRepository : IUserRepository
{
    private readonly AppDbContext _dbContext;

    public UserRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<User> AddUser(string name, string email, Guid sub, string displayName)
    {
        var now = DateTimeOffset.UtcNow;
        var saved = await _dbContext.Users.AddAsync(new User
        {
            Id = Guid.NewGuid(),
            Name = name,
            Email = email,
            IsActive = true,
            CognitoSub = sub,
            DisplayName = displayName,
            CreatedUtc = now,
            UpdatedUtc = now
        });
        await _dbContext.SaveChangesAsync();

        return saved.Entity;
    }

    public async Task<User?> GetByCognitoSub(Guid sub)
    {
        var existing = await _dbContext.Users.FirstOrDefaultAsync(x => x.CognitoSub == sub);
        return existing;
    }

    public async Task<User?> GetById(Guid userId)
    {
        return await _dbContext.Users.FirstOrDefaultAsync(x => x.Id == userId);
    }

    public async Task UpdateUser(User user)
    {
        _dbContext.Users.Update(user);
        await _dbContext.SaveChangesAsync();
    }
}
