using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IUserRepository
{
    Task<User> AddUser(string name, string email, string sub, string displayName);

    Task<User?> GetByCognitoSub(string sub);
}
