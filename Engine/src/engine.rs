use crate::{media, platform};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    fs::{self, File, Metadata, OpenOptions},
    io::{self, Read, Seek, SeekFrom},
    os::{
        macos::fs::MetadataExt as MacMetadataExt,
        unix::fs::{MetadataExt, OpenOptionsExt},
    },
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed},
    time::{SystemTime, UNIX_EPOCH},
};
use unicode_normalization::{UnicodeNormalization, char::is_combining_mark};

pub const QUICK: [&str; 4] = ["Cachés", "Registros", "Diagnósticos", "Instaladores"];
pub(crate) const DATALESS: u32 = 0x40000000;
pub(crate) const HIDDEN: u32 = 0x8000;
pub(crate) const LOCKED: u32 = 0x00020002;
const BLOCK: usize = 256 * 1024;
const SAMPLE: usize = 8192;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Scope {
    pub roots: Vec<PathBuf>,
    pub protect: Vec<PathBuf>,
    pub exclude: Vec<PathBuf>,
    pub quick: [bool; 4],
    pub days: u32,
    pub projects: bool,
    pub visual: bool,
    pub quick_only: bool,
    #[serde(default)]
    pub reference: Option<u64>,
}
impl Default for Scope {
    fn default() -> Self {
        Self {
            roots: vec![],
            protect: vec![],
            exclude: vec![],
            quick: [false; 4],
            days: 30,
            projects: false,
            visual: false,
            quick_only: false,
            reference: None,
        }
    }
}
pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
pub fn fold(s: &str) -> String {
    if s.is_ascii() {
        return s.to_ascii_lowercase();
    }
    s.nfd()
        .filter(|ch| !is_combining_mark(*ch))
        .flat_map(char::to_lowercase)
        .collect()
}
#[derive(Default)]
pub struct Progress {
    pub cancel: AtomicBool,
    pub paused: AtomicBool,
    pub seen: AtomicU64,
    pub read: AtomicU64,
    pub phase: AtomicU64,
    pub hashed: AtomicU64,
    pub verified: AtomicU64,
}
impl Progress {
    pub fn check(&self) -> io::Result<()> {
        loop {
            if self.cancel.load(Relaxed) {
                return Err(io::Error::new(io::ErrorKind::Interrupted, "Cancelado"));
            }
            if !self.paused.load(Relaxed) {
                return Ok(());
            }
            std::thread::sleep(std::time::Duration::from_millis(40));
        }
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) struct Identity {
    dev: u64,
    ino: u64,
}
impl Identity {
    pub(crate) fn of(m: &Metadata) -> Self {
        Self {
            dev: m.dev(),
            ino: m.ino(),
        }
    }
}

#[derive(Debug)]
pub struct Item {
    pub path: PathBuf,
    pub bytes: u64,
    pub modified: i64,
    pub kind: usize,
    pub reason: Option<&'static str>,
    pub app: Option<String>,
    pub group: Option<usize>,
    pub quick: Option<usize>,
    key: Identity,
    change: (i64, i64),
    pub search: String,
}
impl Item {
    pub fn name(&self) -> &str {
        self.path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Sin nombre")
    }
    pub fn device(&self) -> u64 {
        self.key.dev
    }
    pub fn same_disk(&self, b: &Self) -> bool {
        self.key.dev == b.key.dev
    }
    pub fn is_same_object(&self, m: &Metadata) -> bool {
        self.key == Identity::of(m)
    }
    fn matches(&self, m: &Metadata) -> bool {
        m.is_file()
            && m.nlink() == 1
            && m.uid() == platform::uid()
            && m.st_flags() & (HIDDEN | DATALESS | LOCKED) == 0
            && self.is_same_object(m)
            && m.len() == self.bytes
            && (m.ctime(), m.ctime_nsec()) == self.change
    }
    pub fn unchanged(&self) -> bool {
        self.path.canonicalize().is_ok_and(|p| p == self.path)
            && self.path.symlink_metadata().is_ok_and(|m| self.matches(&m))
    }
    fn open(&self) -> io::Result<File> {
        // O_NOFOLLOW_ANY also rejects a substituted parent directory on macOS.
        let f = OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_NOFOLLOW_ANY | libc::O_NONBLOCK)
            .open(&self.path)?;
        if !self.matches(&f.metadata()?) {
            return Err(io::Error::other("Cambió el archivo"));
        }
        Ok(f)
    }
    fn hash(&self, sample: bool, progress: &Progress, buf: &mut [u8]) -> io::Result<[u8; 32]> {
        let mut file = self.open()?;
        let mut hash = Sha256::new();
        if sample {
            for offset in [0, self.bytes - SAMPLE as u64] {
                progress.check()?;
                file.seek(SeekFrom::Start(offset))?;
                file.read_exact(&mut buf[..SAMPLE])?;
                hash.update(&buf[..SAMPLE]);
            }
            progress.read.fetch_add((SAMPLE * 2) as u64, Relaxed);
        } else {
            let mut left = self.bytes;
            while left > 0 {
                progress.check()?;
                let n = buf.len().min(left as usize);
                file.read_exact(&mut buf[..n])?;
                hash.update(&buf[..n]);
                left -= n as u64;
                progress.read.fetch_add(n as u64, Relaxed);
            }
            progress.hashed.fetch_add(1, Relaxed);
        }
        if !self.matches(&file.metadata()?) {
            return Err(io::Error::other("Cambió durante la lectura"));
        }
        Ok(hash.finalize().into())
    }
    pub fn same_content(&self, b: &Self, p: &Progress, buffers: &mut [u8]) -> io::Result<bool> {
        if self.key == b.key || self.bytes != b.bytes {
            return Ok(false);
        }
        let (mut a, mut other) = (self.open()?, b.open()?);
        let (left, right) = buffers.split_at_mut(buffers.len() / 2);
        let mut rest = self.bytes as usize;
        while rest > 0 {
            p.check()?;
            let n = rest.min(left.len());
            a.read_exact(&mut left[..n])?;
            other.read_exact(&mut right[..n])?;
            p.read.fetch_add(2 * n as u64, Relaxed);
            if left[..n] != right[..n] {
                return Ok(false);
            }
            rest -= n;
        }
        p.verified.fetch_add(1, Relaxed);
        Ok(self.unchanged() && b.unchanged())
    }
}
pub fn kind(path: &Path) -> usize {
    match path
        .extension()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "pdf" | "doc" | "docx" | "pages" | "pptx" | "xlsx" | "odt" | "txt" | "md" | "csv"
        | "rtf" => 0,
        "jpg" | "jpeg" | "heic" | "heif" | "avif" | "png" | "tiff" | "tif" | "gif" | "webp"
        | "dng" | "bmp" => 1,
        "mov" | "mp4" | "avi" | "m4v" | "mkv" | "webm" | "mpg" | "mpeg" => 2,
        "mp3" | "aac" | "flac" | "m4a" | "aiff" | "wav" => 3,
        "pkg" | "dmg" | "iso" | "xip" => 4,
        "zip" | "tar" | "gz" | "7z" | "rar" | "xz" | "bz2" => 5,
        _ => 6,
    }
}
#[derive(Default)]
pub struct Catalog {
    pub items: Vec<Item>,
    pub groups: Vec<Vec<usize>>,
    pub repeated: u64,
    pub total: u64,
    pub kinds: [u64; 8],
    pub issues: BTreeMap<&'static str, usize>,
    pub skipped: usize,
    pub empty: usize,
    pub roots: Vec<PathBuf>,
    pub folders: BTreeMap<PathBuf, u64>,
    pub apps: BTreeMap<String, Vec<usize>>,
    pub similar: Vec<Vec<media::Sample>>,
    pub projects: BTreeMap<PathBuf, u64>,
    pub twins: Vec<Vec<PathBuf>>,
    pub unverified: HashSet<usize>,
    pub app_missing: HashSet<String>,
    pub incomplete: Vec<usize>,
}
impl Catalog {
    pub fn issue(&mut self, reason: &'static str) {
        *self.issues.entry(reason).or_default() += 1;
    }
    pub fn partial(&self) -> bool {
        !self.issues.is_empty()
    }
    pub fn filtered(&self, q: &str, filter: &Filters) -> Vec<usize> {
        let query = fold(q);
        let cutoff = now().saturating_sub(filter.days as u64 * 86400) as i64;
        let mut ids = Vec::new();
        for (i, f) in self.items.iter().enumerate() {
            if f.bytes < filter.mb as u64 * 1_000_000 {
                break;
            }
            if (filter.days != 0 && f.modified > cutoff)
                || filter.kind.is_some_and(|k| k != f.kind)
                || (filter.duplicates && f.group.is_none())
                || (!query.is_empty() && !f.search.contains(&query))
            {
                continue;
            }
            ids.push(i);
            if filter.top && ids.len() == 20 {
                break;
            }
        }
        match filter.order {
            1 => ids.reverse(),
            2 => ids.sort_unstable_by_key(|&i| std::cmp::Reverse(self.items[i].modified)),
            3 => ids.sort_unstable_by_key(|&i| self.items[i].modified),
            4 | 5 => {
                let mut names: Vec<_> = ids.iter().map(|&i| (self.items[i].name(), i)).collect();
                names.par_sort_unstable();
                if filter.order == 5 {
                    names.reverse()
                }
                ids.clear();
                ids.extend(names.into_iter().map(|(_, i)| i));
            }
            _ => {}
        }
        ids
    }
}
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Filters {
    pub mb: u32,
    pub days: u32,
    pub kind: Option<usize>,
    pub duplicates: bool,
    pub top: bool,
    pub order: usize,
}

