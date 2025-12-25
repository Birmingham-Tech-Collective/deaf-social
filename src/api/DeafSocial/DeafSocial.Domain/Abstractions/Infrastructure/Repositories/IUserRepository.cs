namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IUserRepository
{
    Task<Guid> AddUser(string name, string email);
}
