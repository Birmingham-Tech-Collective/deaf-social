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

builder.Services.AddMediatR(c => c.RegisterServicesFromAssemblyContaining<CreateEvent.Handler>());

// AWS services
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddDevelopmentModule(builder.Configuration);
}
else
{
    builder.Services.AddAwsModule(builder.Configuration);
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
app.MapUserEndpoints();

app.UseMiddleware<UserMiddleware>();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/db-health", async (AppDbContext dbContext) =>
{
    var canConnect = await dbContext.Database.CanConnectAsync();
    return Results.Ok(new { canConnect });
});

app.MapDefaultEndpoints();

using var scope = app.Services.CreateScope();

try
{
    var imageStorage = scope.ServiceProvider.GetRequiredService<IEventImageStorageService>();
    await imageStorage.EnsureBucketExistsAsync();
}
catch (Exception ex)
{
    app.Logger.LogWarning(ex, "Media storage bucket could not be initialised. Image uploads will not work until storage is configured.");
}

// Force eager SSM fetch during Lambda initialization
if (!app.Environment.IsDevelopment())
{
    app.Services.GetRequiredService<ISecretsManagerClient>();

    var emailSettings = app.Configuration.GetSection("EmailSettings").Get<EmailSettings>();
    if (string.IsNullOrWhiteSpace(emailSettings?.UnsubscribeSecret))
    {
        throw new InvalidOperationException("EmailSettings:UnsubscribeSecret must be set in production. Generate one with: openssl rand -base64 32");
    }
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