fn cloud(s: &str) -> bool {
    [
        "dropbox",
        "onedrive",
        "google drive",
        "google drive file stream",
        "icloud drive",
        "nextcloud",
        "synologydrive",
        "box sync",
        "proton drive",
        "cloudstorage",
        "mobile documents",
    ]
    .iter()
    .any(|name| s.starts_with(name))
}
pub(crate) fn blocked(s: &str) -> bool {
    s.starts_with('.')
        || cloud(s)
        || matches!(
            s,
            "library"
                | "system"
                | "applications"
                | "backups.backupdb"
                | "node_modules"
                | "deriveddata"
                | "coresimulator"
                | "trash"
                | "private"
                | "users"
                | "volumes"
        )
        || [
            ".app",
            ".photoslibrary",
            ".photolibrary",
            ".musiclibrary",
            ".bundle",
            ".fcpbundle",
            ".imovielibrary",
            ".backup",
            ".sparsebundle",
            ".framework",
            ".xcworkspace",
            ".xcodeproj",
            ".pvm",
            ".vmwarevm",
        ]
        .iter()
        .any(|ext| s.ends_with(ext))
}
// A saved folder and the directory entry returned by APFS can use different
// Unicode representations. Normalize once per rule without dropping accents.
pub(crate) fn rule_key(p: &Path) -> PathBuf {
    let path = p.to_string_lossy();
    if path.is_ascii() {
        return PathBuf::from(path.to_ascii_lowercase());
    }
    PathBuf::from(path.nfd().flat_map(char::to_lowercase).collect::<String>())
}
pub(crate) fn covered(p: &Path, roots: &[PathBuf]) -> bool {
    if roots.is_empty() {
        return false;
    }
    let key = rule_key(p);
    roots.iter().any(|r| key.starts_with(r))
}
fn eligible(cat: usize, p: &Path) -> bool {
    let name = p
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    let ext = name.rsplit_once('.').map(|x| x.1).unwrap_or_default();
    match cat {
        0 => {
            !matches!(
                ext,
                "db" | "sqlite" | "sqlite3" | "plist" | "lock" | "ldb" | "keychain" | "keychain-db"
            ) && !["-wal", "-shm", "-journal"]
                .iter()
                .any(|s| name.ends_with(s))
        }
        1 => ext == "log" || name.ends_with(".log.gz"),
        2 => matches!(ext, "crash" | "ips" | "hang" | "spin" | "diag"),
        3 => matches!(ext, "dmg" | "pkg" | "iso" | "xip"),
        _ => false,
    }
}
const QUICK_PATH: [&str; 4] = [
    "Library/Caches",
    "Library/Logs",
    "Library/Logs/DiagnosticReports",
    "Downloads",
];
fn validate_root(path: &Path, home: &Path, internal: bool) -> bool {
    let boundary = if path.starts_with(home) {
        home
    } else if path.starts_with("/Volumes") && path != Path::new("/Volumes") {
        Path::new("/Volumes")
    } else {
        return false;
    };
    if !path.canonicalize().is_ok_and(|p| p == path) {
        return false;
    }
    for ancestor in path.ancestors().take_while(|a| *a != boundary) {
        let Some(name) = ancestor.file_name().and_then(|s| s.to_str()) else {
            return false;
        };
        if (!internal && blocked(&name.to_lowercase()))
            || ancestor.join(".git").exists()
            || !ancestor
                .symlink_metadata()
                .is_ok_and(|m| m.is_dir() && m.st_flags() & (DATALESS | HIDDEN) == 0)
            || !platform::local_dir(ancestor)
        {
            return false;
        }
    }
    platform::local_dir(path)
}

