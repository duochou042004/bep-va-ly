using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace BepVaLy.Api.Tests;

public class HealthTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task HealthReturnsTimeReadFromPostgres()
    {
        var response = await factory.CreateClient().GetFromJsonAsync<HealthResponse>(
            "/api/health", TestContext.Current.CancellationToken);

        Assert.NotNull(response);
        Assert.Equal(DateTimeOffset.UtcNow, response.DatabaseTime, TimeSpan.FromMinutes(1));
    }
}
