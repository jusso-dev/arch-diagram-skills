import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateRepo, parseYamlFrontmatter } from "../skills/arch-diagram/scripts/validate-repo.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

describe("validate-repo", () => {
  it("passes full repository validation on the workspace", () => {
    const res = validateRepo(REPO_ROOT);
    assert.equal(res.ok, true, JSON.stringify(res.errors, null, 2));
    assert.equal(res.summary.skillFrontmatter, true);
    assert.equal(res.summary.overlays.length, 5);
    assert.ok(res.summary.catalogs.azure > 500);
    assert.ok(res.summary.catalogs.aws > 500);
    assert.ok(res.summary.catalogs.dfd >= 12);
  });

  it("parses YAML frontmatter accurately", () => {
    const fm = parseYamlFrontmatter(`---\nname: arch-diagram\ndescription: "Test skill"\nversion: 1.0.0\n---\n# Heading`);
    assert.equal(fm.name, "arch-diagram");
    assert.equal(fm.description, "Test skill");
    assert.equal(fm.version, "1.0.0");
  });

  it("detects missing frontmatter keys and broken catalogs in an isolated temp repo", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "arch-diagram-repo-test-"));
    try {
      const skillDir = path.join(tmpDir, "skills", "arch-diagram");
      fs.mkdirSync(path.join(skillDir, "catalog"), { recursive: true });
      fs.mkdirSync(path.join(skillDir, "overlays"), { recursive: true });
      fs.writeFileSync(path.join(skillDir, "SKILL.md"), "---\nname: wrong-name\n---\n# Skill\n");

      const res = validateRepo(tmpDir);
      assert.equal(res.ok, false);
      assert.ok(res.errors.some((e) => e.code === "SKILL_NAME_MISMATCH"));
      assert.ok(res.errors.some((e) => e.code === "MISSING_FRONTMATTER_KEY"));
      assert.ok(res.errors.some((e) => e.code === "MISSING_CATALOG"));
      assert.ok(res.errors.some((e) => e.code === "MISSING_OVERLAY"));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
