//! Installed apps, their leftovers and rebuildable development folders.
//! A target is a whole file or folder. When ownership cannot be proven it is
//! left out or locked with a reason, and every check runs again before a move.
use crate::{
    engine::{DATALESS, HIDDEN, Identity, LOCKED, Progress, blocked, covered, now, rule_key},
    plan::{Outcome, Receipt, settle},
    platform,
};
use memchr::memmem;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::{
    cmp::Reverse,
    collections::{BTreeMap, BTreeSet, HashMap, HashSet},
    fs::{self, Metadata},
    io,
    os::{macos::fs::MetadataExt as MacMetadataExt, unix::fs::MetadataExt},
    path::{Path, PathBuf},
    sync::atomic::Ordering::Relaxed,
};
use unicode_normalization::UnicodeNormalization;

const ORPHAN_DAYS: u64 = 30;
const DEPTH: usize = 6;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    /// Every removable app, without its data.
    Apps,
    /// One app followed by the data that belongs to it.
    App,
    /// Data whose app is no longer installed.
    Orphans,
    /// Rebuildable folders inside projects and developer caches.
    Projects,
}
#[derive(Clone, Debug, Deserialize)]
pub struct Request {
    pub mode: Mode,
    #[serde(default)]
    pub app: Option<PathBuf>,
    #[serde(default)]
    pub roots: Vec<PathBuf>,
    #[serde(default)]
    pub exclude: Vec<PathBuf>,
    /// Folders that hold apps. Tests and previews replace the default.
    #[serde(default)]
    pub app_dirs: Vec<PathBuf>,
}

