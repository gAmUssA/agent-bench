#!/usr/bin/env python3
"""Greedy decode speed of one OpenAI-compatible server.

One fixed coding prompt, temperature 0, a streamed answer capped at --max-tokens.
One warmup run is discarded, then --runs timed runs. Tokens per second is the
server-reported completion token count divided by the time from the first
streamed content (or reasoning) token to the end, so prefill is excluded.

  decode-bench.py --base-url http://127.0.0.1:8000/v1 --model NAME [--api-key KEY] [--runs 5]

Prints one line per run and a final `SUMMARY min <x> median <y> max <z>` line.
Exits 1 with a message when the server cannot be reached or reports no usage.
"""
import argparse
import json
import os
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

PROMPT = ("Write a Python function that merges overlapping intervals in a list of (start, end) tuples, "
          "with a docstring and three assert-based tests. Output only code.")


def one_run(base_url, model, api_key, max_tokens, cache_off=False):
    body = {"model": model, "messages": [{"role": "user", "content": PROMPT}], "max_tokens": max_tokens,
            "temperature": 0, "stream": True, "stream_options": {"include_usage": True}}
    headers = {"Content-Type": "application/json"}
    if cache_off:
        headers["X-oMLX-Cache"] = "off"
    req = urllib.request.Request(base_url.rstrip("/") + "/chat/completions", json.dumps(body).encode(), headers)
    if api_key:
        req.add_unredirected_header("Authorization", "Bearer " + api_key)
    first = None
    usage = {}
    start = time.monotonic()
    with urllib.request.urlopen(req, timeout=900) as resp:
        for raw in resp:
            line = raw.decode().strip()
            if not line.startswith("data: ") or line.endswith("[DONE]"):
                continue
            chunk = json.loads(line[6:])
            if "error" in chunk:
                raise ValueError("server returned a stream error")
            if chunk.get("usage"):
                usage = chunk["usage"]
            choices = chunk.get("choices") or []
            if choices and first is None:
                delta = choices[0].get("delta", {})
                if delta.get("content") or delta.get("reasoning_content") or delta.get("reasoning"):
                    first = time.monotonic()
    end = time.monotonic()
    tokens = usage.get("completion_tokens")
    if first is None or not isinstance(tokens, int) or tokens <= 0:
        raise ValueError("the server streamed no tokens or no usage count")
    metrics = {
        "client_ttft_s": round(first - start, 4),
        "ttft_s": usage.get("time_to_first_token"),
        "visible_ttft_s": usage.get("time_to_first_visible_token"),
        "prefill_tps": usage.get("prompt_tokens_per_second"),
        "prompt_tokens": usage.get("prompt_tokens"),
        "cached_tokens": (usage.get("prompt_tokens_details") or {}).get("cached_tokens"),
        "reasoning_tokens": (usage.get("completion_tokens_details") or {}).get("reasoning_tokens"),
        "load_s": usage.get("model_load_duration"),
    }
    if cache_off and metrics["cached_tokens"] != 0:
        raise ValueError("cache bypass unconfirmed: expected zero cached tokens")
    fields = " ".join(f"{k}={v if isinstance(v, (float, int)) else 'unknown'}" for k, v in metrics.items())
    return tokens / (end - first), tokens, fields


def log_omlx_settings(base_url, model):
    helper = Path(__file__).with_name("omlx.sh")
    env = dict(os.environ, OMLX_PORT=str(urlsplit(base_url).port or 80))

    def read(*args):
        result = subprocess.run(["bash", str(helper), *args], check=False, env=env, capture_output=True, text=True)
        if result.returncode:
            print(f"decode-bench: oMLX {args[0]} unavailable", file=sys.stderr)
            return "unknown"
        return result.stdout.strip()

    print(f"oMLX {read('version')} model={model} saved {read('settings', model)}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base-url", required=True)
    ap.add_argument("--model", required=True)
    ap.add_argument("--api-key", default="")
    ap.add_argument("--runs", type=int, default=5)
    ap.add_argument("--max-tokens", type=int, default=400)
    ap.add_argument("--omlx", action="store_true", help="use OMLX_API_KEY on loopback")
    ap.add_argument("--cache-off", action="store_true", help="bypass oMLX prefix cache reads and writes")
    args = ap.parse_args()
    if args.runs < 1 or args.max_tokens < 1:
        ap.error("--runs and --max-tokens must be positive")
    if args.cache_off and not args.omlx:
        ap.error("--cache-off requires --omlx")
    if args.omlx:
        target = urlsplit(args.base_url)
        if target.scheme != "http" or target.hostname not in ("127.0.0.1", "localhost") or target.username is not None:
            ap.error("--omlx requires a loopback server")
        args.api_key = args.api_key or os.getenv("OMLX_API_KEY", "")
        log_omlx_settings(args.base_url, args.model)
        print("prefix_cache=" + ("off" if args.cache_off else "default"))
    elif not args.api_key and urlsplit(args.base_url).hostname in ("127.0.0.1", "localhost", "::1"):
        args.api_key = os.getenv("DECODE_API_KEY", "")
    if "\r" in args.api_key or "\n" in args.api_key:
        ap.error("invalid API key")
    request = (args.base_url, args.model, args.api_key, args.max_tokens, args.cache_off)
    try:
        _, _, warmup = one_run(*request)
        print(f"warmup {warmup}", flush=True)
        rates = []
        for i in range(args.runs):
            rate, tokens, fields = one_run(*request)
            rates.append(rate)
            print(f"run {i} decode {rate:.1f} t/s {fields} tokens {tokens}", flush=True)
    except urllib.error.HTTPError as err:
        hint = "check OMLX_API_KEY" if args.omlx and err.code in (401, 403) else "check server and model"
        print(f"decode-bench: HTTP {err.code}, {hint}", file=sys.stderr)
        return 1
    except (urllib.error.URLError, OSError, ValueError) as err:
        print(f"decode-bench: {args.base_url} failed: {err}. Start the server and check --base-url and --model.",
              file=sys.stderr)
        return 1
    print(f"SUMMARY min {min(rates):.1f} median {statistics.median(rates):.1f} max {max(rates):.1f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
