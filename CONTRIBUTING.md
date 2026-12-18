# Contributing to Enterprise Architecture & STRIDE Diagram Skills

Contributions are welcome for new cloud overlays (e.g., GCP, Kubernetes/CNCF, Cloudflare), improved icon aliases, additional reference examples, and linter checks.

## Requirements

- **Node.js 20+** (ESM).
- **Zero runtime npm dependencies** for `icon-catalog.mjs`, `validate-diagram.mjs`, `render-diagram.mjs`, `sync-icons.mjs`, and `validate-repo.mjs`.
- Optional: Draw.io Desktop CLI (`drawio`) for visual PNG/SVG rendering checks.

## Adding or Refreshing Verified Cloud Icons

**Never hand-guess or fabricate an `img/lib/azure2/...` path or `mxgraph.aws4.*` identifier.**

1. To add better display names or search aliases for an existing Draw.io icon, update `AZURE_CURATED` or `AWS_CURATED` inside [skills/arch-diagram/scripts/sync-icons.mjs](skills/arch-diagram/scripts/sync-icons.mjs).
2. Re-sync the verified catalogs directly from Draw.io Desktop (or upstream `jgraph/drawio` on GitHub):

```bash
# Sync from local Draw.io Desktop app.asar (fast, offline)
node skills/arch-diagram/scripts/sync-icons.mjs

# Or sync directly from jgraph/drawio on GitHub
node skills/arch-diagram/scripts/sync-icons.mjs --from-github

# Verify existing catalogs have zero drift against Draw.io
node skills/arch-diagram/scripts/sync-icons.mjs --check
```

3. Every catalog file MUST conform to `arch-diagram-catalog/v1`:

```json
{
  "$schema": "arch-diagram-catalog/v1",
  "provider": "azure | aws | dfd",
  "version": "1.0.0",
  "source": "...",
  "verifiedAt": "YYYY-MM-DD",
  "categories": ["..."],
  "icons": [
    {
      "id": "provider.category.slug",
      "name": "Official Service Name",
      "category": "category",
      "kind": "node | group | boundary | badge | edge",
      "aliases": ["alias1", "alias2"],
      "imagePath": "img/lib/azure2/... or null",
      "resIcon": "mxgraph.aws4.... or null",
      "grIcon": "mxgraph.aws4.group_... or null",
      "shape": "shape name or null",
      "style": "complete Draw.io style string",
      "defaultWidth": 60,
      "defaultHeight": 60,
      "fillColor": "#HEX or null",
      "strokeColor": "#HEX or null"
    }
  ]
}
```

## Adding a New Composable Overlay

1. Create a Markdown file in `skills/arch-diagram/overlays/<name>.md` beginning with an H1 heading (`# ...`).
2. Define explicit container nesting hierarchy, colour palette table (with hex codes), approved edge styles, and provider-specific conventions.
3. Reference the new overlay in the Supported Modes table of [skills/arch-diagram/SKILL.md](skills/arch-diagram/SKILL.md).
4. Add a matching reference `.drawio` diagram under `examples/` and validate it with `validate-diagram.mjs --strict`.

## Adding Reference Examples

Every `.drawio` file in `examples/` MUST:
- Be saved as uncompressed mxGraph XML so diffs are readable.
- Use only verified icons from `catalog/*.json`.
- Snap coordinates to a 10px grid and include `absoluteArcSize=1;arcSize=10..12;` on rounded containers.
- Pass `validate-diagram.mjs --strict` with zero errors and zero warnings.
- Be visually inspected as a rendered 2x PNG via `render-diagram.mjs` before opening a PR.

## Running Checks Locally

Run the full validation and unit test suite before submitting a PR:

```bash
npm run validate
npm test
```
