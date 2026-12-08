using Jellyfin.Plugin.JellyBridge.BridgeModels;
using Jellyfin.Plugin.JellyBridge.JellyseerrModel;
using Jellyfin.Plugin.JellyBridge.Utils;
using Jellyfin.Plugin.JellyBridge.Configuration;
using Microsoft.Extensions.Logging;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace Jellyfin.Plugin.JellyBridge.Services;

/// <summary>
/// Service for cleaning up JellyBridge metadata and folders.
/// </summary>
public class CleanupService
{
    private readonly DebugLogger<CleanupService> _logger;
    private readonly MetadataService _metadataService;
    private readonly DiscoverService _discoverService;
    private readonly BridgeService _bridgeService;

    public CleanupService(ILogger<CleanupService> logger, MetadataService metadataService, DiscoverService discoverService, BridgeService bridgeService)
    {
        _logger = new DebugLogger<CleanupService>(logger);
        _metadataService = metadataService;
        _discoverService = discoverService;
        _bridgeService = bridgeService;
    }

    /// <summary>
    /// Cleans up metadata by removing items older than the specified number of days.
    /// Also deletes JellyBridge folders that do not contain a metadata.json file.
    /// Note: Items with invalid NetworkIds should be filtered and ignored in DiscoverService, not deleted here.
    /// </summary>
    public async Task<CleanupResult> CleanupMetadataAsync()
    {
        if (LibraryMigrationService.IsMigrationInProgress())
        {
            _logger.LogWarning("Refusing the cleanup: JellyBridge library migration in progress.");
            return new CleanupResult { Success = false, Message = "Library migration in progress" };
        }

        var perLibrary = await Utils.LibraryLoop.ForEachLibraryAsync(
            _logger, "cleanup", _ => CleanupFolderMetadataAsync(),
            (library, ex) => new CleanupResult { Success = false, Message = $"{library.Name} failed: {ex.Message}" },
            includeSearchLibrary: true);

        var result = new CleanupResult { Success = true };
        if (perLibrary.Count == 0)
        {
            result.Success = false;
            result.Message = "No enabled Discover libraries";
            return result;
        }

        foreach (var (library, libraryResult) in perLibrary)
        {
            result.Success &= libraryResult.Success;
            result.ItemsProcessed.AddRange(libraryResult.ItemsProcessed);
            result.ItemsDeleted.AddRange(libraryResult.ItemsDeleted);
            result.ItemsCreated.AddRange(libraryResult.ItemsCreated);
            result.MoviesCleaned += libraryResult.MoviesCleaned;
            result.ShowsCleaned += libraryResult.ShowsCleaned;
            if (libraryResult.Refresh != null)
            {
                result.Refresh ??= new RefreshPlan();
                result.Refresh.CreateRefresh |= libraryResult.Refresh.CreateRefresh;
                result.Refresh.RemoveRefresh |= libraryResult.Refresh.RemoveRefresh;
                result.Refresh.RefreshImages |= libraryResult.Refresh.RefreshImages;
            }
        }

        return result;
    }

    /// <summary>
    /// Runs the current library's cleanup once with the retention cut-off pinned to <paramref name="syncStart"/>
    /// instead of the retention days (decision 9: the library's List changed, so titles the sync did not
    /// (re)fetch go right away, not after the retention days). Search-added titles are exempt. The caller holds
    /// the sync lock and has entered the library's scope.
    /// </summary>
    /// <param name="syncStart">When the sync that detected the list change started.</param>
    /// <returns>The cleanup result for this library's folder.</returns>
    public Task<CleanupResult> CleanupListChangeAsync(DateTimeOffset syncStart)
    {
        return CleanupFolderMetadataAsync(syncStart);
    }

