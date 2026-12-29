namespace BepVaLy.Api;

public static class ApiError
{
    // Lỗi nào cũng có "code", danh sách ở docs/du-lieu-api.md
    public static IResult Problem(int status, string code) =>
        Results.Problem(statusCode: status, extensions: new Dictionary<string, object?> { ["code"] = code });
}
