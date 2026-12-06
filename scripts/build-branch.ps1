param(
    [string]$Version,
    
    [string]$Changelog = "",
    
    [string]$GitHubUsername = "kinggeorges12",
    
    [string]$Branch = "feature",
    
    [ValidateSet("major", "minor")]
    [string]$ReleaseType = "minor"
)

# Make sure to increment the version number, overwriting is not recommended.
# Check manifest for latest version, and remember the patch and build versions (major.minor.patch.build) are the subversion numbers in the targets below.
# Usage: ./scripts/build-branch -Version "x.x" -Branch "feature-x" -Changelog "Your changes here"

# Set error action preference
$ErrorActionPreference = "Stop"

# Check PowerShell version - require PowerShell 7 or greater
if ($PSVersionTable.PSVersion.Major -lt 7) {
    Write-Error "This script requires PowerShell 7 or greater. Current version: $($PSVersionTable.PSVersion)"
    Write-Host "Please install PowerShell 7 from: https://github.com/PowerShell/PowerShell/releases" -ForegroundColor Yellow
    Write-Host "Or run with: pwsh -File scripts/build-branch.ps1 ..." -ForegroundColor Yellow
    exit 1
}
if($Branch -eq "main") {
    Write-Error '[X] main branch is not allowed to be released'
    exit 1
}

# Load target ABI list
$ConfigPath = Join-Path $PSScriptRoot "target-abi.psd1"
if (Test-Path $ConfigPath) {
    $TargetABIs = (Import-PowerShellDataFile $ConfigPath).TargetABIs
} else {
    Write-Error "Configuration file not found: $ConfigPath"
    exit 1
}

# Set base directory (project root) - fully resolved path
$BaseDir = Split-Path $PSScriptRoot -Parent

# Where to save zip files
$releasePattern = "release/"
$releaseDir = Join-Path $BaseDir $releasePattern

# Push to main project directory (assumes script is run from project root)
Push-Location $BaseDir

# GitHub API token - read from file: https://github.com/settings/tokens
$GitHubToken = Get-Content "github-token.txt" -Raw | ForEach-Object { $_.Trim() }

# Auto-determine version if not provided
if ([string]::IsNullOrWhiteSpace($Version)) {
    Write-Host "[~] Version not provided, calculating from latest release..." -ForegroundColor Yellow
    
    # Find latest version from release folder
    $releaseFiles = Get-ChildItem ".\release\*.zip" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending
    $latestVersion = "1.0.0"
    
    if ($releaseFiles.Count -gt 0) {
        # Extract version from filename (format: JellyBridge-X.Y.Z.10.zip or JellyBridge-X.Y.Z.11.zip)
        # Remove .10 or .11 suffix as those are Jellyfin version suffixes
        $versionRegex = 'JellyBridge-(\d+\.\d+\.\d+)\.(?:10|11)\.zip'
        $versions = @()
        
        foreach ($file in $releaseFiles) {
            if ($file.Name -match $versionRegex) {
                $baseVersion = $matches[1]
                if ($versions -notcontains $baseVersion) {
                    $versions += $baseVersion
                }
            }
        }
        
        if ($versions.Count -gt 0) {
            # Sort versions numerically (not alphabetically)
            $sortedVersions = $versions | ForEach-Object {
                $parts = $_ -split '\.'
                [PSCustomObject]@{
                    Version = $_
                    Major = [int]$parts[0]
                    Minor = [int]$parts[1]
                }
            } | Sort-Object -Property Major, Minor -Descending
            
            $latest = $sortedVersions[0]
            
            # Increment version based on release type
            $major = $latest.Major
            $minor = $latest.Minor
            
            switch ($ReleaseType) {
                "major" {
                    $major++
                    $minor = 0
                }
                "minor" {
                    $minor++
                }
            }
            
            $latestVersion = "$major.$minor"
            Write-Host "[~] Latest release found: $($latest.Version), incrementing $ReleaseType -> $latestVersion" -ForegroundColor Green
        }
    } else {
        Write-Host "[~] No existing releases found, using default version: $latestVersion" -ForegroundColor Green
    }
    
    $Version = $latestVersion
}

# Ensure Version is treated as string
$Version = $Version.ToString()

# Validate version format (should be like 0.69.0)
if ($Version -notmatch '^\d+\.\d+$') {
    Write-Error '[X] Version must be in format X.Y (e.g., 1.2)'
    exit 1
}

Write-Host "[~] Starting release process for version $Version" -ForegroundColor Green

# Set changelog text
if ([string]::IsNullOrWhiteSpace($Changelog)) {
    $ChangelogText = "JellyBridge v$Version - AUTO-GENERATED RELEASE: Automated release using build-branch.ps1 script."
} else {
    $ChangelogText = "JellyBridge v$Version - $Changelog"
}

Write-Host "[~] Changelog: $ChangelogText" -ForegroundColor Cyan

