const JellyBridgeConfigurationPage = {
    pluginUniqueId: '8ecc808c-d6e9-432f-9219-b638fbfb37e6'
};

export default function (view) {
    let isInitialized = false;
    
    view.addEventListener('viewshow', function () {
        if (isInitialized) {
            return; // Prevent duplicate initialization
        }
        
        Dashboard.showLoadingMsg();
        const page = this;
        
        // Use our custom endpoint to get the configuration via ApiClient
        ApiClient.ajax({
            url: ApiClient.getUrl('JellyBridge/PluginConfiguration'),
            type: 'GET',
            dataType: 'json'
        }).then(function (config) {
            // Store configuration globally for other functions to use
            window.configJellyBridge = config;

            // Initialize header
            initializePluginHeader(page);
            
            // Initialize general settings including test connection
            initializeGeneralSettings(page);
            
            // Initialize the Discover libraries cards, status strip and migration banner (5b/5d)
            initializeDiscoverLibraries(page);
            
            // Initialize organize library settings (Automated Library Refresh)
            initializeOrganizeLibrary(page);
            
            // Initialize import discover content settings including network interface and sync buttons
            initializeImportContent(page);
            
            // Initialize manage discover library settings
            initializeManageFavorites(page);
            
            // Initialize upload promo video
            initializeUploadPromo(page);
            
            // Initialize sort content settings
            initializeSortContent(page);
            
            // Initialize advanced settings
            initializeAdvancedSettings(page);
            
            // Initialize global settings (including detail tab scroll functionality)
            initializeGlobalSettings(page);
            
            // Scroll to top of page after successful initialization
            scrollToElement('jellyBridgeConfigurationPage');
            
            isInitialized = true;
        }).catch(function (error) {
            DisplayMessage('❌ Failed to load configuration: ' + (error?.message || error));
            scrollToElement('jellyBridgeConfigurationPage');
        }).finally(function() {
            Dashboard.hideLoadingMsg();
        });
    });
    
}

// ==========================================
// PLUGIN HEADER FUNCTIONS
// ==========================================

function cacheBuster() {
    const config = window.configJellyBridge;
    try {
        const version = config.PluginVersion;
        const base = Dashboard.getPluginUrl('JellyBridge'); // "configurationpage?name=JellyBridge"
        Dashboard.navigate(`${base}&v=${version}`);
    } catch (e) { /* ignore */ }
}

function initializePluginHeader(page) {
    const config = window.configJellyBridge;

    // Update header legend with plugin version
    if (config.PluginVersion) {
        page.querySelector('#legend').textContent = `JellyBridge Configuration (plugin version: ${config.PluginVersion})`;
    }

    // Start task status polling
    startTaskStatusPolling(page);
}
let taskStatusInterval = null;

function startTaskStatusPolling(page) {
    // Clear any existing interval
    if (taskStatusInterval) {
        clearInterval(taskStatusInterval);
    }
    
    // Initial check
    checkTaskStatus(page);
    
    // Poll every 10 seconds
    taskStatusInterval = setInterval(() => {
        checkTaskStatus(page);
    }, 10000);
    
    // Add refresh button handler
    const refreshButton = page.querySelector('#refreshTaskStatus');
    if (refreshButton) {
        refreshButton.addEventListener('click', function() {
            checkTaskStatus(page);
        });
    }
}

function stopTaskStatusPolling() {
    if (taskStatusInterval) {
        clearInterval(taskStatusInterval);
        taskStatusInterval = null;
    }
}

function checkTaskStatus(page) {
    ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/TaskStatus'),
        type: 'GET',
        dataType: 'json'
    }).then(function(result) {
        updateTaskStatusDisplay(page, result);
    }).catch(function(error) {
        console.error('Failed to get task status:', error);
        updateTaskStatusDisplay(page, {
            isRunning: false,
            status: 'Error',
            progress: 0,
            message: 'Failed to get task status'
        });
    });
}

function updateTaskStatusDisplay(page, taskData) {
    const statusText = page.querySelector('#taskStatusText');
    const progressContainer = page.querySelector('#taskProgressContainer');
    const progressBar = page.querySelector('#taskProgressBar');
    const progressText = page.querySelector('#taskProgressText');
    const taskStatusTimes = page.querySelector('#taskStatusTimes');
    
    if (!statusText || !progressContainer || !progressBar || !progressText || !taskStatusTimes) {
        return;
    }

    // Set status bar
    if (taskData.status === 'Disabled') {
        statusText.textContent = '⏸️ Disabled';
        statusText.style.color = '#888888';
        progressContainer.style.display = 'none';
    } else if (taskData.isRunning) {
        statusText.textContent = '🔄 Running';
        statusText.style.color = '#00a4d6';
        progressContainer.style.display = 'block';
        
        const progress = taskData.progress !== null && taskData.progress !== undefined ? Math.round(taskData.progress) : 0;
        progressBar.style.width = progress + '%';
        progressText.textContent = `${progress}% - ${taskData.message || 'Syncing...'}`;
    } else {
        statusText.textContent = taskData.status === 'Error' ? '❌ Error' : '✅ Idle';
        statusText.style.color = taskData.status === 'Error' ? '#ff6b6b' : '#00d4aa';
        progressContainer.style.display = 'none';
    }
    
    // Set status times
    let runInfo = '';
    runInfo += `Refreshed at: ${new Date().toLocaleString()}`;

    if (taskData.lastRun) {
        if (runInfo) runInfo += ' • ';
        const src = taskData.lastRunSource ? ` (${taskData.lastRunSource.toLowerCase()})` : '';
        runInfo += `Last run${src}: ${new Date(taskData.lastRun).toLocaleString()}`;
    } else {
        if (runInfo) runInfo += ' • ';
        runInfo += 'No previous runs since startup';
    }
    if (taskData.nextRun) {
        if (runInfo) runInfo += ' • ';
        runInfo += `Next run: ${new Date(taskData.nextRun).toLocaleString()}`;
        
        // Add tooltip explaining next run time calculation
        if (!taskData.lastRun || taskData.lastRunSource === 'Startup') {
            taskStatusTimes.setAttribute('title', 'When the scheduled sync has not run since installing this plugin, the next run is always 1 hour later. After that, it follows the Sync Interval setting.');
        } else {
            taskStatusTimes.removeAttribute('title');
        }
    } else {
        taskStatusTimes.removeAttribute('title');
    }

    taskStatusTimes.textContent = runInfo || 'No run information available';
}

// ==========================================
// GENERAL SETTINGS FUNCTIONS
// ==========================================

function initializeGeneralSettings(page) {
    // Set general settings form values with null handling
    setInputField(page, 'JellyseerrUrl');
    setInputField(page, 'ApiKey');
    setInputField(page, 'LibraryDirectory');
    setInputField(page, 'IsEnabled', true);
    setInputField(page, 'EnableInMainMenu', true);
    setInputField(page, 'SyncIntervalHours');
    setInputField(page, 'EnableStartupSync', true);
    
    const fileInputField = page.querySelector('#LibraryDirectory');
    const fileBrowserButton = page.querySelector('#browseLibraryDirectory');
    fileBrowserButton.addEventListener("click", function() {
        browseFolder(fileInputField, "Select JellyBridge Library Directory");
    });

    
    // Test connection button functionality
    const testButton = page.querySelector('#testConnection');
    testButton.addEventListener('click', function () {
        performTestConnection(page);
    });
    
    // Library setup help button functionality
    const helpButton = page.querySelector('#librarySetupHelp');
    const setupInstructions = page.querySelector('#librarySetupInstructions');
    if (helpButton && setupInstructions) {
        // Click event toggles visibility and class
        helpButton.addEventListener('click', function () {
            if (helpButton.classList.contains('clicked')) {
                setupInstructions.style.display = 'none';
            } else {
                scrollToElement('librarySetupInstructions', 250);
            }
        });

        // Callback function for the observer
        const handleDisplayChange = () => {
            if (setupInstructions.style.display === 'none') {
                helpButton.classList.remove('clicked');
            } else {
                helpButton.classList.add('clicked');
            }
        };

        // MutationObserver to watch for display changes
        const observer = new MutationObserver(handleDisplayChange);
        observer.observe(setupInstructions, { attributes: true, attributeFilter: ['style'] });
        handleDisplayChange(); // Set initial state
    }
    
    // Add form submit event listener
    const form = page.querySelector('#jellyBridgeConfigurationForm');
    form.addEventListener('submit', function (e) {
        Dashboard.showLoadingMsg();
        // Use the reusable function to save configuration
        savePluginConfiguration(page).then(function (result) {
            Dashboard.processPluginConfigurationUpdateResult(result);
            checkTaskStatus(page);
        }).catch(function (error) {
            DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
            scrollToElement('jellyBridgeConfigurationForm');
        }).finally(function() {
            Dashboard.hideLoadingMsg();
        });
        e.preventDefault();
        return false;
    });
}

function performTestConnection(page) {
    const testButton = page.querySelector('#testConnection');
    const url = safeParseString(page.querySelector('#JellyseerrUrl'));
    const apiKey = safeParseString(page.querySelector('#ApiKey'));
    const libraryDirectory = safeParseString(page.querySelector('#LibraryDirectory'));
    const CustomMoviesPromo = safeParseString(page.querySelector('#CustomMoviesPromo'));
    const CustomSeriesPromo = safeParseString(page.querySelector('#CustomSeriesPromo'));
    const jellyBridgeTempDirectory = safeParseString(page.querySelector('#JellyBridgeTempDirectory'));

    // Validate URL format if provided
    if (!validateField(page, 'JellyseerrUrl', validators.url, 'Jellyseerr URL must start with http:// or https://').isValid) return;
    
    // Validate API Key
    if (!validateField(page, 'ApiKey', validators.notNull, 'API Key is required for connection test').isValid) return;

    // Validate Library Directory
    if (!validateField(page, 'LibraryDirectory', validators.windowsFolder, 'Library Directory contains invalid characters. Folders cannot start with a space or contain: * ? " < > |').isValid) return;

    // Validate Custom Movies promo
    let isDefaultMoviesPromo = page.querySelector('#DefaultMoviesPromo').checked;
    if (!isDefaultMoviesPromo && !validateField(page, 'CustomMoviesPromo', validators.windowsFolder, 'Custom Movies promo contains invalid characters. Folders cannot start with a space or contain: * ? " < > |').isValid) return;

    // Validate Custom Series promo
    let isDefaultSeriesPromo = page.querySelector('#DefaultSeriesPromo').checked;
    if (!isDefaultSeriesPromo && !validateField(page, 'CustomSeriesPromo', validators.windowsFolder, 'Custom Series promo contains invalid characters. Folders cannot start with a space or contain: * ? " < > |').isValid) return;

    // Validate Temp Directory
    if (!validateField(page, 'JellyBridgeTempDirectory', validators.windowsFolder, 'Temp Directory contains invalid characters. Folders cannot start with a space or contain: * ? " < > |').isValid) return;

    testButton.disabled = true;
    Dashboard.showLoadingMsg();
    
    const testData = {
        JellyseerrUrl: url,
        ApiKey: apiKey,
        LibraryDirectory: libraryDirectory,
        CustomMoviesPromo: isDefaultMoviesPromo ? null : CustomMoviesPromo,
        CustomSeriesPromo: isDefaultSeriesPromo ? null : CustomSeriesPromo,
        JellyBridgeTempDirectory: jellyBridgeTempDirectory
    };

    ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/TestConnection'),
        type: 'POST',
        data: JSON.stringify(testData),
        contentType: 'application/json',
        dataType: 'json'
    }).then(function (data) {
        // HTTP 200 response means connection test was successful
        let message = '✅ Connection test successful!';
        if (data && data.details) {
            message = '✅ ' + data.details;
        } else if (data && data.message) {
            message = '✅ ' + data.message;
        }
        DisplayMessage(message);
        // Show confirmation dialog for saving settings
        Dashboard.confirm({
                title: '✅ Connection Success!',
                text: 'Save connection settings now?',
                confirmText: '💾 Save',
                cancelText: 'Cancel',
                primary: "confirm"
            }, 'Title', (confirmed) => {
                if (confirmed) {
                    // Save the current settings using the reusable function
                    savePluginConfiguration(page).then(function (result) {
                        Dashboard.processPluginConfigurationUpdateResult(result);
                        checkTaskStatus(page);
                    }).catch(function (error) {
                        DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
                    }).finally(function() {
                        Dashboard.hideLoadingMsg();
                    });
                } else {
                    DisplayMessage('🚫 Exited without saving');
                }
            });
    }).catch(async function (error) {
        let message = null;
        try {
            let errorResponse = await error.json();
            if (errorResponse) {
                message = '❌ ';
                if (errorResponse.message) {
                    message += errorResponse.message;
                } else {
                    message += `Request failed (${errorResponse.status}): ${errorResponse.statusText}`;
                }
            } else {
                message = '❓ Cannot communicate with Jellyfin plugin endpoint';
            }
        } catch (e) {
            let rawText = await error.text();
            if (rawText) {
                message = `🚫 ${rawText}`;
            } else {
                message = '⛔ Cannot communicate with Jellyfin plugin endpoint';
            }
        }
        try{
            // Show confirmation dialog for opening troubleshooting
            Dashboard.confirm({
                    title: '🚧 Connection Test Failed',
                    text: `Do you want to try troubleshooting? Error: ${message}`,
                    confirmText: '🤖 Troubleshooting',
                    cancelText: 'Close',
                    primary: "confirm"
                }, 'Title', (confirmed) => {
                    if (confirmed) {
                        scrollToElement('troubleshootingDetails');
                    }
                });
        } finally {
            // Something went wrong
            DisplayMessage(message);
        }
    }).finally(function() {
        Dashboard.hideLoadingMsg();
        testButton.disabled = false;
    });
}

// ==========================================
// ORGANIZE DISCOVER LIBRARY FUNCTIONS
// ==========================================

function initializeOrganizeLibrary(page) {
    setInputField(page, 'ManageJellyBridgeLibrary', true);
}

// ==========================================
// DISCOVER LIBRARIES FUNCTIONS (task 5b/5d)
// ==========================================

// The GET /JellyBridge/Libraries entries [{ library, name, directory, jellyfinLibraryId, jellyfinLibraryName,
// titleCount }], kept so the toggles can POST the whole list back without a second fetch.
let discoverLibrariesEntries = [];

function librariesAreMigrated() {
    const config = window.configJellyBridge || {};
    return (config.LibrariesMigrationVersion ?? 0) >= 1;
}

function getLibraryNetworkMap() {
    const config = window.configJellyBridge || {};
    if (Array.isArray(config.NetworkMap) && config.NetworkMap.length > 0) {
        return config.NetworkMap;
    }
    return (config.ConfigDefaults && config.ConfigDefaults.NetworkMap) || [];
}

function libraryListLabel(listType) {
    switch (listType) {
        case 'NewReleases': return 'New releases';
        case 'ComingSoon': return 'Coming soon';
        case 'Trending': return 'Trending';
        case 'TopRated': return 'Top rated';
        default: return 'Popular';
    }
}

function libraryOrderLabel(library) {
    const order = library.order ?? 'AsList';
    switch (order) {
        case 'AsList': return 'Seerr order';
        case 'Jellyfin': return "Jellyfin's own sort";
        default: return order; // Random / Smart / Smartish
    }
}

function librarySummary(entry) {
    const library = entry.library || {};
    const parts = [library.libraryType || 'All'];
    if (library.listType === 'Trending') {
        parts.push(libraryOrderLabel(library));
    } else if (Array.isArray(library.networkIds) && library.networkIds.length > 0) {
        const networkMap = getLibraryNetworkMap();
        parts.push(library.networkIds.map(id => {
            const network = networkMap.find(n => n && n.id === id);
            return network ? network.name : ('#' + id);
        }).join(', '));
    } else {
        parts.push('all networks');
    }
    parts.push((entry.titleCount ?? 0) + ' titles');
    return parts.join(' · ');
}

function escapeLibraryHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

function initializeDiscoverLibraries(page) {
    const syncAllButton = page.querySelector('#syncAllLibraries');
    if (syncAllButton) {
        syncAllButton.addEventListener('click', function () {
            performSyncAllLibraries(page);
        });
    }

    const dismissButton = page.querySelector('#dismissLibrariesMigrationBanner');
    if (dismissButton) {
        dismissButton.addEventListener('click', function () {
            dismissLibrariesMigrationNotice(page);
        });
    }

    // 5c: template picker, inline library editor, and their stable ids.
    initializeLibraryEditorBindings(page);

    loadDiscoverLibraries(page); // the Libraries payload carries lastSync (5c review fix 6)
}

function loadDiscoverLibraries(page) {
    return ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/Libraries'),
        type: 'GET',
        dataType: 'json'
    }).then(function (data) {
        // 5c review fix 6: GET Libraries answers { lastSync, libraries } (lastSync = SyncService.LastSyncCompleted,
        // set by endpoint syncs too — the scheduled task alone missed those). A bare list (older payload) still works.
        discoverLibrariesEntries = Array.isArray(data) ? data : ((data && data.libraries) || []);
        renderDiscoverLibraries(page);
        renderLibraryStatusStrip(page);
        renderLibrariesMigrationBanner(page);
        if (Array.isArray(data)) {
            loadLibraryLastSync(page); // no lastSync in the payload: fall back to the scheduled task's result
        } else {
            renderLibraryLastSyncValue(page, data.lastSync);
        }
    }).catch(function (error) {
        DisplayMessage('❌ Failed to load Discover libraries: ' + (error?.message || error));
    });
}

