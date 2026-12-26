use crate::models::StudyChannel;
use regex::Regex;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

fn oembed_cache() -> &'static Mutex<HashMap<String, Option<(String, String)>>> {
    static CACHE: OnceLock<Mutex<HashMap<String, Option<(String, String)>>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn oembed_in_flight() -> &'static Mutex<HashSet<String>> {
    static SET: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
    SET.get_or_init(|| Mutex::new(HashSet::new()))
}

fn urlencode(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 2);
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

fn avatar_cache() -> &'static Mutex<HashMap<String, String>> {
    static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn fetch_channel_avatar(handle_or_id: &str, is_id: bool) -> String {
    if let Some(c) = avatar_cache().lock().unwrap().get(handle_or_id).cloned() {
        return c;
    }
    let page_url = if is_id {
        format!("https://www.youtube.com/channel/{handle_or_id}")
    } else {
        format!("https://www.youtube.com/{handle_or_id}")
    };
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(4))
        .build();
    let img = agent
        .get(&page_url)
        .set(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .call()
        .ok()
        .and_then(|r| r.into_string().ok())
        .and_then(|html| {
            static OG: OnceLock<Regex> = OnceLock::new();
            let re = OG.get_or_init(|| {
                Regex::new(r#"property="og:image"\s+content="([^"]+)""#).expect("valid regex")
            });
            re.captures(&html)
                .and_then(|c| c.get(1))
                .map(|m| m.as_str().replace("&amp;", "&"))
        })
        .unwrap_or_default();
    if !img.is_empty() {
        avatar_cache()
            .lock()
            .unwrap()
            .insert(handle_or_id.to_string(), img.clone());
    }
    img
}

pub fn suggested_channels() -> Vec<StudyChannel> {
    let mut base = vec![
        StudyChannel {
            id: "UCYO_jab_esuFRV4b17AJtAw".into(),
            name: "3Blue1Brown".into(),
            handle: "@3blue1brown".into(),
            subscribers: "7M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UCEBb1b_L6zDS3xTUrIALZOw".into(),
            name: "MIT OpenCourseWare".into(),
            handle: "@mitocw".into(),
            subscribers: "5.5M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UCiGyWN6DEbnj2alu7iapuKQ".into(),
            name: "Physics Wallah - Alakh Pandey".into(),
            handle: "@PhysicsWallah".into(),
            subscribers: "12M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UC91RZv71f8p0VV2gaFI07pg".into(),
            name: "JEE Wallah".into(),
            handle: "@JEEWallah".into(),
            subscribers: "2M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UC4a-Gbdw7vOaccHmFo40b9g".into(),
            name: "Khan Academy".into(),
            handle: "@khanacademy".into(),
            subscribers: "8.8M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UCX6b17PVsYBQ0ip5gyeme-Q".into(),
            name: "CrashCourse".into(),
            handle: "@crashcourse".into(),
            subscribers: "16M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UC8butISFwT-Wl7EV0hUK0BQ".into(),
            name: "freeCodeCamp.org".into(),
            handle: "@freecodecamp".into(),
            subscribers: "10M subscribers".into(),
            avatar_url: String::new(),
        },
        StudyChannel {
            id: "UC9-y-6csu5WGm29I7JiwpnA".into(),
            name: "Computerphile".into(),
            handle: "@Computerphile".into(),
            subscribers: "2.5M subscribers".into(),
            avatar_url: String::new(),
        },
    ];
    // Resolve real YouTube channel avatars in parallel threads (cached in memory!)
    std::thread::scope(|s| {
        let handles: Vec<_> = base
            .iter()
            .map(|ch| {
                let id = ch.id.clone();
                s.spawn(move || fetch_channel_avatar(&id, true))
            })
            .collect();
        for (ch, h) in base.iter_mut().zip(handles) {
            if let Ok(url) = h.join() {
                ch.avatar_url = url;
            }
        }
    });
    base
}

fn find_channel_renderers(val: &Value, out: &mut Vec<StudyChannel>, limit: usize) {
    if out.len() >= limit {
        return;
    }
    match val {
        Value::Object(map) => {
            if let Some(cr) = map.get("channelRenderer") {
                if let Some(ch) = parse_channel_renderer(cr) {
                    if !out.iter().any(|x| x.id == ch.id) {
                        out.push(ch);
                    }
                }
            }
            for v in map.values() {
                if out.len() >= limit {
                    break;
                }
                find_channel_renderers(v, out, limit);
            }
        }
        Value::Array(arr) => {
            for v in arr {
                if out.len() >= limit {
                    break;
                }
                find_channel_renderers(v, out, limit);
            }
        }
        _ => {}
    }
}

fn parse_channel_renderer(cr: &Value) -> Option<StudyChannel> {
    let id = cr.get("channelId")?.as_str()?.to_string();
    let name = cr
        .get("title")
        .and_then(|t| t.get("simpleText"))
        .and_then(|s| s.as_str())?
        .to_string();

    let mut handle = cr
        .get("subscriberCountText")
        .and_then(|t| t.get("simpleText"))
        .and_then(|s| s.as_str())
        .unwrap_or("")
        .to_string();

    let mut subscribers = cr
        .get("videoCountText")
        .and_then(|t| t.get("simpleText"))
        .and_then(|s| s.as_str())
        .unwrap_or("")
        .to_string();

    // YouTube alternates which field holds @handle vs subscriber count
    if handle.to_lowercase().contains("subscriber") && !subscribers.to_lowercase().contains("subscriber") {
        std::mem::swap(&mut handle, &mut subscribers);
    }
    if handle.is_empty() {
        handle = cr
            .get("navigationEndpoint")
            .and_then(|n| n.get("commandMetadata"))
            .and_then(|c| c.get("webCommandMetadata"))
            .and_then(|w| w.get("url"))
            .and_then(|u| u.as_str())
            .map(|u| u.trim_start_matches('/').to_string())
            .unwrap_or_default();
    }

    let mut avatar_url = cr
        .get("thumbnail")
        .and_then(|t| t.get("thumbnails"))
        .and_then(|a| a.as_array())
        .and_then(|a| a.last())
        .and_then(|x| x.get("url"))
        .and_then(|u| u.as_str())
        .unwrap_or("")
        .to_string();
    if avatar_url.starts_with("//") {
        avatar_url = format!("https:{avatar_url}");
    }

    Some(StudyChannel {
        id,
        name,
        handle,
        subscribers,
        avatar_url,
    })
}

/// Live YouTube channel search with zero API key needed (uses YouTube's channel-only filter `sp=EgIQAg%3D%3D`).
pub fn search_youtube_channels(query: &str) -> Vec<StudyChannel> {
    let q = query.trim();
    if q.len() < 2 {
        return suggested_channels();
    }
    let url = format!(
        "https://www.youtube.com/results?search_query={}&sp=EgIQAg%253D%253D",
        urlencode(q)
    );
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(6))
        .build();
    let resp = agent
        .get(&url)
        .set(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .set("Accept-Language", "en-US,en;q=0.9")
        .call();

    let Ok(body) = resp.and_then(|r| Ok(r.into_string().unwrap_or_default())) else {
        return vec![];
    };

    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| {
        Regex::new(r"var ytInitialData = (\{.+?\});</script>").expect("valid regex")
    });

    if let Some(caps) = re.captures(&body) {
        if let Some(m) = caps.get(1) {
            if let Ok(json) = serde_json::from_str::<Value>(m.as_str()) {
                let mut found = Vec::new();
                find_channel_renderers(&json, &mut found, 10);
                return found;
            }
        }
    }
    vec![]
}