struct Walker<'a> {
    cutoff: i64,
    quick_only: bool,
    protected: Vec<PathBuf>,
    excluded: Vec<PathBuf>,
    home: &'a Path,
    dev: u64,
    p: &'a Progress,
    seen: HashSet<Identity>,
    out: Catalog,
}
impl Walker<'_> {
    fn walk(&mut self, root: PathBuf, quick: Option<usize>, project: bool) -> io::Result<()> {
        self.p.check()?;
        if covered(&root, &self.excluded) {
            self.out.skipped += 1;
            return Ok(());
        }
        let internal = quick.is_some() || project;
        if internal && !root.try_exists().unwrap_or(true) {
            return Ok(());
        }
        if !validate_root(&root, self.home, internal) {
            self.out.issue("Carpeta protegida, remota o sin acceso");
            return Ok(());
        }
        let Ok(base) = root.symlink_metadata() else {
            self.out.issue("No se pudo leer la raíz");
            return Ok(());
        };
        if internal && base.dev() != self.dev {
            self.out.issue("Otro volumen");
            return Ok(());
        }
        if !project {
            self.out.roots.push(root.clone())
        }
        let mut dirs = vec![root.clone()];
        let mut bytes = 0;
        while let Some(dir) = dirs.pop() {
            self.p.check()?;
            if !dir.canonicalize().is_ok_and(|p| p == dir)
                || !platform::local_dir(&dir)
                || dir.join(".git").exists()
            {
                self.out.skipped += 1;
                continue;
            }
            let Ok(entries) = fs::read_dir(&dir) else {
                self.out.issue("Directorio sin permiso");
                continue;
            };
            for entry in entries {
                self.p.check()?;
                let Ok(entry) = entry else {
                    self.out.issue("Entrada ilegible");
                    continue;
                };
                let Ok(name) = entry.file_name().into_string() else {
                    self.out.skipped += 1;
                    continue;
                };
                if name.starts_with('.') {
                    self.out.skipped += 1;
                    continue;
                }
                let path = entry.path();
                if covered(&path, &self.excluded) {
                    self.out.skipped += 1;
                    continue;
                }
                let Ok(m) = entry.metadata() else {
                    self.out.issue("Metadatos no disponibles");
                    continue;
                };
                if m.dev() != base.dev() || m.file_type().is_symlink() || m.st_flags() & HIDDEN != 0
                {
                    self.out.skipped += 1;
                    continue;
                }
                if m.st_flags() & DATALESS != 0 {
                    self.out.issue("Contenido remoto");
                    continue;
                }
                if m.is_dir() {
                    if quick == Some(3)
                        || blocked(&name.to_lowercase())
                        || (quick == Some(1)
                            && dir == root
                            && name.eq_ignore_ascii_case("DiagnosticReports"))
                    {
                        self.out.skipped += 1;
                        continue;
                    }
                    dirs.push(path);
                    continue;
                }
                if !m.is_file() || m.uid() != platform::uid() || m.nlink() != 1 {
                    self.out.skipped += 1;
                    continue;
                }
                if project {
                    bytes += m.len();
                    continue;
                }
                if let Some(cat) = quick
                    && (!eligible(cat, &path) || m.mtime() >= self.cutoff || m.blocks() == 0)
                {
                    continue;
                }
                if m.len() == 0 {
                    self.out.empty += 1;
                    continue;
                }
                if m.st_flags() & LOCKED != 0 {
                    self.out.skipped += 1;
                    continue;
                }
                let id = Identity::of(&m);
                if self.seen.contains(&id) {
                    continue;
                }
                // `local_dir` already ruled out a synced folder, and iCloud works by folder.
                // `Plan` asks again for each file right before moving it.
                self.seen.insert(id);
                let reason = if !path.starts_with(self.home) || m.dev() != self.dev {
                    Some("Disco externo · lectura")
                } else if covered(&path, &self.protected) {
                    Some("Carpeta protegida")
                } else if platform::has_fork(&path) {
                    Some("Datos auxiliares")
                } else {
                    None
                };
                let app = quick.filter(|_| !self.quick_only).map(|cat| {
                    let rel = dir.strip_prefix(&root).ok();
                    rel.and_then(|p| p.iter().next())
                        .map(|s| s.to_string_lossy().into_owned())
                        .unwrap_or_else(|| QUICK[cat].to_owned())
                });
                let kind = kind(&path);
                self.out.total += m.len();
                self.out.kinds[kind] += m.len();
                let search = if self.quick_only {
                    // The native quick table has its own natural-order and selection keys.
                    String::new()
                } else {
                    *self.out.folders.entry(dir.clone()).or_default() += m.len();
                    fold(&path.to_string_lossy())
                };
                self.out.items.push(Item {
                    path,
                    bytes: m.len(),
                    modified: m.mtime(),
                    kind,
                    reason,
                    app,
                    group: None,
                    quick,
                    key: id,
                    change: (m.ctime(), m.ctime_nsec()),
                    search,
                });
                self.p.seen.fetch_add(1, Relaxed);
            }
        }
        if project {
            self.out.projects.insert(root, bytes);
        }
        Ok(())
    }
}