function renderDiscoverLibraries(page) {
    const listElement = page.querySelector('#discoverLibraryList');
    const readOnlyNote = page.querySelector('#discoverLibrariesReadOnlyNote');
    const addLibraryButton = page.querySelector('#addLibraryButton');
    if (!listElement) return;

    const migrated = librariesAreMigrated();
    if (readOnlyNote) {
        readOnlyNote.style.display = migrated ? 'none' : 'block';
    }
    if (addLibraryButton) {
        addLibraryButton.disabled = !migrated;
    }
    if (!migrated && libraryEditorDraft) {
        closeLibraryEditor(page); // editors only exist after the migration
    }

    // Capture the open editor's current input values before the list (and with it the editor's
    // current position in the DOM) is rebuilt; attachLibraryEditor puts it back afterwards.
    if (libraryEditorVisible) {
        syncLibraryEditorDraft(page);
    }

    listElement.innerHTML = '';
    discoverLibrariesEntries.forEach(function (entry) {
        const origKey = String(entry.name || (entry.library && entry.library.name) || '').toLowerCase();
        const pending = pendingLibraryDrafts.get(origKey);
        const library = pending ? pending.library : (entry.library || {});
        const displayName = pending ? (library.name || entry.name) : (entry.name || library.name);
        const isDefault = library.isDefault ?? false;
        const isEnabled = migrated && !isDefault ? (library.isEnabled ?? true) : true;

        const card = document.createElement('div');
        card.className = 'discoverLibraryCard' + (isEnabled ? '' : ' off');
        card.setAttribute('data-library-name', entry.name || library.name || '');

        const tags = '<span class="libraryTag">' + escapeLibraryHtml(libraryListLabel(library.listType)) + '</span>'
            + (isDefault ? '<span class="libraryTag libraryTagDefault">🔍 Search</span>' : '')
            + (pending ? '<span class="libraryTag">unsaved</span>' : '')
            // Task 7: a freshly created library keeps this tag until its first titles land (watchLibraryFilling).
            + (fillingLibraries.has(origKey)
                ? '<span class="libraryTag libraryTagFilling">Filling…</span>'
                : '');

        // 5c review fix 2: a plain checkbox — the emby-checkbox markup built with innerHTML never rendered the
        // tick. The editor's own static emby checkboxes are unaffected.
        const toggleDisabled = !migrated || isDefault;
        const toggleTitle = !migrated
            ? 'Libraries become editable after the one-time migration on the next restart'
            : (isDefault ? 'The Search library is always on' : (isEnabled ? 'Turn this library off' : 'Turn this library on'));

        // 5c review fix 5: a library shows Create only when it has no Jellyfin library at all — after a rename
        // the virtual folder can briefly lack its ItemId while jellyfinLibraryName is already there.
        const createButton = (migrated && !entry.jellyfinLibraryName)
            ? '<button is="emby-button" type="button" class="raised button emby-button libraryCreateButton" style="min-width: auto;" title="Create this library\'s folder and Jellyfin library"><span>🏗️ Create library</span></button>'
            : '';

        const summaryText = pending ? pendingLibrarySummary(library) : librarySummary(entry);

        card.innerHTML =
            '<div class="discoverLibraryRow">' +
                '<div class="discoverLibraryInfo">' +
                    '<span class="discoverLibraryName">' + escapeLibraryHtml(displayName) + '</span>' +
                    tags +
                    '<div class="discoverLibraryMeta">' + escapeLibraryHtml(summaryText) + '</div>' +
                '</div>' +
                '<label class="emby-checkbox-label">' +
                    '<input type="checkbox" class="libraryToggle"' +
                        (isEnabled ? ' checked' : '') + (toggleDisabled ? ' disabled' : '') + ' title="' + escapeLibraryHtml(toggleTitle) + '" />' +
                '</label>' +
                createButton +
                '<button is="emby-button" type="button" class="libraryGear"' + (migrated ? '' : ' disabled') +
                    ' title="' + escapeLibraryHtml(migrated ? 'Edit this library' : 'Libraries become editable after the one-time migration on the next restart') + '">⚙️</button>' +
            '</div>';

        if (migrated && !isDefault) {
            const toggle = card.querySelector('.libraryToggle');
            toggle.addEventListener('change', function () {
                saveLibraryToggle(page, entry.name || library.name, this.checked, card);
            });
        }

        if (migrated) {
            const gear = card.querySelector('.libraryGear');
            gear.addEventListener('click', function () {
                openLibraryEditorFor(page, entry.name || library.name);
            });
        }

        if (createButton) {
            const createBtn = card.querySelector('.libraryCreateButton');
            createBtn.addEventListener('click', function () {
                performCreateLibrary(page, entry.name || library.name, this);
            });
        }

        listElement.appendChild(card);
    });

    // A template/duplicate draft has no saved card yet: render its card marked unsaved so the editor opens inline.
    if (libraryEditorDraft && libraryEditorDraft.isNew) {
        const draftCard = document.createElement('div');
        draftCard.className = 'discoverLibraryCard';
        draftCard.setAttribute('data-library-name', libraryEditorDraft.library.name || '');
        draftCard.innerHTML =
            '<div class="discoverLibraryRow">' +
                '<div class="discoverLibraryInfo">' +
                    '<span class="discoverLibraryName">' + escapeLibraryHtml(libraryEditorDraft.library.name) + '</span>' +
                    '<span class="libraryTag">unsaved</span>' +
                    '<div class="discoverLibraryMeta">' + escapeLibraryHtml(pendingLibrarySummary(libraryEditorDraft.library)) + '</div>' +
                '</div>' +
            '</div>';
        listElement.appendChild(draftCard);
    }

    attachLibraryEditor(page);
}

// The on/off toggle POSTs the whole list (names included — the server rejects lists that drop one).
function saveLibraryToggle(page, libraryName, enabled, card) {
    const body = discoverLibrariesEntries.map(function (entry) {
        const library = JSON.parse(JSON.stringify(entry.library || {}));
        if ((entry.name || library.name) === libraryName) {
            library.isEnabled = enabled;
        }
        if (library.isDefault ?? false) {
            library.isEnabled = true; // decision 7: Default is always on
        }
        return library;
    });

    if (card) card.classList.add('off');
    clearLibraryResult();
    startSyncWaitNotice(page);
    ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/Libraries'),
        type: 'POST',
        data: JSON.stringify(body),
        contentType: 'application/json',
        dataType: 'json'
    }).then(function (result) {
        stopSyncWaitNotice(page);
        discoverLibrariesEntries = (result && result.libraries) || discoverLibrariesEntries;
        renderDiscoverLibraries(page);
        renderLibraryStatusStrip(page);
        const shown = librarySaveResultLine(result, 'Libraries saved.');
        showLibraryResult(shown.line, shown.details, shown.error);
    }).catch(async function (error) {
        stopSyncWaitNotice(page);
        let message = error?.message || 'Unknown error';
        try {
            const errorBody = await error.json();
            if (errorBody && errorBody.message) message = errorBody.message;
        } catch (e) { /* keep the generic message */ }
        showLibraryResult('❌ Failed to save the library change: ' + message, '', true);
        renderDiscoverLibraries(page); // reset the toggle to the stored state
    });
}

function renderLibraryStatusStrip(page) {
    const activeItem = page.querySelector('#activeLibrariesItem');
    if (activeItem) {
        const activeCount = discoverLibrariesEntries.filter(function (entry) {
            const library = entry.library || {};
            return (library.isDefault ?? false) || (library.isEnabled ?? true);
        }).length;
        activeItem.textContent = activeCount + ' active librar' + (activeCount === 1 ? 'y' : 'ies');
    }
    checkSeerrConnection(page);
}

// Seerr connection: reuse the plugin's TestConnection endpoint with the saved settings (the masked
// ApiKey is accepted and replaced server-side).
function checkSeerrConnection(page) {
    const statusItem = page.querySelector('#seerrStatusItem');
    if (!statusItem) return;
    const config = window.configJellyBridge || {};
    statusItem.textContent = 'Seerr: checking…';
    statusItem.className = 'libraryStatusItem';
    ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/TestConnection'),
        type: 'POST',
        data: JSON.stringify({
            JellyseerrUrl: config.JellyseerrUrl || '',
            ApiKey: config.ApiKey || '',
            LibraryDirectory: config.LibraryDirectory || ''
        }),
        contentType: 'application/json',
        dataType: 'json'
    }).then(function () {
        statusItem.textContent = '● Seerr connected';
        statusItem.className = 'libraryStatusItem okc';
    }).catch(function () {
        statusItem.textContent = '● Seerr not connected';
        statusItem.className = 'libraryStatusItem err';
    });
}

// Last sync from the GET Libraries payload (5c review fix 6).
function renderLibraryLastSyncValue(page, lastSync) {
    const lastSyncItem = page.querySelector('#lastSyncItem');
    if (!lastSyncItem) return;
    lastSyncItem.className = 'libraryStatusItem';
    lastSyncItem.textContent = lastSync
        ? 'Last sync: ' + new Date(lastSync).toLocaleString()
        : 'Last sync: never';
}

// Fallback last sync: the JellyBridge Sync scheduled task's last result (older payload without lastSync).
function loadLibraryLastSync(page) {
    const lastSyncItem = page.querySelector('#lastSyncItem');
    if (!lastSyncItem || !ApiClient.getScheduledTasks) return;
    ApiClient.getScheduledTasks().then(function (tasks) {
        const syncTask = (tasks || []).find(function (task) { return task && task.Name === 'JellyBridge Sync'; });
        if (!syncTask) {
            lastSyncItem.textContent = 'Last sync: never';
            return;
        }
        const lastTime = syncTask.LastExecutionTime || (syncTask.Status && syncTask.Status.EndTime);
        if (!lastTime) {
            lastSyncItem.textContent = 'Last sync: never';
            return;
        }
        let label = 'Last sync: ' + new Date(lastTime).toLocaleString();
        if (syncTask.State === 'Running') {
            label += ' (running now)';
            lastSyncItem.className = 'libraryStatusItem warn';
        } else if (syncTask.Status && syncTask.Status.Status === 'Faulted') {
            label += ' (failed)';
            lastSyncItem.className = 'libraryStatusItem err';
        } else {
            lastSyncItem.className = 'libraryStatusItem';
        }
        lastSyncItem.textContent = label;
    }).catch(function () {
        lastSyncItem.textContent = 'Last sync: —';
    });
}

function performSyncAllLibraries(page) {
    const syncAllButton = page.querySelector('#syncAllLibraries');
    if (!syncAllButton) return;

    Dashboard.confirm({
        title: 'Sync all libraries',
        text: 'Run the Discover sync for every enabled library now?',
        confirmText: '🔄 Sync now',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', function (confirmed) {
        if (!confirmed) return;
        syncAllButton.disabled = true;
        Dashboard.showLoadingMsg();
        clearLibraryResult();
        startSyncWaitNotice(page);
        let syncAnswer = null;
        let syncFailure = null;
        ApiClient.ajax({
            url: ApiClient.getUrl('JellyBridge/SyncDiscover'),
            type: 'POST',
            data: '{}',
            contentType: 'application/json',
            dataType: 'json'
        }).then(function (syncData) {
            syncAnswer = syncData;
        }).catch(function (error) {
            syncFailure = '❌ Sync all failed: ' + (error?.message || 'Unknown error');
        }).then(function () {
            stopSyncWaitNotice(page);
            Dashboard.hideLoadingMsg();
            syncAllButton.disabled = false;
            // also refreshes lastSync in the strip (5c review fix 6) and the title counts the short line reports
            return loadDiscoverLibraries(page);
        }).then(function () {
            if (syncFailure) showLibraryResult(syncFailure, '', true);
            else showLibrarySyncResult(syncAnswer, 'Sync all started.');
        });
    });
}

// One-time notice after the Network Folders migration (5d), plus any manual fixes the migration
// recorded in LibrariesMigrationIssues (failed Jellyfin library repoints).
function renderLibrariesMigrationBanner(page) {
    const banner = page.querySelector('#librariesMigrationBanner');
    const bannerText = page.querySelector('#librariesMigrationBannerText');
    if (!banner || !bannerText) return;

    const config = window.configJellyBridge || {};
    if (!config.ShowLibrariesMigrationNotice) {
        banner.style.display = 'none';
        return;
    }

    const defaultEntry = discoverLibrariesEntries.find(function (entry) {
        return entry.library && (entry.library.isDefault ?? false);
    }) || discoverLibrariesEntries[0];
    const defaultName = (defaultEntry && (defaultEntry.name || defaultEntry.library?.name)) || 'Discover';

    let text = '⚠️ Network Folders was removed. Your titles were moved into the "' + defaultName + '" library.';
    (config.LibrariesMigrationIssues || []).forEach(function (issue) {
        text += '<br>⚠️ ' + escapeLibraryHtml(issue);
    });
    bannerText.innerHTML = text;
    banner.style.display = 'block';
}

function dismissLibrariesMigrationNotice(page) {
    const dismissButton = page.querySelector('#dismissLibrariesMigrationBanner');
    if (dismissButton) dismissButton.disabled = true;
    ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/PluginConfiguration'),
        type: 'POST',
        data: JSON.stringify({ ShowLibrariesMigrationNotice: false, LibrariesMigrationIssues: [] }),
        contentType: 'application/json',
        dataType: 'json'
    }).then(function (result) {
        if (result && result.success === false) {
            throw new Error(result.error || 'Failed to save');
        }
        const config = window.configJellyBridge || {};
        config.ShowLibrariesMigrationNotice = false;
        config.LibrariesMigrationIssues = [];
        window.configJellyBridge = config;
        renderLibrariesMigrationBanner(page);
    }).catch(function (error) {
        DisplayMessage('❌ Failed to dismiss the notice: ' + (error?.message || 'Unknown error'));
    }).finally(function () {
        if (dismissButton) dismissButton.disabled = false;
    });
}

// ==========================================
// LIBRARY TEMPLATE PICKER + EDITOR (task 5c)
// ==========================================

// The five "+ Add library" templates. Defaults copied per decision 7 and the D1/D2 vote floors are
// applied in templateLibraryDraft(); order mirrors DiscoverLibraryConfig.ForList (Popular → Smart,
// everything else → "Same as the list").
const LIBRARY_TEMPLATES = {
    Popular: { label: 'Popular', desc: "What's popular on your services", order: 'Smart', networks: true },
    NewReleases: { label: 'New releases', desc: 'Latest releases, newest first', order: 'AsList', networks: true, minimumVotesFloor: 30 },
    ComingSoon: { label: 'Coming soon', desc: "Not released yet, most anticipated first", order: 'AsList', networks: true, networksWarning: true },
    Trending: { label: 'Trending', desc: "Seerr's trending list, in Seerr's order", order: 'AsList', networks: false },
    TopRated: { label: 'Top rated', desc: 'Highest TMDB scores, with a vote minimum', order: 'AsList', networks: true, minimumVotesFloor: 300 }
};

// The open editor: { isNew, originalName, wasDefault, entry, library } — null while closed.
// libraryEditorOpenName is the saved card the editor sits in; libraryEditorVisible tracks whether
// the editor DOM is shown so renderDiscoverLibraries knows when to harvest its inputs.
// pendingLibraryDrafts holds unsaved edits across library cards so clicking between libraries never loses changes.
let libraryEditorDraft = null;
let libraryEditorOpenName = null;
let libraryEditorVisible = false;
let libraryEditorElement = null;
const pendingLibraryDrafts = new Map();

function hasPendingLibraryEdits() {
    return pendingLibraryDrafts.size > 0 || !!(libraryEditorDraft && libraryEditorDraft.isNew);
}

function updateLibraryUnsavedBar(page) {
    const bar = page.querySelector('#libraryUnsavedBar');
    const countEl = page.querySelector('#libraryUnsavedCount');
    if (!bar) return;
    const count = pendingLibraryDrafts.size + (libraryEditorDraft && libraryEditorDraft.isNew ? 1 : 0);
    bar.style.display = count > 0 ? 'flex' : 'none';
    if (countEl) {
        countEl.textContent = count === 1
            ? '1 library has unsaved changes.'
            : (count + ' libraries have unsaved changes.');
    }
}

function stashCurrentLibraryDraft(page) {
    if (!libraryEditorDraft || libraryEditorDraft.isNew) return;
    syncLibraryEditorDraft(page);
    const key = String(libraryEditorDraft.originalName || '').toLowerCase();
    if (!key) return;
    const orig = (libraryEditorDraft.entry && libraryEditorDraft.entry.library) || {};
    const cur = libraryEditorDraft.library || {};
    const changed = JSON.stringify({
        name: cur.name, listType: cur.listType, libraryType: cur.libraryType,
        isDefault: !!(cur.isDefault ?? false), order: cur.order || 'AsList',
        markMediaPlayed: !!(cur.markMediaPlayed ?? false),
        pages: cur.pages ?? null, minimumRating: cur.minimumRating ?? null,
        minimumVotes: cur.minimumVotes ?? null, retentionDays: cur.retentionDays ?? null,
        networkIds: Array.isArray(cur.networkIds) ? cur.networkIds : []
    }) !== JSON.stringify({
        name: orig.name, listType: orig.listType, libraryType: orig.libraryType,
        isDefault: !!(orig.isDefault ?? false), order: orig.order || 'AsList',
        markMediaPlayed: !!(orig.markMediaPlayed ?? false),
        pages: orig.pages ?? null, minimumRating: orig.minimumRating ?? null,
        minimumVotes: orig.minimumVotes ?? null, retentionDays: orig.retentionDays ?? null,
        networkIds: Array.isArray(orig.networkIds) ? orig.networkIds : []
    });
    if (changed) {
        // If this draft claimed Search, clear Search on other pending drafts so at most one holds it
        if (cur.isDefault) {
            pendingLibraryDrafts.forEach(function (d, k) {
                if (k !== key && d.library) d.library.isDefault = false;
            });
        }
        pendingLibraryDrafts.set(key, libraryEditorDraft);
    } else {
        pendingLibraryDrafts.delete(key);
    }
    updateLibraryUnsavedBar(page);
}

