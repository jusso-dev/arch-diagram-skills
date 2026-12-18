---
name: arch-diagram
description: Design, generate, and audit enterprise-grade cloud architecture diagrams (Microsoft Azure, AWS, hybrid/multi-cloud) and STRIDE threat-modelling Data Flow Diagrams (DFDs) as editable Draw.io (.drawio) files using verified official Azure2/AWS4 icons, deterministic grid layouts, and automated structural + visual validation.
argument-hint: "[mode: azure|aws|hybrid|threat-model|from-code|audit] [target path or system description]"
version: 1.0.0
license: MIT
---

# Enterprise Architecture & Threat-Model Diagram Skill (`arch-diagram`)

Generate boardroom-ready, editable Draw.io (`.drawio` mxGraph XML) architecture diagrams and STRIDE Data Flow Diagrams (DFDs) backed by real, verified official Draw.io **Azure2** (`img/lib/azure2/...`) and **AWS4** (`mxgraph.aws4.*`) icon libraries, strict container nesting, orthogonal routing, and deterministic validation.

## Core Principles

1. **`.drawio` is the primary source of truth.** Never generate hand-drawn SVG mockups, ASCII art, emojis, or generic grey boxes when an official Azure2 or AWS4 icon exists.
2. **Never guess an icon path.** Every `img/lib/azure2/...` path and `mxgraph.aws4.*` identifier MUST be retrieved from `scripts/icon-catalog.mjs`.
3. **Never invent resources in `from-code` mode.** Every box and edge must correspond to real IaC or application code.
4. **Always validate and visually inspect.** A diagram is not done until `scripts/validate-diagram.mjs` passes with zero errors and the rendered PNG from `scripts/render-diagram.mjs` is visually inspected for clean spacing, legibility, and zero label collisions.

## Supported Modes

Select one primary mode (or combine `from-code` with a provider/threat-model overlay):

| Mode | Purpose | Required Overlays |
| --- | --- | --- |
| `azure` | Enterprise Azure architecture (CAF / Landing Zone, Subscriptions, Hub-and-Spoke VNets, Subnets, Private Endpoints, NSGs, Entra ID, Sentinel, Defender, PaaS/AKS) | [design-floor.md](overlays/design-floor.md), [azure-enterprise.md](overlays/azure-enterprise.md) |
| `aws` | Enterprise AWS architecture (AWS Cloud, Region, VPC, Availability Zones, Public/Private Subnets, Security Groups, IAM, Serverless/EKS/RDS/S3, WAF/CloudFront) | [design-floor.md](overlays/design-floor.md), [aws-enterprise.md](overlays/aws-enterprise.md) |
| `hybrid` | Multi-cloud and hybrid architecture (Azure + AWS + Cloudflare + On-Premises + SaaS) | [design-floor.md](overlays/design-floor.md), [hybrid-multicloud.md](overlays/hybrid-multicloud.md), plus relevant cloud overlays |
| `threat-model` | STRIDE Data Flow Diagrams (Yourdon/DeMarco Level 0 / Level 1, dashed red Trust Boundaries, numbered data flows, `TM-NNN [S/T/R/I/D/E]` callout badges linked to `THREAT_MODEL.md`) | [design-floor.md](overlays/design-floor.md), [threat-modelling-dfd.md](overlays/threat-modelling-dfd.md) |
| `from-code` | Reverse-engineer as-built diagrams from IaC (Terraform, Bicep, ARM, CloudFormation, CDK, Pulumi, Kubernetes manifests, Docker Compose) or app source | [design-floor.md](overlays/design-floor.md) + matching cloud/DFD overlay |
| `audit` | Lint and visually inspect an existing `.drawio` file for broken icons, overlapping geometry, dangling edges, missing labels, and visual hierarchy issues | [design-floor.md](overlays/design-floor.md) |

Before generating XML, read [overlays/design-floor.md](overlays/design-floor.md) and the mode-specific overlay(s) listed above.

