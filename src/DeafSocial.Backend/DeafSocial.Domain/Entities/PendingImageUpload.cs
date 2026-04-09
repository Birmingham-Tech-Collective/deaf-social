namespace DeafSocial.Domain.Entities;

public class PendingImageUpload
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string ObjectKey { get; set; } = "";
    public string PublicUrl { get; set; } = "";
    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long SizeBytes { get; set; }
    public DateTimeOffset CreatedUtc { get; set; }
    public DateTimeOffset ExpiresUtc { get; set; }

    public Event Event { get; set; } = null!;
}
