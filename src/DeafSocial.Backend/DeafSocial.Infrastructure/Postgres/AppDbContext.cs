using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    { 
    }
  
    public DbSet<User> Users => Set<User>();
    public DbSet<Event> Events => Set<Event>();
    public DbSet<EventBooking> EventBookings => Set<EventBooking>();
    public DbSet<GuestBooking> GuestBookings => Set<GuestBooking>();
    public DbSet<EventImage> EventImages => Set<EventImage>();
    public DbSet<PendingImageUpload> PendingImageUploads => Set<PendingImageUpload>();
    public DbSet<EventUpdate> EventUpdates => Set<EventUpdate>();
   
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PostgresModule).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