#[derive(Clone, Debug)]
enum Check {
    App(String),
    Data,
    Orphan(String),
    Agent(PathBuf),
    Project(&'static Rule),
    Cache,
}
#[derive(Clone, Debug, Serialize)]
pub struct Target {
    pub path: PathBuf,
    pub name: String,
    pub kind: &'static str,
    pub detail: String,
    /// Project or bundle identifier used to group rows.
    pub owner: String,
    pub bytes: u64,
    pub modified: i64,
    pub reason: Option<&'static str>,
    /// May hold something the user wants. Never part of a bulk selection.
    pub personal: bool,
    /// Some entries could not be read, so the size is a minimum.
    pub partial: bool,
    #[serde(skip)]
    key: Identity,
    #[serde(skip)]
    change: (i64, i64),
    #[serde(skip)]
    check: Check,
}
impl Target {
    fn unchanged(&self) -> bool {
        self.path.canonicalize().is_ok_and(|p| p == self.path)
            && self.path.symlink_metadata().is_ok_and(|m| {
                Identity::of(&m) == self.key
                    && m.uid() == platform::uid()
                    && m.st_flags() & LOCKED == 0
                    && (m.ctime(), m.ctime_nsec()) == self.change
            })
    }
}

#[derive(Debug)]
pub struct Upkeep {
    pub mode: Mode,
    pub targets: Vec<Target>,
    pub issues: BTreeMap<&'static str, usize>,
    home: PathBuf,
}
impl Upkeep {
    fn issue(&mut self, reason: &'static str) {
        *self.issues.entry(reason).or_default() += 1;
    }
}

// MARK: Measuring

#[derive(Default)]
struct Size {
    bytes: u64,
    newest: i64,
    partial: bool,
    git: bool,
    keys: bool,
}
/// Allocated size. A hard-linked file counts only when all its links are inside,
/// because otherwise moving the folder would not free it.
fn measure(path: &Path, p: &Progress) -> io::Result<Size> {
    let base = path.symlink_metadata()?;
    let mut size = Size {
        newest: base.mtime(),
        ..Default::default()
    };
    if !base.is_dir() {
        size.bytes = base.blocks() * 512;
        return Ok(size);
    }
    let mut links: HashMap<u64, (u64, u64)> = HashMap::new();
    let mut dirs = vec![path.to_path_buf()];
    while let Some(dir) = dirs.pop() {
        p.check()?;
        let Ok(entries) = fs::read_dir(&dir) else {
            size.partial = true;
            continue;
        };
        for entry in entries {
            let Ok((entry, m)) = entry.and_then(|e| e.metadata().map(|m| (e, m))) else {
                size.partial = true;
                continue;
            };
            if m.dev() != base.dev() {
                size.partial = true;
                continue;
            }
            let name = entry.file_name();
            let name = name.to_string_lossy();
            size.git |= name == ".git";
            size.keys |= name.ends_with("-keypair.json");
            if !m.file_type().is_symlink() {
                size.newest = size.newest.max(m.mtime());
            }
            if m.is_dir() {
                dirs.push(entry.path());
                continue;
            }
            if m.nlink() > 1 {
                let row = links.entry(m.ino()).or_insert((m.nlink(), m.blocks()));
                row.0 = row.0.saturating_sub(1);
            } else {
                size.bytes += m.blocks() * 512;
            }
            p.seen.fetch_add(1, Relaxed);
        }
    }
    size.bytes += links
        .values()
        .filter(|(outside, _)| *outside == 0)
        .map(|(_, blocks)| blocks * 512)
        .sum::<u64>();
    Ok(size)
}

/// A rule that covers the target, or that sits inside it, protects it.
fn ruled_out(path: &Path, rules: &[PathBuf]) -> bool {
    let key = rule_key(path);
    covered(path, rules) || rules.iter().any(|r| r.starts_with(&key))
}

struct Draft {
    path: PathBuf,
    name: String,
    kind: &'static str,
    detail: String,
    owner: String,
    personal: bool,
    check: Check,
    reason: Option<&'static str>,
}
impl Draft {
    fn finish(self, rules: &[PathBuf], p: &Progress) -> io::Result<Option<Target>> {
        p.check()?;
        let Ok(m) = self.path.symlink_metadata() else {
            return Ok(None);
        };
        if m.file_type().is_symlink() || !self.path.canonicalize().is_ok_and(|c| c == self.path) {
            return Ok(None);
        }
        let size = measure(&self.path, p)?;
        // SwiftPM keeps clones of the dependencies inside .build.
        let (project, clones) = match self.check {
            Check::Project(rule) => (true, rule.name == ".build"),
            _ => (false, false),
        };
        let reason = if ruled_out(&self.path, rules) {
            Some("Carpeta protegida o excluida")
        } else if m.uid() != platform::uid() {
            Some("Necesita administrador. Quítala desde Finder")
        } else if m.st_flags() & LOCKED != 0 {
            Some("Está bloqueada en Finder")
        } else if project && size.keys {
            Some("Contiene claves de despliegue")
        } else if project && size.git && !clones {
            Some("Contiene un repositorio Git")
        } else {
            self.reason
        };
        Ok(Some(Target {
            path: self.path,
            name: self.name,
            kind: self.kind,
            detail: self.detail,
            owner: self.owner,
            bytes: size.bytes,
            modified: size.newest,
            reason,
            personal: self.personal,
            partial: size.partial,
            key: Identity::of(&m),
            change: (m.ctime(), m.ctime_nsec()),
            check: self.check,
        }))
    }
}
fn finish(drafts: Vec<Draft>, rules: &[PathBuf], p: &Progress) -> io::Result<Vec<Target>> {
    let pool = rayon::ThreadPoolBuilder::new()
        .num_threads(std::thread::available_parallelism().map_or(2, |x| x.get().clamp(1, 4)))
        .build()
        .map_err(io::Error::other)?;
    let rows: io::Result<Vec<_>> =
        pool.install(|| drafts.into_par_iter().map(|d| d.finish(rules, p)).collect());
    Ok(rows?.into_iter().flatten().collect())
}

// MARK: Apps

#[derive(Clone, Debug)]
struct App {
    path: PathBuf,
    id: String,
    version: String,
}
fn stem(path: &Path) -> String {
    path.file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned()
}
fn id_char(c: char) -> bool {
    c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_')
}
fn info(bundle: &Path) -> Option<App> {
    let value = plist::Value::from_file(bundle.join("Contents/Info.plist")).ok()?;
    let dict = value.as_dictionary()?;
    let text = |key: &str| dict.get(key)?.as_string().map(str::to_owned);
    let id = text("CFBundleIdentifier")?;
    // The identifier becomes a file name below. Anything unusual is not usable as proof.
    if !id.contains('.') || id.contains("..") || !id.chars().all(id_char) {
        return None;
    }
    Some(App {
        path: bundle.to_owned(),
        id,
        version: text("CFBundleShortVersionString").unwrap_or_default(),
    })
}
/// Apps in each folder and one level below. The flag says whether every app was identified.
fn installed(dirs: &[PathBuf], p: &Progress) -> io::Result<(Vec<App>, bool)> {
    let mut apps = Vec::new();
    let mut complete = true;
    let mut queue: Vec<(PathBuf, bool)> = dirs.iter().map(|d| (d.clone(), true)).collect();
    while let Some((dir, top)) = queue.pop() {
        p.check()?;
        let entries = match fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(e) if e.kind() == io::ErrorKind::NotFound => continue,
            Err(_) => {
                complete = false;
                continue;
            }
        };
        for entry in entries {
            let Ok(entry) = entry else {
                complete = false;
                continue;
            };
            let path = entry.path();
            if entry.file_name().to_string_lossy().starts_with('.')
                || !entry.file_type().is_ok_and(|t| t.is_dir())
            {
                continue;
            }
            let bundle = path
                .extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("app"));
            if bundle {
                match info(&path) {
                    Some(app) => apps.push(app),
                    None => complete = false,
                }
            } else if top {
                queue.push((path, false));
            }
        }
    }
    apps.sort_by(|a, b| a.path.cmp(&b.path));
    Ok((apps, complete))
}
fn system_id(id: &str) -> bool {
    id.to_ascii_lowercase().starts_with("com.apple.")
}
fn app_draft(app: &App, active: &Active) -> Draft {
    Draft {
        path: app.path.clone(),
        name: stem(&app.path),
        kind: "App",
        detail: app.version.clone(),
        owner: app.id.clone(),
        personal: false,
        check: Check::App(app.id.clone()),
        reason: active
            .runs(&app.path)
            .then_some("Está abierta. Ciérrala y vuelve a comprobar"),
    }
}

