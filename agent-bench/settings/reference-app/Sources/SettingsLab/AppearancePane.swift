import SwiftUI

struct Accent {
  let name: String
  let color: Color

  static let all: [Accent] = [
    Accent(name: "Multicolor", color: .blue), Accent(name: "Blue", color: .blue),
    Accent(name: "Purple", color: .purple), Accent(name: "Pink", color: .pink),
    Accent(name: "Red", color: .red), Accent(name: "Orange", color: .orange),
    Accent(name: "Yellow", color: .yellow), Accent(name: "Green", color: .green),
    Accent(name: "Graphite", color: .gray),
  ]
}

struct AppearancePane: View {
  @Binding var settings: Preferences

  var body: some View {
    Section {
      HStack(alignment: .top) {
        Text("Appearance").padding(.top, 4)
        Spacer()
        ForEach(Theme.allCases, id: \.self) { theme in
          Button {
            settings.theme = theme
          } label: {
            VStack(spacing: 7) {
              PreviewTile(theme: theme)
                .frame(width: 84, height: 54)
                .clipShape(.rect(cornerRadius: 7))
                .overlay {
                  if settings.theme == theme {
                    RoundedRectangle(cornerRadius: 9)
                      .stroke(Accent.all[settings.accent].color, lineWidth: 3)
                      .padding(-2)
                  }
                }
              Text(theme.rawValue).font(.callout)
            }
            .padding(.horizontal, 5)
          }
          .buttonStyle(.plain)
          .accessibilityLabel(theme.rawValue)
          .accessibilityIdentifier("theme." + theme.rawValue.lowercased())
          .accessibilityAddTraits(settings.theme == theme ? .isSelected : [])
        }
      }
      .padding(.vertical, 6)
      LabeledContent("Accent color") {
        HStack(spacing: 8) {
          ForEach(Accent.all.indices, id: \.self) { index in
            let accent = Accent.all[index]
            Button {
              settings.accent = index
            } label: {
              Circle().fill(accent.color)
                .overlay {
                  if index == 0 {
                    Circle().fill(
                      AngularGradient(
                        colors: [.pink, .red, .orange, .yellow, .green, .blue, .purple, .pink],
                        center: .center))
                  }
                  if settings.accent == index {
                    Circle().stroke(.black.opacity(0.3), lineWidth: 1)
                    Circle().fill(.white).padding(6)
                  }
                }
                .frame(width: 18, height: 18)
            }
            .buttonStyle(.plain).help(accent.name).accessibilityLabel(accent.name)
            .accessibilityAddTraits(settings.accent == index ? .isSelected : [])
          }
        }
      }
      Picker("Highlight color", selection: $settings.highlight) {
        Text("Automatic").tag("Automatic")
        ForEach(Accent.all.dropFirst(), id: \.name) { item in
          Text(item.name).tag(item.name)
        }
      }
      Picker("Sidebar icon size", selection: $settings.sidebarSize) {
        ForEach(["Small", "Medium", "Large"], id: \.self) { Text($0) }
      }
      Toggle("Allow wallpaper tinting in windows", isOn: $settings.wallpaperTint)
        .toggleStyle(.switch)
    }
    Section {
      RadioOptions(
        "Show scroll bars", value: $settings.scroll,
        options: [
          "Automatically based on mouse or trackpad", "When scrolling", "Always",
        ])
    }
    Section {
      RadioOptions(
        "Click in the scroll bar to", value: $settings.scrollClick,
        options: [
          "Jump to the next page", "Jump to the spot that’s clicked",
        ])
    }
  }
}

private struct RadioOptions: View {
  let title: String
  @Binding var value: String
  let options: [String]

  init(_ title: String, value: Binding<String>, options: [String]) {
    self.title = title
    self._value = value
    self.options = options
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 9) {
      Text(title).fontWeight(.medium)
      ForEach(options, id: \.self) { option in
        Button {
          value = option
        } label: {
          HStack(spacing: 6) {
            Image(systemName: value == option ? "largecircle.fill.circle" : "circle")
              .foregroundStyle(value == option ? AnyShapeStyle(.tint) : AnyShapeStyle(.secondary))
            Text(option)
          }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(option)
        .accessibilityAddTraits(value == option ? .isSelected : [])
      }
    }.padding(.vertical, 3)
  }
}

private struct PreviewTile: View {
  let theme: Theme

  var body: some View {
    ZStack {
      desktop(dark: theme == .dark)
      if theme == .auto {
        desktop(dark: true).mask {
          HStack(spacing: 0) {
            Color.clear
            Color.black
          }
        }
      }
    }
    .accessibilityHidden(true)
  }

  private func desktop(dark: Bool) -> some View {
    ZStack {
      LinearGradient(
        colors: dark ? [.indigo, .black] : [.cyan, .blue], startPoint: .topLeading,
        endPoint: .bottomTrailing)
      Ellipse().fill(.purple.opacity(0.8)).frame(width: 110, height: 38).rotationEffect(
        .degrees(-22)
      ).offset(x: 18, y: 18)
      Ellipse().fill(.pink.opacity(dark ? 0.5 : 0.9)).frame(width: 99, height: 34).rotationEffect(
        .degrees(19)
      ).offset(x: -18, y: 24)
      RoundedRectangle(cornerRadius: 4).fill(dark ? Color.black.opacity(0.65) : .white.opacity(0.7))
        .frame(width: 53, height: 34).offset(x: -8, y: -4)
      HStack(spacing: 0) {
        Color.gray.opacity(0.25).frame(width: 16)
        VStack(alignment: .leading, spacing: 3) {
          Capsule().fill(.blue).frame(width: 19, height: 4)
          ForEach(0..<2) { _ in Capsule().fill(.gray.opacity(0.45)).frame(width: 27, height: 2) }
        }
        .padding(6)
      }
      .frame(height: 34)
      .background(dark ? Color(white: 0.18) : .white, in: .rect(cornerRadius: 4))
      .clipShape(.rect(cornerRadius: 4))
      .shadow(color: .black.opacity(0.32), radius: 3, y: 1)
      .offset(x: 6, y: 4)
    }
  }
}
