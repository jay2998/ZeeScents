"""Make one real Groq chat request, using the same configuration as the app."""
from app import app
from zee_scents_bot import answer


def main():
    print("Configured model:", app.config["GROQ_MODEL"] or "(missing)", flush=True)
    print("API key present:", bool(app.config["GROQ_API_KEY"]), flush=True)
    if not app.config["GROQ_API_KEY"] or not app.config["GROQ_MODEL"]:
        print("Fill in GROQ_API_KEY and GROQ_MODEL in .env beside app.py.")
        return 1
    _, mode = answer("Say hello in one short sentence.", [], app.config, app.logger)
    if mode == "ai":
        print("SUCCESS: Groq returned an AI answer.")
        return 0
    print("FAILED: Groq did not return an AI answer. See the warning above.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
