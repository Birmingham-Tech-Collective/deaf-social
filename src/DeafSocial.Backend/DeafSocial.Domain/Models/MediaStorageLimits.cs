namespace DeafSocial.Domain.Models;

public sealed record MediaStorageLimits(
    long MaxImageBytes,
    int MaxImagesPerEvent,
    string[] AllowedContentTypes);