# Switch to the specified branch
Write-Host "[~] Switching to branch: $Branch" -ForegroundColor Yellow
if (git branch --list $branch) {
    git switch $branch
} else {
    git switch -c $branch
}
if ($LASTEXITCODE -ne 0) {
    Write-Error "[X] Failed to switch to branch: $Branch"
    exit 1
}
Write-Host "[~] Switched to branch: $Branch" -ForegroundColor Green

# Ensure release directory exists
if (-not (Test-Path $releaseDir)) {
    New-Item -ItemType Directory -Path $releaseDir | Out-Null
}
Write-Host "[~] Removing ignore filter for releases for directory: $releasePattern" -ForegroundColor Yellow
git add -f "$releasePattern"
if ($LASTEXITCODE -ne 0) {
    Write-Error "[X] Failed to remove ignore filter: $releasePattern"
    exit 1
}

# Common data
$timestamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')

# Always use manifest.json from the current branch
$manifestPath = "manifest.json"

# Read the C# project file to update version numbers
$csprojPath = "src\Jellyfin.Plugin.JellyBridge\JellyBridge.csproj"

$manifestArray = Get-Content $manifestPath -Raw | ConvertFrom-Json
$pluginInfo = $manifestArray[0]

$createdZips = @()
$newManifestEntries = @()

foreach ($t in $TargetABIs) {
    $jf = $t.JellyfinVersion
    $minAbi = $t.MinTargetAbi
    $netTarget = $t.NetTarget
    $ver_sub = $Version + "." + $t.SubVersion

    # Step 1: Update version numbers in project file
    Write-Host "Step 1: Updating version numbers in project file..." -ForegroundColor Yellow
    $csprojContent = Get-Content $csprojPath -Raw

    # Update AssemblyVersion and FileVersion
    $csprojContent = $csprojContent -replace '<AssemblyVersion>[^<]*</AssemblyVersion>', "<AssemblyVersion>$ver_sub</AssemblyVersion>"
    $csprojContent = $csprojContent -replace '<FileVersion>[^<]*</FileVersion>', "<FileVersion>$ver_sub</FileVersion>"

    Start-Sleep -Milliseconds 1000
    Set-Content $csprojPath -Value $csprojContent -NoNewline -ErrorAction Stop
    Start-Sleep -Milliseconds 1000
    Write-Host "[~] Updated version to $ver_sub in project file" -ForegroundColor Green

    ## Step 2: Build, package and register BOTH ABIs (10.10 and 10.11)
    Write-Host "Step 2: Building and packaging for Jellyfin-specific version..." -ForegroundColor Yellow

    # Remove all cached build and restore data
    #Write-Host "[~] Clearing previous build artifacts..." -ForegroundColor Yellow
    #Remove-Item "bin\Release\$jf" -Recurse -Force -ErrorAction SilentlyContinue

    # Clean using the same Jellyfin version and configuration
    Start-Sleep -Milliseconds 1000
    Write-Host "[~] Cleaning for Jellyfin $jf..." -ForegroundColor Yellow
    $cleanOutput = & dotnet clean $project "-p:JellyfinVersion=$jf" 2>&1

    # Force a fresh restore for this Jellyfin version
    Start-Sleep -Milliseconds 1000
    $restoreOutput = & dotnet restore $project "-p:JellyfinVersion=$jf" $configProperty --force 2>&1
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        $restoreOutput | ForEach-Object { Write-Host $_ }
        throw "Restore failed for Jellyfin $jf (exit code $exitCode)"
    }
    
    # Build using the exact same properties, without another restore
    Start-Sleep -Milliseconds 1000
    Write-Host "\n[~] Building for Jellyfin $jf" -ForegroundColor Cyan
    $buildArgs = @(
        "build",
        "src\Jellyfin.Plugin.JellyBridge\JellyBridge.csproj",
        "--configuration", "Release",
        "--warnaserror",
        "-p:JellyfinVersion=$jf",
        "--no-restore"
    )
    $buildOutput = dotnet @buildArgs 2>&1
    $exitCode = $LASTEXITCODE
    Write-Host "Build output: $buildOutput" -ForegroundColor DarkGray
    if ($LASTEXITCODE -ne 0) {
        Write-Error "[X] Build failed (Code=$LASTEXITCODE) for Jellyfin $jf"
        exit 1
    }
    Write-Host "[~] Build successful for $jf" -ForegroundColor Green

    # Paths
    $outDir = "bin\Release\$jf"
    $dllPath = Join-Path $outDir "JellyBridge.dll"
    if (-not (Test-Path $dllPath)) {
        Write-Error "[X] Expected DLL not found: $dllPath"
        exit 1
    }

    # Create meta.json with correct MINIMUM targetAbi
    Write-Host "[~] Creating meta.json for $jf (targetAbi=$minAbi)" -ForegroundColor Yellow
    $metaJson = @{
        guid = $pluginInfo.guid
        name = $pluginInfo.name
        description = $pluginInfo.description
        owner = $pluginInfo.owner
        category = $pluginInfo.category
        version = $ver_sub
        changelog = $ChangelogText
        targetAbi = $minAbi
        timestamp = $timestamp
        status = "Active"
        autoUpdate = $true
        assemblies = @("JellyBridge.dll")
    } | ConvertTo-Json -Compress

    $metaPath = Join-Path $outDir "meta.json"
    Set-Content -Path $metaPath -Value $metaJson -NoNewline
    Write-Host "[~] Created meta.json at $metaPath" -ForegroundColor Green

    # Zip artifact (suffix by ABI)
    $zipName = "JellyBridge-$ver_sub.zip"
    $zipPath = Join-Path $releaseDir $zipName
    if (Test-Path $zipPath) { Remove-Item $zipPath }
    Write-Host "[~] Creating ZIP: $zipName" -ForegroundColor Yellow
    Compress-Archive -Path $dllPath, $metaPath -DestinationPath $zipPath -Force
    [GC]::Collect(); [GC]::WaitForPendingFinalizers(); Start-Sleep -Milliseconds 200
    $createdZips += $zipPath

    # MD5 checksum
    $checksum = (Get-FileHash -Path $zipPath -Algorithm MD5).Hash
    Write-Host "[~] Checksum ($ver_sub): $checksum" -ForegroundColor Green

    # Prepare manifest entry for this ABI
    $entry = @{
        version = $ver_sub
        changelog = "Jellyfin $($t.JellyfinVersion): $ChangelogText"
        targetAbi = $minAbi
        sourceUrl = "https://raw.githubusercontent.com/$GitHubUsername/JellyBridge/$Branch/release/$zipName"
        checksum = $checksum
        timestamp = $timestamp
        dependencies = @()
    }
    $newManifestEntries += $entry
}


