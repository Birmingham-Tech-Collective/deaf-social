using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DeafSocial.Infrastructure.Postgres.EntityConfigurations;

public sealed class EventImageConfiguration : IEntityTypeConfiguration<EventImage>
{
    public void Configure(EntityTypeBuilder<EventImage> builder)
    {
        builder.HasKey(i => i.Id);

        builder.Property(i => i.ObjectKey)
            .HasMaxLength(1000)
            .IsRequired();

        builder.Property(i => i.Url)
            .HasMaxLength(2000)
            .IsRequired();

        builder.Property(i => i.FileName)
            .HasMaxLength(255)
            .IsRequired();

        builder.Property(i => i.ContentType)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(i => i.SizeBytes).IsRequired();
        builder.Property(i => i.IsCover).IsRequired();
        builder.Property(i => i.SortOrder).IsRequired();
        builder.Property(i => i.CreatedUtc).IsRequired();

        builder.HasOne(i => i.Event)
            .WithMany(e => e.Images)
            .HasForeignKey(i => i.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(i => new { i.EventId, i.SortOrder });

        // Partial unique index (one cover per event) — added as raw SQL in migration
    }
}
