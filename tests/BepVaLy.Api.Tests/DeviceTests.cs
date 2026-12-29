using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace BepVaLy.Api.Tests;

public class DeviceTests(ApiFixture api)
{
    // Theo chuyển hướng thì "/" cũng trả 404, che mất lỗi
    private static readonly WebApplicationFactoryClientOptions NoRedirect = new() { AllowAutoRedirect = false };

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(null)]
    [InlineData("la")]
    [InlineData("test-revoked")]
    public async Task UnregisteredDeviceIsRejected(string? token)
    {
        var client = token is null ? api.CreateClient() : api.CreateDeviceClient(token);

        var response = await client.GetAsync("/api/menu", Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
        Assert.Equal("DEVICE_NOT_REGISTERED", problem.GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("dev-pos-a")]
    [InlineData("dev-pos-b")]
    [InlineData("dev-kds")]
    [InlineData("dev-display")]
    public async Task DevLinkSetsDeviceCookie(string token)
    {
        var client = api.CreateClient(NoRedirect);

        var response = await client.GetAsync($"/api/dev/devices/{token}", Ct);

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/", response.Headers.Location?.OriginalString);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie")).Split("; ");
        Assert.Equal($"bvl_device={token}", cookie[0]);
        Assert.Contains("httponly", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.DoesNotContain("secure", cookie);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/menu", Ct)).StatusCode);
    }

    [Theory]
    [InlineData("la")]
    [InlineData("test-revoked")]
    public async Task DevLinkRejectsUnknownDevice(string token)
    {
        var response = await api.CreateClient(NoRedirect).GetAsync($"/api/dev/devices/{token}", Ct);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task DevLinkDoesNotExistInProduction()
    {
        await using var production = api.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));

        var response = await production.CreateClient(NoRedirect).GetAsync("/api/dev/devices/dev-pos-a", Ct);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }
}
