# History: clean snapshot or publish as is

## Options

| Option | When | Cost | Risk |
|---|---|---|---|
| **A. Clean snapshot** in a new repository | History has personal emails, private links, internal docs, removed secrets, third-party material, or many stale branches, PRs and CI runs | Low: one script run. Old PRs, issues and history stay in the private repo | Lowest. Nothing old is exposed |
| B. Publish the existing repository | Full scan of all refs, PRs, issues and CI logs is clean, and contributors agree | Lowest effort | Everything ever pushed becomes public, including PR bodies, review comments and Actions logs |
| C. Rewrite history (`git filter-repo`) then publish | History must be kept for attribution, and only a few items need removing | High; needs every collaborator to re-clone | Easy to miss refs; PR refs on the host cannot be rewritten; forks keep old data |

Default recommendation: **A**, unless the user needs the history and the scan is clean.

## Clean snapshot procedure

1. Keep the existing repository private. Optionally rename it (for example `<name>-internal`) so the public repository can take the original name. Renaming is **ASK FIRST**.
2. Write an include list (`templates/public-snapshot.txt`): only paths that should be public. Anything not listed stays private. Use `!path` to leave out something inside an included directory; `!` lines may use wildcards (`!src/*.internal.md`). Paths are relative to the repository root, with no leading slash.
3. Run the builder from an up-to-date clone of the default branch. The script lives in this skill's folder, not in the project (adjust the path if the skill is installed elsewhere):

   ```sh
   python ~/.claude/skills/open-source-assurance/scripts/build_public_snapshot.py \
     --list public-snapshot.txt \
     --out ../<name>-public \
     --author-name "<public name>" \
     --author-email "<id>+<login>@users.noreply.github.com" \
     --message "<name> v0.1.0: initial public release" \
     --forbid forbidden.txt
   ```

   The script exports only listed paths from a git ref and makes one commit. It never pushes. Before committing it:

   - removes Markdown table rows, and list items that start with a link, when they link only to files left out. It reports each removal and any other dead link.
   - scans every file, file name, the commit message and the author for forbidden patterns, then runs gitleaks if installed.
   - warns about binary files, symlinks, submodules and Git LFS pointers. Check those by hand: text inside compressed files such as PDF, Office and most images is not readable to the scan.

   It stops if the output folder exists, if a `!` line matches nothing (usually a typo), if `forbidden.txt` has no active patterns, or if the scan or gitleaks finds something. After a person has reviewed the hits, `--force` accepts private-string hits only; gitleaks findings need `--accept-gitleaks`. If gitleaks is missing, the snapshot has not been scanned for secrets. After a failed run, fix the source or the lists, delete the output folder and run again.
4. `forbidden.txt` holds one case-insensitive regex per line for this project: the maintainer's personal email, real name if it should not appear, employer and client names, private chat or ticket links, local paths, internal hostnames. The script has generic defaults (personal mail domains, private IP ranges, private keys, home-directory paths). These are a safety net, not a full check.
5. Review: `git -C ../<name>-public show --stat`, read the README and governance files as an outsider, open a few files at random.
6. Create the new repository **private** first, push, let CI run. **ASK FIRST** for create and push.
7. Apply settings (branch protection, security features), then flip to public. **ASK FIRST**.

## After a clean snapshot

- New work happens in the public repository. Keep research, internal plans and customer notes in the private one.
- Open PRs in the private repository must be re-created against the public one if still wanted.
- Point any docs, package metadata or links at the new repository.

## If a secret was ever pushed

Rotate it first. Cleaning history does not make a leaked secret safe: it may already be in clones, forks, caches, CI logs or scanners' databases.
