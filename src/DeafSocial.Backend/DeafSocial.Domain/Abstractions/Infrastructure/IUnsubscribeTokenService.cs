namespace DeafSocial.Domain.Abstractions.Infrastructure;

public interface IUnsubscribeTokenService
{
    string GenerateToken(Guid userId);
    bool ValidateToken(Guid userId, string token);
    string GenerateUnsubscribeUrl(Guid userId);
}
