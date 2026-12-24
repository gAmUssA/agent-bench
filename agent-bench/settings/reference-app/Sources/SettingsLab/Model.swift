import SwiftUI

enum Pane: String, CaseIterable, Identifiable {
  case wifi = "Wi-Fi"
  case bluetooth = "Bluetooth"
  case network = "Network"
  case general = "General"
  case appearance = "Appearance"
  case accessibility = "Accessibility"
  case displays = "Displays"
  case sound = "Sound"
  case notifications = "Notifications"
  case focus = "Focus"
  case keyboard = "Keyboard"
  case mouse = "Mouse"

  var id: Self { self }

  var icon: (String, Color) {
    switch self {
    case .wifi: ("wifi", .blue)
    case .bluetooth: ("antenna.radiowaves.left.and.right", .blue)
    case .network: ("network", .blue)
    case .general: ("gearshape", .gray)
    case .appearance: ("circle.lefthalf.filled", .black)
    case .accessibility: ("accessibility", .blue)
    case .displays: ("display", .indigo)
    case .sound: ("speaker.wave.3.fill", .pink)
    case .notifications: ("bell.badge.fill", .red)
    case .focus: ("moon.fill", .purple)
    case .keyboard: ("keyboard", .gray)
    case .mouse: ("computermouse.fill", .gray)
    }
  }

  var keywords: String {
    switch self {
    case .appearance: "light dark auto accent tint color sidebar scroll"
    case .sound: "volume output mute speaker alert"
    case .wifi: "wifi wi-fi wireless hotspot"
    case .bluetooth: "headphones devices"
    case .displays: "brightness night shift resolution"
    case .accessibility: "motion transparency contrast"
    case .network: "ethernet firewall"
    case .general: "about software update storage"
    case .notifications: "preview messages calendar"
    case .focus: "do not disturb"
    case .keyboard: "repeat dictation"
    case .mouse: "tracking natural scrolling"
    }
  }

  static func matches(_ query: String) -> [Pane] {
    let terms = query.lowercased().split(whereSeparator: { $0.isWhitespace })
    return allCases.filter { pane in
      let text = pane.rawValue.lowercased() + " " + pane.keywords
      return terms.allSatisfy { text.contains($0) }
    }
  }

  var identifier: String { self == .wifi ? "wifi" : rawValue.lowercased() }
}

enum Theme: String, CaseIterable {
  case light = "Light"
  case dark = "Dark"
  case auto = "Auto"
  var scheme: ColorScheme? {
    switch self {
    case .light: .light
    case .dark: .dark
    case .auto: nil
    }
  }
}

struct History {
  private(set) var current: Pane = .appearance
  private(set) var back: [Pane] = []
  private(set) var forward: [Pane] = []

  mutating func open(_ pane: Pane) {
    guard current != pane else { return }
    back.append(current)
    current = pane
    forward.removeAll()
  }

  mutating func previous() {
    guard let pane = back.popLast() else { return }
    forward.append(current)
    current = pane
  }

  mutating func next() {
    guard let pane = forward.popLast() else { return }
    back.append(current)
    current = pane
  }
}

struct Preferences {
  var theme = Theme.auto
  var accent = 0
  var highlight = "Automatic"
  var sidebarSize = "Medium"
  var scroll = "Automatically based on mouse or trackpad"
  var scrollClick = "Jump to the next page"
  var wallpaperTint = true
  var wifi = true
  var bluetooth = true
  var network = "Studio Wi-Fi"
  var headphones = true
  var firewall = false
  var volume = 64.0
  var muted = false
  var alerts = true
  var output = "Studio Display"
  var transparency = false
  var motion = false
  var contrast = false
  var brightness = 78.0
  var nightShift = false
  var preview = "When Unlocked"
  var messages = true
  var calendar = true
  var focus = false
  var share = true
  var repeatSpeed = 6.0
  var dictation = false
  var tracking = 5.0
  var natural = true
  var automaticUpdates = true
}
