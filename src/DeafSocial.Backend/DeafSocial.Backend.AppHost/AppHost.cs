var builder = DistributedApplication.CreateBuilder(args);

var db = builder.AddPostgres("appdb")
    .WithDataVolume()
    .WithLifetime(ContainerLifetime.Persistent)
    .WithImage("postgis/postgis:17-3.4");

var appDb = db.AddDatabase("Postgres");

builder.AddProject<Projects.DeafSocial_Api>("api")
    .WithReference(appDb)
    .WithHttpHealthCheck("/health");

builder.Build().Run();
