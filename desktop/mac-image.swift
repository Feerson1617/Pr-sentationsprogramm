import AppKit
import ImageIO
import UniformTypeIdentifiers
import Vision
import CoreImage

enum ImportError: Error { case unreadable, incomplete }

func png(from data: Data) throws -> Data {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let identifier = CGImageSourceGetType(source),
          heifTypes[identifier as String] != nil
    else { throw ImportError.unreadable }
    let index = CGImageSourceGetPrimaryImageIndex(source)
    guard let image = CGImageSourceCreateImageAtIndex(source, index, [
        kCGImageSourceShouldCacheImmediately: true,
    ] as CFDictionary),
    CGImageSourceGetStatusAtIndex(source, index) == .statusComplete
    else { throw ImportError.incomplete }

    let properties = CGImageSourceCopyPropertiesAtIndex(source, index, nil) as? [CFString: Any]
    let orientation = properties?[kCGImagePropertyOrientation] as? Int ?? 1
    let upright = try orient(image, orientation)

    let output = NSMutableData()
    guard let destination = CGImageDestinationCreateWithData(output, UTType.png.identifier as CFString, 1, nil)
    else { throw ImportError.unreadable }
    // ImageIO attaches the decoded image's color space. Source EXIF and GPS
    // metadata are not needed in a portable Folio resource.
    CGImageDestinationAddImage(destination, upright, nil)
    guard CGImageDestinationFinalize(destination) else { throw ImportError.incomplete }
    return output as Data
}

func orient(_ image: CGImage, _ orientation: Int) throws -> CGImage {
    let width = CGFloat(image.width), height = CGFloat(image.height)
    let transform: CGAffineTransform
    // EXIF defines transformations in top-left image coordinates. Quartz uses
    // a bottom-left origin. Every transform only rearranges original pixels.
    switch orientation {
    case 2: transform = CGAffineTransform(a: -1, b: 0, c: 0, d: 1, tx: width, ty: 0)
    case 3: transform = CGAffineTransform(a: -1, b: 0, c: 0, d: -1, tx: width, ty: height)
    case 4: transform = CGAffineTransform(a: 1, b: 0, c: 0, d: -1, tx: 0, ty: height)
    case 5: transform = CGAffineTransform(a: 0, b: -1, c: -1, d: 0, tx: height, ty: width)
    case 6: transform = CGAffineTransform(a: 0, b: -1, c: 1, d: 0, tx: 0, ty: width)
    case 7: transform = CGAffineTransform(a: 0, b: 1, c: 1, d: 0, tx: 0, ty: 0)
    case 8: transform = CGAffineTransform(a: 0, b: 1, c: -1, d: 0, tx: height, ty: 0)
    default: return image
    }

    let swapsAxes = orientation >= 5
    let color = image.colorSpace.flatMap { $0.model == .rgb ? $0 : nil } ??
        CGColorSpace(name: CGColorSpace.sRGB)!
    let depth = image.bitsPerComponent > 8 ? 16 : 8
    let alpha = CGImageAlphaInfo.premultipliedLast.rawValue
    let bitmapInfo = depth == 16 ? alpha | CGBitmapInfo.byteOrder16Little.rawValue : alpha
    guard let context = CGContext(
        data: nil, width: swapsAxes ? image.height : image.width,
        height: swapsAxes ? image.width : image.height, bitsPerComponent: depth,
        bytesPerRow: 0, space: color, bitmapInfo: bitmapInfo
    ) else { throw ImportError.incomplete }
    context.concatenate(transform)
    context.interpolationQuality = .none
    context.setBlendMode(.copy)
    context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    guard let upright = context.makeImage() else { throw ImportError.incomplete }
    return upright
}

struct PastedImage: Encodable {
    let name: String
    let mime: String
    let data: Data
}

let fileFormats = [
    "heic": "image/heic", "heif": "image/heif",
    "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
    "webp": "image/webp", "svg": "image/svg+xml",
]
let heifTypes = [
    "public.heic": "image/heic", "public.heif": "image/heif",
    "public.heics": "image/heic-sequence", "public.heifs": "image/heif-sequence",
    "image/heic": "image/heic", "image/heif": "image/heif",
    "image/heic-sequence": "image/heic-sequence", "image/heif-sequence": "image/heif-sequence",
]

func pasteImages() throws -> [PastedImage] {
    let board = NSPasteboard.general
    let urls = (board.readObjects(forClasses: [NSURL.self], options: [
        .urlReadingFileURLsOnly: true,
    ]) as? [URL] ?? []).filter(\.isFileURL)
    // Finder copies file references. Leave ordinary bitmap and text paste to
    // Chromium unless a copied file list actually contains HEIC or HEIF.
    if urls.contains(where: { ["heic", "heif"].contains($0.pathExtension.lowercased()) }) {
        return try urls.compactMap { url in
            guard let mime = fileFormats[url.pathExtension.lowercased()],
                  try url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true
            else { return nil }
            return PastedImage(name: url.lastPathComponent, mime: mime,
                               data: try Data(contentsOf: url, options: [.mappedIfSafe]))
        }
    }
    return (board.pasteboardItems ?? []).compactMap { item in
        for type in item.types {
            if let mime = heifTypes[type.rawValue], let data = item.data(forType: type) {
                let ext = mime.hasPrefix("image/heic") ? "heic" : "heif"
                return PastedImage(name: "Zwischenablage.\(ext)", mime: mime, data: data)
            }
        }
        return nil
    }
}

