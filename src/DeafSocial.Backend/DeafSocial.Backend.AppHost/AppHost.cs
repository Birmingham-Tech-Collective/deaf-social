using System.Diagnostics;

var builder = DistributedApplication.CreateBuilder(args);

var wiremock = builder.AddContainer("google-places-wiremock", "wiremock/wiremock")
    .WithHttpEndpoint(port: 8082, targetPort: 8080, name: "http")
    .WithBindMount("wiremock", "/home/wiremock");

var minio = builder.AddContainer("minio", "minio/minio")
    .WithArgs("server", "/data", "--console-address", ":9001")
    .WithHttpEndpoint(port: 9000, targetPort: 9000, name: "s3")
    .WithHttpEndpoint(port: 9001, targetPort: 9001, name: "console")
    .WithHttpHealthCheck("/minio/health/live", endpointName: "s3");

var db = builder.AddPostgres("appdb")
    .WithDataVolume()
    .WithLifetime(ContainerLifetime.Persistent)
    .WithImage("postgis/postgis:17-3.4")
    .WithCommand(
        name: "reset-db",
        displayName: "Reset DB & Re-seed",
        executeCommand: async context =>
        {
            var scriptsProject = Path.GetFullPath(
                Path.Combine(AppContext.BaseDirectory,
                    "../../../../../scripts/DeafSocial.Scripts/DeafSocial.Scripts.csproj"));

            var psi = new ProcessStartInfo("dotnet",
                $"run --project \"{scriptsProject}\" -- reset-db")
            {
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            var proc = Process.Start(psi)!;
            await proc.WaitForExitAsync(context.CancellationToken);

            return proc.ExitCode == 0
                ? new ExecuteCommandResult { Success = true }
                : new ExecuteCommandResult
                  {
                      Success = false,
                      ErrorMessage = await proc.StandardError.ReadToEndAsync()
                  };
        },
        new CommandOptions
        {
            IconName = "DatabaseMultiple",
            ConfirmationMessage = "This will wipe the database and remove all data. The backend must be restarted to re-seed.",
            Description = "Stops appdb, removes the container and data volume. Restart the backend to re-create with seed data."
        });

var appDb = db.AddDatabase("Postgres");

var minioS3Endpoint = minio.GetEndpoint("s3");

var api = builder.AddProject<Projects.DeafSocial_Api>("api")
    .WithReference(appDb)
    .WaitFor(appDb)
    .WaitFor(minio)
    .WithEnvironment("RunMigrations", "true")
    .WithEnvironment("ExternalApi__GooglePlacesBaseUrl", wiremock.GetEndpoint("http"))
    .WithEnvironment("ExternalApi__GooglePlacesApiKey", "wiremock-dev-key")
    .WithEnvironment("MediaStorage__ServiceUrl", minioS3Endpoint)
    .WithEnvironment("MediaStorage__BucketName", "deaf-social-media")
    .WithEnvironment("MediaStorage__PublicBaseUrl", ReferenceExpression.Create($"{minioS3Endpoint}/deaf-social-media"))
    .WithEnvironment("MediaStorage__AccessKey", "minioadmin")
    .WithEnvironment("MediaStorage__SecretKey", "minioadmin")
    // AWSSDK.S3 v4 GetPreSignedURLAsync uses DefaultAWSCredentialsIdentityResolver which
    // only reads the standard AWS env vars — explicit client credentials are ignored for presign.
    .WithEnvironment("AWS_ACCESS_KEY_ID", "minioadmin")
    .WithEnvironment("AWS_SECRET_ACCESS_KEY", "minioadmin")
    .WithEnvironment("AWS_DEFAULT_REGION", "us-east-1")
    .WithHttpHealthCheck("/health");

var authMode = builder.Configuration["Auth:Mode"];
if (!string.IsNullOrWhiteSpace(authMode))
{
    api = api.WithEnvironment("Auth__Mode", authMode);

    if (authMode == "Test")
    {
        // Prevent the API from loading AWS module and eagerly resolving SecretsManagerClient,
        // which crashes startup when there are no AWS credentials (e.g. CI endpoint tests).
        api = api.WithEnvironment("ASPNETCORE_ENVIRONMENT", "Development");
    }
}

builder.Build().Run();