/// Where macOS stores data by bundle identifier: folder, label, suffixes after the
/// identifier, and whether it may be personal.
type Place = (&'static str, &'static str, &'static [&'static str], bool);
const PLACES: [Place; 10] = [
    ("Library/Caches", "Caché", &[""], false),
    (
        "Library/HTTPStorages",
        "Datos web",
        &["", ".binarycookies"],
        false,
    ),
    ("Library/Cookies", "Datos web", &[".binarycookies"], false),
    (
        "Library/Saved Application State",
        "Estado de ventanas",
        &[".savedState"],
        false,
    ),
    ("Library/Preferences", "Preferencias", &[".plist"], false),
    ("Library/Logs", "Registros", &[""], false),
    ("Library/WebKit", "Datos web", &[""], true),
    (
        "Library/Application Support",
        "Datos de la app",
        &[""],
        true,
    ),
    ("Library/Application Scripts", "Scripts", &[""], false),
    ("Library/Containers", "Contenedor", &[""], true),
];
/// macOS creates containers for its own extensions too, so they never prove a leftover.
const ORPHAN_PLACES: usize = 8;

fn names(dir: &Path) -> Vec<String> {
    let Ok(entries) = fs::read_dir(dir) else {
        return vec![];
    };
    let mut names: Vec<_> = entries
        .flatten()
        .filter_map(|e| e.file_name().into_string().ok())
        .collect();
    names.sort_unstable();
    names
}
/// Extensions and login items that extend the app's own identifier.
fn embedded(app: &App) -> Vec<String> {
    let prefix = app.id.to_ascii_lowercase() + ".";
    ["PlugIns", "Extensions", "XPCServices", "Library/LoginItems"]
        .iter()
        .flat_map(|dir| {
            let dir = app.path.join("Contents").join(dir);
            names(&dir).into_iter().map(move |n| dir.join(n))
        })
        .filter_map(|p| info(&p))
        .map(|a| a.id)
        .filter(|id| id.to_ascii_lowercase().starts_with(&prefix))
        .collect()
}
fn agent_program(path: &Path) -> Option<PathBuf> {
    let value = plist::Value::from_file(path).ok()?;
    let dict = value.as_dictionary()?;
    let first = || {
        dict.get("ProgramArguments")?
            .as_array()?
            .first()?
            .as_string()
    };
    let program = dict
        .get("Program")
        .and_then(|v| v.as_string())
        .or_else(first)?;
    Some(PathBuf::from(program)).filter(|p| p.is_absolute())
}
fn agents(home: &Path) -> Vec<(PathBuf, PathBuf)> {
    let dir = home.join("Library/LaunchAgents");
    names(&dir)
        .into_iter()
        .filter(|n| n.ends_with(".plist") && !system_id(n))
        .filter_map(|n| {
            let path = dir.join(n);
            agent_program(&path).map(|program| (path, program))
        })
        .collect()
}

