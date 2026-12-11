import pathlib
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from check_public_boundary import content_problem, inspect, path_problem


class PublicBoundaryTests(unittest.TestCase):
    def test_paths(self):
        for name in (".codex-attachments/prompt.md", "data/master.sqlite", "data/backup.zip", ".env", "docs/.env.production", "private/notes.md", "data/key.pem", "other/index.html", "../outside.md"):
            with self.subTest(name=name):
                self.assertIsNotNone(path_problem(name))
        for name in ("AGENTS.md", "SECURITY.md", ".gitignore", ".gitattributes", "tools/research_staging.py", "data/records.csv", "assets/photos/example.jpg"):
            self.assertIsNone(path_problem(name))

    def test_disguised_binary(self):
        for data in (b"SQLite format 3\x00hidden", b"PK\x03\x04hidden", b"7z\xbc\xaf\x27\x1c", b"\x1f\x8bhidden"):
            self.assertEqual(content_problem("data/records.json", data), "database or archive signature")

    def test_content_signatures_and_unicode(self):
        self.assertEqual(content_problem("docs/notes.md", ("https://"+"drive"+".google.com/file/d/synthetic/view").encode()), "private coordination link")
        self.assertEqual(content_problem("docs/notes.md", ("-----BEGIN "+"PRIVATE KEY-----").encode()), "credential signature")
        self.assertEqual(content_problem("assets/code.js", ("gh"+"p_"+"a"*36).encode()), "credential signature")
        self.assertIsNone(content_problem("docs/guide.md", "Māori sources and Tāne; https://example.org/record".encode()))
        self.assertEqual(content_problem("data/item.json", b"\xff"), "non-UTF-8 text")

    def test_index_and_untracked_are_both_checked(self):
        with tempfile.TemporaryDirectory() as directory:
            root=pathlib.Path(directory)
            def git(*args):
                subprocess.run(["git", "-C", directory, *args], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            git("init", "--quiet")
            (root/"README.md").write_text("Public history", encoding="utf-8")
            git("add", "README.md")
            self.assertEqual(inspect(root), ([], 1))
            (root/"docs").mkdir(); leak=root/"docs"/"example.md"
            leak.write_text("https://"+"docs"+".google.com/document/d/synthetic/edit", encoding="utf-8")
            self.assertIn("private coordination link", inspect(root)[0])
            git("add", "docs/example.md")
            leak.write_text("Public replacement", encoding="utf-8")
            self.assertIn("private coordination link", inspect(root)[0], "staged leak must remain detectable")
            git("add", "docs/example.md")
            self.assertEqual(inspect(root)[0], [])

    def test_forced_ignored_private_file_is_checked(self):
        with tempfile.TemporaryDirectory() as directory:
            root=pathlib.Path(directory)
            def git(*args):
                subprocess.run(["git", "-C", directory, *args], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            git("init", "--quiet")
            (root/".gitignore").write_text(".codex-attachments/\n", encoding="utf-8")
            (root/".codex-attachments").mkdir()
            (root/".codex-attachments"/"example.md").write_text("Synthetic confidential fixture", encoding="utf-8")
            git("add", ".gitignore")
            self.assertEqual(inspect(root)[0], [])
            git("add", "--force", ".codex-attachments/example.md")
            self.assertIn("private or local-only path", inspect(root)[0])


if __name__ == "__main__":
    unittest.main()
