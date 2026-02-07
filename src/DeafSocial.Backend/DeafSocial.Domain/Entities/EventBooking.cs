namespace DeafSocial.Domain.Entities;

public class EventBooking 
{ 
    public Guid EventId { get; set; } 
    public Guid UserId { get; set; } 
    public bool BookingConfirmed { get; set; } 
    public DateTimeOffset BookedAt { get; set; } 
    public bool Cancelled { get; set; } 
    public string? CancellationReason { get; set; }

    public User User { get; set; } = null!;
    public Event Event { get; set; } = null!;
}
