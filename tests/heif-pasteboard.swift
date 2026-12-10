import AppKit

let board = NSPasteboard.general
let saved = (board.pasteboardItems ?? []).map { old in
    let copy = NSPasteboardItem()
    for type in old.types {
        if let data = old.data(forType: type) { copy.setData(data, forType: type) }
    }
    return copy
}
let arguments = Array(CommandLine.arguments.dropFirst())
board.clearContents()
if arguments[0] == "files" {
    let urls = arguments.dropFirst().map { NSURL(fileURLWithPath: $0) }
    guard board.writeObjects(urls) else { exit(1) }
} else {
    let bytes = try Data(contentsOf: URL(fileURLWithPath: arguments[1]))
    guard board.setData(bytes, forType: .init("public.heic")) else { exit(1) }
}
let changeCount = board.changeCount
print("ready")
fflush(stdout)
_ = readLine()
if board.changeCount == changeCount {
    board.clearContents()
    if !saved.isEmpty { board.writeObjects(saved) }
}
