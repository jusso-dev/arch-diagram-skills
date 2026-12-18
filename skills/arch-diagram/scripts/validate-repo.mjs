#!/usr/bin/env node
/**
 * validate-repo.mjs — Zero-dependency repository CI linter.
 *
 * Validates:
 *   1. SKILL.md YAML frontmatter (name, description, argument-hint, version, license)
 *   2. Catalog JSON files (azure-icons.json, aws-icons.json, dfd-shapes.json) schema & uniqueness
 *   3. Required overlays exist, have structured Markdown headings, and are referenced by SKILL.md
 *   4. Internal relative Markdown links across SKILL.md, overlays, README.md, and CONTRIBUTING.md
 *
 * Usage:
 *   node skills/arch-diagram/scripts/validate-repo.mjs [--root <repo-root>] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, "..", "..", "..");

const REQUIRED_FRONTMATTER = ["name", "description", "argument-hint", "version", "license"];
const REQUIRED_OVERLAYS = [
  "azure-enterprise.md",
  "aws-enterprise.md",
  "threat-modelling-dfd.md",
  "hybrid-multicloud.md",
  "design-floor.md",
];
const CATALOG_PROVIDERS = [
  { file: "azure-icons.json", provider: "azure" },
  { file: "aws-icons.json", provider: "aws" },
  { file: "dfd-shapes.json", provider: "dfd" },
];
const VALID_KINDS = new Set(["node", "group", "boundary", "badge", "edge"]);

export function parseYamlFrontmatter(markdown) {
  const m = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const block = m[1];
  const data = {};
  let currentKey = null;

  for (const rawLine of block.split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const kv = rawLine.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv && !rawLine.startsWith(" ")) {
      currentKey = kv[1];
      let val = kv[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      data[currentKey] = val;
    } else if (currentKey && /^\s+/.test(rawLine)) {
      data[currentKey] = `${data[currentKey]} ${rawLine.trim()}`.trim();
    }
  }
  return data;
}

function checkMarkdownLinks(filePath, repoRoot, errors) {
  const content = fs.readFileSync(filePath, "utf8");
  // Strip fenced code blocks to avoid checking code examples
  const stripped = content.replace(/```[\s\S]*?```/g, "");
  const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
  const dir = path.dirname(filePath);
  const relFile = path.relative(repoRoot, filePath);

  let m;
  while ((m = linkRe.exec(stripped)) !== null) {
    const target = m[1].trim().split(/\s+/)[0];
    if (
      !target ||
      target.startsWith("#") ||
      target.startsWith("http://") ||
      target.startsWith("https://") ||
      target.startsWith("mailto:")
    ) {
      continue;
    }
    const cleanTarget = target.split("#")[0].split("?")[0];
    if (!cleanTarget) continue;
    const resolved = path.resolve(dir, cleanTarget);
    if (!fs.existsSync(resolved)) {
      errors.push({
        code: "BROKEN_LINK",
        file: relFile,
        message: `Broken relative link "${target}" in ${relFile}`,
      });
    }
  }
}

export function validateRepo(repoRoot = DEFAULT_ROOT) {
  const errors = [];
  const summary = {
    skillFrontmatter: false,
    catalogs: {},
    overlays: [],
    checkedLinkFiles: 0,
  };

  const skillDir = path.join(repoRoot, "skills", "arch-diagram");
  const skillMdPath = path.join(skillDir, "SKILL.md");

  // 1. Validate SKILL.md frontmatter
  if (!fs.existsSync(skillMdPath)) {
    errors.push({ code: "MISSING_SKILL_MD", message: "Missing skills/arch-diagram/SKILL.md" });
  } else {
    const skillContent = fs.readFileSync(skillMdPath, "utf8");
    const fm = parseYamlFrontmatter(skillContent);
    if (!fm) {
      errors.push({ code: "MISSING_FRONTMATTER", file: "skills/arch-diagram/SKILL.md", message: "SKILL.md is missing YAML frontmatter." });
    } else {
      for (const key of REQUIRED_FRONTMATTER) {
        if (!fm[key] || !String(fm[key]).trim()) {
          errors.push({
            code: "MISSING_FRONTMATTER_KEY",
            file: "skills/arch-diagram/SKILL.md",
            message: `SKILL.md frontmatter is missing required key "${key}".`,
          });
        }
      }
      if (fm.name && fm.name !== "arch-diagram") {
        errors.push({
          code: "SKILL_NAME_MISMATCH",
          file: "skills/arch-diagram/SKILL.md",
          message: `SKILL.md frontmatter name "${fm.name}" must match directory name "arch-diagram".`,
        });
      }
      summary.skillFrontmatter = true;
    }

    // Check that SKILL.md references all required overlays
    for (const overlay of REQUIRED_OVERLAYS) {
      if (!skillContent.includes(overlay)) {
        errors.push({
          code: "UNREFERENCED_OVERLAY",
          file: "skills/arch-diagram/SKILL.md",
          message: `SKILL.md does not reference required overlay "${overlay}".`,
        });
      }
    }
  }

  // 2. Validate catalog JSON schemas
  const catalogDir = path.join(skillDir, "catalog");
  for (const { file, provider } of CATALOG_PROVIDERS) {
    const p = path.join(catalogDir, file);
    const rel = path.relative(repoRoot, p);
    if (!fs.existsSync(p)) {
      errors.push({ code: "MISSING_CATALOG", file: rel, message: `Missing catalog file ${rel}` });
      continue;
    }
    let data;
    try {
      data = JSON.parse(fs.readFileSync(p, "utf8"));
    } catch (err) {
      errors.push({ code: "INVALID_JSON", file: rel, message: `Invalid JSON in ${rel}: ${err.message}` });
      continue;
    }

    if (data.$schema !== "arch-diagram-catalog/v1") {
      errors.push({ code: "INVALID_SCHEMA", file: rel, message: `${rel} must have $schema="arch-diagram-catalog/v1".` });
    }
    if (data.provider !== provider) {
      errors.push({ code: "INVALID_PROVIDER", file: rel, message: `${rel} provider must be "${provider}".` });
    }
    if (!Array.isArray(data.categories) || data.categories.length === 0) {
      errors.push({ code: "EMPTY_CATEGORIES", file: rel, message: `${rel} must contain a non-empty categories array.` });
    }
    if (!Array.isArray(data.icons) || data.icons.length === 0) {
      errors.push({ code: "EMPTY_ICONS", file: rel, message: `${rel} must contain a non-empty icons array.` });
      continue;
    }

    const seenIds = new Set();
    const catSet = new Set(data.categories || []);
    for (const icon of data.icons) {
      if (!icon.id || typeof icon.id !== "string") {
        errors.push({ code: "INVALID_ICON_ID", file: rel, message: `Icon missing string id in ${rel}` });
        continue;
      }
      if (seenIds.has(icon.id)) {
        errors.push({ code: "DUPLICATE_ICON_ID", file: rel, message: `Duplicate icon id "${icon.id}" in ${rel}` });
      }
      seenIds.add(icon.id);

      if (!icon.name || !icon.style || !Array.isArray(icon.aliases)) {
        errors.push({ code: "INVALID_ICON_FIELDS", file: rel, message: `Icon "${icon.id}" missing name, style, or aliases array.` });
      }
      if (!VALID_KINDS.has(icon.kind)) {
        errors.push({ code: "INVALID_ICON_KIND", file: rel, message: `Icon "${icon.id}" has invalid kind "${icon.kind}".` });
      }
      if (!catSet.has(icon.category)) {
        errors.push({ code: "UNDECLARED_CATEGORY", file: rel, message: `Icon "${icon.id}" category "${icon.category}" not in catalog.categories.` });
      }
      if (typeof icon.defaultWidth !== "number" || typeof icon.defaultHeight !== "number") {
        errors.push({ code: "INVALID_ICON_SIZE", file: rel, message: `Icon "${icon.id}" must have numeric defaultWidth and defaultHeight.` });
      }
      if (provider === "azure" && icon.kind === "node") {
        if (!icon.imagePath || !icon.imagePath.startsWith("img/lib/azure2/") || !icon.imagePath.endsWith(".svg")) {
          errors.push({ code: "INVALID_AZURE_PATH", file: rel, message: `Azure icon "${icon.id}" has invalid imagePath "${icon.imagePath}".` });
        }
      }
      if (provider === "aws" && icon.kind === "node") {
        const hasAwsToken =
          (icon.resIcon && icon.resIcon.startsWith("mxgraph.aws4.")) ||
          (icon.shape && icon.shape.startsWith("mxgraph.aws4."));
        if (!hasAwsToken) {
          errors.push({ code: "INVALID_AWS_ICON", file: rel, message: `AWS icon "${icon.id}" must specify resIcon or shape starting with "mxgraph.aws4.".` });
        }
      }
    }

    summary.catalogs[provider] = data.icons.length;
  }

  // 3. Validate overlays
  const overlaysDir = path.join(skillDir, "overlays");
  for (const overlay of REQUIRED_OVERLAYS) {
    const p = path.join(overlaysDir, overlay);
    const rel = path.relative(repoRoot, p);
    if (!fs.existsSync(p)) {
      errors.push({ code: "MISSING_OVERLAY", file: rel, message: `Missing required overlay ${rel}` });
      continue;
    }
    const text = fs.readFileSync(p, "utf8");
    if (!/^#\s+.+/m.test(text)) {
      errors.push({ code: "OVERLAY_MISSING_TITLE", file: rel, message: `Overlay ${rel} must begin with an H1 heading.` });
    }
    if (text.trim().length < 200) {
      errors.push({ code: "OVERLAY_TOO_SHORT", file: rel, message: `Overlay ${rel} is too short to define enforceable rules.` });
    }
    summary.overlays.push(overlay);
  }

  // 4. Validate internal Markdown links
  const mdFiles = [
    skillMdPath,
    path.join(repoRoot, "README.md"),
    path.join(repoRoot, "CONTRIBUTING.md"),
    ...REQUIRED_OVERLAYS.map((o) => path.join(overlaysDir, o)),
  ].filter((p) => fs.existsSync(p));

  for (const mdFile of mdFiles) {
    checkMarkdownLinks(mdFile, repoRoot, errors);
    summary.checkedLinkFiles += 1;
  }

  return { ok: errors.length === 0, errors, summary };
}

function runCli() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const rootIdx = args.indexOf("--root");
  const rootDir = rootIdx >= 0 && args[rootIdx + 1] ? path.resolve(args[rootIdx + 1]) : DEFAULT_ROOT;

  const res = validateRepo(rootDir);
  if (json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`[${res.ok ? "PASS" : "FAIL"}] Repository validation (${rootDir})`);
    console.log(
      `  catalogs: azure=${res.summary.catalogs.azure ?? 0}, aws=${res.summary.catalogs.aws ?? 0}, dfd=${res.summary.catalogs.dfd ?? 0}`
    );
    console.log(`  overlays: ${res.summary.overlays.length} | link-checked files: ${res.summary.checkedLinkFiles}`);
    for (const err of res.errors) {
      console.log(`  ERROR [${err.code}]${err.file ? ` (${err.file})` : ""}: ${err.message}`);
    }
  }
  process.exit(res.ok ? 0 : 1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
