import Testing

@testable import SettingsLab

@Test func search() {
  #expect(Pane.matches("  ") == Pane.allCases)
  #expect(Pane.matches("WIFI") == [.wifi])
  #expect(Pane.matches("blueTOOTH") == [.bluetooth])
  #expect(Pane.matches("volume  alert") == [.sound])
  #expect(Pane.matches("no such pane").isEmpty)
}

@Test func history() {
  var history = History()
  history.previous()
  history.open(.appearance)
  #expect(history.back.isEmpty)
  history.open(.wifi)
  history.open(.sound)
  history.previous()
  #expect(history.current == .wifi)
  history.next()
  #expect(history.current == .sound)
  history.previous()
  history.open(.keyboard)
  history.next()
  #expect(history.current == .keyboard)
  #expect(history.forward.isEmpty)
  #expect(history.back == [.appearance, .wifi])
}

@Test func localModes() {
  #expect(Theme.auto.scheme == nil)
  #expect(Theme.light.scheme == .light)
  #expect(Theme.dark.scheme == .dark)
  #expect(Set(Pane.allCases.map(\.identifier)).count == Pane.allCases.count)
}
