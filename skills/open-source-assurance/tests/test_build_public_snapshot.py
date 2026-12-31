"""Tests for build_public_snapshot.py. Run: python -m unittest discover -s skills/open-source-assurance/tests

All names, addresses and tokens are made up. Private-looking strings are joined at run
time so that secret scanners do not flag this file.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(os.environ.get('SNAPSHOT_SCRIPT')
              or Path(__file__).resolve().parent.parent / 'scripts' / 'build_public_snapshot.py')
EMAIL = 'jane.private@' + 'gmail.com'
PUBLIC = '1+pub@users.noreply.github.com'


class SnapshotTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(temp.cleanup)
        self.dir = Path(temp.name).resolve()
        self.repo = self.dir / 'src'
        self.out = self.dir / 'out'
        self.repo.mkdir()
        self.git('init', '-q', '-b', 'main')

    def git(self, *args, cwd=None, data=None):
        env = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
        return subprocess.run(['git', '-c', 'core.quotePath=false', '-c', 'core.autocrlf=false', *args],
                              cwd=cwd or self.repo, env=env, input=data, check=True,
                              capture_output=True).stdout.decode()

    def gitleaks(self, code):
        """A stand-in gitleaks, so results do not depend on what is installed."""
        folder = self.dir / f'bin{code}'
        folder.mkdir()
        if os.name == 'nt':
            (folder / 'gitleaks.cmd').write_text(f'@exit /b {code}\n')
        else:
            (folder / 'gitleaks').write_text(f'#!/bin/sh\nexit {code}\n')
            (folder / 'gitleaks').chmod(0o755)
        return str(folder)

    def commit(self, files):
        for name, content in files.items():
            path = self.repo / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content if isinstance(content, bytes) else content.encode())
        self.git('add', '-A', '-f')
        self.save()

    def save(self):
        self.git('-c', 'user.name=x', '-c', 'user.email=x@example.com', 'commit', '-q', '-m', 'x')

    def run_script(self, listing, *extra, forbid=None, env=None, leaks=0, email=PUBLIC):
        (self.dir / 'list.txt').write_text(listing, encoding='utf-8')
        command = [sys.executable, str(SCRIPT), '--repo', str(self.repo), '--list', str(self.dir / 'list.txt'),
                   '--out', str(self.out), '--author-name', 'Pub', '--author-email', email, *extra]
        if forbid is not None:
            (self.dir / 'forbid.txt').write_bytes(forbid)
            command += ['--forbid', str(self.dir / 'forbid.txt')]
        if leaks is None:
            path = str(Path(shutil.which('git')).parent)
        else:
            path = self.gitleaks(leaks) + os.pathsep + os.environ['PATH']
        result = subprocess.run(command, check=False, capture_output=True,
                                env={**os.environ, 'PATH': path, **(env or {})})
        self.output = (result.stdout + result.stderr).decode('utf-8', 'replace')
        self.assertNotIn('Traceback', self.output)
        return result.returncode

    def committed(self):
        return set(self.git('ls-files', cwd=self.out).split('\n')) - {''}

    def blocked(self, code):
        self.assertFalse((self.out / '.git').exists(), 'nothing may be committed')
        self.assertNotIn('Snapshot ready', self.output)
        return code

    # ---------- normal use ----------

    def test_clean_snapshot_has_only_listed_files_and_one_commit(self):
        self.commit({'README.md': 'hi\n', 'src/a.py': '1', 'src/b/c.py': '2', 'plans/x.md': 'no'})
        self.assertEqual(self.run_script('README.md\nsrc/\n!src/b/\nNOTICE\n'), 0, self.output)
        self.assertEqual(self.committed(), {'README.md', 'src/a.py'})
        self.assertIn('skipped: NOTICE', self.output)
        self.assertEqual(self.git('log', '--format=%an %ae %cn %ce', cwd=self.out).strip(),
                         f'Pub {PUBLIC} Pub {PUBLIC}')

    def test_file_contents_and_executable_bit_are_unchanged(self):
        self.commit({'a.txt': b'one\r\ntwo\n', 'run.sh': '#!/bin/sh\n'})
        self.git('update-index', '--chmod=+x', 'run.sh')
        self.save()
        self.assertEqual(self.run_script('a.txt\nrun.sh\n'), 0, self.output)
        self.assertEqual(self.git('ls-tree', '-r', 'HEAD', cwd=self.out), self.git('ls-tree', '-r', 'HEAD'))

    def test_existing_output_folder_is_refused(self):
        self.commit({'a.py': '1'})
        self.out.mkdir()
        self.assertEqual(self.run_script('a.py\n'), 2)

    def test_output_inside_the_source_is_refused(self):
        self.commit({'sub/a.py': '1'})
        self.assertEqual(self.run_script('sub/a.py\n', '--repo', str(self.repo / 'sub'),
                                         '--out', str(self.repo / 'public')), 2)
        self.assertFalse((self.repo / 'public').exists())

    # ---------- include and exclude list ----------

    def test_list_entries_cannot_reach_outside_the_snapshot(self):
        self.commit({'a.py': '1'})
        keep = self.dir / 'precious' / 'keep.txt'
        keep.parent.mkdir()
        keep.write_text('x')
        for entry in (f'!{keep.parent.as_posix()}/', '!../precious/', '!/precious', '!', '!.', '!./', '../precious'):
            with self.subTest(entry=entry):
                (self.dir / 'bin0').exists() and self.reset()
                self.assertEqual(self.blocked(self.run_script(f'a.py\n{entry}\n')), 2, self.output)
                self.assertTrue(keep.exists())
                self.assertFalse(self.out.exists())

    def reset(self):
        for path in (self.dir / 'bin0').iterdir():
            path.unlink()
        (self.dir / 'bin0').rmdir()

    def test_exclude_that_matches_nothing_stops_the_run(self):
        self.commit({'src/a.py': '1', 'src/private-notes.md': 'x'})
        self.assertEqual(self.blocked(self.run_script('src/\n!src/private-note.md\n')), 2)
        self.assertIn('!src/private-note.md', self.output)

    def test_exclude_wildcards_work(self):
        self.commit({'src/a.py': '1', 'src/x.internal.md': 'x', 'src/deep/y.internal.md': 'x'})
        self.assertEqual(self.run_script('src/\n!src/*.internal.md\n'), 0, self.output)
        self.assertEqual(self.committed(), {'src/a.py'})

    def test_exclude_of_a_name_with_brackets_is_literal(self):
        self.commit({'app/[id]/page.tsx': '1', 'app/i/page.tsx': '2'})
        self.assertEqual(self.run_script('app/\n!app/[id]/\n'), 0, self.output)
        self.assertEqual(self.committed(), {'app/i/page.tsx'})

    def test_no_tracked_file_is_dropped_silently(self):
        files = {'a.py': '1', 'keep.dat': '1', 'tests/t.py': '1', 'docs/caf\u00e9.md': 'hi',
                 '.gitignore': '*.dat\n', '.gitattributes': 'tests export-ignore\n'}
        self.commit(files)
        self.assertEqual(self.run_script('\n'.join(files)), 0, self.output)
        self.assertEqual(self.committed(), set(files))

    def test_symlink_pointing_outside_is_not_copied(self):
        self.commit({'a.py': '1'})
        oid = self.git('hash-object', '-w', '--stdin', data=b'../../private').strip()
        self.git('update-index', '--add', '--cacheinfo', f'120000,{oid},link')
        self.save()
        self.assertEqual(self.run_script('a.py\nlink\n'), 0, self.output)
        self.assertEqual(self.committed(), {'a.py'})
        self.assertIn('symlink not copied', self.output)

    def test_symlink_inside_the_snapshot_is_copied_or_reported(self):
        self.commit({'docs/a.md': 'hi'})
        oid = self.git('hash-object', '-w', '--stdin', data=b'docs/a.md').strip()
        self.git('update-index', '--add', '--cacheinfo', f'120000,{oid},link.md')
        self.save()
        self.assertEqual(self.run_script('docs/\nlink.md\n'), 0, self.output)
        if 'this system does not allow it: link.md' in self.output:
            self.assertEqual(self.committed(), {'docs/a.md'})
        else:
            self.assertEqual(self.git('ls-tree', '-r', 'HEAD', cwd=self.out), self.git('ls-tree', '-r', 'HEAD'))

    # ---------- private strings ----------

    def test_every_file_type_is_scanned(self):
        names = ['a.md', 'n.ipynb', 'd.csv', 'q.sql', '.env.example', 'app.conf', 'x.vue', 'm.log', 'Dockerfile.dev']
        self.commit({name: EMAIL for name in names})
        self.assertEqual(self.blocked(self.run_script('\n'.join(names))), 1)
        for name in names:
            self.assertIn(f'FAIL private string: {name}:1:', self.output)

    def test_other_encodings_and_binaries_are_scanned(self):
        self.commit({'bom.txt': EMAIL.encode('utf-16'), 'le.txt': EMAIL.encode('utf-16-le'),
                     'be.txt': EMAIL.encode('utf-16-be'), 'latin.txt': 'Ren\u00e9e'.encode('cp1252'),
                     'pic.bin': b'\x89\0\xff' + EMAIL.encode() + b'\0'})
        code = self.run_script('bom.txt\nle.txt\nbe.txt\nlatin.txt\npic.bin\n', forbid='Ren\u00e9e\n'.encode())
        self.assertEqual(self.blocked(code), 1)
        for name in ('bom.txt', 'le.txt', 'be.txt', 'latin.txt', 'pic.bin'):
            self.assertIn(f'FAIL private string: {name}:', self.output)
        self.assertIn('WARN binary file, check its contents and metadata by hand: pic.bin', self.output)

    def test_file_names_and_commit_details_are_scanned(self):
        self.commit({'docs/ClientName-plan.py': '1'})
        code = self.run_script('docs/\n', '--message', 'for ClientName', forbid=b'ClientName\n', email=EMAIL)
        self.assertEqual(self.blocked(code), 1)
        for label in ('file name docs/ClientName-plan.py', 'commit message', 'author email'):
            self.assertIn(f'FAIL private string: {label}: matches', self.output)

    def test_home_folder_paths_are_caught(self):
        files = {'linux.py': '/ho' + 'me/jane/work', 'mac.py': '/Us' + 'ers/jane/work',
                 'win.py': 'C:' + '\\Users\\Jane', 'escaped.json': 'C:' + '\\\\Users\\\\Jane'}
        self.commit(files)
        self.assertEqual(self.blocked(self.run_script('\n'.join(files))), 1)
        for name in files:
            self.assertIn(f'FAIL private string: {name}:1:', self.output)

    def test_placeholder_paths_and_routes_are_not_flagged(self):
        self.commit({'a.md': 'C:\\Users\\<name> /home/<name> GET /api/users/list/ jane@example.com\n'})
        self.assertEqual(self.run_script('a.md\n'), 0, self.output)

    def test_forbid_file_with_byte_order_mark(self):
        self.commit({'a.py': 'EmployerName'})
        self.assertEqual(self.blocked(self.run_script('a.py\n', forbid='\ufeffEmployerName\n'.encode())), 1)

    def test_forbid_file_that_checks_nothing_or_is_broken_is_refused(self):
        self.commit({'a.py': '1'})
        for content in (b'# EmployerName\n', b'(\n', b'x*\n'):
            with self.subTest(content=content):
                (self.dir / 'bin0').exists() and self.reset()
                self.assertEqual(self.blocked(self.run_script('a.py\n', forbid=content)), 2)

    # ---------- commit identity and gitleaks ----------

    def test_git_environment_cannot_replace_the_author(self):
        self.commit({'a.py': '1'})
        env = {'GIT_AUTHOR_NAME': 'Jane Real', 'GIT_AUTHOR_EMAIL': EMAIL, 'GIT_COMMITTER_EMAIL': EMAIL}
        self.assertEqual(self.run_script('a.py\n', env=env), 0, self.output)
        self.assertEqual(self.git('log', '--format=%an %ae %cn %ce', cwd=self.out).strip(),
                         f'Pub {PUBLIC} Pub {PUBLIC}')

    def test_force_accepts_text_hits_only(self):
        self.commit({'a.md': EMAIL})
        self.assertEqual(self.run_script('a.md\n', '--force'), 0, self.output)

    def test_force_does_not_cover_gitleaks(self):
        self.commit({'a.md': EMAIL})
        self.assertEqual(self.blocked(self.run_script('a.md\n', '--force', leaks=1)), 1)

    def test_accept_gitleaks_is_a_separate_choice(self):
        self.commit({'a.md': 'ok'})
        self.assertEqual(self.run_script('a.md\n', '--accept-gitleaks', leaks=1), 0, self.output)

    @unittest.skipIf(shutil.which('gitleaks', path=str(Path(shutil.which('git')).parent)), 'gitleaks sits beside git')
    def test_missing_gitleaks_is_not_reported_as_clean(self):
        self.commit({'a.md': 'ok'})
        self.assertEqual(self.run_script('a.md\n', leaks=None), 0, self.output)
        self.assertIn('NOT scanned for secrets', self.output)

    # ---------- Markdown links ----------

    def test_only_pointer_lines_are_removed_and_each_is_reported(self):
        text = ('# R\n- Do not expose port 80. See [why](docs/private.md)\n- [Plan](docs/private.md) internal\n'
                '| [Plan](docs/private.md) | x |\n- [Code](a.py)\n[up](../outside.md)\n'
                '```\n- [Sample](docs/none.md)\n```\n')
        self.commit({'README.md': text, 'a.py': '1', 'docs/private.md': 'x'})
        (self.dir / 'outside.md').write_text('x')
        self.assertEqual(self.run_script('README.md\na.py\n'), 0, self.output)
        lines = text.splitlines(keepends=True)
        self.assertEqual((self.out / 'README.md').read_bytes().decode(), ''.join(lines[:2] + lines[4:]))
        for expected in ('removed line README.md:3:', 'removed line README.md:4:', 'dead link: README.md:2:',
                         'dead link: README.md:6:'):
            self.assertIn(expected, self.output)

    def test_markdown_that_is_not_utf8_does_not_crash(self):
        self.commit({'a.md': b'caf\xe9\n'})
        self.assertEqual(self.run_script('a.md\n'), 0, self.output)
        self.assertEqual((self.out / 'a.md').read_bytes(), b'caf\xe9\n')


if __name__ == '__main__':
    unittest.main()