function libraryTypeSuffix(type) {
    return type === 'Movies' ? ' Movies' : (type === 'Series' ? ' Series' : '');
}

// Decision 5: Movies/Series appends " Movies"/" Series" to the name; All removes it.
function withTypeSuffix(name, type) {
    return String(name || '').replace(/ (Movies|Series)$/, '') + libraryTypeSuffix(type);
}

// Mirrors FolderUtils.SanitizeFileName closely enough for the folder hint under the name field.
function sanitizeFolderName(name) {
    return String(name || '').replace(/[\\/:*?"<>|]/g, '').trim();
}

// Every known network (global NetworkMap over the shipped defaults), keyed by id.
function getMergedNetworkMapById() {
    const config = window.configJellyBridge || {};
    const byId = new Map();
    const add = function (network) { if (network && network.id !== undefined) byId.set(network.id, network); };
    ((config.ConfigDefaults && config.ConfigDefaults.NetworkMap) || []).forEach(add);
    (Array.isArray(config.NetworkMap) ? config.NetworkMap : []).forEach(add);
    return byId;
}

function pendingLibrarySummary(library) {
    const parts = [library.libraryType || 'All', libraryListLabel(library.listType)];
    if (library.listType !== 'Trending') {
        const byId = getMergedNetworkMapById();
        const ids = Array.isArray(library.networkIds) ? library.networkIds : [];
        parts.push(ids.length
            ? ids.map(function (id) { const n = byId.get(id); return n ? n.name : ('#' + id); }).join(', ')
            : 'all networks');
    }
    parts.push('not saved yet');
    return parts.join(' · ');
}

// Call a JellyBridge (or built-in Jellyfin) endpoint with a JSON body; returns the parsed response.
function librariesApi(method, path, body) {
    const options = { url: ApiClient.getUrl(path), type: method, dataType: 'json' };
    if (method !== 'GET') {
        options.data = body === undefined ? '{}' : (typeof body === 'string' ? body : JSON.stringify(body));
        options.contentType = 'application/json';
    }
    return ApiClient.ajax(options);
}

// Show the server's { message } from a failed call (errors come back as 400 { message }).
function handleLibraryError(error, action) {
    let message = (error && error.message) || 'Unknown error';
    const bodyPromise = (error && typeof error.json === 'function') ? error.json().catch(function () { return null; }) : Promise.resolve(null);
    return bodyPromise.then(function (body) {
        if (body && body.message) message = body.message;
        showLibraryResult('❌ Failed to ' + action + ': ' + message, '', true);
    });
}

// 5c review fix 7: the sync endpoints' messages already carry their own status icon ("✅ Sync from…") —
// prefixing again read "✅ ✅ Sync from…". Add the icon only when the message has none.
function syncOutcomeMessage(result, fallback) {
    const ok = !(result && result.success === false);
    const text = (result && (result.result || result.message)) || fallback;
    return /^[\u2705\u274C\u26A0]/.test(text) ? text : (ok ? '✅ ' : '❌ ') + text;
}

// ---- Task 9b: the result of the last library action ----
// One short line per library ("Discover ✅ 393 titles · Trending ✅ 55"), errors in full, shown in the status
// strip area until the next action or a click on ✕ — not a toast that fades. The full text sits in a collapsed
// "Details". Every library write calls clearLibraryResult() first.
function clearLibraryResult() {
    const bar = document.getElementById('libraryResultBar');
    if (!bar) return;
    bar.style.display = 'none';
    bar.classList.remove('err');
    const text = document.getElementById('libraryResultText');
    const details = document.getElementById('libraryResultDetailsText');
    if (text) text.textContent = '';
    if (details) details.textContent = '';
}

function showLibraryResult(line, details, isError) {
    const bar = document.getElementById('libraryResultBar');
    if (!bar) { DisplayMessage(line); return; }
    document.getElementById('libraryResultText').textContent = line;
    const detailsBox = document.getElementById('libraryResultDetails');
    const detailsText = document.getElementById('libraryResultDetailsText');
    const full = (details && String(details).trim() && String(details).trim() !== String(line).trim()) ? String(details).trim() : '';
    detailsText.textContent = full;
    detailsBox.style.display = full ? '' : 'none';
    detailsBox.open = false;
    bar.classList.toggle('err', !!isError);
    bar.style.display = 'block';
    console.log(line);
}

// One line from a POST Libraries answer ({ success, message, results: [{ name, ok, steps, titleCount, message }] }).
function librarySaveResultLine(result, fallback) {
    const results = (result && Array.isArray(result.results)) ? result.results : [];
    const parts = results.map(function (r) {
        if (r.ok === false) return r.name + ' ❌ ' + (r.message || (r.steps || []).join(', ') || 'failed');
        return r.name + ' ✅' + ((r.titleCount ?? null) !== null ? ' ' + r.titleCount + ' titles' : '');
    });
    const failed = results.some(function (r) { return r.ok === false; }) || (result && result.success === false);
    const line = parts.length ? parts.join(' · ') : ((failed ? '❌ ' : '✅ ') + ((result && result.message) || fallback));
    const details = results.map(function (r) {
        return r.name + ': ' + ((r.steps || []).join(', ') || 'no change') + (r.syncMessage ? ' — ' + r.syncMessage : '') + (r.message ? ' (' + r.message + ')' : '');
    }).concat((result && result.message) ? ['', result.message] : []).join('\n');
    return { line: line, details: details, error: failed };
}

// One line from a sync answer: the message holds one "<name>: <text>" segment per library, so each enabled
// library gets "Name ✅ N titles" (N from the reloaded list) or its segment in full.
function librarySyncResultLine(result, fallback, onlyName) {
    const full = String((result && (result.result || result.message)) || fallback || '');
    if (onlyName) {
        // Sync of ONE library: its answer carries no "<name>: " segment, so the page names the library itself.
        const entry = discoverLibrariesEntries.find(function (e) {
            return String(e.name || (e.library && e.library.name) || '').toLowerCase() === String(onlyName).toLowerCase();
        });
        const text = full.split('\n')[0];
        const ok = !(result && result.success === false) && text.indexOf('✅') >= 0 && text.indexOf('❌') < 0 && text.indexOf('⚠️') < 0;
        return {
            line: ok ? (onlyName + ' ✅ ' + ((entry && entry.titleCount) ?? 0) + ' titles') : (onlyName + ' ❌ ' + text),
            details: full,
            error: !ok
        };
    }
    const entries = discoverLibrariesEntries.filter(function (entry) {
        const library = entry.library || {};
        return (library.isDefault ?? false) || (library.isEnabled ?? true);
    });
    const marks = entries.map(function (entry) {
        const name = entry.name || (entry.library && entry.library.name) || '';
        return { entry: entry, name: name, at: name ? full.indexOf(name + ': ') : -1 };
    }).filter(function (m) { return m.at >= 0; }).sort(function (a, b) { return a.at - b.at; });
    const failedOverall = !!(result && result.success === false);
    if (!marks.length) {
        return { line: (failedOverall ? '❌ ' : '✅ ') + (full.split('\n')[0] || fallback || 'Sync finished.'), details: full, error: failedOverall };
    }
    let anyError = false;
    const parts = marks.map(function (m, i) {
        const start = m.at + m.name.length + 2;
        const end = i + 1 < marks.length ? marks[i + 1].at : full.length;
        const text = full.slice(start, end).replace(/;\s*$/, '').trim();
        const ok = text.indexOf('✅') >= 0 && text.indexOf('❌') < 0 && text.indexOf('⚠️') < 0;
        if (!ok) anyError = true;
        return ok ? (m.name + ' ✅ ' + (m.entry.titleCount ?? 0) + ' titles') : (m.name + ' ❌ ' + text);
    });
    return { line: parts.join(' · '), details: full, error: anyError || failedOverall };
}

function showLibrarySyncResult(result, fallback, onlyName) {
    const r = librarySyncResultLine(result, fallback, onlyName);
    showLibraryResult(r.line, r.details, r.error);
}

// Task 7: every write endpoint waits on the sync lock without reporting queue state, so saving a library
// during a long post-restart sync used to look like a dead spinner. When a write is still unanswered after
// 3 s, the page shows a strip notice and polls GET Libraries once — the isSyncRunning flag picks the
// wording. stopSyncWaitNotice runs in each write's finally.
let syncWaitTimer = null;
let syncWaitShown = false;

function showSyncWaitNotice(page, text) {
    const item = page.querySelector('#syncWaitItem');
    if (!item) return;
    syncWaitShown = true;
    item.textContent = text;
    item.className = 'libraryStatusItem warn';
    item.style.display = '';
}

function startSyncWaitNotice(page) {
    stopSyncWaitNotice(page);
    syncWaitTimer = setTimeout(function () {
        syncWaitTimer = null;
        showSyncWaitNotice(page, '⏳ Still working…');
        ApiClient.ajax({
            url: ApiClient.getUrl('JellyBridge/Libraries'),
            type: 'GET',
            dataType: 'json'
        }).then(function (data) {
            if (syncWaitShown && data && data.isSyncRunning) {
                showSyncWaitNotice(page, '⏳ Waiting for the running sync to finish…');
            }
        }).catch(function () { /* keep the generic wording */ });
    }, 3000);
}

function stopSyncWaitNotice(page) {
    if (syncWaitTimer) { clearTimeout(syncWaitTimer); syncWaitTimer = null; }
    syncWaitShown = false;
    const item = page.querySelector('#syncWaitItem');
    if (item) {
        item.style.display = 'none';
        item.textContent = '';
        item.className = 'libraryStatusItem';
    }
}

// Task 7: after Create the card carries a "Filling…" tag until the library's title count is > 0 (polled
// every 5 s for up to 2 min — the sync and the targeted refresh inside Create need seconds to materialize
// in Jellyfin). The tag itself is drawn by renderDiscoverLibraries from this set.
const fillingLibraries = new Set();
const libraryFillPollTimers = {};

function watchLibraryFilling(page, name) {
    const key = String(name || '').toLowerCase();
    if (!key || libraryFillPollTimers[key]) return;
    fillingLibraries.add(key);
    const startedAt = Date.now();
    libraryFillPollTimers[key] = setInterval(function () {
        ApiClient.ajax({
            url: ApiClient.getUrl('JellyBridge/Libraries'),
            type: 'GET',
            dataType: 'json'
        }).then(function (data) {
            const entries = Array.isArray(data) ? data : ((data && data.libraries) || []);
            const entry = entries.find(function (e) {
                return String(e.name || (e.library && e.library.name) || '').toLowerCase() === key;
            });
            const filled = !!entry && (entry.titleCount ?? 0) > 0;
            if (!filled && Date.now() - startedAt <= 120000) return;
            clearInterval(libraryFillPollTimers[key]);
            delete libraryFillPollTimers[key];
            fillingLibraries.delete(key);
            discoverLibrariesEntries = entries;
            renderDiscoverLibraries(page);
        }).catch(function () { /* network hiccup: retry on the next tick */ });
    }, 5000);
    renderDiscoverLibraries(page);
}

// Hide global settings that moved into each library's editor on migrated servers (networks, watch region,
// Discover Pages, Minimum Rating/Votes, retention, Search Integration, Sort Order, Mark Media Played).
function applyGlobalLibraryFieldsVisibility(page) {
    const migrated = librariesAreMigrated();
    [
        'MaxDiscoverPagesContainer', 'MinimumRatingContainer', 'MinimumVotesContainer',
        'MaxRetentionDaysContainer', 'EnableSearchResultsContainer',
        'SortOrderContainer', 'MarkMediaPlayedContainer'
    ].forEach(function (id) {
        const element = page.querySelector('#' + id);
        if (element) element.style.display = migrated ? 'none' : '';
    });
    const regionSlot = page.querySelector('#globalRegionSlot');
    const regionContainer = page.querySelector('#regionContainer');
    const editorRegionSlot = page.querySelector('#libraryEditorRegionSlot');
    if (regionSlot && regionContainer && editorRegionSlot) {
        regionSlot.style.display = migrated ? 'none' : '';
        if (!editorRegionSlot.contains(regionContainer) && regionContainer.parentElement !== regionSlot) {
            regionSlot.appendChild(regionContainer);
        }
    }
    const slot = page.querySelector('#globalNetworksSlot');
    const container = page.querySelector('#networkServicesContainer');
    const editorSlot = page.querySelector('#libraryEditorNetworksSlot');
    if (!slot || !container || !editorSlot) return;
    slot.style.display = migrated ? 'none' : '';
    if (!editorSlot.contains(container) && container.parentElement !== slot) {
        slot.appendChild(container);
    }
}

function returnNetworksToGlobal(page) {
    const slot = page.querySelector('#globalNetworksSlot');
    const container = page.querySelector('#networkServicesContainer');
    if (slot && container && container.parentElement !== slot) slot.appendChild(container);
    const regionSlot = page.querySelector('#globalRegionSlot');
    const regionContainer = page.querySelector('#regionContainer');
    if (regionSlot && regionContainer && regionContainer.parentElement !== regionSlot) regionSlot.appendChild(regionContainer);
}

// One networks picker, moved (not duplicated) into the open editor.
function populateNetworksForLibrary(page, networkIds) {
    const byId = getMergedNetworkMapById();
    const active = (Array.isArray(networkIds) ? networkIds : []).map(function (id) {
        return byId.get(id) || { id: id, name: 'Network ' + id, displayPriority: 999 };
    });
    const activeSelect = page.querySelector('#activeNetworks');
    populateSelectWithNetworks(activeSelect, active);
    sortSelectOptions(activeSelect);
    updateAvailableNetworks(page, Array.from(byId.values()));
}

function updateLibraryEditorNetworksWarning(page) {
    const warning = page.querySelector('#libraryEditorNetworksWarning');
    if (!warning) return;
    const slot = page.querySelector('#libraryEditorNetworksSlot');
    const activeCount = slot ? slot.querySelectorAll('#activeNetworks option').length : 0;
    warning.style.display = (libraryEditorDraft && libraryEditorDraft.library.listType === 'ComingSoon' && activeCount > 0)
        ? 'block' : 'none';
}

// Task 9b: a rename or a type change makes the server re-create the Jellyfin library (Jellyfin can't change
// either in place), which resets the watched marks on its placeholders — warn before the save.
function updateLibraryEditorRecreateWarning(page) {
    const warning = page.querySelector('#libraryEditorRecreateWarning');
    if (!warning) return;
    const draft = libraryEditorDraft;
    let show = false;
    if (draft && !draft.isNew) {
        const stored = discoverLibrariesEntries.find(function (e) {
            return String(e.name || (e.library && e.library.name) || '').toLowerCase() === String(draft.originalName).toLowerCase();
        });
        const editor = libraryEditorElement;
        const nameNow = editor ? (editor.querySelector('#libraryEditorName').value || '').trim() : '';
        const typeNow = editor ? editor.querySelector('#libraryEditorType').value : '';
        const storedType = (stored && stored.library && stored.library.libraryType) || 'All';
        show = !!nameNow && (nameNow.toLowerCase() !== String(draft.originalName).toLowerCase() || typeNow !== storedType);
    }
    warning.style.display = show ? 'block' : 'none';
}

function libraryEditorCard(page, name) {
    const cards = page.querySelectorAll('#discoverLibraryList .discoverLibraryCard');
    for (const card of cards) {
        if ((card.getAttribute('data-library-name') || '').toLowerCase() === String(name || '').toLowerCase()) return card;
    }
    return null;
}

// Read the editor inputs back into the draft (called before any re-render and before every save).
function syncLibraryEditorDraft(page) {
    const draft = libraryEditorDraft;
    const editor = libraryEditorElement;
    if (!draft || !editor) return;
    const lib = draft.library;
    const q = function (id) { return editor.querySelector(id); };
    lib.name = (q('#libraryEditorName').value || '').trim();
    lib.listType = q('#libraryEditorList').value;
    lib.libraryType = q('#libraryEditorType').value;
    lib.isDefault = q('#libraryEditorDefault').checked;
    lib.order = q('#libraryEditorOrder').value;
    const markPlayedEl = q('#libraryEditorMarkPlayed');
    lib.markMediaPlayed = markPlayedEl ? markPlayedEl.checked : false;
    lib.pages = q('#libraryEditorPages').value.trim() === '' ? null : parseInt(q('#libraryEditorPages').value);
    lib.minimumRating = q('#libraryEditorMinRating').value.trim() === '' ? null : parseFloat(q('#libraryEditorMinRating').value);
    lib.minimumVotes = q('#libraryEditorMinVotes').value.trim() === '' ? null : parseInt(q('#libraryEditorMinVotes').value);
    lib.retentionDays = q('#libraryEditorRetention').value.trim() === '' ? null : parseInt(q('#libraryEditorRetention').value);
    const editorSlot = editor.querySelector('#libraryEditorNetworksSlot');
    if (lib.listType === 'Trending') {
        lib.networkIds = [];
    } else if (page.querySelector('#networkServicesContainer') && editorSlot.contains(page.querySelector('#networkServicesContainer'))) {
        lib.networkIds = Array.from(page.querySelector('#activeNetworks').options)
            .map(function (option) { return parseInt(option.value); })
            .filter(function (id) { return !isNaN(id); });
    }
}

// Fill every editor field from the draft, and wire the list-specific visibility.
function renderLibraryEditorFields(page) {
    const draft = libraryEditorDraft;
    const editor = libraryEditorElement;
    if (!draft || !editor) return;
    const lib = draft.library;
    const config = window.configJellyBridge || {};
    const defaults = config.ConfigDefaults || {};
    const q = function (id) { return editor.querySelector(id); };
    const set = function (id, value) { const el = q(id); if (el) el.value = (value === null || value === undefined) ? '' : value; };

    set('#libraryEditorName', lib.name);
    const hint = q('#libraryEditorFolderHint');
    if (hint) hint.textContent = sanitizeFolderName(lib.name) || '…';
    const template = LIBRARY_TEMPLATES[lib.listType] || LIBRARY_TEMPLATES.Popular;
    q('#libraryEditorList').value = lib.listType;
    q('#libraryEditorListHelp').textContent = template.desc + '. Changing the list keeps the name and folder; the next sync replaces the content and removes the old list\'s titles right away.';
    q('#libraryEditorType').value = lib.libraryType || 'All';
    q('#libraryEditorOrder').value = lib.order || 'AsList';
    const markPlayedEl = q('#libraryEditorMarkPlayed');
    if (markPlayedEl) markPlayedEl.checked = !!(lib.markMediaPlayed ?? config.MarkMediaPlayed ?? false);

    const defaultBox = q('#libraryEditorDefault');
    const defaultHelp = q('#libraryEditorDefaultHelp');
    defaultBox.disabled = false;
    defaultBox.checked = !!(lib.isDefault ?? false);
    defaultHelp.textContent = defaultBox.checked
        ? 'This is the Search library (requires Type = All). Uncheck to disable Jellyseerr search integration.'
        : 'Requires Type = All (Movies and Series). Checking this moves search integration to this library.';

    set('#libraryEditorPages', lib.pages);
    set('#libraryEditorMinRating', lib.minimumRating);
    set('#libraryEditorMinVotes', lib.minimumVotes);
    set('#libraryEditorRetention', lib.retentionDays);
    const placeholders = {
        '#libraryEditorPages': config.MaxDiscoverPages ?? defaults.MaxDiscoverPages,
        '#libraryEditorMinRating': config.MinimumRating ?? defaults.MinimumRating,
        '#libraryEditorMinVotes': config.MinimumVotes ?? defaults.MinimumVotes,
        '#libraryEditorRetention': config.MaxRetentionDays ?? defaults.MaxRetentionDays
    };
    Object.keys(placeholders).forEach(function (id) {
        const el = q(id);
        if (el && placeholders[id] !== undefined && placeholders[id] !== null) el.placeholder = String(placeholders[id]);
    });

    const editorSlot = q('#libraryEditorNetworksSlot');
    const editorRegionSlot = q('#libraryEditorRegionSlot');
    const regionContainer = page.querySelector('#regionContainer');
    const resetRow = q('#libraryEditorNetworksResetRow');
    const allOfSeerr = q('#libraryEditorNetworksAll');
    if (template.networks) {
        // Task 10: no networks = "All of Seerr" + a Customize networks button; the picker stays collapsed until
        // clicked. A library that already has networks shows the picker open, with its list and a Reset button.
        const hasNetworks = Array.isArray(lib.networkIds) && lib.networkIds.length > 0;
        const pickerOpen = hasNetworks || !!draft.networksCustomize;
        editorSlot.style.display = pickerOpen ? '' : 'none';
        if (resetRow) resetRow.style.display = pickerOpen ? '' : 'none';
        if (allOfSeerr) allOfSeerr.style.display = pickerOpen ? 'none' : '';
        if (editorRegionSlot && regionContainer) {
            editorRegionSlot.style.display = pickerOpen ? '' : 'none';
            if (pickerOpen && regionContainer.parentElement !== editorRegionSlot) {
                editorRegionSlot.appendChild(regionContainer);
            }
        }
        editorSlot.appendChild(page.querySelector('#networkServicesContainer'));
        populateNetworksForLibrary(page, lib.networkIds);
    } else {
        editorSlot.style.display = 'none';
        if (resetRow) resetRow.style.display = 'none';
        if (editorRegionSlot) editorRegionSlot.style.display = 'none';
        if (allOfSeerr) allOfSeerr.style.display = 'none';
        returnNetworksToGlobal(page); // Trending never gets networks
    }
    updateLibraryEditorNetworksWarning(page);
    updateLibraryEditorRecreateWarning(page);

    q('#libraryEditorSync').disabled = !!draft.isNew;
    q('#libraryEditorSync').title = draft.isNew ? 'Save the library first' : 'Sync only this library now';
    const deleteButton = q('#libraryEditorDelete');
    deleteButton.style.display = draft.isNew ? 'none' : '';
    const isLastLibrary = discoverLibrariesEntries.length <= 1;
    deleteButton.disabled = !draft.isNew && isLastLibrary;
    deleteButton.title = isLastLibrary ? 'At least one library must remain' : 'Delete this library';
    const saveLabel = q('#libraryEditorSave').querySelector('span');
    if (saveLabel) {
        saveLabel.textContent = draft.isNew
            ? '💾 Add library'
            : (pendingLibraryDrafts.size > 0 ? '💾 Save all changes' : '💾 Save library');
    }
}

// Put the editor div where it belongs: inside the open card (or the unsaved draft's card), else parked hidden in its host.
function attachLibraryEditor(page) {
    const editor = libraryEditorElement || page.querySelector('#libraryEditor');
    const host = page.querySelector('#libraryEditorHost');
    if (!editor || !host) return;
    libraryEditorElement = editor;
    if (!libraryEditorDraft) {
        editor.style.display = 'none';
        if (editor.parentElement !== host) host.appendChild(editor);
        libraryEditorVisible = false;
        return;
    }
    let target = host;
    const card = libraryEditorCard(page, libraryEditorDraft.isNew ? libraryEditorDraft.library.name : libraryEditorOpenName);
    if (card) {
        target = card;
        card.classList.add('open');
    }
    if (editor.parentElement !== target) target.appendChild(editor);
    editor.style.display = 'block';
    libraryEditorVisible = true;
    renderLibraryEditorFields(page);
}

function closeLibraryEditor(page, discard) {
    const wasNew = libraryEditorDraft && libraryEditorDraft.isNew;
    const openName = libraryEditorOpenName;
    if (!discard && libraryEditorDraft && !libraryEditorDraft.isNew) {
        stashCurrentLibraryDraft(page);
    }
    libraryEditorDraft = null;
    libraryEditorOpenName = null;
    libraryEditorVisible = false;
    returnNetworksToGlobal(page);
    const confirmBox = page.querySelector('#libraryEditorDeleteConfirm');
    if (confirmBox) confirmBox.style.display = 'none';
    const card = openName ? libraryEditorCard(page, openName) : null;
    if (card) card.classList.remove('open');
    attachLibraryEditor(page);
    updateLibraryUnsavedBar(page);
    if (wasNew || pendingLibraryDrafts.size > 0) renderDiscoverLibraries(page);
}

// Gear click: one editor at a time; clicking the open card's gear closes it.
// Switching between libraries stashes unsaved changes in pendingLibraryDrafts instead of losing them.
function openLibraryEditorFor(page, name) {
    const key = String(name || '').toLowerCase();
    if (libraryEditorDraft && libraryEditorOpenName && libraryEditorOpenName.toLowerCase() === key) {
        closeLibraryEditor(page);
        return;
    }
    const entry = discoverLibrariesEntries.find(function (e) {
        return String(e.name || (e.library && e.library.name) || '').toLowerCase() === key;
    });
    if (!entry) return;
    closeLibraryEditor(page);
    const stashed = pendingLibraryDrafts.get(key);
    libraryEditorDraft = stashed || {
        isNew: false,
        originalName: entry.name || entry.library?.name,
        wasDefault: !!(entry.library && (entry.library.isDefault ?? false)),
        entry: entry,
        library: JSON.parse(JSON.stringify(entry.library || {}))
    };
    libraryEditorOpenName = libraryEditorDraft.originalName;
    attachLibraryEditor(page);
    scrollToElement('libraryEditor');
}

// Decision 7 + D1/D2: copy type, networks, pages, rating and retention from the Default library;
// Trending never gets networks; Top rated floors at 300 votes, New releases at 30.
function templateLibraryDraft(templateKey) {
    const template = LIBRARY_TEMPLATES[templateKey];
    const config = window.configJellyBridge || {};
    const defaultEntry = discoverLibrariesEntries.find(function (e) { return e.library && (e.library.isDefault ?? false); })
        || discoverLibrariesEntries[0];
    const dl = (defaultEntry && defaultEntry.library) || {};
    const type = dl.libraryType || 'All';
    const trending = templateKey === 'Trending';

    const used = discoverLibrariesEntries.map(function (e) { return String(e.name || (e.library && e.library.name) || '').toLowerCase(); });
    let name = withTypeSuffix(template.label, type);
    for (let n = 2; used.includes(name.toLowerCase()); n++) name = withTypeSuffix(template.label + ' ' + n, type);

    const draft = {
        name: name,
        listType: templateKey,
        libraryType: type,
        networkIds: [], // task 10: a new library starts with no networks = Seerr's whole list ("Customize networks" opens the picker)
        isDefault: false,
        isEnabled: true,
        pages: dl.pages ?? config.MaxDiscoverPages ?? null,
        minimumRating: trending ? null : (dl.minimumRating ?? config.MinimumRating ?? null),
        minimumVotes: trending ? null : (dl.minimumVotes ?? config.MinimumVotes ?? null),
        retentionDays: trending ? null : (dl.retentionDays ?? config.MaxRetentionDays ?? null),
        order: template.order
    };
    if (template.minimumVotesFloor) draft.minimumVotes = template.minimumVotesFloor;
    return draft;
}

function createLibraryFromTemplate(page, templateKey) {
    if (!LIBRARY_TEMPLATES[templateKey]) return;
    const picker = page.querySelector('#libraryTemplatePicker');
    if (picker) picker.style.display = 'none';
    closeLibraryEditor(page);
    libraryEditorDraft = { isNew: true, originalName: null, wasDefault: false, entry: null, library: templateLibraryDraft(templateKey) };
    libraryEditorOpenName = null;
    renderDiscoverLibraries(page);
    scrollToElement('libraryEditor');
}

function postLibrariesList(list) {
    return ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/Libraries'),
        type: 'POST',
        data: JSON.stringify(list),
        contentType: 'application/json',
        dataType: 'json'
    });
}

