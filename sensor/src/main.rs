mod attention;
mod ocr;
mod text;
use serde_json::{Value, json};
use std::io::{self, BufRead};
use windows::{
    Win32::{
        Foundation::{CloseHandle, HWND, RECT},
        Graphics::{
            Dwm::{DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS, DwmGetWindowAttribute},
            Gdi::*,
        },
        System::{Com::*, SystemInformation::GetTickCount, Threading::*},
        UI::{Accessibility::*, Input::KeyboardAndMouse::*, Shell::*, WindowsAndMessaging::*},
    },
    core::{Interface, PWSTR, Result},
};

fn foreground() -> Option<(HWND, Value)> {
    unsafe {
        let fixture = std::env::args()
            .nth(1)
            .and_then(|v| v.parse::<usize>().ok());
        let hwnd = fixture.map_or_else(|| GetForegroundWindow(), |v| HWND(v as _));
        let mut pid = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == 0 || IsIconic(hwnd).as_bool() || !IsWindowVisible(hwnd).as_bool() {
            return None;
        }
        let mut cloaked = 0u32;
        DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, (&mut cloaked as *mut u32).cast(), 4).ok()?;
        if cloaked != 0 {
            return None;
        }
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = [0u16; 32768];
        let mut len = buf.len() as u32;
        let result = QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_WIN32,
            PWSTR(buf.as_mut_ptr()),
            &mut len,
        );
        let _ = CloseHandle(process);
        result.ok()?;
        let path = String::from_utf16_lossy(&buf[..len as usize]);
        let app = std::path::Path::new(&path).file_name()?.to_str()?;
        let n = GetWindowTextW(hwnd, &mut buf);
        let title = String::from_utf16_lossy(&buf[..n as usize]);
        if fixture.is_some() && title != "Alongra sensor check" {
            return None;
        }
        let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        let mut info = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        let mut rect = RECT::default();
        let fullscreen = GetMonitorInfoW(monitor, &mut info).as_bool()
            && GetWindowRect(hwnd, &mut rect).is_ok()
            && rect == info.rcMonitor;
        Some((
            hwnd,
            json!({"hwnd":(hwnd.0 as usize).to_string(),"pid":pid,"app":app,"title":title,
            "monitor":monitor.0 as usize,"fullscreen":fullscreen}),
        ))
    }
}

fn handle(uia: &IUIAutomation, req: &Value) -> Option<Value> {
    let (hwnd, window) = foreground()?;
    if req["op"] == "probe" {
        let mut last = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            ..Default::default()
        };
        let idle = unsafe {
            GetLastInputInfo(&mut last).ok().ok()?;
            GetTickCount().wrapping_sub(last.dwTime)
        };
        let state = unsafe { SHQueryUserNotificationState().ok() };
        if state == Some(QUNS_NOT_PRESENT) {
            return None;
        }
        let mut info = GUITHREADINFO {
            cbSize: std::mem::size_of::<GUITHREADINFO>() as u32,
            ..Default::default()
        };
        let caret =
            unsafe { GetGUIThreadInfo(0, &mut info).is_ok() && !info.hwndCaret.0.is_null() };
        // Only the explicit handoff needs physical screen coordinates.
        let frame =
            if req["locate"] == true {
                let mut r = RECT::default();
                unsafe {
                DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS,
                    (&mut r as *mut RECT).cast(), std::mem::size_of::<RECT>() as u32).ok()
            }.map(|_| json!({"x":r.left,"y":r.top,"width":r.right-r.left,"height":r.bottom-r.top}))
            } else {
                None
            };
        let microphones = attention::active(windows::Win32::Media::Audio::eCapture).ok();
        let mic = microphones.as_ref().map(|p| !p.is_empty());
        let pid = window["pid"].as_u64()? as u32;
        let duplex = microphones.is_some_and(|p| p.contains(&pid))
            && attention::active(windows::Win32::Media::Audio::eRender)
                .is_ok_and(|p| p.contains(&pid));
        return Some(
            json!({"window":window,"frame":frame,"idle":idle,"caret":caret,"presenting":state==Some(QUNS_PRESENTATION_MODE),
            "micActive":mic,"duplex":duplex,
            "quiet":state==Some(QUNS_QUIET_TIME)}),
        );
    }
    if window != req["window"] {
        return None;
    }
    let result = match req["op"].as_str()? {
        "url" => json!({"url":text::read(uia,hwnd,true).ok()?.url}),
        "read" => {
            let view = text::read(uia, hwnd, false).ok()?;
            if json!(view.url) != req["url"] {
                return None;
            }
            let mut body = view.lines.join("\n");
            let mut via = if body.is_empty() && view.selection.is_empty() {
                "metadata"
            } else {
                "uia"
            };
            if via == "metadata"
                && req["ocr"] == true
                && !view.password
                && foreground()?.1 == window
                && let Ok(words) = ocr::read(hwnd)
            {
                body = words.chars().take(32000).collect();
                if !body.is_empty() {
                    via = "ocr";
                }
            }
            json!({"callControls":view.call_controls,"via":via,"text":body,"focusedText":view.focused,"selection":view.selection})
        }
        _ => return None,
    };
    (foreground()?.1 == window).then_some(result)
}

// This process owns no windows. All COM objects stay on this MTA thread.
fn main() -> Result<()> {
    unsafe {
        CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
    }
    let uia: IUIAutomation =
        unsafe { CoCreateInstance(&CUIAutomation8, None, CLSCTX_INPROC_SERVER)? };
    if let Ok(config) = uia.cast::<IUIAutomation2>() {
        unsafe {
            config.SetConnectionTimeout(1500)?;
            config.SetTransactionTimeout(1500)?;
        }
    }
    for line in io::stdin().lock().lines().map_while(|line| line.ok()) {
        let result = serde_json::from_str(&line)
            .ok()
            .and_then(|req| handle(&uia, &req));
        println!("{}", result.unwrap_or(Value::Null));
    }
    Ok(())
}
