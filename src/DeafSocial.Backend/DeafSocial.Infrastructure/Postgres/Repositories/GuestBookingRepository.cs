using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal sealed class GuestBookingRepository : IGuestBookingRepository
{
    private readonly AppDbContext _dbContext;

    public GuestBookingRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task AddGuestBooking(GuestBooking booking)
    {
        await _dbContext.GuestBookings.AddAsync(booking);
        await _dbContext.SaveChangesAsync();
    }

    public async Task<IReadOnlyList<GuestBooking>> GetGuestBookings(Guid eventId)
    {
        return await _dbContext.GuestBookings
            .Where(b => b.EventId == eventId)
            .ToListAsync();
    }
}
