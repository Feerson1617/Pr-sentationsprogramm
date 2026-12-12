// Keeps the original macOS pasteboard items in process memory during the automated paste test.
import AppKit
import Foundation
let board = NSPasteboard.general
let saved = (board.pasteboardItems ?? []).map { old in
    let copy = NSPasteboardItem()
    for type in old.types {
        if let data = old.data(forType: type) { copy.setData(data, forType: type) }
    }
    return copy
}
print("ready")
fflush(stdout)
_ = readLine()
if let value = board.string(forType: .string), value == "absichtlich anderer Klartext" || value.hasPrefix("\"Süß\r\nsauer\"\t") {
    board.clearContents()
    if !saved.isEmpty { board.writeObjects(saved) }
}
