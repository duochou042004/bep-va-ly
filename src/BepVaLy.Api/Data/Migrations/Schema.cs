using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace BepVaLy.Api.Data.Migrations;

// Migration là SQL viết tay, EF Core chỉ chạy và ghi nhận (QD-41)
[DbContext(typeof(AppDbContext))]
[Migration("0001_schema")]
public class Schema : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(DatabaseCommands.ReadSql("0001_schema.sql"));
        // EF Core tạo bảng này trước, nên lệnh cấp quyền cho mọi bảng dính cả nó
        migrationBuilder.Sql("""revoke all on "__EFMigrationsHistory" from bvl_app""");
    }
}
