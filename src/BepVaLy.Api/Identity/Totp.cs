using System.Buffers.Binary;
using System.Security.Cryptography;

namespace BepVaLy.Api.Identity;

// Mã xác thực sáu số theo RFC 6238: HMAC-SHA1, mỗi mã 30 giây, là kiểu mọi ứng dụng xác thực đều đọc được
public static class Totp
{
    public static long StepAt(DateTimeOffset time) => time.ToUnixTimeSeconds() / 30;

    public static string Code(byte[] secret, long step)
    {
        Span<byte> counter = stackalloc byte[8];
        BinaryPrimitives.WriteInt64BigEndian(counter, step);
#pragma warning disable CA5350 // RFC 6238 và ứng dụng xác thực đòi SHA-1. Điểm yếu đã biết của SHA-1 không áp dụng cho HMAC
        var mac = HMACSHA1.HashData(secret, counter);
#pragma warning restore CA5350
        var number = BinaryPrimitives.ReadInt32BigEndian(mac.AsSpan(mac[^1] & 0xF)) & int.MaxValue;
        return $"{number % 1_000_000:D6}";
    }

    // Bước thời gian khớp với mã, lệch tối đa một bước vì đồng hồ điện thoại. Bước đã dùng rồi thì không khớp nữa
    public static long? Match(byte[] secret, string code, DateTimeOffset now, long? lastStep)
    {
        for (var step = StepAt(now) - 1; step <= StepAt(now) + 1; step++)
            if (step > (lastStep ?? 0) && Code(secret, step) == code)
                return step;
        return null;
    }

    // Base32 để gõ vào ứng dụng xác thực. Độ dài phải chia hết cho 5 byte
    public static string Base32(byte[] secret) => string.Concat(secret.Chunk(5).SelectMany(chunk =>
    {
        var bits = chunk.Aggregate(0L, (all, b) => all << 8 | b);
        return Enumerable.Range(0, 8).Select(i => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[(int)(bits >> (35 - 5 * i) & 31)]);
    }));
}