## Mandatory 5-Phase Workflow

### Phase 1 — Scope & Inventory

Produce a structured inventory before touching XML:
1. **Audience & Level**: Executive overview (high-level capabilities), Engineering as-built (network CIDRs, subnets, private endpoints, protocols), or Security Threat Model (DFD Level 0 / Level 1).
2. **Container Hierarchy**: List exact nesting boundaries (e.g., `Tenant -> Subscription -> Hub/Spoke VNet -> Subnet`, or `AWS Cloud -> Region -> VPC -> AZ -> Public/Private Subnet`, or `Trust Boundaries`).
3. **Component Inventory**: Every service, identity provider, security tool, database, storage account, and external actor. In `from-code` mode, cite the source file/module for each discovered resource and do not fabricate unconfigured services.
4. **Data Flow Table**: Every edge with `Source -> Target`, protocol/port (`HTTPS/443`, `TDS/1433`, `TLS 1.3`), authentication (`Entra Managed Identity`, `OIDC JWT`, `SigV4 IAM Role`, `mTLS`), and data classification (`Public`, `Internal`, `PII`, `Secrets`).

### Phase 2 — Verified Icon Lookup

Query the local verified catalog for every single component and container:

```bash
node skills/arch-diagram/scripts/icon-catalog.mjs search azure "front door"
node skills/arch-diagram/scripts/icon-catalog.mjs search aws "api gateway"
node skills/arch-diagram/scripts/icon-catalog.mjs search dfd "trust boundary"
node skills/arch-diagram/scripts/icon-catalog.mjs get azure.security.azure_sentinel
```

- Copy the exact `style`, `defaultWidth`, and `defaultHeight` returned by `icon-catalog.mjs`.
- If a service has no exact match, broaden the search (`--limit 10` or `categories <provider>`) and pick the closest real official icon; never fabricate an `img/lib/azure2/...` filename or `mxgraph.aws4.*` token.
- For third-party SaaS or Cloudflare edge components in `hybrid` mode, follow [overlays/hybrid-multicloud.md](overlays/hybrid-multicloud.md).

### Phase 3 — Grid-Based Layout Planning

Compute explicit `(x, y, width, height)` coordinates on a **10px grid** before writing XML:

1. **Default Flow Direction**: Left-to-right traffic flow:
   `Users / External` -> `Edge / WAF / CDN` -> `Ingress / DMZ / Hub` -> `App / Compute` -> `Data / Storage` -> `Identity / Security / Monitoring` (right sidebar or bottom governance strip).
2. **Explicit Container Padding**:
   - Top header reserve inside every container: `>= 40px` (so child nodes never collide with container title text).
   - Left/right/bottom inner padding: `>= 24px` (prefer `30px`).
   - Node label reserve below every cloud icon: `>= 36px` clear space beneath the icon box so bottom-aligned labels never collide with sibling nodes or container borders.
3. **Dedicated Routing Channels**:
   - Keep `>= 40px` vertical/horizontal gutters between adjacent containers and `>= 60px` between tiers for clean orthogonal edge corridors.
   - Specify explicit `exitX/exitY/entryX/entryY` ports and `<Array as="points">` waypoints whenever two parallel flows or cross-tier edges would otherwise overlap a box or label.
4. **Canvas Chrome**:
   - **Title Block** at top (`y=20`, spanning diagram width): title, subtitle/scope, environment/architecture pattern.
   - **Legend & Footer** at bottom: edge style meanings, boundary conventions, STRIDE key (in `threat-model` mode), version, date, and data classification.

### Phase 4 — Generate `.drawio` XML

Emit clean, uncompressed, Git-diffable mxGraph XML (`<mxfile>` -> `<diagram>` -> `<mxGraphModel>` -> `<root>`) with explicit layers:

