// Install the verified build and replace its Finder alias on the same volume.
import Foundation
import AppKit
import Darwin

let fm = FileManager.default
let args = CommandLine.arguments

func ensure(_ ok: Bool, _ message: String) throws {
    if !ok {
        throw NSError(domain: "Folio-Aktualisierung", code: 1,
                      userInfo: [NSLocalizedDescriptionKey: message])
    }
}

func symlink(_ url: URL) -> Bool {
    (try? fm.destinationOfSymbolicLink(atPath: url.path)) != nil
}

func swap(_ from: URL, _ to: URL) -> Bool {
    renamex_np(from.path, to.path, UInt32(RENAME_SWAP)) == 0
}

func moveExclusive(_ from: URL, _ to: URL) -> Bool {
    renamex_np(from.path, to.path, UInt32(RENAME_EXCL)) == 0
}

func install() throws {
    try ensure(args.count == 7, "Quellbundle, Zielbundle, Alias, Bundle-ID, Commit und Rückfallordner erforderlich.")
    let src = URL(fileURLWithPath: args[1], isDirectory: true).standardizedFileURL
    let dst = URL(fileURLWithPath: args[2], isDirectory: true).standardizedFileURL
    let alias = URL(fileURLWithPath: args[3]).standardizedFileURL
    let id = args[4], commit = args[5]
    try ensure(id == "de.folio.unterricht" || id == "de.folio.unterricht.test", "Unbekannte Bundle-ID.")
    let variant = id.hasSuffix(".test") ? "test" : "release"
    let name = variant == "test" ? "FolioTest.app" : "Folio.app"
    try ensure(src.resolvingSymlinksInPath().path != dst.resolvingSymlinksInPath().path &&
               src.lastPathComponent == name && dst.lastPathComponent == name,
               "Falscher Bundle-Pfad.")
    try ensure(!symlink(src) && !symlink(dst), "Der Bundle-Pfad ist ein symbolischer Link.")
    let bundle = Bundle(url: src)
    try ensure(bundle?.bundleIdentifier == id &&
               bundle?.object(forInfoDictionaryKey: "FolioBuildVariant") as? String == variant &&
               commit.range(of: "^[0-9a-f]{40}$", options: .regularExpression) != nil &&
               bundle?.object(forInfoDictionaryKey: "FolioSourceCommit") as? String == commit,
               "Bundle-Variante oder Quellcommit stimmt nicht.")
    try ensure(!NSRunningApplication.runningApplications(withBundleIdentifier: id).contains(where: { !$0.isTerminated }),
               "Bitte die betreffende App zuerst regulär beenden.")

    let prior = fm.fileExists(atPath: dst.path)
    let backup: URL?
    if prior {
        try ensure(Bundle(url: dst)?.bundleIdentifier == id, "Vorhandenes Ziel gehört nicht zum gewählten Kanal.")
        try ensure(!args[6].isEmpty, "Der Rückfallordner fehlt.")
        let dir = URL(fileURLWithPath: args[6], isDirectory: true).standardizedFileURL
        let reserved = dir.appendingPathComponent(name, isDirectory: true)
        try ensure(!symlink(dir) && !symlink(reserved) && !fm.fileExists(atPath: reserved.path),
                   "Der Rückfallpfad ist belegt.")
        try ensure((try dir.resourceValues(forKeys: [.isDirectoryKey])).isDirectory == true,
                   "Der Rückfallordner ist ungültig.")
        backup = reserved
    } else {
        try ensure(args[6].isEmpty, "Das bisherige Bundle fehlt.")
        backup = nil
    }
    try ensure(!symlink(alias), "Desktop-Name ist bereits belegt.")
    let hadAlias = fm.fileExists(atPath: alias.path)
    if hadAlias {
        try ensure((try alias.resourceValues(forKeys: [.isAliasFileKey])).isAliasFile == true, "Desktop-Name ist bereits belegt.")
        let old = try URL(resolvingAliasFileAt: alias, options: [.withoutUI, .withoutMounting])
        try ensure(old.resolvingSymlinksInPath().path == dst.resolvingSymlinksInPath().path, "Desktop-Alias verweist auf ein anderes Ziel.")
    }

    try fm.createDirectory(at: dst.deletingLastPathComponent(), withIntermediateDirectories: true)
    let tmp = alias.deletingLastPathComponent().appendingPathComponent(".Folio-Update-" + UUID().uuidString)
    defer { try? fm.removeItem(at: tmp) }

    if prior {
        try ensure(swap(src, dst), "Bundle-Austausch fehlgeschlagen.")
    } else {
        try ensure(moveExclusive(src, dst), "Bundle konnte nicht bereitgestellt werden.")
    }
    var previous = src
    do {
        if let backup {
            try ensure(moveExclusive(src, backup), "Das bisherige Bundle konnte nicht im Rückfallordner abgelegt werden.")
            previous = backup
        }
        let data = try dst.bookmarkData(options: .suitableForBookmarkFile, includingResourceValuesForKeys: nil, relativeTo: nil)
        try URL.writeBookmarkData(data, to: tmp)
        let actual = try URL(resolvingAliasFileAt: tmp, options: [.withoutUI, .withoutMounting])
        try ensure(actual.resolvingSymlinksInPath().path == dst.resolvingSymlinksInPath().path, "Neuer Alias ist ungültig.")
        let published = hadAlias ? rename(tmp.path, alias.path) == 0 : moveExclusive(tmp, alias)
        try ensure(published, "Desktop-Alias konnte nicht aktualisiert werden.")
    } catch {
        if prior {
            try ensure(swap(previous, dst), "Rückkehr fehlgeschlagen. Beide Bundles sind unter folgenden Pfaden erhalten: " + dst.path + " und " + previous.path)
            if previous != src {
                try ensure(moveExclusive(previous, src), "Bisherige App wiederhergestellt. Das neue Bundle zur Diagnose liegt unter " + previous.path)
            }
        } else {
            try ensure(moveExclusive(dst, src), "Das neue Bundle zur Diagnose liegt unter " + dst.path)
        }
        throw error
    }
    print("Installiert:", dst.path)
    if let backup { print("Vorheriges Bundle bleibt erhalten:", backup.path) }
}

do { try install() } catch {
    FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
    exit(1)
}
