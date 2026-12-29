using System.Text.Json;

namespace BepVaLy.Api;

public static class ApiError
{
    // Lỗi nào cũng có "code", danh sách ở docs/du-lieu-api.md. "extra" là dữ liệu kèm theo
    public static IResult Problem(int status, string code, params (string Key, object? Value)[] extra) =>
        Results.Problem(statusCode: status, extensions:
            new Dictionary<string, object?>(extra.Select(e => KeyValuePair.Create(e.Key, e.Value))) { ["code"] = code });

    public static IResult Invalid(string field, string message) =>
        Problem(StatusCodes.Status400BadRequest, "VALIDATION_FAILED", ("errors", Errors(field, message)));

    // Lỗi do ASP.NET Core tự trả: JSON không đọc được, và luật ghi bằng thuộc tính trên trường
    public static void Customize(ProblemDetailsContext context)
    {
        if (context.ProblemDetails.Status != StatusCodes.Status400BadRequest)
            return;
        var extensions = context.ProblemDetails.Extensions;
        extensions.TryAdd("code", "VALIDATION_FAILED");
        if (context.Exception is { } error)
            extensions.TryAdd("errors", Errors((error.InnerException as JsonException)?.Path ?? "$", "Thiếu trường hoặc sai kiểu"));
    }

    private static Dictionary<string, string[]> Errors(string field, string message) => new() { [field] = [message] };
}