fn app_data(app: &App, all: &[App], home: &Path) -> Vec<Draft> {
    let others: Vec<_> = all.iter().filter(|a| a.path != app.path).collect();
    let shared = others.iter().any(|a| a.id.eq_ignore_ascii_case(&app.id))
        || platform::app_copies(&app.id)
            .iter()
            .any(|p| *p != app.path && !p.starts_with(home.join(".Trash")));
    let reason = shared.then_some("Otra copia instalada de la app los usa");
    let mut ids = vec![app.id.clone()];
    ids.extend(
        embedded(app)
            .into_iter()
            .filter(|id| !others.iter().any(|a| a.id.eq_ignore_ascii_case(id))),
    );
    let draft = |path: PathBuf, kind, personal| Draft {
        name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        detail: String::new(),
        owner: app.id.clone(),
        path,
        kind,
        personal,
        check: Check::Data,
        reason,
    };
    let title = stem(&app.path);
    // A shared display name proves nothing, so these rows are offered but never preselected.
    let by_name = title.chars().count() > 2
        && !others.iter().any(|a| stem(&a.path) == title)
        && !Path::new("/System/Applications")
            .join(format!("{title}.app"))
            .exists();
    let mut rows = Vec::new();
    for (dir, kind, suffixes, personal) in PLACES {
        let root = home.join(dir);
        let named = matches!(kind, "Datos de la app" | "Caché" | "Registros");
        for name in names(&root) {
            let owned = |id: &String| suffixes.iter().any(|s| name == format!("{id}{s}"));
            if ids.iter().any(owned) {
                rows.push(draft(root.join(name), kind, personal));
            } else if by_name && named && name == title {
                rows.push(draft(root.join(name), "Coincide por nombre", true));
            }
        }
    }
    let hosts = home.join("Library/Preferences/ByHost");
    let uuid = |m: &str| m.len() == 36 && m.chars().all(|c| c.is_ascii_hexdigit() || c == '-');
    for name in names(&hosts) {
        let middle = name
            .strip_suffix(".plist")
            .and_then(|n| n.strip_prefix(&app.id))
            .and_then(|n| n.strip_prefix('.'));
        if middle.is_some_and(uuid) {
            rows.push(draft(hosts.join(name), "Preferencias", false));
        }
    }
    for (path, program) in agents(home) {
        if program.starts_with(&app.path) {
            rows.push(draft(path, "Arranque automático", false));
        }
    }
    rows
}

// MARK: Leftovers

