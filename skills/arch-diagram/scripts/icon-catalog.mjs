#!/usr/bin/env node
/**
 * icon-catalog.mjs — Zero-dependency CLI & library for searching and verifying
 * official Draw.io Azure2, AWS4, and DFD/STRIDE shapes.
 *
 * Usage:
 *   node skills/arch-diagram/scripts/icon-catalog.mjs search <azure|aws|dfd|all> <query> [--category <cat>] [--kind <kind>] [--limit <n>] [--json]
 *   node skills/arch-diagram/scripts/icon-catalog.mjs get <icon-id> [--json]
 *   node skills/arch-diagram/scripts/icon-catalog.mjs categories <azure|aws|dfd>
 *   node skills/arch-diagram/scripts/icon-catalog.mjs verify <path-or-style>
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CATALOG_DIR = path.resolve(__dirname, "..", "catalog");

const PROVIDER_FILES = {
  azure: "azure-icons.json",
  aws: "aws-icons.json",
  dfd: "dfd-shapes.json",
};

const cache = new Map();

export function loadCatalog(provider) {
  if (!PROVIDER_FILES[provider]) {
    throw new Error(`Unknown provider "${provider}". Expected one of: azure, aws, dfd`);
  }
  if (!cache.has(provider)) {
    const filePath = path.join(CATALOG_DIR, PROVIDER_FILES[provider]);
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    cache.set(provider, parsed);
  }
  return cache.get(provider);
}

export function loadAllIcons(provider = "all") {
  if (provider === "all") {
    return [
      ...loadCatalog("azure").icons.map((i) => ({ ...i, provider: "azure" })),
      ...loadCatalog("aws").icons.map((i) => ({ ...i, provider: "aws" })),
      ...loadCatalog("dfd").icons.map((i) => ({ ...i, provider: "dfd" })),
    ];
  }
  return loadCatalog(provider).icons.map((i) => ({ ...i, provider }));
}

export function getIconById(id) {
  for (const provider of Object.keys(PROVIDER_FILES)) {
    const hit = loadCatalog(provider).icons.find((i) => i.id === id);
    if (hit) return { ...hit, provider };
  }
  return null;
}

export function buildVerifiedIconSets() {
  const azure = loadCatalog("azure");
  const aws = loadCatalog("aws");

  const azureImagePaths = new Set();
  for (const icon of azure.icons) {
    if (icon.imagePath) azureImagePaths.add(icon.imagePath);
  }

  const awsResIcons = new Set();
  const awsGrIcons = new Set();
  const awsShapes = new Set([
    "mxgraph.aws4.resourceIcon",
    "mxgraph.aws4.productIcon",
    "mxgraph.aws4.group",
    "mxgraph.aws4.groupCenter",
    "mxgraph.aws4.group2",
  ]);
  for (const icon of aws.icons) {
    if (icon.resIcon) awsResIcons.add(icon.resIcon);
    if (icon.grIcon) awsGrIcons.add(icon.grIcon);
    if (icon.shape && icon.shape.startsWith("mxgraph.aws4.")) awsShapes.add(icon.shape);
  }

  return { azureImagePaths, awsResIcons, awsGrIcons, awsShapes };
}

function scoreIcon(icon, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 1;
  const tokens = q.split(/\s+/).filter(Boolean);

  const name = (icon.name || "").toLowerCase();
  const id = (icon.id || "").toLowerCase();
  const category = (icon.category || "").toLowerCase();
  const aliases = (icon.aliases || []).map((a) => a.toLowerCase());
  const haystack = `${name} ${id} ${category} ${aliases.join(" ")}`;

  let score = 0;

  if (id === q || name === q || aliases.includes(q)) {
    score += 120;
  } else if (name.startsWith(q) || aliases.some((a) => a.startsWith(q))) {
    score += 90;
  } else if (name.includes(q) || aliases.some((a) => a.includes(q))) {
    score += 70;
  }

  let matchedTokens = 0;
  for (const tok of tokens) {
    if (aliases.includes(tok) || name.split(/[\s()/_-]+/).includes(tok)) {
      matchedTokens += 1;
      score += 25;
    } else if (haystack.includes(tok)) {
      matchedTokens += 1;
      score += 12;
    }
  }

  if (matchedTokens === 0) return 0;
  if (matchedTokens === tokens.length && tokens.length > 1) {
    score += 30;
  }

  // Prefer primary AWS service resourceIcon over sub-resource shapes when scores tie
  if (icon.resIcon) score += 8;
  // Prefer non-classic / non-deprecated Azure icons
  if (icon.imagePath) {
    if (icon.imagePath.includes("Classic") || icon.imagePath.includes("Deprecated")) {
      score -= 15;
    }
    if (!icon.imagePath.includes("/other/")) {
      score += 4;
    }
  }

  return score;
}

export function searchIcons({ provider = "all", query = "", category = null, kind = null, limit = 10 }) {
  let icons = loadAllIcons(provider);
  if (category) {
    const cat = category.toLowerCase();
    icons = icons.filter((i) => (i.category || "").toLowerCase() === cat);
  }
  if (kind) {
    const k = kind.toLowerCase();
    icons = icons.filter((i) => (i.kind || "").toLowerCase() === k);
  }

  const scored = icons
    .map((icon) => ({ icon, score: scoreIcon(icon, query) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.icon.name.localeCompare(b.icon.name));

  return scored.slice(0, limit).map((item) => item.icon);
}

export function verifyStyleOrPath(input) {
  const sets = buildVerifiedIconSets();
  const s = input.trim();

  // Direct Azure2 image path or style containing image=img/lib/azure2/...
  const azMatch = s.match(/img\/lib\/azure2\/[A-Za-z0-9_/-]+\.svg/);
  if (azMatch) {
    const p = azMatch[0];
    return {
      valid: sets.azureImagePaths.has(p),
      provider: "azure",
      token: p,
      reason: sets.azureImagePaths.has(p) ? "Verified Azure2 SVG path" : `Unverified Azure2 SVG path: ${p}`,
    };
  }

  const resMatch = s.match(/resIcon=(mxgraph\.aws4\.[a-zA-Z0-9_]+)/);
  if (resMatch) {
    const token = resMatch[1];
    return {
      valid: sets.awsResIcons.has(token),
      provider: "aws",
      token,
      reason: sets.awsResIcons.has(token) ? "Verified AWS4 resourceIcon" : `Unverified AWS4 resourceIcon: ${token}`,
    };
  }

  const grMatch = s.match(/grIcon=(mxgraph\.aws4\.[a-zA-Z0-9_]+)/);
  if (grMatch) {
    const token = grMatch[1];
    return {
      valid: sets.awsGrIcons.has(token),
      provider: "aws",
      token,
      reason: sets.awsGrIcons.has(token) ? "Verified AWS4 group icon" : `Unverified AWS4 group icon: ${token}`,
    };
  }

  const shapeMatch = s.match(/(?:shape=)?(mxgraph\.aws4\.[a-zA-Z0-9_]+)/);
  if (shapeMatch) {
    const token = shapeMatch[1];
    const ok = sets.awsShapes.has(token) || sets.awsResIcons.has(token) || sets.awsGrIcons.has(token);
    return {
      valid: ok,
      provider: "aws",
      token,
      reason: ok ? "Verified AWS4 shape" : `Unverified AWS4 shape: ${token}`,
    };
  }

  return { valid: false, provider: "unknown", token: s, reason: "Not a recognized Azure2 or AWS4 icon path/style" };
}

function parseCliFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function printUsage() {
  console.log(`Usage:
  icon-catalog.mjs search <azure|aws|dfd|all> <query> [--category <cat>] [--kind <node|group|boundary|badge|edge>] [--limit <n>] [--json]
  icon-catalog.mjs get <icon-id> [--json]
  icon-catalog.mjs categories <azure|aws|dfd> [--json]
  icon-catalog.mjs verify <path-or-style> [--json]`);
}

function runCli() {
  const { positional, flags } = parseCliFlags(process.argv.slice(2));
  const cmd = positional[0];

  if (!cmd || cmd === "help" || flags.help) {
    printUsage();
    process.exit(0);
  }

  if (cmd === "search") {
    const provider = positional[1];
    const query = positional.slice(2).join(" ");
    if (!provider || (!PROVIDER_FILES[provider] && provider !== "all")) {
      console.error(`Invalid provider "${provider || ""}". Use azure, aws, dfd, or all.`);
      process.exit(2);
    }
    const results = searchIcons({
      provider,
      query,
      category: flags.category || null,
      kind: flags.kind || null,
      limit: flags.limit ? Number(flags.limit) : 10,
    });

    if (flags.json) {
      console.log(JSON.stringify(results, null, 2));
      return;
    }

    if (results.length === 0) {
      console.log(`No verified icons found for provider="${provider}" query="${query}".`);
      process.exit(1);
    }

    for (const r of results) {
      console.log(`${r.id}  [${r.provider}/${r.category}/${r.kind}]  ${r.name}`);
      console.log(`  size:  ${r.defaultWidth}x${r.defaultHeight}`);
      console.log(`  style: ${r.style}`);
    }
    return;
  }

  if (cmd === "get") {
    const id = positional[1];
    const icon = id ? getIconById(id) : null;
    if (!icon) {
      console.error(`Icon ID not found: "${id || ""}"`);
      process.exit(1);
    }
    if (flags.json) {
      console.log(JSON.stringify(icon, null, 2));
    } else {
      console.log(`${icon.id} — ${icon.name} (${icon.provider}/${icon.category}/${icon.kind})`);
      console.log(`size:  ${icon.defaultWidth}x${icon.defaultHeight}`);
      console.log(`style: ${icon.style}`);
    }
    return;
  }

  if (cmd === "categories") {
    const provider = positional[1];
    const catalog = loadCatalog(provider);
    const counts = {};
    for (const icon of catalog.icons) {
      counts[icon.category] = (counts[icon.category] || 0) + 1;
    }
    if (flags.json) {
      console.log(JSON.stringify(counts, null, 2));
    } else {
      for (const [cat, count] of Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))) {
        console.log(`${cat.padEnd(32)} ${count}`);
      }
    }
    return;
  }

  if (cmd === "verify") {
    const target = positional.slice(1).join(" ");
    const res = verifyStyleOrPath(target);
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`${res.valid ? "PASS" : "FAIL"}: ${res.reason}`);
    }
    process.exit(res.valid ? 0 : 1);
  }

  console.error(`Unknown command: "${cmd}"`);
  printUsage();
  process.exit(2);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