pub fn scan(home: &Path, cfg: &Scope, p: &Progress) -> io::Result<Catalog> {
    let home = home.canonicalize()?;
    let mut walker = Walker {
        cutoff: cfg
            .reference
            .unwrap_or_else(now)
            .saturating_sub(cfg.days.max(1) as u64 * 86400) as i64,
        quick_only: cfg.quick_only,
        protected: cfg.protect.iter().map(|p| rule_key(p)).collect(),
        excluded: cfg.exclude.iter().map(|p| rule_key(p)).collect(),
        home: &home,
        dev: home.metadata()?.dev(),
        p,
        seen: HashSet::new(),
        out: Catalog::default(),
    };
    for (i, name) in QUICK_PATH.iter().enumerate() {
        if cfg.quick[i] {
            let before = walker.out.issues.values().sum::<usize>();
            walker.walk(home.join(name), Some(i), false)?;
            if walker.out.issues.values().sum::<usize>() > before {
                walker.out.incomplete.push(i);
            }
        }
    }
    if cfg.projects {
        for name in [
            "Library/Developer/Xcode/DerivedData",
            "Library/Developer/CoreSimulator",
            "Library/Developer/Xcode/Archives",
            "Library/Caches/org.swift.swiftpm",
        ] {
            walker.walk(home.join(name), None, true)?
        }
    }
    let mut roots = cfg.roots.clone();
    roots.sort_by_key(|path| path.components().count());
    let mut accepted: Vec<PathBuf> = Vec::new();
    for root in roots {
        if !accepted.iter().any(|r| root.starts_with(r)) {
            let count = walker.out.roots.len();
            walker.walk(root.clone(), None, false)?;
            if walker.out.roots.len() > count {
                accepted.push(root)
            }
        }
    }
    let mut out = walker.out;
    drop(walker.seen);
    p.phase.store(1, Relaxed);
    out.items
        .sort_unstable_by(|a, b| b.bytes.cmp(&a.bytes).then_with(|| a.path.cmp(&b.path)));
    if cfg.quick_only {
        return Ok(out);
    }
    for (idx, item) in out.items.iter().enumerate() {
        if let Some(app) = &item.app {
            out.apps.entry(app.clone()).or_default().push(idx)
        }
    }
    for name in out.apps.keys() {
        p.check()?;
        if name.matches('.').count() >= 2
            && !name.starts_with("com.apple.")
            && platform::app_missing(name)
        {
            out.app_missing.insert(name.clone());
        }
    }
    let pool = rayon::ThreadPoolBuilder::new()
        .num_threads(std::thread::available_parallelism().map_or(2, |x| x.get().clamp(1, 4)))
        .build()
        .map_err(io::Error::other)?;
    pool.install(|| duplicates(&mut out, p))?;
    p.phase.store(3, Relaxed);
    out.twins = folder_twins(&out, p)?;
    if cfg.visual {
        p.phase.store(4, Relaxed);
        out.similar = media::find(&mut out, p)?;
    }
    p.check()?;
    Ok(out)
}

