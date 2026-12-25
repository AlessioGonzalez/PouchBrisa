import BrisaBridge
import Foundation
import IOKit

public struct AppLoad: Decodable, Identifiable, Sendable {
    public var id: String { name }
    public let name: String
    /// Percentage of one core, as in Activity Monitor.
    public let cpu: Double
    public let memory: Int64
    public let count: Int
}

public struct SystemSample: Decodable, Sendable {
    public var cpu: Double
    public var cores: [Double]
    public var memory, used, swap: Int64
    /// 1 normal, 2 warning, 4 critical, 0 unknown.
    public var pressure: Int
    /// Bytes per second on the physical interfaces.
    public var down, up: Double
    public var uptime: Double
    public var by_cpu, by_memory: [AppLoad]
    /// The first sample has no CPU use or rates yet.
    public var ready: Bool
}

/// Keeps the previous reading, needed to work out rates.
public actor StatusSampler {
    private let handle: OpaquePointer
    public init() { handle = pb_sampler() }
    deinit { pb_drop_sampler(handle) }
    public func sample() throws -> SystemSample { try nativeDecode(pb_sample(handle)) }
}

public struct DiskSpace: Equatable, Sendable {
    public var total, free: Int64
    public init(total: Int64, free: Int64) {
        self.total = total
        self.free = free
    }
    /// Free space as Finder shows it, including what macOS can purge.
    public init?(at url: URL) {
        let keys: Set<URLResourceKey> = [.volumeTotalCapacityKey, .volumeAvailableCapacityForImportantUsageKey]
        guard let values = try? url.resourceValues(forKeys: keys), let total = values.volumeTotalCapacity, total > 0,
            let free = values.volumeAvailableCapacityForImportantUsage
        else { return nil }
        self.init(total: Int64(total), free: free)
    }
}

public struct Battery: Equatable, Sendable {
    public var charge, cycles: Int
    /// Capacity left compared with a new battery, in percent.
    public var health: Int?
    public var plugged, charging: Bool
    public init(charge: Int, cycles: Int, health: Int?, plugged: Bool, charging: Bool) {
        self.charge = charge
        self.cycles = cycles
        self.health = health
        self.plugged = plugged
        self.charging = charging
    }

    /// Nothing on a Mac without a battery.
    public static func read() -> Battery? {
        let service = IOServiceGetMatchingService(kIOMainPortDefault, IOServiceMatching("AppleSmartBattery"))
        guard service != 0 else { return nil }
        defer { IOObjectRelease(service) }
        var raw: Unmanaged<CFMutableDictionary>?
        guard IORegistryEntryCreateCFProperties(service, &raw, kCFAllocatorDefault, 0) == KERN_SUCCESS,
            let data = raw?.takeRetainedValue() as? [String: Any], data["BatteryInstalled"] as? Bool != false,
            let now = data["CurrentCapacity"] as? Int, let full = data["MaxCapacity"] as? Int, full > 0
        else { return nil }
        // Recent systems keep these inside "BatteryData".
        let inner = data["BatteryData"] as? [String: Any] ?? [:]
        func number(_ key: String) -> Int? { data[key] as? Int ?? inner[key] as? Int }
        let real = number("NominalChargeCapacity") ?? number("AppleRawMaxCapacity")
        var health: Int?
        if let real, let design = number("DesignCapacity"), design > 0 { health = min(100, real * 100 / design) }
        return Battery(
            charge: min(100, now * 100 / full), cycles: data["CycleCount"] as? Int ?? 0, health: health,
            plugged: data["ExternalConnected"] as? Bool ?? false, charging: data["IsCharging"] as? Bool ?? false)
    }
}

/// A score from 0 to 100 that always says what lowered it.
public struct MacHealth: Equatable, Sendable {
    public private(set) var score = 100
    public private(set) var notes = [String]()

    public init(
        cpu: Double, pressure: Int, disk: DiskSpace?, battery: Battery?, thermal: ProcessInfo.ThermalState,
        uptime: Double
    ) {
        if let disk {
            let free = Double(disk.free) / Double(disk.total)
            if free < 0.05 {
                lower(35, "Queda menos del 5 % del disco. macOS puede fallar al actualizarse o al guardar.")
            } else if free < 0.1 {
                lower(20, "Queda menos del 10 % del disco.")
            } else if free < 0.2 {
                lower(8, "Queda menos del 20 % del disco.")
            }
        }
        switch pressure {
        case 4...: lower(30, "Falta memoria. Cierra las apps que más ocupan.")
        case 2...: lower(15, "La memoria va justa.")
        default: break
        }
        if cpu > 85 { lower(12, "El procesador está casi al máximo.") }
        switch thermal {
        case .critical: lower(30, "El Mac está muy caliente y reduce su velocidad.")
        case .serious: lower(20, "El Mac está caliente y reduce su velocidad.")
        case .fair: lower(5, "La temperatura está algo alta.")
        default: break
        }
        if let health = battery?.health, health < 80 {
            lower(10, "La batería conserva el \(health) % de su capacidad.")
        }
        if uptime > 30 * 86_400 { lower(5, "Lleva más de 30 días sin reiniciarse.") }
    }
    private mutating func lower(_ points: Int, _ note: String) {
        score = max(0, score - points)
        notes.append(note)
    }
}
