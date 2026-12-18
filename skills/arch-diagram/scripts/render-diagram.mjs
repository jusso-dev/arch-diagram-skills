#!/usr/bin/env node
/**
 * render-diagram.mjs — Export .drawio diagrams to high-DPI PNG, SVG, or PDF.
 *
 * Uses local Draw.io Desktop CLI when available (zero npm dependencies).
 * Falls back with clear installation instructions if no renderer is installed.
 *
 * Usage:
 *   node skills/arch-diagram/scripts/render-diagram.mjs <file.drawio> [--format png|svg|pdf] [--output <path>] [--scale <n>] [--border <px>] [--transparent]
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const VALID_FORMATS = new Set(["png", "svg", "pdf"]);

const CANDIDATE_BINARIES = [
  process.env.DRAWIO_CLI,
  "/opt/homebrew/bin/drawio",
  "/usr/local/bin/drawio",
  "/Applications/draw.io.app/Contents/MacOS/draw.io",
  "/usr/bin/drawio",
  "/snap/bin/drawio",
  "C:\\Program Files\\draw.io\\draw.io.exe",
].filter(Boolean);

export function findDrawioBinary() {
  for (const candidate of CANDIDATE_BINARIES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  const locator = process.platform === "win32" ? "where" : "which";
  for (const name of ["drawio", "draw.io"]) {
    try {
      const resolved = execFileSync(locator, [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
        .split(/\r?\n/)[0]
        .trim();
      if (resolved && fs.existsSync(resolved)) return resolved;
    } catch {
      // continue searching
    }
  }
  return null;
}

export function renderDiagram({
  inputPath,
  format = "png",
  outputPath = null,
  scale = 2,
  border = 24,
  transparent = false,
  pageIndex = null,
}) {
  const absInput = path.resolve(inputPath);
  if (!fs.existsSync(absInput)) {
    throw new Error(`Input file not found: ${absInput}`);
  }
  const fmt = format.toLowerCase();
  if (!VALID_FORMATS.has(fmt)) {
    throw new Error(`Unsupported format "${format}". Expected one of: png, svg, pdf`);
  }

  const absOutput = outputPath
    ? path.resolve(outputPath)
    : absInput.replace(/\.drawio$/i, "") + `.${fmt}`;

  const drawioBin = findDrawioBinary();
  if (!drawioBin) {
    const hint = [
      "Draw.io Desktop CLI was not found on this machine.",
      "Install it to enable local high-DPI PNG/SVG/PDF rendering:",
      "  - macOS:   brew install --cask drawio",
      "  - Linux:   Download .deb/.rpm/AppImage from https://github.com/jgraph/drawio-desktop/releases (run under xvfb-run on headless Linux)",
      "  - Windows: winget install JGraph.Draw",
      "  - Or set DRAWIO_CLI=/path/to/drawio",
    ].join("\n");
    throw new Error(hint);
  }

  fs.mkdirSync(path.dirname(absOutput), { recursive: true });

  const args = ["-x", "-f", fmt, "--border", String(border)];
  if (fmt === "png") {
    args.push("--scale", String(scale));
    if (transparent) args.push("--transparent");
  }
  if (pageIndex !== null && pageIndex !== undefined) {
    args.push("-p", String(pageIndex));
  }
  args.push("-o", absOutput, absInput);

  try {
    execFileSync(drawioBin, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 60_000,
    });
  } catch (err) {
    const stderr = err.stderr ? String(err.stderr).trim() : err.message;
    throw new Error(`Draw.io export failed: ${stderr}`);
  }

  if (!fs.existsSync(absOutput)) {
    throw new Error(`Draw.io exited cleanly but output file was not created: ${absOutput}`);
  }

  const stat = fs.statSync(absOutput);
  return {
    binary: drawioBin,
    input: absInput,
    output: absOutput,
    format: fmt,
    bytes: stat.size,
  };
}

function parseCliArgs(argv) {
  const positional = [];
  const flags = { format: "png", scale: 2, border: 24, transparent: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "--format" || a === "-f") && argv[i + 1]) {
      flags.format = argv[++i];
    } else if ((a === "--output" || a === "-o") && argv[i + 1]) {
      flags.output = argv[++i];
    } else if (a === "--scale" && argv[i + 1]) {
      flags.scale = Number(argv[++i]);
    } else if (a === "--border" && argv[i + 1]) {
      flags.border = Number(argv[++i]);
    } else if (a === "--page-index" && argv[i + 1]) {
      flags.pageIndex = Number(argv[++i]);
    } else if (a === "--transparent") {
      flags.transparent = true;
    } else if (a === "--help" || a === "-h") {
      flags.help = true;
    } else if (!a.startsWith("-")) {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function runCli() {
  const { positional, flags } = parseCliArgs(process.argv.slice(2));
  if (flags.help || positional.length === 0) {
    console.log(
      "Usage: node skills/arch-diagram/scripts/render-diagram.mjs <file.drawio> [--format png|svg|pdf] [--output <path>] [--scale <n>] [--border <px>] [--transparent]"
    );
    process.exit(flags.help ? 0 : 2);
  }

  try {
    const result = renderDiagram({
      inputPath: positional[0],
      format: flags.format,
      outputPath: flags.output || null,
      scale: flags.scale,
      border: flags.border,
      transparent: flags.transparent,
      pageIndex: flags.pageIndex ?? null,
    });
    console.log(`Rendered ${result.output} (${result.format.toUpperCase()}, ${result.bytes} bytes) via ${result.binary}`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
