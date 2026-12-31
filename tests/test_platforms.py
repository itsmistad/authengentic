"""Packaging and installer regression tests. Run: python3 -m unittest discover -s tests."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parent.parent


class PlatformTests(unittest.TestCase):
    def run_script(self, script, *args, cwd=ROOT, env=None):
        return subprocess.run(
            [str(ROOT / "scripts" / script), *args], cwd=cwd, env=env,
            capture_output=True, text=True,
        )

    def test_chatgpt_archive_is_self_contained(self):
        result = self.run_script("build-desktop-skill.sh", "--chatgpt")
        self.assertEqual(result.returncode, 0, result.stderr)
        with zipfile.ZipFile(ROOT / "dist/authengentic-chatgpt-skill.zip") as archive:
            names = set(archive.namelist())
            self.assertIn("authengentic/SKILL.md", names)
            canonical = {
                "scripts/authengentic_lint.py": "evals/authengentic_lint.py",
                "scripts/slop.tsv": "evals/slop.tsv",
                "references/core.md": "rules/core.md",
                "LICENSE": "LICENSE",
                "SOURCES.md": "SOURCES.md",
            }
            for destination, source in canonical.items():
                self.assertEqual(archive.read("authengentic/" + destination),
                                 (ROOT / source).read_bytes())
            for source in (ROOT / "skills/authengentic/references").rglob("*.md"):
                self.assertIn("authengentic/" + str(source.relative_to(ROOT / "skills/authengentic")), names)
            self.assertTrue(all(n.startswith("authengentic/") for n in names))
            self.assertFalse(any("hooks/" in n or "__pycache__" in n for n in names))

    def test_chatgpt_portable_plugin(self):
        result = self.run_script("build-chatgpt-plugin.sh")
        self.assertEqual(result.returncode, 0, result.stderr)
        with zipfile.ZipFile(ROOT / "dist/authengentic-chatgpt-plugin.zip") as archive:
            names = set(archive.namelist())
            manifest = json.loads(archive.read("plugin.json"))
            self.assertEqual(manifest["name"], "authengentic-chatgpt")
            self.assertEqual(manifest["version"], "1.4.0")
            self.assertNotIn("hooks", manifest)
            self.assertIn("com.openai", manifest["extensions"])
            self.assertIn("skills/authengentic/SKILL.md", names)
            self.assertEqual(archive.read("skills/authengentic/scripts/authengentic_lint.py"),
                             (ROOT / "evals/authengentic_lint.py").read_bytes())
            self.assertFalse(any("hooks/" in n or "__pycache__" in n for n in names))
        market = ROOT / "dist/chatgpt-marketplace"
        entry = json.loads((market / ".agents/plugins/marketplace.json").read_text())["plugins"][0]
        self.assertTrue((market / entry["source"]["path"] / "plugin.json").is_file())

    def test_legacy_opencode_installer(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            result = self.run_script("install-opencode.sh", "--project", "--v1", cwd=root)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertTrue((root / ".opencode/plugins/authengentic.js").is_file())
            self.assertTrue((root / ".opencode/authengentic-plugin/package.json").is_file())

    def test_opencode_installer_global_and_project_do_not_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            env = dict(os.environ, XDG_CONFIG_HOME=str(root / "config"))
            project = root / "project"
            project.mkdir()
            for scope, directory in [
                ("--global", root / "config/opencode"),
                ("--project", project / ".opencode"),
            ]:
                directory.mkdir(parents=True)
                config = directory / "opencode.json"
                config.write_text('{"model":"example/model"}')
                result = self.run_script("install-opencode.sh", scope, cwd=project, env=env)
                self.assertEqual(result.returncode, 0, result.stderr)
                target = directory / "skills/authengentic"
                self.assertTrue((target / "SKILL.md").is_file())
                self.assertEqual((target / "scripts/authengentic_lint.py").read_bytes(),
                                 (ROOT / "evals/authengentic_lint.py").read_bytes())
                plugin = directory / "plugins/authengentic"
                self.assertTrue((plugin / "index.js").is_file())
                self.assertEqual(json.loads((plugin / "package.json").read_text())["exports"]["."], "./index.js")
                self.assertTrue((plugin / "src/hooks/opencode_lint.py").is_file())
                self.assertEqual((plugin / "rules/core.md").read_bytes(), (ROOT / "rules/core.md").read_bytes())
                self.assertIn("automatic", result.stdout)
                self.assertEqual(config.read_text(), '{"model":"example/model"}')
                repeat = self.run_script("install-opencode.sh", scope, cwd=project, env=env)
                self.assertNotEqual(repeat.returncode, 0)
                self.assertTrue((target / "SKILL.md").is_file())


if __name__ == "__main__":
    unittest.main()
