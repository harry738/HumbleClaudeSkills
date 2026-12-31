#!/usr/bin/env python3
"""Build a clean, single-commit public snapshot of a private git repository.

Copies only the paths in an include list from a git ref into a new folder, drops
Markdown table rows and list items that only point at files left out, scans every
file, file name and the commit message for private strings, runs gitleaks if it is
installed, and makes one commit.

Safety: it never pushes, never changes the source repository, only writes inside
a new output folder, and refuses to use a folder that already exists. It refuses to
commit if the scan or gitleaks finds something. --force accepts reviewed scan hits
only; gitleaks findings need --accept-gitleaks as well.

Example:
    python build_public_snapshot.py --repo . --list public-snapshot.txt \\
        --out ../myproject-public --author-name "Jane Doe" \\
        --author-email "12345+janedoe@users.noreply.github.com" \\
        --message "myproject v0.1.0: initial public release" --forbid forbidden.txt

Include list format: one path per line, relative to the repository root, a trailing
slash for a directory, "#" for comments, and "!path" to leave something out. Only
"!" lines may use wildcards ("*" also matches "/"). A "!" line that matches nothing
stops the run, because a typo there would publish the file.

Exit codes: 0 snapshot made, 1 findings to review, 2 bad input or an error.
Requires Python 3.10+ and git.
"""
from __future__ import annotations

import argparse
import codecs
import fnmatch
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path, PurePosixPath
from urllib.parse import unquote

# Generic patterns that should rarely appear in a public repository.
# Add project-specific ones (names, employer, clients, internal hosts) with --forbid.
DEFAULT_FORBIDDEN = [
    r'BEGIN [A-Z ]*PRIVATE KEY',
    r'[\w.+-]{1,64}@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail)\.(com|me|co\.uk)',
    r'[A-Z]:[\\/]{1,4}Users[\\/]{1,4}[A-Za-z]',
    r'(?-i:/Users/)[A-Za-z][\w.-]*/',
    r'(?<![\w.])/home/[a-z_][\w.-]*/',
    r'\b(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b',
]
LINK = re.compile(r'\]\(([^)#\s]+)[^)]*\)')
LIST_ITEM_LINK = re.compile(r'\s*[-*+]\s+(\[[ xX]\]\s+)?[*_`]*\[')
URL_SCHEME = re.compile(r'[a-z][a-z0-9+.-]*:|//', re.IGNORECASE)
LFS_POINTER = b'version https://git-lfs.github.com/spec/'


class InputError(Exception):
    """The arguments or the repository cannot be used as given."""


def clean_env(**extra: str) -> dict[str, str]:
    """Environment without GIT_AUTHOR_EMAIL, GIT_DIR and similar, which override our arguments."""
    keep = {k: v for k, v in os.environ.items()
            if not k.upper().startswith('GIT_') or k.upper().startswith(('GIT_CONFIG', 'GIT_EXEC_PATH'))}
    return keep | extra


def git(*args: str, cwd: Path, data: bytes | None = None, env: dict[str, str] | None = None) -> bytes:
    return subprocess.run(['git', *args], cwd=cwd, input=data, check=True, capture_output=True,
                          env=env or clean_env()).stdout


def read_lines(path: Path) -> list[str]:
    # utf-8-sig: some Windows editors add a byte order mark, which would break the first line.
    stripped = (line.strip() for line in path.read_text(encoding='utf-8-sig').splitlines())
    return [line for line in stripped if line and not line.startswith('#')]


def clean_path(raw: str) -> str:
    path = raw.strip().replace('\\', '/')
    if path.startswith('/') or re.match(r'[A-Za-z]:', path):
        raise InputError(f'List entry "{raw}": use a path relative to the repository root, with no leading slash.')
    parts = [p for p in path.split('/') if p not in ('', '.')]
    if not parts or '..' in parts:
        raise InputError(f'List entry "{raw}": must name something inside the repository.')
    return '/'.join(parts)


def read_list(path: Path) -> tuple[list[str], list[str]]:
    include: list[str] = []
    exclude: list[str] = []
    for line in read_lines(path):
        if line.startswith('!'):
            exclude.append(clean_path(line[1:]))
        else:
            include.append(clean_path(line))
    return include, exclude


