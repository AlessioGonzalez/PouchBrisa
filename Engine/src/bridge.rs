//! Narrow C ABI for Swift. Callers keep the immutable catalog and atomic gate
//! alive for each call. Borrowed UTF-8 slices are copied before release.
use crate::{
    engine::*,
    plan::*,
    status::Sampler,
    upkeep::{self, Upkeep},
};
use serde::Deserialize;
use serde_json::json;
use std::{
    ffi::{CStr, CString, c_char, c_void},
    os::unix::ffi::OsStrExt,
    panic::{AssertUnwindSafe, catch_unwind},
    path::{Path, PathBuf},
    ptr,
    sync::atomic::Ordering::Relaxed,
};

#[repr(C)]
struct Text {
    start: *const u8,
    length: usize,
}
impl Text {
    fn new(s: &str) -> Self {
        Self {
            start: s.as_ptr(),
            length: s.len(),
        }
    }
}
#[repr(C)]
struct Row {
    path: Text,
    reason: Text,
    app: Text,
    bytes: u64,
    device: u64,
    kind: u64,
    modified: i64,
    group: i64,
    quick: i64,
}

// Callers pass valid NUL-terminated UTF-8 strings. The returned borrow never escapes this module.
unsafe fn string<'a>(s: *const c_char) -> Option<&'a str> {
    if s.is_null() {
        return None;
    }
    unsafe { CStr::from_ptr(s) }.to_str().ok()
}
fn response(f: impl FnOnce() -> Option<serde_json::Value>) -> *mut c_char {
    catch_unwind(AssertUnwindSafe(|| {
        CString::new(f()?.to_string()).ok().map(CString::into_raw)
    }))
    .ok()
    .flatten()
    .unwrap_or(ptr::null_mut())
}
#[unsafe(no_mangle)]
extern "C" fn pb_gate() -> *mut Progress {
    Box::into_raw(Box::default())
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_drop_gate(g: *mut Progress) {
    if !g.is_null() {
        unsafe { drop(Box::from_raw(g)) }
    }
}
#[unsafe(no_mangle)]
extern "C" fn pb_pause(g: &Progress, pause: bool) {
    g.paused.store(pause, Relaxed);
}
#[unsafe(no_mangle)]
extern "C" fn pb_cancel(g: &Progress) {
    g.cancel.store(true, Relaxed);
}
#[unsafe(no_mangle)]
extern "C" fn pb_phase(g: &Progress) -> u64 {
    g.phase.load(Relaxed)
}
#[unsafe(no_mangle)]
extern "C" fn pb_seen(g: &Progress) -> u64 {
    g.seen.load(Relaxed)
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_scan(
    home: *const c_char,
    opts: *const c_char,
    g: &Progress,
) -> *mut Catalog {
    catch_unwind(|| {
        let cfg: Scope = serde_json::from_str(unsafe { string(opts) }?).ok()?;
        let root = Path::new(unsafe { string(home) }?);
        scan(root, &cfg, g).ok().map(|c| Box::into_raw(Box::new(c)))
    })
    .ok()
    .flatten()
    .unwrap_or(ptr::null_mut())
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_drop_report(c: *mut Catalog) {
    if !c.is_null() {
        unsafe { drop(Box::from_raw(c)) }
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_release_text(s: *mut c_char) {
    if !s.is_null() {
        unsafe { drop(CString::from_raw(s)) }
    }
}
#[unsafe(no_mangle)]
extern "C" fn pb_count(c: &Catalog) -> usize {
    c.items.len()
}
#[unsafe(no_mangle)]
extern "C" fn pb_item(c: &Catalog, i: usize, out: &mut Row) -> bool {
    let Some(item) = c.items.get(i) else {
        return false;
    };
    let Some(path) = item.path.to_str() else {
        return false;
    };
    *out = Row {
        path: Text::new(path),
        reason: Text::new(item.reason.unwrap_or("")),
        app: Text::new(item.app.as_deref().unwrap_or("")),
        bytes: item.bytes,
        device: item.device(),
        kind: item.kind as u64,
        modified: item.modified,
        group: item.group.map_or(-1, |g| g as i64),
        quick: item.quick.map_or(-1, |g| g as i64),
    };
    true
}
#[unsafe(no_mangle)]
extern "C" fn pb_summary(c: &Catalog) -> *mut c_char {
    response(|| {
        let media: Vec<Vec<_>> = c
            .similar
            .iter()
            .map(|v| {
                v.iter()
                    .map(|s| json!({"index":s.id,"detail":s.detail,"duration":s.seconds}))
                    .collect()
            })
            .collect();
        Some(
            json!({"roots":c.roots,"issues":c.issues,"skipped":c.skipped,"empty":c.empty,"redundant":c.repeated,"bytes":c.total,
            "kinds":c.kinds,"projects":c.projects,"media":media,"twins":c.twins,"incomplete":c.incomplete,"folders":c.folders,"missing":c.app_missing}),
        )
    })
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_filter(
    c: &Catalog,
    query: *const c_char,
    json: *const c_char,
    ids: *mut usize,
    capacity: usize,
) -> usize {
    catch_unwind(|| {
        let f: Filters = serde_json::from_str(unsafe { string(json) }?).ok()?;
        let filtered = c.filtered(unsafe { string(query) }?, &f);
        if filtered.len() > capacity || ids.is_null() {
            return None;
        }
        // Swift owns capacity initialized usize slots and Rust holds no aliases.
        unsafe { ptr::copy_nonoverlapping(filtered.as_ptr(), ids, filtered.len()) }
        Some(filtered.len())
    })
    .ok()
    .flatten()
    .unwrap_or(0)
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_compare(c: &Catalog, a: *const c_char, b: *const c_char) -> *mut c_char {
    response(|| {
        let r = c.compare(
            Path::new(unsafe { string(a) }?),
            Path::new(unsafe { string(b) }?),
        );
        Some(json!({"both":r.both,"onlyA":r.only_a,"onlyB":r.only_b,"different":r.distinct}))
    })
}
type Transfer = extern "C" fn(*mut c_void, *const c_char, *mut c_char, usize) -> i32;
#[derive(Deserialize)]
struct Selection {
    marked: Vec<usize>,
    kept: Vec<usize>,
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_move(
    c: &Catalog,
    json: *const c_char,
    gate: &Progress,
    callback: Option<Transfer>,
    context: *mut c_void,
) -> *mut c_char {
    response(|| {
        let selection: Selection = serde_json::from_str(unsafe { string(json) }?).ok()?;
        let mut plan = Plan::default();
        for &idx in &selection.kept {
            c.items.get(idx)?;
            if !plan.kept.insert(idx) {
                return None;
            }
        }
        for &idx in &selection.marked {
            c.items.get(idx)?;
            plan.toggle(c, idx);
        }
        if plan.marked().len() != selection.marked.len() {
            return None;
        }
        let receipt = match callback {
            // Synchronous fake transfer for XCTest. No function or context is retained.
            Some(send) => plan.move_using(c, gate, |src| fake(send, context, src)),
            None => plan.execute(c, gate),
        };
        Some(report(receipt))
    })
}
fn fake(send: Transfer, context: *mut c_void, src: &Path) -> std::io::Result<Option<PathBuf>> {
    let s = CString::new(src.as_os_str().as_bytes())?;
    let mut buf = vec![0i8; 4096];
    match send(context, s.as_ptr(), buf.as_mut_ptr(), buf.len()) {
        0 => Ok(None),
        1 => {
            let path = unsafe { string(buf.as_ptr()) }
                .ok_or_else(|| std::io::Error::other("Ruta no válida"))?;
            Ok(Some(PathBuf::from(path)))
        }
        _ => Err(std::io::Error::other("Traslado fallido")),
    }
}
fn report(receipt: Receipt) -> serde_json::Value {
    let of = |state| -> Vec<usize> {
        let rows = receipt.states.iter();
        rows.filter(|(_, s)| **s == state)
            .map(|(i, _)| *i)
            .collect()
    };
    json!({"moved":of(Outcome::Moved),"changed":of(Outcome::Changed),"failed":of(Outcome::Failed),
        "pending":of(Outcome::Pending),"uncertain":of(Outcome::Unknown),"bytes":receipt.bytes,"misplaced":receipt.misplaced})
}

#[unsafe(no_mangle)]
unsafe extern "C" fn pb_upkeep(
    home: *const c_char,
    request: *const c_char,
    g: &Progress,
) -> *mut Upkeep {
    catch_unwind(|| {
        let request = serde_json::from_str(unsafe { string(request) }?).ok()?;
        let home = Path::new(unsafe { string(home) }?);
        let report = upkeep::scan(home, &request, g).ok()?;
        Some(Box::into_raw(Box::new(report)))
    })
    .ok()
    .flatten()
    .unwrap_or(ptr::null_mut())
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_drop_upkeep(u: *mut Upkeep) {
    if !u.is_null() {
        unsafe { drop(Box::from_raw(u)) }
    }
}
#[unsafe(no_mangle)]
extern "C" fn pb_upkeep_rows(u: &Upkeep) -> *mut c_char {
    response(|| Some(json!({"targets":u.targets,"issues":u.issues})))
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_upkeep_move(
    u: &Upkeep,
    marked: *const c_char,
    gate: &Progress,
    callback: Option<Transfer>,
    context: *mut c_void,
) -> *mut c_char {
    response(|| {
        let marked: Vec<usize> = serde_json::from_str(unsafe { string(marked) }?).ok()?;
        let receipt = match callback {
            Some(send) => u.move_using(&marked, gate, |src| fake(send, context, src)),
            None => u.execute(&marked, gate),
        };
        receipt.map(report)
    })
}
#[unsafe(no_mangle)]
extern "C" fn pb_sampler() -> *mut Sampler {
    Box::into_raw(Box::default())
}
#[unsafe(no_mangle)]
unsafe extern "C" fn pb_drop_sampler(s: *mut Sampler) {
    if !s.is_null() {
        unsafe { drop(Box::from_raw(s)) }
    }
}
#[unsafe(no_mangle)]
extern "C" fn pb_sample(s: &mut Sampler) -> *mut c_char {
    response(|| serde_json::to_value(s.sample()).ok())
}