// Networks the editor moved in but the global NetworkMap doesn't know yet: merge them in, because
// LibraryScope resolves each library's networkIds against the global NetworkMap.
function saveEditorNetworkMapUnion(page) {
    const slot = page.querySelector('#libraryEditorNetworksSlot');
    const container = page.querySelector('#networkServicesContainer');
    if (!slot || !container || !slot.contains(container)) return Promise.resolve();
    const options = parseNetworkOptions(page.querySelector('#activeNetworks').options);
    const config = window.configJellyBridge || {};
    const current = Array.isArray(config.NetworkMap) ? config.NetworkMap : ((config.ConfigDefaults && config.ConfigDefaults.NetworkMap) || []);
    const missing = options.filter(function (option) {
        return option && option.id !== undefined && !current.some(function (network) { return network && network.id === option.id; });
    });
    if (missing.length === 0) return Promise.resolve();
    return librariesApi('POST', 'JellyBridge/PluginConfiguration', { NetworkMap: current.concat(missing) }).then(function (result) {
        if (result && result.success === false) throw new Error(result.error || 'Failed to save the networks');
        config.NetworkMap = current.concat(missing);
        window.configJellyBridge = config;
    });
}

// Save path (task 9b): ONE POST of the whole list. The server's reconciler applies the change — a rename carries
// the transient `renamedFrom` (old name) on the renamed entry, a new library is simply a new entry (the reconciler
// creates its folder and Jellyfin library and syncs it), a type change re-creates the Jellyfin library. The page
// no longer calls Rename / Create / POST /Library/VirtualFolders/Name itself. Networks the editor added to the
// picker are merged into the global NetworkMap FIRST, because the sync inside the POST resolves networkIds
// against it.
function saveLibraryEditor(page) {
    if (libraryEditorDraft) {
        syncLibraryEditorDraft(page);
        if (!libraryEditorDraft.isNew) {
            stashCurrentLibraryDraft(page);
        }
    }
    if (!libraryEditorDraft && pendingLibraryDrafts.size === 0) return;

    const newDraft = (libraryEditorDraft && libraryEditorDraft.isNew) ? libraryEditorDraft : null;
    const allDrafts = Array.from(pendingLibraryDrafts.values());
    if (newDraft) allDrafts.push(newDraft);

    for (const d of allDrafts) {
        if (!d.library || !d.library.name) {
            DisplayMessage('❌ Every library needs a name.');
            return;
        }
        if ((d.library.isDefault ?? false) && (d.library.libraryType || 'All') !== 'All') {
            DisplayMessage('❌ The Search library ("' + d.library.name + '") must have Type = All (Movies and Series).');
            return;
        }
    }

    // Identify which library (if any) newly claimed Search in this batch
    const claimedSearchDraft = allDrafts.find(function (d) { return !!(d.library && d.library.isDefault); });
    const claimedSearchKey = claimedSearchDraft
        ? (claimedSearchDraft.isNew ? '__new__' : String(claimedSearchDraft.originalName || '').toLowerCase())
        : null;

    const toPayload = function (lib) {
        return {
            name: lib.name,
            listType: lib.listType,
            libraryType: lib.libraryType,
            networkIds: Array.isArray(lib.networkIds) ? lib.networkIds.slice() : [],
            isDefault: !!(lib.isDefault ?? false),
            isEnabled: (lib.isDefault ?? false) ? true : (lib.isEnabled ?? true),
            pages: lib.pages ?? null,
            minimumRating: lib.minimumRating ?? null,
            minimumVotes: lib.minimumVotes ?? null,
            retentionDays: lib.retentionDays ?? null,
            order: lib.order ?? 'AsList',
            markMediaPlayed: !!(lib.markMediaPlayed ?? false)
        };
    };

    const list = discoverLibrariesEntries.map(function (entry) {
        const key = String(entry.name || (entry.library && entry.library.name) || '').toLowerCase();
        let out = JSON.parse(JSON.stringify(entry.library || {}));
        const d = pendingLibraryDrafts.get(key);
        if (d) {
            const edited = toPayload(d.library);
            const nameChanged = d.library.name.toLowerCase() !== key;
            out = Object.assign(out, edited);
            if (nameChanged) out.renamedFrom = entry.name;
        } else if (claimedSearchKey !== null) {
            out.isDefault = false;
        }
        return out;
    });
    if (newDraft) list.push(toPayload(newDraft.library));

    const saveButton = page.querySelector('#libraryEditorSave');
    const saveAllButton = page.querySelector('#saveAllLibrariesButton');
    if (saveButton) saveButton.disabled = true;
    if (saveAllButton) saveAllButton.disabled = true;
    Dashboard.showLoadingMsg();
    clearLibraryResult();
    startSyncWaitNotice(page); // task 7: the save waits on the sync lock

    saveEditorNetworkMapUnion(page).then(function () {
        return postLibrariesList(list);
    }).then(function (result) {
        const shown = librarySaveResultLine(result, 'Libraries saved.');
        pendingLibraryDrafts.clear();
        closeLibraryEditor(page, true);
        return loadDiscoverLibraries(page).then(function () {
            if (newDraft) watchLibraryFilling(page, newDraft.library.name);
            showLibraryResult(shown.line, shown.details, shown.error);
        });
    }).catch(function (error) {
        const label = newDraft ? newDraft.library.name : (libraryEditorDraft ? libraryEditorDraft.library.name : 'libraries');
        return handleLibraryError(error, 'save "' + label + '"').then(function () {
            renderDiscoverLibraries(page);
        });
    }).finally(function () {
        stopSyncWaitNotice(page);
        Dashboard.hideLoadingMsg();
        if (saveButton) saveButton.disabled = false;
        if (saveAllButton) saveAllButton.disabled = false;
    });
}

// Duplicate: copies every setting to "<name> copy" (unique ignoring case), opens it unsaved.
function duplicateLibraryEditorDraft(page) {
    if (!libraryEditorDraft) return;
    syncLibraryEditorDraft(page);
    const src = libraryEditorDraft.library;
    const used = discoverLibrariesEntries.map(function (e) { return String(e.name || (e.library && e.library.name) || '').toLowerCase(); });
    used.push(String(src.name || '').toLowerCase());
    let candidate = src.name + ' copy';
    for (let n = 2; used.includes(candidate.toLowerCase()); n++) candidate = src.name + ' copy ' + n;
    const copy = JSON.parse(JSON.stringify(src));
    copy.name = candidate;
    copy.isDefault = false;
    copy.lastSyncedListType = null; // a copy has never synced against a list
    closeLibraryEditor(page);
    libraryEditorDraft = { isNew: true, originalName: null, wasDefault: false, entry: null, library: copy };
    libraryEditorOpenName = null;
    renderDiscoverLibraries(page);
    scrollToElement('libraryEditor');
}

function performDeleteLibrary(page, button) {
    const draft = libraryEditorDraft;
    if (!draft || draft.isNew) return;
    const name = draft.originalName;
    const deleteFiles = page.querySelector('#libraryEditorDeleteFiles').checked;
    const confirmBox = page.querySelector('#libraryEditorDeleteConfirm');
    if (confirmBox) confirmBox.style.display = 'none';
    if (button) button.disabled = true;
    Dashboard.showLoadingMsg();
    clearLibraryResult();
    librariesApi('DELETE', 'JellyBridge/Libraries/' + encodeURIComponent(name) + '?deleteFiles=' + (deleteFiles ? 'true' : 'false'))
        .then(function (result) {
            showLibraryResult('✅ ' + ((result && result.message) || ('Deleted library "' + name + '".')), '', false);
            closeLibraryEditor(page);
            return loadDiscoverLibraries(page);
        })
        .catch(function (error) { return handleLibraryError(error, 'delete the library "' + name + '"'); })
        .finally(function () {
            Dashboard.hideLoadingMsg();
            if (button) button.disabled = false;
        });
}

