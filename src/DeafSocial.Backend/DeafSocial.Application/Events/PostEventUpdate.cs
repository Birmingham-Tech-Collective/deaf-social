using System.Net;
using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using MediatR;
using Microsoft.Extensions.Logging;

namespace DeafSocial.Application.Events;

public static class PostEventUpdate
{
    public sealed record Command(Guid EventId, string Message, CurrentUser CurrentUser) : IRequest<Result<Guid>>;

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventUpdateRepository updateRepository,
        IEventBookingRepository bookingRepository,
        IEmailService emailService,
        IUnsubscribeTokenService unsubscribeTokenService,
        IFeatureFlagService featureFlagService,
        ILogger<Handler> logger)
        : IRequestHandler<Command, Result<Guid>>
    {
        public async Task<Result<Guid>> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!command.CurrentUser.IsAuthenticated)
            {
                return Result.Unauthorized();
            }

            var isEnabled = await featureFlagService.IsEnabledAsync(FeatureFlags.CanSendUpdates, command.CurrentUser.UserId);
            if (!isEnabled)
            {
                return Result.Forbidden();
            }

            var evt = await eventRepository.GetById(command.EventId);
            if (evt is null)
            {
                return Result.NotFound();
            }

            if (evt.OrganiserUserId != command.CurrentUser.UserId)
            {
                return Result.Forbidden();
            }

            if (string.IsNullOrWhiteSpace(command.Message))
            {
                return Result.Invalid(new ValidationError("Message", "Message cannot be empty.", "EMPTY_MESSAGE", ValidationSeverity.Error));
            }

            if (command.Message.Length > 4000)
            {
                return Result.Invalid(new ValidationError("Message", "Message cannot exceed 4000 characters.", "MESSAGE_TOO_LONG", ValidationSeverity.Error));
            }

            var update = new EventUpdate
            {
                Id = Guid.NewGuid(),
                EventId = command.EventId,
                Message = command.Message,
                CreatedAtUtc = DateTimeOffset.UtcNow
            };

            await updateRepository.Add(update);

            var attendees = await bookingRepository.GetAttendees(command.EventId);
            var eligibleAttendees = attendees
                .Where(a => a.ReceiveEventUpdateEmails && !string.IsNullOrWhiteSpace(a.Email))
                .ToList();

            if (eligibleAttendees.Count > 0)
            {
                var encodedTitle = WebUtility.HtmlEncode(evt.Title);

                await Task.WhenAll(eligibleAttendees.Select(async attendee =>
                {
                    try
                    {
                        var unsubscribeUrl = unsubscribeTokenService.GenerateUnsubscribeUrl(attendee.Id);
                        var (htmlBody, textBody) = BuildEmailBody(encodedTitle, command.Message, unsubscribeUrl);
                        await emailService.SendAsync(attendee.Email, $"Update: {evt.Title}", htmlBody, textBody);
                    }
                    catch (Exception ex)
                    {
                        logger.LogError(ex, "Failed to send event update email to attendee {AttendeeId}", attendee.Id);
                    }
                }));
            }

            return Result.Created(update.Id); // ID returned for reference; no single-update GET endpoint exists yet
        }

        private static (string Html, string Text) BuildEmailBody(string encodedTitle, string rawMessage, string unsubscribeUrl)
        {
            var encodedMessage = WebUtility.HtmlEncode(rawMessage).Replace("\n", "<br/>");
            var html = $"""
                <p><strong>Update for event: {encodedTitle}</strong></p>
                <p>{encodedMessage}</p>
                <hr/>
                <p style="font-size:12px">
                  <a href="{unsubscribeUrl}">Unsubscribe from event updates</a>
                </p>
                """;
            var text = $"Update for event: {WebUtility.HtmlDecode(encodedTitle)}\n\n{rawMessage}\n\nUnsubscribe: {unsubscribeUrl}";
            return (html, text);
        }
    }
}
