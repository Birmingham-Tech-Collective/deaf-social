using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using MediatR;

namespace DeafSocial.Application.Events;

public static class PostEventUpdate
{
    public sealed record Command(Guid EventId, string Message, CurrentUser CurrentUser) : IRequest<Result<Guid>>;

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventUpdateRepository updateRepository,
        IFeatureFlagService featureFlagService)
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

            return Result.Created(update.Id);
        }
    }
}
