// Explicitly invoked by the local updater after a successful, signed build.
// Use a same-volume swap; never remove the previous installed bundle here.
import Foundation
import AppKit
import Darwin

let fm = FileManager.default
let args = CommandLine.arguments
func ensure(_ ok: Bool, _ message: String) throws {
    if !ok { throw NSError(domain: "Folio-Aktualisierung", code: 1,
        userInfo: [NSLocalizedDescriptionKey: message]) }
}
func install() throws {
    try ensure(args.count == 5, "Quellbundle, Zielbundle, Alias und Bundle-ID erforderlich.")
    let src = URL(fileURLWithPath: args[1], isDirectory: true).standardizedFileURL
    let dst = URL(fileURLWithPath: args[2], isDirectory: true).standardizedFileURL
    let alias = URL(fileURLWithPath: args[3]).standardizedFileURL
    let id = args[4]
    try ensure(id == "de.folio.unterricht" || id == "de.folio.unterricht.test", "Unbekannte Bundle-ID.")
    let name = id.hasSuffix(".test") ? "FolioTest.app" : "Folio.app"
    try ensure(src != dst && src.lastPathComponent == name && dst.lastPathComponent == name, "Falscher Bundle-Pfad.")
    try ensure(Bundle(url: src)?.bundleIdentifier == id, "Falsches Quellbundle.")
    try ensure(!NSRunningApplication.runningApplications(withBundleIdentifier: id).contains(where: { !$0.isTerminated }),
        "Bitte die betreffende App zuerst regulär beenden.")
    try ensure((try? fm.destinationOfSymbolicLink(atPath: dst.path)) == nil, "Ziel ist ein symbolischer Link.")
    let prior = fm.fileExists(atPath: dst.path)
    if prior {
        try ensure(Bundle(url: dst)?.bundleIdentifier == id, "Vorhandenes Ziel gehört nicht zum gewählten Kanal.")
    }
    if fm.fileExists(atPath: alias.path) {
        try ensure((try alias.resourceValues(forKeys: [.isAliasFileKey])).isAliasFile == true, "Desktop-Name ist bereits belegt.")
        let old = try URL(resolvingAliasFileAt: alias, options: [.withoutUI, .withoutMounting])
        try ensure(old.standardizedFileURL.path == dst.path, "Desktop-Alias verweist auf ein anderes Ziel.")
    } else {
        try ensure((try? fm.destinationOfSymbolicLink(atPath: alias.path)) == nil, "Desktop-Name ist bereits belegt.")
    }
    try fm.createDirectory(at: dst.deletingLastPathComponent(), withIntermediateDirectories: true)
    let tmp = alias.deletingLastPathComponent().appendingPathComponent(".Folio-Update-" + UUID().uuidString)
    defer { try? fm.removeItem(at: tmp) }
    if prior {
        try ensure(renamex_np(src.path, dst.path, UInt32(RENAME_SWAP)) == 0, "Bundle-Austausch fehlgeschlagen.")
    } else {
        try fm.moveItem(at: src, to: dst)
    }
    do {
        let data = try dst.bookmarkData(options: .suitableForBookmarkFile, includingResourceValuesForKeys: nil, relativeTo: nil)
        try URL.writeBookmarkData(data, to: tmp)
        let actual = try URL(resolvingAliasFileAt: tmp, options: [.withoutUI, .withoutMounting])
        try ensure(actual.standardizedFileURL.path == dst.path, "Neuer Alias ist ungültig.")
        try ensure(rename(tmp.path, alias.path) == 0, "Desktop-Alias konnte nicht aktualisiert werden.")
    } catch {
        if prior {
            try ensure(renamex_np(src.path, dst.path, UInt32(RENAME_SWAP)) == 0, "Rückkehr fehlgeschlagen. Beide Bundles erhalten.")
        } else {
            try fm.moveItem(at: dst, to: src)
        }
        throw error
    }
    print("Installiert:", dst.path)
    if prior { print("Vorheriges Bundle bleibt erhalten:", src.path) }
}
do { try install() } catch {
    FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
    exit(1)
}
