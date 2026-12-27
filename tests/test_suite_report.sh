#!/usr/bin/env bash
set -euo pipefail

main() (
  local tmp report
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  export OMLX_CACHE=default HOME="$tmp" BENCH_ROOT="$tmp/samples"
  mkdir -p "$BENCH_ROOT"/{weather,suite-micro,suite-hard/ab}
  printf 'time\tend\tweather\tqwen4-oq4e\t24576\t32768\t42\t0.8.7\t1.6.0\tMTP=false DFlash=true\n' > "$BENCH_ROOT/weather/telemetry.tsv"
  printf 'time\tsetup\tmedian_tok_s\tmin\tmax\tswap_used_mb\tfree_pct\ntime\tqwen4-oq4e\t120\t110\t130\t26200\t44\n' > "$BENCH_ROOT/suite-micro/decode.tsv"
  printf 'run 0 decode 120 t/s client_ttft_s=0.125 cached_tokens=51 reasoning_tokens=12 tokens 400\n' > "$BENCH_ROOT/suite-micro/decode-qwen4-oq4e.log"
  report=$(python3 agent-bench/tools/suite-report.py)
  [[ $report == *"120 (110-130)"* && $report == *"MTP=false DFlash=true"* && $report == *"0.125"* ]]
  [[ $report == *"24.0"* && $report != *"12 of 12"* ]]
  python3 agent-bench/tools/suite-report.py --json "$tmp/data.json"
  jq -e '.setups[0].decode == [120,110,130]' "$tmp/data.json"
  rm "$BENCH_ROOT/weather/telemetry.tsv"
  mkdir -p "$BENCH_ROOT/weather/junie-blend-rep10/out" "$BENCH_ROOT/weather/junie-blend-rep2/out"
  printf '%s\n' '{"status":"passed","rounds":1,"seconds":90}' > "$BENCH_ROOT/weather/junie-blend-rep10/out/result.json"
  printf '%s\n' '{"status":"passed","rounds":1,"seconds":40}' > "$BENCH_ROOT/weather/junie-blend-rep2/out/result.json"
  python3 agent-bench/tools/suite-report.py >"$tmp/report"
  grep -q 'No contest swap samples' "$tmp/report"
  BENCH_ROOT="$BENCH_ROOT" python3 - << 'PY'
import importlib.util
spec = importlib.util.spec_from_file_location("suite_report", "agent-bench/tools/suite-report.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
text = mod.junie_section()
if "| weather | 10 | passed in 1 round(s) | 90 |" not in text:
    raise SystemExit("rep 10 was dropped or numbered from the last path character:\n" + text)
if "| weather | 2 | passed in 1 round(s) | 40 |" not in text:
    raise SystemExit("rep 2 missing:\n" + text)
PY
  echo 'PASS: isolated report, legacy TSV, high swap and missing telemetry'
)
main "$@"
