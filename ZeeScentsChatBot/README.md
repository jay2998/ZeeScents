# Zee Scents Chat

One Flask application for https://chat.zeescents.com: website, static assets, chat API, and Groq integration. No Node build, database server, or background service is needed in production. Python 3.10+ is required; select 3.12 or newer if your host offers it.

## Local setup

```sh
python -m venv .venv
# Linux/macOS:
. .venv/bin/activate
# Windows PowerShell instead:
# .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
# Copy .env.example to .env beside app.py and fill in GROQ_API_KEY and GROQ_MODEL.
python app.py
```

Open http://127.0.0.1:5000. Without Groq configuration, the app provides basic catalog answers and logs which settings are missing. The app automatically loads `.env` beside `app.py`, including when started from another working directory or through Passenger. Shell or cPanel environment variables take precedence over `.env`. Restart the Python app after changing settings. Never put the API key in JavaScript, catalog.json, source control, or the public document root.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | empty | Your Groq API key, server-side only |
| `GROQ_MODEL` | empty | Exact chat model ID enabled in your account |
| `CHAT_ALLOWED_ORIGINS` | `https://zeescents.com,https://www.zeescents.com` | Comma-separated storefront origins allowed to call `/chat` from a browser |
| `CLIENT_PER_MINUTE` | 6 | Requests per visitor IP per fixed minute window |
| `GLOBAL_PER_MINUTE` | 15 | Requests across all workers/visitors per minute |
| `GLOBAL_PER_DAY` | 400 | Requests across all workers/visitors per UTC day |
| `RATE_DB` | `instance/limits.sqlite3` under app root | Writable local SQLite quota file, outside public document root |
| `TRUSTED_PROXY_HOPS` | 0 | Number of trusted proxies; leave at zero unless host confirms its proxy strips/replaces forwarded headers |

