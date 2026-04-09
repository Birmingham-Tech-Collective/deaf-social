using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Infrastructure.MediaStorage;

public static class MediaStorageModule
{
    public static IServiceCollection AddMediaStorageModule(this IServiceCollection services, IConfiguration configuration)
    {
        var settings = configuration.GetSection("MediaStorage").Get<MediaStorageSettings>()
            ?? new MediaStorageSettings();

        services.Configure<MediaStorageSettings>(configuration.GetSection("MediaStorage"));

        services.AddSingleton(new MediaStorageLimits(
            settings.MaxImageBytes,
            settings.MaxImagesPerEvent,
            settings.AllowedContentTypes));

        services.AddSingleton<IAmazonS3>(sp =>
        {
            // Read at resolve time so Aspire-injected env vars are fully available
            var cfg = sp.GetRequiredService<IConfiguration>();
            var serviceUrl = cfg["MediaStorage:ServiceUrl"];
            var accessKey  = cfg["MediaStorage:AccessKey"];
            var secretKey  = cfg["MediaStorage:SecretKey"];

            // When ServiceURL is set (MinIO / custom endpoint), do NOT also set RegionEndpoint —
            // they conflict in AWSSDK v4 and cause GetPreSignedURLAsync to fall through to the
            // default credential resolver. Use AuthenticationRegion for signing instead.
            AmazonS3Config s3Config;
            if (!string.IsNullOrEmpty(serviceUrl))
            {
                s3Config = new AmazonS3Config
                {
                    ServiceURL = serviceUrl,
                    ForcePathStyle = true,
                    AuthenticationRegion = "us-east-1",
                };
            }
            else
            {
                s3Config = new AmazonS3Config { RegionEndpoint = RegionEndpoint.EUWest2 };
            }

            var resolvedKey    = !string.IsNullOrEmpty(accessKey) ? accessKey : "minioadmin";
            var resolvedSecret = !string.IsNullOrEmpty(secretKey) ? secretKey : "minioadmin";

            if (!string.IsNullOrEmpty(serviceUrl) || (!string.IsNullOrEmpty(accessKey) && !string.IsNullOrEmpty(secretKey)))
                return new AmazonS3Client(new BasicAWSCredentials(resolvedKey, resolvedSecret), s3Config);

            return new AmazonS3Client(s3Config);
        });

        services.AddScoped<IEventImageStorageService, S3EventImageStorageService>();
        return services;
    }
}
