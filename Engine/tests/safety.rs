use pouchbrisa::{engine::*, plan::*};
use std::{
    fs, io,
    os::unix::fs::symlink,
    path::{Path, PathBuf},
    sync::atomic::Ordering::Relaxed,
};
use tempfile::{TempDir, tempdir};
struct Fixture {
    _temp: TempDir,
    home: PathBuf,
    cfg: Scope,
}
impl Fixture {
    fn new() -> Self {
        let t = tempdir().unwrap();
        let home = t.path().canonicalize().unwrap();
        Self {
            _temp: t,
            cfg: Scope {
                roots: vec![home.clone()],
                ..Default::default()
            },
            home,
        }
    }
    fn write(&self, path: &str, data: &[u8]) -> PathBuf {
        let f = self.home.join(path);
        fs::create_dir_all(f.parent().unwrap()).unwrap();
        fs::write(&f, data).unwrap();
        f
    }
    fn add(&self, path: &str) -> PathBuf {
        self.write(path, &[8; 8192])
    }
    fn scan(&self) -> Catalog {
        scan(&self.home, &self.cfg, &Progress::default()).unwrap()
    }
    fn trio(&self) -> (Catalog, Plan) {
        for f in ["A/report", "B/other.txt", "C/renamed.log"] {
            self.add(f);
        }
        let c = self.scan();
        assert_eq!(c.groups.len(), 1, "{:?}", c.issues);
        let mut p = Plan::default();
        p.keep(&c, 0);
        p.others(&c, 0);
        assert_eq!(p.bytes, 16384);
        (c, p)
    }
    fn transfer(&self, src: &Path) -> io::Result<Option<PathBuf>> {
        let dest = self.home.join(src.file_name().unwrap());
        fs::rename(src, &dest)?;
        Ok(Some(dest))
    }
}
#[test]
fn renamed_and_overlapping() {
    let mut f = Fixture::new();
    f.add("X/a");
    f.add("Y/b.jpg");
    f.add("X/Z/g");
    f.cfg.roots.push(f.home.join("X"));
    let r = f.scan();
    assert_eq!(r.items.len(), 3);
    assert_eq!(r.groups.len(), 1);
    assert_eq!(r.repeated, 16384);
}
#[test]
fn one_byte_and_empty() {
    let f = Fixture::new();
    f.add("A/one");
    let mut data = vec![8; 8192];
    data[4096] = 9;
    f.write("B/one", &data);
    f.write("empty", &[]);
    let r = f.scan();
    assert_eq!(r.empty, 1);
    assert!(r.groups.is_empty());
    assert_eq!(r.total, 16384)
}
#[test]
fn sample_is_never_proof() {
    let f = Fixture::new();
    let mut b = vec![3; 1_100_000];
    f.write("x", &b);
    f.write("z", &b);
    b[452322] = 4;
    f.write("y", &b);
    let p = Progress::default();
    let r = scan(&f.home, &f.cfg, &p).unwrap();
    assert_eq!(p.hashed.load(Relaxed), 3);
    assert_eq!(r.repeated, 1100000);
    assert_eq!(r.groups[0].len(), 2)
}
#[test]
fn no_full_hash_for_distinct_samples() {
    let f = Fixture::new();
    for i in 0..16 {
        f.write(&format!("v{i}"), &vec![i; 1_048_576]);
    }
    let p = Progress::default();
    let r = scan(&f.home, &f.cfg, &p).unwrap();
    assert_eq!(p.hashed.load(Relaxed), 0);
    assert_eq!(p.read.load(Relaxed), 16 * 16384);
    assert_eq!(r.groups.len(), 0);
}
#[test]
fn protected_and_excluded() {
    let mut f = Fixture::new();
    f.add("Safe/x");
    f.add("Other/y");
    f.add("Ignored/z");
    f.cfg.exclude.push(f.home.join("Ignored"));
    f.cfg.protect.push(f.home.join("Safe"));
    let c = f.scan();
    assert_eq!(c.items.len(), 2);
    let mut p = Plan::default();
    p.keep(&c, 0);
    assert!(!p.can_mark(&c, 1));
    p.keep(&c, 0);
    p.keep(&c, 1);
    assert!(p.can_mark(&c, 0))
}
#[test]
fn skip_unsafe() {
    let f = Fixture::new();
    let a = f.add("one");
    fs::hard_link(&a, f.home.join("two")).unwrap();
    symlink(&a, f.home.join("link")).unwrap();
    for path in [
        "Repo/.git/config",
        "Repo/src/code",
        "Library/CloudStorage/z",
        ".hidden",
        "Dropbox/x",
        "videos.photoslibrary/photo",
        "demo.app/Contents/data",
        "node_modules/app/index.js",
    ] {
        f.add(path);
    }
    assert_eq!(f.scan().items.len(), 0)
}
#[test]
fn subfolder_of_repo_is_protected() {
    let mut f = Fixture::new();
    f.add("project/.git/config");
    f.add("project/src/file");
    f.cfg.roots = vec![f.home.join("project/src")];
    let c = f.scan();
    assert!(c.items.is_empty());
    assert!(c.partial())
}
#[test]
fn symlink_root() {
    let mut f = Fixture::new();
    f.add("A/one");
    symlink(f.home.join("A"), f.home.join("B")).unwrap();
    f.cfg.roots = vec![f.home.join("B")];
    let c = f.scan();
    assert!(c.items.is_empty() && c.partial())
}
#[test]
fn no_marks_on_reanalysis() {
    let f = Fixture::new();
    let file = f.add("record");
    let c = f.scan();
    let mut p = Plan::default();
    p.toggle(&c, 0);
    fs::rename(&file, f.home.join("old")).unwrap();
    f.add("record");
    let r = p.move_using(&c, &Progress::default(), |_| panic!());
    assert_eq!(r.count(Outcome::Changed), 1);
    let second = f.scan();
    assert_eq!(second.items.len(), 2);
    assert!(Plan::default().marked().is_empty())
}
#[test]
fn last_copy_and_dedup_plan() {
    let f = Fixture::new();
    let (c, mut p) = f.trio();
    p.others(&c, 0);
    p.keep(&c, 0);
    assert!(!p.can_mark(&c, 0));
    assert_eq!(p.bytes, 16384);
    let result = p.move_using(&c, &Progress::default(), |path| f.transfer(path));
    assert_eq!(result.count(Outcome::Moved), 2);
    assert!(c.items[0].path.exists())
}
#[test]
fn lost_keeper() {
    let f = Fixture::new();
    let (c, p) = f.trio();
    fs::remove_file(&c.items[0].path).unwrap();
    let result = p.move_using(&c, &Progress::default(), |_| panic!());
    assert_eq!(result.count(Outcome::Changed), 2)
}
#[test]
fn altered_last_copy_between_moves() {
    let f = Fixture::new();
    let (c, p) = f.trio();
    let result = p.move_using(&c, &Progress::default(), |src| {
        fs::write(&c.items[0].path, b"changed")?;
        f.transfer(src)
    });
    assert_eq!(result.count(Outcome::Changed), 1);
    assert_eq!(result.count(Outcome::Moved), 1)
}
#[test]
fn unknown_destination() {
    let f = Fixture::new();
    let (c, p) = f.trio();
    let result = p.move_using(&c, &Progress::default(), |_| Ok(None));
    assert_eq!(result.count(Outcome::Unknown), 1);
    assert_eq!(result.bytes, 0)
}
#[test]
fn cancel_partial() {
    let f = Fixture::new();
    let (c, p) = f.trio();
    let gate = Progress::default();
    let result = p.move_using(&c, &gate, |src| {
        gate.cancel.store(true, Relaxed);
        f.transfer(src)
    });
    assert_eq!(result.count(Outcome::Pending), 1);
    assert_eq!(result.count(Outcome::Moved), 1)
}
#[test]
fn never_overwrite_replacement() {
    let f = Fixture::new();
    let (c, p) = f.trio();
    let result = p.move_using(&c, &Progress::default(), |_src| {
        let changed = f.write("elsewhere", b"unknown");
        Ok(Some(changed))
    });
    assert_eq!(result.count(Outcome::Unknown), 1);
    assert_eq!(fs::read(&c.items[1].path).unwrap(), vec![8; 8192])
}
#[test]
fn swap_returned() {
    let f = Fixture::new();
    let (c, p) = f.trio();
    let result = p.move_using(&c, &Progress::default(), |src| {
        fs::rename(src, f.home.join("saved"))?;
        fs::write(src, b"unknown")?;
        f.transfer(src)
    });
    assert_eq!(result.count(Outcome::Changed), 2);
    assert_eq!(fs::read(&c.items[1].path).unwrap(), b"unknown")
}
#[test]
fn folders_compare() {
    let f = Fixture::new();
    f.add("A/sub/file");
    f.add("B/sub/file");
    let a = f.home.join("A");
    let b = f.home.join("B");
    let c = f.scan();
    assert!(c.twins.iter().any(|g| g.contains(&a) && g.contains(&b)));
    f.add("B/extra");
    let c = f.scan();
    let diff = c.compare(&a, &b);
    assert_eq!(diff.only_b, vec![PathBuf::from("extra")]);
    assert_eq!(diff.both.len(), 1);
    assert!(!c.twins.iter().any(|g| g.contains(&a)))
}
#[test]
fn quick_and_protected_database() {
    let mut f = Fixture::new();
    f.cfg.roots.clear();
    f.cfg.quick = [true; 4];
    for path in [
        "Library/Caches/editor/ok",
        "Library/Caches/editor/x.db",
        "Library/Caches/editor/x.sqlite-wal",
        "Library/Logs/DiagnosticReports/x.ips",
        "Library/Logs/sub/DiagnosticReports/sub.log",
        "Downloads/x.dmg",
        "Downloads/other/y.dmg",
    ] {
        let file = f.add(path);
        fs::File::open(file)
            .unwrap()
            .set_modified(std::time::UNIX_EPOCH + std::time::Duration::from_secs(1000000000))
            .unwrap()
    }
    f.add("Library/Logs/new.log");
    let c = f.scan();
    assert_eq!(c.items.len(), 4, "{:?}", c.issues);
    assert_eq!(c.apps.len(), 4)
}
#[test]
fn cancelled_scan() {
    let f = Fixture::new();
    let p = Progress::default();
    p.cancel.store(true, Relaxed);
    assert!(scan(&f.home, &f.cfg, &p).is_err())
}
#[test]
fn images_suggestions_only() {
    let mut f = Fixture::new();
    f.cfg.visual = true;
    for i in [1, 2] {
        let img = image::RgbImage::from_pixel(32, 32, image::Rgb([43 + i, 123, 97]));
        img.save(f.home.join(format!("img{i}.png"))).unwrap()
    }
    let c = f.scan();
    assert!(c.groups.is_empty());
    assert_eq!(c.similar.len(), 1, "{:?}", c.issues);
}
#[test]
fn filters_and_accents() {
    let f = Fixture::new();
    f.add("Música/fichéro.pdf");
    f.add("Música/data.bin");
    let c = f.scan();
    assert_eq!(c.filtered("FICHERO", &Filters::default()).len(), 1);
    assert_eq!(
        c.filtered(
            "",
            &Filters {
                kind: Some(0),
                ..Default::default()
            }
        )
        .len(),
        1
    )
}

