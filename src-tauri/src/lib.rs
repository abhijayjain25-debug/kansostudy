mod commands;
mod engine;
mod installed;
mod models;
mod platform;
mod state;
mod youtube;

use state::AppState;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state = AppState::new();
    let engine_state = app_state.clone();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(app_state)
        .setup(move |app| {
            let show_item = MenuItem::with_id(app, "show", "Open Kanso", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Kanso", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Kanso — Focus & Study Basecamp")
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let _ = tray_builder.build(app)?;

            engine::spawn_monitor(app.handle().clone(), engine_state.clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let close_to_tray = window
                        .state::<AppState>()
                        .0
                        .lock()
                        .map(|rt| rt.data.settings.close_to_tray)
                        .unwrap_or(true);
                    if close_to_tray {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::get_running_apps,
            commands::get_installed_apps,
            commands::refresh_installed_apps,
            commands::search_youtube_channels,
            commands::get_suggested_channels,
            commands::start_session,
            commands::pause_session,
            commands::resume_session,
            commands::take_break,
            commands::end_session,
            commands::save_blocklist,
            commands::save_schedule,
            commands::delete_schedule,
            commands::save_subject,
            commands::delete_subject,
            commands::import_syllabus,
            commands::log_workout,
            commands::delete_workout,
            commands::set_weekly_goal,
            commands::claim_weekly_goal,
            commands::add_reward,
            commands::redeem_reward,
            commands::update_progression,
            commands::add_journal_note,
            commands::save_settings,
            commands::shield_return_to_work,
            commands::shield_close_tab,
            commands::shield_go_back,
            commands::shield_grant_pass,
            commands::quit_app,
            commands::export_data_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kanso");
}
