use pouchbrisa::{engine::Progress, plan::*, upkeep::*};
use std::{
    fs, io,
    os::unix::fs::symlink,
    path::{Path, PathBuf},
    time::{Duration, SystemTime},
};
use tempfile::{TempDir, tempdir};

const ID: &str = "zz.brisaprueba.Cuaderno";

struct Mac {
    _temp: TempDir,
    home: PathBuf,
}
impl Mac {
    fn new() -> Self {
        let temp = tempdir().unwrap();
        let home = temp.path().canonicalize().unwrap().join("casa");
        fs::create_dir_all(home.join("Apps")).unwrap();
        fs::create_dir_all(home.join("Papelera")).unwrap();
        Self { _temp: temp, home }
    }
    fn write(&self, path: &str, data: &[u8]) -> PathBuf {
        let file = self.home.join(path);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, data).unwrap();
        file
    }
    fn add(&self, path: &str) -> PathBuf {
        self.write(path, &[7; 8192])
    }
    fn plist(&self, path: &str, pairs: &str) -> PathBuf {
        self.write(
            path,
            format!("<?xml version=\"1.0\"?><plist version=\"1.0\"><dict>{pairs}</dict></plist>")
                .as_bytes(),
        )
    }
    fn app(&self, path: &str, id: &str) -> PathBuf {
        self.plist(
            &format!("Apps/{path}/Contents/Info.plist"),
            &format!("<key>CFBundleIdentifier</key><string>{id}</string>"),
        );
        self.add(&format!("Apps/{path}/Contents/MacOS/programa"));
        self.home.join("Apps").join(path)
    }
    fn age(&self, path: &str, days: u64) {
        let time = SystemTime::now() - Duration::from_secs(days * 86400);
        let mut queue = vec![self.home.join(path)];
        while let Some(path) = queue.pop() {
            if path.is_dir() {
                queue.extend(fs::read_dir(&path).unwrap().map(|e| e.unwrap().path()));
            }
            let file = fs::File::open(&path).unwrap();
            file.set_modified(time).unwrap();
        }
    }
    fn request(&self, mode: Mode) -> Request {
        Request {
            mode,
            app: None,
            roots: vec![self.home.join("src")],
            exclude: vec![],
            app_dirs: vec![self.home.join("Apps")],
        }
    }
    fn scan(&self, mode: Mode) -> Upkeep {
        scan(&self.home, &self.request(mode), &Progress::default()).unwrap()
    }
    fn uninstall(&self, app: &Path) -> Upkeep {
        let mut request = self.request(Mode::App);
        request.app = Some(app.into());
        scan(&self.home, &request, &Progress::default()).unwrap()
    }
    fn send(&self, src: &Path) -> io::Result<Option<PathBuf>> {
        let target = self.home.join("Papelera").join(src.file_name().unwrap());
        fs::rename(src, &target)?;
        Ok(Some(target))
    }
    fn move_all(&self, report: &Upkeep) -> Receipt {
        let all: Vec<_> = (0..report.targets.len()).collect();
        let p = Progress::default();
        report.move_using(&all, &p, |s| self.send(s)).unwrap()
    }
}
fn paths(report: &Upkeep, mac: &Mac) -> Vec<String> {
    let mut rows: Vec<_> = report
        .targets
        .iter()
        .map(|t| {
            t.path
                .strip_prefix(&mac.home)
                .unwrap()
                .display()
                .to_string()
        })
        .collect();
    rows.sort();
    rows
}
/// A version 2 index with the given paths. Only the path bytes matter here.
fn index(paths: &[&str]) -> Vec<u8> {
    let mut data = b"DIRC\0\0\0\x02".to_vec();
    data.extend((paths.len() as u32).to_be_bytes());
    for path in paths {
        data.extend([0; 60]);
        data.extend((path.len() as u16).to_be_bytes());
        data.extend(path.as_bytes());
        data.extend(vec![0; 8 - (62 + path.len()) % 8]);
    }
    data
}

