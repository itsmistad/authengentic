#!/usr/bin/env python3
"""OpenCode transport for the shared linter and local learning engine.

Receives only completed assistant text or the paths of successful file writes.
Returns a model-visible advisory, never rewrites a file or blocks a tool.
"""
import json
import os
import pathlib
import stat
import sys

import lint_hook as hook
import learn

MAX_BYTES = 1024 * 1024


def local_file(directory, name):
    if not isinstance(name, str) or not name or "\0" in name:
        return None
    # OpenCode remote paths have a machine: prefix; never interpret one locally.
    if ":" in name and not (os.name == "nt" and pathlib.Path(name).drive):
        return None
    base = pathlib.Path(directory).resolve(strict=True)
    candidate = base / name
    resolved = candidate.resolve(strict=True)
    # Do not follow links or check files outside the session's local directory.
    if not resolved.is_relative_to(base) or candidate.absolute() != resolved:
        return None
    info = resolved.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size > MAX_BYTES:
        return None
    return resolved


def run(event):
    lint = hook.load_linter()
    if lint is None:
        return ""
    session = event.get("session")
    if event.get("kind") == "reply":
        text = event.get("text", "")
        if hook._reply_problems({"last_assistant_message": text}, lint):
            hook._learn_from(lint, session, "stop", [text])
        return ""
    if event.get("kind") != "write":
        return ""
    reports = []
    for name in dict.fromkeys(event.get("files", [])):
        try:
            file = local_file(event["directory"], name)
            if file is None:
                continue
            with file.open("rb") as handle:
                raw = handle.read(MAX_BYTES + 1)
            if len(raw) > MAX_BYTES or b"\0" in raw:
                continue
            text = raw.decode("utf-8")
            if not hook._looks_like_prose(str(file), text) or hook._is_ignored(str(file), text):
                continue
            total, summary = hook._lint_text(lint, text)
            baseline = hook._baseline_total(lint, str(file), False)
            if total > baseline:
                reports.append(f"{file.name}: {total - baseline} violation(s) above baseline ({summary})")
                hook._learn_from(lint, session, "post_tool_use", [text])
        except (OSError, UnicodeError, ValueError, RuntimeError):
            continue
    if reports:
        return ("Authengentic post-write check: review newly introduced prose violations; "
                "fix real violations without changing facts, quotations, or code.\n" + "\n".join(reports))
    return ""


if __name__ == "__main__":
    try:
        event = json.load(sys.stdin)
        # Serialize cross-process profile updates where POSIX locks are available.
        learn.bucket().mkdir(parents=True, exist_ok=True)
        with (learn.bucket() / ".opencode.lock").open("a") as lock:
            try:
                import fcntl
            except ImportError:
                fcntl = None
            if fcntl:
                fcntl.flock(lock, fcntl.LOCK_EX)
            print(json.dumps({"warning": run(event)}))
    except Exception:
        print('{"warning":""}')