/// "com.empresa.App" for a name that follows Apple's convention, or nothing.
fn reverse_dns(name: &str) -> Option<&str> {
    let first = name.split('.').next()?;
    ((2..=6).contains(&first.len())
        && first.chars().all(|c| c.is_ascii_lowercase())
        && first != "group"
        && name.matches('.').count() >= 2
        && name.split('.').all(|s| !s.is_empty())
        && name.chars().all(id_char)
        && !system_id(name))
    .then_some(name)
}
fn vendor(id: &str) -> String {
    let parts: Vec<_> = id.split('.').take(2).collect();
    parts.join(".").to_ascii_lowercase()
}
fn orphans(all: &[App], home: &Path) -> Vec<Draft> {
    // One installed app or background service from the same maker keeps all its data.
    let mut vendors: HashSet<String> = all.iter().map(|a| vendor(&a.id)).collect();
    let broken: Vec<_> = agents(home)
        .into_iter()
        .filter(|(_, program)| program_missing(program))
        .collect();
    // An agent whose program is gone is a leftover too, so it does not count as a service.
    let personal = home.join("Library/LaunchAgents");
    vendors.extend(
        names(&personal)
            .iter()
            .filter(|n| !broken.iter().any(|(path, _)| *path == personal.join(n)))
            .map(|n| vendor(n)),
    );
    for dir in [
        "/Library/LaunchAgents",
        "/Library/LaunchDaemons",
        "/Library/PrivilegedHelperTools",
    ] {
        vendors.extend(names(Path::new(dir)).iter().map(|n| vendor(n)));
    }
    let mut known = HashMap::new();
    let mut rows = Vec::new();
    for (dir, kind, suffixes, personal) in &PLACES[..ORPHAN_PLACES] {
        let root = home.join(dir);
        for name in names(&root) {
            // Longest suffix first, so "x.binarycookies" is not read as an identifier.
            let bare = suffixes.iter().rev().find_map(|s| name.strip_suffix(s));
            let Some(id) = bare.and_then(reverse_dns) else {
                continue;
            };
            if vendors.contains(&vendor(id)) {
                continue;
            }
            let missing = *known
                .entry(id.to_owned())
                .or_insert_with(|| platform::app_missing(id));
            if !missing {
                continue;
            }
            rows.push(Draft {
                path: root.join(&name),
                name: name.clone(),
                kind,
                detail: String::new(),
                owner: id.to_owned(),
                personal: *personal,
                check: Check::Orphan(id.to_owned()),
                reason: None,
            });
        }
    }
    for (path, program) in broken {
        rows.push(Draft {
            name: stem(&path),
            owner: stem(&path),
            path,
            kind: "Arranque automático roto",
            detail: format!("Abre un programa que ya no existe: {}", program.display()),
            personal: false,
            check: Check::Agent(program),
            reason: None,
        });
    }
    rows
}
/// Only a definite "not found" counts. An unmounted disk or a denied folder does not.
fn program_missing(program: &Path) -> bool {
    !program.starts_with("/Volumes")
        && program
            .symlink_metadata()
            .is_err_and(|e| e.kind() == io::ErrorKind::NotFound)
}

// MARK: Projects