#[test]
fn app_with_exact_data_only() {
    let mac = Mac::new();
    let app = mac.app("Cuaderno.app", ID);
    mac.app("Otra.app", "zz.brisaprueba.Otra");
    for path in [
        format!("Library/Caches/{ID}/a"),
        format!("Library/Containers/{ID}/Data/nota"),
        format!("Library/Preferences/{ID}.plist"),
        "Library/Application Support/Cuaderno/libro".into(),
        // Similar names that belong to something else.
        format!("Library/Caches/{ID}2/a"),
        format!("Library/Preferences/{ID}.otro.plist"),
        "Library/Caches/zz.brisaprueba.Otra/a".into(),
        "Library/Application Support/Cuadernos/libro".into(),
    ] {
        mac.add(&path);
    }
    mac.plist(
        "Library/LaunchAgents/zz.ayuda.plist",
        &format!(
            "<key>ProgramArguments</key><array><string>{}/Contents/MacOS/programa</string></array>",
            app.display()
        ),
    );
    let report = mac.uninstall(&app);
    assert_eq!(report.targets[0].path, app);
    assert_eq!(
        paths(&report, &mac),
        [
            "Apps/Cuaderno.app".to_owned(),
            "Library/Application Support/Cuaderno".into(),
            format!("Library/Caches/{ID}"),
            format!("Library/Containers/{ID}"),
            "Library/LaunchAgents/zz.ayuda.plist".into(),
            format!("Library/Preferences/{ID}.plist"),
        ]
    );
    let personal: Vec<_> = report.targets.iter().filter(|t| t.personal).collect();
    assert_eq!(personal.len(), 2);
    // The fake Trash is flat, and the cache and the container share a name.
    let receipt = report
        .move_using(&[0, 1, 2, 3, 4, 5], &Progress::default(), |src| {
            let target = mac
                .home
                .join("Papelera")
                .join(src.to_str().unwrap().replace('/', "_"));
            fs::rename(src, &target)?;
            Ok(Some(target))
        })
        .unwrap();
    assert_eq!(receipt.count(Outcome::Moved), 6);
    assert!(mac.home.join(format!("Library/Caches/{ID}2/a")).exists());
}

#[test]
fn second_copy_keeps_the_data() {
    let mac = Mac::new();
    let app = mac.app("Cuaderno.app", ID);
    mac.app("Pruebas/Cuaderno beta.app", ID);
    mac.add(&format!("Library/Caches/{ID}/a"));
    let report = mac.uninstall(&app);
    assert_eq!(report.targets.len(), 2);
    assert!(report.targets[0].reason.is_none() && report.targets[1].reason.is_some());
    let receipt = mac.move_all(&report);
    assert_eq!(receipt.states[&0], Outcome::Moved);
    assert_eq!(receipt.states[&1], Outcome::Changed);
    assert!(mac.home.join(format!("Library/Caches/{ID}/a")).exists());
}

#[test]
fn data_stays_when_the_app_does_not_move() {
    let mac = Mac::new();
    let app = mac.app("Cuaderno.app", ID);
    mac.add(&format!("Library/Caches/{ID}/a"));
    let report = mac.uninstall(&app);
    let p = Progress::default();
    let receipt = report
        .move_using(&[0, 1], &p, |_| Err(io::Error::other("sin permiso")))
        .unwrap();
    assert_eq!(receipt.states[&0], Outcome::Failed);
    assert_eq!(receipt.states[&1], Outcome::Pending);
    // Data alone, unknown rows and an empty selection are not valid requests.
    for bad in [&[1usize][..], &[0, 9], &[]] {
        assert!(report.move_using(bad, &p, |s| mac.send(s)).is_none());
    }
}

