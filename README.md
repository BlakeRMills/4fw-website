# 4FW Website

Website for Fourth Floor Walkup, hosted with GitHub Pages at
https://blakermills.github.io/4fw-website/

## Folders

- `docs/` — **the website.** Everything in here is published. (GitHub Pages calls this folder `docs`.)
  - `docs/index.html` — the home page
  - `docs/images/` — put pictures here
- `editor/` — the 4FW Site Editor (a tool for editing the site; it is *not* published)

## Editing the site

Double-click **Start Editor.command** (or run `python3 editor/server.py`).
The editor opens in your browser at http://localhost:8787.

1. Click a file on the left to open it.
2. Edit it — the preview on the right updates as you type.
3. Press ⌘S to save (saves on your computer only).
4. Press **Publish** to put your saved changes on the live site (takes about a minute).

To stop the editor, close the Terminal window (or press Ctrl+C in it).

## Adding pages

`docs/about.html` → `/about.html`, or `docs/about/index.html` → `/about/`.
