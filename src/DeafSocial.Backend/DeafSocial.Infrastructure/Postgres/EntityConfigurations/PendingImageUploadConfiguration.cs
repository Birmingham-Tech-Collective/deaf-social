using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DeafSocial.Infrastructure.Postgres.EntityConfigurations;

public sealed class PendingImageUploadConfiguration : IEntityTypeConfiguration<PendingImageUpload>
{
    public void Configure(EntityTypeBuilder<PendingImageUpload> builder)
    {
        builder.HasKey(p => p.Id);

        builder.Property(p => p.ObjectKey)
            .HasMaxLength(1000)
            .IsRequired();

        builder.Property(p => p.PublicUrl)
            .HasMaxLength(2000)
            .IsRequired();

        builder.Property(p => p.FileName)
            .HasMaxLength(255)
            .IsRequired();

        builder.Property(p => p.ContentType)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(p => p.SizeBytes).IsRequired();
        builder.Property(p => p.CreatedUtc).IsRequired();
        builder.Property(p => p.ExpiresUtc).IsRequired();

        builder.HasOne(p => p.Event)
            .WithMany()
            .HasForeignKey(p => p.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(p => p.EventId);
    }
}