fn duplicates(out: &mut Catalog, p: &Progress) -> io::Result<()> {
    let mut candidates = Vec::new();
    let mut start = 0;
    while start < out.items.len() {
        let mut end = start + 1;
        while end < out.items.len() && out.items[start].bytes == out.items[end].bytes {
            end += 1
        }
        if end > start + 1 {
            candidates.extend(start..end)
        }
        start = end;
    }
    let mut full = Vec::new();
    for sample in [true, false] {
        p.check()?;
        if !sample {
            p.phase.store(2, Relaxed);
        }
        let cutoff = 128 * 1024;
        let mut next = Vec::new();
        if sample {
            let split = candidates.partition_point(|&i| out.items[i].bytes > cutoff);
            next = candidates.split_off(split);
        }
        let mut hashes = HashMap::<(u64, [u8; 32]), Vec<usize>>::new();
        for batch in candidates.chunks(8192) {
            p.check()?;
            let data: Vec<_> = batch
                .par_iter()
                .with_min_len(32)
                .map_init(
                    || vec![0u8; if sample { SAMPLE } else { BLOCK }],
                    |buf, &i| (i, p.check().and_then(|_| out.items[i].hash(sample, p, buf))),
                )
                .collect();
            for (i, h) in data {
                match h {
                    Ok(hash) => hashes
                        .entry((out.items[i].bytes, hash))
                        .or_default()
                        .push(i),
                    Err(_) => {
                        p.check()?;
                        out.unverified.insert(i);
                        out.issue("Lectura incompleta o archivo modificado");
                    }
                }
            }
        }
        for ids in hashes.into_values().filter(|v| v.len() > 1) {
            if sample {
                next.extend(ids)
            } else {
                full.push(ids)
            }
        }
        candidates = next;
    }
    let mut buffers = vec![0u8; BLOCK * 2];
    for bucket in full {
        let first = bucket[0];
        let mut matched = vec![first];
        for &idx in &bucket[1..] {
            p.check()?;
            if out.items[first]
                .same_content(&out.items[idx], p, &mut buffers)
                .unwrap_or(false)
            {
                matched.push(idx)
            } else {
                out.unverified.extend([first, idx]);
                out.issue("Cambio al verificar");
            }
        }
        if matched.len() > 1 {
            out.groups.push(matched)
        }
    }
    out.groups.sort_unstable_by_key(|g| {
        (
            std::cmp::Reverse(out.items[g[0]].bytes * (g.len() - 1) as u64),
            g[0],
        )
    });
    for (idx, g) in out.groups.iter().enumerate() {
        out.repeated += out.items[g[0]].bytes * (g.len() - 1) as u64;
        for &i in g {
            out.items[i].group = Some(idx)
        }
    }
    for &i in &out.unverified {
        out.items[i].reason = Some("Sin verificar")
    }
    Ok(())
}

