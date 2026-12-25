use crate::models::InstalledAppInfo;
use crate::platform::friendly_app_name;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

fn cache_path() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("Kanso");
    let _ = fs::create_dir_all(&dir);
    dir.join("installed-apps-v2.json")
}

pub fn load_cached_apps() -> Vec<InstalledAppInfo> {
    if let Ok(raw) = fs::read_to_string(cache_path()) {
        if let Ok(list) = serde_json::from_str::<Vec<InstalledAppInfo>>(&raw) {
            if !list.is_empty() {
                return list;
            }
        }
    }
    vec![]
}

fn categorize(exe: &str, name: &str) -> String {
    let hay = format!("{exe} {name}").to_lowercase();
    if ["chrome", "edge", "firefox", "brave", "opera", "vivaldi", "arc", "zen"]
        .iter()
        .any(|k| hay.contains(k))
    {
        "Browser".into()
    } else if ["discord", "whatsapp", "telegram", "slack", "teams", "zoom", "signal"]
        .iter()
        .any(|k| hay.contains(k))
    {
        "Social & Chat".into()
    } else if [
        "steam", "epic", "roblox", "valorant", "riot", "minecraft", "ea desktop", "battle.net",
        "ubisoft", "gog", "game",
    ]
    .iter()
    .any(|k| hay.contains(k))
    {
        "Games".into()
    } else if ["spotify", "netflix", "vlc", "prime", "media", "twitch", "plex", "audacity", "blender", "capcut"]
        .iter()
        .any(|k| hay.contains(k))
    {
        "Media & Create".into()
    } else if [
        "code", "cursor", "studio", "terminal", "notion", "obsidian", "word", "excel",
        "powerpoint", "onenote", "acrobat", "pdf", "anki", "intellij", "pycharm", "git", "antigravity",
    ]
    .iter()
    .any(|k| hay.contains(k))
    {
        "Study & Work".into()
    } else {
        "App".into()
    }
}

/// Scans Start Menu shortcuts, Registry Uninstall, and App Paths, AND extracts REAL native Windows icons as data URLs!
pub fn scan_installed_apps() -> Vec<InstalledAppInfo> {
    let mut map: HashMap<String, InstalledAppInfo> = HashMap::new();

    #[cfg(windows)]
    {
        let script = r#"
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Drawing
$seen = @{}
$items = @()
$ws = New-Object -ComObject WScript.Shell

function Get-IconDataUrl([string]$path) {
  if (-not $path -or -not (Test-Path $path)) { return '' }
  try {
    $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($path)
    if ($null -eq $ico) { return '' }
    $bmp = $ico.ToBitmap()
    $resized = New-Object System.Drawing.Bitmap(32, 32)
    $g = [System.Drawing.Graphics]::FromImage($resized)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($bmp, 0, 0, 32, 32)
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $b64 = [Convert]::ToBase64String($ms.ToArray())
    $ms.Dispose(); $resized.Dispose(); $bmp.Dispose(); $ico.Dispose()
    return "data:image/png;base64,$b64"
  } catch { return '' }
}

function Add-Entry([string]$exePath, [string]$dispName) {
  if (-not $exePath) { return }
  $cleanPath = ($exePath -split ',')[0].Trim('"').Trim()
  if (-not $cleanPath.ToLower().EndsWith('.exe')) { return }
  $leaf = [System.IO.Path]::GetFileName($cleanPath).ToLower()
  if ($leaf -match '^(unins|uninstall|setup|update|installer|helper|crash|vc_redist|dxsetup|msiexec|rundll32|cmd|powershell|conhost|kanso)' -or $leaf -match '(-askpass|-proxy|-make-data|verifier|bugreport)') { return }
  if ($seen.ContainsKey($leaf)) {
    if (-not $seen[$leaf].icon -and (Test-Path $cleanPath)) {
      $seen[$leaf].icon = Get-IconDataUrl $cleanPath
    }
    return
  }
  $entry = [pscustomobject]@{
    exe = $leaf
    name = $(if ($dispName) { $dispName.Trim() } else { [System.IO.Path]::GetFileNameWithoutExtension($leaf) })
    icon = Get-IconDataUrl $cleanPath
  }
  $seen[$leaf] = $entry
}

$roots = @(
  "$env:ProgramData\Microsoft\Windows\Start Menu\Programs",
  "$env:APPDATA\Microsoft\Windows\Start Menu\Programs"
)
foreach ($r in $roots) {
  if (Test-Path $r) {
    Get-ChildItem -Path $r -Filter '*.lnk' -Recurse | ForEach-Object {
      try {
        $sc = $ws.CreateShortcut($_.FullName)
        Add-Entry $sc.TargetPath $_.BaseName
      } catch {}
    }
  }
}

$regPaths = @(
  'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
foreach ($rp in $regPaths) {
  Get-ItemProperty $rp | Where-Object { $_.DisplayName -and $_.DisplayIcon } | ForEach-Object {
    Add-Entry $_.DisplayIcon $_.DisplayName
  }
}

Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\*', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\*' | ForEach-Object {
  $p = $_.'(default)'
  if ($p) {
    Add-Entry $p ([System.IO.Path]::GetFileNameWithoutExtension($_.PSChildName))
  }
}

$seen.Values | ConvertTo-Json -Compress -Depth 2
"#;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        if let Ok(output) = Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            if output.status.success() {
                let text = String::from_utf8_lossy(&output.stdout);
                if let Ok(items) = serde_json::from_str::<Vec<serde_json::Value>>(text.trim()) {
                    for it in items {
                        let exe = it
                            .get("exe")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim()
                            .to_lowercase();
                        let raw_name = it
                            .get("name")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim();
                        let icon_data_url = it
                            .get("icon")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string();
                        if exe.is_empty() {
                            continue;
                        }
                        let display_name = if raw_name.is_empty() || raw_name.len() > 64 {
                            friendly_app_name(&exe)
                        } else {
                            raw_name.to_string()
                        };
                        map.insert(
                            exe.clone(),
                            InstalledAppInfo {
                                category: categorize(&exe, &display_name),
                                exe_name: exe,
                                display_name,
                                icon_data_url,
                            },
                        );
                    }
                }
            }
        }
    }

    let mut list: Vec<InstalledAppInfo> = map.into_values().collect();
    list.sort_by(|a, b| a.display_name.to_lowercase().cmp(&b.display_name.to_lowercase()));
    if !list.is_empty() {
        if let Ok(json) = serde_json::to_string(&list) {
            let _ = fs::write(cache_path(), json);
        }
    }
    list
}