def read_tree(repo: Path, ref: str) -> dict[str, tuple[str, str]]:
    """Every tracked path in the ref, with its mode and object id."""
    tree = {}
    for entry in git('ls-tree', '-r', '-z', '--full-tree', ref, cwd=repo).split(b'\0'):
        if entry:
            meta, name = entry.split(b'\t', 1)
            mode, _, oid = meta.decode().split()
            tree[os.fsdecode(name)] = (mode, oid)
    return tree


def under(entry: str, paths: set[str]) -> set[str]:
    return {p for p in paths if p == entry or p.startswith(entry + '/')}


def select(tracked: set[str], include: list[str], exclude: list[str]) -> tuple[set[str], list[str]]:
    """Files to publish, and include lines that match nothing."""
    chosen: set[str] = set()
    missing = []
    for entry in include:
        found = under(entry, tracked)
        chosen |= found
        if not found:
            missing.append(entry)
    unmatched = []
    for entry in exclude:
        # Literal first, so real names such as app/[id]/page.tsx work.
        found = under(entry, tracked) or {
            p for p in tracked if fnmatch.fnmatchcase(p, entry) or fnmatch.fnmatchcase(p, entry + '/*')}
        chosen -= found
        if not found:
            unmatched.append('!' + entry)
    if unmatched:
        raise InputError('These lines leave nothing out, so a private file may be about to be published. '
                         'Fix or remove them: ' + ', '.join(unmatched))
    if not chosen:
        raise InputError('Nothing to publish. Check the include list.')
    return chosen, missing


def read_blobs(repo: Path, oids: list[str]) -> list[bytes]:
    raw = git('cat-file', '--batch', cwd=repo, data=''.join(f'{o}\n' for o in oids).encode())
    blobs, pos = [], 0
    for _ in oids:
        end = raw.index(b'\n', pos)
        size = int(raw[pos:end].split()[2])
        blobs.append(raw[end + 1:end + 1 + size])
        pos = end + 1 + size + 1
    return blobs


def export(repo: Path, out: Path, tree: dict[str, tuple[str, str]], chosen: set[str]) -> tuple[set[str], list[str]]:
    """Write the files as stored in git. Returns the paths written and any warnings.

    Not "git archive": that silently drops files marked export-ignore.
    """
    warnings = []
    for path in sorted(p for p in chosen if tree[p][0] == '160000'):
        warnings.append(f'submodule not copied: {path}')
    files = sorted(p for p in chosen if tree[p][0] != '160000')
    links = {}
    written = set()
    for path, blob in zip(files, read_blobs(repo, [tree[p][1] for p in files])):
        target = out / path
        if out not in Path(os.path.normpath(target)).parents:
            raise InputError(f'Path leaves the output folder: {path}')
        if tree[path][0] == '120000':
            links[path] = blob
            continue
        if blob.startswith(LFS_POINTER):
            warnings.append(f'Git LFS file, only its pointer was copied: {path}')
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open('xb') as handle:  # x: two names that differ only by case must not overwrite each other
            handle.write(blob)
        written.add(path)
    for path, blob in links.items():
        goal = os.fsdecode(blob)
        resolved = os.path.normpath(PurePosixPath(path).parent / goal).replace('\\', '/')
        if goal.startswith('/') or not under(resolved, chosen):
            warnings.append(f'symlink not copied, it points outside the snapshot: {path}')
            continue
        target = out / path
        target.parent.mkdir(parents=True, exist_ok=True)
        try:
            target.symlink_to(goal, target_is_directory=resolved not in chosen)
            written.add(path)
        except OSError:
            warnings.append(f'symlink not copied, this system does not allow it: {path}')
    return written, warnings


def is_dead(out: Path, md: Path, link: str) -> bool:
    link = unquote(link)
    target = Path(os.path.normpath(out / link.lstrip('/') if link.startswith('/') else md.parent / link))
    return not (target == out or out in target.parents) or not target.exists()


