use crate::models::RunningAppInfo;
use crate::state::normalize_domain;

#[derive(Debug, Clone)]
pub struct WindowRectPx {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

#[derive(Debug, Clone)]
pub struct ForegroundInfo {
    pub hwnd: isize,
    pub pid: u32,
    pub exe_name: String,
    pub window_title: String,
    #[allow(dead_code)]
    pub rect: WindowRectPx,
}

pub fn is_readable_browser(exe_name: &str) -> bool {
    matches!(
        exe_name,
        "chrome.exe" | "msedge.exe" | "firefox.exe" | "brave.exe" | "opera.exe" | "vivaldi.exe"
    )
}

pub fn is_any_browser(exe_name: &str) -> bool {
    matches!(
        exe_name,
        "chrome.exe"
            | "msedge.exe"
            | "firefox.exe"
            | "brave.exe"
            | "arc.exe"
            | "opera.exe"
            | "vivaldi.exe"
            | "zen.exe"
    )
}

pub fn friendly_app_name(exe_name: &str) -> String {
    let base = exe_name.trim_end_matches(".exe");
    match base {
        "chrome" => "Google Chrome".into(),
        "msedge" => "Microsoft Edge".into(),
        "firefox" => "Firefox".into(),
        "brave" => "Brave".into(),
        "code" => "VS Code".into(),
        "cursor" => "Cursor".into(),
        "windowsterminal" => "Windows Terminal".into(),
        "explorer" => "File Explorer".into(),
        "discord" => "Discord".into(),
        "steam" => "Steam".into(),
        "epicgameslauncher" => "Epic Games".into(),
        "robloxplayerbeta" => "Roblox Player".into(),
        "robloxstudiobeta" => "Roblox Studio".into(),
        "spotify" => "Spotify".into(),
        "notion" => "Notion".into(),
        "obsidian" => "Obsidian".into(),
        "onenote" => "OneNote".into(),
        "whatsapp" => "WhatsApp".into(),
        "telegram" => "Telegram".into(),
        "acrobat" => "Adobe Acrobat".into(),
        "winword" => "Word".into(),
        "excel" => "Excel".into(),
        "powerpnt" => "PowerPoint".into(),
        _ => {
            let mut c = base.chars();
            match c.next() {
                None => String::new(),
                Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
            }
        }
    }
}

pub fn set_start_with_windows(enabled: bool) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let run_key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        if enabled {
            if let Ok(exe) = std::env::current_exe() {
                let cmd = format!("\"{}\"", exe.to_string_lossy());
                let _ = Command::new("reg")
                    .args(["add", run_key, "/v", "Kanso", "/t", "REG_SZ", "/d", &cmd, "/f"])
                    .creation_flags(CREATE_NO_WINDOW)
                    .output();
            }
        } else {
            let _ = Command::new("reg")
                .args(["delete", run_key, "/v", "Kanso", "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
        }
    }
    #[cfg(not(windows))]
    {
        let _ = enabled;
    }
}

#[cfg(windows)]
mod imp {
    use super::*;
    use std::collections::HashSet;
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;
    use windows::core::{BSTR, VARIANT};
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;
    use windows::Win32::Foundation::{BOOL, HWND, LPARAM, RECT};
    use windows::Win32::Graphics::Dwm::{
        DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
    };
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::Accessibility::{
        CUIAutomation, IUIAutomation, IUIAutomationElement, IUIAutomationValuePattern,
        TreeScope_Subtree, UIA_ControlTypePropertyId, UIA_EditControlTypeId,
        UIA_ValuePatternId,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetForegroundWindow, GetWindowLongPtrW, GetWindowRect, GetWindowTextLengthW,
        GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindowVisible, SetWindowPos,
        ShowWindow, GWL_EXSTYLE, HWND_TOPMOST, SWP_NOACTIVATE, SWP_SHOWWINDOW, SW_MINIMIZE,
        WS_EX_TOOLWINDOW,
    };

    unsafe fn window_title(hwnd: HWND) -> String {
        let len = GetWindowTextLengthW(hwnd);
        if len <= 0 {
            return String::new();
        }
        let mut buf = vec![0u16; (len + 1) as usize];
        let written = GetWindowTextW(hwnd, &mut buf);
        OsString::from_wide(&buf[..written as usize])
            .to_string_lossy()
            .into_owned()
    }

