using System.Security.Cryptography;
using BepVaLy.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

// Pin và PairingCode chỉ có khi vừa tạo quán
public record OwnerAccess(string Password, string TotpSecret, string? Pin, string? PairingCode);

// Lệnh "-- owner <email>", chạy trên server (TK-3)
public static class OwnerAccount
{
    public const string FirstDevice = "Quầy";

    // Database trống thì tạo quán, chủ và máy bán hàng đầu tiên. Có chủ rồi thì cấp lại mật khẩu và khóa xác thực,
    // phiên quản trị cũ hết hiệu lực. Trả null khi có chủ rồi mà email không khớp, để gõ nhầm không sinh ra chủ thứ hai
    public static async Task<OwnerAccess?> ResetAsync(AppDbContext db, IDataProtectionProvider protection, string email, DateTimeOffset now)
    {
        var password = RandomNumberGenerator.GetString(Pairing.Letters, 16);
        var secret = RandomNumberGenerator.GetBytes(20);
        string? pin = null, pairingCode = null;

        await using var transaction = await db.Database.BeginTransactionAsync();
        var owners = await db.Staff.IgnoreQueryFilters().Where(s => s.Role == "owner").ToListAsync();
        var owner = owners.SingleOrDefault(s => string.Equals(s.Email, email, StringComparison.OrdinalIgnoreCase));
        // Chủ của dữ liệu mẫu chưa có email
        if (owner is null && owners is [{ Email: null } only])
            owner = only;
        if (owner is null)
        {
            if (owners.Count > 0)
                return null;
            Guid tenantId = Guid.CreateVersion7(), storeId = Guid.CreateVersion7();
            await db.Database.ExecuteSqlAsync($"""
                insert into tenants (id, name) values ({tenantId}, 'Bếp & Ly');
                insert into stores (id, tenant_id, name) values ({storeId}, {tenantId}, 'Bếp & Ly');
                """);
            pin = RandomNumberGenerator.GetString("0123456789", 6);
            owner = new() { Id = Guid.CreateVersion7(), TenantId = tenantId, Name = "Chủ", Role = "owner", IsActive = true, PinHash = StaffSession.HashPin(pin) };
            var device = new Device { Id = Guid.CreateVersion7(), TenantId = tenantId, StoreId = storeId, Name = FirstDevice, Kind = "pos", CallLetter = "A" };
            db.AddRange(owner, device);
            await db.SaveChangesAsync();
            pairingCode = await Pairing.NewCodeAsync(db.Devices.IgnoreQueryFilters().Where(d => d.Id == device.Id), now);
        }

        owner.Email = email;
        owner.PasswordHash = StaffSession.Hasher.HashPassword(owner, password);
        owner.TotpSecret = AdminSession.TotpProtector(protection).Protect(secret);
        owner.TotpLastStep = null;
        owner.FailedPasswordAttempts = 0;
        owner.PasswordLockedUntil = null;
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return new(password, Totp.Base32(secret), pin, pairingCode);
    }
}
