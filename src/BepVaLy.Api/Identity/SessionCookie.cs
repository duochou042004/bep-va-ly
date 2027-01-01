using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.DataProtection;

namespace BepVaLy.Api.Identity;

// Phiên nằm trọn trong cookie mã hóa (QD-48), kèm dấu của PIN hay mật khẩu lúc đăng nhập, nên đổi là phiên cũ hết hiệu lực
public static class SessionCookie
{
    public static string Issue(ITimeLimitedDataProtector protector, Guid staffId, string secretHash, TimeSpan lifetime) =>
        protector.Protect($"{staffId}:{Stamp(secretHash)}", lifetime);

    // Null khi không có, hết hạn, bịa, hoặc theo kiểu cũ chưa có dấu
    public static (Guid StaffId, string Stamp)? Read(ITimeLimitedDataProtector protector, string? cookie)
    {
        if (cookie is null)
            return null;
        try
        {
            return protector.Unprotect(cookie).Split(':') is [var id, var stamp] ? (Guid.Parse(id), stamp) : null;
        }
        catch (CryptographicException)
        {
            return null;
        }
    }

    public static string Stamp(string secretHash) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(secretHash)));
}