function performLibrarySyncNow(page) {
    const draft = libraryEditorDraft;
    if (!draft || draft.isNew) return;
    const name = draft.originalName;
    Dashboard.confirm({
        title: 'Sync this library',
        text: 'Run the Discover sync for "' + name + '" now?',
        confirmText: '🔄 Sync now',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', function (confirmed) {
        if (!confirmed) return;
        const button = page.querySelector('#libraryEditorSync');
        if (button) button.disabled = true;
        Dashboard.showLoadingMsg();
        clearLibraryResult();
        startSyncWaitNotice(page); // task 7: the sync waits on the same lock
        let syncAnswer = null;
        let failed = false;
        librariesApi('POST', 'JellyBridge/Libraries/' + encodeURIComponent(name) + '/Sync')
            .then(function (result) { syncAnswer = result; })
            .catch(function (error) { failed = true; return handleLibraryError(error, 'sync the library "' + name + '"'); })
            .then(function () {
                stopSyncWaitNotice(page);
                Dashboard.hideLoadingMsg();
                if (button) button.disabled = false;
                // also refreshes lastSync in the strip (5c review fix 6) and the title count the short line reports
                return loadDiscoverLibraries(page);
            })
            .then(function () {
                if (!failed) showLibrarySyncResult(syncAnswer, 'Sync finished.', name);
            });
    });
}

function performCreateLibrary(page, name, button) {
    if (button) button.disabled = true;
    Dashboard.showLoadingMsg();
    clearLibraryResult();
    startSyncWaitNotice(page); // task 7: Create syncs the library before it answers
    librariesApi('POST', 'JellyBridge/Libraries/' + encodeURIComponent(name) + '/Create')
        .then(function (result) {
            showLibraryResult('✅ ' + ((result && result.message) || ('Library "' + name + '" is ready.')), (result && result.syncMessage) || '', false);
            // Task 7: Create filled the library server-side (sync + targeted refresh); show "Filling…" on
            // the card until the first titles land, re-polling every 5 s for up to 2 min.
            watchLibraryFilling(page, name);
        })
        .catch(function (error) { return handleLibraryError(error, 'create the library "' + name + '"'); })
        .finally(function () {
            stopSyncWaitNotice(page);
            Dashboard.hideLoadingMsg();
            loadDiscoverLibraries(page);
        });
}

// Bind the static editor, template picker, and their buttons once per page view.
function initializeLibraryEditorBindings(page) {
    const picker = page.querySelector('#libraryTemplatePicker');
    const addLibraryButton = page.querySelector('#addLibraryButton');
    if (picker && addLibraryButton) {
        addLibraryButton.addEventListener('click', function () {
            if (!librariesAreMigrated()) return;
            picker.style.display = 'block';
            scrollToElement('libraryTemplatePicker');
        });
        picker.querySelectorAll('button.libraryTemplate').forEach(function (button) {
            button.addEventListener('click', function () {
                createLibraryFromTemplate(page, this.getAttribute('data-template'));
            });
        });
        const pickerCancel = page.querySelector('#libraryTemplatePickerCancel');
        if (pickerCancel) {
            pickerCancel.addEventListener('click', function () { picker.style.display = 'none'; });
        }
    }

    const resultClose = page.querySelector('#libraryResultClose');
    if (resultClose) resultClose.addEventListener('click', function () { clearLibraryResult(); });

    const editor = libraryEditorElement = page.querySelector('#libraryEditor');
    if (!editor) return;

    editor.querySelector('#libraryEditorName').addEventListener('input', function () {
        const hint = editor.querySelector('#libraryEditorFolderHint');
        if (hint) hint.textContent = sanitizeFolderName(this.value) || '…';
        updateLibraryEditorRecreateWarning(page);
    });

    editor.querySelector('#libraryEditorList').addEventListener('change', function () {
        if (!libraryEditorDraft) return;
        syncLibraryEditorDraft(page);
        libraryEditorDraft.library.listType = this.value;
        if (this.value === 'Trending') libraryEditorDraft.library.networkIds = [];
        const template = LIBRARY_TEMPLATES[this.value];
        libraryEditorDraft.library.order = template ? template.order : 'AsList';
        renderLibraryEditorFields(page);
    });

    editor.querySelector('#libraryEditorType').addEventListener('change', function () {
        if (!libraryEditorDraft) return;
        const nameInput = editor.querySelector('#libraryEditorName');
        nameInput.value = withTypeSuffix(nameInput.value, this.value);
        libraryEditorDraft.library.libraryType = this.value;
        libraryEditorDraft.library.name = nameInput.value.trim();
        const defaultBox = editor.querySelector('#libraryEditorDefault');
        if (this.value !== 'All' && defaultBox && defaultBox.checked) {
            defaultBox.checked = false;
            libraryEditorDraft.library.isDefault = false;
            const help = editor.querySelector('#libraryEditorDefaultHelp');
            if (help) help.textContent = 'Search unchecked: Search library requires Type = All (Movies and Series).';
        }
        const hint = editor.querySelector('#libraryEditorFolderHint');
        if (hint) hint.textContent = sanitizeFolderName(nameInput.value) || '…';
        updateLibraryEditorRecreateWarning(page);
    });

    editor.querySelector('#libraryEditorDefault').addEventListener('change', function () {
        const help = editor.querySelector('#libraryEditorDefaultHelp');
        if (this.checked) {
            const typeSelect = editor.querySelector('#libraryEditorType');
            if (typeSelect && typeSelect.value !== 'All') {
                typeSelect.value = 'All';
                const nameInput = editor.querySelector('#libraryEditorName');
                nameInput.value = withTypeSuffix(nameInput.value, 'All');
                if (libraryEditorDraft) {
                    libraryEditorDraft.library.libraryType = 'All';
                    libraryEditorDraft.library.name = nameInput.value.trim();
                }
                const hint = editor.querySelector('#libraryEditorFolderHint');
                if (hint) hint.textContent = sanitizeFolderName(nameInput.value) || '…';
                updateLibraryEditorRecreateWarning(page);
            }
        }
        if (help) {
            help.textContent = this.checked
                ? 'This is the Search library (Type set to All). Uncheck to disable Jellyseerr search integration.'
                : 'Search integration will be off unless another library is marked as the Search library.';
        }
    });

    // Coming soon + networks warning: moveNetworks mutates the selects without firing change events.
    const networksSlot = editor.querySelector('#libraryEditorNetworksSlot');
    const refreshWarningSoon = function () { setTimeout(function () { updateLibraryEditorNetworksWarning(page); }, 0); };
    networksSlot.addEventListener('click', refreshWarningSoon);
    networksSlot.addEventListener('dblclick', refreshWarningSoon);

    editor.querySelector('#libraryEditorCustomizeNetworks').addEventListener('click', function () {
        if (!libraryEditorDraft) return;
        syncLibraryEditorDraft(page);
        libraryEditorDraft.networksCustomize = true;
        renderLibraryEditorFields(page);
    });

    const resetNetworksBtn = editor.querySelector('#libraryEditorResetNetworks');
    if (resetNetworksBtn) {
        resetNetworksBtn.addEventListener('click', function () {
            if (!libraryEditorDraft) return;
            syncLibraryEditorDraft(page);
            libraryEditorDraft.library.networkIds = [];
            libraryEditorDraft.networksCustomize = false;
            renderLibraryEditorFields(page);
        });
    }

    const saveAllBtn = page.querySelector('#saveAllLibrariesButton');
    if (saveAllBtn) saveAllBtn.addEventListener('click', function () { saveLibraryEditor(page); });
    const discardAllBtn = page.querySelector('#discardAllLibrariesButton');
    if (discardAllBtn) {
        discardAllBtn.addEventListener('click', function () {
            pendingLibraryDrafts.clear();
            closeLibraryEditor(page, true);
            renderDiscoverLibraries(page);
        });
    }

    // Warn before leaving the plugin page with unsaved library edits
    window.addEventListener('beforeunload', function (event) {
        if (libraryEditorVisible && libraryEditorDraft && !libraryEditorDraft.isNew) {
            stashCurrentLibraryDraft(page);
        }
        if (hasPendingLibraryEdits()) {
            event.preventDefault();
            event.returnValue = '';
        }
    });
    page.addEventListener('viewbeforehide', function () {
        if (libraryEditorVisible && libraryEditorDraft && !libraryEditorDraft.isNew) {
            stashCurrentLibraryDraft(page);
        }
        if (hasPendingLibraryEdits() && window.confirm('You have unsaved Discover library changes. Click OK to save them before leaving, or Cancel to discard.')) {
            saveLibraryEditor(page);
        } else {
            pendingLibraryDrafts.clear();
        }
    });

    editor.querySelector('#libraryEditorSave').addEventListener('click', function () { saveLibraryEditor(page); });
    editor.querySelector('#libraryEditorDuplicate').addEventListener('click', function () { duplicateLibraryEditorDraft(page); });
    editor.querySelector('#libraryEditorSync').addEventListener('click', function () { performLibrarySyncNow(page); });
    editor.querySelector('#libraryEditorCancel').addEventListener('click', function () { closeLibraryEditor(page); });
    editor.querySelector('#libraryEditorDelete').addEventListener('click', function () {
        if (!libraryEditorDraft || libraryEditorDraft.isNew) return;
        const confirmBox = editor.querySelector('#libraryEditorDeleteConfirm');
        confirmBox.style.display = confirmBox.style.display === 'none' ? 'block' : 'none';
    });
    editor.querySelector('#libraryEditorDeleteConfirmCancel').addEventListener('click', function () {
        editor.querySelector('#libraryEditorDeleteConfirm').style.display = 'none';
    });
    editor.querySelector('#libraryEditorDeleteConfirmYes').addEventListener('click', function () {
        performDeleteLibrary(page, this);
    });
}

// ==========================================
// IMPORT DISCOVER CONTENT FUNCTIONS
// ==========================================

function initializeImportContent(page) {
    const config = window.configJellyBridge || {};
    
    const activeNetworksSelect = page.querySelector('#activeNetworks');
    const availableNetworksSelect = page.querySelector('#availableNetworks');
    const activeNetworkSearch = page.querySelector('#activeNetworkSearch');
    const availableNetworkSearch = page.querySelector('#availableNetworkSearch');
    const addSelectedNetworksButton = page.querySelector('#addSelectedNetworks');
    const removeSelectedNetworksButton = page.querySelector('#removeSelectedNetworks');
    const clearActiveNetworkSearch = page.querySelector('#clearActiveNetworkSearch');
    const clearAvailableNetworkSearch = page.querySelector('#clearAvailableNetworkSearch');
    
    // Populate region settings
    const regionSelect = config.Region || config.ConfigDefaults.Region;
    populateRegion(page, [{ iso_3166_1: regionSelect }], regionSelect);
    
    // Load active networks from saved configuration
    // If NetworkMap is null/undefined, fall back to defaults; if it's an empty array, keep it empty
    const defaultNetworkMap = (config.ConfigDefaults && Array.isArray(config.ConfigDefaults.NetworkMap)) ? config.ConfigDefaults.NetworkMap : [];
    const activeNetworksSource = Array.isArray(config.NetworkMap) ? config.NetworkMap : defaultNetworkMap;
    populateSelectWithNetworks(activeNetworksSelect, activeNetworksSource);
    sortSelectOptions(activeNetworksSelect);
    
    // Update available networks with default networks that aren't already active
    updateAvailableNetworks(page);
    
    // Search functionality
    activeNetworkSearch.addEventListener('input', function() {
        filterSelect(activeNetworksSelect, this.value);
        updateClearButtonVisibility(clearActiveNetworkSearch, this.value);
    });
    
    availableNetworkSearch.addEventListener('input', function() {
        filterSelect(availableNetworksSelect, this.value);
        updateClearButtonVisibility(clearAvailableNetworkSearch, this.value);
    });
    
    // Clear button functionality
    clearActiveNetworkSearch.addEventListener('click', function() {
        activeNetworkSearch.value = '';
        filterSelect(activeNetworksSelect, '');
        updateClearButtonVisibility(clearActiveNetworkSearch, '');
        activeNetworkSearch.focus();
    });
    
    clearAvailableNetworkSearch.addEventListener('click', function() {
        availableNetworkSearch.value = '';
        filterSelect(availableNetworksSelect, '');
        updateClearButtonVisibility(clearAvailableNetworkSearch, '');
        availableNetworkSearch.focus();
    });
    
    // Initialize clear button visibility
    updateClearButtonVisibility(clearActiveNetworkSearch, activeNetworkSearch.value);
    updateClearButtonVisibility(clearAvailableNetworkSearch, availableNetworkSearch.value);
    
    // Add/Remove functionality
    addSelectedNetworksButton.addEventListener('click', function() {
        moveNetworks(availableNetworksSelect, activeNetworksSelect);
    });
    
    removeSelectedNetworksButton.addEventListener('click', function() {
        moveNetworks(activeNetworksSelect, availableNetworksSelect);
    });
    
    // Double-click to move items
    availableNetworksSelect.addEventListener('dblclick', function() {
        moveNetworks(availableNetworksSelect, activeNetworksSelect);
    });
    
    activeNetworksSelect.addEventListener('dblclick', function() {
        moveNetworks(activeNetworksSelect, availableNetworksSelect);
    });
    
    // Add refresh available networks button functionality
    const refreshAvailableButton = page.querySelector('#refreshAvailableNetworks');
    if (refreshAvailableButton) {
        refreshAvailableButton.addEventListener('click', function() {
            const config = window.configJellyBridge || {};
            if(config.JellyseerrUrl != page.querySelector('#JellyseerrUrl').value){
                DisplayMessage('❗ Jellyseerr connection information has changed. Please save your settings and try again.');
                scrollToElement('saveConfig');
                return;
            }
            Dashboard.showLoadingMsg();
            loadAvailableNetworks(page)
            .then(function(availableNetworks) {
                if (availableNetworks) {
                    DisplayMessage(`✅ Refreshed available networks`);
                    scrollToElement('availableNetworksSelectBox');
                }
            }).catch(function() {
                DisplayMessage('❌ Failed to refresh available networks (try Test Connection to Jellyseerr first)');
                scrollToElement('testConnection');
            }).finally(function() {
                Dashboard.hideLoadingMsg();
            });
        });
    }
    
    // Set Max Discover Pages and Max Retention Days
    setInputField(page, 'MaxDiscoverPages');
    setInputField(page, 'MaxRetentionDays');
    setInputField(page, 'MinimumRating');
    setInputField(page, 'MinimumVotes');

    // Add sync discover button functionality
    const syncButton = page.querySelector('#syncDiscover');
    if (syncButton) {
        syncButton.addEventListener('click', function () {
            performSyncImportContent(page);
        });
    }

    // Add reset plugin config button functionality
    const resetPluginConfigButton = page.querySelector('#resetPluginConfig');
        if (resetPluginConfigButton) {
        resetPluginConfigButton.addEventListener('click', function () {
            performPluginReset(page);
        });
    }

    // Add recycle library data button functionality
    const recycleLibraryButton = page.querySelector('#recycleLibraryData');
        if (recycleLibraryButton) {
        recycleLibraryButton.addEventListener('click', function () {
            performRecycleLibraryData(page);
        });
    }

    // Add refresh networks button functionality
    const refreshButton = page.querySelector('#refreshWatchRegions');
    if (refreshButton) {
        refreshButton.addEventListener('click', function() {
            const config = window.configJellyBridge || {};
            if(config.JellyseerrUrl != page.querySelector('#JellyseerrUrl').value){
                DisplayMessage('❗ Jellyseerr connection information has changed. Please save your settings and try again.');
                scrollToElement('saveConfig');
                return;
            }
            Dashboard.showLoadingMsg();
            loadRegions(page).then(function() {
                DisplayMessage('✅ Refreshed regions');
                scrollToElement('selectWatchRegion');
            }).catch(function() {
                DisplayMessage('❌ Failed to refresh available networks (try Test Connection to Jellyseerr first)');
                scrollToElement('testConnection');
            }).finally(function() {
                Dashboard.hideLoadingMsg();
            });
        });
    }

    // 5c: on migrated servers each library's editor owns the networks, pages, rating and retention
    // settings; hide the global ones and park the networks picker in its return slot.
    applyGlobalLibraryFieldsVisibility(page);
}

