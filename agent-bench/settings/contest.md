# System Settings in SwiftUI

This optional app contest runs alongside WeatherApp. The task ID is `settings`.
The default list of app contests stays unchanged. Only the text in `prompt.txt`
goes to the agent on the first attempt.

## Try the reference app

Use macOS 26 or later with [Xcode 26 or later](https://developer.apple.com/xcode/)
and Swift 6.2 or later. From the repository root run

```sh
swift run --package-path agent-bench/settings/reference-app SettingsLab
```

Settings Lab opens on Appearance. Try a different accent, search for volume,
or turn off Wi-Fi and check Network. All data is fictional. Quit with Command-Q
and reopen to reset the in-memory preferences. No system preferences are changed.

## Check a submission

The live check needs a logged-in desktop, GNU `timeout` from
[coreutils](https://www.gnu.org/software/coreutils/), and Accessibility and
Screen Recording access for the terminal. The app itself requires neither.
Only run trusted submissions on your Mac. Use an isolated test Mac for model
output because the gate builds and runs submitted code.

```sh
swift test --package-path agent-bench/settings/reference-app
agent-bench/settings/gate.sh agent-bench/settings/reference-app bench-out/settings-check
```

Pass the project root and an output directory to the gate. It launches the
release executable, addresses its own process through macOS Accessibility and
quits that process on exit. A nonzero exit indicates a setup or check failure.
Run again with a fresh output directory to keep the earlier evidence.

| Check | Evidence |
|---|---|
| Appearance buttons and window size | Light, dark and automatic modes sampled from the actual window in `gate.png`, `dark.png` and `compact.png` at 800 × 620 for the last capture |
| Navigation | Eight required sidebar controls, separate Wi-Fi and Bluetooth switches, state retained after returning |
| Search | “volume” keeps Sound and filters out Wi-Fi, then clearing restores the sidebar |
| Sound | Slider adjustment survives a round trip to Bluetooth, with `sound.png` for inspection |

Review spacing, icon fidelity, secondary panes, accent color and back/forward
behavior manually. The automatic check measures specific interactions and
contrast between themes. It does not assign a visual similarity score.

## Run a contest

With pi configured for the local model, a fresh run through the existing
[app runner](../weather/run.sh) uses the following command from the repo root.

```sh
TASK_DIR="$PWD/agent-bench/settings" WEATHER_ROOT="$PWD/bench-out/settings" \
  bash agent-bench/weather/run.sh inkling-1 omlx Inkling-2-Mini-oQ4e-mtp
```

Use a fresh run name for each trial. Reusing a name resumes its session. The
runner saves the project, logs, screenshots and `out/result.json`. For a
managed suite, include `settings` in the space-separated `TASKS` list.
