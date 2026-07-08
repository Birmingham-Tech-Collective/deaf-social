using DeafSocial.Api;
using DeafSocial.Api.Auth;
using DeafSocial.Api.Endpoints;
using DeafSocial.Api.Middleware;
using DeafSocial.Application.Events;
using DeafSocial.Domain;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Infrastructure.Aws;
using DeafSocial.Infrastructure.Caching;
using DeafSocial.Infrastructure.Development;
using DeafSocial.Infrastructure.ExternalApi;
using DeafSocial.Infrastructure.FeatureFlags;
using DeafSocial.Infrastructure.MediaStorage;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;
using Serilog;
using Serilog.Formatting.Compact;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

// Configure Serilog for structured logging
builder.Host.UseSerilog((context, config) =>
{
    config
        .WriteTo.Console(new CompactJsonFormatter())
        .ReadFrom.Configuration(context.Configuration)
        .Enrich.FromLogContext();
}, writeToProviders: true);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(x => 
    x.SwaggerDoc("v1", new OpenApiInfo { Title = "DeafSocial API", Version = "v1" })
);

builder.Services.AddScoped<RequestContext>();
builder.Services.AddTransient<UserMiddleware>();
builder.Services.AddTransient<ExceptionLoggingMiddleware>();
builder.Services.AddTransient<ApplicationAccessMiddleware>();

// CORS - restrict to allowed origins
builder.Services.AddCors(options =>
{
    var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
        ?? new[] { "http://localhost:8081", "http://localhost:5173" };

    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});

// Rate limiting
builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("guest", limiterOptions =>
    {
        limiterOptions.PermitLimit = 100;
        limiterOptions.Window = TimeSpan.FromMinutes(1);
        limiterOptions.QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst;
        limiterOptions.QueueLimit = 2;
    });
});

// Feature handlers — called directly from endpoints (no mediator indirection).
builder.Services.AddScoped<CreateEvent.Handler>();
builder.Services.AddScoped<GetEvent.Handler>();
builder.Services.AddScoped<SearchEvents.Handler>();
builder.Services.AddScoped<UpdateEvent.Handler>();
builder.Services.AddScoped<CloneEvent.Handler>();
builder.Services.AddScoped<BookEvent.Handler>();
builder.Services.AddScoped<BookEventAsGuest.Handler>();
builder.Services.AddScoped<CancelBooking.Handler>();
builder.Services.AddScoped<GetEventAttendees.Handler>();
builder.Services.AddScoped<PresignEventImage.Handler>();
builder.Services.AddScoped<FinalizeEventImage.Handler>();

// AWS services
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddDevelopmentModule();
}
else
{
    builder.Services.AddAwsModule(builder.Configuration);

    // On Lambda there is no writable user profile, so DataProtection keys are otherwise held in
    // an ephemeral in-memory ring that regenerates on every cold start (spamming warnings and
    // breaking any IDataProtector consumer across instances). Persist them to SSM Parameter Store
    // (SecureString, encrypted at rest) and pin the application name so all instances share a ring.
    var ssmKeyPrefix = builder.Configuration["DataProtection:SsmParameterPrefix"]
        ?? "/deaf-social/dataprotection/";
    builder.Services.AddDataProtection()
        .SetApplicationName("deaf-social")
        .PersistKeysToAWSSystemsManager(ssmKeyPrefix);
}

builder.Services.AddDomain();
builder.Services.AddExternalApis(builder.Configuration);
builder.Services.AddPostgresModule(builder.Configuration);
builder.Services.AddMediaStorageModule(builder.Configuration);
builder.Services.AddCachingModule(builder.Configuration);
builder.Services.AddFeatureFlags(builder.Configuration);

builder.Services.AddAuth(builder.Configuration);
builder.Services.AddHttpContextAccessor();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger(c =>
    {
        c.OpenApiVersion = OpenApiSpecVersion.OpenApi3_1;
    });
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("./v1/swagger.json", "DeafSocial API v1");
    });
    // In development, allow both HTTP and HTTPS
    // HTTPS redirection is optional - uncomment if you want to force HTTPS
    // app.UseHttpsRedirection();
}
else
{
    app.UseHttpsRedirection(); // Force HTTPS in production
}

// CORS - apply to all environments
app.UseCors();

// Feature flag access control
app.UseMiddleware<ApplicationAccessMiddleware>();

// Exception logging with correlation ID and user ID tracking
app.UseMiddleware<ExceptionLoggingMiddleware>();

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapMeEndpoints();
app.MapEventEndpoints();
app.MapEventImageEndpoints();
app.MapLocationEndpoints();

app.UseMiddleware<UserMiddleware>();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/db-health", async (AppDbContext dbContext) =>
{
    var canConnect = await dbContext.Database.CanConnectAsync();
    return Results.Ok(new { canConnect });
});

app.MapDefaultEndpoints();

using var scope = app.Services.CreateScope();

// The media bucket is provisioned by Terraform in deployed environments, where the
// Lambda role intentionally lacks s3:CreateBucket (least privilege). Only auto-create
// it in local development (MinIO), which has no infrastructure-as-code to provision it.
if (app.Environment.IsDevelopment())
{
    try
    {
        var imageStorage = scope.ServiceProvider.GetRequiredService<IEventImageStorageService>();
        await imageStorage.EnsureBucketExistsAsync();
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Media storage bucket could not be initialised. Image uploads will not work until storage is configured.");
    }
}

// Force eager SSM fetch during Lambda initialization
if (!app.Environment.IsDevelopment())
{
    app.Services.GetRequiredService<ISecretsManagerClient>();
}

// Run migrations only when explicitly requested (via Aspire AppHost)
if (Environment.GetEnvironmentVariable("RunMigrations") == "true")
{
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await dbContext.Database.MigrateAsync();

    if (app.Environment.IsDevelopment())
    {
        var seeder = scope.ServiceProvider.GetRequiredService<DevEventSeeder>();
        await seeder.SeedAsync();
    }
}

app.Run();
