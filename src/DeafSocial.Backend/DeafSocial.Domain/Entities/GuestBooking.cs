namespace DeafSocial.Domain.Entities;

public class GuestBooking
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string GuestName { get; set; } = string.Empty;
    public DateTimeOffset BookedAt { get; set; }
    public Event Event { get; set; } = null!;
}
