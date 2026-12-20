import Foundation
import Security
import UIKit
import Combine

enum ReceiverKey {
    static func store(_ value: String) throws {
        let query: [String: Any] = [kSecClass as String:kSecClassGenericPassword, kSecAttrService as String:"Tenfold", kSecAttrAccount as String:"receiver"]
        SecItemDelete(query as CFDictionary)
        var insert = query; insert[kSecValueData as String] = Data(value.utf8); insert[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        guard SecItemAdd(insert as CFDictionary, nil) == errSecSuccess else { throw PrintProblem.message("接続キーを保存できませんでした") }
    }
    static func read() -> String? {
        let query: [String: Any] = [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"Tenfold",kSecAttrAccount as String:"receiver",kSecReturnData as String:true,kSecMatchLimit as String:kSecMatchLimitOne]
        var result: CFTypeRef?; guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
        return String(data:data,encoding:.utf8)
    }
}

@MainActor final class Receiver: ObservableObject {
    static let shared = Receiver()
    let printer = Printer()
    @Published var letters: [Letter] = []
    @Published var busy = false
    @Published private(set) var printingLetter = false
    @Published private(set) var printingProof = false
    @Published private(set) var proofMessage = ""
    @Published var enabled = false
    @Published var message = "10から届く、次の一枚。"
    @Published var endpoint = UserDefaults.standard.string(forKey:"endpoint") ?? ""
    private var poll: Task<Void, Never>?
    private var taskID: UIBackgroundTaskIdentifier = .invalid
    private var pending: Pending?
    private var printerObservation: AnyCancellable?
    private struct Pending: Codable { let job: Letter; var outcome: String? }
    private var pendingURL: URL { FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Tenfold-pending.json") }
    private var historyURL: URL { FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Tenfold-letters.json") }
    private init() {
        enabled = UserDefaults.standard.bool(forKey:"receiverEnabled")
        pending = (try? Data(contentsOf:pendingURL)).flatMap { try? JSONDecoder().decode(Pending.self,from:$0) }
        letters = (try? Data(contentsOf:historyURL)).flatMap { try? JSONDecoder().decode([Letter].self,from:$0) } ?? []
        printerObservation = printer.$ready.removeDuplicates().sink { [weak self] ready in
            if ready { Task { @MainActor in await self?.receive() } }
        }
    }
    func configure(url: String, key: String) throws {
        guard let parsed=URL(string:url), parsed.scheme == "https", parsed.host != nil, parsed.user == nil, parsed.password == nil, parsed.query == nil, parsed.fragment == nil, parsed.path.isEmpty || parsed.path == "/", key.count >= 32 else { throw PrintProblem.message("接続先とキーを確認してね。") }
        try ReceiverKey.store(key); endpoint=url.trimmingCharacters(in:CharacterSet(charactersIn:"/"));UserDefaults.standard.set(endpoint,forKey:"endpoint")
        if enabled { UIApplication.shared.registerForRemoteNotifications() }
    }
    func setEnabled(_ value: Bool) {
        enabled=value;UserDefaults.standard.set(value,forKey:"receiverEnabled")
        if value { UIApplication.shared.registerForRemoteNotifications(); foreground() } else { poll?.cancel();printer.stop() }
    }
    private func request(_ action: String, _ body: [String:String] = [:]) async throws -> Data {
        try Task.checkCancellation()
        guard let key=ReceiverKey.read(), let url=URL(string:endpoint+"/device/"+action), url.scheme == "https" else { throw PrintProblem.message("最初にTenfoldの接続設定をしてね。") }
        var req=URLRequest(url:url);req.httpMethod="POST";req.timeoutInterval=20
        req.setValue("Bearer "+key,forHTTPHeaderField:"Authorization");req.setValue("application/json",forHTTPHeaderField:"Content-Type");req.httpBody=try JSONEncoder().encode(body)
        let (data,response)=try await URLSession.shared.data(for:req)
        guard let http=response as? HTTPURLResponse,(200..<300).contains(http.statusCode) else { throw PrintProblem.message("手紙の受け取りを確認できませんでした。接続設定を確認してね。") }
        return data
    }
    func registerPush(_ token: Data) async { do { _=try await request("register",["token":token.map{String(format:"%02x",$0)}.joined()]) } catch { message=error.localizedDescription } }
    func foreground() {
        poll?.cancel()
        Task { do { try await refreshHistory() } catch { /* Keep the last readable copy offline. */ } }
        if enabled { UIApplication.shared.registerForRemoteNotifications() }
        poll=Task { while !Task.isCancelled {
            // Stopping the foreground timer must not cancel an active Bluetooth job.
            Task { await receive() }
            do { try await Task.sleep(nanoseconds:8_000_000_000) } catch { break }
        } }
    }
    func background() { poll?.cancel();poll=nil } // Native Bluetooth owns an active print; no fake keep-alive.
    private func refreshHistory() async throws {
        let saved=try JSONDecoder().decode([Letter].self,from:await request("list"))
        try FileManager.default.createDirectory(at:historyURL.deletingLastPathComponent(),withIntermediateDirectories:true)
        try JSONEncoder().encode(saved).write(to:historyURL,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication])
        letters=saved
    }
    private func persist() throws {
        try FileManager.default.createDirectory(at:pendingURL.deletingLastPathComponent(),withIntermediateDirectories:true)
        if let pending { try JSONEncoder().encode(pending).write(to:pendingURL,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication]) }
        else if FileManager.default.fileExists(atPath:pendingURL.path) { try FileManager.default.removeItem(at:pendingURL) }
    }
    // Only a local, explicit tap can start a proof. Share the delivery lock
    // but never claim a job, save an envelope, or replay a partial strip.
    func printInkProof() async {
        guard !busy, !printingProof, pending == nil, !letters.contains(where: { $0.state == "uncertain" }) else {
            proofMessage = "Letters で手紙の状態を確認してね。"
            return
        }
        guard printer.ready else {
            proofMessage = "Letters でプリンタをつないでね。"
            return
        }
        busy = true
        printingProof = true
        proofMessage = "濃さの見本を送っています。"
        defer { printingProof = false; busy = false }
        do {
            let pixels = try InkProof.pixels()
            try await printer.send(pixels)
            proofMessage = "見本を送信しました。紙で見比べてね。"
        } catch {
            proofMessage = "送信が止まりました。紙を確認してね。"
        }
    }
    func receive() async {
        guard enabled,!busy else { return };busy=true
        defer { busy=false;if taskID != .invalid { UIApplication.shared.endBackgroundTask(taskID);taskID = .invalid } }
        do {
            // Recover acknowledgements without ever replaying uncertain paper.
            if let saved=pending {
                let history=try JSONDecoder().decode([Letter].self,from:await request("list"))
                if let previous=history.first(where:{$0.id==saved.job.id}), ["sending","uncertain","sent"].contains(previous.state) {
                    _=try await request("finish",["id":saved.job.id,"claim":saved.job.claim ?? "","result":saved.outcome ?? "uncertain"])
                }
                pending=nil;try persist()
            }
            try await refreshHistory()
            // A push can arrive after the printer has slept. Reconnect only to the
            // printer the user already selected; readiness starts receive() again.
            printer.reconnectSavedPrinter()
            guard printer.ready else { message="プリンタにつながると、手紙を受け取れます。";return }
            if message == "プリンタにつながると、手紙を受け取れます。" { message = "10から届く、次の一枚。" }
            let data=try await request("claim")
            guard let job=try JSONDecoder().decode(Letter?.self,from:data) else { return }
            // Build the raster before recording that paper might have started.
            let pixels: [UInt8]
            do { pixels=try LetterRenderer.pixels(job, density: PrintDensity.current()) }
            catch {
                _=try await request("reject",["id":job.id,"claim":job.claim ?? "","error":String(error.localizedDescription.prefix(200))])
                message=error.localizedDescription
                try await refreshHistory()
                return
            }
            pending=Pending(job:job,outcome:nil);try persist()
            _=try await request("begin",["id":job.id,"claim":job.claim ?? ""])
            try Task.checkCancellation()
            guard enabled else { throw PrintProblem.message("受信を停止しました。") }
            taskID=UIApplication.shared.beginBackgroundTask(withName:"Tenfold print") { [weak self] in
                Task { @MainActor in
                    guard let self else { return };self.printer.stop()
                    if self.taskID != .invalid { UIApplication.shared.endBackgroundTask(self.taskID);self.taskID = .invalid }
                }
            }
            message="10の言葉を、紙へ送っています。"
            do {
                printingLetter = true
                defer { printingLetter = false }
                try await printer.send(pixels)
                pending?.outcome="sent";try persist()
                message="一枚、送信できました。"
            } catch {
                pending?.outcome="uncertain";try persist();message=error.localizedDescription
            }
            if let saved=pending {
                _=try await request("finish",["id":job.id,"claim":job.claim ?? "","result":saved.outcome ?? "uncertain"])
                pending=nil;try persist()
            }
            try await refreshHistory()
        } catch { message=error.localizedDescription }
    }
    func resolve(_ letter: Letter, printed: Bool) async {
        do { _=try await request("resolve",["id":letter.id,"result":printed ? "sent":"cancelled"]);await receive() }
        catch { message=error.localizedDescription }
    }
}
