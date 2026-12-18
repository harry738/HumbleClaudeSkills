#!/usr/bin/env python3
"""Build a clean, single-commit public snapshot of a private git repository.

Copies only the paths in an include list from a git ref into a new folder, drops
Markdown table rows and list items that only link to files left out, scans text
files for private strings, runs gitleaks if it is installed, and makes one commit.

Safety: it never pushes, never changes the source repository, and refuses to
write into a folder that already exists. It refuses to commit if the scan finds
hits, unless --force is given after a human has reviewed them.

Example:
    python build_public_snapshot.py --repo . --list public-snapshot.txt \\
        --out ../myproject-public --author-name "Jane Doe" \\
        --author-email "12345+janedoe@users.noreply.github.com" \\
        --message "myproject v0.1.0: initial public release" --forbid forbidden.txt

Include list format: one path per line, a trailing slash for a directory, "#" for
comments, and "!path" to remove something an earlier line included.
Requires Python 3.10+ and git.
"""
from __future__ import annotations

import argparse
import io
import re
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path

# Generic patterns that should rarely appear in a public repository.
# Add project-specific ones (names, employer, clients, internal hosts) with --forbid.
DEFAULT_FORBIDDEN = [
    r'BEGIN [A-Z ]*PRIVATE KEY',
    r'[\w.+-]+@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail)\.(com|me|co\.uk)',
    r'[A-Z]:\\Users\\[A-Za-z][^\\\s]*',
    r'/Users/[A-Za-z][\w.-]+/',
    r'\b(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b',
]
TEXT_SUFFIXES = {
    '.md', '.txt', '.rst', '.py', '.js', '.cjs', '.mjs', '.ts', '.tsx', '.jsx', '.html', '.css',
    '.yml', '.yaml', '.toml', '.json', '.ini', '.cfg', '.env', '.sh', '.ps1', '.bat', '.svg',
    '.xml', '.go', '.rs', '.java', '.kt', '.cs', '.rb', '.php', '.c', '.h', '.cpp', '.webmanifest', '',
}
LINK = re.compile(r'\]\(([^)#\s]+)(#[^)]*)?\)')


def git(*args: str, cwd: Path, data: bytes | None = None) -> bytes:
    return subprocess.run(['git', *args], cwd=cwd, input=data, check=True, capture_output=True).stdout


def read_lines(path: Path) -> list[str]:
    lines = []
    for raw in path.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if line and not line.startswith('#'):
            lines.append(line)
    return lines


def read_list(path: Path) -> tuple[list[str], list[str]]:
    include: list[str] = []
    exclude: list[str] = []
    for line in read_lines(path):
        (exclude if line.startswith('!') else include).append(line.lstrip('!').rstrip('/'))
    return include, exclude


def export(repo: Path, ref: str, out: Path, include: list[str], exclude: list[str]) -> list[str]:
    tracked = set(git('ls-tree', '-r', '--name-only', ref, cwd=repo).decode().splitlines())
    present, missing = [], []
    for path in include:
        if path in tracked or any(t.startswith(path + '/') for t in tracked):
            present.append(path)
        else:
            missing.append(path)
    if not present:
        raise SystemExit('None of the listed paths exist in the ref. Check the include list.')
    archive = git('archive', '--format=tar', ref, '--', *present, cwd=repo)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        if hasattr(tarfile, 'data_filter'):
            tar.extractall(out, filter='data')
        else:  # pragma: no cover - older Pythons without extraction filters
            tar.extractall(out)
    for path in exclude:
        target = out / path
        if target.is_dir():
            shutil.rmtree(target)
        elif target.exists():
            target.unlink()
    return missing


