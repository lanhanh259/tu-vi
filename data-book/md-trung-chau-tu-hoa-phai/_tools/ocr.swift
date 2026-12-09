// OCR sách scan bằng Apple Vision (cục bộ, không dùng LLM).
// Dùng: swift ocr.swift <file.pdf> <thư mục ra> <trang đầu> <trang cuối> [--png]
// --zh: lượt OCR chữ Hán -> p<NNN>.zh.txt (dùng thay các dòng Hán bị OCR tiếng Việt đọc thành rác).
// Mỗi trang -> <out>/p<NNN>.txt (dòng theo thứ tự đọc). --png thêm ảnh để xem bảng.
import Foundation
import PDFKit
import Vision
import AppKit

let a = CommandLine.arguments
let doc = PDFDocument(url: URL(fileURLWithPath: a[1]))!
let out = a[2]
let first = Int(a[3])!, last = min(Int(a[4])!, doc.pageCount)
let png = a.contains("--png")
let zh = a.contains("--zh")
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)

func render(_ page: PDFPage, scale: CGFloat) -> CGImage? {
    let r = page.bounds(for: .mediaBox)
    let w = Int(r.width * scale), h = Int(r.height * scale)
    guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                              space: CGColorSpaceCreateDeviceRGB(),
                              bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
    ctx.setFillColor(.white); ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.scaleBy(x: scale, y: scale)
    page.draw(with: .mediaBox, to: ctx)
    return ctx.makeImage()
}

for n in first...last {
    let path = String(format: zh ? "%@/p%03d.zh.txt" : "%@/p%03d.txt", out, n)
    if FileManager.default.fileExists(atPath: path) && !png { continue }
    guard let page = doc.page(at: n - 1), let img = render(page, scale: 3) else { continue }
    if png {
        let rep = NSBitmapImageRep(cgImage: img)
        try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: String(format: "%@/p%03d.png", out, n)))
    }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.recognitionLanguages = zh ? ["zh-Hant", "zh-Hans"] : ["vi-VT", "vi"]
    req.usesLanguageCorrection = true
    try? VNImageRequestHandler(cgImage: img).perform([req])
    let obs = (req.results ?? []).sorted {
        abs($0.boundingBox.midY - $1.boundingBox.midY) > 0.008 ? $0.boundingBox.midY > $1.boundingBox.midY
            : $0.boundingBox.minX < $1.boundingBox.minX
    }
    var lines: [String] = []
    for o in obs {
        guard let c = o.topCandidates(1).first else { continue }
        let b = o.boundingBox
        lines.append(String(format: "%.3f\t%.3f\t%.3f\t%@", b.minX, b.midY, b.width, c.string))
    }
    try? lines.joined(separator: "\n").write(toFile: path, atomically: true, encoding: .utf8)
    FileHandle.standardError.write("p\(n) \(lines.count)\n".data(using: .utf8)!)
}
