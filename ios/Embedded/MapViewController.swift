import UIKit
import WebKit
import UniformTypeIdentifiers

/// Hosts the bundled web app (app/index.html) and provides the native bridge:
///  - linkFolder / unlink : pick a synced folder (iCloud Drive, OneDrive, …) via the Files picker
///  - write               : write embedded.json + embedded-for-ai.md into that folder
///  - polling             : notice external edits (other devices, AI agents) and push them to the page
///  - copy / share / shareFile : clipboard and the iOS share sheet for exports
/// Message names must match `native({cmd:…})` calls in app/index.html.

private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        target?.userContentController(c, didReceive: m)
    }
}

final class MapViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private var web: WKWebView!
    private var folderURL: URL?
    private var lastSeen: Date?
    private var pageReady = false
    private var timer: Timer?
    private var isDark = true
    private let bookmarkKey = "embedded.folderBookmark"
    private let darkBG = UIColor(red: 0.02, green: 0.024, blue: 0.05, alpha: 1)
    private let lightBG = UIColor(red: 0.933, green: 0.945, blue: 0.984, alpha: 1)

    override var preferredStatusBarStyle: UIStatusBarStyle { isDark ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = darkBG

        let config = WKWebViewConfiguration()
        config.userContentController.add(WeakHandler(self), name: "embedded")
        config.websiteDataStore = .default()   // persistent localStorage on device

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = darkBG
        web.scrollView.backgroundColor = darkBG
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)

        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "app") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }

        restoreBookmark()
        timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { [weak self] _ in self?.poll() }
        NotificationCenter.default.addObserver(self, selector: #selector(becameActive),
                                               name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    deinit {
        timer?.invalidate()
        folderURL?.stopAccessingSecurityScopedResource()
    }

    @objc private func becameActive() { poll() }

    // MARK: - JS → native

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let cmd = body["cmd"] as? String else { return }
        switch cmd {
        case "ready":
            pageReady = true
            if folderURL != nil { sendLinked() }
        case "linkFolder":
            pickFolder()
        case "unlink":
            unlink()
        case "write":
            write(json: body["json"] as? String ?? "", md: body["md"] as? String ?? "")
        case "copy":
            UIPasteboard.general.string = body["text"] as? String
            toast("Copied")
        case "share":
            shareData(name: body["name"] as? String ?? "export.txt", data: Data((body["text"] as? String ?? "").utf8))
        case "shareFile":
            if let b64 = body["base64"] as? String, let data = Data(base64Encoded: b64) {
                shareData(name: body["name"] as? String ?? "export.png", data: data)
            }
        case "theme":
            isDark = (body["theme"] as? String) != "light"
            let bg = isDark ? darkBG : lightBG
            view.backgroundColor = bg; web.backgroundColor = bg; web.scrollView.backgroundColor = bg
            setNeedsStatusBarAppearanceUpdate()
        default:
            break
        }
    }

    // MARK: - native → JS

    private func js(_ script: String) { web.evaluateJavaScript(script, completionHandler: nil) }

    /// Encodes a Swift string as a JavaScript string literal.
    private func jsString(_ s: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [s]),
              let arr = String(data: data, encoding: .utf8) else { return "\"\"" }
        return String(arr.dropFirst().dropLast())
    }

    private func toast(_ msg: String) { js("window.EmbeddedNative && EmbeddedNative.toast(\(jsString(msg)))") }

    // MARK: - Sync folder

    private func pickFolder() {
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
        picker.delegate = self
        picker.allowsMultipleSelection = false
        present(picker, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let url = urls.first else { return }
        folderURL?.stopAccessingSecurityScopedResource()
        guard url.startAccessingSecurityScopedResource() else { toast("Couldn’t access that folder"); return }
        if let bookmark = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(bookmark, forKey: bookmarkKey)
        }
        folderURL = url
        lastSeen = nil
        sendLinked()
    }

    private func restoreBookmark() {
        guard let bookmark = UserDefaults.standard.data(forKey: bookmarkKey) else { return }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: bookmark, options: [], relativeTo: nil, bookmarkDataIsStale: &stale),
              url.startAccessingSecurityScopedResource() else { return }
        if stale, let fresh = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(fresh, forKey: bookmarkKey)
        }
        folderURL = url
    }

    private func unlink() {
        folderURL?.stopAccessingSecurityScopedResource()
        folderURL = nil
        lastSeen = nil
        UserDefaults.standard.removeObject(forKey: bookmarkKey)
        js("EmbeddedNative.unlinked()")
    }

    private var mapURL: URL? { folderURL?.appendingPathComponent("embedded.json") }

    private func modificationDate() -> Date? {
        guard var url = mapURL else { return nil }
        url.removeAllCachedResourceValues()
        return (try? url.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate
    }

    private func readMap() -> String? {
        guard let url = mapURL else { return nil }
        try? FileManager.default.startDownloadingUbiquitousItem(at: url)
        var result: String?
        var error: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &error) { u in
            result = try? String(contentsOf: u, encoding: .utf8)
        }
        return result
    }

    private func sendLinked() {
        guard pageReady, let folder = folderURL else { return }
        let json = readMap()
        lastSeen = modificationDate()
        js("EmbeddedNative.linked(\(jsString(folder.lastPathComponent)), \(json.map(jsString) ?? "null"))")
    }

    private func write(json: String, md: String) {
        guard let folder = folderURL else { return }
        let coordinator = NSFileCoordinator()
        for (name, text) in [("embedded.json", json), ("embedded-for-ai.md", md)] {
            let url = folder.appendingPathComponent(name)
            var error: NSError?
            coordinator.coordinate(writingItemAt: url, options: .forReplacing, error: &error) { u in
                try? Data(text.utf8).write(to: u, options: .atomic)
            }
        }
        lastSeen = modificationDate()
    }

    private func poll() {
        guard pageReady, folderURL != nil, let changed = modificationDate() else { return }
        if let seen = lastSeen, changed <= seen { return }
        lastSeen = changed
        if let json = readMap() { js("EmbeddedNative.external(\(jsString(json)))") }
    }

    // MARK: - Share sheet

    private func shareData(name: String, data: Data) {
        let safe = name.replacingOccurrences(of: "/", with: "-")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
        try? data.write(to: url, options: .atomic)
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 90, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(sheet, animated: true)
    }

    // MARK: - Navigation & JS dialogs

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}
