using BepVaLy.Api.Identity;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Data;

// Lệnh chạy bằng tài khoản quản trị database rồi thoát: "-- migrate", "-- seed" và "-- pair <tên máy>"
public static class DatabaseCommands
{
    public static async Task<int> RunAsync(string[] args, string connectionString, IHostEnvironment environment)
    {
        var command = args[0];
        if (command == "seed" && !environment.IsDevelopment())
        {
            await Console.Error.WriteLineAsync("seed chỉ chạy ở môi trường Development, không ghi gì.");
            return 1;
        }

        var options = new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connectionString).Options;
        await using var db = new AppDbContext(options, new());
        if (command == "migrate")
            await db.Database.MigrateAsync();
        else if (command == "pair")
        {
            if (await Pairing.NewCodeAsync(db, args[1], DateTimeOffset.UtcNow) is not { } code)
            {
                await Console.Error.WriteLineAsync($"Không có đúng một máy tên \"{args[1]}\" còn dùng.");
                return 1;
            }
            Console.WriteLine($"Mã ghép {args[1]}: {code} (dùng một lần, trong {Pairing.CodeLifetime.TotalMinutes} phút)");
        }
        else
            await db.Database.ExecuteSqlRawAsync(ReadSql("seed.sql"));
        return 0;
    }

    public static string ReadSql(string name)
    {
        using var stream = typeof(DatabaseCommands).Assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"Thiếu file nhúng {name}");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
