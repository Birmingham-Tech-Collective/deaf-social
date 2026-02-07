using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace DeafSocial.Infrastructure.Development;

public sealed class DevEventSeeder
{
    private static readonly Guid SeedUserId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid SeedUserSub = Guid.Parse("22222222-2222-2222-2222-222222222222");

    private readonly AppDbContext _dbContext;

    public DevEventSeeder(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task SeedAsync()
    {
        if (await _dbContext.Events.AnyAsync())
        {
            return;
        }

        var organiser = await _dbContext.Users.FirstOrDefaultAsync(u => u.Id == SeedUserId);
        if (organiser is null)
        {
            organiser = new User
            {
                Id = SeedUserId,
                Name = "Deaf Social",
                Email = "events@deafsocial.local",
                IsActive = true,
                CognitoSub = SeedUserSub,
                DisplayName = "Deaf Social",
                CreatedUtc = DateTimeOffset.UtcNow,
                UpdatedUtc = DateTimeOffset.UtcNow
            };
            await _dbContext.Users.AddAsync(organiser);
        }

        var now = DateTimeOffset.UtcNow;
        var events = new[]
        {
            new Event
            {
                Id = Guid.NewGuid(),
                OrganiserUserId = organiser.Id,
                Title = "Quiet Coffee + ASL Social",
                Description = "A calm meetup with space for signing and conversation.",
                StartAtUtc = now.AddDays(1).Date.AddHours(14),
                Duration = TimeSpan.FromHours(2),
                MaxCapacity = 30,
                Tags = new[] { "social", "asl" },
                AccessibilityInformation = "Quiet space, good lighting.",
                Location = new Domain.Entities.Location
                {
                    LocationType = LocationType.InPerson,
                    LocationName = "Camden, London",
                    Coordinates = new Point(-0.142, 51.541) { SRID = 4326 }
                },
                Timezone = "Europe/London",
                GuestCount = 18
            },
            new Event
            {
                Id = Guid.NewGuid(),
                OrganiserUserId = organiser.Id,
                Title = "Deaf Creators Meetup",
                Description = "Show-and-tell for creators, makers, and artists.",
                StartAtUtc = now.AddDays(2).Date.AddHours(11),
                Duration = TimeSpan.FromHours(2),
                MaxCapacity = 60,
                Tags = new[] { "creators", "networking" },
                AccessibilityInformation = "Open seating, clear sight lines.",
                Location = new Domain.Entities.Location
                {
                    LocationType = LocationType.InPerson,
                    LocationName = "Soho, London",
                    Coordinates = new Point(-0.133, 51.514) { SRID = 4326 }
                },
                Timezone = "Europe/London",
                GuestCount = 42
            },
            new Event
            {
                Id = Guid.NewGuid(),
                OrganiserUserId = organiser.Id,
                Title = "Walk & Talk Riverside",
                Description = "Easy pace walk with signing stops.",
                StartAtUtc = now.AddDays(4).Date.AddHours(18).AddMinutes(30),
                Duration = TimeSpan.FromHours(1.5),
                MaxCapacity = 20,
                Tags = new[] { "outdoors", "social" },
                AccessibilityInformation = "Flat route with rest stops.",
                Location = new Domain.Entities.Location
                {
                    LocationType = LocationType.InPerson,
                    LocationName = "Southbank",
                    Coordinates = new Point(-0.119, 51.507) { SRID = 4326 }
                },
                Timezone = "Europe/London",
                GuestCount = 9
            },
            new Event
            {
                Id = Guid.NewGuid(),
                OrganiserUserId = organiser.Id,
                Title = "Film Night: Open Captions",
                Description = "Community screening with open captions.",
                StartAtUtc = now.AddDays(6).Date.AddHours(19),
                Duration = TimeSpan.FromHours(2),
                MaxCapacity = 80,
                Tags = new[] { "film", "captions" },
                AccessibilityInformation = "Captioned film, accessible seating.",
                Location = new Domain.Entities.Location
                {
                    LocationType = LocationType.InPerson,
                    LocationName = "Shoreditch",
                    Coordinates = new Point(-0.079, 51.524) { SRID = 4326 }
                },
                Timezone = "Europe/London",
                GuestCount = 27
            }
        };

        await _dbContext.Events.AddRangeAsync(events);
        await _dbContext.SaveChangesAsync();
    }
}
