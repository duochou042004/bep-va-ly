using BepVaLy.Api;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Thiếu biến môi trường ConnectionStrings__Default");
if (args is ["migrate" or "seed"])
    return await DatabaseCommands.RunAsync(args[0], connectionString, builder.Environment);

// API luôn chạy với quyền của bvl_app, kể cả khi đăng nhập bằng tài khoản quản trị ở máy dev (HT-3)
var appConnection = new NpgsqlConnectionStringBuilder(connectionString) { Options = "-c role=bvl_app" }.ConnectionString;
builder.Services.AddScoped<CurrentDevice>();
builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(appConnection));
builder.Services.AddProblemDetails();
builder.Services.AddSignalR();

var app = builder.Build();

app.UseExceptionHandler();

app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) => new HealthResponse(
    await db.Database.SqlQuery<DateTimeOffset>($"""select now() as "Value" """).SingleAsync(ct)));
app.MapDevDevices();
app.MapMenu();
app.MapHub<StoreHub>("/hubs/store");

app.Run();
return 0;