/// Non-blocking cache lookup: returns immediately if cached, otherwise spawns a background fetch
/// so the Windows blocking loop NEVER stalls on network latency.
pub fn lookup_video_channel_async(video_url: &str) -> Option<(String, String)> {
    let clean = video_url.split('&').next().unwrap_or(video_url).trim();
    if !clean.contains("youtube.com/watch")
        && !clean.contains("youtu.be/")
        && !clean.contains("youtube.com/live/")
    {
        return None;
    }
    if let Some(cached) = oembed_cache().lock().unwrap().get(clean).cloned() {
        return cached;
    }
    let key = clean.to_string();
    {
        let mut inflight = oembed_in_flight().lock().unwrap();
        if !inflight.insert(key.clone()) {
            return None;
        }
    }
    std::thread::spawn(move || {
        let _ = lookup_video_channel(&key);
        oembed_in_flight().lock().unwrap().remove(&key);
    });
    None
}

/// Resolves `(author_name, author_url)` for a YouTube video URL via keyless oEmbed, cached in memory.
pub fn lookup_video_channel(video_url: &str) -> Option<(String, String)> {
    let clean = video_url.split('&').next().unwrap_or(video_url).trim();
    if !clean.contains("youtube.com/watch") && !clean.contains("youtu.be/") && !clean.contains("youtube.com/live/") {
        return None;
    }
    if let Some(cached) = oembed_cache().lock().unwrap().get(clean).cloned() {
        return cached;
    }
    let full = if clean.starts_with("http") {
        clean.to_string()
    } else {
        format!("https://{clean}")
    };
    let url = format!(
        "https://www.youtube.com/oembed?url={}&format=json",
        urlencode(&full)
    );
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(4))
        .build();
    let result = agent
        .get(&url)
        .call()
        .ok()
        .and_then(|r| r.into_json::<Value>().ok())
        .and_then(|v| {
            let name = v.get("author_name")?.as_str()?.to_string();
            let aurl = v
                .get("author_url")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_string();
            Some((name, aurl))
        });

    oembed_cache()
        .lock()
        .unwrap()
        .insert(clean.to_string(), result.clone());
    result
}

pub fn channel_matches_allowed(
    author_name: &str,
    author_url: &str,
    allowed: &[StudyChannel],
) -> bool {
    let name_l = author_name.trim().to_lowercase();
    let url_l = author_url.trim().to_lowercase();
    allowed.iter().any(|ch| {
        let cn = ch.name.trim().to_lowercase();
        let ch_h = ch.handle.trim().to_lowercase();
        let ch_id = ch.id.trim().to_lowercase();
        (!cn.is_empty() && (name_l == cn || name_l.contains(&cn) || cn.contains(&name_l)))
            || (!ch_h.is_empty() && url_l.contains(&ch_h))
            || (!ch_id.is_empty() && url_l.contains(&ch_id))
    })
}