def prune_links(out: Path, written: set[str]) -> tuple[list[str], list[str]]:
    """Drop table rows and list items that are only pointers to files left out.

    Returns what was removed, and the dead links that were kept for a person to fix.
    """
    removed, dead = [], []
    for name in sorted(p for p in written if p.lower().endswith('.md')):
        md = out / name
        if md.is_symlink():
            continue
        try:
            lines = md.read_bytes().decode('utf-8').splitlines(keepends=True)
        except UnicodeDecodeError:
            dead.append(f'{name}: not UTF-8, links not checked')
            continue
        kept = []
        fenced = False
        for number, line in enumerate(lines, 1):
            if line.lstrip().startswith(('```', '~~~')):
                fenced = not fenced
            links = [] if fenced else [m.group(1) for m in LINK.finditer(line) if not URL_SCHEME.match(m.group(1))]
            broken = [link for link in links if is_dead(out, md, link)]
            pointer = line.lstrip().startswith('|') or LIST_ITEM_LINK.match(line)
            if broken and pointer and len(broken) == len(links):
                removed.append(f'{name}:{number}: linked to {", ".join(broken)}')
                continue
            dead += [f'{name}:{number}: {link}' for link in broken]
            kept.append(line)
        if len(kept) != len(lines):
            md.write_bytes(''.join(kept).encode('utf-8'))
    return removed, dead


def decodings(data: bytes) -> list[str]:
    """Every plausible text reading of a file, so an unusual encoding cannot hide a match."""
    if data.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return [data.decode('utf-16', errors='replace')]
    texts = [data.decode('utf-8', errors='replace')]
    if '\ufffd' in texts[0]:
        texts.append(data.decode('cp1252', errors='replace'))
    if b'\0' in data:
        texts += [data[start:].decode(codec, errors='replace')
                  for start in (0, 1) for codec in ('utf-16-le', 'utf-16-be')]
    return texts


def compile_patterns(patterns: list[str]) -> list[re.Pattern[str]]:
    compiled = []
    for pattern in patterns:
        try:
            regex = re.compile(pattern, re.IGNORECASE)
        except re.error as error:
            raise InputError(f'Forbidden pattern "{pattern}" is not a valid regex: {error}') from error
        if regex.search(''):
            raise InputError(f'Forbidden pattern "{pattern}" matches empty text, so it would match every file.')
        compiled.append(regex)
    return compiled


def scan(out: Path, written: set[str], patterns: list[re.Pattern[str]],
         extra: dict[str, str]) -> tuple[list[str], list[str]]:
    """Hits in contents, names and commit details, and the binary files a person must check."""
    hits: dict[str, None] = {}
    binary = []
    for label, text in [*extra.items(), *((f'file name {p}', p) for p in sorted(written))]:
        for pattern in patterns:
            if pattern.search(text):
                hits[f'{label}: matches /{pattern.pattern}/'] = None
    for name in sorted(written):
        path = out / name
        if path.is_symlink():
            continue
        data = path.read_bytes()
        if b'\0' in data and not data.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
            binary.append(name)
        for text in decodings(data):
            for pattern in patterns:
                for match in pattern.finditer(text):
                    line = text.count('\n', 0, match.start()) + 1
                    hits[f'{name}:{line}: matches /{pattern.pattern}/'] = None
    return list(hits), binary


def commit(out: Path, args: argparse.Namespace, written: set[str], tree: dict[str, tuple[str, str]]) -> None:
    env = clean_env(GIT_AUTHOR_NAME=args.author_name, GIT_AUTHOR_EMAIL=args.author_email,
                    GIT_COMMITTER_NAME=args.author_name, GIT_COMMITTER_EMAIL=args.author_email)
    # No templates, hooks, signing or line-ending changes from this machine's git settings.
    options = ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false',
               '-c', 'core.autocrlf=false', '-c', 'core.quotePath=false']
    git('init', '-q', '--template=', '-b', args.branch, cwd=out, env=env)
    git(*options, 'add', '-A', '-f', cwd=out, env=env)  # -f: tracked files may also match .gitignore
    executable = sorted(p for p in written if tree[p][0] == '100755')
    if executable:
        git(*options, 'update-index', '-z', '--chmod=+x', '--stdin', cwd=out, env=env,
            data=b''.join(os.fsencode(p) + b'\0' for p in executable))
    git(*options, 'commit', '-q', '-m', args.message, cwd=out, env=env)

    committed = {os.fsdecode(p) for p in git('ls-files', '-z', cwd=out).split(b'\0') if p}
    if committed != written:
        raise InputError('The commit does not hold the expected files: '
                         + ', '.join(sorted(committed ^ written)[:10]))
    people = git('log', '-1', '--format=%an <%ae>%n%cn <%ce>', cwd=out).decode('utf-8', 'replace').split('\n')[:2]
    if set(people) != {f'{args.author_name} <{args.author_email}>'}:
        raise InputError('The commit does not carry the author you gave. Do not push it.')