    unsafe fn process_exe_name(pid: u32) -> Option<String> {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = vec![0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            windows::core::PWSTR(buf.as_mut_ptr()),
            &mut len,
        )
        .is_ok();
        let _ = windows::Win32::Foundation::CloseHandle(handle);
        if !ok || len == 0 {
            return None;
        }
        let full = OsString::from_wide(&buf[..len as usize])
            .to_string_lossy()
            .to_lowercase();
        let exe = full.rsplit('\\').next()?.to_string();
        Some(exe)
    }

    unsafe fn window_rect(hwnd: HWND) -> WindowRectPx {
        let mut r = RECT::default();
        let dwm_ok = DwmGetWindowAttribute(
            hwnd,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut r as *mut _ as *mut _,
            std::mem::size_of::<RECT>() as u32,
        )
        .is_ok();
        if !dwm_ok {
            let _ = GetWindowRect(hwnd, &mut r);
        }
        WindowRectPx {
            x: r.left,
            y: r.top,
            width: (r.right - r.left).max(400),
            height: (r.bottom - r.top).max(300),
        }
    }

    pub fn get_foreground_info() -> Option<ForegroundInfo> {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.0.is_null() {
                return None;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid == 0 {
                return None;
            }
            let exe_name = process_exe_name(pid)?;
            let title = window_title(hwnd);
            let rect = window_rect(hwnd);
            Some(ForegroundInfo {
                hwnd: hwnd.0 as isize,
                pid,
                exe_name,
                window_title: title,
                rect,
            })
        }
    }

    pub fn get_idle_seconds() -> u64 {
        unsafe {
            let mut info = LASTINPUTINFO {
                cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
                dwTime: 0,
            };
            if GetLastInputInfo(&mut info).as_bool() {
                let now = windows::Win32::System::SystemInformation::GetTickCount();
                let diff = now.wrapping_sub(info.dwTime);
                (diff / 1000) as u64
            } else {
                0
            }
        }
    }

    pub fn list_running_apps(self_pid: u32) -> Vec<RunningAppInfo> {
        struct Ctx {
            self_pid: u32,
            seen: HashSet<String>,
            out: Vec<RunningAppInfo>,
        }
        unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let ctx = &mut *(lparam.0 as *mut Ctx);
            if !IsWindowVisible(hwnd).as_bool() || IsIconic(hwnd).as_bool() {
                return true.into();
            }
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
            if (ex & WS_EX_TOOLWINDOW.0) != 0 {
                return true.into();
            }
            let mut cloaked = 0u32;
            let _ = DwmGetWindowAttribute(
                hwnd,
                DWMWA_CLOAKED,
                &mut cloaked as *mut _ as *mut _,
                std::mem::size_of::<u32>() as u32,
            );
            if cloaked != 0 {
                return true.into();
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid == 0 || pid == ctx.self_pid {
                return true.into();
            }
            let title = window_title(hwnd);
            if title.is_empty() {
                return true.into();
            }
            if let Some(exe) = process_exe_name(pid) {
                if !matches!(
                    exe.as_str(),
                    "applicationframehost.exe"
                        | "shellexperiencehost.exe"
                        | "startmenuexperiencehost.exe"
                        | "searchhost.exe"
                        | "textinputhost.exe"
                        | "lockapp.exe"
                ) && ctx.seen.insert(exe.clone())
                {
                    ctx.out.push(RunningAppInfo {
                        display_name: friendly_app_name(&exe),
                        exe_name: exe,
                        title,
                        pid,
                    });
                }
            }
            true.into()
        }

        let mut ctx = Ctx {
            self_pid,
            seen: HashSet::new(),
            out: Vec::new(),
        };
        unsafe {
            let _ = EnumWindows(Some(cb), LPARAM(&mut ctx as *mut _ as isize));
        }
        ctx.out.sort_by(|a, b| a.display_name.cmp(&b.display_name));
        ctx.out
    }

    pub fn minimize_window(hwnd_raw: isize) {
        if hwnd_raw == 0 {
            return;
        }
        unsafe {
            let hwnd = HWND(hwnd_raw as *mut _);
            let _ = ShowWindow(hwnd, SW_MINIMIZE);
        }
    }

    pub fn position_shield_over(shield_hwnd_raw: isize, target_hwnd_raw: isize) {
        if shield_hwnd_raw == 0 || target_hwnd_raw == 0 {
            return;
        }
        unsafe {
            let target = HWND(target_hwnd_raw as *mut _);
            let shield = HWND(shield_hwnd_raw as *mut _);
            let rect = window_rect(target);
            let _ = SetWindowPos(
                shield,
                HWND_TOPMOST,
                rect.x,
                rect.y,
                rect.width,
                rect.height,
                SWP_NOACTIVATE | SWP_SHOWWINDOW,
            );
        }
    }