#[derive(Debug)]
struct Rule {
    name: &'static str,
    /// One of these files must sit next to the folder and explain how to rebuild it.
    proof: &'static [&'static str],
    /// A file the folder itself must contain.
    inside: Option<&'static str>,
    kind: &'static str,
}
const fn rule(name: &'static str, proof: &'static [&'static str], kind: &'static str) -> Rule {
    Rule {
        name,
        proof,
        inside: None,
        kind,
    }
}
const fn python(name: &'static str) -> Rule {
    Rule {
        name,
        proof: &["pyproject.toml", "requirements.txt", "uv.lock", "Pipfile"],
        inside: Some("pyvenv.cfg"),
        kind: "Entorno de Python",
    }
}
const NODE: &[&str] = &["package.json"];
const GRADLE: &[&str] = &["build.gradle", "build.gradle.kts", "settings.gradle"];
static RULES: [Rule; 17] = [
    rule("node_modules", NODE, "Dependencias de Node"),
    rule(".next", NODE, "Compilación web"),
    rule(".nuxt", NODE, "Compilación web"),
    rule(".svelte-kit", NODE, "Compilación web"),
    rule(".turbo", NODE, "Compilación web"),
    rule(".angular", NODE, "Compilación web"),
    rule(".parcel-cache", NODE, "Compilación web"),
    rule("target", &["Cargo.toml"], "Compilación de Rust"),
    rule("target", &["pom.xml"], "Compilación de Java"),
    rule(".build", &["Package.swift"], "Compilación de Swift"),
    rule("Pods", &["Podfile"], "Dependencias de CocoaPods"),
    rule("build", GRADLE, "Compilación de Gradle"),
    rule(".gradle", GRADLE, "Compilación de Gradle"),
    rule("build", &["pubspec.yaml"], "Compilación de Flutter"),
    rule(".dart_tool", &["pubspec.yaml"], "Compilación de Flutter"),
    python(".venv"),
    python("venv"),
];
impl Rule {
    fn holds(&self, folder: &Path) -> bool {
        folder.file_name().is_some_and(|n| n == self.name)
            && folder
                .parent()
                .is_some_and(|dir| self.proof.iter().any(|f| dir.join(f).is_file()))
            && self.inside.is_none_or(|f| folder.join(f).is_file())
    }
}
/// Developer caches that their own tool downloads or builds again.
const CACHES: [(&str, &str); 9] = [
    (".npm/_cacache", "Caché de npm"),
    (".bun/install/cache", "Caché de Bun"),
    (".cargo/registry/cache", "Caché de Cargo"),
    (".gradle/caches", "Caché de Gradle"),
    ("Library/Caches/pip", "Caché de pip"),
    ("Library/Caches/Homebrew/downloads", "Descargas de Homebrew"),
    ("Library/Caches/CocoaPods", "Caché de CocoaPods"),
    ("Library/Caches/org.swift.swiftpm", "Caché de SwiftPM"),
    ("Library/Caches/ms-playwright", "Navegadores de Playwright"),
];

/// Whether Git tracks anything inside `folder`. Reads the index directly, because running
/// `git` would honour the repository's own configuration. An error means "cannot tell".
fn tracked(folder: &Path, home: &Path) -> io::Result<bool> {
    let parents = folder.ancestors().skip(1);
    for dir in parents.take_while(|d| d.starts_with(home)) {
        let mark = dir.join(".git");
        let Ok(m) = mark.symlink_metadata() else {
            continue;
        };
        let store = if m.is_dir() {
            mark
        } else {
            let text = fs::read_to_string(&mark)?;
            let link = text.trim().strip_prefix("gitdir: ");
            dir.join(link.ok_or_else(|| io::Error::other("Enlace de Git no reconocido"))?)
        };
        if names(&store).iter().any(|n| n.starts_with("sharedindex.")) {
            return Err(io::Error::other("Índice dividido"));
        }
        let index = match fs::read(store.join("index")) {
            Ok(data) => data,
            Err(e) if e.kind() == io::ErrorKind::NotFound && store.is_dir() => return Ok(false),
            Err(e) => return Err(e),
        };
        // Version 4 compresses paths, so a plain search would miss them.
        if !index.starts_with(b"DIRC") || !matches!(index.get(4..8), Some([0, 0, 0, 2 | 3])) {
            return Err(io::Error::other("Índice no compatible"));
        }
        let name = folder.strip_prefix(dir).map_err(io::Error::other)?;
        let name = format!("{}/", name.to_string_lossy());
        let composed: String = name.nfc().collect();
        return Ok([name, composed]
            .iter()
            .any(|n| memmem::find(&index, n.as_bytes()).is_some()));
    }
    Ok(false)
}
fn git_reason(folder: &Path, home: &Path) -> Option<&'static str> {
    match tracked(folder, home) {
        Ok(false) => None,
        Ok(true) => Some("Git guarda archivos de esta carpeta"),
        Err(_) => Some("No se pudo comprobar en Git"),
    }
}
fn project_draft(folder: PathBuf, rule: &'static Rule, home: &Path, active: &Active) -> Draft {
    let project = folder.parent().unwrap_or(home);
    let reason = if active.works_in(project) {
        Some("Un programa abierto usa este proyecto")
    } else {
        git_reason(&folder, home)
    };
    let owner = match project.strip_prefix(home) {
        Ok(rest) => format!("~/{}", rest.display()),
        Err(_) => project.display().to_string(),
    };
    Draft {
        name: rule.name.into(),
        kind: rule.kind,
        detail: String::new(),
        owner,
        // Nothing recreates an environment on its own, and tools may depend on it.
        personal: rule.inside.is_some(),
        check: Check::Project(rule),
        reason,
        path: folder,
    }
}
fn projects(
    roots: &[PathBuf],
    rules: &[PathBuf],
    active: &Active,
    out: &mut Upkeep,
    p: &Progress,
) -> io::Result<Vec<Draft>> {
    let home = out.home.clone();
    let mut rows = Vec::new();
    let mut seen = HashSet::new();
    for root in roots {
        if !root.starts_with(&home)
            || !root.canonicalize().is_ok_and(|r| r == *root)
            || !platform::local_dir(root)
        {
            out.issue("Carpeta remota, externa o sin acceso");
            continue;
        }
        let device = root.metadata()?.dev();
        let mut queue = vec![(root.clone(), 0)];
        while let Some((dir, depth)) = queue.pop() {
            p.check()?;
            // Overlapping roots reach the same folder at different depths.
            if !seen.insert((dir.clone(), depth)) {
                continue;
            }
            let Ok(entries) = fs::read_dir(&dir) else {
                out.issue("Directorio sin permiso");
                continue;
            };
            for entry in entries.flatten() {
                let Ok(m) = entry.metadata() else { continue };
                if !m.is_dir() || m.dev() != device || m.st_flags() & DATALESS != 0 {
                    continue;
                }
                let path = entry.path();
                if let Some(rule) = RULES.iter().find(|r| r.holds(&path)) {
                    if seen.insert((path.clone(), usize::MAX)) {
                        rows.push(project_draft(path, rule, &home, active));
                    }
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_lowercase();
                if depth + 1 < DEPTH
                    && m.st_flags() & HIDDEN == 0
                    && !blocked(&name)
                    && !covered(&path, rules)
                    && platform::local_dir(&path)
                {
                    queue.push((path, depth + 1));
                }
            }
        }
    }
    let cache = |path: PathBuf, name: String, kind| Draft {
        path,
        name,
        kind,
        detail: String::new(),
        owner: "Herramientas de desarrollo".into(),
        personal: false,
        check: Check::Cache,
        reason: None,
    };
    for (path, title) in CACHES {
        rows.push(cache(home.join(path), title.into(), "Caché"));
    }
    let xcode = home.join("Library/Developer/Xcode/DerivedData");
    for name in names(&xcode) {
        if !name.starts_with('.') {
            // Xcode adds "-" and a code to the project name.
            let title = name.rsplit_once('-').map_or(name.as_str(), |x| x.0);
            rows.push(cache(
                xcode.join(&name),
                title.into(),
                "Compilación de Xcode",
            ));
        }
    }
    let models = home.join(".cache/huggingface/hub");
    for name in names(&models) {
        if let Some(title) = name.strip_prefix("models--") {
            let title = title.replace("--", "/");
            rows.push(Draft {
                detail: "Para volver a usarlo hay que descargarlo otra vez.".into(),
                personal: true,
                ..cache(models.join(&name), title, "Modelo de IA")
            });
        }
    }
    Ok(rows)
}

/// Executables and working folders of the running programs.
struct Active(Vec<(PathBuf, PathBuf)>);
impl Active {
    fn now() -> Self {
        Self(platform::processes())
    }
    fn runs(&self, app: &Path) -> bool {
        self.0.iter().any(|(exe, _)| exe.starts_with(app))
    }
    fn works_in(&self, project: &Path) -> bool {
        self.0
            .iter()
            .any(|(exe, dir)| exe.starts_with(project) || dir.starts_with(project))
    }
}

// MARK: Entry points

pub fn scan(home: &Path, req: &Request, p: &Progress) -> io::Result<Upkeep> {
    let home = home.canonicalize()?;
    let rules: Vec<_> = req.exclude.iter().map(|p| rule_key(p)).collect();
    let dirs = if req.app_dirs.is_empty() {
        vec!["/Applications".into(), home.join("Applications")]
    } else {
        req.app_dirs.clone()
    };
    let active = Active::now();
    let mut out = Upkeep {
        mode: req.mode,
        targets: vec![],
        issues: BTreeMap::new(),
        home: home.clone(),
    };
    let gone = || io::Error::other("La app ya no está");
    let drafts = if req.mode == Mode::Projects {
        projects(&req.roots, &rules, &active, &mut out, p)?
    } else {
        let (all, complete) = installed(&dirs, p)?;
        if !complete {
            out.issue("Hay apps que no se pudieron identificar");
        }
        let mut own = all.iter().filter(|a| !system_id(&a.id));
        match req.mode {
            Mode::App => {
                let app = own.find(|a| Some(&a.path) == req.app.as_ref());
                let app = app.ok_or_else(gone)?;
                let mut rows = vec![app_draft(app, &active)];
                rows.extend(app_data(app, &all, &home));
                rows
            }
            Mode::Orphans => orphans(&all, &home),
            _ => own.map(|a| app_draft(a, &active)).collect(),
        }
    };
    out.targets = finish(drafts, &rules, p)?;
    let first = out.targets.first();
    match req.mode {
        // The app stays first: its data can only move after it.
        Mode::App if first.is_some_and(|t| matches!(t.check, Check::App(_))) => {
            out.targets[1..].sort_by_key(|t| (t.personal, Reverse(t.bytes)));
        }
        Mode::App => return Err(gone()),
        Mode::Orphans => {
            let cutoff = now().saturating_sub(ORPHAN_DAYS * 86400) as i64;
            let found = out.targets.len();
            out.targets
                .retain(|t| matches!(t.check, Check::Agent(_)) || t.modified < cutoff);
            let recent = found - out.targets.len();
            if recent > 0 {
                out.issues
                    .insert("Restos con cambios en los últimos 30 días", recent);
            }
            out.targets.sort_by_key(|t| Reverse(t.bytes));
        }
        _ => {
            out.targets.retain(|t| t.bytes > 0);
            out.targets.sort_by_key(|t| Reverse(t.bytes));
        }
    }
    p.check()?;
    Ok(out)
}

impl Upkeep {
    fn allowed(&self, t: &Target) -> bool {
        t.reason.is_none()
            && t.unchanged()
            && match &t.check {
                Check::App(id) => {
                    !Active::now().runs(&t.path) && info(&t.path).is_some_and(|a| a.id == *id)
                }
                // Data follows its app. Another copy may have taken its place meanwhile.
                Check::Data => self.targets[0].path.symlink_metadata().is_err(),
                Check::Orphan(id) => platform::app_missing(id),
                Check::Agent(program) => {
                    program_missing(program) && agent_program(&t.path).as_ref() == Some(program)
                }
                Check::Project(rule) => {
                    let project = t.path.parent().unwrap_or(&self.home);
                    rule.holds(&t.path)
                        && !Active::now().works_in(project)
                        && git_reason(&t.path, &self.home).is_none()
                }
                Check::Cache => true,
            }
    }
    pub fn execute(&self, marked: &[usize], p: &Progress) -> Option<Receipt> {
        self.move_using(marked, p, platform::trash)
    }
    /// Returns nothing when the selection does not belong to this report.
    pub fn move_using(
        &self,
        marked: &[usize],
        p: &Progress,
        mut send: impl FnMut(&Path) -> io::Result<Option<PathBuf>>,
    ) -> Option<Receipt> {
        let marked: BTreeSet<usize> = marked.iter().copied().collect();
        let one_app = self.mode == Mode::App;
        if marked.last().is_none_or(|&i| i >= self.targets.len())
            || (one_app && !marked.contains(&0))
            || self.mode == Mode::Apps
        {
            return None;
        }
        let mut out = Receipt::default();
        for &i in &marked {
            // Without a confirmed app removal its data stays where it is.
            let removed = out.states.get(&0) == Some(&Outcome::Moved);
            if p.check().is_err() || (one_app && i > 0 && !removed) {
                break;
            }
            let t = &self.targets[i];
            let state = if self.allowed(t) {
                let same = |m: &Metadata| Identity::of(m) == t.key;
                settle(&t.path, send(&t.path), same, &mut out.misplaced)
            } else {
                Outcome::Changed
            };
            if state == Outcome::Moved {
                out.bytes += t.bytes;
            }
            out.states.insert(i, state);
            p.seen.fetch_add(1, Relaxed);
        }
        for i in marked {
            out.states.entry(i).or_insert(Outcome::Pending);
        }
        Some(out)
    }
}
