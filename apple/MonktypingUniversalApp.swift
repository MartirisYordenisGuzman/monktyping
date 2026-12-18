// Universal Apple SwiftUI Shell (macOS + iOS + iPadOS)
// Drop this file + the `web/` folder (as a folder reference) into a Multiplatform Xcode App target!

import SwiftUI
import WebKit

#if os(macOS)
typealias PlatformViewRepresentable = NSViewRepresentable
#else
typealias PlatformViewRepresentable = UIViewRepresentable
#endif

struct MonktypingWebView: PlatformViewRepresentable {
    final class SchemeHandler: NSObject, WKURLSchemeHandler {
        let root: URL
        init(root: URL) { self.root = root }

        func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
            guard let url = task.request.url else {
                task.didFailWithError(URLError(.badURL))
                return
            }
            let rawPath = (url.path.isEmpty || url.path == "/") ? "index.html" : String(url.path.dropFirst())
            let fileURL = root.appendingPathComponent(rawPath)
            guard let data = try? Data(contentsOf: fileURL) else {
                task.didFailWithError(URLError(.fileDoesNotExist))
                return
            }
            let mime: String = switch fileURL.pathExtension.lowercased() {
            case "html": "text/html; charset=utf-8"
            case "css": "text/css; charset=utf-8"
            case "js": "application/javascript; charset=utf-8"
            case "json": "application/json; charset=utf-8"
            case "svg": "image/svg+xml"
            default: "application/octet-stream"
            }
            let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": mime])!
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        }

        func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}
    }

    private func makeWebView() -> WKWebView {
        let cfg = WKWebViewConfiguration()
        if let webDir = Bundle.main.resourceURL?.appendingPathComponent("web") {
            cfg.setURLSchemeHandler(SchemeHandler(root: webDir), forURLScheme: "monktyping")
        }
        let wv = WKWebView(frame: .zero, configuration: cfg)
        if let url = URL(string: "monktyping://app/index.html") {
            wv.load(URLRequest(url: url))
        }
        return wv
    }

    #if os(macOS)
    func makeNSView(context: Context) -> WKWebView { makeWebView() }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
    #else
    func makeUIView(context: Context) -> WKWebView { makeWebView() }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    #endif
}

@main
struct MonktypingUniversalApp: App {
    var body: some Scene {
        WindowGroup {
            MonktypingWebView()
                .ignoresSafeArea()
        }
    }
}
