import AppKit
import ApplicationServices

struct Failure: Error {
  let message: String
  init(_ message: String) { self.message = message }
}

func attribute<T>(_ element: AXUIElement, _ name: String) -> T? {
  var result: CFTypeRef?
  guard AXUIElementCopyAttributeValue(element, name as CFString, &result) == .success else {
    return nil
  }
  return result as? T
}

struct WindowProbe {
  let pid: pid_t
  let app: AXUIElement
  let output: URL

  func find(_ id: String, in element: AXUIElement, depth: Int = 0) -> AXUIElement? {
    guard depth < 32 else { return nil }
    let identifier: String? = attribute(element, kAXIdentifierAttribute)
    if identifier == id { return element }
    let children: [AXUIElement] = attribute(element, kAXChildrenAttribute) ?? []
    for child in children {
      if let match = find(id, in: child, depth: depth + 1) { return match }
    }
    return nil
  }

  func control(_ id: String) -> AXUIElement? {
    let windows: [AXUIElement] = attribute(app, kAXWindowsAttribute) ?? []
    guard let first = windows.first else { return nil }
    return find(id, in: first)
  }

  func wait(_ failure: String, until ready: () throws -> Bool) throws {
    let limit = ContinuousClock.now + .seconds(6)
    while try !ready() {
      guard ContinuousClock.now < limit else { throw Failure(failure) }
      Thread.sleep(forTimeInterval: 0.1)
    }
  }

  func require(_ id: String) throws -> AXUIElement {
    guard let item = control(id) else { throw Failure("Missing control \(id)") }
    return item
  }

  func press(_ id: String) throws {
    let element = try require(id)
    guard AXUIElementPerformAction(element, kAXPressAction as CFString) == .success else {
      throw Failure("Cannot press \(id)")
    }
  }

  func value(_ id: String) -> Double? {
    guard let item = control(id) else { return nil }
    let number: NSNumber? = attribute(item, kAXValueAttribute)
    return number?.doubleValue
  }

  func search(_ text: String) throws {
    let field = try require("search")
    guard
      AXUIElementSetAttributeValue(field, kAXFocusedAttribute as CFString, kCFBooleanTrue)
        == .success
    else { throw Failure("Search field must accept focus") }
    let previous: String = attribute(field, kAXValueAttribute) ?? ""
    var range = CFRange(location: 0, length: previous.utf16.count)
    guard let selection = AXValueCreate(.cfRange, &range),
      AXUIElementSetAttributeValue(field, kAXSelectedTextRangeAttribute as CFString, selection)
        == .success,
      AXUIElementSetAttributeValue(field, kAXSelectedTextAttribute as CFString, text as CFString)
        == .success
    else { throw Failure("Search field must accept edits") }
  }