Both Groq settings are required to enable AI. No paid or substitute model is selected automatically. Confirm model availability and free-plan limits in your Groq account; model names and access can change. A documented Llama model is not a guarantee of free access. See [models](https://console.groq.com/docs/models) and [account limits](https://console.groq.com/settings/limits).

Local `.env` settings use one `NAME=value` per line. Blank lines, `#` comments, single or double quotes, and optional `export` are supported. Values are literal; shell expansion and multiline values are not supported. The loader uses Python's standard library, so no extra package is needed.

The server uses Groq's [chat completions API](https://console.groq.com/docs/api-reference), an 18-second socket timeout, and no automatic retries. Most models use up to 600 completion tokens. GPT-OSS 20B/120B use up to 2,048 tokens with low reasoning effort because reasoning also consumes the completion budget; reasoning is excluded from the displayed reply. Provider errors fall back to the catalog; the UI labels this as basic product help. A successful FAQ response does not prove the API key is working.

After changing the model or key, restart the app. The startup log shows the configured model but does not claim the connection works. Run `python check_groq.py` to make one real request with the app's settings (this uses provider quota). On Windows with the existing virtual environment, run `.\venv\Scripts\python.exe check_groq.py`. Success exits with code 0; a failed request exits with code 1 and logs whether the cause is authentication, permissions, model/request rejection, quota, timeout, network access, or an empty/invalid response. Keys and raw provider error bodies are not printed.

Quota counters use SQLite transactions shared by Passenger processes. All valid chat requests, including FAQ requests, count. Limits bound requests, not provider tokens; provider token quotas can still trigger fallback. Fixed windows may allow bursts at boundaries. This is suitable for one small shared-host deployment on local disk, not multiple servers or network filesystems. Requests fail closed if quota storage is unavailable. Shared visitor IPs share the per-client limit. Incorrect proxy settings can either group visitors together or permit spoofed IPs, so verify with the host.

## Content and behavior

Edit `catalog.json` to update both the product cards and assistant knowledge. Restart the Python app after changes. Current facts were carried over from the original project, including Rose in VENORIA's notes; the owner should confirm prices and fragrance notes before launch.

The assistant is instructed to respond in English, Urdu, or Roman Urdu, use catalog facts, and hand unknown policies or order requests to WhatsApp. Prompt instructions reduce unsupported answers but do not guarantee factual correctness; orders remain with the human team. Offline FAQ responses are primarily Roman Urdu and do not resolve contextual follow-ups.

Recent history is stored in browser `sessionStorage`, with a maximum of four user/assistant exchanges and 8,000 characters. New chat clears that stored history. History is untrusted, validated server-side, and never accepted as system messages. Each AI request sends bounded history and product information to Groq. The app does not persist chat transcripts on the server. Its quota database stores hashed IP identifiers and counters temporarily. Application logs contain provider status/failure summaries, not keys or message text. Your host and Groq have their own logging/data policies.

## cPanel deployment

1. Add `chat.zeescents.com` in cPanel Domains and configure its DNS to point to the hosting account. Enable/verify HTTPS through the host's certificate tooling.
2. In **Setup Python App**, create a production application. Use an application root outside `public_html`, for example `zee-chat`. Select the domain `chat.zeescents.com` with URL path `/`.
3. Upload the contents of `dist/zee-scents-cpanel.zip` into the application root. Preserve the exact `Static` directory capitalization. Do not put the archive or Python source in the public document root.
4. Set startup file to `passenger_wsgi.py` and entry point to `application`. The script imports the Flask application; do not run Flask's development server on the host.
5. Use cPanel's displayed virtual-environment activation command, then run `python -m pip install -r requirements.txt` in the application root (or use its requirements installer).
6. Set `GROQ_API_KEY` and `GROQ_MODEL` in cPanel's environment-variable settings. Choose a model your account can use. Set `CHAT_ALLOWED_ORIGINS` to the exact storefront origin(s), for example `https://zeescents.com,https://www.zeescents.com`, with no trailing slash. Set `RATE_DB` to an absolute private local-disk path if the default app-root location is unsuitable. Ensure its parent directory is writable by the Python app. No world-writable permissions are needed.
7. Confirm outbound HTTPS to `api.groq.com:443` is allowed, SQLite is available in Python, and the host's request timeout is at least 30 seconds. Confirm proxy behavior before changing `TRUSTED_PROXY_HOPS`.
8. Run `python -m unittest discover -s tests -p "test_*.py" -v` in the activated environment. These tests use mocked Groq responses and temporary quota files; they do not use your API key or spend quota.
9. Restart the application through cPanel. Check `/health` returns `{"status":"ok"}`. This is a process health check, not a Groq connectivity check.
10. Visit the HTTPS page. Verify logo/styles/scripts load; ask about ORION, then "What is its price?" and a Roman Urdu/Urdu question. Inspect the `/chat` response: `mode` must be `ai` to confirm a live Groq response. Confirm WhatsApp opens the right number. Verify public URLs cannot serve `catalog.json`, Python source, `.env`, or quota files.
11. Check the Passenger error log if a request fails. Groq HTTP 401 usually indicates authentication trouble; 404 can indicate a model/endpoint issue; 429 means a provider quota limit. Resolve the configuration rather than treating the FAQ fallback as proof that AI is working.

The exact cPanel UI depends on the host. Official reference: [register a Python Selector app](https://support.cpanel.net/hc/en-us/articles/360057849753-How-to-register-an-application-with-Python-Selector). If only Application Manager is available, use the host's Python WSGI procedure instead.

For rollback, keep the previous release separately, restore its application files, and restart Passenger. Do not overwrite environment variables or the private quota database with an old archive. Setting either Groq setting to empty and restarting leaves the basic FAQ available during provider issues.

## Validation and release packaging

```sh
python -m unittest discover -s tests -p "test_*.py" -v
python -m py_compile app.py chat_support.py zee_scents_bot.py passenger_wsgi.py
node --check Static/chat.js
# Optional frontend checks, requires Playwright and installed Chrome:
node tests/browser.cjs
python build_release.py
```

`build_release.py` creates a ZIP from an explicit allowlist and excludes API keys, environments, caches, logs, quota databases, legacy scratch scripts, and screenshots. Tests and documentation are included. The frontend test uses a rendered fixture and mocked HTTP, so it does not verify Flask/Jinja or a live Groq connection.

Implementation verification in this workspace: 11 core Python tests passed, including cross-process quota contention and mocked provider failures. Browser automation passed for history/reload/reset, duplicate sends, rate-limit cooldown, network/HTML errors, text-safe rendering, and 320/375/768px layouts; desktop/mobile screenshots were inspected. Python compilation and JavaScript syntax checks passed. Flask integration tests were written but could not execute because Flask is not installed and package downloads are blocked by the execution environment. Run the full suite after installing requirements on the host or another environment. Live Groq/account and cPanel checks remain deployment steps.
