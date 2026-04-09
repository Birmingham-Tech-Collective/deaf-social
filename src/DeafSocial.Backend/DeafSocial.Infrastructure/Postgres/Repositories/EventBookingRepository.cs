using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal sealed class EventBookingRepository : IEventBookingRepository
{
    private readonly AppDbContext _dbContext;

    public EventBookingRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<EventBooking?> GetBooking(Guid eventId, Guid userId)
    {
        return await _dbContext.EventBookings
            .FirstOrDefaultAsync(b => b.EventId == eventId && b.UserId == userId);
    }

    public async Task<IReadOnlyList<User>> GetAttendees(Guid eventId)
    {
        return await _dbContext.EventBookings
            .Include(b => b.User)
            .Where(b => b.EventId == eventId && b.BookingConfirmed && !b.Cancelled)
            .Select(b => b.User)
            .ToListAsync();
    }

    public async Task AddBooking(EventBooking booking)
    {
        await _dbContext.EventBookings.AddAsync(booking);
        await _dbContext.SaveChangesAsync();
    }

    public async Task UpdateBooking(EventBooking booking)
    {
        _dbContext.EventBookings.Update(booking);
        await _dbContext.SaveChangesAsync();
    }
}
