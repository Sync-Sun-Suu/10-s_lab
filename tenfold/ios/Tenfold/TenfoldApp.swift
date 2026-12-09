import SwiftUI
import UIKit

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Task { @MainActor in await Receiver.shared.registerPush(deviceToken) }
    }
    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Task { @MainActor in Receiver.shared.message="通知の接続はまだ準備できていません。アプリを開いて受け取れます。" }
    }
    func application(_ application: UIApplication, didReceiveRemoteNotification userInfo: [AnyHashable: Any], fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void) {
        Task { @MainActor in
            // A background notification is a wake-up hint, never the letter itself.
            // The durable queue remains the source if notifications are coalesced.
            let receiver = Receiver.shared
            guard receiver.enabled, !receiver.busy else { completionHandler(.noData); return }
            var completed = false
            let work = Task { @MainActor in await receiver.receive() }
            // Apple's background-fetch completion must not wait for a long print.
            // On expiration, preserve an uncertain outcome instead of replaying paper.
            let deadline = Task { @MainActor in
                do { try await Task.sleep(nanoseconds:25_000_000_000) } catch { return }
                guard !completed else { return }
                completed = true
                receiver.printer.stop()
                work.cancel()
                completionHandler(.failed)
            }
            await work.value
            if !completed { completed = true; deadline.cancel(); completionHandler(.newData) }
        }
    }
}

@main struct TenfoldApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase
    var body: some Scene {
        WindowGroup { TenfoldView().onChange(of:scenePhase) { _,phase in
            if phase == .active { Receiver.shared.foreground() }
            if phase == .background { Receiver.shared.background() }
        } }
    }
}