    /// <summary>
    /// Cleanup of one library's folder, which the caller has scoped with LibraryLoop / LibraryScope.Enter.
    /// </summary>
    /// <param name="listChangeCutoff">When set (the list-change pass), titles older than this go regardless
    /// of the retention days; search-added titles are exempt. Null is the normal retention-based cleanup.</param>
    private async Task<CleanupResult> CleanupFolderMetadataAsync(DateTimeOffset? listChangeCutoff = null)
    {
        var result = new CleanupResult();
        var maxRetentionDays = Plugin.GetConfigOrDefault<int>(nameof(PluginConfiguration.MaxRetentionDays));
        var cutoffDate = DateTime.Now.AddDays(-maxRetentionDays);

        try
        {
            // Read all bridge folder metadata
            var (movies, shows) = await _metadataService.ReadMetadataAsync();
            
            _logger.LogDebug("Found {MovieCount} movies and {ShowCount} shows to check for cleanup", 
                movies.Count, shows.Count);

            // Combine movies and shows into a single list, then process together
            var allItems = new List<IJellyseerrItem>();
            allItems.AddRange(movies.Cast<IJellyseerrItem>());
            allItems.AddRange(shows.Cast<IJellyseerrItem>());

            // Process all items together - only delete items that are older than retention days
            var deletedItems = DeleteExpiredMedia(allItems, listChangeCutoff);
            result.ItemsDeleted.AddRange(deletedItems);
            result.ItemsProcessed.AddRange(allItems);

            // Process folders with .nfo files and delete those without metadata.json
            var (processedMovies, processedShows, deletedMovies, deletedShows) = await FindMissingMetadataFolders();
            result.MoviesCleaned = deletedMovies.Count;
            result.ShowsCleaned = deletedShows.Count;

            _logger.LogDebug("Processed {ProcessedCount} folders with .nfo files, deleted {DeletedCount} folders without metadata.json", 
                processedMovies.Count + processedShows.Count, deletedMovies.Count + deletedShows.Count);

            // Run placeholder video creation and collect created items (skip the folders deleted above)
            var processedPlaceholders = await CreateMissingPlaceholderVideosAsync(allItems.Except(deletedItems).ToList());
            result.ItemsCreated.AddRange(processedPlaceholders);

            // Titles the sync no longer fetches keep their placeholder until retention; keep their promo current meanwhile
            var remainingItems = allItems.Except(deletedItems).ToList();
            var redrawnPromos = await _discoverService.RedrawStalePromosAsync(_bridgeService.FilterAlreadyIgnoredItems(remainingItems));
            if (redrawnPromos > 0)
            {
                _logger.LogDebug("Redrew {Count} placeholders with the current title promo", redrawnPromos);
            }

            // Determine refresh plan
            var hasDeletedItems = result.ItemsDeleted.Count > 0 || result.ItemsCleaned > 0;
            var hasCreatedItems = result.ItemsCreated.Count > 0;
            if (hasDeletedItems || hasCreatedItems)
            {
                result.Refresh = new RefreshPlan
                {
                    CreateRefresh = hasCreatedItems,
                    RemoveRefresh = hasDeletedItems,
                    RefreshImages = false
                };
                _logger.LogDebug("Cleanup removed {DeletedCount} items, created {CreatedCount} placeholders, refresh plan set (CreateRefresh: {CreateRefresh}, RemoveRefresh: {RemoveRefresh}, RefreshImages: {RefreshImages})", 
                    result.ItemsDeleted.Count, processedPlaceholders.Count, result.Refresh.CreateRefresh, result.Refresh.RemoveRefresh, result.Refresh.RefreshImages);
            }
            
            result.Success = true;
            result.Message = "✅ Cleanup completed successfully";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during cleanup process");
            result.Success = false;
            result.Message = $"❌ Cleanup failed: {ex.Message}";
        }

        return result;
    }

    /// <summary>
    /// Deletes expired media items that are older than the specified number of days,
    /// and items below the Minimum Rating / Minimum Votes when those are set.
    /// Note: Items with invalid NetworkIds are not processed here - they should be ignored in DiscoverService.
    /// </summary>
    /// <param name="items">The library's items.</param>
    /// <param name="listChangeCutoff">The list-change pass cut-off (see <see cref="CleanupListChangeAsync"/>):
    /// replaces the retention cut-off, and exempts search-added titles from the age check.</param>
    private List<IJellyseerrItem> DeleteExpiredMedia(List<IJellyseerrItem> items, DateTimeOffset? listChangeCutoff = null)
    {
        var deletedItems = new List<IJellyseerrItem>();
        var maxRetentionDays = Plugin.GetConfigOrDefault<int>(nameof(PluginConfiguration.MaxRetentionDays));
        var cutoffDate = listChangeCutoff ?? DateTimeOffset.Now.AddDays(-maxRetentionDays);
        
        _logger.LogTrace("Processing {ItemCount} items for cleanup (older than {MaxRetentionDays} days, before {CutoffDate})", 
            items.Count, maxRetentionDays, cutoffDate.ToString("yyyy-MM-dd HH:mm:ss"));
        
        foreach (var item in items)
        {
            try
            {
                // Only delete items that are older than the cutoff date
                // Treat null CreatedDate as very old (past cutoff date)
                var expired = item.CreatedDate == null || item.CreatedDate.Value < cutoffDate;
                // Decision 9: the list-change pass removes titles that are not on the new list; search-added
                // titles (SearchService.SearchNetworkId) never were on a list, so they skip the age check here.
                if (listChangeCutoff != null && item.NetworkId == SearchService.SearchNetworkId)
                {
                    expired = false;
                }
                // Titles imported before a Minimum Rating was set (or raised) go at the next cleanup instead of waiting for retention.
                // Ratings are refreshed in metadata.json whenever a title is fetched again, so this uses the latest known rating.
                var belowRating = !DiscoverService.MeetsRatingFilter(item);
                if (expired || belowRating)
                {
                    var itemDirectory = FolderUtils.GetExistingFolderOrThrow(_metadataService.GetJellyBridgeItemDirectory(item));
                    
                    var deletionReason = expired
                        ? $"Created {item.CreatedDate?.ToString("yyyy-MM-dd HH:mm:ss") ?? "N/A"} is older than cutoff {cutoffDate:yyyy-MM-dd HH:mm:ss}"
                        : "Below the Minimum Rating / Minimum Votes";
                    Directory.Delete(itemDirectory, true);
                    deletedItems.Add(item);
                    _logger.LogTrace("✅ Removed {ItemType} '{ItemName}' - {Reason}", 
                        item.MediaType, item.MediaName, deletionReason);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing cleanup for item '{ItemName}' ({ItemType})", 
                    item.MediaName, item.MediaType);
                continue;
            }
        }
        
        return deletedItems;
    }

