"""Build a deployment archive containing only approved application files."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
FILES = ["app.py", "chat_support.py", "zee_scents_bot.py", "check_groq.py", "catalog.json",
         "passenger_wsgi.py", "requirements.txt", ".env.example", "README.md",
         "templates/index.html", "Static/logo.png", "Static/style.css", "Static/chat.js",
         "tests/test_core.py", "tests/test_app.py", "tests/browser.cjs", "build_release.py"]

if __name__ == "__main__":
    destination = ROOT / "dist" / "zee-scents-cpanel.zip"
    destination.parent.mkdir(exist_ok=True)
    with ZipFile(destination, "w", ZIP_DEFLATED) as archive:
        for name in FILES:
            archive.write(ROOT / name, name)
    with ZipFile(destination) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == set(FILES)
    print(f"Created {destination.name}: {len(FILES)} files")