def parse_args() -> argparse.Namespace:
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
    parser.add_argument('--force', action='store_true',
                        help='commit despite private-string hits (after review); does not cover gitleaks')
    parser.add_argument('--accept-gitleaks', action='store_true',
                        help='commit despite gitleaks findings (after checking each one is a false positive)')
    return parser.parse_args()


def build(args: argparse.Namespace) -> int:
    out = args.out.resolve()
    if out.exists():
        raise InputError(f'Refusing to write: {out} already exists.')
    repo = args.repo.resolve()
    if git('rev-parse', '--is-bare-repository', cwd=repo).strip() != b'true':
        repo = Path(os.fsdecode(git('rev-parse', '--show-toplevel', cwd=repo).rstrip(b'\r\n'))).resolve()
    if repo in out.parents:
        raise InputError('Refusing to write inside the source repository.')

    # Check every input before creating anything.
    forbidden = [] if args.no_defaults else list(DEFAULT_FORBIDDEN)
    if args.forbid:
        extra = read_lines(args.forbid)
        if not extra:
            raise InputError(f'{args.forbid} has no active patterns, so it would check nothing. '
                             'Add names, emails and hosts, or leave out --forbid.')
        forbidden += extra
    # The local checkout path should never appear, with either kind of slash.
    forbidden += sorted({re.escape(str(repo)), re.escape(repo.as_posix())})
    patterns = compile_patterns(forbidden)
    include, exclude = read_list(args.list)
    tree = read_tree(repo, git('rev-parse', '--verify', '--end-of-options', f'{args.ref}^{{commit}}',
                               cwd=repo).decode().strip())
    chosen, missing = select(set(tree), include, exclude)

    out.mkdir(parents=True)
    written, warnings = export(repo, out, tree, chosen)
    removed, dead = prune_links(out, written)
    hits, binary = scan(out, written, patterns, {
        'commit message': args.message, 'author name': args.author_name,
        'author email': args.author_email, 'branch name': args.branch})

    for path in missing:
        print(f'note: not in {args.ref}, skipped: {path}')
    for line in removed:
        print(f'note: removed line {line}')
    for link in dead:
        print(f'WARN dead link: {link}')
    for warning in warnings:
        print(f'WARN {warning}')
    for path in binary:
        print(f'WARN binary file, check its contents and metadata by hand: {path}')
    for hit in hits:
        print(f'FAIL private string: {hit}')
    if hits and not args.force:
        print('Stopped before committing. Fix the hits above, or pass --force after review.', file=sys.stderr)
        return 1

    gitleaks = shutil.which('gitleaks')
    if gitleaks:
        sys.stdout.flush()
        result = subprocess.run([gitleaks, 'dir', '--redact', '--no-banner', str(out)], check=False)
        if result.returncode != 0 and not args.accept_gitleaks:
            print('gitleaks failed or reported findings. Stopped before committing. '
                  '--force does not cover this; see --accept-gitleaks.', file=sys.stderr)
            return 1

    commit(out, args, written, tree)
    print(f'\nSnapshot ready: {out} ({len(written)} files, one commit by {args.author_name} <{args.author_email}>).')
    if not gitleaks:
        print('WARN gitleaks is not installed, so this snapshot was NOT scanned for secrets.')
    print('Nothing was pushed. Review it, then create the remote repository and push only with approval.')
    return 0


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(errors='backslashreplace')  # a file name must never crash the report
    args = parse_args()
    existed = args.out.exists()
    try:
        return build(args)
    except InputError as error:
        message = str(error)
    except subprocess.CalledProcessError as error:
        message = f'git failed: {error.stderr.decode("utf-8", "replace").strip()}'
    except (OSError, UnicodeError) as error:
        message = f'{type(error).__name__}: {error}'
    print(f'Stopped: {message}', file=sys.stderr)
    if args.out.exists() and not existed:
        print(f'{args.out} is incomplete. Do not publish it; delete it before running again.', file=sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main())
