using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Logging;

namespace DeafSocial.Infrastructure.Development;

internal sealed class LogOnlyEmailService : IEmailService
{
    private readonly ILogger<LogOnlyEmailService> _logger;

    public LogOnlyEmailService(ILogger<LogOnlyEmailService> logger)
    {
        _logger = logger;
    }

    public Task SendAsync(string toAddress, string subject, string htmlBody, string? textBody = null)
    {
        _logger.LogInformation(
            "[DEV EMAIL] To: {ToAddress} | Subject: {Subject}\n{Body}",
            toAddress, subject, htmlBody);
        return Task.CompletedTask;
    }
}
