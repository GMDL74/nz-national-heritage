"""Check tracked/indexed and unignored working files before public Git transfer.

This mechanical guard is defence in depth, not evidence or rights clearance.
It does not inspect Git history or prove that otherwise permitted text/media is
public-safe. Exact editorial, privacy, rights and cultural review still applies.
"""
import argparse
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
DIRECTORIES = {".github", "assets", "collections", "data", "docs", "education", "guides", "records", "tests", "tools"}
ROOT_EXTENSIONS = {".md", ".html", ".txt", ".xml", ".cff"}
ROOT_NAMES = {".gitignore", ".gitattributes", ".nojekyll", "LICENSE", "NOTICE"}
BLOCKED_PARTS = {".git", ".codex-attachments", "node_modules", "__pycache__", "private", "private-review", "private-workspace", "audit-reports", "test-results", "playwright-report"}
BLOCKED_SUFFIXES = {".sqlite", ".sqlite3", ".db", ".zip", ".7z", ".gz", ".tar", ".key", ".pem", ".pfx", ".p12", ".exe", ".dll"}
TEXT_EXTENSIONS = {".md", ".txt", ".html", ".xml", ".svg", ".json", ".geojson", ".csv", ".js", ".cjs", ".css", ".py", ".yml", ".yaml", ".cff"}
MAX_FILE_BYTES = 25_000_000
MAX_TOTAL_BYTES = 150_000_000
PRIVATE_LINK = re.compile(rb"https?://(?:drive|docs)\.google\.com/", re.I)
PRIVATE_KEY = re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")
TOKEN = re.compile(rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{60,}|AKIA[A-Z0-9]{16})\b")


def path_problem(name):
    """Return a category only: do not echo possible private names/content."""
    p = PurePosixPath(name)
    if not name or "\\" in name or p.is_absolute() or any(x in {".", ".."} for x in p.parts):
        return "unsafe path"
    parts = tuple(x.casefold() for x in p.parts)
    if any(x in BLOCKED_PARTS or x == ".env" or x.startswith(".env.") for x in parts):
        return "private or local-only path"
    if p.suffix.casefold() in BLOCKED_SUFFIXES or any(parts[-1].endswith(x) for x in (".db-wal", ".db-shm", ".db-journal", ".sqlite-wal", ".sqlite-shm")):
        return "prohibited file type"
    if len(p.parts) > 1 and p.parts[0] not in DIRECTORIES:
        return "unreviewed top-level directory"
    if len(p.parts) == 1 and name not in ROOT_NAMES and p.suffix.casefold() not in ROOT_EXTENSIONS:
        return "unreviewed root file"
    return None


def content_problem(name, data):
    if len(data) > MAX_FILE_BYTES:
        return "file size limit"
    if data.startswith((b"SQLite format 3\x00", b"PK\x03\x04", b"PK\x05\x06", b"7z\xbc\xaf\x27\x1c", b"\x1f\x8b")):
        return "database or archive signature"
    # Scan all bytes, including embedded PDF metadata, for clear known leaks.
    if PRIVATE_LINK.search(data):
        return "private coordination link"
    if PRIVATE_KEY.search(data) or TOKEN.search(data):
        return "credential signature"
    if PurePosixPath(name).suffix.casefold() in TEXT_EXTENSIONS:
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            return "non-UTF-8 text"
        if "\x00" in text:
            return "binary content in text file"
    return None


def git(root, *args, data=None):
    return subprocess.run(["git", "-C", str(root), *args], input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True).stdout


def inspect(root):
    root = Path(root).resolve()
    entries = []
    for line in git(root, "ls-files", "--stage", "-z").split(b"\0"):
        if not line:
            continue
        meta, raw_name = line.split(b"\t", 1)
        mode, sha, stage = meta.split()
        entries.append((raw_name.decode("utf-8"), mode, sha, stage))
    problems = []
    for name, mode, _, stage in entries:
        problem = path_problem(name)
        if problem:
            problems.append(problem)
        if mode != b"100644" and mode != b"100755":
            problems.append("symlink or submodule is not permitted")
        if stage != b"0":
            problems.append("unresolved index conflict")
    # Inspect the actual staged blobs, even when working copies were changed
    # again or deleted. Size-check before requesting their contents from Git.
    shas = list(dict.fromkeys(e[2] for e in entries))
    sizes = git(root, "cat-file", "--batch-check=%(objectname) %(objecttype) %(objectsize)", data=b"\n".join(shas)+b"\n").splitlines() if shas else []
    total = 0
    for line in sizes:
        fields = line.split()
        if len(fields) != 3 or fields[1] != b"blob":
            problems.append("unreadable indexed object")
            continue
        size = int(fields[2]); total += size
        if size > MAX_FILE_BYTES:
            problems.append("indexed file size limit")
    if total > MAX_TOTAL_BYTES:
        problems.append("indexed total size limit")
    if problems:
        return sorted(set(problems)), len(entries)
    blob_output = git(root, "cat-file", "--batch", data=b"\n".join(shas)+b"\n") if shas else b""
    blobs = {}; offset = 0
    for sha in shas:
        end = blob_output.index(b"\n", offset)
        header = blob_output[offset:end].split(); size = int(header[2]); offset = end+1
        blobs[sha] = blob_output[offset:offset+size]; offset += size+1
    for name, _, sha, _ in entries:
        problem = content_problem(name, blobs[sha])
        if problem:
            problems.append(problem)
    # Working files include newly created, not-yet-staged changes. Ignored
    # attachments remain outside Git; tracked ignored files are still checked.
    names = git(root, "ls-files", "--cached", "--others", "--exclude-standard", "-z").split(b"\0")
    work_total = 0
    for raw_name in set(names)-{b""}:
        name = raw_name.decode("utf-8"); problem = path_problem(name)
        if problem:
            problems.append(problem); continue
        path = root.joinpath(*PurePosixPath(name).parts)
        if path.is_symlink():
            problems.append("working symlink is not permitted"); continue
        if not path.exists():
            continue
        if not path.is_file():
            problems.append("working path is not a regular file"); continue
        size = path.stat().st_size; work_total += size
        if size > MAX_FILE_BYTES:
            problems.append("working file size limit"); continue
        problem = content_problem(name, path.read_bytes())
        if problem:
            problems.append(problem)
    if work_total > MAX_TOTAL_BYTES:
        problems.append("working total size limit")
    return sorted(set(problems)), len(entries)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    args = parser.parse_args()
    try:
        problems, count = inspect(args.root)
    except (OSError, ValueError, subprocess.CalledProcessError, UnicodeDecodeError):
        print("FAIL: public-boundary inspection could not complete.", file=sys.stderr)
        return 1
    if problems:
        for problem in problems:
            print("FAIL: public boundary: "+problem, file=sys.stderr)
        return 1
    print(f"PASS: public boundary checked {count} indexed files and unignored working files; no recognised prohibited content. Not a rights or privacy certification.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
