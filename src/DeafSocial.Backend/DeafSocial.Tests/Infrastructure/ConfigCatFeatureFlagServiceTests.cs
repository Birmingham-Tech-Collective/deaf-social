using ConfigCat.Client;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Infrastructure.FeatureFlags;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Infrastructure;

public class ConfigCatFeatureFlagServiceTests
{
    private readonly Mock<IConfigCatClient> _configCat = new();
    private readonly Mock<ICacheService> _cache = new();
    private readonly FeatureFlagOptions _options = new();

    public ConfigCatFeatureFlagServiceTests()
    {
        // Cache is a pass-through: invoke the factory directly so we exercise the real logic.
        _cache
            .Setup(c => c.GetOrCreateAsync(
                It.IsAny<string>(),
                It.IsAny<Func<CancellationToken, ValueTask<Dictionary<string, bool>>>>()))
            .Returns<string, Func<CancellationToken, ValueTask<Dictionary<string, bool>>>>(
                (_, factory) => factory(CancellationToken.None).AsTask());
    }

    private ConfigCatFeatureFlagService CreateSut()
        => new(_configCat.Object, _cache.Object, Options.Create(_options),
            NullLogger<ConfigCatFeatureFlagService>.Instance);

    private void SetupConfigCatValues(IReadOnlyDictionary<string, object?> values)
        => _configCat
            .Setup(c => c.GetAllValuesAsync(It.IsAny<ConfigCat.Client.User?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(values);

    // Regression: the frontend reads CanSendUpdates via the bulk /me/feature-flags path.
    // Before this fix the bulk path ignored LocalFallbackFlags, so a flag not yet created in
    // ConfigCat was absent from the response and the "Post update" UI was hidden even though the
    // backend's single-flag guard treated it as enabled. The bulk path must seed from fallbacks.
    [Fact]
    public async Task GetAllFeaturesAsync_WhenConfigCatLacksFlag_SurfacesLocalFallbackDefault()
    {
        SetupConfigCatValues(new Dictionary<string, object?>());

        var flags = await CreateSut().GetAllFeaturesAsync(Guid.NewGuid());

        flags.ShouldContainKey("CanSendUpdates");
        flags["CanSendUpdates"].ShouldBeTrue();
    }

    [Fact]
    public async Task GetAllFeaturesAsync_WhenConfigCatHasFlag_OverridesFallback()
    {
        SetupConfigCatValues(new Dictionary<string, object?> { ["CanSendUpdates"] = false });

        var flags = await CreateSut().GetAllFeaturesAsync(Guid.NewGuid());

        flags["CanSendUpdates"].ShouldBeFalse();
    }

    [Fact]
    public async Task GetAllFeaturesAsync_WhenConfigCatThrows_ReturnsLocalFallbackFlags()
    {
        _configCat
            .Setup(c => c.GetAllValuesAsync(It.IsAny<ConfigCat.Client.User?>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("ConfigCat unavailable"));

        var flags = await CreateSut().GetAllFeaturesAsync(Guid.NewGuid());

        flags["CanSendUpdates"].ShouldBeTrue();
        flags["ApplicationAccess"].ShouldBeTrue();
        flags["CreateEvent"].ShouldBeTrue();
    }
}