#[test]
fn replaced_app_is_refused_and_late_swap_goes_back() {
    let mac = Mac::new();
    let app = mac.app("Cuaderno.app", ID);
    let report = mac.uninstall(&app);
    fs::rename(&app, mac.home.join("apartada")).unwrap();
    mac.app("Cuaderno.app", ID);
    assert_eq!(mac.move_all(&report).states[&0], Outcome::Changed);
    assert!(app.exists());

    let report = mac.uninstall(&app);
    let receipt = report.move_using(&[0], &Progress::default(), |src| {
        fs::rename(src, mac.home.join("apartada2"))?;
        mac.add("Apps/Cuaderno.app/nueva");
        mac.send(src)
    });
    assert_eq!(receipt.unwrap().states[&0], Outcome::Changed);
    assert!(app.join("nueva").exists());
}

#[test]
fn running_app_is_locked() {
    let mac = Mac::new();
    let app = mac.app("Cuaderno.app", ID);
    let program = app.join("Contents/MacOS/programa");
    // macOS stops copies of its own tools, so this test binary plays the app.
    fs::copy(std::env::current_exe().unwrap(), &program).unwrap();
    let mut child = std::process::Command::new(&program)
        .args(["--ignored", "--exact", "open_app"])
        .stdout(std::process::Stdio::null())
        .spawn()
        .unwrap();
    std::thread::sleep(Duration::from_millis(200));
    let report = mac.scan(Mode::Apps);
    let open = mac.uninstall(&app).targets[0].reason;
    child.kill().unwrap();
    child.wait().unwrap();
    assert!(
        report.targets[0]
            .reason
            .unwrap()
            .starts_with("Está abierta")
    );
    assert!(open.is_some());
    assert!(mac.uninstall(&app).targets[0].reason.is_none());
}

#[test]
#[ignore = "La usa running_app_is_locked"]
fn open_app() {
    std::thread::sleep(Duration::from_secs(5));
}

#[test]
fn system_apps_are_never_listed() {
    let mac = Mac::new();
    mac.app("Notas.app", "com.apple.Notes");
    mac.app("Cuaderno.app", ID);
    let real = mac.app("Pruebas/Real.app", "zz.real.App");
    symlink(&real, mac.home.join("Apps/Enlace.app")).unwrap();
    assert_eq!(
        paths(&mac.scan(Mode::Apps), &mac),
        ["Apps/Cuaderno.app", "Apps/Pruebas/Real.app"]
    );
}

#[test]
fn leftovers_need_age_and_an_unknown_maker() {
    let mac = Mac::new();
    mac.app("Cuaderno.app", ID);
    for path in [
        "Library/Caches/zz.desaparecida.App/a",
        "Library/HTTPStorages/zz.desaparecida.App.binarycookies",
        "Library/Application Support/zz.desaparecida.App/datos",
        // Same maker as an installed app, Apple, plain names, containers.
        "Library/Caches/zz.brisaprueba.Ayudante/a",
        "Library/Caches/com.apple.algo.App/a",
        "Library/Caches/Navegador/a",
        "Library/Containers/zz.desaparecida.App/Data",
    ] {
        mac.add(path);
    }
    mac.age("Library", 45);
    mac.add("Library/Caches/zz.reciente.App/a");
    let report = mac.scan(Mode::Orphans);
    assert_eq!(
        paths(&report, &mac),
        [
            "Library/Application Support/zz.desaparecida.App",
            "Library/Caches/zz.desaparecida.App",
            "Library/HTTPStorages/zz.desaparecida.App.binarycookies",
        ]
    );
    assert_eq!(report.targets.iter().filter(|t| t.personal).count(), 1);
    assert_eq!(report.issues.values().sum::<usize>(), 1);
}

