using System.Runtime.CompilerServices;
using System.Text.Json;
using Xunit;

namespace BepVaLy.Api.Tests;

public class OpenApiTests(ApiFixture api)
{
    private static readonly JsonSerializerOptions Indented = new(JsonSerializerOptions.Web) { WriteIndented = true };

    // Trang web sinh client từ file này. API đổi mà file chưa đổi thì test ghi lại file rồi báo hỏng
    [Fact]
    public async Task CommittedDocumentMatchesApi()
    {
        var file = Path.Combine(Path.GetDirectoryName(ThisFile())!, "../../apps/web/openapi.json");
        var json = await api.CreateClient().GetStringAsync("/openapi/v1.json", TestContext.Current.CancellationToken);
        var document = System.Text.Json.Nodes.JsonNode.Parse(json)!.AsObject();
        document.Remove("servers"); // địa chỉ của lần chạy này
        var current = document.ToJsonString(Indented) + "\n";

        var committed = File.Exists(file) ? await File.ReadAllTextAsync(file, TestContext.Current.CancellationToken) : "";
        if (committed != current)
            await File.WriteAllTextAsync(file, current, TestContext.Current.CancellationToken);

        Assert.True(committed == current, "apps/web/openapi.json đã cũ, vừa được ghi lại. Commit file mới rồi chạy lại");
    }

    private static string ThisFile([CallerFilePath] string path = "") => path;
}
