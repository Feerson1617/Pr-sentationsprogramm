import Foundation
import CoreGraphics
let p=Int(CommandLine.arguments[1])!
let entries=(CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]]) ?? []
let rows=entries.filter { ($0[kCGWindowOwnerPID as String] as? Int)==p }.map { w->[String:Any] in let b=w[kCGWindowBounds as String] as! [String:Any];return ["id":w[kCGWindowNumber as String]!,"layer":w[kCGWindowLayer as String]!,"bounds":b] }
print(String(data:try! JSONSerialization.data(withJSONObject:rows),encoding:.utf8)!)
