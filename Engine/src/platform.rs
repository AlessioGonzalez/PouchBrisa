//! macOS boundaries. No fallback to unlink or recursive deletion.
use objc2::rc::autoreleasepool;
use objc2_foundation::{
    NSFileManager, NSNumber, NSURL, NSURLIsPackageKey, NSURLResourceKey, NSURLVolumeIsLocalKey,
};
use std::{
    ffi::CString,
    io,
    os::unix::ffi::OsStrExt,
    path::{Path, PathBuf},
};

pub fn trash(path: &Path) -> io::Result<Option<PathBuf>> {
    autoreleasepool(|_| {
        let url = NSURL::from_file_path(path).ok_or_else(|| io::Error::other("Ruta no válida"))?;
        let mut dest = None;
        NSFileManager::defaultManager()
            .trashItemAtURL_resultingItemURL_error(&url, Some(&mut dest))
            .map_err(|e| io::Error::other(e.to_string()))?;
        Ok(dest.and_then(|d| d.to_file_path()))
    })
}
pub fn restore(source: &Path, target: &Path) -> bool {
    let (Ok(a), Ok(b)) = (
        CString::new(source.as_os_str().as_bytes()),
        CString::new(target.as_os_str().as_bytes()),
    ) else {
        return false;
    };
    // SAFETY: null-terminated paths live for the complete call. Never overwrite.
    unsafe { libc::renamex_np(a.as_ptr(), b.as_ptr(), libc::RENAME_EXCL) == 0 }
}

fn flag(url: &NSURL, key: &NSURLResourceKey) -> Option<bool> {
    let mut value = None;
    // SAFETY: the two keys used here are documented NSNumber resource keys.
    unsafe { url.getResourceValue_forKey_error(&mut value, key) }.ok()?;
    Some(value?.downcast::<NSNumber>().ok()?.boolValue())
}
pub fn local_dir(p: &Path) -> bool {
    autoreleasepool(|_| {
        let Some(url) = NSURL::from_directory_path(p) else {
            return false;
        };
        // SAFETY: static Foundation keys available on supported macOS versions.
        !NSFileManager::defaultManager().isUbiquitousItemAtURL(&url)
            && flag(&url, unsafe { NSURLIsPackageKey }) == Some(false)
            && flag(&url, unsafe { NSURLVolumeIsLocalKey }) == Some(true)
    })
}
pub fn local_file(p: &Path) -> bool {
    autoreleasepool(|_| {
        NSURL::from_file_path(p)
            .is_some_and(|url| !NSFileManager::defaultManager().isUbiquitousItemAtURL(&url))
    })
}
pub fn auxiliary(p: &Path) -> bool {
    let Ok(s) = CString::new(p.as_os_str().as_bytes()) else {
        return true;
    };
    // SAFETY: size query only. Treat unreadable attributes as protected.
    let n = unsafe {
        libc::getxattr(
            s.as_ptr(),
            c"com.apple.ResourceFork".as_ptr(),
            std::ptr::null_mut(),
            0,
            0,
            libc::XATTR_NOFOLLOW,
        )
    };
    n >= 0 || io::Error::last_os_error().raw_os_error() != Some(libc::ENOATTR)
}
/// Same answer as `auxiliary` for the scan, about ten times faster per file.
/// Every move still goes through `auxiliary`.
pub fn has_fork(p: &Path) -> bool {
    let Ok(s) = CString::new(p.as_os_str().as_bytes()) else {
        return true;
    };
    // SAFETY: zero is a valid value for every field of this plain C struct.
    let mut wanted: libc::attrlist = unsafe { std::mem::zeroed() };
    wanted.bitmapcount = libc::ATTR_BIT_MAP_COUNT;
    wanted.fileattr = libc::ATTR_FILE_RSRCLENGTH;
    // The reply is its own length (u32) followed by the size of the fork (off_t), packed.
    let mut reply = [0u8; 12];
    // SAFETY: the path is null-terminated and the kernel writes at most `reply.len()` bytes.
    let done = unsafe {
        libc::getattrlist(
            s.as_ptr(),
            (&raw mut wanted).cast(),
            reply.as_mut_ptr().cast(),
            reply.len(),
            libc::FSOPT_NOFOLLOW,
        )
    } == 0;
    if done && reply[..4] == 12u32.to_ne_bytes() {
        reply[4..] != [0; 8]
    } else {
        // Some volumes do not offer this attribute.
        auxiliary(p)
    }
}
pub fn uid() -> u32 {
    // SAFETY: getuid has no input or memory preconditions.
    unsafe { libc::getuid() }
}

pub fn app_missing(id: &str) -> bool {
    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;
    autoreleasepool(|_| {
        NSWorkspace::sharedWorkspace()
            .URLForApplicationWithBundleIdentifier(&NSString::from_str(id))
            .is_none()
    })
}

/// Every registered copy of an app, wherever it is.
pub fn app_copies(id: &str) -> Vec<PathBuf> {
    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;
    autoreleasepool(|_| {
        NSWorkspace::sharedWorkspace()
            .URLsForApplicationsWithBundleIdentifier(&NSString::from_str(id))
            .iter()
            .filter_map(|url| url.to_file_path())
            .collect()
    })
}
/// Executable and working folder of each program that this user can inspect.
pub fn processes() -> Vec<(PathBuf, PathBuf)> {
    use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
    let mut system = System::new();
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing()
            .with_exe(UpdateKind::Always)
            .with_cwd(UpdateKind::Always),
    );
    let path = |p: Option<&Path>| p.map(Path::to_path_buf).unwrap_or_default();
    system
        .processes()
        .values()
        .map(|p| (path(p.exe()), path(p.cwd())))
        .collect()
}