# Update manifest file: prepend all entries
Write-Host "\nStep 3: Updating $manifestPath with all ABI entries..." -ForegroundColor Yellow
$manifestArray[0].versions = @($newManifestEntries) + $manifestArray[0].versions
$manifestArray | ConvertTo-Json -Depth 10 -AsArray | Set-Content $manifestPath -NoNewline
Write-Host "[~] Updated $manifestPath with multi-ABI entries" -ForegroundColor Green

# Step 8: Commit changes to Git
Write-Host "Step 8: Committing changes to Git..." -ForegroundColor Yellow

# Set project version numbers back to the base version (without subversion) for future development
Start-Sleep -Milliseconds 1000
$csprojContent = Get-Content $csprojPath -Raw
$csprojContent = $csprojContent -replace '<JellyfinVersion>[^<]*</JellyfinVersion>', "<JellyfinVersion>$($TargetABIs[0].JellyfinVersion)</JellyfinVersion>"
$csprojContent = $csprojContent -replace '<AssemblyVersion>[^<]*</AssemblyVersion>', "<AssemblyVersion>$Version</AssemblyVersion>"
$csprojContent = $csprojContent -replace '<FileVersion>[^<]*</FileVersion>', "<FileVersion>$Version</FileVersion>"
Set-Content $csprojPath -Value $csprojContent -NoNewline -ErrorAction Stop
Start-Sleep -Milliseconds 1000

# Explicitly add all changes including release files
git add .
if ($LASTEXITCODE -ne 0) {
    Write-Error "Git add failed!"
    exit 1
}
# Add release files for branch commit (force add to override .gitignore)
git add -f release/
if ($LASTEXITCODE -ne 0) {
    Write-Error "Git add failed!"
    exit 1
}

# Verify release files are staged
$stagedReleaseFiles = git diff --cached --name-only -- "release/*.zip"
if ($stagedReleaseFiles) {
    Write-Host "[~] Staged release files:" -ForegroundColor Green
    $stagedReleaseFiles | ForEach-Object { Write-Host "  - $_" -ForegroundColor Cyan }
} else {
    Write-Host "[~] No new release files to commit (may already be committed)" -ForegroundColor Yellow
}

$commitMessage = "Release $ChangelogText"

git commit -m $commitMessage
if ($LASTEXITCODE -ne 0) {
    Write-Error "Git commit failed!"
    exit 1
}
Write-Host "[~] Committed changes" -ForegroundColor Green

# Step 9: Push changes to GitHub
Write-Host "Step 9: Pushing changes to GitHub branch '$Branch'..." -ForegroundColor Yellow

# Configure git remote with token for authentication
if ($GitHubToken) {
    git remote set-url origin "https://${GitHubUsername}:${GitHubToken}@github.com/${GitHubUsername}/JellyBridge.git"
}

# Push to the specified branch, set upstream if needed
Write-Host "[~] Pushing to origin/$Branch..." -ForegroundColor Cyan
git push --set-upstream origin $Branch
if ($LASTEXITCODE -ne 0) {
    Write-Error "[X] Git push failed!"
    exit 1
}
Write-Host "[~] Successfully pushed to GitHub branch '$Branch'" -ForegroundColor Green

# Remove release files from git after uploading
git restore --staged release/

# Pop back to original directory
Pop-Location