#[test]
fn broken_agent_only_when_program_is_gone() {
    let mac = Mac::new();
    let agent = |name: &str, program: &str| {
        mac.plist(
            &format!("Library/LaunchAgents/{name}.plist"),
            &format!("<key>Program</key><string>{program}</string>"),
        )
    };
    agent("zz.roto", "/no/existe/programa");
    agent("zz.vivo", "/bin/ls");
    agent("zz.disco", "/Volumes/Desconectado/programa");
    agent("com.apple.falso", "/no/existe");
    let report = mac.scan(Mode::Orphans);
    assert_eq!(paths(&report, &mac), ["Library/LaunchAgents/zz.roto.plist"]);
    // Rewritten after the scan, so it no longer matches.
    agent("zz.roto", "/bin/ls");
    assert_eq!(mac.move_all(&report).states[&0], Outcome::Changed);
}

#[test]
fn projects_need_proof() {
    let mac = Mac::new();
    for path in [
        "src/web/package.json",
        "src/web/node_modules/a/index.js",
        "src/web/dist/entrega.js",
        "src/motor/Cargo.toml",
        "src/motor/target/debug/a",
        "src/py/requirements.txt",
        "src/py/.venv/pyvenv.cfg",
        // No manifest, or no marker inside.
        "src/fotos/target/original.raw",
        "src/py2/requirements.txt",
        "src/py2/venv/notas",
    ] {
        mac.add(path);
    }
    let report = mac.scan(Mode::Projects);
    assert_eq!(
        paths(&report, &mac),
        ["src/motor/target", "src/py/.venv", "src/web/node_modules"]
    );
    assert!(report.targets.iter().all(|t| t.reason.is_none()));
    fs::remove_file(mac.home.join("src/web/package.json")).unwrap();
    let receipt = mac.move_all(&report);
    assert_eq!(receipt.count(Outcome::Moved), 2);
    assert!(mac.home.join("src/web/node_modules/a/index.js").exists());
}

#[test]
fn git_content_and_keys_are_locked() {
    let mac = Mac::new();
    for name in ["libre", "versionado", "moderno", "claves", "anidado"] {
        mac.add(&format!("src/{name}/Cargo.toml"));
        mac.add(&format!("src/{name}/target/a"));
    }
    mac.write(
        "src/libre/.git/index",
        &index(&["Cargo.toml", "src/target.rs"]),
    );
    mac.write(
        "src/versionado/.git/index",
        &index(&["Cargo.toml", "target/a"]),
    );
    let mut compressed = index(&["Cargo.toml"]);
    compressed[7] = 4;
    mac.write("src/moderno/.git/index", &compressed);
    mac.add("src/claves/target/deploy/programa-keypair.json");
    mac.add("src/anidado/target/dep/.git/HEAD");
    let report = mac.scan(Mode::Projects);
    let reason = |name: &str| {
        let path = mac.home.join("src").join(name).join("target");
        let row = report.targets.iter().find(|t| t.path == path);
        row.unwrap().reason
    };
    assert_eq!(reason("libre"), None);
    assert_eq!(
        reason("versionado"),
        Some("Git guarda archivos de esta carpeta")
    );
    assert_eq!(reason("moderno"), Some("No se pudo comprobar en Git"));
    assert_eq!(reason("claves"), Some("Contiene claves de despliegue"));
    assert_eq!(reason("anidado"), Some("Contiene un repositorio Git"));
    // Added to Git between the scan and the move.
    mac.write("src/libre/.git/index", &index(&["target/a"]));
    assert_eq!(mac.move_all(&report).count(Outcome::Moved), 0);
}

#[test]
fn worktree_uses_its_own_index() {
    let mac = Mac::new();
    mac.add("src/rama/Cargo.toml");
    mac.add("src/rama/target/a");
    let store = mac.write("src/repo/.git/worktrees/rama/index", &index(&["target/a"]));
    let link = format!("gitdir: {}\n", store.parent().unwrap().display());
    mac.write("src/rama/.git", link.as_bytes());
    let report = mac.scan(Mode::Projects);
    assert_eq!(report.targets.len(), 1);
    assert!(report.targets[0].reason.is_some());
}