    /// <summary>
    /// Searches for folders containing movie.nfo or tvshow.nfo files, checks for metadata.json,
    /// and deletes folders without metadata.json files.
    /// </summary>
    private async Task<(List<string> processedMovies, List<string> processedShows, List<string> deletedMovies, List<string> deletedShows)> FindMissingMetadataFolders()
    {
        var processedMovies = new List<string>();
        var processedShows = new List<string>();
        var deletedMovies = new List<string>();
        var deletedShows = new List<string>();
        var syncDirectory = FolderUtils.GetBaseDirectory();

        var movieNfoFilename = JellyseerrMovie.GetNfoFilename();
        var showNfoFilename = JellyseerrShow.GetNfoFilename();
        var metadataFilename = IJellyseerrItem.GetMetadataFilename();
        
        try
        {
            _logger.LogTrace("Searching for folders with .nfo files in: {SyncDirectory}", syncDirectory);
            
            // Search for all movie.nfo and tvshow.nfo files recursively
            var movieNfoFiles = Directory.GetFiles(syncDirectory, movieNfoFilename, SearchOption.AllDirectories).ToList();
            var showNfoFiles = Directory.GetFiles(syncDirectory, showNfoFilename, SearchOption.AllDirectories).ToList();
            
            // Process movies and shows separately
            var (processedMoviesList, deletedMoviesList) = await DeleteExpiredMediaFolders(movieNfoFiles, movieNfoFilename, metadataFilename);
            var (processedShowsList, deletedShowsList) = await DeleteExpiredMediaFolders(showNfoFiles, showNfoFilename, metadataFilename);
            
            processedMovies.AddRange(processedMoviesList);
            processedShows.AddRange(processedShowsList);
            deletedMovies.AddRange(deletedMoviesList);
            deletedShows.AddRange(deletedShowsList);
            
            var totalDeleted = deletedMovies.Count + deletedShows.Count;
            if (totalDeleted > 0)
            {
                _logger.LogDebug("Processed {ProcessedCount} folders with .nfo files, deleted {DeletedCount} folders without metadata.json", 
                    processedMovies.Count + processedShows.Count, totalDeleted);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing folders with .nfo files");
        }
        
        return (processedMovies, processedShows, deletedMovies, deletedShows);
    }

    /// <summary>
    /// Processes folders that contain movie.nfo or tvshow.nfo files.
    /// Checks for metadata.json and deletes folders without it.
    /// Returns lists of folder paths (strings).
    /// </summary>
    private Task<(List<string> processed, List<string> deleted)> DeleteExpiredMediaFolders(
        List<string> nfoFiles, string nfoFilename, string metadataFilename)
    {
        var processedFolders = new List<string>();
        var deletedFolders = new List<string>();
        
        try
        {
            foreach (var nfoFile in nfoFiles)
            {
                try
                {
                    var folderPath = Path.GetDirectoryName(nfoFile);
                    if (string.IsNullOrEmpty(folderPath)) continue;
                    
                    var metadataFile = Path.Combine(folderPath, metadataFilename);
                    
                    // All folders with .nfo files are processed
                    if (File.Exists(metadataFile))
                    {
                        processedFolders.Add(folderPath);
                    }
                    else
                    {
                        // Folder has .nfo but no metadata.json - delete it
                        Directory.Delete(folderPath, true);
                        deletedFolders.Add(folderPath);
                        _logger.LogTrace("✅ Deleted folder with {NfoFile} but no metadata.json: {FolderPath}", nfoFilename, folderPath);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Error processing folder: {FolderPath}", Path.GetDirectoryName(nfoFile));
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing folders with .nfo files");
        }
        
        return Task.FromResult((processedFolders, deletedFolders));
    }

    /// <summary>
    /// Filters out items with placeholders (by extension .mp4) and creates missing placeholders using DiscoverService.
    /// </summary>
    public async Task<List<IJellyseerrItem>> CreateMissingPlaceholderVideosAsync(List<IJellyseerrItem> items)
    {
        var itemsWithoutPlaceholder = new List<IJellyseerrItem>();
        foreach (var item in items)
        {
            try
            {
                var folderPath = FolderUtils.GetExistingFolderOrThrow(_metadataService.GetJellyBridgeItemDirectory(item));
                if (!Directory.GetFiles(folderPath, PlaceholderVideoGenerator.AssetSearchPattern, SearchOption.AllDirectories).Any())
                {
                    _logger.LogTrace("No placeholder found for {ItemName} at {FolderPath}", item.MediaName, folderPath);
                    itemsWithoutPlaceholder.Add(item);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking placeholder for item: {ItemName}", item.MediaName);
                continue;
            }
        }

        var filteredItems = _bridgeService.FilterAlreadyIgnoredItems(itemsWithoutPlaceholder);
        var created = await _discoverService.CreatePlaceholderVideosAsync(filteredItems);
        return created;
    }

}