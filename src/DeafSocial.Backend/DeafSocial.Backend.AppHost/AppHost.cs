var builder = DistributedApplication.CreateBuilder(args);

var wiremock = builder.AddContainer("google-places-wiremock", "wiremock/wiremock")
    .WithHttpEndpoint(port: 8082, targetPort: 8080, name: "http")
    .WithBindMount("wiremock", "/home/wiremock");

var db = builder.AddPostgres("appdb")
    .WithDataVolume()
    .WithLifetime(ContainerLifetime.Persistent)
    .WithImage("postgis/postgis:17-3.4");

var appDb = db.AddDatabase("Postgres");

builder.AddProject<Projects.DeafSocial_Api>("api")
    .WithReference(appDb)
    .WithEnvironment("ExternalApi__GooglePlacesBaseUrl", wiremock.GetEndpoint("http"))
    .WithEnvironment("ExternalApi__GooglePlacesApiKey", "wiremock-dev-key")
    .WithHttpHealthCheck("/health");

builder.Build().Run();
