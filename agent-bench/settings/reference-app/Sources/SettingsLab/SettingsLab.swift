import SwiftUI

@main
struct SettingsLab: App {
  init() { NSApplication.shared.setActivationPolicy(.regular) }

  var body: some Scene {
    Window("Settings Lab", id: "settings-lab") {
      SettingsView().onAppear {
        NSApp.activate()
      }
    }
    .defaultSize(width: 862, height: 670)
    .windowResizability(.contentMinSize)
    .restorationBehavior(.disabled)
  }
}

struct SettingsView: View {
  @State private var preferences = Preferences()
  @State private var history = History()
  @State private var query = ""
  @FocusState private var searching: Bool

  var body: some View {
    NavigationSplitView {
      VStack(spacing: 0) {
        HStack(spacing: 6) {
          Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
          TextField("Search", text: $query)
            .accessibilityIdentifier("search")
            .textFieldStyle(.plain)
            .focused($searching)
            .onSubmit {
              if let first = Pane.matches(query).first { open(first) }
            }
            .onExitCommand {
              query = ""
              searching = false
            }
          if !query.isEmpty {
            Button("Clear", systemImage: "xmark.circle.fill") { query = "" }
              .labelStyle(.iconOnly).buttonStyle(.plain)
          }
        }
        .padding(.horizontal, 10).frame(height: 30)
        .background(.quaternary.opacity(0.6), in: Capsule())
        .padding(.horizontal, 12).padding(.vertical, 7)
        sidebar
      }
      .frame(minWidth: 214)
      .navigationSplitViewColumnWidth(min: 214, ideal: 240, max: 290)
      .toolbar(removing: .sidebarToggle)
    } detail: {
      Form {
        if history.current == .appearance {
          AppearancePane(settings: $preferences)
        } else {
          DetailPane(pane: history.current, settings: $preferences, open: open)
        }
      }
      .formStyle(.grouped)
      .navigationTitle(history.current.rawValue)
      .toolbar {
        ToolbarItemGroup(placement: .navigation) {
          Button("Back", systemImage: "chevron.left") {
            query = ""
            history.previous()
          }.disabled(history.back.isEmpty).keyboardShortcut("[")
          Button("Forward", systemImage: "chevron.right") {
            query = ""
            history.next()
          }.disabled(history.forward.isEmpty).keyboardShortcut("]")
        }
      }
    }
    .frame(minWidth: 780, minHeight: 540)
    .onChange(of: preferences.theme) {
      NSApp.appearance = preferences.theme.scheme.flatMap {
        NSAppearance(named: $0 == .dark ? .darkAqua : .aqua)
      }
    }
    .tint(Accent.all[preferences.accent].color)
    .background {
      Button("Find") { searching = true }.keyboardShortcut("f").hidden()
    }
  }

  private func open(_ pane: Pane) {
    query = ""
    searching = false
    history.open(pane)
  }

  private var sidebar: some View {
    let matches = Pane.matches(query)
    return ScrollView {
      VStack(spacing: 1) {
        if query.isEmpty {
          HStack(spacing: 10) {
            Text("AM").font(.title3.weight(.medium)).foregroundStyle(.white)
              .frame(width: 42, height: 42).background(.gray.gradient, in: Circle())
            VStack(alignment: .leading, spacing: 2) {
              Text("Alex Morgan").font(.headline)
              Text("Demo Account").font(.caption).foregroundStyle(.secondary)
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 5).padding(
            .vertical, 4)
        }
        ForEach(matches) { pane in
          if query.isEmpty && [.wifi, .general, .notifications, .keyboard].contains(pane) {
            Color.clear.frame(height: 12)
          }
          let selected = history.current == pane
          Button {
            open(pane)
          } label: {
            HStack(spacing: 8) {
              let size: CGFloat =
                preferences.sidebarSize == "Small"
                ? 18 : (preferences.sidebarSize == "Large" ? 25 : 21)
              Image(systemName: pane.icon.0)
                .font(.system(size: size * 0.62, weight: .medium))
                .foregroundStyle(.white).frame(width: size, height: size)
                .background(pane.icon.1.gradient, in: RoundedRectangle(cornerRadius: size * 0.24))
              Text(pane.rawValue)
              Spacer()
            }
            .padding(.horizontal, 6).padding(.vertical, 4)
            .foregroundStyle(selected ? Color.white : Color.primary)
            .background(
              selected ? Accent.all[preferences.accent].color : .clear,
              in: RoundedRectangle(cornerRadius: 8)
            )
            .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          .accessibilityIdentifier("nav." + pane.identifier)
          .accessibilityAddTraits(selected ? .isSelected : [])

        }
        if matches.isEmpty { Text("No Results").foregroundStyle(.secondary) }
      }.padding(.horizontal, 12).padding(.bottom, 12)
    }
  }
}
