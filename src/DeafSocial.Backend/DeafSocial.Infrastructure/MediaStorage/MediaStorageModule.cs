using Amazon;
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
            var serviceUrl = sp.GetRequiredService<IConfiguration>()["MediaStorage:ServiceUrl"];
            var s3Config = new AmazonS3Config { RegionEndpoint = RegionEndpoint.EUWest2 };

            if (!string.IsNullOrEmpty(serviceUrl))
            {
                s3Config.ServiceURL = serviceUrl;
                s3Config.ForcePathStyle = true;
                return new AmazonS3Client("minioadmin", "minioadmin", s3Config);
            }

            return new AmazonS3Client(s3Config);
        });

        services.AddScoped<IEventImageStorageService, S3EventImageStorageService>();
        return services;
    }
}
