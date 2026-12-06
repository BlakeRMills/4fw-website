#!/usr/bin/env python3
"""
4FW Site Editor — a small local server that lets you read, edit and publish
the website files in ../docs from your browser.

Run it with:   python3 editor/server.py
Then open:     http://localhost:8787

It only listens on your own computer (127.0.0.1), so nobody else can reach it.
Uses only Python's standard library — nothing to install.
"""

import json
import mimetypes
import os
import subprocess
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

PORT = int(os.environ.get("EDITOR_PORT", "8787"))
EDITOR_DIR = Path(__file__).resolve().parent
REPO_DIR = EDITOR_DIR.parent
SITE_DIR = REPO_DIR / "docs"  # GitHub Pages publishes this folder

TEXT_EXTENSIONS = {".html", ".htm", ".css", ".js", ".json", ".txt", ".md", ".svg", ".xml"}
ALLOWED_HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}


def safe_path(rel: str) -> Path:
    """Turn a path like 'about/index.html' into a real path inside docs/.
    Refuses anything that tries to escape the docs folder."""
    rel = (rel or "").strip().lstrip("/")
    if not rel:
        raise ValueError("No file path given")
    p = (SITE_DIR / rel).resolve()
    if p != SITE_DIR and SITE_DIR not in p.parents:
        raise ValueError("That path is outside the website folder")
    return p


def list_files():
    files = []
    for p in sorted(SITE_DIR.rglob("*")):
        if p.is_file() and not any(part.startswith(".") for part in p.relative_to(SITE_DIR).parts):
            rel = p.relative_to(SITE_DIR).as_posix()
            files.append({
                "path": rel,
                "size": p.stat().st_size,
                "text": p.suffix.lower() in TEXT_EXTENSIONS,
            })
    return files


def git(*args):
    r = subprocess.run(["git", *args], cwd=REPO_DIR, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()


def changed_files():
    _, out = git("status", "--porcelain", "--", "docs")
    changes = []
    for line in out.splitlines():
        if not line.strip():
            continue
        code, path = line[:2].strip(), line[3:].strip().strip('"')
        label = {"M": "edited", "A": "new", "D": "deleted", "??": "new", "R": "renamed"}.get(code[:1] if code != "??" else "??", "changed")
        changes.append({"path": path.removeprefix("docs/"), "change": label})
    return changes


class Handler(BaseHTTPRequestHandler):
    server_version = "4FWEditor/1.0"

    # ---------- helpers ----------
    def log_message(self, fmt, *args):  # keep the terminal quiet
        pass

    def send(self, status, body=b"", ctype="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def error(self, status, msg):
        self.send(status, {"error": msg})

    def host_ok(self):
        # Blocks other websites from talking to this server through tricks.
        return self.headers.get("Host", "") in ALLOWED_HOSTS

    def api_ok(self):
        # Browsers won't let other websites add this header, so only our page can call the API.
        return self.host_ok() and self.headers.get("X-Editor") == "1"

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def serve_file(self, p: Path):
        if not p.is_file():
            return self.error(404, "File not found")
        ctype = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        self.send(200, p.read_bytes(), ctype)

    # ---------- GET ----------
    def do_GET(self):
        if not self.host_ok():
            return self.error(403, "Forbidden")
        url = urlparse(self.path)
        q = parse_qs(url.query)
        path = unquote(url.path)

        if path in ("/", "/index.html"):
            return self.serve_file(EDITOR_DIR / "index.html")

        if path.startswith("/site/"):  # used by the preview pane
            rel = path[len("/site/"):]
            try:
                p = safe_path(rel or "index.html")
            except ValueError as e:
                return self.error(403, str(e))
            if p.is_dir():
                p = p / "index.html"
            return self.serve_file(p)

        if not path.startswith("/api/"):
            return self.error(404, "Not found")
        if not self.api_ok():
            return self.error(403, "Forbidden")

        if path == "/api/files":
            return self.send(200, {"files": list_files()})

        if path == "/api/file":
            try:
                p = safe_path(q.get("path", [""])[0])
            except ValueError as e:
                return self.error(400, str(e))
            if not p.is_file():
                return self.error(404, "File not found")
            try:
                return self.send(200, {"content": p.read_text(encoding="utf-8")})
            except UnicodeDecodeError:
                return self.error(415, "This file isn't plain text, so it can't be edited here")

        if path == "/api/status":
            return self.send(200, {"changes": changed_files()})

        return self.error(404, "Unknown API call")

    # ---------- POST ----------
    def do_POST(self):
        if not self.api_ok():
            return self.error(403, "Forbidden")
        url = urlparse(self.path)
        q = parse_qs(url.query)
        path = url.path

        if path in ("/api/file", "/api/upload"):
            try:
                p = safe_path(q.get("path", [""])[0])
            except ValueError as e:
                return self.error(400, str(e))
            if path == "/api/file" and p.suffix.lower() not in TEXT_EXTENSIONS:
                return self.error(400, "Text files must end in one of: " + ", ".join(sorted(TEXT_EXTENSIONS)))
            if q.get("create") == ["1"] and p.exists():
                return self.error(409, "A file with that name already exists")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(self.body())
            return self.send(200, {"ok": True, "path": p.relative_to(SITE_DIR).as_posix()})

        if path == "/api/delete":
            try:
                p = safe_path(q.get("path", [""])[0])
            except ValueError as e:
                return self.error(400, str(e))
            if not p.is_file():
                return self.error(404, "File not found")
            p.unlink()
            return self.send(200, {"ok": True})

        if path == "/api/publish":
            try:
                msg = (json.loads(self.body() or b"{}").get("message") or "").strip()
            except json.JSONDecodeError:
                msg = ""
            msg = msg or "Update website"
            log = []
            if changed_files():
                code, out = git("add", "-A", "--", "docs")
                log.append(out)
                code, out = git("commit", "-m", msg, "--", "docs")
                log.append(out)
                if code != 0:
                    return self.send(500, {"ok": False, "log": "\n".join(log)})
            code, out = git("pull", "--rebase", "--autostash")
            log.append(out)
            if code != 0:
                git("rebase", "--abort")
                return self.send(500, {"ok": False, "log": "\n".join(log) +
                                       "\n\nCouldn't merge changes from GitHub. Nothing was lost — ask for help fixing the conflict."})
            code, out = git("push")
            log.append(out)
            return self.send(200 if code == 0 else 500, {"ok": code == 0, "log": "\n".join(l for l in log if l)})

        return self.error(404, "Unknown API call")


def main():
    if not SITE_DIR.is_dir():
        sys.exit(f"Can't find the website folder at {SITE_DIR}")
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"Port {PORT} is busy — the editor may already be running. Open http://localhost:{PORT}")
    url = f"http://localhost:{PORT}"
    print(f"\n  4FW Site Editor is running at {url}\n  Editing files in: {SITE_DIR}\n  Press Ctrl+C to stop.\n")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  Editor stopped.")


if __name__ == "__main__":
    main()
