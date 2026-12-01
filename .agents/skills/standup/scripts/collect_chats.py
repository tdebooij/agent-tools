#!/usr/bin/env python3
"""List the Claude Code and Codex chats that had activity on one local day.

Usage: collect_chats.py [--date YYYY-MM-DD] [--max-prompts N] [--lookback DAYS]

The default date is the last day before today with chat activity, searched
back up to --lookback days (default 14), so weekends and days off are skipped.
Prints compact JSON: one object per chat with tool, repo, branch, title,
the user's prompts that day (trimmed), PR/issue URLs, and active time span.
origin is "agent" for chats another agent delegated (parent_thread names the
delegating T3 thread) and "scheduled" for scheduled-task runs. Earlier standup
chats get standup_run: true.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

HOME = Path.home()
CLAUDE_DIR = HOME / ".claude" / "projects"
CODEX_DIR = HOME / ".codex" / "sessions"
CODEX_ARCHIVE = HOME / ".codex" / "archived_sessions"
CODEX_INDEX = HOME / ".codex" / "session_index.jsonl"

URL_RE = re.compile(r"https://github\.com/[\w.-]+/[\w.-]+/(?:pull|issues)/\d+")
ORIGIN_RE = re.compile(r"^\[T3 Code: (?:the agent in T3 thread \"([\w-]+)\"|(scheduled task))[^\]]*\]\s*")
STANDUP_RE = re.compile(r"\bstand-?up\b", re.I)
REMINDER_RE = re.compile(r"<system-reminder>.*?</system-reminder>", re.S)
TAG_BLOCK_RE = re.compile(r"<([a-z_-]+)[^>]*>.*?</\1>", re.S)
NOISE_PREFIXES = (
    "# AGENTS.md",
    "The following is the Codex agent history",
    "Caveat:",
    "[Request interrupted",
    "This session is being continued from a previous conversation",
    "<",
)


def window(day: dt.date):
    start = dt.datetime.combine(day, dt.time()).astimezone()
    return start, start + dt.timedelta(days=1)


def collect(day: dt.date):
    start, end = window(day)
    chats = scan_claude(start, end) + scan_codex(start, end)
    chats.sort(key=lambda c: c.first)
    return chats


def last_active_day(today: dt.date, lookback: int):
    for n in range(1, lookback + 1):
        day = today - dt.timedelta(days=n)
        chats = collect(day)
        if any(not c.is_standup() for c in chats):
            return day, chats
    return today - dt.timedelta(days=1), []


def parse_ts(s):
    if not s:
        return None
    try:
        return dt.datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone()
    except ValueError:
        return None


def clean(text: str) -> str:
    text = REMINDER_RE.sub("", text)
    text = TAG_BLOCK_RE.sub("", text).strip()
    if not text or text.startswith(NOISE_PREFIXES):
        return ""
    return " ".join(text.split())


def text_of(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for c in content:
            if isinstance(c, dict) and c.get("type") in ("text", "input_text"):
                parts.append(c.get("text", ""))
        return "\n".join(parts)
    return ""


def repo_name(cwd: str) -> str:
    if not cwd:
        return ""
    p = Path(cwd)
    # Worktrees: .../<repo>/.claude/worktrees/<name> or ~/.t3/worktrees/<repo>/<name>
    parts = p.parts
    for marker in (".claude", ".codex"):
        if marker in parts and "worktrees" in parts:
            return parts[parts.index(marker) - 1]
    if "worktrees" in parts:
        i = parts.index("worktrees")
        if i + 1 < len(parts):
            return parts[i + 1]
    if ".t3" in parts and "scratch" in parts:
        return "(scratch)"
    return p.name


class Chat:
    def __init__(self, tool, sid):
        self.tool, self.sid = tool, sid
        self.cwd = self.branch = self.title = ""
        self.prompts, self.urls = [], set()
        self.first = self.last = None
        self.origin = "user"  # user | agent | scheduled
        self.parent = None

    def add_prompt(self, p):
        m = ORIGIN_RE.match(p)
        if m:
            if not self.prompts:
                self.origin = "agent" if m.group(1) else "scheduled"
                self.parent = m.group(1)
            p = p[m.end():]
        if p:
            self.prompts.append(p)

    def is_standup(self):
        return bool(STANDUP_RE.search(self.title or "")) or any(
            STANDUP_RE.search(p) for p in self.prompts[:1]
        )

    def touch(self, ts):
        self.first = ts if not self.first or ts < self.first else self.first
        self.last = ts if not self.last or ts > self.last else self.last

    def out(self, max_prompts):
        return {
            "tool": self.tool,
            "id": self.sid,
            "repo": repo_name(self.cwd),
            "cwd": self.cwd,
            "branch": self.branch or None,
            "origin": self.origin,
            "standup_run": self.is_standup(),
            "parent_thread": self.parent,
            "title": self.title or None,
            "prompts": [p[:240] for p in self.prompts[:max_prompts]],
            "more_prompts": max(0, len(self.prompts) - max_prompts),
            "urls": sorted(self.urls),
            "active": f"{self.first:%H:%M}-{self.last:%H:%M}",
        }


def in_window(ts, start, end):
    return ts is not None and start <= ts < end


def scan_claude(start, end):
    chats = []
    if not CLAUDE_DIR.exists():
        return chats
    for f in CLAUDE_DIR.glob("*/*.jsonl"):
        if dt.datetime.fromtimestamp(f.stat().st_mtime).astimezone() < start:
            continue
        chat = Chat("claude", f.stem)
        active = False
        with f.open(errors="ignore") as fh:
            for line in fh:
                try:
                    d = json.loads(line)
                except ValueError:
                    continue
                t = d.get("type")
                if t == "custom-title":
                    chat.title = d.get("customTitle") or chat.title
                    continue
                if t == "summary" and not chat.title:
                    chat.title = d.get("summary", "")
                    continue
                if t not in ("user", "assistant") or d.get("isSidechain"):
                    continue
                ts = parse_ts(d.get("timestamp"))
                if not in_window(ts, start, end):
                    continue
                active = True
                chat.touch(ts)
                chat.cwd = d.get("cwd") or chat.cwd
                if d.get("gitBranch") and d["gitBranch"] != "HEAD":
                    chat.branch = d["gitBranch"]
                raw = text_of((d.get("message") or {}).get("content"))
                chat.urls.update(URL_RE.findall(raw))
                if t == "user" and not d.get("isMeta"):
                    chat.add_prompt(clean(raw))
        if active and chat.prompts:
            chats.append(chat)
    return chats


def codex_titles():
    titles = {}
    if CODEX_INDEX.exists():
        for line in CODEX_INDEX.open(errors="ignore"):
            try:
                d = json.loads(line)
                titles[d["id"]] = d.get("thread_name", "")
            except (ValueError, KeyError):
                pass
    return titles


def scan_codex(start, end):
    chats = []
    titles = codex_titles()
    files = list(CODEX_DIR.glob("*/*/*/*.jsonl"))
    if CODEX_ARCHIVE.exists():
        files += CODEX_ARCHIVE.glob("*.jsonl")
    for f in files:
        if dt.datetime.fromtimestamp(f.stat().st_mtime).astimezone() < start:
            continue
        chat = Chat("codex", "")
        active = skip = False
        with f.open(errors="ignore") as fh:
            for line in fh:
                try:
                    d = json.loads(line)
                except ValueError:
                    continue
                p = d.get("payload") or {}
                if d.get("type") == "session_meta":
                    if p.get("parent_thread_id"):
                        skip = True  # subagent / guardian review
                        break
                    chat.sid = p.get("id", "")
                    chat.cwd = p.get("cwd", "")
                    chat.branch = (p.get("git") or {}).get("branch", "") or ""
                    continue
                ts = parse_ts(d.get("timestamp"))
                if not in_window(ts, start, end):
                    continue
                if d.get("type") != "response_item" or p.get("type") != "message":
                    continue
                active = True
                chat.touch(ts)
                raw = text_of(p.get("content"))
                chat.urls.update(URL_RE.findall(raw))
                if p.get("role") == "user":
                    chat.add_prompt(clean(raw))
        if skip or not active or not chat.prompts:
            continue
        chat.title = titles.get(chat.sid, "")
        chats.append(chat)
    return chats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", help="YYYY-MM-DD (default: last day with chats)")
    ap.add_argument("--lookback", type=int, default=14)
    ap.add_argument("--max-prompts", type=int, default=4)
    a = ap.parse_args()
    if a.date:
        day = dt.date.fromisoformat(a.date)
        chats = collect(day)
    else:
        day, chats = last_active_day(dt.date.today(), a.lookback)
    json.dump(
        {"date": day.isoformat(), "chats": [c.out(a.max_prompts) for c in chats]},
        sys.stdout,
        ensure_ascii=False,
        indent=1,
    )
    print()


if __name__ == "__main__":
    main()
