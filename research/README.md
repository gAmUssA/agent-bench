# Local research assistant

Save notes, transcripts and web excerpts in a private library. Search them offline or ask Inkling for a brief with source IDs and quotes. OpenCode Go can plan searches from a public topic. It never needs a copy of your research library.

## Try it offline

From the repository root, use [uv](https://docs.astral.sh/uv/) 0.13 and an installed [Python](https://www.python.org/downloads/) 3.12 or newer with SQLite. The code uses the standard library. No model, web login or subscription is required for the demo.

```bash
uv run --no-project --no-python-downloads --python '>=3.12' python -B -m research demo
```

The demo imports two example notes about duplicate payments, finds both, and shows the terms linking them. It exits and deletes its temporary library. Run it again for a clean slate.

## Build a notebook

Use a dedicated local directory per project. This example uses a temporary directory so example notes stay separate from your real library. In a new shell you can set `book` to an existing private directory to reuse it.

```bash
book=$(mktemp -d)
research=(uv run --no-project --no-python-downloads --python '>=3.12' python -B -m research --library "$book")
"${research[@]}" add research/examples/*.md
"${research[@]}" find "consumer offset"
"${research[@]}" show 1
```

The first import assigns IDs 1 and 2. Repeating the import returns `added=false`. A changed file receives a new ID. Older snapshots remain readable by ID. Omit `--library` to keep a persistent archive under `~/.local/share/agent-bench/research`. Keep personal source files, archives and output outside Git.

* `add` reads explicit UTF-8 files with a .txt, .md, .vtt or .srt extension, up to 1 MB each. Export PDFs or recordings to text first.
* `find` searches the latest version of each source. It ranks overlapping 1,600-character windows by the count of distinct matching terms, with a bonus for title matches. It returns at most six matches with distinct text. This is a lexical search.
* `show` returns the full snapshot, its origin and up to three related sources that share at least two terms. These links suggest documents to read. Shared words alone cannot establish corroboration.

## Ask Inkling locally

Run [oMLX](https://github.com/jundot/omlx) with `Inkling-2-Mini-oQ4e-mtp` available through the local keyless proxy at `http://127.0.0.1:18000/v1`.

```bash
"${research[@]}" brief "How should the consumer recover a payment after a restart?"
```

Only the question and numbered passages go to the local completion endpoint. The client ignores HTTP proxy environment settings and refuses redirects. It sends no tools to the model. Each returned finding includes an ID and a quote that occurs in that passage. Check the claim against `show ID` before using it. An exact quote does not guarantee the inference is sound. Quotes or IDs the CLI cannot verify cause an error.

## Search the web

Only use **public topics** with `web` or `plan`. They can appear in shell history, process arguments, provider logs and OpenCode session data. Local questions also appear in shell history and the local server can log requests. Treat a brief as private when the library includes private notes.

With [Tavily CLI](https://github.com/tavily-ai/tavily-cli) 0.1.8, the default path makes one advanced search for up to ten results. The CLI uses its own login or a rate-limited anonymous allowance. Use `tvly login` for browser authentication. Check your plan before running searches.

```bash
"${research[@]}" web --public-topic "Apache Kafka consumer offsets site:kafka.apache.org"
"${research[@]}" find "consumer offsets"
```

The collector stores result excerpts. It does not follow links. Duplicate URLs within one collection keep the longest excerpt. Links with a user information component or a scheme other than HTTP or HTTPS are excluded with a warning. A batch with no usable links fails.

If you use the Tavily connector, save the search response as local JSON and run the following offline command. It accepts a Tavily object containing `results` or a connector export with `structuredContent.results`. Each of the 1–10 results needs `url`, `title` and `content`. The file limit is 2 MB.

```bash
"${research[@]}" import-tavily "$HOME/Downloads/tavily-search.json"
```

### Let OpenCode Go coordinate a public search

This path requires a paid [OpenCode Go subscription](https://opencode.ai/docs/console/go/), the OpenCode 2.5.1 CLI and an existing OpenCode OAuth login. **Turn off Use balance in the Go console first.** The CLI cannot inspect that switch. `--balance-off` records your confirmation for this invocation. No OpenCode API keys are needed or passed in.

```bash
"${research[@]}" web --public-topic "Kafka consumer recovery after a rebalance" --go --balance-off --brief
```

1. A fresh OpenCode workspace denies tools and allows only the Go provider. The CLI checks the resolved policy, OAuth connection, Go model list and rolling, weekly and monthly usage. It stops when any meter reaches 90% or evidence is missing.
2. A single `opencode-go/gpt-6-luna` session gets the public topic and proposes two queries. A tool call, reported charge or incomplete response stops collection. There is no fallback provider. The cost check happens after the request. Disabling overage in the console remains essential.
3. Tavily gets the two queries. Its responses stay local. The collector saves the excerpts, then `--brief` asks local Inkling to synthesize matches from the whole library. If synthesis fails, use `find` and retry `brief` without repeating the web calls.

To review the queries yourself or use the connector, run `plan` instead. It does not open the library, call Tavily or invoke Inkling.

```bash
"${research[@]}" plan --public-topic "Kafka consumer recovery after a rebalance" --balance-off
```

## Data and checks

The CLI prints JSON to stdout, sends diagnostics to stderr and exits 0 for success, 1 for a runtime failure or 2 for usage errors. Keep any redirected output private.

`research/library.py` owns schema 1 in `sources.sqlite3`. SQLite `user_version` and each row's `schema_version` are 1. A row contains an integer `id`, a source URI `origin`, a `title`, trimmed text `body`, its UTF-8 `sha256` digest and a UTC capture timestamp `captured`. Imports append a snapshot only when the latest title or text for that origin has changed. The CLI checks the text digest on read. It refuses unknown versions. Future migrations belong to the library module and require a version bump. Snapshots persist until the operator removes the library. The archive is local plaintext. Use a private directory on encrypted storage.

Run `bash tests/test_research.sh` for offline checks, including rejected authentication and billing states, import rollback, invalid citations and redirect refusal. For an integration check, use the example notebook, confirm the quotes against the two source files and verify that `plan` prints only two queries. Run `web` separately with a public topic and confirm the new URLs with `show`. Service calls use provider quotas.
