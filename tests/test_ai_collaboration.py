import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('collab', Path(__file__).resolve().parents[1] / 'scripts/ai_collaboration.py')
c = importlib.util.module_from_spec(spec)
spec.loader.exec_module(c)


class CollaborationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.root_patch = patch.object(c, 'ROOT', self.root)
        self.state_patch = patch.object(c, 'STATE', self.root / '.ai-work')
        self.root_patch.start()
        self.state_patch.start()
        subprocess.run(['git', 'init', '-q', str(self.root)], check=True)
        subprocess.run(['git', '-C', str(self.root), '-c', 'user.name=Test', '-c',
                        'user.email=test@example.invalid', 'commit', '-qm', 'init', '--allow-empty'], check=True)
        (self.root / 'notes.md').write_text('hello', encoding='utf-8')
        self.token = c.claim('codex', 'test')['token']
        self.request = dict(task='test', impact='routine', domain='code',
                            acceptance='hello', validation='checked', files=['notes.md'])

    def tearDown(self):
        self.state_patch.stop()
        self.root_patch.stop()
        self.temp.cleanup()

    def test_second_writer_is_rejected(self):
        with self.assertRaises(FileExistsError):
            c.claim('gemini', 'other')
        with self.assertRaises(ValueError):
            c.ownership('wrong')

    def test_routine_never_calls_model(self):
        with patch.object(c, 'invoke') as invoke:
            self.assertEqual(c.review(self.token, self.request)['status'], 'skipped')
            invoke.assert_not_called()

    def test_critical_paths_cannot_be_downgraded(self):
        for name in ['apps-script/Code.gs', './apps-script/TaskRegistration.gs',
                     'apps-script/../apps-script/appsscript.json', 'scripts/run-tests.mjs',
                     'package.json', 'AGENTS.md', 'docs/smartsheet-approval.md']:
            self.assertEqual(c.route(dict(self.request, files=[name])), 'claude')

    def test_docs_and_tests_stay_routine_unless_declared(self):
        for name in ['docs/TESTING.md', 'test-wbs.mjs', 'wiki/index.md']:
            self.assertIsNone(c.route(dict(self.request, files=[name])))

    def test_one_reviewer_cache_and_modified_content(self):
        self.request['impact'] = 'important'
        with patch.object(c, 'invoke', return_value={'verdict': 'pass', 'findings': [], 'summary': 'ok'}) as invoke:
            self.assertEqual(c.review(self.token, self.request)['status'], 'pass')
            c.review(self.token, self.request)
            self.assertEqual(invoke.call_count, 1)
            (self.root / 'notes.md').write_text('changed', encoding='utf-8')
            c.review(self.token, self.request)
            self.assertEqual(invoke.call_count, 2)

    def test_failed_auth_is_not_approval_or_cached_success(self):
        self.request['impact'] = 'important'
        with patch.object(c, 'invoke', side_effect=RuntimeError('auth required')) as invoke:
            self.assertEqual(c.review(self.token, self.request)['status'], 'failed')
            self.assertFalse((c.STATE / 'review.lock').exists())
            c.review(self.token, self.request)
            self.assertEqual(invoke.call_count, 2)

    def test_stale_snapshot_is_not_approved(self):
        self.request['impact'] = 'important'
        def mutate(*args):
            (self.root / 'notes.md').write_text('concurrent change')
            return dict(verdict='pass', findings=[], summary='ok')
        with patch.object(c, 'invoke', side_effect=mutate):
            self.assertEqual(c.review(self.token, self.request)['status'], 'failed')

    def test_path_escape_and_secret_blocked(self):
        with self.assertRaises(ValueError):
            c.snapshot(dict(self.request, files=['../outside.txt']))
        (self.root / 'notes.md').write_text('sk-ant-' + 'x' * 30)
        with self.assertRaises(ValueError):
            c.snapshot(self.request)

    def test_data_route_and_no_self_review(self):
        self.request.update(impact='important', domain='data')
        self.assertEqual(c.review(self.token, self.request, dry_run=True)['provider'], 'gemini')
        lock = json.loads((c.STATE / 'writer.lock').read_text())
        lock['owner'] = 'gemini'
        c.dump(c.STATE / 'writer.lock', lock)
        self.assertEqual(c.review(self.token, self.request, dry_run=True)['provider'], 'claude')

    def test_concurrent_review_is_rejected(self):
        (c.STATE / 'review.lock').touch()
        with self.assertRaises(FileExistsError):
            c.review(self.token, self.request)
        self.assertTrue((c.STATE / 'review.lock').exists())

    def test_handoff_session_passes_prompt_and_releases_lock(self):
        (c.STATE / 'writer.lock').unlink()
        (c.STATE / 'handoff.md').write_text('remaining authorized task')
        with patch.object(c.sys, 'argv', ['ai', 'session', '--owner', 'claude', '--handoff']), \
                patch.object(c.shutil, 'which', return_value='claude.exe'), \
                patch.object(c.subprocess, 'call', return_value=0) as call:
            self.assertEqual(c.main(), 0)
            self.assertIn('handoff.md', call.call_args.args[0][1])
            self.assertIn('WORKREPORT_WRITER_TOKEN', call.call_args.kwargs['env'])
        self.assertFalse((c.STATE / 'writer.lock').exists())

    def test_handoff_cannot_take_over_active_writer(self):
        (c.STATE / 'handoff.md').write_text('remaining authorized task')
        with patch.object(c.sys, 'argv', ['ai', 'session', '--owner', 'claude', '--handoff']), \
                patch.object(c.shutil, 'which', return_value='claude.exe'), \
                patch.object(c.subprocess, 'call') as call, patch('builtins.print'):
            self.assertEqual(c.main(), 2)
            call.assert_not_called()
        self.assertEqual(c.ownership(self.token)['owner'], 'codex')


if __name__ == '__main__':
    unittest.main()
