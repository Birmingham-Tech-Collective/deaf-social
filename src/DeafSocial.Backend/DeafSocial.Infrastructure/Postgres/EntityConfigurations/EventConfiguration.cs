using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NetTopologySuite;

namespace DeafSocial.Infrastructure.Postgres.EntityConfigurations;

public sealed class EventConfiguration : IEntityTypeConfiguration<Event>
{
    public void Configure(EntityTypeBuilder<Event> builder)
    {
        builder.HasKey(e => e.Id);

        builder.Property(e => e.Title)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(e => e.Description)
            .HasMaxLength(4000);

        builder.Property(e => e.AccessibilityInformation)
            .HasMaxLength(4000)
            .IsRequired();

        builder.Property(e => e.StartAtUtc)
            .IsRequired();

        builder.Property(e => e.SourceEventId);

        builder.Property(e => e.VideoUrl).HasMaxLength(2000);

        // Npgsql maps TimeSpan <-> interval by default
        builder.Property(e => e.Duration)
            .IsRequired();

        builder.Property(e => e.MaxCapacity);

        builder.HasOne(x=>x.Organiser)
            .WithMany()
            .HasForeignKey(e => e.OrganiserUserId)
            .OnDelete(DeleteBehavior.Restrict);

       
        // If you're using Npgsql, string[] maps nicely to Postgres text[]
        // (no converter required)
        builder.Property(e => e.Tags)
            .HasColumnType("text[]");

        builder.Property(e => e.GuestCount)
            .IsRequired();

        builder.Property(e => e.Timezone)
            .HasMaxLength(64)
            .IsRequired();

        // Location as value object/owned type stored in same row as Event
        builder.OwnsOne(e => e.Location, nav =>
        {
            nav.Property(l => l.LocationType)
                .HasConversion<string>() // store as text instead of int
                .HasMaxLength(32)
                .IsRequired();

            nav.Property(l => l.LocationName)
                .HasMaxLength(200)
                .IsRequired();

            nav.Property(l => l.LocationDescription)
                .HasMaxLength(2000);

            nav.Property(l => l.PlaceId)
                .HasMaxLength(255);

            nav.Property(l => l.OnlineUrl)
                .HasMaxLength(2000);

            nav.Property(l => l.Postcode)
                .HasMaxLength(16);

            nav.Property(l => l.Coordinates)
                .HasColumnType("geography(Point, 4326)")
                ;

            nav.HasIndex(l => l.Coordinates)
                .HasMethod("gist");

            // Optional: enforce owned type presence
            nav.WithOwner();
        });

        // Optional but nice: index by time (common query)
        builder.HasIndex(e => e.StartAtUtc);
        builder.HasIndex(e => e.OrganiserUserId);
        builder.HasIndex(e => e.SourceEventId);
    }
}
