using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IGuestBookingRepository
{
    Task AddGuestBooking(GuestBooking booking);
    Task<IReadOnlyList<GuestBooking>> GetGuestBookings(Guid eventId);
}
