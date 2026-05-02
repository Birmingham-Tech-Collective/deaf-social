namespace DeafSocial.Domain.Entities;

public class Event 
{ 
    public Guid Id { get; set; } 
    public Guid? SourceEventId { get; set; }
    public Guid OrganiserUserId { get; set; } 
    public string Title { get; set; } = ""; 
    public string? Description { get; set; } 
    public DateTimeOffset StartAtUtc { get; set; } 
    public TimeSpan Duration { get; set; } 
    public int? MaxCapacity { get; set; } 
    public string[]? Tags { get; set; }
    public string AccessibilityInformation { get; set; } = "";
    public int GuestCount { get; set; } 
    public Location Location { get; set; } = null!; 
    public string Timezone { get; init; } = "Europe/London";
    public User Organiser { get; set; } = null!;

    public string? VideoUrl { get; set; }

    public ICollection<EventBooking> Bookings { get; set; } = new HashSet<EventBooking>();
    public ICollection<EventImage> Images { get; set; } = new List<EventImage>();
}