// Intern nested directory signatures. Only verified content groups can match.
fn folder_twins(c: &Catalog, p: &Progress) -> io::Result<Vec<Vec<PathBuf>>> {
    let mut dirs: BTreeMap<PathBuf, Vec<(String, bool, usize)>> = BTreeMap::new();
    let mut unique = HashSet::new();
    for f in &c.items {
        p.check()?;
        let Some(dir) = f.path.parent() else { continue };
        if let Some(g) = f.group {
            dirs.entry(dir.into())
                .or_default()
                .push((f.name().to_owned(), false, g))
        } else {
            unique.insert(dir.to_path_buf());
        }
    }
    for dir in c.folders.keys() {
        p.check()?;
        for d in dir.ancestors() {
            if !c.roots.iter().any(|r| d.starts_with(r)) {
                break;
            }
            dirs.entry(d.into()).or_default();
        }
    }
    let mut ids = HashMap::new();
    let mut result: Vec<Vec<PathBuf>> = vec![];
    while let Some((dir, mut members)) = dirs.pop_last() {
        p.check()?;
        let Some(parent) = dir.parent() else { continue };
        if unique.contains(&dir) || members.is_empty() {
            unique.insert(parent.to_path_buf());
            continue;
        }
        members.sort_unstable();
        let id = *ids.entry(members).or_insert_with(|| {
            result.push(vec![]);
            result.len() - 1
        });
        if let Some(row) = dirs.get_mut(parent) {
            row.push((
                dir.file_name()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned(),
                true,
                id,
            ));
        }
        result[id].push(dir);
    }
    result.retain(|v| v.len() > 1);
    // Traversal runs from descendants to parents in reverse path order.
    for group in &mut result {
        group.reverse();
    }
    result.sort_unstable_by(|a, b| a[0].cmp(&b[0]));
    Ok(result)
}
#[derive(Default)]
pub struct Comparison {
    pub both: Vec<PathBuf>,
    pub only_a: Vec<PathBuf>,
    pub only_b: Vec<PathBuf>,
    pub distinct: Vec<PathBuf>,
}
impl Catalog {
    pub fn compare(&self, a: &Path, b: &Path) -> Comparison {
        let mut files = BTreeMap::new();
        for f in &self.items {
            if let Ok(name) = f.path.strip_prefix(a) {
                files.entry(name).or_insert((None, None)).0 = Some(f.group);
            }
            if let Ok(name) = f.path.strip_prefix(b) {
                files.entry(name).or_insert((None, None)).1 = Some(f.group);
            }
        }
        let mut result = Comparison::default();
        for (name, pair) in files {
            let dest = match pair {
                (Some(Some(x)), Some(Some(y))) if x == y => &mut result.both,
                (None, _) => &mut result.only_b,
                (_, None) => &mut result.only_a,
                _ => &mut result.distinct,
            };
            dest.push(name.to_owned())
        }
        result
    }
}