function performSyncImportContent(page) {
    const syncButton = page.querySelector('#syncDiscover');
    
    // Show confirmation dialog for saving settings before sync
    Dashboard.confirm({
        title: 'Confirm Save',
        text: 'Settings will be saved before starting discover sync.',
        confirmText: '💾 Save & Sync 📥',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', (confirmed) => {
        if (confirmed) {
            syncButton.disabled = true;
            // Save settings first, then sync
            Dashboard.showLoadingMsg();
            
            const syncDiscoverResult = page.querySelector('#syncDiscoverResult');
            savePluginConfiguration(page).then(function(result) {
                // Show loading message in the sync result textbox
                syncDiscoverResult.style.display = 'block';
                appendToResultBox(syncDiscoverResult, '🔄 Syncing library...', true);
                appendToResultBox(syncDiscoverResult, "⏳ " + new Date().toLocaleTimeString());
                
                Dashboard.processPluginConfigurationUpdateResult(result);
                // sync if confirmed
                Dashboard.showLoadingMsg();
                return ApiClient.ajax({
                    url: ApiClient.getUrl('JellyBridge/SyncDiscover'),
                    type: 'POST',
                    data: '{}',
                    contentType: 'application/json',
                    dataType: 'json'
                }).then(function(syncData) {
                    appendToResultBox(syncDiscoverResult, '\n' + (syncData.result || 'No result available'));
                    scrollToElement('syncDiscoverResult');
                }).catch(function(error) {
                    DisplayMessage('❌ Sync failed: ' + (error?.message || 'Unknown error'));
                    
                    let resultText = `\nDiscover Sync Results:\n`;
                    resultText += `❌ Folder structure creation failed: ${error?.message || 'Unknown error'}\n`;
                    
                    appendToResultBox(syncDiscoverResult, resultText);
                    scrollToElement('syncDiscoverResult');
                });
            }).catch(function(error) {
                DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
                scrollToElement('jellyBridgeConfigurationForm');
            }).finally(function() {
                appendToResultBox(syncDiscoverResult, "⏰ " + new Date().toLocaleTimeString());
                Dashboard.hideLoadingMsg();
                syncButton.disabled = false;
            });
        }
    });
}

// Helper functions for Import Discover Content
function parseNetworkOptions(options) {
    return Array.from(options).map(option => {
        const networkObj = {};
        // Extract all data attributes
        Array.from(option.attributes).forEach(attr => {
            if (attr.name.startsWith('data-int-')) {
                const propName = attr.name.replace('data-int-', '');
                networkObj[propName] = parseInt(attr.value);
            } else if (attr.name.startsWith('data-str-')) {
                const propName = attr.name.replace('data-str-', '');
                networkObj[propName] = attr.value;
            }
        });
        return networkObj;
    });
}

function updateAvailableNetworks(page, networkMap = []) {
    const config = window.configJellyBridge || {};
    
    const availableNetworksSelect = page.querySelector('#availableNetworks');
    
    // Get currently active network objects by extracting data attributes from options
    const activeNetworksSelect = page.querySelector('#activeNetworks');
    const activeNetworks = parseNetworkOptions(activeNetworksSelect.options);
    
    // Get default network map from global config
    const defaultNetworkMap = config?.ConfigDefaults?.NetworkMap || [];
    
    // Combine default networks with API networks from parameter
    const combinedNetworks = [...defaultNetworkMap, ...networkMap];
    
    // Filter out active networks by ID
    const availableNetworks = combinedNetworks.filter(network => 
        network && network.id && !activeNetworks.some(active => active.id === network.id)
    );
    
    // Update the available networks select
    populateSelectWithNetworks(availableNetworksSelect, availableNetworks);
    
    // Sort the available networks by name (value)
    sortSelectOptions(availableNetworksSelect);

    return availableNetworks;
}

function updateClearButtonVisibility(clearButton, searchValue) {
    if (searchValue && searchValue !== '') {
        clearButton.style.display = 'flex';
    } else {
        clearButton.style.display = 'none';
    }
}

function loadAvailableNetworks(page) {
    const region = page.querySelector('#selectWatchRegion').value;
    
    return ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/Networks', { region: region }),
        type: 'GET',
        dataType: 'json'
    }).then(function(response) {
        if (response && Array.isArray(response)) {
            // Use updateAvailableNetworks to handle the rest
            return Promise.resolve(updateAvailableNetworks(page, response));
        }
        // do not catch errors, let the caller handle them
    });
}

function populateSelectWithNetworks(selectElement, networks) {
    selectElement.innerHTML = '';
    
    // Handle different input formats
    const networkList = Array.isArray(networks) ? networks : [];
    const seenIds = new Set();
    
    networkList.forEach(network => {
        const option = document.createElement('option');
        
        // Check if network has the expected format
        if (network && network.id !== undefined) {
            // Skip if we've already seen this ID
            if (seenIds.has(network.id)) {
                return;
            }
            seenIds.add(network.id);

            // Network object with id
            option.value = network.id.toString();
            const displayText = `${network.displayPriority.toString().padStart(3, ' ')}. ${network.name} (${network.id})${network.country ? ` [${network.country}]` : ''}`;
            option.textContent = displayText;
            option.title = displayText; // Add hover tooltip
            
            // Store ALL properties as data attributes with proper prefixes
            Object.keys(network).forEach(key => {
                if (network[key] !== undefined && network[key] !== null) {
                    // Determine if it's an integer or string
                    if (typeof network[key] === 'number' && Number.isInteger(network[key])) {
                        option.setAttribute(`data-int-${key}`, network[key].toString());
                    } else {
                        option.setAttribute(`data-str-${key}`, network[key]);
                    }
                }
            });
            
            selectElement.appendChild(option);
        } else {
            // Invalid network format
            DisplayMessage(`❌ ERROR: Invalid network format: ${JSON.stringify(network)}. Expected format: { id: number, name: string }`);
        }
    });
}

function filterSelect(selectElement, searchTerm) {
    const options = Array.from(selectElement.options);
    options.forEach(option => {
        const text = option.textContent.toLowerCase();
        const search = searchTerm.toLowerCase();
        option.style.display = text.includes(search) ? 'block' : 'none';
    });
}

function moveNetworks(fromSelect, toSelect) {
    const selectedOptions = Array.from(fromSelect.selectedOptions);
    const movedValues = [];
    
    selectedOptions.forEach(option => {
        // Check if this option already exists in the destination
        const existingOption = Array.from(toSelect.options).find(existing => existing.value === option.value);
        if (existingOption) {
            // Option already exists, just remove from source
            option.remove();
            return;
        }
        
        // Track the value of the moved item
        movedValues.push(option.value);
        
        // Add to destination
        const newOption = document.createElement('option');
        newOption.value = option.value;
        newOption.textContent = option.textContent;
        
        // Copy ALL data attributes generically
        Object.keys(option.dataset).forEach(dataKey => {
            newOption.dataset[dataKey] = option.dataset[dataKey];
        });
        
        toSelect.appendChild(newOption);
        
        // Remove from source
        option.remove();
    });
    
    // Sort destination select to maintain alphabetical order
        sortSelectOptions(toSelect);
    
    // Select the newly moved items in the destination
    movedValues.forEach(value => {
        const newOption = Array.from(toSelect.options).find(option => option.value === value);
        if (newOption) {
            newOption.selected = true;
        }
    });
}

function sortSelectOptions(selectElement) {
    const options = Array.from(selectElement.options);
    options.sort((a, b) => {
        // Sort by the display values (textContent)
        return (a.textContent || '') > (b.textContent || '') ? 1 : -1;
    });
    
    // Clear and re-add sorted options
    selectElement.innerHTML = '';
    options.forEach(option => {
        selectElement.appendChild(option);
    });
}

function populateRegion(page, regionValues, initialValue = null) {
    const config = window.configJellyBridge || {};
    const regionSelect = page.querySelector('#selectWatchRegion');

    // Create a Map to store unique regions (ISO code as key, region object as value)
    const uniqueRegions = new Map();
    
    // First, add existing options to the map
    Array.from(regionSelect.options).forEach(option => {
        uniqueRegions.set(option.value, {
            iso_3166_1: option.value,
            textContent: option.textContent
        });
    });
    
    // Then, overlay new region values over the existing set (this will overwrite duplicates)
    regionValues.forEach(region => {
        uniqueRegions.set(region.iso_3166_1, region);
    });
    
    // Clear existing options and rebuild from unique regions
    regionSelect.innerHTML = '';
    uniqueRegions.forEach(region => {
        const option = document.createElement('option');
        option.value = region.iso_3166_1;
        // Use existing textContent if available, otherwise format from region object
        option.textContent = region.textContent || (region.native_name ? `${region.native_name} (${region.iso_3166_1})` : region.iso_3166_1);
        regionSelect.appendChild(option);
    });
    
    // Sort the region options using our standard sorting function
    sortSelectOptions(regionSelect);
    
    // Set current value back to the original value
    regionSelect.value = initialValue;
}

function loadRegions(page) {
    return ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/Regions'),
        type: 'GET',
        dataType: 'json'
    }).then(function (data) {
        if (data && data.success && data.regions) {
            // When loading regions, set the current value to the selected value
            return Promise.resolve(populateRegion(page, data.regions, page.querySelector('#selectWatchRegion').value));
        }
    });
}

// ==========================================
// CUSTOMIZE PROMO VIDEO FUNCTIONS
// ==========================================


function initializeUploadPromo(page) {
    // Load initial status
    setInputField(page, 'CustomMoviesPromo');
    const CustomMoviesPromo = page.querySelector('#CustomMoviesPromo');
    const browseCustomMoviesPromo = page.querySelector('#browseCustomMoviesPromo');
    browseCustomMoviesPromo.addEventListener("click", function() {
        browseFolder(CustomMoviesPromo, "Select an Image File for the Movie Promo Video", true);
    });
    setInputField(page, 'DefaultMoviesPromo', true);

    setInputField(page, 'CustomSeriesPromo');
    const CustomSeriesPromo = page.querySelector('#CustomSeriesPromo');
    const browseCustomSeriesPromo = page.querySelector('#browseCustomSeriesPromo');
    browseCustomSeriesPromo.addEventListener("click", function() {
        browseFolder(CustomSeriesPromo, "Select an Image File for the Series Promo Video", true);
    });
    setInputField(page, 'DefaultSeriesPromo', true);
    setInputField(page, 'UseTitlePromos', true);

    setInputField(page, 'JellyBridgeTempDirectory');
    const JellyBridgeTempDirectory = page.querySelector('#JellyBridgeTempDirectory');
    const browseJellyBridgeTempDirectory = page.querySelector('#browseJellyBridgeTempDirectory');
    browseJellyBridgeTempDirectory.addEventListener("click", function() {
        browseFolder(JellyBridgeTempDirectory, "Select Promo Video Temp Directory");
    });

    loadPromoVideos(page);

    const inputPromoVideoDurationSeconds = page.querySelector('#PromoVideoDurationSeconds');
    if (inputPromoVideoDurationSeconds) {
        inputPromoVideoDurationSeconds.addEventListener('input', function() {
            if (this.value && parseInt(this.value) < 1) {
                this.value = '1';
            }
        });
    }
    
    // Send Discover Library Favorite Requests to Jellyseerr button functionality
    const customizePromoButton = page.querySelector('#generatePromoVideos');
    customizePromoButton.addEventListener('click', function() {
        performCustomizePromo(page);
    });
}

function loadPromoVideos(page) {
    const promoUrl = ApiClient.getUrl('JellyBridge/PromoVideos');
    
    const moviesPromoVideo = document.getElementById('moviesPromoVideo');
    // Add cache-busting parameter
    const moviesUrl = `${promoUrl}/movies?t=${Date.now()}`;
    moviesPromoVideo.innerHTML = `<source src="${moviesUrl}" type="video/mp4">`
        + 'Your browser does not support the video tag.';
    moviesPromoVideo.load();

    const seriesPromoVideo = document.getElementById('seriesPromoVideo');
    // Add cache-busting parameter
    const seriesUrl = `${promoUrl}/series?t=${Date.now()}`;
    seriesPromoVideo.innerHTML = `<source src="${seriesUrl}" type="video/mp4">`
        + 'Your browser does not support the video tag.';
    seriesPromoVideo.load();
}

function performCustomizePromo(page) {
    const customizePromoButton = page.querySelector('#generatePromoVideos');
    
    // Show confirmation dialog for saving settings before requesting content
    Dashboard.confirm({
        title: 'Confirm Save',
        text: 'Settings will be saved before generating JellyBridge Library promo videos.',
        confirmText: '💾 Save & Generate 🎥',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', (confirmed) => {
        if (confirmed) {
            customizePromoButton.disabled = true;
            // Save settings first, then request content
            Dashboard.showLoadingMsg();
            
            const generatePromoVideosResult = page.querySelector('#generatePromoVideosResult');
            savePluginConfiguration(page).then(function(result) {
                // Show loading message in the request result textbox
                generatePromoVideosResult.style.display = 'block';
                appendToResultBox(generatePromoVideosResult, '🔄 Generating JellyBridge Library Promo Videos...', true);
                appendToResultBox(generatePromoVideosResult, "⏳ " + new Date().toLocaleTimeString());
                
                Dashboard.processPluginConfigurationUpdateResult(result);
                // Request content if confirmed
                Dashboard.showLoadingMsg();
                return ApiClient.ajax({
                    url: ApiClient.getUrl('JellyBridge/PromoVideos'),
                    type: 'POST',
                    data: '{}',
                    contentType: 'application/json',
                    dataType: 'json'
                }).then(function(syncResult) {
                    appendToResultBox(generatePromoVideosResult, '\n' + (syncResult.result || 'No result available'));
                    scrollToElement('generatePromoVideosResult');
                    loadPromoVideos(page);
                }).catch(function(error) {
                    DisplayMessage('❌ Request JellyBridge Library Promo Videos failed: ' + (error?.message || 'Unknown error'));
                    
                    let resultText = `\nRequest JellyBridge Library Promo Videos Results:\n`;
                    resultText += `❌ Request failed: ${error?.message || 'Unknown error'}\n`;
                    
                    appendToResultBox(generatePromoVideosResult, resultText);
                    scrollToElement('generatePromoVideosResult');
                });
            }).catch(function(error) {
                DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
                scrollToElement('jellyBridgeConfigurationForm');
            }).finally(function() {
                appendToResultBox(generatePromoVideosResult, "⏰ " + new Date().toLocaleTimeString());
                Dashboard.hideLoadingMsg();
                customizePromoButton.disabled = false;
            });
        }
    });
}

// ==========================================
// SORT DISCOVER CONTENT FUNCTIONS
// ==========================================

function initializeSortContent(page) {
    const config = window.configJellyBridge || {};
    
    // Populate SortOrder dropdown from enum values
    const sortOrderSelect = page.querySelector('#selectSortOrder');
    if (sortOrderSelect) {
        sortOrderSelect.innerHTML = '';
        
        // Use the name as the value
        config.ConfigOptions.SortOrderOptions.forEach(option => {
            const optionElement = document.createElement('option');
            optionElement.value = option.Name;
            optionElement.textContent = option.Name;
            sortOrderSelect.appendChild(optionElement);
        });
        
        // Store selected value
        const sortOrderValue = config.SortOrder ?? config.ConfigDefaults?.SortOrder;
        sortOrderSelect.value = sortOrderValue;
    }
    
    // Set sort content form values with null handling
    setInputField(page, 'EnableAutomatedSortTask', true);
    setInputField(page, 'SortTaskIntervalHours');
    setInputField(page, 'MarkMediaPlayed', true);
    setInputField(page, 'EnableSortLibraryRefresh', true);

    // Add sort content button functionality
    const sortButton = page.querySelector('#sortContent');
    sortButton.addEventListener('click', function () {
        performSortContent(page);
    });
}

function performSortContent(page) {
    const sortButton = page.querySelector('#sortContent');
    
    // Show confirmation dialog for saving settings before sort
    Dashboard.confirm({
        title: 'Confirm Save',
        text: 'Settings will be saved before starting sort content.',
        confirmText: '💾 Save & Sort 🎲',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', (confirmed) => {
        if (confirmed) {
            sortButton.disabled = true;
            // Save settings first, then sort
            Dashboard.showLoadingMsg();
            
            const sortContentResult = page.querySelector('#sortContentResult');
            savePluginConfiguration(page).then(function(result) {
                // Show loading message in the sort result textbox
                const sortOrderSelect = page.querySelector('#selectSortOrder');
                const selectedOption = sortOrderSelect ? sortOrderSelect.options[sortOrderSelect.selectedIndex] : null;
                const algorithmName = selectedOption ? selectedOption.textContent : 'Sort';
                sortContentResult.style.display = 'block';
                appendToResultBox(sortContentResult, `🔄 Applying ${algorithmName} algorithm to sort order...`, true);
                appendToResultBox(sortContentResult, "⏳ " + new Date().toLocaleTimeString());
                
                Dashboard.processPluginConfigurationUpdateResult(result);
                // Sort if confirmed
                Dashboard.showLoadingMsg();
                return ApiClient.ajax({
                    url: ApiClient.getUrl('JellyBridge/SortLibrary'),
                    type: 'POST',
                    data: '{}',
                    contentType: 'application/json',
                    dataType: 'json'
                }).then(function(sortResult) {
                    appendToResultBox(sortContentResult, '\n' + (sortResult.result || 'No result available'));
                    scrollToElement('sortContentResult');
                }).catch(function(error) {
                    DisplayMessage('❌ Sort content failed: ' + (error?.message || 'Unknown error'));
                    
                    let resultText = `\nSort Content Results:\n`;
                    resultText += `❌ Sort failed: ${error?.message || 'Unknown error'}\n`;
                    
                    appendToResultBox(sortContentResult, resultText);
                    scrollToElement('sortContentResult');
                });
            }).catch(function(error) {
                DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
                scrollToElement('jellyBridgeConfigurationForm');
            }).finally(function() {
                appendToResultBox(sortContentResult, "⏰ " + new Date().toLocaleTimeString());
                Dashboard.hideLoadingMsg();
                sortButton.disabled = false;
            });
        }
    });
}

// ==========================================
// MANAGE DISCOVER LIBRARY FUNCTIONS
// ==========================================