  func capture(_ name: String) throws {
    let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    let windows = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] ?? []
    guard
      let window = windows.first(where: {
        $0[kCGWindowOwnerPID as String] as? Int32 == pid
          && $0[kCGWindowLayer as String] as? Int == 0
      }), let id = window[kCGWindowNumber as String] as? Int,
      let bounds = window[kCGWindowBounds as String] as? [String: Double],
      (bounds["Width"] ?? 0) >= 640, (bounds["Height"] ?? 0) >= 450
    else {
      throw Failure("Expected a visible SettingsLab window of at least 640 × 450 points")
    }
    let destination = output.appendingPathComponent(name + ".png")
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    process.arguments = ["-xo", "-l", String(id), destination.path]
    try process.run()
    process.waitUntilExit()
    guard process.terminationStatus == 0, NSImage(contentsOf: destination) != nil else {
      throw Failure("Could not capture SettingsLab")
    }
  }

  func resize() throws {
    let windows: [AXUIElement] = attribute(app, kAXWindowsAttribute) ?? []
    var size = CGSize(width: 800, height: 620)
    guard let window = windows.first, let target = AXValueCreate(.cgSize, &size),
      AXUIElementSetAttributeValue(window, kAXSizeAttribute as CFString, target) == .success
    else {
      throw Failure("Expected a resizable window")
    }
    try wait("Window must fit at 800 by 620 points") {
      var actual = CGSize.zero
      guard let value: AXValue = attribute(window, kAXSizeAttribute) else { return false }
      return AXValueGetValue(value, .cgSize, &actual) && actual == size
    }
  }

  func moveSlider() throws -> Double {
    let slider = try require("volume")
    guard let initial = value("volume"),
      let maximum: NSNumber = attribute(slider, kAXMaxValueAttribute)
    else {
      throw Failure("Expected a volume slider with a range")
    }
    let action = initial >= maximum.doubleValue ? kAXDecrementAction : kAXIncrementAction
    guard AXUIElementPerformAction(slider, action as CFString) == .success else {
      throw Failure("Cannot adjust output volume")
    }
    try wait("Volume did not change") { value("volume").map { $0 != initial } == true }
    guard let updated = value("volume") else { throw Failure("Missing volume after adjustment") }
    return updated
  }

  @MainActor func run() throws {
    try wait("Launch a window showing Appearance") { control("theme.light") != nil }
    AXUIElementSetAttributeValue(app, kAXFrontmostAttribute as CFString, kCFBooleanTrue)
    for id in [
      "search", "theme.auto", "theme.dark", "nav.wifi", "nav.bluetooth", "nav.network",
      "nav.general", "nav.appearance", "nav.displays", "nav.sound", "nav.notifications",
    ] {
      _ = try require(id)
    }
    try press("theme.light")
    try checkTheme("gate", light: true)
    try press("theme.dark")
    try checkTheme("dark", light: false)
    try press("theme.auto")
    try resize()
    try checkTheme(
      "compact",
      light: NSApplication.shared.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .aqua)
    try press("nav.wifi")
    try wait("Wi-Fi should start enabled") { value("toggle.wifi") == 1 }
    try press("toggle.wifi")
    try wait("Wi-Fi did not switch off") { value("toggle.wifi") == 0 }
    try press("nav.bluetooth")
    try wait("Bluetooth should still be on") { value("toggle.bluetooth") == 1 }
    try press("toggle.bluetooth")
    try wait("Bluetooth did not switch off") { value("toggle.bluetooth") == 0 }
    try press("nav.wifi")
    try wait("Wi-Fi lost its state") { value("toggle.wifi") == 0 }
    try search("volume")
    try wait("Search for volume should isolate Sound") {
      control("nav.sound") != nil && control("nav.wifi") == nil
    }
    try search("")
    try wait("Clear search to restore the sidebar") { control("nav.bluetooth") != nil }
    try press("nav.sound")
    try wait("Sound needs an output volume slider") { value("volume") != nil }
    let volume = try moveSlider()
    try capture("sound")
    try press("nav.bluetooth")
    try wait("Bluetooth lost its state") { value("toggle.bluetooth") == 0 }
    try press("nav.sound")
    try wait("Volume lost its state") { value("volume") == volume }
    print("gate passed: resize, themes, navigation, toggle state, search and volume")
  }

  func checkTheme(_ name: String, light: Bool) throws {
    try wait("Appearance did not switch to \(light ? "light" : "dark") mode") {
      try capture(name)
      let path = output.appendingPathComponent(name + ".png")
      guard let bitmap = NSBitmapImageRep(data: try Data(contentsOf: path)) else {
        throw Failure("Unreadable screenshot")
      }
      var samples: [CGFloat] = []
      for x in 4...9 {
        for y in 1...9 {
          if let color = bitmap.colorAt(
            x: x * bitmap.pixelsWide / 10, y: y * bitmap.pixelsHigh / 10)?
            .usingColorSpace(.deviceGray)
          {
            samples.append(color.whiteComponent)
          }
        }
      }
      guard samples.count > 30 else { throw Failure("Could not measure appearance") }
      let middle = samples.sorted()[samples.count / 2]
      return light ? middle > 0.75 : middle < 0.4
    }
  }
}

@main
struct Probe {
  static func main() {
    do {
      guard AXIsProcessTrusted(), CGPreflightScreenCaptureAccess() else {
        throw Failure("Runner requires Accessibility and Screen Recording permissions")
      }
      if CommandLine.arguments.dropFirst() == ["--permissions"] { return }
      guard CommandLine.arguments.count == 3, let pid = Int32(CommandLine.arguments[1]), pid > 0
      else {
        throw Failure("Expected SettingsLab PID and output directory")
      }
      try WindowProbe(
        pid: pid, app: AXUIElementCreateApplication(pid),
        output: URL(fileURLWithPath: CommandLine.arguments[2])
      ).run()
    } catch let failure as Failure {
      FileHandle.standardError.write(Data((failure.message + "\n").utf8))
      exit(1)
    } catch {
      FileHandle.standardError.write(Data((error.localizedDescription + "\n").utf8))
      exit(1)
    }
  }
}
