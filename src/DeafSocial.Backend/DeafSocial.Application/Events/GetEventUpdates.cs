using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using MediatR;

namespace DeafSocial.Application.Events;

public static class GetEventUpdates
{
    public sealed record Query(Guid EventId) : IRequest<Result<Response>>;

    public sealed record Response(IReadOnlyList<EventUpdateDto> Updates);

    public sealed record EventUpdateDto(Guid Id, string Message, DateTimeOffset CreatedAtUtc);

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventUpdateRepository updateRepository)
        : IRequestHandler<Query, Result<Response>>
    {
        public async Task<Result<Response>> Handle(Query query, CancellationToken cancellationToken)
        {
            var evt = await eventRepository.GetById(query.EventId);
            if (evt is null)
            {
                return Result.NotFound();
            }

            var updates = await updateRepository.GetByEventId(query.EventId);
            var dtos = updates
                .Select(u => new EventUpdateDto(u.Id, u.Message, u.CreatedAtUtc))
                .ToList();

            return Result.Success(new Response(dtos));
        }
    }
}