#[cfg(test)]
mod performance {
    use super::*;
    use std::time::Instant;

    #[test]
    #[ignore = "Un millón de entradas sintéticas en memoria"]
    fn million_rows() {
        let start = Instant::now();
        let mut c = Catalog::default();
        c.items.reserve_exact(1_000_000);
        for n in 0..1_000_000u64 {
            let path = PathBuf::from(format!(
                "/Muestras/Carpeta{:03}/Documento-{:07}.pdf",
                n % 1000,
                n.wrapping_mul(65537) % 1_000_000
            ));
            let search = fold(path.to_str().unwrap());
            c.items.push(Item {
                path,
                bytes: 1_000_000 - n,
                modified: n as i64,
                kind: 0,
                reason: None,
                app: None,
                group: None,
                quick: None,
                key: Identity { dev: 1, ino: n },
                change: (0, 0),
                search,
            });
        }
        let created = start.elapsed();
        let query = |term: &str, order: usize, expected: usize| {
            let mut timings = vec![];
            for _ in 0..3 {
                let begin = Instant::now();
                let ids = c.filtered(
                    term,
                    &Filters {
                        order,
                        ..Default::default()
                    },
                );
                timings.push(begin.elapsed().as_millis());
                assert_eq!(ids.len(), expected);
                std::hint::black_box(ids);
            }
            timings.sort();
            timings[1]
        };
        println!(
            "TOTAL 1000000 | creación {:?} | búsqueda {} ms | fecha {} ms | nombre {} ms",
            created,
            query("carpeta042", 0, 1000),
            query("", 2, 1_000_000),
            query("", 4, 1_000_000)
        );
    }
}
