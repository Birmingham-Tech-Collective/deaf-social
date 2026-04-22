namespace DeafSocial.Api;

/// <summary>
/// Scoped service to hold request-level context (correlation ID, user ID) that can be populated
/// by middleware and used for structured logging throughout the request pipeline.
/// </summary>
public sealed class RequestContext
{
    public string CorrelationId { get; set; } = string.Empty;
    public string UserId { get; set; } = "anonymous";
}
