using System.ComponentModel.DataAnnotations;
using MediaBrowser.Model.Plugins;
using Jellyfin.Plugin.JellyBridge.Utils;
using Jellyfin.Plugin.JellyBridge.BridgeModels;
using static Jellyfin.Plugin.JellyBridge.BridgeModels.BridgeConfiguration;

namespace Jellyfin.Plugin.JellyBridge.Configuration;

/// <summary>
/// Plugin configuration.
/// </summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>
    /// Dictionary containing default values for all configuration properties.
    /// </summary>
    public static readonly Dictionary<string, object> DefaultValues = new()
    {
        // General
        { nameof(JellyseerrUrl), "http://localhost:5055" },
        { nameof(ApiKey), string.Empty },
        { nameof(LibraryDirectory), "/data/JellyBridge" },
        { nameof(IsEnabled), false },
        { nameof(EnableInMainMenu), true },
        { nameof(SyncIntervalHours), 24.0 },
        { nameof(EnableStartupSync), false },
        { nameof(StartupDelaySeconds), 30 },

        // Discover / Sync Settings
        { nameof(Region), "US" },
        { nameof(NetworkMap), new List<JellyseerrNetwork>
            { // Network Names and IDs in comments
                new JellyseerrNetwork { Country = "US", Name = "Netflix", Id = 8, DisplayPriority = 4 }, // Netflix: 213
                new JellyseerrNetwork { Country = "US", Name = "Disney Plus", Id = 337, DisplayPriority = 1 }, // Disney+: 2739
                new JellyseerrNetwork { Country = "US", Name = "Amazon Prime Video", Id = 9, DisplayPriority = 3 }, // Prime Video: 1024
                new JellyseerrNetwork { Country = "US", Name = "Apple TV+", Id = 350, DisplayPriority = 8 }, // Apple TV+: 2552
                new JellyseerrNetwork { Country = "US", Name = "Hulu", Id = 15, DisplayPriority = 7 }, // Hulu: 453
                new JellyseerrNetwork { Country = "US", Name = "HBO Max", Id = 1899, DisplayPriority = 27 }, // HBO: 49
                new JellyseerrNetwork { Country = "US", Name = "Discovery +", Id = 520, DisplayPriority = 163 }, // Discovery+: 4353
                new JellyseerrNetwork { Country = "US", Name = "ABC", Id = 148, DisplayPriority = 255 }, // ABC: 2
                new JellyseerrNetwork { Country = "US", Name = "FOX", Id = 328, DisplayPriority = 97 }, // FOX: 19
                new JellyseerrNetwork { Country = "US", Name = "Cinemax Amazon Channel", Id = 289, DisplayPriority = 72 }, // Cinemax: 359
                new JellyseerrNetwork { Country = "US", Name = "AMC", Id = 80, DisplayPriority = 47 }, // AMC: 174
                new JellyseerrNetwork { Country = "US", Name = "Paramount+ with Showtime", Id = 1770, DisplayPriority = 19 }, // Showtime: 67
                new JellyseerrNetwork { Country = "US", Name = "Starz", Id = 43, DisplayPriority = 40 }, // Starz: 318
                new JellyseerrNetwork { Country = "US", Name = "The CW", Id = 83, DisplayPriority = 35 }, // The CW: 71
                new JellyseerrNetwork { Country = "US", Name = "NBC", Id = 79, DisplayPriority = 51 }, // NBC: 6    
                //new JellyseerrNetwork { Name = "CBS", Id = 16 }, // Not available on show providers
                new JellyseerrNetwork { Country = "US", Name = "Paramount Plus", Id = 531, DisplayPriority = 6 }, // Paramount+: 4330
                new JellyseerrNetwork { Country = "GB", Name = "BBC iPlayer", Id = 38, DisplayPriority = 12 }, // BBC One: 4
                new JellyseerrNetwork { Country = "US", Name = "Cartoon Network Amazon Channel", Id = 2329, DisplayPriority = 240 }, // Cartoon Network: 56
                new JellyseerrNetwork { Country = "US", Name = "Adult Swim", Id = 318, DisplayPriority = 95 }, // Adult Swim: 80
                //new JellyseerrNetwork { Name = "Nickelodeon", Id = 13 }, // Not available on show providers
                new JellyseerrNetwork { Country = "US", Name = "Peacock Premium Plus", Id = 387, DisplayPriority = 219 }, // Peacock: 3353
            }
        },
        { nameof(MaxDiscoverPages), 1 },
        { nameof(MaxRetentionDays), 30 },
        { nameof(MinimumRating), 0.0 },
        { nameof(MinimumVotes), 30 },

        // Library Settings
        { nameof(LibrariesMigrationVersion), 0 },
        { nameof(ShowLibrariesMigrationNotice), false },
        { nameof(ManageJellyBridgeLibrary), true },
        { nameof(ExcludeFromMainLibraries), true },
        { nameof(ResponsiveFavoriteRequests), true },
        { nameof(RemoveRequestedFromFavorites), false },
        { nameof(UserPermissionRequest4k), true },
        { nameof(RespectUserPermissions), false },
        { nameof(RequestFirstSeason), false },
        { nameof(UseMixedMediaLibrary), true },
        // The libraries migration (task 4) reads these three when converting the old layout
#pragma warning disable CS0618
        { nameof(UseNetworkFolders), false },
#pragma warning restore CS0618
        { nameof(EnableSearchResults), false },
        { nameof(UseSeasonPlaceholders), false },
        { nameof(UseTrendingLibrary), false },
        { nameof(TrendingDirectory), string.Empty },
        { nameof(TrendingPages), 3 },
#pragma warning disable CS0618
        { nameof(AddDuplicateContent), true },
        { nameof(NetworkFolderPrefix), string.Empty },
#pragma warning restore CS0618

        // Customize Promo Videos
        { nameof(CustomMoviesPromo), string.Empty },
        { nameof(DefaultMoviesPromo), true },
        { nameof(CustomSeriesPromo), string.Empty },
        { nameof(DefaultSeriesPromo), true },
        { nameof(UseTitlePromos), false },
        { nameof(PromoVideoDurationSeconds), 10 },
        { nameof(JellyBridgeTempDirectory), Path.Combine(Path.GetTempPath(), "JellyBridge") },

        // Sort Discover Content
        { nameof(EnableAutomatedSortTask), false },
        { nameof(SortTaskIntervalHours), 5.0 },
        { nameof(SortOrder), SortOrderOptions.Random },
        { nameof(MarkMediaPlayed), false },
        { nameof(EnableSortLibraryRefresh), false },

        // Advanced Settings
        { nameof(TaskTimeoutMinutes), 10 },
        { nameof(RequestTimeout), 60 },
        { nameof(RetryAttempts), 3 },
        { nameof(EnableDebugLogging), false },
        { nameof(EnableTraceLogging), false },
    };

    // ===== General =====
    /// <summary>
    /// Gets or sets the Jellyseerr base URL.
    /// </summary>
    [Required]
    public string JellyseerrUrl { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the Jellyseerr API key.
    /// </summary>
    [Required]
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>
    /// Mask for API Key to avoid sending real data to front-end.
    /// </summary>
    [Required]
    public static readonly string ApiKeyMask = "*********************-****-****-****-************";

    // ===== Library Settings =====
    /// <summary>
    /// Gets or sets the library directory. Every Discover library lives in a subfolder of it.
    /// </summary>
    [Required]
    public string LibraryDirectory { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the Discover libraries, each one a subfolder of <see cref="LibraryDirectory"/> and a Jellyfin
    /// library. Empty until the startup migration turns the previous single-library settings into a first library.
    /// </summary>
    public List<DiscoverLibraryConfig> DiscoverLibraries { get; set; } = new();

    /// <summary>
    /// Gets or sets the version of the Discover libraries migration that has run (0 = old layout, 1 = migrated).
    /// </summary>
    public int? LibrariesMigrationVersion { get; set; }

    /// <summary>
    /// Gets or sets whether the settings page shows the one-time notice about the changes the migration made.
    /// </summary>
    public bool? ShowLibrariesMigrationNotice { get; set; }

    /// <summary>
    /// Gets or sets the outstanding Discover libraries migration issues: one human-readable line per Jellyfin
    /// library repoint that failed during the migration (the library still points at the old folder and needs
    /// the new path added by hand). Empty after a clean migration; listed by the settings-page banner.
    /// </summary>
    public List<string> LibrariesMigrationIssues { get; set; } = new();

    /// <summary>
    /// Gets or sets whether the plugin is enabled.
    /// </summary>
    public bool? IsEnabled { get; set; }

    /// <summary>
    /// Gets or sets whether the plugin is displayedW in the main menu.
    /// </summary>
    public bool? EnableInMainMenu { get; set; }

    /// <summary>
    /// Gets or sets the sync interval in hours.
    /// </summary>
    public double? SyncIntervalHours { get; set; }

    /// <summary>
    /// Gets or sets whether to auto-sync on startup.
    /// </summary>
    public bool? EnableStartupSync { get; set; }

    /// <summary>
    /// Gets or sets the delay in seconds before running the auto-sync on startup task.
    /// </summary>
    public int? StartupDelaySeconds { get; set; }

    /// <summary>
    /// Gets or sets the timeout in minutes for plugin tasks before cancelling.
    /// </summary>
    public int? TaskTimeoutMinutes { get; set; }

    // ===== Discover / Sync Settings =====
    /// <summary>
    /// Gets or sets the watch network region (ISO 3166-1 country code).
    /// </summary>
    public string Region { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the mapping of network IDs to their names (populated after API communication).
    /// Nullable to distinguish between "no value saved yet" and an empty list.
    /// </summary>
    public List<JellyseerrNetwork>? NetworkMap { get; set; }

    /// <summary>
    /// Gets or sets the maximum number of pages to fetch from discover endpoint for each network during sync (0 = unlimited).
    /// This applies to both movies and TV shows discovery.
    /// </summary>
    public int? MaxDiscoverPages { get; set; }

    /// <summary>
    /// Gets or sets the maximum number of days to retain items in the collection before cleanup.
    /// Items older than this will be removed during sync operations.
    /// </summary>
    public int? MaxRetentionDays { get; set; }

    /// <summary>
    /// Gets or sets the minimum TMDB rating (0-10) for titles imported into the Discover library (0 = no rating filter).
    /// </summary>
    public double? MinimumRating { get; set; }

    /// <summary>
    /// Gets or sets the minimum number of TMDB votes a title needs, used together with <see cref="MinimumRating"/>,
    /// so a few early votes can't carry a title over the rating.
    /// </summary>
    public int? MinimumVotes { get; set; }

    /// <summary>
    /// Gets or sets whether to manage libraries with JellyBridge.
    /// </summary>
    public bool? ManageJellyBridgeLibrary { get; set; }

    /// <summary>
    /// Gets or sets whether to exclude placeholder shows from main libraries.
    /// </summary>
    public bool? ExcludeFromMainLibraries { get; set; }

    /// <summary>
    /// Enables responsive favorite requests.
    /// </summary>
    public bool? ResponsiveFavoriteRequests { get; set; }

    /// <summary>
    /// When enabled, remove items from all users' favorites after creating a request in Jellyseerr.
    /// </summary>
    public bool? RemoveRequestedFromFavorites { get; set; }

    /// <summary>
    /// When enabled, requests will use the 4k permissions of the user, rather than requesting the default non-4k content.
    /// </summary>
    public bool? UserPermissionRequest4k { get; set; }

    /// <summary>
    /// Gets or sets whether requests are sent as the Jellyseerr user so Jellyseerr
    /// enforces that user's permissions, quota, and approval rules.
    /// </summary>
    public bool? RespectUserPermissions { get; set; }

    /// <summary>
    /// When enabled, requests will only be made for the first season of a show.
    /// </summary>
    public bool? RequestFirstSeason { get; set; }

    /// <summary>
    /// Gets or sets whether to use media type folders for movies and series.
    /// </summary>
    public bool? UseMixedMediaLibrary { get; set; }

    /// <summary>
    /// Gets or sets whether to use network folders for streaming services.
    /// </summary>
    [Obsolete("Read only by the libraries migration")]
    public bool? UseNetworkFolders { get; set; }

    /// <summary>
    /// Gets or sets whether Jellyseerr titles that are in no library show up in Jellyfin's search.
    /// </summary>
    public bool? EnableSearchResults { get; set; }

    /// <summary>
    /// Gets or sets whether to create a placeholder for each requestable season of a show.
    /// </summary>
    public bool? UseSeasonPlaceholders { get; set; }

    /// <summary>
    /// Gets or sets whether to keep a separate Trending library with Jellyseerr's trending titles.
    /// </summary>
    public bool? UseTrendingLibrary { get; set; }

    /// <summary>
    /// Gets or sets the folder of the Trending library; empty means "&lt;Library Directory&gt; Trending".
    /// </summary>
    public string TrendingDirectory { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets how many pages of Jellyseerr's trending list (about 20 titles each) the Trending library gets.
    /// </summary>
    public int? TrendingPages { get; set; }

    /// <summary>
    /// Gets or sets whether to duplicate discover content for JellyBridge libraries, allowing duplicate content from different networks as long as content is unique within each library.
    /// </summary>
    [Obsolete("Read only by the libraries migration")]
    public bool? AddDuplicateContent { get; set; }

    /// <summary>
    /// Gets or sets the prefix for streaming service libraries.
    /// </summary>
    [Obsolete("Read only by the libraries migration")]
    public string NetworkFolderPrefix { get; set; } = string.Empty;

    // ===== Customize Promo Videos =====
    /// <summary>
    /// Gets or sets the file name of the custom movie promo image (stored in plugin data folder).
    /// Empty string means use the built-in asset.
    /// </summary>
    public string CustomMoviesPromo { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets whether to use the default movie promo image (built-in asset).
    /// </summary>
    public bool? DefaultMoviesPromo { get; set; }

    /// <summary>
    /// Gets or sets the file name of the custom show promo image (stored in plugin data folder).
    /// Empty string means use the built-in asset.
    /// </summary>
    public string CustomSeriesPromo { get; set; } = string.Empty;
    
    /// <summary>
    /// Gets or sets whether to use the default show promo image (built-in asset).
    /// </summary>
    public bool? DefaultSeriesPromo { get; set; }

    /// <summary>
    /// Gets or sets whether to make each promo video from the title's own backdrop and logo.
    /// </summary>
    public bool? UseTitlePromos { get; set; }

    /// <summary>
    /// Gets or sets the default duration (in seconds) for generated placeholder videos.
    /// </summary>
    public int? PromoVideoDurationSeconds { get; set; }

    /// <summary>
    /// Gets or sets the temporary folder path for generating placeholder videos.
    /// If empty, the system temp folder will be used.
    /// </summary>
    public string JellyBridgeTempDirectory { get; set; } = string.Empty;

    // ===== Sort Discover Content =====
    /// <summary>
    /// Gets or sets whether to enable the automated task to sort discover content.
    /// </summary>
    public bool? EnableAutomatedSortTask { get; set; }

    /// <summary>
    /// Gets or sets the interval in hours for the sort task.
    /// </summary>
    public double? SortTaskIntervalHours { get; set; }

    /// <summary>
    /// Gets or sets the sort order algorithm to use for discover library content.
    /// </summary>
    public SortOrderOptions? SortOrder { get; set; }

    /// <summary>
    /// Gets or sets whether to mark media as played (changes badges to checkmark).
    /// For shows: changes the "1" unplayed count badge to a checkmark badge.
    /// For movies: changes from no badge to a checkmark badge.
    /// </summary>
    public bool? MarkMediaPlayed { get; set; }

    /// <summary>
    /// Gets or sets whether to enable the automated task to refresh the sort library.
    /// </summary>
    public bool? EnableSortLibraryRefresh { get; set; }

    // ===== Advanced Settings =====
    /// <summary>
    /// Gets or sets the request timeout in seconds.
    /// </summary>
    public int? RequestTimeout { get; set; }

    /// <summary>
    /// Gets or sets the number of retry attempts.
    /// </summary>
    public int? RetryAttempts { get; set; }

    /// <summary>
    /// Gets or sets whether to enable debug logging.
    /// </summary>
    public bool? EnableDebugLogging { get; set; }

    /// <summary>
    /// Gets or sets whether to enable trace logging.
    /// </summary>
    public bool? EnableTraceLogging { get; set; }

    // ===== Internal =====
    /// <summary>
    /// Gets or sets whether the plugin has run for the first time (determines if full library refresh is needed).
    /// </summary>
    // public bool? RanFirstTime { get; set; }

    /// <summary>
    /// Gets or sets the timestamp when scheduled task triggers were last updated due to config change.
    /// Used to calculate next run time when triggers are reloaded.
    /// </summary>
    public DateTimeOffset? ScheduledTaskTimestamp { get; set; }

    /// <summary>
    /// Returns a JSON representation of the configuration with API key masked.
    /// </summary>
    public override string ToString()
    {
        var properties = GetType().GetProperties()
            .ToDictionary(p => p.Name, p => p.GetValue(this));
        
        // Mask the API key
        if (properties.ContainsKey(nameof(ApiKey)))
        {
            properties[nameof(ApiKey)] = string.IsNullOrEmpty(ApiKey) ? "[EMPTY]" : "[SET]";
        }
        
        return JellyBridgeJsonSerializer.Serialize(properties);
    }
}