function initializeManageFavorites(page) {
    // Set library settings form values with null handling
    setInputField(page, 'ExcludeFromMainLibraries', true);
    setInputField(page, 'ResponsiveFavoriteRequests', true);
    setInputField(page, 'RemoveRequestedFromFavorites', true);
    setInputField(page, 'UserPermissionRequest4k', true);
    setInputField(page, 'UseSeasonPlaceholders', true);
    setInputField(page, 'RequestFirstSeason', true);
    setInputField(page, 'EnableSearchResults', true);
    
    // Send Discover Library Favorite Requests to Jellyseerr button functionality
    const syncFavoritesButton = page.querySelector('#syncFavorites');
    syncFavoritesButton.addEventListener('click', function() {
        performSyncFavorites(page);
    });
}

function performSyncFavorites(page) {
    const syncFavoritesButton = page.querySelector('#syncFavorites');
    
    // Show confirmation dialog for saving settings before requesting content
    Dashboard.confirm({
        title: 'Confirm Save',
        text: 'Settings will be saved before requesting JellyBridge Library favorites in Jellyseerr.',
        confirmText: '💾 Save & Request ⭐',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', (confirmed) => {
        if (confirmed) {
            syncFavoritesButton.disabled = true;
            // Save settings first, then request content
            Dashboard.showLoadingMsg();
            
            const syncFavoritesResult = page.querySelector('#syncFavoritesResult');
            savePluginConfiguration(page).then(function(result) {
                // Show loading message in the request result textbox
                syncFavoritesResult.style.display = 'block';
                appendToResultBox(syncFavoritesResult, '🔄 Requesting JellyBridge Library Favorites in Jellyseerr...', true);
                appendToResultBox(syncFavoritesResult, "⏳ " + new Date().toLocaleTimeString());
                
                Dashboard.processPluginConfigurationUpdateResult(result);
                // Request content if confirmed
                Dashboard.showLoadingMsg();
                return ApiClient.ajax({
                    url: ApiClient.getUrl('JellyBridge/SyncFavorites'),
                    type: 'POST',
                    data: '{}',
                    contentType: 'application/json',
                    dataType: 'json'
                }).then(function(syncResult) {
                    appendToResultBox(syncFavoritesResult, '\n' + (syncResult.result || 'No result available'));
                    scrollToElement('syncFavoritesResult');
                }).catch(function(error) {
                    DisplayMessage('❌ Send Discover Library Favorite Requests to Jellyseerr failed: ' + (error?.message || 'Unknown error'));
                    
                    let resultText = `\nSend Discover Library Favorite Requests to Jellyseerr Results:\n`;
                    resultText += `❌ Request failed: ${error?.message || 'Unknown error'}\n`;
                    
                    appendToResultBox(syncFavoritesResult, resultText);
                    scrollToElement('syncFavoritesResult');
                });
            }).catch(function(error) {
                DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
                scrollToElement('jellyBridgeConfigurationForm');
            }).finally(function() {
                appendToResultBox(syncFavoritesResult, "⏰ " + new Date().toLocaleTimeString());
                Dashboard.hideLoadingMsg();
                syncFavoritesButton.disabled = false;
            });
        }
    });
}

// ==========================================
// ADVANCED SETTINGS FUNCTIONS
// ==========================================

function initializeAdvancedSettings(page) {
    // Set advanced settings form values with null handling
    setInputField(page, 'RequestTimeout');
    setInputField(page, 'RetryAttempts');
    setInputField(page, 'PromoVideoDurationSeconds');
    setInputField(page, 'EnableStartupSync', true);
    setInputField(page, 'StartupDelaySeconds');
    setInputField(page, 'TaskTimeoutMinutes');
    setInputField(page, 'EnableDebugLogging', true);
    setInputField(page, 'EnableTraceLogging', true);
    
    // Add cleanup metadata button functionality
    const cleanupButton = page.querySelector('#cleanupMetadata');
    if (cleanupButton) {
        cleanupButton.addEventListener('click', function() {
            performCleanupMetadata(page);
        });
    }
}

function performCleanupMetadata(page) {
    const cleanupButton = page.querySelector('#cleanupMetadata');
    
    // Show confirmation dialog for saving settings before cleanup
    Dashboard.confirm({
        title: 'Confirm Save',
        text: 'Settings will be saved before starting cleanup.',
        confirmText: '💾 Save & Cleanup 🧹',
        cancelText: 'Cancel',
        primary: "confirm"
    }, 'Title', (confirmed) => {
        if (confirmed) {
            cleanupButton.disabled = true;
            // Save settings first, then cleanup
            Dashboard.showLoadingMsg();
            
            const cleanupMetadataResult = page.querySelector('#cleanupMetadataResult');
            savePluginConfiguration(page).then(function(result) {
                // Show loading message in the cleanup result textbox
                cleanupMetadataResult.style.display = 'block';
                appendToResultBox(cleanupMetadataResult, '🔄 Cleaning up metadata...', true);
                appendToResultBox(cleanupMetadataResult, "⏳ " + new Date().toLocaleTimeString());
                
                Dashboard.processPluginConfigurationUpdateResult(result);
                // Cleanup if confirmed
                Dashboard.showLoadingMsg();
                return ApiClient.ajax({
                    url: ApiClient.getUrl('JellyBridge/CleanupMetadata'),
                    type: 'POST',
                    data: '{}',
                    contentType: 'application/json',
                    dataType: 'json'
                }).then(function(cleanupData) {
                    appendToResultBox(cleanupMetadataResult, '\n' + (cleanupData?.result || 'No result available'));
                    scrollToElement('cleanupMetadataResult');
                }).catch(function(error) {
                    DisplayMessage('❌ Cleanup failed: ' + (error?.message || 'Unknown error'));
                    
                    let resultText = `\nCleanup Results:\n`;
                    resultText += `❌ Cleanup failed: ${error?.message || 'Unknown error'}\n`;
                    
                    appendToResultBox(cleanupMetadataResult, resultText);
                    scrollToElement('cleanupMetadataResult');
                });
            }).catch(function(error) {
                DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
                scrollToElement('jellyBridgeConfigurationForm');
            }).finally(function() {
                appendToResultBox(cleanupMetadataResult, "⏰ " + new Date().toLocaleTimeString());
                Dashboard.hideLoadingMsg();
                cleanupButton.disabled = false;
            });
        }
    });
}

// Update the startup sync description to list only enabled tasks
function updateStartupSyncDescription() {
    const descriptionElement = document.querySelector('#enableStartupSyncDescription');
    if (!descriptionElement) return;
    
    const pluginEnabledCheckbox = document.querySelector('#IsEnabled');
    const sortTaskEnabledCheckbox = document.querySelector('#EnableAutomatedSortTask');
    
    const isSyncEnabled = pluginEnabledCheckbox ? !!pluginEnabledCheckbox.checked : false;
    const isSortEnabled = sortTaskEnabledCheckbox ? !!sortTaskEnabledCheckbox.checked : false;
    
    const enabledTasks = [];
    if (isSyncEnabled) {
        enabledTasks.push('🔄 <span class="link" data-target-page="IsEnabledContainer"><i>Enable the Automated Task to Sync Jellyseerr and Jellyfin</i></span>');
    }
    if (isSortEnabled) {
        enabledTasks.push('🔀 <span class="link" data-target-page="EnableAutomatedSortTaskContainer"><i>Enable the Automated Task to Sort Discover Content</i></span>');
    }
    
    let descriptionText = 'Automatically run all enabled automated tasks when the plugin starts up or when Jellyfin restarts.';
    
    if (enabledTasks.length > 0) {
        descriptionText += ' These tasks will run at Jellyfin startup: ' + enabledTasks.join(', ') + '.';
    } else {
        descriptionText += ' No automated tasks are currently enabled.';
    }
    
    descriptionElement.innerHTML = descriptionText;
    
    // Bind click handlers for newly added links
    initializeLinkSpans(descriptionElement);
}

function performPluginReset(page) {
    // Single confirmation for configuration reset
    Dashboard.confirm({
        title: '⚠️ Reset Plugin Configuration',
        text: 'This will reset ALL plugin settings to their default values and refresh the page. Jellyfin library data will be left unchanged. Are you sure you want to continue?',
        confirmText: '♻️ Reset & Refresh ⟳',
        cancelText: 'Cancel',
        primary: "cancel"
    }, 'Title', (confirmed) => {
        if (confirmed) {
            // Reset configuration to defaults
            Dashboard.showLoadingMsg();
            
            // Create reset configuration with null/empty values
            const resetConfig = {
                JellyseerrUrl: '',
                ApiKey: '',
                LibraryDirectory: '',
                IsEnabled: null,
                EnableInMainMenu: null,
                SyncIntervalHours: null,
                RequestTimeout: null,
                RetryAttempts: null,
                MaxDiscoverPages: null,
                MaxRetentionDays: null,
                MinimumRating: null,
                MinimumVotes: null,
                ExcludeFromMainLibraries: null,
                ResponsiveFavoriteRequests: null,
                RemoveRequestedFromFavorites: null,
                UserPermissionRequest4k: null,
                UseSeasonPlaceholders: null,
                RequestFirstSeason: null,
                EnableSearchResults: null,
                ManageJellyBridgeLibrary: null,
                CustomMoviesPromo: null,
                DefaultMoviesPromo: null,
                CustomSeriesPromo: null,
                DefaultSeriesPromo: null,
                UseTitlePromos: null,
                PromoVideoDurationSeconds: null,
                EnableAutomatedSortTask: null,
                SortTaskIntervalHours: null,
                SortOrder: null,
                MarkMediaPlayed: null,
                JellyBridgeTempDirectory: '',
                EnableStartupSync: null,
                StartupDelaySeconds: null,
                TaskTimeoutMinutes: null,
                EnableDebugLogging: null,
                EnableTraceLogging: null,
                Region: '',
                NetworkMap: null
            };
            
            // Send reset configuration to the plugin
            ApiClient.ajax({
                url: ApiClient.getUrl('JellyBridge/PluginConfiguration'),
                type: 'POST',
                data: JSON.stringify(resetConfig),
                contentType: 'application/json',
                dataType: 'json'
            }).then(function(result) {
                DisplayMessage('✅ Plugin configuration has been reset to defaults! ⟳ Refreshing the page...');
                
                // Reload the page to show default values
                setTimeout(() => {
                    window.location.reload();
                }, 2000);
            }).catch(function(error) {
                DisplayMessage('❌ Failed to reset configuration: ' + (error?.message || 'Unknown error'));
            }).finally(function() {
                Dashboard.hideLoadingMsg();
            });
        }
    });
}

function performRecycleLibraryData(page) {
    // Get current library directory, fallback to default if empty
    const config = window.configJellyBridge || {};
    const recycleLibraryButton = page.querySelector('#recycleLibraryData');
    const currentLibraryDir = safeParseString(page.querySelector('#LibraryDirectory')) || config.ConfigDefaults?.LibraryDirectory;
    
    // First confirmation: save configuration
    Dashboard.confirm({
        title: '❗ Save Before Deleting Library Data',
        text: `This will save your current configuration settings, then confirm again to delete Jellyseerr library data. Library Directory: ${currentLibraryDir}`,
        confirmText: '💾 Save & Continue ❗',
        cancelText: 'Cancel',
        primary: "cancel"
    }, 'Title', (confirmed1) => {
        if (!confirmed1) {
            return;
        }
        
        // Save configuration first
        Dashboard.showLoadingMsg();
        
        // Disable button to prevent multiple clicks
        recycleLibraryButton.disabled = true;
        
        savePluginConfiguration(page).then(function(result) {
            Dashboard.processPluginConfigurationUpdateResult(result);
            
            // After saving, show second confirmation
            Dashboard.confirm({
                title: '🚨 FINAL CONFIRMATION TO DELETE LIBRARY DATA',
                text: `This next step will delete ALL JellyBridge library data including folders and generated content. If "Manage Jellyseerr Library" option is enabled, it will also refresh the Jellyfin library to remove metadata. ⚠️ This action CANNOT be undone! Library Directory: ${currentLibraryDir}`,
                confirmText: '🚩 YES, DELETE EVERYTHING',
                cancelText: 'Cancel',
                primary: "cancel"
            }, 'Title', (confirmed2) => {
                if (!confirmed2) {
                    // User cancelled, the finally block will handle re-enabling the button
                    return Promise.resolve();
                }
                
                Dashboard.showLoadingMsg();
                
                // Proceed with library data deletion
                return ApiClient.ajax({
                    url: ApiClient.getUrl('JellyBridge/RecycleLibrary'),
                    type: 'POST',
                    contentType: 'application/json',
                    dataType: 'json'
                }).then(function(result) {
                    DisplayMessage('✅ All JellyBridge library data has been deleted successfully.');
                }).catch(function(error) {
                    DisplayMessage('❌ Failed to delete library data: ' + (error?.message || 'Unknown error'));
                }).finally(function() {
                    Dashboard.hideLoadingMsg();
                    recycleLibraryButton.disabled = false;
                });
            });
        }).catch(function(error) {
            Dashboard.hideLoadingMsg();
            DisplayMessage('❌ Failed to save configuration: ' + (error?.message || 'Unknown error'));
            scrollToElement('jellyBridgeConfigurationForm');
        }).finally(function() {
            Dashboard.hideLoadingMsg();
            recycleLibraryButton.disabled = false;
        });
    });
}

// ==========================================
// SAVE CONFIGURATION FUNCTION
// ==========================================

function savePluginConfiguration(page) {
    // Get current library directory, fallback to default if empty
    const config = window.configJellyBridge || {};
    const form = {};
    
    // Validate all fields - returns true if all pass, undefined/null if any fail
    function validateInputs() {
        if (!validateField(page, 'JellyseerrUrl', validators.url, 'Jellyseerr URL must start with http:// or https://').isValid) return;
        if (!validateField(page, 'ApiKey', validators.notNull, 'API Key is required').isValid) return;
        if (!validateField(page, 'LibraryDirectory', validators.windowsFolder, 'Library Directory contains invalid characters. Folders cannot start with a space or contain: * ? " < > |').isValid) return;
        if (!validateField(page, 'SyncIntervalHours', validators.double, 'Sync Interval must be a positive decimal number').isValid) return;
        if (!validateField(page, 'SortTaskIntervalHours', validators.double, 'Sort Task Interval must be a positive decimal number').isValid) return;
        if (!validateField(page, 'RequestTimeout', validators.int, 'Request Timeout must be a positive integer').isValid) return;
        if (!validateField(page, 'RetryAttempts', validators.int, 'Retry Attempts must be a positive integer').isValid) return;
        if (!validateField(page, 'MaxDiscoverPages', validators.int, 'Max Discover Pages must be a positive integer').isValid) return;
        if (!validateField(page, 'MaxRetentionDays', validators.int, 'Max Retention Days must be a positive integer').isValid) return;
        if (!validateField(page, 'MinimumRating', (value) => validators.double(value) && !(parseFloat(value) > 10), 'Minimum Rating must be a number from 0 to 10').isValid) return;
        if (!validateField(page, 'MinimumVotes', validators.int, 'Minimum Votes must be a positive integer').isValid) return;
        if (!validateField(page, 'StartupDelaySeconds', validators.int, 'Startup Delay must be a positive integer').isValid) return;
        if (!validateField(page, 'TaskTimeoutMinutes', validators.int, 'Task Timeout must be a positive integer').isValid) return;
        if (!validateField(page, 'PromoVideoDurationSeconds', validators.int, 'Promo Video Duration must be a positive integer').isValid) return;
        return true;
    }
    
    // Return early if validation fails
    if (!validateInputs()) return Promise.reject(new Error('Validation failed'));
    
    // Update config with current form values
    // Only include checkbox values if they differ from defaults
    form.JellyseerrUrl = safeParseString(page.querySelector('#JellyseerrUrl'));
    form.ApiKey = safeParseString(page.querySelector('#ApiKey'));
    form.LibraryDirectory = safeParseString(page.querySelector('#LibraryDirectory'));
    form.IsEnabled = nullIfDefault(page.querySelector('#IsEnabled').checked, config.ConfigDefaults.IsEnabled);
    form.EnableInMainMenu = nullIfDefault(page.querySelector('#EnableInMainMenu').checked, config.ConfigDefaults.EnableInMainMenu);
    form.SyncIntervalHours = safeParseDouble(page.querySelector('#SyncIntervalHours'));
    form.Region = nullIfDefault(page.querySelector('#selectWatchRegion').value, config.ConfigDefaults.Region);
    // 5c: on migrated servers the networks picker lives inside the library editor and may hold one
    // library's subset — keep the saved global NetworkMap (per-library networkIds refer to it).
    if (librariesAreMigrated()) {
        form.NetworkMap = Array.isArray(config.NetworkMap) ? config.NetworkMap : ((config.ConfigDefaults && config.ConfigDefaults.NetworkMap) || null);
    } else {
        form.NetworkMap = parseNetworkOptions(page.querySelector('#activeNetworks').options);
    }
    form.RequestTimeout = safeParseInt(page.querySelector('#RequestTimeout'));
    form.RetryAttempts = safeParseInt(page.querySelector('#RetryAttempts'));
    form.MaxDiscoverPages = safeParseInt(page.querySelector('#MaxDiscoverPages'));
    form.MaxRetentionDays = safeParseInt(page.querySelector('#MaxRetentionDays'));
    form.MinimumRating = safeParseDouble(page.querySelector('#MinimumRating'));
    form.MinimumVotes = safeParseInt(page.querySelector('#MinimumVotes'));
    form.ManageJellyBridgeLibrary = nullIfDefault(page.querySelector('#ManageJellyBridgeLibrary').checked, config.ConfigDefaults.ManageJellyBridgeLibrary);
    form.ExcludeFromMainLibraries = nullIfDefault(page.querySelector('#ExcludeFromMainLibraries').checked, config.ConfigDefaults.ExcludeFromMainLibraries);
    form.ResponsiveFavoriteRequests = nullIfDefault(page.querySelector('#ResponsiveFavoriteRequests').checked, config.ConfigDefaults.ResponsiveFavoriteRequests);
    form.RemoveRequestedFromFavorites = nullIfDefault(page.querySelector('#RemoveRequestedFromFavorites').checked, config.ConfigDefaults.RemoveRequestedFromFavorites);
    form.UserPermissionRequest4k = nullIfDefault(page.querySelector('#UserPermissionRequest4k').checked, config.ConfigDefaults.UserPermissionRequest4k);
    form.UseSeasonPlaceholders = nullIfDefault(page.querySelector('#UseSeasonPlaceholders').checked, config.ConfigDefaults.UseSeasonPlaceholders);
    form.RequestFirstSeason = nullIfDefault(page.querySelector('#RequestFirstSeason').checked, config.ConfigDefaults.RequestFirstSeason);
    form.EnableSearchResults = nullIfDefault(page.querySelector('#EnableSearchResults').checked, config.ConfigDefaults.EnableSearchResults);
    form.EnableStartupSync = nullIfDefault(page.querySelector('#EnableStartupSync').checked, config.ConfigDefaults.EnableStartupSync);
    form.CustomMoviesPromo = safeParseString(page.querySelector('#CustomMoviesPromo'));
    form.DefaultMoviesPromo = nullIfDefault(page.querySelector('#DefaultMoviesPromo').checked, config.ConfigDefaults.DefaultMoviesPromo);
    form.CustomSeriesPromo = safeParseString(page.querySelector('#CustomSeriesPromo'));
    form.DefaultSeriesPromo = nullIfDefault(page.querySelector('#DefaultSeriesPromo').checked, config.ConfigDefaults.DefaultSeriesPromo);
    form.UseTitlePromos = nullIfDefault(page.querySelector('#UseTitlePromos').checked, config.ConfigDefaults.UseTitlePromos);
    form.PromoVideoDurationSeconds = safeParseInt(page.querySelector('#PromoVideoDurationSeconds'));
    form.JellyBridgeTempDirectory = safeParseString(page.querySelector('#JellyBridgeTempDirectory'));
    form.EnableAutomatedSortTask = nullIfDefault(page.querySelector('#EnableAutomatedSortTask').checked, config.ConfigDefaults.EnableAutomatedSortTask);
    form.SortTaskIntervalHours = safeParseDouble(page.querySelector('#SortTaskIntervalHours'));
    form.SortOrder = nullIfDefault(page.querySelector('#selectSortOrder').value, config.ConfigDefaults.SortOrder);
    form.MarkMediaPlayed = nullIfDefault(page.querySelector('#MarkMediaPlayed').checked, config.ConfigDefaults.MarkMediaPlayed);
    form.EnableSortLibraryRefresh = nullIfDefault(page.querySelector('#EnableSortLibraryRefresh').checked, config.ConfigDefaults.EnableSortLibraryRefresh);
    form.StartupDelaySeconds = safeParseInt(page.querySelector('#StartupDelaySeconds'));
    form.TaskTimeoutMinutes = safeParseInt(page.querySelector('#TaskTimeoutMinutes'));
    form.EnableDebugLogging = nullIfDefault(page.querySelector('#EnableDebugLogging').checked, config.ConfigDefaults.EnableDebugLogging);
    form.EnableTraceLogging = nullIfDefault(page.querySelector('#EnableTraceLogging').checked, config.ConfigDefaults.EnableTraceLogging);
    
    // Save the configuration using ApiClient
    return ApiClient.ajax({
        url: ApiClient.getUrl('JellyBridge/PluginConfiguration'),
        type: 'POST',
        data: JSON.stringify(form),
        contentType: 'application/json',
        dataType: 'json'
    }).then(function (result) {
        if (result && result.success) {
            form.ConfigDefaults = config.ConfigDefaults;
            window.configJellyBridge = form;
            return result;
        } else {
            throw new Error(result?.error || 'Failed to save configuration');
        }
    });
}

