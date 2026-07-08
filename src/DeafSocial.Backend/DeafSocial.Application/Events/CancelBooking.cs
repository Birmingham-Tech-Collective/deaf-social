using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Models;
using DeafSocial.Application.Messaging;

namespace DeafSocial.Application.Events;

public static class CancelBooking
{
    public sealed record Command(Guid EventId, string? Reason, CurrentUser CurrentUser) : IRequest<Result>;

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventBookingRepository bookingRepository)
        : IRequestHandler<Command, Result>
    {
        public async Task<Result> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!command.CurrentUser.IsAuthenticated)
            {
                return Result.Unauthorized();
            }

            var evt = await eventRepository.GetById(command.EventId);
            if (evt is null)
            {
                return Result.NotFound();
            }

            var booking = await bookingRepository.GetBooking(command.EventId, command.CurrentUser.UserId);
            if (booking is null)
            {
                return Result.NotFound();
            }

            if (booking.Cancelled)
            {
                return Result.Success();
            }

            booking.Cancelled = true;
            booking.CancellationReason = command.Reason;
            booking.BookingConfirmed = false;

            if (evt.GuestCount > 0)
            {
                evt.GuestCount -= 1;
            }

            await bookingRepository.UpdateBooking(booking);

            return Result.Success();
        }
    }
}
