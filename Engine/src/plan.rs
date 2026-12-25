use crate::{
    engine::{Catalog, Progress},
    platform,
};
use std::{
    collections::{BTreeMap, BTreeSet, HashSet},
    fs::Metadata,
    io,
    path::{Path, PathBuf},
    sync::atomic::Ordering::Relaxed,
};

#[derive(Default, Clone)]
pub struct Plan {
    marked: BTreeSet<usize>,
    pub kept: BTreeSet<usize>,
    pub ignored: HashSet<usize>,
    pub hidden: HashSet<String>,
    pub bytes: u64,
}
impl Plan {
    pub fn marked(&self) -> &BTreeSet<usize> {
        &self.marked
    }
    pub fn keep(&mut self, c: &Catalog, id: usize) {
        if self.kept.contains(&id) {
            if c.items[id]
                .group
                .is_some_and(|g| c.groups[g].iter().any(|i| self.marked.contains(i)))
            {
                return;
            }
            self.kept.remove(&id);
        } else {
            self.remove(c, id);
            self.kept.insert(id);
        }
    }
    pub fn can_mark(&self, c: &Catalog, id: usize) -> bool {
        let Some(f) = c.items.get(id) else {
            return false;
        };
        if f.reason.is_some()
            || self.kept.contains(&id)
            || f.app.as_ref().is_some_and(|app| self.hidden.contains(app))
        {
            return false;
        }
        f.group.is_none_or(|g| {
            !self.ignored.contains(&g)
                && c.groups[g]
                    .iter()
                    .any(|i| self.kept.contains(i) && f.same_disk(&c.items[*i]))
        })
    }
    pub fn toggle(&mut self, c: &Catalog, id: usize) {
        if self.marked.contains(&id) {
            self.remove(c, id)
        } else if self.can_mark(c, id) {
            self.marked.insert(id);
            self.bytes += c.items[id].bytes
        }
    }
    pub fn remove(&mut self, c: &Catalog, id: usize) {
        if self.marked.remove(&id) {
            self.bytes -= c.items[id].bytes
        }
    }
    pub fn clear(&mut self) {
        self.marked.clear();
        self.bytes = 0;
    }
    pub fn others(&mut self, c: &Catalog, g: usize) {
        for &i in &c.groups[g] {
            if !self.marked.contains(&i) {
                self.toggle(c, i)
            }
        }
    }
    pub fn ignore(&mut self, c: &Catalog, g: usize) {
        for &i in &c.groups[g] {
            self.remove(c, i)
        }
        self.ignored.insert(g);
    }
    pub fn execute(&self, c: &Catalog, p: &Progress) -> Receipt {
        self.move_using(c, p, platform::trash)
    }
    pub fn move_using(
        &self,
        c: &Catalog,
        p: &Progress,
        mut send: impl FnMut(&Path) -> io::Result<Option<PathBuf>>,
    ) -> Receipt {
        let mut out = Receipt::default();
        let mut blocked = HashSet::new();
        let mut buffers = vec![0u8; 512 * 1024];
        for &id in &self.marked {
            if p.check().is_err() {
                break;
            }
            let f = &c.items[id];
            let checked = self.can_mark(c, id)
                && f.unchanged()
                && platform::local_file(&f.path)
                && !platform::auxiliary(&f.path)
                && f.group.is_none_or(|g| {
                    !blocked.contains(&g)
                        && c.groups[g].iter().any(|&k| {
                            self.kept.contains(&k)
                                && !self.marked.contains(&k)
                                && f.same_disk(&c.items[k])
                                && f.same_content(&c.items[k], p, &mut buffers)
                                    .unwrap_or(false)
                        })
                });
            if p.check().is_err() {
                break;
            }
            let result = if !checked || !f.unchanged() {
                Outcome::Changed
            } else {
                let state = settle(
                    &f.path,
                    send(&f.path),
                    |m| f.is_same_object(m),
                    &mut out.misplaced,
                );
                if state == Outcome::Moved {
                    out.bytes += f.bytes;
                }
                state
            };
            if result != Outcome::Moved
                && let Some(g) = f.group
            {
                blocked.insert(g);
            }
            out.states.insert(id, result);
            p.seen.fetch_add(1, Relaxed);
        }
        for &id in &self.marked {
            out.states.entry(id).or_insert(Outcome::Pending);
        }
        out
    }
}
/// Compares what reached the Trash with what was checked. A replacement goes back.
pub(crate) fn settle(
    path: &Path,
    sent: io::Result<Option<PathBuf>>,
    same: impl Fn(&Metadata) -> bool,
    misplaced: &mut Vec<PathBuf>,
) -> Outcome {
    let target = match sent {
        Err(_) => return Outcome::Failed,
        Ok(None) => return Outcome::Unknown,
        Ok(Some(target)) => target,
    };
    match target.symlink_metadata() {
        Ok(meta) if same(&meta) => Outcome::Moved,
        Ok(_)
            if path
                .parent()
                .is_some_and(|dir| dir.canonicalize().is_ok_and(|r| r == dir))
                && platform::restore(&target, path) =>
        {
            Outcome::Changed
        }
        _ => {
            misplaced.push(target);
            Outcome::Unknown
        }
    }
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Outcome {
    Moved,
    Changed,
    Failed,
    Unknown,
    Pending,
}
impl Outcome {
    pub fn title(self) -> &'static str {
        match self {
            Self::Moved => "En la Papelera",
            Self::Changed => "Cambió o falta una copia segura",
            Self::Failed => "Fallo de traslado",
            Self::Unknown => "Sin confirmar · revisa la Papelera",
            Self::Pending => "Pendiente",
        }
    }
}
#[derive(Default)]
pub struct Receipt {
    pub states: BTreeMap<usize, Outcome>,
    pub misplaced: Vec<PathBuf>,
    pub bytes: u64,
}
impl Receipt {
    pub fn count(&self, state: Outcome) -> usize {
        self.states.values().filter(|&&s| s == state).count()
    }
    pub fn summary(&self) -> String {
        [
            Outcome::Moved,
            Outcome::Changed,
            Outcome::Failed,
            Outcome::Unknown,
            Outcome::Pending,
        ]
        .into_iter()
        .map(|s| format!("{}: {}", s.title(), self.count(s)))
        .collect::<Vec<_>>()
        .join(" · ")
    }
}
