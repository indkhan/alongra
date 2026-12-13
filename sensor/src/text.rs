use windows::{
    Win32::{
        Foundation::HWND,
        UI::{Accessibility::*, WindowsAndMessaging::FindWindowExW},
    },
    core::{Result, w},
};

#[derive(Default)]
pub struct View {
    pub lines: Vec<String>,
    pub focused: String,
    pub selection: String,
    pub password: bool,
    pub call_controls: bool,
    pub url: Option<String>,
    address: Option<String>,
    document: Option<IUIAutomationElement>,
    size: usize,
    visited: usize,
}

fn value(node: &IUIAutomationElement) -> Option<String> {
    unsafe {
        let p: IUIAutomationValuePattern = node.GetCurrentPatternAs(UIA_ValuePatternId).ok()?;
        Some(String::from_utf16_lossy(&p.CurrentValue().ok()?))
    }
}

fn ranges(list: Result<IUIAutomationTextRangeArray>) -> Result<String> {
    let list = list?;
    let mut text = String::new();
    unsafe {
        for i in 0..list.Length()?.min(32) {
            let left = 12000 - text.chars().count() as i32;
            if left <= 0 {
                break;
            }
            let part = String::from_utf16_lossy(&list.GetElement(i)?.GetText(left)?);
            if !text.is_empty() && !text.ends_with('\n') && !part.starts_with('\n') {
                text.push('\n');
            }
            text.push_str(&part);
        }
    }
    Ok(text)
}

impl View {
    fn walk(
        &mut self,
        node: &IUIAutomationElement,
        depth: usize,
        in_doc: bool,
        url_only: bool,
    ) -> Result<()> {
        self.visited += 1;
        unsafe {
            if depth > 64 || node.CachedIsOffscreen()?.as_bool() {
                return Ok(());
            }
            if node.CachedIsPassword()?.as_bool() {
                self.password = true;
                return Ok(());
            }
            let role = node.CachedControlType()?;
            let document = role == UIA_DocumentControlTypeId;
            let edit = role == UIA_EditControlTypeId;
            if edit && !in_doc {
                let id = String::from_utf16_lossy(&node.CachedAutomationId()?).to_lowercase();
                if matches!(
                    id.as_str(),
                    "address and search bar"
                        | "addresseditbox"
                        | "urlbar-input"
                        | "omnibox"
                        | "address and search bar edit box"
                ) {
                    if !node.CachedHasKeyboardFocus()?.as_bool() {
                        self.address = value(node).and_then(|v| {
                            if v.starts_with("https://") || v.starts_with("http://") {
                                Some(v)
                            } else if v.contains('.') && !v.contains([' ', ':']) {
                                Some(format!("https://{v}"))
                            } else {
                                None
                            }
                        });
                    }
                    return Ok(());
                }
            }
            if document && !in_doc && self.url.is_none() {
                self.document = Some(node.clone());
                self.url =
                    value(node).filter(|s| s.starts_with("https://") || s.starts_with("http://"));
            }
            if url_only && document {
                return Ok(());
            }
            if !url_only {
                if role == UIA_ButtonControlTypeId {
                    let name = String::from_utf16_lossy(&node.CachedName()?).to_lowercase();
                    self.call_controls |= [
                        "leave call",
                        "end call",
                        "hang up",
                        "leave meeting",
                        "disconnect",
                        "auflegen",
                        "anruf beenden",
                        "besprechung verlassen",
                    ]
                    .iter()
                    .any(|label| name.starts_with(label));
                }
                let focused = node.CachedHasKeyboardFocus()?.as_bool();
                let mut line = String::new();
                if (edit || document)
                    && focused
                    && let Ok(p) =
                        node.GetCurrentPatternAs::<IUIAutomationTextPattern>(UIA_TextPatternId)
                {
                    self.selection = ranges(p.GetSelection()).unwrap_or_default();
                    if edit {
                        line = ranges(p.GetVisibleRanges()).unwrap_or_default();
                    }
                }
                if line.is_empty()
                    && (role == UIA_TextControlTypeId
                        || role == UIA_ListItemControlTypeId
                        || role == UIA_DataItemControlTypeId
                        || role == UIA_HyperlinkControlTypeId
                        || (focused
                            && depth > 0
                            && !edit
                            && !document
                            && role != UIA_WindowControlTypeId))
                {
                    line = String::from_utf16_lossy(&node.CachedName()?);
                }
                if focused {
                    self.focused = line.clone();
                }
                let line = line.trim();
                if !line.is_empty() && self.lines.last().is_none_or(|last| last != line) {
                    let bounded: String = line.chars().take(32000 - self.size).collect();
                    self.size += bounded.chars().count();
                    self.lines.push(bounded);
                }
            }
            if let Ok(children) = node.GetCachedChildren() {
                for i in 0..children.Length()? {
                    if self.visited >= 6000
                        || self.size >= 32000
                        || (url_only && self.url.is_some())
                    {
                        break;
                    }
                    if let Ok(child) = children.GetElement(i) {
                        let _ = self.walk(&child, depth + 1, in_doc || document, url_only);
                    }
                }
            }
        }
        Ok(())
    }
}

pub fn read(uia: &IUIAutomation, hwnd: HWND, url_only: bool) -> Result<View> {
    unsafe {
        let cache = uia.CreateCacheRequest()?;
        cache.SetTreeScope(TreeScope_Subtree)?;
        for property in [
            UIA_ControlTypePropertyId,
            UIA_IsOffscreenPropertyId,
            UIA_IsPasswordPropertyId,
            UIA_AutomationIdPropertyId,
            UIA_HasKeyboardFocusPropertyId,
        ] {
            cache.AddProperty(property)?;
        }
        if !url_only {
            cache.AddProperty(UIA_NamePropertyId)?;
        }
        let mut view = View::default();
        let root = uia.ElementFromHandleBuildCache(hwnd, &cache);
        if let Ok(node) = &root {
            view.walk(node, 0, false, url_only)?;
        }
        // Some WinUI hosts expose their WebView only through the child HWND.
        if view.url.is_none() && view.lines.is_empty() {
            if let Ok(child) = FindWindowExW(Some(hwnd), None, w!("Chrome_WidgetWin_0"), None) {
                let node = uia.ElementFromHandleBuildCache(child, &cache)?;
                view.walk(&node, 0, false, url_only)?;
            } else {
                root?;
            }
        }
        if view.url.is_none() {
            view.url = view.address.take();
        }
        // Rich editors can expose a TextPattern with no text children.
        // Do not request a whole document, including its offscreen contents.
        if !url_only
            && !view.password
            && let Some(doc) = &view.document
            && let Ok(pattern) =
                doc.GetCurrentPatternAs::<IUIAutomationTextPattern>(UIA_TextPatternId)
        {
            if view.selection.is_empty() {
                view.selection = ranges(pattern.GetSelection()).unwrap_or_default();
            }
            if view.lines.is_empty()
                && let Ok(visible) = ranges(pattern.GetVisibleRanges())
            {
                view.lines.push(visible);
            }
        }
        Ok(view)
    }
}
