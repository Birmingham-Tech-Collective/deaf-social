namespace DeafSocial.Domain.Entities;

public class EventImage
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string ObjectKey { get; set; } = "";
    public string Url { get; set; } = "";
    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long SizeBytes { get; set; }
    public bool IsCover { get; set; }
    public int SortOrder { get; set; }
    public DateTimeOffset CreatedUtc { get; set; }

    public Event Event { get; set; } = null!;
}
