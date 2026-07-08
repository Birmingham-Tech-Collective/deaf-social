using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Models;

namespace DeafSocial.Application.Events;

public static class GetEventAttendees
{
    public sealed record Query(Guid EventId, CurrentUser CurrentUser);

    public sealed record Response(IReadOnlyList<AttendeeDto> Attendees);

    public sealed record AttendeeDto(Guid Id, string Name);

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventBookingRepository bookingRepository,
        IGuestBookingRepository guestBookingRepository)
    {
        public async Task<Result<Response>> Handle(Query query, CancellationToken cancellationToken)
        {
            if (!query.CurrentUser.IsAuthenticated)
            {
                return Result.Unauthorized();
            }

            var evt = await eventRepository.GetById(query.EventId);
            if (evt is null)
            {
                return Result.NotFound();
            }

            if (evt.OrganiserUserId != query.CurrentUser.UserId)
            {
                return Result.Forbidden();
            }

            var attendees = await bookingRepository.GetAttendees(query.EventId);
            var guestBookings = await guestBookingRepository.GetGuestBookings(query.EventId);

            var dtos = attendees
                .Select(a => new AttendeeDto(a.Id, a.Name))
                .Concat(guestBookings.Select(g => new AttendeeDto(g.Id, g.GuestName)))
                .ToList();

            return Result.Success(new Response(dtos));
        }
    }
}
