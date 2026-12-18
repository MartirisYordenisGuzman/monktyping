import AppKit
import Foundation
import WebKit

// MARK: - Custom URL Scheme Handler (monktyping://app/...)
// Serves local ES modules & assets with full origin support and zero CORS issues.
final class LocalWebSchemeHandler: NSObject, WKURLSchemeHandler {
    private let webRootURL: URL

    init(webRootURL: URL) {
        self.webRootURL = webRootURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        var path = url.path
        if path.isEmpty || path == "/" {
            path = "/index.html"
        }
        let relativePath = path.hasPrefix("/") ? String(path.dropFirst()) : path
        let fileURL = webRootURL.appendingPathComponent(relativePath).standardizedFileURL

        // Prevent directory traversal outside webRootURL
        guard fileURL.path.hasPrefix(webRootURL.standardizedFileURL.path),
              let data = try? Data(contentsOf: fileURL) else {
            let notFound = HTTPURLResponse(
                url: url,
                statusCode: 404,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain"]
            )!
            urlSchemeTask.didReceive(notFound)
            urlSchemeTask.didReceive(Data("Not Found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let mimeType = Self.mimeType(for: fileURL.pathExtension)
        let response = HTTPURLResponse(
            url: url,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mimeType,
                "Content-Length": "\(data.count)",
                "Cache-Control": "no-cache"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {}

    private static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "css":  return "text/css; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg":  return "image/svg+xml"
        case "png":  return "image/png"
        case "woff2": return "font/woff2"
        default:     return "application/octet-stream"
        }
    }
}

// MARK: - Native Hex Color Helper
extension NSColor {
    convenience init?(hex: String) {
        var cleaned = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if cleaned.hasPrefix("#") { cleaned.removeFirst() }
        guard cleaned.count == 6, let rgb = UInt64(cleaned, radix: 16) else { return nil }
        let r = CGFloat((rgb >> 16) & 0xFF) / 255.0
        let g = CGFloat((rgb >> 8) & 0xFF) / 255.0
        let b = CGFloat(rgb & 0xFF) / 255.0
        self.init(srgbRed: r, green: g, blue: b, alpha: 1.0)
    }
}

// MARK: - Main macOS Application Delegate
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!

    private lazy var stateFileURL: URL = {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = appSupport.appendingPathComponent("Monktyping", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("state.json")
    }()

    private func resolveWebRoot() -> URL {
        // 1. Inside .app bundle: Contents/Resources/web
        if let resURL = Bundle.main.resourceURL?.appendingPathComponent("web"),
           FileManager.default.fileExists(atPath: resURL.appendingPathComponent("index.html").path) {
            return resURL
        }
        // 2. Fallback relative to executable / workspace for swift run
        let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        let candidates = [
            cwd.appendingPathComponent("web"),
            cwd.deletingLastPathComponent().appendingPathComponent("web")
        ]
        for url in candidates {
            if FileManager.default.fileExists(atPath: url.appendingPathComponent("index.html").path) {
                return url
            }
        }
        return cwd.appendingPathComponent("web")
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMenuBar()

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(LocalWebSchemeHandler(webRootURL: resolveWebRoot()), forURLScheme: "monktyping")
        config.userContentController.add(self, name: "monktyping")
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")

        let initialRect = NSRect(x: 0, y: 0, width: 1280, height: 820)
        window = NSWindow(
            contentRect: initialRect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = "Monktyping"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.minSize = NSSize(width: 780, height: 540)
        window.backgroundColor = NSColor(hex: "#323437") ?? .windowBackgroundColor
        window.appearance = NSAppearance(named: .darkAqua)
        window.delegate = self
        window.center()

        webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")

        window.contentView?.addSubview(webView)

        if let url = URL(string: "monktyping://app/index.html") {
            webView.load(URLRequest(url: url))
        }

        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    // MARK: - WKNavigationDelegate
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Hydrate saved state from ~/Library/Application Support/Monktyping/state.json if present
        if let data = try? Data(contentsOf: stateFileURL),
           let raw = String(data: data, encoding: .utf8),
           let encoded = try? JSONEncoder().encode(raw),
           let jsLiteral = String(data: encoded, encoding: .utf8) {
            webView.evaluateJavaScript("window.__monktypingHydrate && window.__monktypingHydrate(\(jsLiteral));")
        }
    }

    // MARK: - WKScriptMessageHandler
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }

        switch type {
        case "themeChanged":
            if let hex = body["bg"] as? String, let color = NSColor(hex: hex) {
                window.backgroundColor = color
            }
            let isLight = (body["light"] as? Bool) ?? false
            window.appearance = NSAppearance(named: isLight ? .aqua : .darkAqua)

        case "syncState":
            if let payload = body["payload"] as? String {
                try? payload.write(to: stateFileURL, atomically: true, encoding: .utf8)
            }

        case "exportBackup":
            if let payload = body["payload"] as? String {
                presentSaveBackupPanel(json: payload)
            }

        default:
            break
        }
    }

    private func presentSaveBackupPanel(json: String) {
        let panel = NSSavePanel()
        panel.title = "Export Monktyping Backup"
        panel.nameFieldStringValue = "monktyping-backup.json"
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let url = panel.url else { return }
            try? json.write(to: url, atomically: true, encoding: .utf8)
            Task { @MainActor in
                self.sendCommand("toast")
            }
        }
    }

    // MARK: - Native Menu Bar
    private func buildMenuBar() {
        let mainMenu = NSMenu()

        // App Menu
        let appMenuItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About Monktyping", action: #selector(menuAbout), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Settings...", action: #selector(menuSettings), keyEquivalent: ",")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide Monktyping", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "Quit Monktyping", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu
        mainMenu.addItem(appMenuItem)

        // Test Menu
        let testMenuItem = NSMenuItem()
        let testMenu = NSMenu(title: "Test")
        testMenu.addItem(withTitle: "Restart Test", action: #selector(menuRestart), keyEquivalent: "r")
        let repeatItem = NSMenuItem(title: "Repeat Same Test", action: #selector(menuRepeat), keyEquivalent: "R")
        repeatItem.keyEquivalentModifierMask = [.command, .shift]
        testMenu.addItem(repeatItem)
        testMenu.addItem(.separator())
        testMenu.addItem(withTitle: "Command Line...", action: #selector(menuCommandLine), keyEquivalent: "k")
        testMenu.addItem(.separator())
        testMenu.addItem(withTitle: "Export Backup JSON...", action: #selector(menuExport), keyEquivalent: "e")
        testMenuItem.submenu = testMenu
        mainMenu.addItem(testMenuItem)

        // Edit Menu (enables standard copy/paste/select all inside inputs)
        let editMenuItem = NSMenuItem()
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenuItem.submenu = editMenu
        mainMenu.addItem(editMenuItem)

        // View Menu
        let viewMenuItem = NSMenuItem()
        let viewMenu = NSMenu(title: "View")
        viewMenu.addItem(withTitle: "Typing Test", action: #selector(menuRestart), keyEquivalent: "1")
        viewMenu.addItem(withTitle: "Local Leaderboards", action: #selector(menuLeaderboard), keyEquivalent: "2")
        viewMenu.addItem(withTitle: "Profile & Stats", action: #selector(menuProfile), keyEquivalent: "3")
        viewMenu.addItem(withTitle: "About", action: #selector(menuAbout), keyEquivalent: "4")
        viewMenu.addItem(.separator())
        let fsItem = NSMenuItem(title: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fsItem.keyEquivalentModifierMask = [.command, .control]
        viewMenu.addItem(fsItem)
        viewMenuItem.submenu = viewMenu
        mainMenu.addItem(viewMenuItem)

        // Window Menu
        let winMenuItem = NSMenuItem()
        let winMenu = NSMenu(title: "Window")
        winMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        winMenuItem.submenu = winMenu
        mainMenu.addItem(winMenuItem)

        NSApp.mainMenu = mainMenu
    }

    private func sendCommand(_ cmd: String) {
        webView?.evaluateJavaScript("window.__monktypingCommand && window.__monktypingCommand('\(cmd)');")
    }

    @objc private func menuRestart()     { sendCommand("restart") }
    @objc private func menuRepeat()      { sendCommand("repeat") }
    @objc private func menuCommandLine() { sendCommand("commandLine") }
    @objc private func menuSettings()    { sendCommand("settings") }
    @objc private func menuProfile()     { sendCommand("profile") }
    @objc private func menuLeaderboard() { sendCommand("leaderboard") }
    @objc private func menuAbout()       { sendCommand("about") }
    @objc private func menuExport()      { sendCommand("export") }
}

// Entry point
MainActor.assumeIsolated {
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    let delegate = AppDelegate()
    app.delegate = delegate
    app.run()
}
