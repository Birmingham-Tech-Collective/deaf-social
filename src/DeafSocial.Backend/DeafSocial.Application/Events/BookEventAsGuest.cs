using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Application.Messaging;

namespace DeafSocial.Application.Events;

public static class BookEventAsGuest
{
    public sealed record Command(Guid EventId, string GuestName) : IRequest<Result<Response>>;

    public sealed record Response(Guid BookingId, string GuestName, DateTimeOffset BookedAt);

    public sealed class Handler(
        IEventRepository eventRepository,
        IGuestBookingRepository guestBookingRepository)
        : IRequestHandler<Command, Result<Response>>
    {
        public async Task<Result<Response>> Handle(Command command, CancellationToken cancellationToken)
        {
            var name = command.GuestName.Trim();
            if (string.IsNullOrEmpty(name))
            {
                return Result.Invalid(new ValidationError("GuestName", "Name is required.", "REQUIRED", ValidationSeverity.Error));
            }

            var evt = await eventRepository.GetById(command.EventId);
            if (evt is null)
            {
                return Result.NotFound();
            }

            if (evt.MaxCapacity.HasValue && evt.GuestCount >= evt.MaxCapacity.Value)
            {
                return Result.Error("Event is full.");
            }

            var booking = new GuestBooking
            {
                Id = Guid.NewGuid(),
                EventId = command.EventId,
                GuestName = name,
                BookedAt = DateTimeOffset.UtcNow,
            };

            await guestBookingRepository.AddGuestBooking(booking);
            await eventRepository.IncrementGuestCount(command.EventId);

            return Result.Success(new Response(booking.Id, booking.GuestName, booking.BookedAt));
        }
    }
}
