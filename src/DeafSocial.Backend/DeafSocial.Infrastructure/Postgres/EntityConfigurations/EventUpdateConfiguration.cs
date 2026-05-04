using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DeafSocial.Infrastructure.Postgres.EntityConfigurations;

public sealed class EventUpdateConfiguration : IEntityTypeConfiguration<EventUpdate>
{
    public void Configure(EntityTypeBuilder<EventUpdate> builder)
    {
        builder.HasKey(u => u.Id);

        builder.Property(u => u.Message)
            .HasMaxLength(4000)
            .IsRequired();

        builder.Property(u => u.CreatedAtUtc).IsRequired();

        builder.HasOne(u => u.Event)
            .WithMany()
            .HasForeignKey(u => u.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(u => new { u.EventId, u.CreatedAtUtc });
    }
}
