var builder = DistributedApplication.CreateBuilder(args);

var wiremock = builder.AddContainer("google-places-wiremock", "wiremock/wiremock")
    .WithHttpEndpoint(port: 8082, targetPort: 8080, name: "http")
    .WithBindMount("wiremock", "/home/wiremock");

var minio = builder.AddContainer("minio", "minio/minio")
    .WithArgs("server", "/data", "--console-address", ":9001")
    .WithHttpEndpoint(port: 9000, targetPort: 9000, name: "s3")
    .WithHttpEndpoint(port: 9001, targetPort: 9001, name: "console");

var db = builder.AddPostgres("appdb")
    .WithDataVolume()
    .WithLifetime(ContainerLifetime.Persistent)
    .WithImage("postgis/postgis:17-3.4");

var appDb = db.AddDatabase("Postgres");

var minioS3Endpoint = minio.GetEndpoint("s3");

var api = builder.AddProject<Projects.DeafSocial_Api>("api")
    .WithReference(appDb)
    .WaitFor(appDb)
    .WithEnvironment("ExternalApi__GooglePlacesBaseUrl", wiremock.GetEndpoint("http"))
    .WithEnvironment("ExternalApi__GooglePlacesApiKey", "wiremock-dev-key")
    .WithEnvironment("MediaStorage__ServiceUrl", minioS3Endpoint)
    .WithEnvironment("MediaStorage__BucketName", "deaf-social-media")
    .WithEnvironment("MediaStorage__PublicBaseUrl", $"{minioS3Endpoint}/deaf-social-media")
    .WithHttpHealthCheck("/health");

var authMode = builder.Configuration["Auth:Mode"];
if (!string.IsNullOrWhiteSpace(authMode))
{
    api = api.WithEnvironment("Auth__Mode", authMode);
}

builder.Build().Run();
