using DeafSocial.Api.Auth;
using DeafSocial.Api.Endpoints;
using DeafSocial.Api.Middleware;
using DeafSocial.Application.Users;
using DeafSocial.Domain;
using DeafSocial.Infrastructure.Aws;
using DeafSocial.Infrastructure.Development;
using DeafSocial.Infrastructure.ExternalApi;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(x => 
    x.SwaggerDoc("v1", new OpenApiInfo { Title = "DeafSocial API", Version = "v1" })
);

builder.Services.AddTransient<UserMiddleware>();

// CORS for development (mobile app)
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

builder.Services.AddMediatR(c => c.RegisterServicesFromAssemblyContaining<CreateUser.Handler>());

// AWS services
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddDevelopmentModule();
}
else
{
    builder.Services.AddAwsModule(builder.Configuration);
}

builder.Services.AddDomain();
builder.Services.AddExternalApis(builder.Configuration);
builder.Services.AddPostgresModule(builder.Configuration);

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
    // Enable CORS in development
    app.UseCors(); 
    // In development, allow both HTTP and HTTPS
    // HTTPS redirection is optional - uncomment if you want to force HTTPS
    // app.UseHttpsRedirection();
}
else
{
    app.UseHttpsRedirection(); // Force HTTPS in production
}

app.UseAuthentication();
app.UseAuthorization();

app.MapUserEndpoints();
app.MapMeEndpoints();
app.MapEventEndpoints();
//app.MapLocationEndpoints();

app.UseMiddleware<UserMiddleware>();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/db-health", async (AppDbContext dbContext) =>
{
    var canConnect = await dbContext.Database.CanConnectAsync();
    return Results.Ok(new { canConnect });
});

app.MapDefaultEndpoints();

using var scope = app.Services.CreateScope();
var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
await db.Database.MigrateAsync();

if (app.Environment.IsDevelopment())
{
    var seeder = scope.ServiceProvider.GetRequiredService<DevEventSeeder>();
    await seeder.SeedAsync();
}

app.Run();
