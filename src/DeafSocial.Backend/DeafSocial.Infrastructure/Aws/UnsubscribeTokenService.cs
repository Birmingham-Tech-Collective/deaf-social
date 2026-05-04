using System.Security.Cryptography;
using System.Text;
using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Options;

namespace DeafSocial.Infrastructure.Aws;

internal sealed class UnsubscribeTokenService : IUnsubscribeTokenService
{
    private readonly EmailSettings _settings;

    public UnsubscribeTokenService(IOptions<EmailSettings> settings)
    {
        _settings = settings.Value;
    }

    public string GenerateToken(Guid userId)
    {
        return ComputeToken(userId);
    }

    public bool ValidateToken(Guid userId, string token)
    {
        var expected = ComputeToken(userId);
        return string.Equals(expected, token, StringComparison.Ordinal);
    }

    public string GenerateUnsubscribeUrl(Guid userId)
    {
        var token = GenerateToken(userId);
        return $"{_settings.AppBaseUrl.TrimEnd('/')}/unsubscribe?userId={userId}&token={Uri.EscapeDataString(token)}";
    }

    private string ComputeToken(Guid userId)
    {
        var key = Encoding.UTF8.GetBytes(_settings.UnsubscribeSecret);
        var data = Encoding.UTF8.GetBytes(userId.ToString());
        var hash = HMACSHA256.HashData(key, data);
        return Convert.ToBase64String(hash)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }
}
