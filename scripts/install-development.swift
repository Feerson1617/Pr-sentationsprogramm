// Install the prepared bundle at its stable checkout path and publish a Finder alias.
import Foundation
import AppKit
import Darwin
let fm=FileManager.default, args=CommandLine.arguments
let src=URL(fileURLWithPath:args[1],isDirectory:true), dst=URL(fileURLWithPath:args[2],isDirectory:true)
let alias=URL(fileURLWithPath:args[3]), tmp=alias.deletingLastPathComponent().appendingPathComponent(".Folio-"+UUID().uuidString)
func ensure(_ ok:Bool,_ message:String)throws {if !ok{throw NSError(domain:"Folio",code:1,userInfo:[NSLocalizedDescriptionKey:message])}}
func install() throws {
    try ensure(Bundle(url:src)?.bundleIdentifier=="de.folio.unterricht","Unerwartetes Quellbundle")
    try ensure(!NSRunningApplication.runningApplications(withBundleIdentifier:"de.folio.unterricht").contains(where:{$0.bundleURL?.standardizedFileURL.path==dst.standardizedFileURL.path}),"Bitte die laufende Entwicklungsfassung vor dem Austausch normal schließen. Die Bibliothek bleibt erhalten.")
    let prior=fm.fileExists(atPath:dst.path)
    if prior {try ensure(Bundle(url:dst)?.bundleIdentifier=="de.folio.unterricht","Vorhandenes Ziel ist keine Folio.app")}
    if fm.fileExists(atPath:alias.path) {
        try ensure((try alias.resourceValues(forKeys:[.isAliasFileKey])).isAliasFile == true,"Der Aliasname ist bereits belegt.")
        let old = try? URL(resolvingAliasFileAt: alias, options: [.withoutUI, .withoutMounting])
        let bookmark = try URL.bookmarkData(withContentsOf: alias)
        let original = NSURL.resourceValues(forKeys: [.pathKey], fromBookmarkData: bookmark)?[.pathKey] as? String
        // Finder tracks a moved bundle, including moves to Trash. When the fixed
        // destination is empty, repair only a bookmark originally created for it.
        try ensure(old?.standardizedFileURL.path == dst.standardizedFileURL.path ||
                   (!prior && original == dst.standardizedFileURL.path),
                   "Der vorhandene Alias verweist auf ein anderes Ziel.")
    } else if (try? fm.destinationOfSymbolicLink(atPath:alias.path)) != nil {throw NSError(domain:"Aliasname belegt",code:1)}
    try fm.createDirectory(at:dst.deletingLastPathComponent(),withIntermediateDirectories:true)
    if prior {try ensure(renamex_np(src.path,dst.path,UInt32(RENAME_SWAP))==0,"Bundle-Austausch fehlgeschlagen (errno "+String(errno)+")")}
    else {try fm.moveItem(at:src,to:dst)}
    defer {try? fm.removeItem(at:tmp)}
    do {
        let data=try dst.bookmarkData(options:.suitableForBookmarkFile,includingResourceValuesForKeys:nil,relativeTo:nil)
        try URL.writeBookmarkData(data,to:tmp)
        try ensure(try URL(resolvingAliasFileAt:tmp,options:[.withoutUI,.withoutMounting]).standardizedFileURL.path==dst.standardizedFileURL.path,"Finder-Alias lässt sich nicht auflösen.")
        try ensure(rename(tmp.path,alias.path)==0,"Desktop-Alias konnte nicht bereitgestellt werden.")
    } catch {
        if prior {try ensure(renamex_np(src.path,dst.path,UInt32(RENAME_SWAP))==0,"Rückkehr zur vorherigen App fehlgeschlagen. Beide Bundles erhalten.")}
        else {try fm.moveItem(at:dst,to:src)}
        throw error
    }
    print("Feste App",dst.path,"\nFinder-Alias",alias.path)
}
do { try install() } catch { FileHandle.standardError.write(Data((error.localizedDescription+"\n").utf8));exit(1) }
