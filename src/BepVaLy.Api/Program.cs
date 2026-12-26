using BepVaLy.Api;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Thiếu biến môi trường ConnectionStrings__Default");
builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));
builder.Services.AddProblemDetails();
builder.Services.AddSignalR();

var app = builder.Build();

app.UseExceptionHandler();

app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) => new HealthResponse(
    await db.Database.SqlQuery<DateTimeOffset>($"""select now() as "Value" """).SingleAsync(ct)));
app.MapHub<StoreHub>("/hubs/store");

app.Run();
