import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

guard CommandLine.arguments.count > 1 else {
    fputs("Usage: swift generate_icon.swift <output_icns_path>\n", stderr)
    exit(1)
}

let outputICNS = URL(fileURLWithPath: CommandLine.arguments[1])

// Official Apple ICNS PNG chunk types
let entries: [(String, Int)] = [
    ("icp4", 16),
    ("icp5", 32),
    ("icp6", 64),
    ("ic07", 128),
    ("ic08", 256),
    ("ic09", 512),
    ("ic10", 1024),
    ("ic11", 32),
    ("ic12", 64),
    ("ic13", 256),
    ("ic14", 512)
]

func renderPNG(size: Int) throws -> Data {
    let s = CGFloat(size)
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue
    guard let ctx = CGContext(
        data: nil,
        width: size,
        height: size,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: colorSpace,
        bitmapInfo: bitmapInfo
    ) else {
        throw NSError(domain: "IconGen", code: 1)
    }

    ctx.setAllowsAntialiasing(true)
    ctx.setShouldAntialias(true)

    // Background macOS squircle (#323437 Serika Dark)
    let margin = s * 0.08
    let bgRect = CGRect(x: margin, y: margin, width: s - margin * 2, height: s - margin * 2)
    let radius = s * 0.22
    let bgPath = CGPath(roundedRect: bgRect, cornerWidth: radius, cornerHeight: radius, transform: nil)

    ctx.setFillColor(CGColor(red: 50/255, green: 52/255, blue: 55/255, alpha: 1))
    ctx.addPath(bgPath)
    ctx.fillPath()

    ctx.setStrokeColor(CGColor(red: 100/255, green: 102/255, blue: 105/255, alpha: 0.45))
    ctx.setLineWidth(max(1, s * 0.014))
    ctx.addPath(bgPath)
    ctx.strokePath()

    // Keyboard outline (#e2b714 Serika Yellow)
    let gold = CGColor(red: 226/255, green: 183/255, blue: 20/255, alpha: 1)
    let kbW = s * 0.62
    let kbH = s * 0.42
    let kbX = (s - kbW) / 2
    let kbY = (s - kbH) / 2
    let kbRect = CGRect(x: kbX, y: kbY, width: kbW, height: kbH)
    let kbPath = CGPath(roundedRect: kbRect, cornerWidth: s * 0.06, cornerHeight: s * 0.06, transform: nil)

    ctx.setStrokeColor(gold)
    ctx.setLineWidth(max(1.5, s * 0.036))
    ctx.addPath(kbPath)
    ctx.strokePath()

    // Keycaps
    ctx.setFillColor(gold)
    let keySize = s * 0.075
    let keyR = max(1, s * 0.018)
    let row1Y = kbY + kbH * 0.63
    let row2Y = kbY + kbH * 0.39
    let cols: [CGFloat] = [0.14, 0.34, 0.54, 0.74]

    for c in cols {
        let r1 = CGRect(x: kbX + kbW * c, y: row1Y, width: keySize, height: keySize)
        ctx.addPath(CGPath(roundedRect: r1, cornerWidth: keyR, cornerHeight: keyR, transform: nil))
        ctx.fillPath()
    }

    let r2a = CGRect(x: kbX + kbW * 0.14, y: row2Y, width: keySize, height: keySize)
    let r2b = CGRect(x: kbX + kbW * 0.34, y: row2Y, width: kbW * 0.32, height: keySize)
    let r2c = CGRect(x: kbX + kbW * 0.74, y: row2Y, width: keySize, height: keySize)
    for r in [r2a, r2b, r2c] {
        ctx.addPath(CGPath(roundedRect: r, cornerWidth: keyR, cornerHeight: keyR, transform: nil))
        ctx.fillPath()
    }

    let spaceRect = CGRect(x: kbX + kbW * 0.24, y: kbY + kbH * 0.16, width: kbW * 0.52, height: max(1.5, s * 0.048))
    ctx.addPath(CGPath(roundedRect: spaceRect, cornerWidth: max(1, s * 0.02), cornerHeight: max(1, s * 0.02), transform: nil))
    ctx.fillPath()

    guard let cgImage = ctx.makeImage() else { throw NSError(domain: "IconGen", code: 2) }
    let out = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(out as CFMutableData, UTType.png.identifier as CFString, 1, nil) else {
        throw NSError(domain: "IconGen", code: 3)
    }
    CGImageDestinationAddImage(dest, cgImage, nil)
    guard CGImageDestinationFinalize(dest) else {
        throw NSError(domain: "IconGen", code: 4)
    }
    return out as Data
}

func appendUInt32BE(_ value: UInt32, to data: inout Data) {
    var be = value.bigEndian
    withUnsafeBytes(of: &be) { data.append(contentsOf: $0) }
}

var cache: [Int: Data] = [:]
var body = Data()

for (osType, sz) in entries {
    let png: Data
    if let existing = cache[sz] {
        png = existing
    } else {
        png = try renderPNG(size: sz)
        cache[sz] = png
    }
    body.append(contentsOf: osType.utf8)
    appendUInt32BE(UInt32(8 + png.count), to: &body)
    body.append(png)
}

var icns = Data()
icns.append(contentsOf: "icns".utf8)
appendUInt32BE(UInt32(8 + body.count), to: &icns)
icns.append(body)

try FileManager.default.createDirectory(at: outputICNS.deletingLastPathComponent(), withIntermediateDirectories: true)
try icns.write(to: outputICNS)
