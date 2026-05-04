using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IUserRepository
{
    Task<User> AddUser(string name, string email, Guid sub, string displayName);

    Task<User?> GetByCognitoSub(Guid sub);

    Task<User?> GetById(Guid userId);

    Task UpdateUser(User user);
}
