using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Application.Messaging;

namespace DeafSocial.Application.Events;

public static class BookEvent
{
    public sealed record Command(Guid EventId, CurrentUser CurrentUser) : IRequest<Result<Response>>;

    public sealed record Response(
        Guid EventId,
        Guid UserId,
        bool BookingConfirmed,
        bool Cancelled,
        DateTimeOffset BookedAt);

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventBookingRepository bookingRepository)
        : IRequestHandler<Command, Result<Response>>
    {
        public async Task<Result<Response>> Handle(Command command, CancellationToken cancellationToken)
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

            var existing = await bookingRepository.GetBooking(command.EventId, command.CurrentUser.UserId);
            if (existing is not null && !existing.Cancelled)
            {
                return Result.Conflict("Booking already exists.");
            }

            if (evt.MaxCapacity.HasValue && evt.GuestCount >= evt.MaxCapacity.Value)
            {
                return Result.Error("Event is full.");
            }

            var now = DateTimeOffset.UtcNow;

            if (existing is null)
            {
                existing = new EventBooking
                {
                    EventId = command.EventId,
                    UserId = command.CurrentUser.UserId,
                    BookingConfirmed = true,
                    BookedAt = now,
                    Cancelled = false,
                    CancellationReason = null
                };

                await bookingRepository.AddBooking(existing);
            }
            else
            {
                existing.Cancelled = false;
                existing.CancellationReason = null;
                existing.BookedAt = now;
                existing.BookingConfirmed = true;
                await bookingRepository.UpdateBooking(existing);
            }

            await eventRepository.IncrementGuestCount(command.EventId);

            return Result.Success(new Response(
                existing.EventId,
                existing.UserId,
                existing.BookingConfirmed,
                existing.Cancelled,
                existing.BookedAt));
        }
    }
}
