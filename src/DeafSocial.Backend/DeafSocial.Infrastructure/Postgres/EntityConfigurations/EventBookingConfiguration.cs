using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DeafSocial.Infrastructure.Postgres.EntityConfigurations;

public sealed class EventBookingConfiguration : IEntityTypeConfiguration<EventBooking>
{
    public void Configure(EntityTypeBuilder<EventBooking> builder)
    {
        // Composite key prevents duplicate bookings per user per event
        builder.HasKey(b => new { b.EventId, b.UserId });

        builder.Property(b => b.BookingConfirmed)
            .IsRequired();

        builder.Property(b => b.BookedAt)
            .IsRequired();

        builder.Property(b => b.Cancelled)
            .IsRequired();

        builder.Property(b => b.CancellationReason)
            .HasMaxLength(1000);

        // Composite index for efficient attendee filtering
        builder.HasIndex(b => new { b.EventId, b.BookingConfirmed, b.Cancelled });

        // If you later add navigation properties:
        builder.HasOne(eb => eb.Event)
            .WithMany(e => e.Bookings)
            .HasForeignKey(b => b.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(b => b.User)
             .WithMany()
             .HasForeignKey(b => b.UserId)
             .OnDelete(DeleteBehavior.Restrict);
    }
}