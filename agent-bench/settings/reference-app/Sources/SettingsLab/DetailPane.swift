import SwiftUI

struct DetailPane: View {
  let pane: Pane
  @Binding var settings: Preferences
  var open: (Pane) -> Void

  var body: some View {
    switch pane {
    case .wifi:
      Section {
        Toggle("Wi-Fi", isOn: $settings.wifi).accessibilityIdentifier("toggle.wifi")
      }
      if settings.wifi {
        Section("Known Networks") {
          ForEach(["Studio Wi-Fi", "North Loft", "Guest"], id: \.self) { name in
            HStack {
              Label(name, systemImage: "wifi")
              Spacer()
              if settings.network == name {
                Label("Connected", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
              } else {
                Button("Connect") { settings.network = name }
              }
            }
          }
        }
      }
    case .bluetooth:
      Toggle("Bluetooth", isOn: $settings.bluetooth).accessibilityIdentifier("toggle.bluetooth")
      if settings.bluetooth {
        Section("My Devices") {
          HStack {
            Label("Studio Headphones", systemImage: "headphones")
            Spacer()
            Button(settings.headphones ? "Disconnect" : "Connect") { settings.headphones.toggle() }
          }
        }
      }
    case .network:
      Section {
        Button {
          open(.wifi)
        } label: {
          HStack {
            Label("Wi-Fi", systemImage: "wifi")
            Spacer()
            Text(settings.wifi ? settings.network : "Off").foregroundStyle(.secondary)
            Image(systemName: "chevron.right")
          }
        }.buttonStyle(.plain)
        LabeledContent("Ethernet", value: "Not Connected")
      }
      Toggle("Firewall", isOn: $settings.firewall)
    case .general:
      Section("About") {
        LabeledContent("Name", value: "Alex’s Mac Studio")
        LabeledContent("Chip", value: "Apple M5 Max")
        LabeledContent("Memory", value: "64 GB")
        LabeledContent("System", value: "Settings Lab · Demo")
      }
      Section("Software Update") {
        Toggle("Automatic Updates", isOn: $settings.automaticUpdates)
      }
    case .accessibility:
      Section("Display") {
        Toggle("Reduce motion", isOn: $settings.motion)
        Toggle("Increase contrast", isOn: $settings.contrast)
        Toggle("Reduce transparency", isOn: $settings.transparency)
      }
    case .displays:
      Section("Studio Display") {
        Slider(value: $settings.brightness, in: 0...100) { Text("Brightness") }
        Toggle("Night Shift", isOn: $settings.nightShift)
      }
    case .sound:
      Section("Sound Effects") {
        Toggle("Play user interface sound effects", isOn: $settings.alerts)
      }
      Section("Output") {
        Picker("Output device", selection: $settings.output) {
          Text("Studio Display").tag("Studio Display")
          Text("Mac Studio Speakers").tag("Mac Studio Speakers")
        }
        Slider(value: $settings.volume, in: 0...100, step: 1) {
          Text("Output volume")
        }.accessibilityIdentifier("volume").disabled(settings.muted)
        Toggle("Mute", isOn: $settings.muted)
      }
    case .notifications:
      Picker("Show previews", selection: $settings.preview) {
        ForEach(["Always", "When Unlocked", "Never"], id: \.self) { Text($0) }
      }
      Section("Application Notifications") {
        Toggle("Messages", isOn: $settings.messages)
        Toggle("Calendar", isOn: $settings.calendar)
      }
    case .focus:
      Toggle("Do Not Disturb", isOn: $settings.focus)
      Toggle("Share across devices", isOn: $settings.share)
    case .keyboard:
      Slider(value: $settings.repeatSpeed, in: 0...10, step: 1) { Text("Key repeat rate") }
      Toggle("Dictation", isOn: $settings.dictation)
    case .mouse:
      Slider(value: $settings.tracking, in: 0...10, step: 1) { Text("Tracking speed") }
      Toggle("Natural scrolling", isOn: $settings.natural)
    case .appearance:
      EmptyView()
    }
  }
}
