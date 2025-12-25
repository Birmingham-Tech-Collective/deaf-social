using Ardalis.Specification.EntityFrameworkCore;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal class UserRepository : RepositoryBase<User>, IUserRepository
{
    private readonly AppDbContext _dbContext;

    public UserRepository(AppDbContext dbContext) : base(dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Guid> AddUser(string name, string email)
    {
        var saved = await _dbContext.Users.AddAsync(new User
        {
            Id = Guid.NewGuid(),
            Name = name,
            Email = email,
            IsActive = true
        });
        await _dbContext.SaveChangesAsync();

        return saved.Entity.Id;
    }
}