    pub fn pause_media_if_playing() {
        let _ = std::thread::spawn(|| {
            if let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync() {
                if let Ok(mgr) = op.get() {
                    if let Ok(sessions) = mgr.GetSessions() {
                        let count = sessions.Size().unwrap_or(0);
                        for i in 0..count {
                            if let Ok(sess) = sessions.GetAt(i) {
                                if let Ok(info) = sess.GetPlaybackInfo() {
                                    if let Ok(status) = info.PlaybackStatus() {
                                        if status.0 == 4 {
                                            if let Ok(pause_op) = sess.TryPauseAsync() {
                                                let _ = pause_op.get();
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });
    }

    pub struct BrowserUrlReader {
        uia: Option<IUIAutomation>,
        last_key: (isize, String),
        last_pair: Option<(String, String)>, // (domain, full_url)
    }

    impl BrowserUrlReader {
        pub fn new() -> Self {
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
                let uia: Option<IUIAutomation> =
                    CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER).ok();
                Self {
                    uia,
                    last_key: (0, String::new()),
                    last_pair: None,
                }
            }
        }

        pub fn read_url(
            &mut self,
            hwnd_raw: isize,
            exe_name: &str,
            title: &str,
        ) -> Option<(String, String)> {
            if !is_readable_browser(exe_name) {
                return None;
            }
            let key = (hwnd_raw, title.to_string());
            if key == self.last_key && self.last_pair.is_some() {
                return self.last_pair.clone();
            }
            let pair = self.query_uia_url(hwnd_raw);
            self.last_key = key;
            self.last_pair = pair.clone();
            pair
        }

        fn query_uia_url(&self, hwnd_raw: isize) -> Option<(String, String)> {
            let uia = self.uia.as_ref()?;
            unsafe {
                let hwnd = HWND(hwnd_raw as *mut _);
                let root: IUIAutomationElement = uia.ElementFromHandle(hwnd).ok()?;
                let val = VARIANT::from(UIA_EditControlTypeId.0);
                let cond = uia
                    .CreatePropertyCondition(UIA_ControlTypePropertyId, &val)
                    .ok()?;
                let edits = root.FindAll(TreeScope_Subtree, &cond).ok()?;
                let count = edits.Length().unwrap_or(0).min(24);
                for i in 0..count {
                    let Ok(el) = edits.GetElement(i) else {
                        continue;
                    };
                    let name = el
                        .CurrentName()
                        .map(|b: BSTR| b.to_string().to_lowercase())
                        .unwrap_or_default();
                    let is_bar = name.contains("address")
                        || name.contains("search with")
                        || name.contains("url")
                        || name.contains("search or enter");
                    if !is_bar {
                        continue;
                    }
                    if let Ok(pat_unk) = el.GetCurrentPattern(UIA_ValuePatternId) {
                        if let Ok(vp) =
                            windows::core::Interface::cast::<IUIAutomationValuePattern>(&pat_unk)
                        {
                            if let Ok(raw_url) = vp.CurrentValue() {
                                let text = raw_url.to_string().trim().to_string();
                                if let Some(d) = normalize_domain(&text) {
                                    let full = if text.starts_with("http") {
                                        text
                                    } else {
                                        format!("https://{text}")
                                    };
                                    return Some((d, full));
                                }
                            }
                        }
                    }
                }
            }
            None
        }
    }
}

#[cfg(windows)]
pub use imp::{
    get_foreground_info, get_idle_seconds, list_running_apps, minimize_window,
    pause_media_if_playing, position_shield_over, BrowserUrlReader,
};

#[cfg(not(windows))]
pub fn get_foreground_info() -> Option<ForegroundInfo> {
    None
}
#[cfg(not(windows))]
pub fn get_idle_seconds() -> u64 {
    0
}
#[cfg(not(windows))]
pub fn list_running_apps(_self_pid: u32) -> Vec<RunningAppInfo> {
    vec![]
}
#[cfg(not(windows))]
pub fn minimize_window(_hwnd_raw: isize) {}
#[cfg(not(windows))]
pub fn position_shield_over(_shield_hwnd_raw: isize, _target_hwnd_raw: isize) {}
#[cfg(not(windows))]
pub fn pause_media_if_playing() {}
#[cfg(not(windows))]
pub struct BrowserUrlReader;
#[cfg(not(windows))]
impl BrowserUrlReader {
    pub fn new() -> Self {
        Self
    }
    pub fn read_url(&mut self, _hwnd: isize, _exe: &str, _title: &str) -> Option<(String, String)> {
        None
    }
}