```xml
<mxCell id="0"/>
<mxCell id="layer-bg" value="Background / Boundaries" parent="0"/>
<mxCell id="layer-containers" value="Containers" parent="0"/>
<mxCell id="layer-nodes" value="Nodes" parent="0"/>
<mxCell id="layer-edges" value="Connections" parent="0"/>
<mxCell id="layer-threats" value="Threat Badges" parent="0"/>
<mxCell id="layer-chrome" value="Title &amp; Legend" parent="0"/>
```

Key XML rules:
- Child nodes inside a container MUST set `parent="<container-id>"` with coordinates **relative** to that container's top-left corner, so moving a container in Draw.io moves its children cleanly and `validate-diagram.mjs` can verify containment.
- Every edge MUST use `edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;labelBackgroundColor=#FFFFFF;` and reference valid vertex `source` and `target` IDs.
- Keep XML uncompressed (no base64/deflate inside `<diagram>`) so PR diffs are human-readable.
- Escape XML special characters (`&amp;`, `&lt;`, `&gt;`, `&quot;`) inside `value` attributes; use `&#xa;` or `&lt;br&gt;` for clean multi-line labels.

### Phase 5 — Validate & Visually Inspect

Run deterministic validation first:

```bash
node skills/arch-diagram/scripts/validate-diagram.mjs path/to/diagram.drawio --mode <mode> --strict
```

Fix every error and warning until validation returns `[PASS]` with zero errors/warnings. Then render to high-DPI PNG (and SVG/PDF if requested):

```bash
node skills/arch-diagram/scripts/render-diagram.mjs path/to/diagram.drawio --format png --scale 2
node skills/arch-diagram/scripts/render-diagram.mjs path/to/diagram.drawio --format svg
```

Open and visually inspect the rendered PNG:
- Verify every cloud icon rendered properly (no broken image squares or missing stencils).
- Verify zero overlapping text labels, zero clipped container headers, and zero arrows slicing across icons or text.
- Verify visual hierarchy, alignment, contrast, and legibility of Title Block and Legend.
- If any visual defect appears, adjust coordinates/waypoints in `.drawio`, re-run `validate-diagram.mjs`, re-render, and re-inspect until clean.

## Audit Mode Procedure

When invoked in `audit` mode against an existing `.drawio` file:
1. Run `validate-diagram.mjs <file.drawio> --strict --json` to capture structural, catalog, containment, overlap, and edge defects.
2. Run `render-diagram.mjs <file.drawio> --format png` and inspect the rendered image against [overlays/design-floor.md](overlays/design-floor.md).
3. Report findings grouped by severity (`Errors`, `Layout / Visual Hierarchy`, `Icon Accuracy`, `Missing Metadata`) with exact cell IDs and concrete fixes.

## Tool & Catalog Reference

- [catalog/azure-icons.json](catalog/azure-icons.json) — Verified official Draw.io Azure2 icon catalog (`img/lib/azure2/...`) and Azure container presets.
- [catalog/aws-icons.json](catalog/aws-icons.json) — Verified official Draw.io AWS4 icon catalog (`mxgraph.aws4.*`) and AWS group container presets.
- [catalog/dfd-shapes.json](catalog/dfd-shapes.json) — Verified Yourdon/DeMarco DFD shapes, Trust Boundaries, and STRIDE callout badges.
- [scripts/icon-catalog.mjs](scripts/icon-catalog.mjs) — Fast CLI search, lookup, and path verification.
- [scripts/validate-diagram.mjs](scripts/validate-diagram.mjs) — Structural, icon-catalog, bounding-box, edge, and threat-model linter.
- [scripts/render-diagram.mjs](scripts/render-diagram.mjs) — High-DPI PNG/SVG/PDF exporter using local Draw.io CLI.
- [scripts/sync-icons.mjs](scripts/sync-icons.mjs) — Maintainer sync tool against Draw.io's official icon libraries.
- [scripts/validate-repo.mjs](scripts/validate-repo.mjs) — Repository schema, frontmatter, and link validator.