def prune_links(out: Path) -> list[str]:
    """Drop table rows or list items whose only local links point at files left out; report others."""
    dead = []
    for md in out.rglob('*.md'):
        lines = md.read_text(encoding='utf-8').splitlines(keepends=True)
        kept = []
        for line in lines:
            targets = [m.group(1) for m in LINK.finditer(line)
                       if not m.group(1).startswith(('http://', 'https://', 'mailto:'))]
            broken = [t for t in targets if not (md.parent / t).resolve().exists()]
            if broken and line.lstrip().startswith(('|', '-', '*')) and len(broken) == len(targets):
                continue
            dead += [f'{md.relative_to(out)}: {t}' for t in broken]
            kept.append(line)
        md.write_text(''.join(kept), encoding='utf-8')
    return dead


def scan(out: Path, patterns: list[str]) -> list[str]:
    hits = []
    compiled = [re.compile(p, re.IGNORECASE) for p in patterns]
    for path in sorted(out.rglob('*')):
        if '.git' in path.parts or not path.is_file() or path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        text = path.read_text(encoding='utf-8', errors='replace')
        for pattern in compiled:
            for match in pattern.finditer(text):
                line = text.count('\n', 0, match.start()) + 1
                hits.append(f'{path.relative_to(out)}:{line}: matches /{pattern.pattern}/')
    return hits


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--repo', type=Path, default=Path('.'), help='source git repository (default: .)')
    parser.add_argument('--ref', default='HEAD', help='git ref to export (default: HEAD)')
    parser.add_argument('--list', required=True, type=Path, help='include list file')
    parser.add_argument('--out', required=True, type=Path, help='new folder for the public repository')
    parser.add_argument('--author-name', required=True, help='public author name for the single commit')
    parser.add_argument('--author-email', required=True, help='public author email, ideally a noreply address')
    parser.add_argument('--message', default='Initial public release', help='commit message')
    parser.add_argument('--branch', default='main', help='branch name in the new repository')
    parser.add_argument('--forbid', type=Path, help='file of extra case-insensitive regexes, one per line')
    parser.add_argument('--no-defaults', action='store_true', help='do not use the built-in forbidden patterns')
    parser.add_argument('--force', action='store_true', help='commit even if the scan finds hits (after review)')
    args = parser.parse_args()

    repo = args.repo.resolve()
    out = args.out.resolve()
    if out.exists():
        print(f'Refusing to write: {out} already exists.', file=sys.stderr)
        return 2
    if out == repo or repo in out.parents:
        print('Refusing to write inside the source repository.', file=sys.stderr)
        return 2

    patterns = [] if args.no_defaults else list(DEFAULT_FORBIDDEN)
    if args.forbid:
        patterns += read_lines(args.forbid)
    patterns.append(re.escape(str(repo)))  # the local checkout path should never appear

    out.mkdir(parents=True)
    include, exclude = read_list(args.list)
    missing = export(repo, args.ref, out, include, exclude)
    dead = prune_links(out)
    hits = scan(out, patterns)

    for path in missing:
        print(f'note: not in {args.ref}, skipped: {path}')
    for link in dead:
        print(f'WARN dead link: {link}')
    for hit in hits:
        print(f'FAIL private string: {hit}')
    if hits and not args.force:
        print('Stopped before committing. Fix the hits above, or pass --force after review.', file=sys.stderr)
        return 1

    if shutil.which('gitleaks'):
        result = subprocess.run(['gitleaks', 'dir', '--redact', '--no-banner', str(out)], check=False)
        if result.returncode != 0 and not args.force:
            print('gitleaks reported findings. Stopped before committing.', file=sys.stderr)
            return 1
    else:
        print('note: gitleaks not installed; secret scan skipped. Install it and rerun for a full check.')

    author = ['-c', f'user.name={args.author_name}', '-c', f'user.email={args.author_email}',
              '-c', 'commit.gpgsign=false']
    git('init', '-q', '-b', args.branch, cwd=out)
    git('add', '-A', cwd=out)
    git(*author, 'commit', '-q', '-m', args.message, cwd=out)
    files = len(git('ls-files', cwd=out).decode().splitlines())
    print(f'\nSnapshot ready: {out} ({files} files, one commit by {args.author_name} <{args.author_email}>).')
    print('Nothing was pushed. Review it, then create the remote repository and push only with approval.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
