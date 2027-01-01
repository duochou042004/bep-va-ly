using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Data;

// Lệnh chạy bằng tài khoản quản trị database rồi thoát: "-- migrate", "-- seed", "-- pair <tên máy>" và "-- owner <email>"
public static class DatabaseCommands
{
    // Khóa nằm trong database, nên khởi động lại không ai bị thoát, và lệnh "owner" mã hóa được khóa xác thực cho API đọc
    public static void AddKeyRing(this IServiceCollection services) =>
        services.AddDataProtection().SetApplicationName("bep-va-ly").PersistKeysToDbContext<AppDbContext>();

    public static async Task<int> RunAsync(string[] args, string connectionString, IHostEnvironment environment)
    {
        var command = args[0];
        if (command == "seed" && !environment.IsDevelopment())
            return await FailAsync("seed chỉ chạy ở môi trường Development, không ghi gì.");

        var services = new ServiceCollection().AddLogging().AddScoped<CurrentDevice>()
            .AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));
        services.AddKeyRing();
        await using var provider = services.BuildServiceProvider();
        await using var scope = provider.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        if (command == "migrate")
            await db.Database.MigrateAsync();
        else if (command == "pair")
        {
            if (await Pairing.NewCodeAsync(db, args[1], DateTimeOffset.UtcNow) is not { } code)
                return await FailAsync($"Không có đúng một máy tên \"{args[1]}\" còn dùng.");
            WritePairingCode(args[1], code);
        }
        else if (command == "owner")
        {
            var email = args[1].Trim();
            if (email is not [not '@', .., not '@'] || !email.Contains('@', StringComparison.Ordinal))
                return await FailAsync($"\"{email}\" không phải email.");
            if (await OwnerAccount.ResetAsync(db, provider.GetRequiredService<IDataProtectionProvider>(), email, DateTimeOffset.UtcNow) is not { } access)
                return await FailAsync($"Đã có chủ, nhưng không phải \"{email}\". Không đổi gì.");

            Console.WriteLine($"""
                Chỉ hiện một lần. Lưu lại rồi xóa màn hình này.
                Email: {email}
                Mật khẩu: {access.Password}
                Khóa xác thực: {access.TotpSecret}
                Thêm khóa này vào ứng dụng xác thực trên điện thoại (loại: theo thời gian), hoặc đổi dòng dưới thành mã QR:
                otpauth://totp/Bep%20Va%20Ly:{Uri.EscapeDataString(email)}?secret={access.TotpSecret}&issuer=Bep%20Va%20Ly
                """);
            if (access.Pin is not null)
                Console.WriteLine($"PIN bán hàng của Chủ: {access.Pin}");
            if (access.PairingCode is not null)
                WritePairingCode(OwnerAccount.FirstDevice, access.PairingCode);
        }
        else
            await db.Database.ExecuteSqlRawAsync(ReadSql("seed.sql"));
        return 0;
    }

    private static void WritePairingCode(string device, string code) =>
        Console.WriteLine($"Mã ghép {device}: {code} (dùng một lần, trong {Pairing.CodeLifetime.TotalMinutes} phút)");

    private static async Task<int> FailAsync(string message)
    {
        await Console.Error.WriteLineAsync(message);
        return 1;
    }

    public static string ReadSql(string name)
    {
        using var stream = typeof(DatabaseCommands).Assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"Thiếu file nhúng {name}");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
