using Ardalis.Specification.EntityFrameworkCore;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal class UserRepository : RepositoryBase<User>, IUserRepository
{
    private readonly AppDbContext _dbContext;

    public UserRepository(AppDbContext dbContext) : base(dbContext)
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
}
