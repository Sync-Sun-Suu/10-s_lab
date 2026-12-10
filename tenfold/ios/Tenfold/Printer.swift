import Foundation
import CoreBluetooth
import Combine

// Main-queue delegate delivery keeps state and UI updates serialized.
final class Printer: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    @Published var devices: [CBPeripheral] = []
    @Published var ready = false
    @Published var status = "プリンタをつなぐ"
    @Published var progress: Double = 0
    private var central: CBCentralManager!
    private var peripheral: CBPeripheral?
    private var writer: CBCharacteristic?
    private var chunks: [Data] = []
    private var offset = 0
    private var continuation: CheckedContinuation<Void, Error>?
    private var generation = 0
    private var awaitingResponse = false
    private var scheduled = false
    private let serviceIDs = [CBUUID(string: "AE30"), CBUUID(string: "AE00")]
    private let writerID = CBUUID(string: "AE01")
    override init() {
        super.init()
        central = CBCentralManager(delegate: self, queue: .main, options: [CBCentralManagerOptionRestoreIdentifierKey: "Tenfold.Printer"])
    }
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard central.state == .poweredOn else {
            ready = false
            status = central.state == .unauthorized ? "設定でBluetoothを許可してね。" : "Bluetoothをオンにしてね。"
            stop(); return
        }
        reconnectSavedPrinter()
    }
    func reconnectSavedPrinter() {
        guard central.state == .poweredOn, !ready, continuation == nil, peripheral?.state != .connecting else { return }
        if let id = UserDefaults.standard.string(forKey: "printerID").flatMap(UUID.init(uuidString:)), let saved = central.retrievePeripherals(withIdentifiers: [id]).first { connect(saved) }
    }
    func scan() {
        guard central.state == .poweredOn else { return }
        devices = []; status = "近くのプリンタを探しています"
        central.scanForPeripherals(withServices: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self] in self?.central.stopScan() }
    }
    func centralManager(_ central: CBCentralManager, didDiscover device: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        let name = (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? device.name ?? ""
        if name.lowercased().hasPrefix("x6h-"), !devices.contains(where: { $0.identifier == device.identifier }) { devices.append(device) }
    }
    func connect(_ device: CBPeripheral) {
        guard continuation == nil else { return }
        central.stopScan()
        if let previous = peripheral, previous.identifier != device.identifier { central.cancelPeripheralConnection(previous) }
        writer = nil; ready = false; peripheral = device; device.delegate = self; status = "つないでいます…"
        UserDefaults.standard.set(device.identifier.uuidString, forKey: "printerID")
        if device.state == .connected { device.discoverServices(serviceIDs) } else { central.connect(device) }
    }
    func centralManager(_ central: CBCentralManager, didConnect device: CBPeripheral) { guard device.identifier == peripheral?.identifier else { return }; device.delegate = self; device.discoverServices(serviceIDs) }
    func centralManager(_ central: CBCentralManager, didFailToConnect device: CBPeripheral, error: Error?) { guard device.identifier == peripheral?.identifier else { return }; ready = false; status = "接続できなかった。もう一度選んでね。" }
    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral device: CBPeripheral, error: Error?) {
        guard device.identifier == peripheral?.identifier else { return }
        ready = false; writer = nil; status = "プリンタとの接続が切れました"; stop()
    }
    func centralManager(_ central: CBCentralManager, willRestoreState dict: [String: Any]) {
        if let device = (dict[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral])?.first {
            peripheral = device; device.delegate = self
            if device.state == .connected { device.discoverServices(serviceIDs) }
        }
    }
    func peripheral(_ device: CBPeripheral, didDiscoverServices error: Error?) {
        guard device.identifier == peripheral?.identifier else { return }
        if let error { status = error.localizedDescription; return }
        for service in device.services ?? [] { device.discoverCharacteristics([writerID], for: service) }
        if device.services?.isEmpty != false { status = "印刷用の接続が見つかりませんでした" }
    }
    func peripheral(_ device: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard device.identifier == peripheral?.identifier else { return }
        if let found = service.characteristics?.first(where: { $0.uuid == writerID && ($0.properties.contains(.write) || $0.properties.contains(.writeWithoutResponse)) }) {
            writer = found; ready = true; status = "紙へ届ける準備ができました"
        } else if !ready { status = error?.localizedDescription ?? "印刷用の接続を確認中…" }
    }
    @MainActor func send(_ pixels: [UInt8]) async throws {
        try Task.checkCancellation()
        guard ready, continuation == nil else { throw PrintProblem.message("プリンタの接続を確認してね。") }
        chunks = try X6hProtocol.chunks(pixels); offset = 0; progress = 0; generation += 1
        let current = generation
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in
            continuation = c; pump()
            DispatchQueue.main.asyncAfter(deadline: .now() + 240) { [weak self] in
                guard let self, self.generation == current else { return }
                self.stop()
            }
        }
    }
    private func pump() {
        guard continuation != nil, !scheduled, !awaitingResponse else { return }
        guard let peripheral, let writer, peripheral.state == .connected else { stop(); return }
        guard offset < chunks.count else { complete(nil); return }
        if writer.properties.contains(.writeWithoutResponse) {
            guard peripheral.canSendWriteWithoutResponse else { return }
            peripheral.writeValue(chunks[offset], for: writer, type: .withoutResponse)
            offset += 1; progress = Double(offset) / Double(chunks.count)
            schedulePump()
        } else {
            awaitingResponse = true
            peripheral.writeValue(chunks[offset], for: writer, type: .withResponse)
        }
    }
    private func schedulePump() {
        scheduled = true; let current = generation
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.008) { [weak self] in
            guard let self, self.generation == current else { return }
            self.scheduled = false; self.pump()
        }
    }
    func peripheralIsReady(toSendWriteWithoutResponse peripheral: CBPeripheral) { pump() }
    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
        guard continuation != nil, awaitingResponse, peripheral.identifier == self.peripheral?.identifier else { return }
        awaitingResponse = false
        if let error { complete(error); return }
        offset += 1; progress = Double(offset) / Double(chunks.count); schedulePump()
    }
    func stop() { if continuation != nil { complete(PrintProblem.message("送信を止めました。出ている紙を確認してね。")) } }
    private func complete(_ error: Error?) {
        let callback = continuation; continuation = nil; generation += 1; awaitingResponse = false; scheduled = false; chunks = []
        if let error { callback?.resume(throwing: error) } else { callback?.resume() }
    }
}
