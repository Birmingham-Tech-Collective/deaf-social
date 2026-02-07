using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventBookingRepository
{
    Task<EventBooking?> GetBooking(Guid eventId, Guid userId);
    Task AddBooking(EventBooking booking);
    Task UpdateBooking(EventBooking booking);
}
