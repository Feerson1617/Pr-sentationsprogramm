// Run with the bundle path, PID of that running bundle and a private output directory.
import AppKit
import Foundation
let args = CommandLine.arguments
let url = URL(fileURLWithPath: args[1]).standardizedFileURL
guard let app = NSRunningApplication(processIdentifier: Int32(args[2])!),
      app.bundleURL?.resolvingSymlinksInPath() == url.resolvingSymlinksInPath(),
      let running = app.icon,
      let bundle = Bundle(url: url), let key = bundle.object(forInfoDictionaryKey:"CFBundleIconFile") as? String,
      let iconURL = bundle.resourceURL?.appendingPathComponent(key), let master = NSImage(contentsOf:iconURL)
else { fatalError("Laufende Folio.app oder Bundle-Icon fehlt") }
func save(_ icon: NSImage, _ name: String) throws {
    let dst = NSImage(size:NSSize(width:256,height:256))
    dst.lockFocus()
    NSGraphicsContext.current?.imageInterpolation = .high
    icon.draw(in:NSRect(x:0,y:0,width:256,height:256))
    dst.unlockFocus()
    let bytes = NSBitmapImageRep(data:dst.tiffRepresentation!)!.representation(using:.png,properties:[:])!
    try bytes.write(to:URL(fileURLWithPath:args[3]).appendingPathComponent(name + ".png"))
}
try save(master,"Icon-Bundle")
try save(NSWorkspace.shared.icon(forFile:url.path),"Icon-Finder")
try save(running,"Icon-Programm")
print("IconServices für Bundle und laufende Folio-Instanz ausgelesen. Bundle-ID", app.bundleIdentifier ?? "", "reguläre Dock-App",app.activationPolicy == .regular)
