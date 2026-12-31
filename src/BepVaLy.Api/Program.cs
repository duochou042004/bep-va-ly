using System.Text.Json.Serialization;
using BepVaLy.Api;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using BepVaLy.Api.Orders;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Thiếu biến môi trường ConnectionStrings__Default");
if (args is ["migrate" or "seed"] or ["pair", _])
    return await DatabaseCommands.RunAsync(args, connectionString, builder.Environment);

// API luôn chạy với quyền của bvl_app, kể cả khi đăng nhập bằng tài khoản quản trị ở máy dev (HT-3)
var appConnection = new NpgsqlConnectionStringBuilder(connectionString) { Options = "-c role=bvl_app" }.ConnectionString;
builder.Services.AddScoped<CurrentDevice>();
builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(appConnection));
builder.Services.AddSingleton(TimeProvider.System);
// Khóa nằm trong database, nên khởi động lại không ai bị thoát
builder.Services.AddDataProtection().SetApplicationName("bep-va-ly").PersistKeysToDbContext<AppDbContext>();
builder.Services.AddRateLimiter(options =>
{
    // Chung cho mọi máy, vì sau Cloudflare mọi yêu cầu đến từ một địa chỉ. Ghép máy là việc hiếm
    options.AddFixedWindowLimiter(Pairing.RateLimit, limit =>
    {
        limit.PermitLimit = 20;
        limit.Window = TimeSpan.FromMinutes(1);
    });
    options.OnRejected = async (context, _) =>
        await ApiError.Problem(StatusCodes.Status429TooManyRequests, "RATE_LIMITED").ExecuteAsync(context.HttpContext);
});
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = ApiError.Customize);
builder.Services.AddValidation();
// Thiếu trường thì báo lỗi, không tự điền 0 hay null
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.RespectNullableAnnotations = true;
    options.SerializerOptions.RespectRequiredConstructorParameters = true;
    // Số viết trong ngoặc kép là sai kiểu. Client sinh ra cũng nhờ vậy mà có kiểu number
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});
// Mặc định chỉ Development mới ném lỗi. Bật ở mọi nơi để JSON sai cũng có "code"
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
builder.Services.AddSignalR();
builder.Services.AddHostedService<AutoComplete>();
builder.Services.AddOpenApi();

var app = builder.Build();

app.UseExceptionHandler(new ExceptionHandlerOptions
{
    StatusCodeSelector = error => (error as BadHttpRequestException)?.StatusCode ?? StatusCodes.Status500InternalServerError,
});

app.UseRateLimiter();

app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) => new HealthResponse(
    await db.Database.SqlQuery<DateTimeOffset>($"""select now() as "Value" """).SingleAsync(ct)));
app.MapPairing();
app.MapStaffSession();
app.MapMenu();
app.MapOrders();
app.MapKitchen();
app.MapPosState();
if (app.Environment.IsDevelopment())
    app.MapOpenApi();
app.MapHub<StoreHub>("/hubs/store").RequireDeviceToConnect();

app.Run();
return 0;
