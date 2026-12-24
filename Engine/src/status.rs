//! Read-only system readings. Rates compare two consecutive samples.
use serde::Serialize;
use std::{collections::HashMap, path::Path, time::Instant};
use sysinfo::{Networks, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

const TOP: usize = 6;

#[derive(Serialize, Default, Debug, Clone)]
pub struct Load {
    pub name: String,
    /// Percentage of one core, as in Activity Monitor.
    pub cpu: f32,
    pub memory: u64,
    pub count: usize,
}
#[derive(Serialize, Debug)]
pub struct Sample {
    pub cpu: f32,
    pub cores: Vec<f32>,
    pub memory: u64,
    pub used: u64,
    pub swap: u64,
    /// 1 normal, 2 warning, 4 critical, 0 unknown.
    pub pressure: i32,
    pub down: f64,
    pub up: f64,
    pub uptime: u64,
    pub by_cpu: Vec<Load>,
    pub by_memory: Vec<Load>,
    /// CPU use and rates need a previous sample.
    pub ready: bool,
}
pub struct Sampler {
    system: System,
    networks: Networks,
    last: Instant,
    ready: bool,
}
impl Default for Sampler {
    fn default() -> Self {
        let mut sampler = Self {
            system: System::new(),
            networks: Networks::new_with_refreshed_list(),
            last: Instant::now(),
            ready: false,
        };
        sampler.refresh();
        sampler
    }
}
/// Helpers count towards the app that contains them.
fn owner(exe: Option<&Path>, name: &str) -> String {
    exe.and_then(|p| {
        p.iter()
            .filter_map(|c| c.to_str())
            .find_map(|c| c.strip_suffix(".app"))
    })
    .unwrap_or(name)
    .to_owned()
}
impl Sampler {
    fn refresh(&mut self) {
        self.system.refresh_cpu_usage();
        self.system.refresh_memory();
        self.system.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing()
                .with_cpu()
                .with_memory()
                .with_exe(UpdateKind::OnlyIfNotSet),
        );
        self.networks.refresh(true);
    }
    pub fn sample(&mut self) -> Sample {
        self.refresh();
        let seconds = self.last.elapsed().as_secs_f64().max(0.001);
        self.last = Instant::now();
        // Physical interfaces only. A VPN would count the same traffic twice.
        let (mut down, mut up) = (0, 0);
        for (name, data) in self.networks.list() {
            if name.starts_with("en") {
                down += data.received();
                up += data.transmitted();
            }
        }
        let mut apps: HashMap<String, Load> = HashMap::new();
        for process in self.system.processes().values() {
            let name = owner(process.exe(), &process.name().to_string_lossy());
            let row = apps.entry(name.clone()).or_default();
            row.name = name;
            row.cpu += process.cpu_usage();
            row.memory += process.memory();
            row.count += 1;
        }
        let mut by_cpu: Vec<_> = apps.into_values().collect();
        let mut by_memory = by_cpu.clone();
        by_cpu.sort_by(|a, b| b.cpu.total_cmp(&a.cpu).then_with(|| a.name.cmp(&b.name)));
        by_memory.sort_by(|a, b| b.memory.cmp(&a.memory).then_with(|| a.name.cmp(&b.name)));
        by_cpu.truncate(TOP);
        by_memory.truncate(TOP);
        let memory = self.system.total_memory();
        Sample {
            cpu: self.system.global_cpu_usage(),
            cores: self.system.cpus().iter().map(|c| c.cpu_usage()).collect(),
            memory,
            used: memory.saturating_sub(self.system.available_memory()),
            swap: self.system.used_swap(),
            pressure: pressure(),
            down: down as f64 / seconds,
            up: up as f64 / seconds,
            uptime: System::uptime(),
            by_cpu,
            by_memory,
            ready: std::mem::replace(&mut self.ready, true),
        }
    }
}
fn pressure() -> i32 {
    let mut value = 0i32;
    let mut size = size_of::<i32>();
    // SAFETY: the kernel writes at most `size` bytes into a live i32.
    let code = unsafe {
        libc::sysctlbyname(
            c"kern.memorystatus_vm_pressure_level".as_ptr(),
            (&raw mut value).cast(),
            &mut size,
            std::ptr::null_mut(),
            0,
        )
    };
    if code == 0 { value } else { 0 }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn helpers_belong_to_their_app() {
        let exe = "/Applications/Foo.app/Contents/Frameworks/Foo Helper.app/Contents/MacOS/x";
        assert_eq!(owner(Some(Path::new(exe)), "x"), "Foo");
        assert_eq!(owner(Some(Path::new("/usr/bin/ssh")), "ssh"), "ssh");
        assert_eq!(owner(None, "launchd"), "launchd");
    }
    #[test]
    fn sample_is_plausible() {
        let mut sampler = Sampler::default();
        assert!(!sampler.sample().ready);
        std::thread::sleep(std::time::Duration::from_millis(250));
        let s = sampler.sample();
        assert!(s.ready && s.memory > 0 && s.used <= s.memory);
        assert!((0.0..=100.0).contains(&s.cpu) && !s.cores.is_empty());
        assert!(!s.by_memory.is_empty() && s.by_memory.len() <= TOP);
        assert!(s.down >= 0.0 && s.up >= 0.0 && s.uptime > 0);
    }
}
