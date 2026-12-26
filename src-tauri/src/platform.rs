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
        TreeScope_Subtree, UIA_AutomationIdPropertyId, UIA_ClassNamePropertyId,
        UIA_ControlTypePropertyId, UIA_EditControlTypeId, UIA_ValuePatternId,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetLastInputInfo, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT,
        KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, LASTINPUTINFO, VIRTUAL_KEY, VK_CONTROL, VK_LEFT,
        VK_MENU, VK_W,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumChildWindows, EnumWindows, GetClassNameW, GetForegroundWindow, GetWindowLongPtrW,
        GetWindowRect, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
        IsWindow, IsWindowVisible, SetForegroundWindow, SetWindowPos, ShowWindow, GWL_EXSTYLE,
        HWND_NOTOPMOST, HWND_TOPMOST, SWP_HIDEWINDOW, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SWP_SHOWWINDOW, SW_HIDE, SW_MINIMIZE, WS_EX_TOOLWINDOW,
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

    pub fn is_window_alive_and_visible(hwnd_raw: isize) -> bool {
        if hwnd_raw == 0 {
            return false;
        }
        unsafe {
            let hwnd = HWND(hwnd_raw as *mut _);
            IsWindow(hwnd).as_bool() && IsWindowVisible(hwnd).as_bool() && !IsIconic(hwnd).as_bool()
        }
    }

    pub fn get_window_rect_px(hwnd_raw: isize) -> Option<WindowRectPx> {
        if hwnd_raw == 0 {
            return None;
        }
        unsafe {
            let hwnd = HWND(hwnd_raw as *mut _);
            if !IsWindow(hwnd).as_bool() {
                return None;
            }
            Some(window_rect(hwnd))
        }
    }

    /// Returns the browser webpage viewport rect (BELOW tabs, address bar, and bookmarks bar)
    /// so the user can still switch tabs, close tabs, or type a study URL — just like Regain!
    pub fn get_browser_viewport_rect_px(hwnd_raw: isize) -> Option<WindowRectPx> {
        let win_rect = get_window_rect_px(hwnd_raw)?;
        if hwnd_raw == 0 {
            return Some(win_rect);
        }
        struct FindCtx {
            best: Option<WindowRectPx>,
            best_area: i64,
        }
        unsafe extern "system" fn cb(child: HWND, lparam: LPARAM) -> BOOL {
            if !IsWindowVisible(child).as_bool() {
                return true.into();
            }
            let mut cls_buf = [0u16; 128];
            let len = GetClassNameW(child, &mut cls_buf);
            if len > 0 {
                let cls = String::from_utf16_lossy(&cls_buf[..len as usize]);
                if cls == "Chrome_RenderWidgetHostHWND" {
                    let mut r = RECT::default();
                    if GetWindowRect(child, &mut r).is_ok() {
                        let w = (r.right - r.left).max(0);
                        let h = (r.bottom - r.top).max(0);
                        if w >= 300 && h >= 180 {
                            let area = (w as i64) * (h as i64);
                            let ctx = &mut *(lparam.0 as *mut FindCtx);
                            if area > ctx.best_area {
                                ctx.best_area = area;
                                ctx.best = Some(WindowRectPx {
                                    x: r.left,
                                    y: r.top,
                                    width: w,
                                    height: h,
                                });
                            }
                        }
                    }
                }
            }
            true.into()
        }
        let mut ctx = FindCtx {
            best: None,
            best_area: 0,
        };
        unsafe {
            let _ = EnumChildWindows(
                HWND(hwnd_raw as *mut _),
                Some(cb),
                LPARAM(&mut ctx as *mut _ as isize),
            );
        }
        let win_right = win_rect.x + win_rect.width;
        let win_bottom = win_rect.y + win_rect.height;
        if let Some(vp) = ctx.best {
            // Strictly clamp viewport rect inside the browser window so Shield can NEVER spill
            // onto the Windows taskbar, neighboring windows, or other monitors!
            let x = vp.x.max(win_rect.x);
            let y = vp.y.max(win_rect.y + 40);
            let right = (vp.x + vp.width).min(win_right);
            let bottom = (vp.y + vp.height).min(win_bottom);
            let w = right - x;
            let h = bottom - y;
            if w >= 300 && h >= 180 {
                return Some(WindowRectPx {
                    x,
                    y,
                    width: w,
                    height: h,
                });
            }
        }
        // Clean fallback for Firefox/Zen: leave top 108px for tabs + URL bar + bookmarks
        let top_chrome = 108.min((win_rect.height / 3).max(60));
        Some(WindowRectPx {
            x: win_rect.x,
            y: win_rect.y + top_chrome,
            width: win_rect.width,
            height: (win_rect.height - top_chrome).max(200),
        })
    }

    pub fn position_shield_rect(shield_hwnd_raw: isize, rect: &WindowRectPx) {
        if shield_hwnd_raw == 0 || rect.width < 200 || rect.height < 160 {
            return;
        }
        unsafe {
            let shield = HWND(shield_hwnd_raw as *mut _);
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

    /// Hard-hides the Shield window and strips HWND_TOPMOST so it can NEVER linger or swallow clicks.
    pub fn hide_shield_hard(shield_hwnd_raw: isize) {
        if shield_hwnd_raw == 0 {
            return;
        }
        unsafe {
            let shield = HWND(shield_hwnd_raw as *mut _);
            let _ = SetWindowPos(
                shield,
                HWND_NOTOPMOST,
                0,
                0,
                0,
                0,
                SWP_HIDEWINDOW | SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
            let _ = ShowWindow(shield, SW_HIDE);
        }
    }

    #[allow(dead_code)]
    pub fn position_shield_over(shield_hwnd_raw: isize, target_hwnd_raw: isize) {
        if let Some(rect) = get_window_rect_px(target_hwnd_raw) {
            position_shield_rect(shield_hwnd_raw, &rect);
        }
    }

    fn key_input(vk: VIRTUAL_KEY, flags: windows::Win32::UI::Input::KeyboardAndMouse::KEYBD_EVENT_FLAGS) -> INPUT {
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: 0,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        }
    }

    pub fn send_browser_shortcut(target_hwnd_raw: isize, action: &str) {
        if target_hwnd_raw == 0 {
            return;
        }
        let action = action.to_string();
        std::thread::spawn(move || unsafe {
            let hwnd = HWND(target_hwnd_raw as *mut _);
            if !IsWindow(hwnd).as_bool() || IsIconic(hwnd).as_bool() {
                return;
            }
            // Wait for Shield SW_HIDE to finish before activating the browser window
            std::thread::sleep(std::time::Duration::from_millis(60));
            let _ = SetForegroundWindow(hwnd);
            std::thread::sleep(std::time::Duration::from_millis(70));
            // Only send the shortcut if the intended browser ACTUALLY has foreground focus!
            if GetForegroundWindow() != hwnd {
                return;
            }
            match action.as_str() {
                "close_tab" => {
                    // Single atomic SendInput batch guarantees Ctrl is NEVER left stuck down!
                    let inputs = [
                        key_input(VK_CONTROL, Default::default()),
                        key_input(VK_W, Default::default()),
                        key_input(VK_W, KEYEVENTF_KEYUP),
                        key_input(VK_CONTROL, KEYEVENTF_KEYUP),
                    ];
                    let _ = SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
                }
                "go_back" => {
                    // Single atomic SendInput batch with EXTENDEDKEY for Left Arrow!
                    let inputs = [
                        key_input(VK_MENU, Default::default()),
                        key_input(VK_LEFT, KEYEVENTF_EXTENDEDKEY),
                        key_input(VK_LEFT, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP),
                        key_input(VK_MENU, KEYEVENTF_KEYUP),
                    ];
                    let _ = SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
                }
                _ => {}
            }
        });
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
        last_read_at: std::time::Instant,
        last_fallback_scan_at: std::time::Instant,
    }

    impl BrowserUrlReader {
        pub fn new() -> Self {
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
                let uia: Option<IUIAutomation> =
                    CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER).ok();
                let old = std::time::Instant::now() - std::time::Duration::from_secs(10);
                Self {
                    uia,
                    last_key: (0, String::new()),
                    last_pair: None,
                    last_read_at: old,
                    last_fallback_scan_at: old,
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
            // 750ms TTL keeps SPA navigation detection crisp while cutting UIA load sharply
            if key == self.last_key
                && self.last_read_at.elapsed() < std::time::Duration::from_millis(750)
            {
                return self.last_pair.clone();
            }
            let allow_fallback =
                self.last_fallback_scan_at.elapsed() >= std::time::Duration::from_millis(3500);
            let pair = self.query_uia_url(hwnd_raw, exe_name, allow_fallback);
            self.last_key = key;
            self.last_read_at = std::time::Instant::now();
            if pair.is_none() && allow_fallback {
                self.last_fallback_scan_at = std::time::Instant::now();
            }
            self.last_pair = pair.clone();
            pair
        }

        unsafe fn extract_url_from_element(el: &IUIAutomationElement) -> Option<(String, String)> {
            let pat_unk = el.GetCurrentPattern(UIA_ValuePatternId).ok()?;
            let vp = windows::core::Interface::cast::<IUIAutomationValuePattern>(&pat_unk).ok()?;
            let raw_url = vp.CurrentValue().ok()?;
            let text = raw_url.to_string().trim().to_string();
            let d = normalize_domain(&text)?;
            let full = if text.starts_with("http://") || text.starts_with("https://") {
                text
            } else {
                format!("https://{text}")
            };
            Some((d, full))
        }

        fn query_uia_url(
            &self,
            hwnd_raw: isize,
            exe_name: &str,
            allow_fallback: bool,
        ) -> Option<(String, String)> {
            let uia = self.uia.as_ref()?;
            unsafe {
                let hwnd = HWND(hwnd_raw as *mut _);
                let root: IUIAutomationElement = uia.ElementFromHandle(hwnd).ok()?;

                // 1. Fast exact hit for Firefox/Zen address bar
                if exe_name == "firefox.exe" || exe_name == "zen.exe" {
                    let auto_id = VARIANT::from("urlbar-input");
                    if let Ok(cond) = uia.CreatePropertyCondition(UIA_AutomationIdPropertyId, &auto_id) {
                        if let Ok(el) = root.FindFirst(TreeScope_Subtree, &cond) {
                            if let Some(pair) = Self::extract_url_from_element(&el) {
                                return Some(pair);
                            }
                        }
                    }
                } else {
                    // 2. Fast exact hit for Chromium omnibox (Chrome, Edge, Brave, Opera, Vivaldi)
                    let cls = VARIANT::from("OmniboxViewViews");
                    if let Ok(cond) = uia.CreatePropertyCondition(UIA_ClassNamePropertyId, &cls) {
                        if let Ok(el) = root.FindFirst(TreeScope_Subtree, &cond) {
                            if let Some(pair) = Self::extract_url_from_element(&el) {
                                return Some(pair);
                            }
                        }
                    }
                }

                // 3. Throttled fallback scan (only once per 3.5s so we never stall heavy browser tabs!)
                if !allow_fallback {
                    return None;
                }
                let val = VARIANT::from(UIA_EditControlTypeId.0);
                let cond = uia
                    .CreatePropertyCondition(UIA_ControlTypePropertyId, &val)
                    .ok()?;
                let edits = root.FindAll(TreeScope_Subtree, &cond).ok()?;
                let count = edits.Length().unwrap_or(0).min(48);
                for i in 0..count {
                    let Ok(el) = edits.GetElement(i) else {
                        continue;
                    };
                    let name = el
                        .CurrentName()
                        .map(|b: BSTR| b.to_string().to_lowercase())
                        .unwrap_or_default();
                    let cls = el
                        .CurrentClassName()
                        .map(|b: BSTR| b.to_string().to_lowercase())
                        .unwrap_or_default();
                    let is_bar = cls.contains("omnibox")
                        || cls.contains("urlbar")
                        || name.contains("address")
                        || name.contains("search with")
                        || name.contains("url")
                        || name.contains("search or enter")
                        || name.contains("location");
                    if !is_bar {
                        continue;
                    }
                    if let Some(pair) = Self::extract_url_from_element(&el) {
                        return Some(pair);
                    }
                }
            }
            None
        }
    }
}

#[cfg(windows)]
pub use imp::{
    get_browser_viewport_rect_px, get_foreground_info, get_idle_seconds, get_window_rect_px,
    hide_shield_hard, is_window_alive_and_visible, list_running_apps, minimize_window,
    pause_media_if_playing, position_shield_rect, send_browser_shortcut, BrowserUrlReader,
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
pub fn get_window_rect_px(_hwnd_raw: isize) -> Option<WindowRectPx> {
    None
}
#[cfg(not(windows))]
pub fn get_browser_viewport_rect_px(_hwnd_raw: isize) -> Option<WindowRectPx> {
    None
}
#[cfg(not(windows))]
pub fn position_shield_rect(_shield_hwnd_raw: isize, _rect: &WindowRectPx) {}
#[cfg(not(windows))]
pub fn hide_shield_hard(_shield_hwnd_raw: isize) {}
#[cfg(not(windows))]
pub fn send_browser_shortcut(_target_hwnd_raw: isize, _action: &str) {}
#[cfg(not(windows))]
pub fn is_window_alive_and_visible(_hwnd_raw: isize) -> bool {
    false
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
