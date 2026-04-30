using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace DeafSocial.Infrastructure.Development;

public sealed class DevEventSeeder
{
    private static readonly Guid SeedUserId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid SeedUserSub = Guid.Parse("22222222-2222-2222-2222-222222222222");

    // Fixed IDs so images can reference events and re-seeding is idempotent
    private static readonly Guid Event1Id = Guid.Parse("eeeeeeee-0001-0001-0001-000000000001");
    private static readonly Guid Event2Id = Guid.Parse("eeeeeeee-0001-0001-0001-000000000002");
    private static readonly Guid Event3Id = Guid.Parse("eeeeeeee-0001-0001-0001-000000000003");
    private static readonly Guid Event4Id = Guid.Parse("eeeeeeee-0001-0001-0001-000000000004");

    private readonly AppDbContext _dbContext;

    public DevEventSeeder(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task SeedAsync()
    {
        var now = DateTime.UtcNow;

        if (!await _dbContext.Events.AnyAsync())
        {
            await SeedEventsAsync(now);
        }

        await SeedMissingImagesAsync();
    }

    private async Task SeedEventsAsync(DateTime now)
    {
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
                CreatedUtc = now,
                UpdatedUtc = now
            };
            await _dbContext.Users.AddAsync(organiser);
        }

        var events = new[]
        {
            new Event
            {
                Id = Event1Id,
                OrganiserUserId = organiser.Id,
                Title = "Quiet Coffee + ASL Social",
                Description = "A calm meetup with space for signing and conversation.",
                StartAtUtc = new DateTimeOffset(now.AddDays(1).Date.AddHours(14), TimeSpan.Zero),
                Duration = TimeSpan.FromHours(2),
                MaxCapacity = 30,
                Tags = ["Quiet", "BSL beginner friendly"],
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
                Id = Event2Id,
                OrganiserUserId = organiser.Id,
                Title = "Deaf Creators Meetup",
                Description = "Show-and-tell for creators, makers, and artists.",
                StartAtUtc = new DateTimeOffset(now.AddDays(3).Date.AddHours(11), TimeSpan.Zero),
                Duration = TimeSpan.FromHours(2),
                MaxCapacity = 60,
                Tags = ["Creative", "Interpreters"],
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
                Id = Event3Id,
                OrganiserUserId = organiser.Id,
                Title = "Walk & Talk Riverside",
                Description = "Easy pace walk with signing stops.",
                StartAtUtc = new DateTimeOffset(now.AddDays(5).Date.AddHours(18).AddMinutes(30), TimeSpan.Zero),
                Duration = TimeSpan.FromHours(1.5),
                MaxCapacity = 20,
                Tags = ["Outdoor", "Wheelchair accessible"],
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
                Id = Event4Id,
                OrganiserUserId = organiser.Id,
                Title = "Film Night: Open Captions",
                Description = "Community screening with open captions.",
                StartAtUtc = new DateTimeOffset(now.AddDays(7).Date.AddHours(19), TimeSpan.Zero),
                Duration = TimeSpan.FromHours(2),
                MaxCapacity = 80,
                Tags = ["Subtitled film", "Wheelchair accessible"],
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

    private async Task SeedMissingImagesAsync()
    {
        var allImages = new[]
        {
            new EventImage
            {
                Id = Guid.Parse("bbbbbbbb-0001-0001-0001-000000000001"),
                EventId = Event1Id,
                ObjectKey = "dev/seed/event1/cover.jpg",
                Url = "https://picsum.photos/seed/asl-social/800/400",
                FileName = "cover.jpg",
                ContentType = "image/jpeg",
                SizeBytes = 0,
                IsCover = true,
                SortOrder = 0,
                CreatedUtc = new DateTimeOffset(DateTime.UtcNow, TimeSpan.Zero)
            },
            new EventImage
            {
                Id = Guid.Parse("bbbbbbbb-0001-0001-0001-000000000011"),
                EventId = Event1Id,
                ObjectKey = "dev/seed/event1/gallery1.jpg",
                Url = "https://picsum.photos/seed/asl-social-2/800/400",
                FileName = "gallery1.jpg",
                ContentType = "image/jpeg",
                SizeBytes = 0,
                IsCover = false,
                SortOrder = 1,
                CreatedUtc = new DateTimeOffset(DateTime.UtcNow, TimeSpan.Zero)
            },
            new EventImage
            {
                Id = Guid.Parse("bbbbbbbb-0001-0001-0001-000000000012"),
                EventId = Event1Id,
                ObjectKey = "dev/seed/event1/gallery2.jpg",
                Url = "https://picsum.photos/seed/asl-social-3/800/400",
                FileName = "gallery2.jpg",
                ContentType = "image/jpeg",
                SizeBytes = 0,
                IsCover = false,
                SortOrder = 2,
                CreatedUtc = new DateTimeOffset(DateTime.UtcNow, TimeSpan.Zero)
            },
            new EventImage
            {
                Id = Guid.Parse("bbbbbbbb-0001-0001-0001-000000000002"),
                EventId = Event2Id,
                ObjectKey = "dev/seed/event2/cover.jpg",
                Url = "https://picsum.photos/seed/creators-meetup/800/400",
                FileName = "cover.jpg",
                ContentType = "image/jpeg",
                SizeBytes = 0,
                IsCover = true,
                SortOrder = 0,
                CreatedUtc = new DateTimeOffset(DateTime.UtcNow, TimeSpan.Zero)
            },
            new EventImage
            {
                Id = Guid.Parse("bbbbbbbb-0001-0001-0001-000000000003"),
                EventId = Event3Id,
                ObjectKey = "dev/seed/event3/cover.jpg",
                Url = "https://picsum.photos/seed/riverside-walk/800/400",
                FileName = "cover.jpg",
                ContentType = "image/jpeg",
                SizeBytes = 0,
                IsCover = true,
                SortOrder = 0,
                CreatedUtc = new DateTimeOffset(DateTime.UtcNow, TimeSpan.Zero)
            },
            new EventImage
            {
                Id = Guid.Parse("bbbbbbbb-0001-0001-0001-000000000004"),
                EventId = Event4Id,
                ObjectKey = "dev/seed/event4/cover.jpg",
                Url = "https://picsum.photos/seed/film-night/800/400",
                FileName = "cover.jpg",
                ContentType = "image/jpeg",
                SizeBytes = 0,
                IsCover = true,
                SortOrder = 0,
                CreatedUtc = new DateTimeOffset(DateTime.UtcNow, TimeSpan.Zero)
            }
        };

        var existingIds = await _dbContext.EventImages
            .Select(i => i.Id)
            .ToHashSetAsync();

        var missing = allImages.Where(i => !existingIds.Contains(i.Id)).ToArray();
        if (missing.Length > 0)
        {
            await _dbContext.EventImages.AddRangeAsync(missing);
            await _dbContext.SaveChangesAsync();
        }
    }
}
