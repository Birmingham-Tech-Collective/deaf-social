namespace DeafSocial.Domain.Abstractions.Infrastructure;

public interface IEmailService
{
    Task SendAsync(string toAddress, string subject, string htmlBody, string? textBody = null);
}
