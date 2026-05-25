using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DeafSocial.Infrastructure.Postgres.EntityConfigurations;

public sealed class GuestBookingConfiguration : IEntityTypeConfiguration<GuestBooking>
{
    public void Configure(EntityTypeBuilder<GuestBooking> builder)
    {
        builder.HasKey(b => b.Id);

        builder.Property(b => b.GuestName)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(b => b.BookedAt)
            .IsRequired();

        builder.HasOne(b => b.Event)
            .WithMany()
            .HasForeignKey(b => b.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(b => b.EventId);
    }
}