// ==========================================
// DEPENDENCY CHECKBOXES
// ==========================================

// A dependency can be a checkbox or a text/number box (e.g. Minimum Rating gating Minimum Votes).
// Text/number boxes have no "checked" state: treat "has a value other than zero" as on.
function isDependencyActive(control) {
    if (control.type === 'checkbox' || control.type === 'radio') {
        return control.checked;
    }
    const v = (control.value || '').trim();
    return v !== '' && Number(v) !== 0;
}

function initDependentCheckboxes(page) {
    // Find all dependent elements
    const dependentElementsOn = page.querySelectorAll('[data-depends-on]');
    const dependentElementsOff = page.querySelectorAll('[data-depends-off]');
    
    // Loop through each dependent element
    dependentElementsOn.forEach(function(element) {
        const checkboxId = element.getAttribute('data-depends-on');
        const checkbox = page.querySelector(`#${checkboxId}`) || document.getElementById(checkboxId);
        
        if (!checkbox) {
            console.warn(`Checkbox "${checkboxId}" not found`);
            return;
        }
        
        // Add change listener to the checkbox (also 'input' so number boxes react while typing)
        checkbox.addEventListener('change', function() {
            updateStartupSyncDescription();
            toggleDependentElement(element, isDependencyActive(this));
        });
        checkbox.addEventListener('input', function() {
            toggleDependentElement(element, isDependencyActive(this));
        });
        
        // Add click listener to the dependent element when disabled
        element.addEventListener('click', function(e) {
            if (this.classList.contains('disabled')) {
                e.preventDefault();
                e.stopPropagation();
                scrollToCheckboxAndHighlight(checkbox);
            }
        });
        
        // Set initial state
        toggleDependentElement(element, isDependencyActive(checkbox));
    });
    
    // Loop through each dependent element
    dependentElementsOff.forEach(function(element) {
        const checkboxId = element.getAttribute('data-depends-off');
        const checkbox = page.querySelector(`#${checkboxId}`) || document.getElementById(checkboxId);
        
        if (!checkbox) {
            console.warn(`Checkbox "${checkboxId}" not found`);
            return;
        }
        
        // Add change listener to the checkbox (also 'input' so number boxes react while typing)
        checkbox.addEventListener('change', function() {
            updateStartupSyncDescription();
            toggleDependentElement(element, !isDependencyActive(this));
        });
        checkbox.addEventListener('input', function() {
            toggleDependentElement(element, !isDependencyActive(this));
        });
        
        // Add click listener to the dependent element when disabled
        element.addEventListener('click', function(e) {
            if (this.classList.contains('disabled')) {
                e.preventDefault();
                e.stopPropagation();
                scrollToCheckboxAndHighlight(checkbox);
            }
        });
        
        // Set initial state
        toggleDependentElement(element, !isDependencyActive(checkbox));
    });
}

// Simple toggle function
function toggleDependentElement(element, isChecked) {
    const shouldDisable = !isChecked; // Disabled when unchecked
    
    if (shouldDisable) {
        element.classList.add('disabled');
    } else {
        element.classList.remove('disabled');
    }
}


// ==========================================
// GLOBAL SETTINGS FUNCTIONS
// ==========================================

// Initialize global settings for the configuration page
function initializeGlobalSettings(page) {
    // Initialize detail tab scroll functionality
    initializeDetailTabScroll(page);
    // Initialize link spans
    initializeLinkSpans(page);
    // Initialize number input scroll prevention
    initializeNumberInputScrollPrevention(page);
    // Initialize dependent checkboxes
    initDependentCheckboxes(page);
}

// Initialize scroll-to functionality for detail tabs
function initializeDetailTabScroll(page) {
    // get all detail sections
    page.querySelectorAll('details').forEach((detailsElement) => {
        const summaryElement = detailsElement.querySelector('summary');
        if (summaryElement) {
            summaryElement.addEventListener('click', function(e) {
                // Check if the details is being opened (will be open after the click)
                // We need to check before the state changes, so we check if it's currently closed
                const wasClosed = !detailsElement.hasAttribute('open');
                
                // Wait a brief moment for the details to open/close, then check and scroll only if opening
                setTimeout(() => {
                    // Only scroll if the details was closed before (meaning it's being opened)
                    if (wasClosed && detailsElement.hasAttribute('open')) {
                        scrollToElement(detailsElement.id);
                    }
                }, 50);
            });
        }
    });
}

// Initialize number input scroll prevention
// Prevents scroll events from changing number input values when focused
// Instead, scrolls the page when a number input is focused and user scrolls
function initializeNumberInputScrollPrevention(page) {
    // Find all number input elements
    const numberInputs = page.querySelectorAll('input[type="number"]');
    
    // Add wheel event listener to each number input
    numberInputs.forEach(input => {
        input.addEventListener('wheel', function(e) {
            // Only block scroll-change while focused
            if (document.activeElement === this) {
                // Stop number increment/decrement
                e.preventDefault();
                // Scroll the page instead
                requestAnimationFrame(() => window.scrollBy({ top: e.deltaY, behavior: 'smooth' }));
            }
        }, { passive: false });
    });
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

function DisplayMessage(message){
    Dashboard.alert(message);
    console.log(message);
}

// Open a directory browser dialog to select a folder and set the input value
function browseFolder(inputElement, title, includeFiles = false) {
    // Create the dialog box
    const directoryBrowser = new Dashboard.DirectoryBrowser();

    // Get the current value from the input element
    let currentPath = inputElement.value || inputElement.placeholder || "";
    // If includeFiles is true, we're browsing for a file, so navigate to the parent directory
    if (includeFiles && currentPath) {
        // Find the last slash and remove everything after it
        const lastSlashIndex = Math.max(currentPath.lastIndexOf('/'), currentPath.lastIndexOf('\\'));
        if (lastSlashIndex > 0) {
            currentPath = currentPath.substring(0, lastSlashIndex);
        } else {
            currentPath = '';
        }
    }
    // Show the directory browser dialog
    directoryBrowser.show({
        header: title || "Select a Folder",
        path: currentPath,
        includeDirectories: true,
        includeFiles: includeFiles,
        callback: function(path) {
            inputElement.value = path;
            directoryBrowser.close();
        }
    });
}

// Scroll to a checkbox and highlight it
// targetCheckbox: Query selector string or element for the checkbox to scroll to
function scrollToCheckboxAndHighlight(targetCheckbox) {
    // Get the target checkbox (either from selector string or element)
    const checkbox = typeof targetCheckbox === 'string' 
        ? document.querySelector(targetCheckbox)
        : targetCheckbox;
    
    if (checkbox) {
        checkbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // Briefly highlight the checkbox
        const container = checkbox.closest('.checkboxContainer');
        if (container) {
            container.style.transition = 'background-color 0.3s ease';
            container.style.backgroundColor = 'rgba(33, 150, 243, 0.2)';
            setTimeout(() => {
                container.style.backgroundColor = '';
                setTimeout(() => {
                    container.style.transition = '';
                }, 300);
            }, 1000);
        }
    }
}

// Append text to a result box
function appendToResultBox(element, text, newLine = false) {
    if (!element) return;
    
    // Get current content and split into lines
    const currentText = element.textContent || '';
    const isEmpty = currentText.trim().length === 0;
    const lines = currentText ? currentText.split('\n') : [];
    
    // Only add empty line separator if newLine is true AND the box is not empty
    if (newLine && !isEmpty) {
        lines.push('');
    }
    
    // Add new text and split into lines (preserves newlines within the text)
    const newLines = text.split('\n');
    lines.push(...newLines);
    
    // Join back and set content
    element.textContent = lines.join('\n');
    
    // Scroll to bottom when new results appear
    setTimeout(() => {
        element.scrollTop = element.scrollHeight;
    }, 0);
}

// Scroll to a specific element by ID with smooth scrolling
function scrollToElement(elementId, offset = 60) {
    const element = document.getElementById(elementId);
    if (element) {
        // Find and open all parent details elements without triggering onclick events
        let nextElement = element;
        const detailsToOpen = [];
        while (nextElement) {
            if (nextElement.tagName === 'DETAILS') {
                detailsToOpen.push(nextElement);
            }
            // Iterate over parents elements to open all containing parent sections
            nextElement = nextElement.parentElement;
        }
        
        // Open all parent details elements (in reverse order to open outer ones first)
        detailsToOpen.reverse().forEach(details => {
            const isVisible = details.style.display !== 'none';
            if (!isVisible) details.style.display = 'block';
            details.setAttribute('open', '');
        });
        
        // Wait a brief moment for details to open before scrolling
        setTimeout(() => {
            if (scrollTo) {
                const elementPosition = element.getBoundingClientRect().top;
                const pluginContainerHeight = 48; // Plugin container bar height
                const offsetPosition = elementPosition + window.pageYOffset - offset - pluginContainerHeight;
                
                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
            
            // Add a temporary highlight effect
            element.style.transition = 'box-shadow 0.3s ease';
            element.style.boxShadow = '0 0 10px rgba(0, 123, 255, 0.5)';
            setTimeout(() => {
                element.style.boxShadow = '';
            }, 2000);
        }, detailsToOpen.length > 0 ? 100 : 0); // Small delay only if we opened details
    }
}

// Initialize link spans - finds spans with class "link" and scrolls to elements with matching text
// Can accept either a page element or a container element
function initializeLinkSpans(pageOrContainer) {
    if (!window.JellyBridgeActions) {
        window.JellyBridgeActions = {};
    }
    // Register actions used by data-target-script
    window.JellyBridgeActions.cacheBuster = () => cacheBuster();

    const linkSpans = pageOrContainer.querySelectorAll('span.link');
    linkSpans.forEach(span => {
        // Skip if already initialized (has data-link-initialized attribute)
        if (span.hasAttribute('data-link-initialized')) {
            return;
        }
        
        // Mark as initialized to prevent duplicate bindings
        span.setAttribute('data-link-initialized', 'true');
        
        span.addEventListener('click', function() {
            // Handle router navigation
            const routerTarget = span.getAttribute('data-target-router');
            if (routerTarget) {
                Dashboard.navigate(routerTarget);
                return;
            }

            // Handle script execution (expects a global function name)
            const scriptTarget = span.getAttribute('data-target-script');
            if (scriptTarget) {
                const actions = window.JellyBridgeActions;
                const fn = actions[scriptTarget];
                fn();
                return;
            }

            // Handle page scrolling
            const pageTarget = span.getAttribute('data-target-page');
            if (pageTarget) {
                scrollToElement(pageTarget);
                return;
            }

            // No fallback text matching to avoid accidental scroll to top
            return;
        });
    });
}

// Global validators object
const validators = (() => {
    const windowsFolder = (value) => {
        if (!value) return true; // Allow empty values
        // Check for invalid Windows filename characters: \ / :
        const invalidChars = /[*?"<>|]/;
        // Windows folders cannot start with a space
        const invalidFolder = /^ |\/ |\\ /;
        return !invalidChars.test(value) && !invalidFolder.test(value);
    };

    return {
        notNull: (value) => {
            value = value.trim();
            return !!value && value !== '';
        },
        url: (value) => {
            value = value.trim();
            return !value || /^https?:\/\/.+/.test(value);
        },
        int: (value) => {
            value = value.trim();
            if (!value) return true; // Allow empty values
            const num = parseInt(value);
            return !isNaN(num) && num >= 0 && num <= 2147483647; // C# int max value
        },
        double: (value) => {
            value = value.trim();
            if (!value) return true; // Allow empty values
            const num = parseFloat(value);
            return !isNaN(num) && num >= 0 && num <= Number.MAX_VALUE;
        },
        windowsFolder: windowsFolder,
        windowsFilename: (value) => {
            if (!value) return true; // Allow empty values
            // Windows filenames cannot start with a space
            if (value.length > 0 && value[0] === ' ') return false;
            // Check for invalid Windows filename characters: * ? " < > |
            const invalidChars = /[\\/:]/;
            return windowsFolder(value) && !invalidChars.test(value);
        }
    };
})();

// Central field validation function
function validateField(form, fieldId, validator = null, errorMessage = null) {
    const field = form.querySelector(`#${fieldId}`);
    if (!field) {
        console.warn(`Field with ID "${fieldId}" not found`);
        return { isValid: false, error: `Field "${fieldId}" not found` };
    }
    
    // Check validator function if provided
    if (validator && !validator(field.value)) {
        const message = errorMessage || `${fieldId} is invalid`;
        DisplayMessage(`❌ ${message}`);
        scrollToElement(fieldId);
        return { isValid: false, error: message };
    }
    
    return { isValid: true, error: null };
}

// Helper function to set input field value and placeholder
function setInputField(page, propertyName, isCheckbox = false) {
    const field = page.querySelector(`#${propertyName}`);
    if (!field) {
        DisplayMessage(`❌ Field with ID "${propertyName}" not found`);
        return;
    }
    
    const config = window.configJellyBridge || {};
    const defaults = config.ConfigDefaults || {};
    const configValue = config[propertyName];
    const defaultValue = defaults[propertyName];
    
    if (isCheckbox) {
        field.checked = configValue ?? defaultValue;
        } else {
        field.value = configValue ?? '';
        if (defaultValue !== undefined) {
            field.placeholder = defaultValue.toString();
        }
    }
}

// Helper function to check if a value is different from default
function nullIfDefault(value, defaultValue) {
    return value !== defaultValue ? value : null;
}

// Helper function to safely parse integers with user feedback
function safeParseInt(element) {
    const value = element.value.trim();
    if (value === null || value === undefined || value === '') {
        return null;
    }
    return parseInt(value);
}

function safeParseString(element, trim = true) {
    const value = element.value;
    if (value === null || value === undefined) {
        return '';
    }
    return trim ? value.trim() : value;
}

function safeParseDouble(element) {
    const value = element.value.trim();
    if (value === null || value === undefined || value === '') {
        return null;
    }
    return parseFloat(value);
}