#[test]
fn protections_follow_equivalent_unicode_paths() {
    let mut f = Fixture::new();
    f.add("Música/tema.wav");
    f.add("Vídeos/pelicula.mov");
    f.add("Musica/sin-acento.wav");
    f.cfg.protect.push(f.home.join("MU\u{301}SICA"));
    f.cfg.exclude.push(f.home.join("VI\u{301}DEOS"));
    let c = f.scan();
    assert_eq!(c.items.len(), 2);
    assert_eq!(c.items.iter().filter(|x| x.reason.is_some()).count(), 1);
    assert!(
        c.items
            .iter()
            .any(|x| x.name() == "tema.wav" && x.reason.is_some())
    );
}
#[test]
fn resource_fork_is_never_markable() {
    use pouchbrisa::platform::{auxiliary, has_fork};
    let f = Fixture::new();
    let (plain, forked) = (f.add("plain.txt"), f.write("forked.txt", b"data"));
    fs::write(forked.join("..namedfork/rsrc"), b"resource").unwrap();
    for (file, expected) in [(&plain, false), (&forked, true)] {
        assert_eq!(has_fork(file), expected);
        assert_eq!(auxiliary(file), expected);
    }
    assert!(has_fork(&f.home.join("missing")));
    let c = f.scan();
    let plan = Plan::default();
    for (i, item) in c.items.iter().enumerate() {
        assert_eq!(plan.can_mark(&c, i), item.path == plain);
    }
    assert_eq!(c.items.len(), 2);
}
#[test]
fn fork_added_after_scan_is_not_moved() {
    let f = Fixture::new();
    let file = f.add("one.txt");
    let c = f.scan();
    let mut plan = Plan::default();
    plan.toggle(&c, 0);
    fs::write(file.join("..namedfork/rsrc"), b"resource").unwrap();
    let r = plan.move_using(&c, &Progress::default(), |p| f.transfer(p));
    assert_eq!(r.count(Outcome::Changed), 1);
    assert!(file.exists());
}
