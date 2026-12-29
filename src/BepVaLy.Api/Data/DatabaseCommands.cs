using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Data;

// Lệnh chạy bằng tài khoản quản trị database rồi thoát: "-- migrate" và "-- seed"
public static class DatabaseCommands
{
    public static async Task<int> RunAsync(string command, string connectionString, IHostEnvironment environment)
    {
        if (command == "seed" && !environment.IsDevelopment())
        {
            await Console.Error.WriteLineAsync("seed chỉ chạy ở môi trường Development, không ghi gì.");
            return 1;
        }

        var options = new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connectionString).Options;
        await using var db = new AppDbContext(options, new());
        if (command == "migrate")
            await db.Database.MigrateAsync();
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
