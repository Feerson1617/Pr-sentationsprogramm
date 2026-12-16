import Foundation
import CryptoKit
import Darwin

// Coordinate only the short commit, after encoding and verifying the staged
// file. A file provider can thus delay or reject the write without data loss.
func digest(_ url: URL) throws -> String {
    guard try url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey]).isRegularFile == true,
          try url.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink != true
    else { throw CocoaError(.fileReadNoPermission) }
    let file = try FileHandle(forReadingFrom: url)
    defer { try? file.close() }
    var sha = SHA256()
    while let data = try file.read(upToCount: 1024 * 1024), !data.isEmpty { sha.update(data: data) }
    return sha.finalize().map { String(format: "%02x", $0) }.joined()
}

let args = CommandLine.arguments
guard args.count == 4 else { exit(1) }
let staged = URL(fileURLWithPath: args[1])
let target = URL(fileURLWithPath: args[2])
let expected = args[3]
let create = expected == "-"
var error: NSError?
var status: Int32 = 1
NSFileCoordinator().coordinate(writingItemAt: target, options: create ? [] : .forReplacing, error: &error) { url in
    guard url.standardizedFileURL == target.standardizedFileURL else { status = 2; return }
    if !create && (try? digest(url)) != expected { status = 2; return }
    let options = create ? RENAME_EXCL : RENAME_SWAP
    if renamex_np(staged.path, url.path, UInt32(options)) != 0 {
        if errno == EEXIST || errno == ENOENT { status = 2 }
        return
    }
    if !create && (try? digest(staged)) != expected {
        // A non-cooperating writer raced the coordinator. Keep both versions.
        status = renamex_np(staged.path, url.path, UInt32(RENAME_SWAP)) == 0 ? 2 : 3
        return
    }
    status = 0
}
exit(status)
