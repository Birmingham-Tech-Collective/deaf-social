using Amazon.SimpleEmailV2;
using Amazon.SimpleEmailV2.Model;
using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DeafSocial.Infrastructure.Aws;

internal sealed class SesEmailService : IEmailService
{
    private readonly IAmazonSimpleEmailServiceV2 _ses;
    private readonly EmailSettings _settings;
    private readonly ILogger<SesEmailService> _logger;

    public SesEmailService(
        IAmazonSimpleEmailServiceV2 ses,
        IOptions<EmailSettings> settings,
        ILogger<SesEmailService> logger)
    {
        _ses = ses;
        _settings = settings.Value;
        _logger = logger;
    }

    public async Task SendAsync(string toAddress, string subject, string htmlBody, string? textBody = null)
    {
        var body = new Body { Html = new Content { Data = htmlBody } };
        if (textBody is not null)
            body.Text = new Content { Data = textBody };

        var request = new SendEmailRequest
        {
            FromEmailAddress = _settings.FromAddress,
            Destination = new Destination { ToAddresses = [toAddress] },
            Content = new EmailContent
            {
                Simple = new Message
                {
                    Subject = new Content { Data = subject },
                    Body = body
                }
            }
        };

        await _ses.SendEmailAsync(request);
        _logger.LogInformation("Email sent to {ToAddress} with subject '{Subject}'", toAddress, subject);
    }
}
