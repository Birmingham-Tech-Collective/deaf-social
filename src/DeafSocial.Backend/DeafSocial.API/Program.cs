using DeafSocial.Api.Auth;
using DeafSocial.Api.Endpoints;
using DeafSocial.Application.Users;
using DeafSocial.Infrastructure.Aws;
using DeafSocial.Infrastructure.Development;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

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

builder.Services.AddPostgresModule(builder.Configuration);

builder.Services.RegisterAuth(builder.Configuration);
builder.Services.AddHttpContextAccessor();
builder.Services.AddHttpClient("CognitoUserInfo", 
    c => c.BaseAddress = new Uri(builder.Configuration["ExternalApi:CognitoUser"]
        ?? throw new ArgumentNullException("ExternalApi:CognitoUser missing from config")));

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseAuthentication();
app.UseAuthorization();

app.MapUserEndpoints();
app.MapMeEndpoints();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/db-health", async (AppDbContext dbContext) =>
{
    var canConnect = await dbContext.Database.CanConnectAsync();
    return Results.Ok(new { canConnect });
});

using var scope = app.Services.CreateScope();
var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
await db.Database.MigrateAsync();

app.Run();
