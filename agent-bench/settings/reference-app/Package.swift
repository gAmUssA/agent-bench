// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "SettingsLab",
  platforms: [.macOS(.v26)],
  targets: [
    .executableTarget(name: "SettingsLab"),
    .testTarget(name: "SettingsLabTests", dependencies: ["SettingsLab"]),
  ]
)
