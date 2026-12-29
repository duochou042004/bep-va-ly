using System.Net.Http.Json;
using Xunit;

namespace BepVaLy.Api.Tests;

public class HealthTests(ApiFixture api)
{
    [Fact]
    public async Task HealthReturnsTimeReadFromPostgres()
    {
        var response = await api.CreateClient().GetFromJsonAsync<HealthResponse>(
            "/api/health", TestContext.Current.CancellationToken);

        Assert.NotNull(response);
        Assert.Equal(DateTimeOffset.UtcNow, response.DatabaseTime, TimeSpan.FromMinutes(1));
    }
}
