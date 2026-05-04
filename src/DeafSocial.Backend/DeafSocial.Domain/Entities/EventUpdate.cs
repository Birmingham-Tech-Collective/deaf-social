namespace DeafSocial.Domain.Entities;

public class EventUpdate
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Message { get; set; } = "";
    public DateTimeOffset CreatedAtUtc { get; set; }

    public Event Event { get; set; } = null!;
}