// Profile variants are used only by the synthetic native benchmark. The
// regular "ocr" command keeps its accurate language-aware behavior.
func recognizeText(_ data: Data, profile: Bool = false, fast: Bool = false, fixedLanguages: Bool = false) throws -> [String] {
    var timings: [String: Double] = [:]
    var last = ProcessInfo.processInfo.systemUptime
    func mark(_ stage: String) {
        guard profile else { return }
        let now = ProcessInfo.processInfo.systemUptime
        timings[stage] = (now - last) * 1000
        last = now
    }
    guard !data.isEmpty, data.count <= 30_000_000,
          let source = CGImageSourceCreateWithData(data as CFData, nil),
          let identifier = CGImageSourceGetType(source),
          identifier as String == UTType.png.identifier,
          let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let w = props[kCGImagePropertyPixelWidth] as? Int,
          let h = props[kCGImagePropertyPixelHeight] as? Int,
          w > 0, h > 0, w <= 4096, h <= 4096, w * h <= 16_000_000,
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
    else { throw ImportError.unreadable }
    mark("decodeMS")
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = fast ? .fast : .accurate
    mark("requestMS")
    if fixedLanguages {
        request.recognitionLanguages = ["de-DE", "en-US"]
    } else {
        let supported = (try? request.supportedRecognitionLanguages()) ?? []
        let preferred = ["de-DE", "en-US"].filter { supported.contains($0) }
        if !preferred.isEmpty { request.recognitionLanguages = preferred }
    }
    request.usesLanguageCorrection = true
    mark("languagesMS")
    try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    mark("visionMS")
    let rows = (request.results ?? []).sorted {
        let a = $0.boundingBox, b = $1.boundingBox
        if a.midY != b.midY { return a.midY > b.midY }
        return a.minX < b.minX
    }
    let output = rows.prefix(1000).compactMap { observation in
        observation.topCandidates(1).first.map { String($0.string.prefix(4000)) }
    }
    mark("resultMS")
    if profile, let json = try? JSONSerialization.data(withJSONObject: timings, options: [.sortedKeys]) {
        // Timings only: no image pixels, paths or recognized text on stderr.
        try FileHandle.standardError.write(contentsOf: Data("FOLIO_OCR_TIMINGS ".utf8))
        try FileHandle.standardError.write(contentsOf: json)
        try FileHandle.standardError.write(contentsOf: Data("\n".utf8))
    }
    return output
}

func qrPNG(_ data: Data) throws -> Data {
    guard !data.isEmpty, data.count <= 512,
          let payload = String(data: data, encoding: .ascii),
          let url = URL(string: payload), ["http", "https"].contains(url.scheme?.lowercased() ?? ""),
          url.host != nil,
          let filter = CIFilter(name: "CIQRCodeGenerator", parameters: ["inputMessage": data, "inputCorrectionLevel": "M"]),
          let image = filter.outputImage,
          let code = CIContext(options: [.useSoftwareRenderer: true]).createCGImage(image, from: image.extent)
    else { throw ImportError.unreadable }
    let factor = 8, quiet = 4 * factor
    let size = code.width * factor + quiet * 2
    guard code.width == code.height, size <= 2048,
          let context = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
    else { throw ImportError.incomplete }
    context.setFillColor(red: 1, green: 1, blue: 1, alpha: 1)
    context.fill(CGRect(x: 0, y: 0, width: size, height: size))
    context.interpolationQuality = .none
    context.draw(code, in: CGRect(x: quiet, y: quiet, width: code.width * factor, height: code.height * factor))
    guard let result = context.makeImage() else { throw ImportError.incomplete }
    // Read the generated code back before emitting it. Never insert an unreadable or wrong link.
    let check = VNDetectBarcodesRequest()
    check.symbologies = [.qr]
    try VNImageRequestHandler(cgImage: result, options: [:]).perform([check])
    guard (check.results ?? []).contains(where: { $0.payloadStringValue == payload })
    else { throw ImportError.incomplete }
    let output = NSMutableData()
    guard let destination = CGImageDestinationCreateWithData(output, UTType.png.identifier as CFString, 1, nil)
    else { throw ImportError.incomplete }
    CGImageDestinationAddImage(destination, result, nil)
    guard CGImageDestinationFinalize(destination) else { throw ImportError.incomplete }
    return output as Data
}

do {
    switch CommandLine.arguments.dropFirst().first {
    case "convert":
        try FileHandle.standardOutput.write(contentsOf: png(from: FileHandle.standardInput.readDataToEndOfFile()))
    case "paste":
        try FileHandle.standardOutput.write(contentsOf: JSONEncoder().encode(pasteImages()))
    case "qr":
        try FileHandle.standardOutput.write(contentsOf: qrPNG(FileHandle.standardInput.readDataToEndOfFile()))
    case "ocr":
        try FileHandle.standardOutput.write(contentsOf: JSONEncoder().encode(recognizeText(FileHandle.standardInput.readDataToEndOfFile())))
    case "ocr-profile", "ocr-profile-fast", "ocr-profile-fixed-languages":
        let mode = CommandLine.arguments.dropFirst().first
        try FileHandle.standardOutput.write(contentsOf: JSONEncoder().encode(recognizeText(
            FileHandle.standardInput.readDataToEndOfFile(), profile: true,
            fast: mode == "ocr-profile-fast", fixedLanguages: mode == "ocr-profile-fixed-languages")))
    default:
        exit(2)
    }
} catch {
    exit(1)
}
