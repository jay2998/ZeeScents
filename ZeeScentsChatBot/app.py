import logging
import os
import sqlite3
from pathlib import Path
from flask import Flask, jsonify, render_template, request
from werkzeug.middleware.proxy_fix import ProxyFix
from zee_scents_bot import CATALOG, answer
from chat_support import read_env_file, reserve_request, validate_chat

ROOT = Path(__file__).resolve().parent

def create_app(overrides=None):
    # Load beside app.py even when started from another working directory.
    # Hosting/shell environment variables take precedence over the local file.
    env = {**read_env_file(ROOT / ".env"), **os.environ}
    app = Flask(__name__, static_folder="Static", static_url_path="/static")
    app.config.update(
        MAX_CONTENT_LENGTH=32 * 1024,
        GROQ_API_KEY=env.get("GROQ_API_KEY", "").strip(),
        GROQ_MODEL=env.get("GROQ_MODEL", "").strip(),
        RATE_DB=env.get("RATE_DB", str(ROOT / "instance" / "limits.sqlite3")),
        CLIENT_PER_MINUTE=int(env.get("CLIENT_PER_MINUTE", "6")),
        GLOBAL_PER_MINUTE=int(env.get("GLOBAL_PER_MINUTE", "15")),
        GLOBAL_PER_DAY=int(env.get("GLOBAL_PER_DAY", "400")),
        CHAT_ALLOWED_ORIGINS=[
            origin.strip().rstrip("/")
            for origin in env.get(
                "CHAT_ALLOWED_ORIGINS",
                "https://zeescents.com,https://www.zeescents.com",
            ).split(",")
            if origin.strip()
        ],
    )
    if overrides:
        app.config.update(overrides)
    missing_groq = [name for name in ("GROQ_API_KEY", "GROQ_MODEL") if not app.config[name]]
    if missing_groq:
        app.logger.warning("Groq disabled: missing %s; using catalog answers", ", ".join(missing_groq))
    else:
        app.logger.info("Groq configured with model %s; connection not yet verified", app.config["GROQ_MODEL"])
    for name in ('CLIENT_PER_MINUTE', 'GLOBAL_PER_MINUTE', 'GLOBAL_PER_DAY'):
        if app.config[name] < 1:
            raise ValueError(f'{name} must be positive')
    # Enable only if the host confirms a trusted proxy overwrites these headers.
    hops = int(env.get("TRUSTED_PROXY_HOPS", "0"))
    if hops:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=hops, x_proto=hops)

    @app.get("/")
    def home():
        return render_template("index.html", catalog=CATALOG)

    @app.get("/health")
    def health():
        return jsonify(status="ok")

    @app.post("/chat")
    def chat():
        data = request.get_json(silent=True)
        try:
            message, history = validate_chat(data)
        except ValueError as exc:
            return jsonify(reply=str(exc)), 400
        try:
            retry = reserve_request(app.config, request.remote_addr or "unknown")
        except (sqlite3.Error, OSError):
            app.logger.warning("Quota storage unavailable")
            return jsonify(reply="Chat is temporarily busy. Please try again shortly."), 503
        if retry:
            response = jsonify(reply="Please wait before sending another message, or contact us on WhatsApp.")
            response.status_code = 429
            response.headers["Retry-After"] = str(retry)
            return response
        reply, mode = answer(message, history, app.config, app.logger)
        return jsonify(reply=reply, mode=mode)

    @app.errorhandler(413)
    def too_large(error):
        return jsonify(reply="Message is too large. Please start a new chat."), 413

    @app.after_request
    def headers(response):
        origin = request.headers.get("Origin", "").rstrip("/")
        if origin in app.config["CHAT_ALLOWED_ORIGINS"]:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            response.headers["Access-Control-Max-Age"] = "600"
            response.vary.add("Origin")
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self'; "
            "img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        )
        if request.path == "/chat":
            response.headers["Cache-Control"] = "no-store"
        return response
    return app

logging.basicConfig(level=logging.INFO)
app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