#[test]
fn exclusions_protect_parents_too() {
    let mac = Mac::new();
    mac.add("src/web/package.json");
    mac.add("src/web/node_modules/propio/a");
    let mut request = mac.request(Mode::Projects);
    request.exclude = vec![mac.home.join("src/web/node_modules/propio")];
    let report = scan(&mac.home, &request, &Progress::default()).unwrap();
    assert_eq!(
        report.targets[0].reason,
        Some("Carpeta protegida o excluida")
    );
}

#[test]
fn hard_links_outside_do_not_count() {
    let mac = Mac::new();
    mac.add("src/web/package.json");
    let store = mac.add("almacen/a");
    let inside = mac.add("src/web/node_modules/b");
    fs::hard_link(&store, mac.home.join("src/web/node_modules/a")).unwrap();
    fs::hard_link(&inside, mac.home.join("src/web/node_modules/c")).unwrap();
    assert_eq!(mac.scan(Mode::Projects).targets[0].bytes, 8192);
}

#[test]
fn models_and_caches() {
    let mac = Mac::new();
    mac.add(".cache/huggingface/hub/models--casa--voz/blobs/a");
    mac.add(".npm/_cacache/a");
    let report = mac.scan(Mode::Projects);
    let row = |name: &str| report.targets.iter().find(|t| t.name == name).unwrap();
    assert!(row("casa/voz").personal);
    assert!(!row("Caché de npm").personal);
}

#[test]
fn cancelled() {
    let mac = Mac::new();
    mac.app("Cuaderno.app", ID);
    let p = Progress::default();
    p.cancel.store(true, std::sync::atomic::Ordering::Relaxed);
    assert!(scan(&mac.home, &mac.request(Mode::Apps), &p).is_err());
}

/// Reads this Mac and prints a summary. Nothing is moved.
#[test]
#[ignore = "Lee el Mac real, solo lectura"]
fn this_mac() {
    let home = PathBuf::from(std::env::var("HOME").unwrap());
    for mode in [Mode::Apps, Mode::Orphans, Mode::Projects] {
        let start = std::time::Instant::now();
        let request = Request {
            mode,
            app: None,
            roots: vec![home.join("src")],
            exclude: vec![],
            app_dirs: vec![],
        };
        let r = scan(&home, &request, &Progress::default()).unwrap();
        println!(
            "TOTAL {mode:?}: {} filas, {} bloqueadas, {} MB, {:?}, {:?}",
            r.targets.len(),
            r.targets.iter().filter(|t| t.reason.is_some()).count(),
            r.targets.iter().map(|t| t.bytes).sum::<u64>() / 1_000_000,
            start.elapsed(),
            r.issues
        );
        for t in r.targets.iter().take(30) {
            println!(
                "TOTAL   {} | {} | {} | {} MB | {:?}",
                t.owner,
                t.name,
                t.kind,
                t.bytes / 1_000_000,
                t.reason
            );
        }
    }
}

#[test]
fn broken_agent_does_not_hide_the_rest() {
    let mac = Mac::new();
    mac.add("Library/Caches/zz.antigua.Dibujo/a");
    mac.age("Library/Caches/zz.antigua.Dibujo", 60);
    let agent = "Library/LaunchAgents/zz.antigua.Dibujo.ayuda.plist";
    let program =
        |path: &str| format!("<key>ProgramArguments</key><array><string>{path}</string></array>");
    mac.plist(agent, &program("/Applications/ZZ que no existe.app/ayuda"));
    let rows = paths(&mac.scan(Mode::Orphans), &mac);
    assert!(rows.contains(&"Library/Caches/zz.antigua.Dibujo".to_string()));
    assert!(rows.contains(&agent.to_string()));
    // A service that still works keeps the data of its maker.
    mac.plist(agent, &program("/bin/ls"));
    assert!(mac.scan(Mode::Orphans).targets.is_empty());
}
