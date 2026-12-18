# Enterprise Architecture & STRIDE Threat-Model Diagram Skills

Open-source Agent Skills repository for designing, generating, and auditing enterprise cloud architecture diagrams (**Microsoft Azure**, **AWS**, **hybrid/multi-cloud**) and **STRIDE Data Flow Diagrams (DFDs)** as version-controllable Draw.io (`.drawio`) files with verified official icons and deterministic validation.

Compatible with **Claude Code**, **Cursor**, **Codex CLI**, **OpenCode**, and any Agent Skills harness.

## Why `.drawio`?

- **Editable & Git-diffable**: Uncompressed mxGraph XML opens natively in Draw.io Desktop, VS Code (`hediet.vscode-drawio`), Confluence, SharePoint, and Lucidchart.
- **Verified official cloud icons**: Uses real Draw.io **Azure2** (`img/lib/azure2/...`, 710 verified entries) and **AWS4** (`mxgraph.aws4.*`, 928 verified entries) libraries — never hand-drawn mockups, emojis, or hallucinated icon paths.
- **Deterministic guardrails**: Zero-dependency Node 20+ scripts verify every icon against the catalog, check absolute bounding boxes for overlaps/container overflow, enforce orthogonal labelled edges, and validate STRIDE DFD completeness.

## Installation

Install directly into your coding agent via the Agent Skills CLI:

```bash
npx skills add jusso-dev/arch-diagram-skills
```

Or clone locally and point your agent at [skills/arch-diagram/SKILL.md](skills/arch-diagram/SKILL.md).

### Optional: Local PNG / SVG / PDF Rendering

Install Draw.io Desktop for headless high-DPI exports via `render-diagram.mjs`:

```bash
# macOS
brew install --cask drawio

# Windows
winget install JGraph.Draw
```

Core catalog lookups, diagram linting, and repo validation require **Node.js 20+** only (zero runtime npm dependencies).

## Supported Modes

Invoke the skill with any mode:

- **`azure`** — Microsoft Azure CAF / Landing Zone architectures (Subscriptions, Hub-and-Spoke VNets, Subnets, NSGs, Private Endpoints, Entra ID, Defender for Cloud, Microsoft Sentinel).
- **`aws`** — Official AWS Architecture Diagram Guidelines (AWS Cloud -> Region -> VPC -> Availability Zones -> Public/Private Subnets, Security Groups, Serverless/EKS/RDS/S3, WAF/CloudFront).
- **`hybrid`** — Multi-cloud and hybrid topologies (Azure + AWS + Cloudflare Zero Trust/WAF + On-Premises + SaaS).
- **`threat-model`** — STRIDE Data Flow Diagrams (Yourdon/DeMarco Level 0 & Level 1, dashed red Trust Boundaries, numbered data flows `F1..Fn`, `TM-NNN [S/T/R/I/D/E]` callout badges).
- **`from-code`** — Generates accurate as-built diagrams from IaC (Terraform, Bicep, ARM, CloudFormation, CDK, Pulumi, Kubernetes manifests, Docker Compose) or app source without inventing resources.
- **`audit`** — Lints and visually audits an existing `.drawio` diagram for broken icons, overlapping geometry, dangling edges, missing labels, and visual hierarchy issues.

### Example Prompts

- *"Using `arch-diagram` in `azure` mode, design a Hub-and-Spoke Landing Zone for our AKS + PostgreSQL + Key Vault platform with Private Endpoints and Sentinel."*
- *"Using `arch-diagram` in `from-code` + `aws` mode, read `./infra/terraform` and produce `docs/architecture.drawio` plus a 2x PNG export."*
- *"Using `arch-diagram` in `threat-model` mode, build a Level 1 STRIDE DFD for `./services/billing` and cross-reference `TM-NNN` badges to `THREAT_MODEL.md`."*
- *"Using `arch-diagram` in `audit` mode, validate `docs/legacy-arch.drawio` and fix all broken icons and overlapping labels."*

## Repository Structure

```text
├── skills/arch-diagram/
│   ├── SKILL.md                        # Core 5-phase skill definition & YAML frontmatter
│   ├── overlays/
│   │   ├── design-floor.md             # Grid, sizing, typography, routing, chrome rules
│   │   ├── azure-enterprise.md         # Azure CAF / Landing Zone conventions & palette
│   │   ├── aws-enterprise.md           # AWS group hierarchy & official category colours
│   │   ├── threat-modelling-dfd.md     # Yourdon/DeMarco DFD & STRIDE badge standards
│   │   └── hybrid-multicloud.md        # Multi-cloud, Cloudflare & on-prem connectivity
│   ├── catalog/
│   │   ├── azure-icons.json            # 710 verified Draw.io Azure2 icons & containers
│   │   ├── aws-icons.json              # 928 verified Draw.io AWS4 icons & groups
│   │   └── dfd-shapes.json             # DFD entities, processes, stores, boundaries & badges
│   └── scripts/
│       ├── icon-catalog.mjs            # Fast CLI icon search, lookup & path verification
│       ├── validate-diagram.mjs        # Structural, catalog, geometry & STRIDE linter
│       ├── render-diagram.mjs          # High-DPI PNG / SVG / PDF exporter
│       ├── sync-icons.mjs              # Maintainer catalog sync from Draw.io libraries
│       └── validate-repo.mjs           # CI schema, frontmatter & link validator
├── examples/
│   ├── azure-hub-spoke-web-app.drawio  # Reference Azure Hub-and-Spoke Web App
│   ├── aws-serverless-api.drawio       # Reference AWS Multi-AZ Serverless API
│   └── saas-stride-dfd.drawio          # Reference Level 1 STRIDE Threat-Model DFD
└── tests/                              # node --test unit test suite
```

## CLI Quick Reference

```bash
# Search verified official icons
node skills/arch-diagram/scripts/icon-catalog.mjs search azure "entra id"
node skills/arch-diagram/scripts/icon-catalog.mjs search aws "api gateway"
node skills/arch-diagram/scripts/icon-catalog.mjs search dfd "trust boundary"

# Verify a specific icon path or style string
node skills/arch-diagram/scripts/icon-catalog.mjs verify "img/lib/azure2/security/Key_Vaults.svg"

# Validate a diagram deterministically
node skills/arch-diagram/scripts/validate-diagram.mjs examples/azure-hub-spoke-web-app.drawio --mode azure --strict
node skills/arch-diagram/scripts/validate-diagram.mjs examples/aws-serverless-api.drawio --mode aws --strict
node skills/arch-diagram/scripts/validate-diagram.mjs examples/saas-stride-dfd.drawio --mode threat-model --strict

# Export to high-DPI PNG, SVG, or PDF
node skills/arch-diagram/scripts/render-diagram.mjs examples/azure-hub-spoke-web-app.drawio --format png --scale 2
node skills/arch-diagram/scripts/render-diagram.mjs examples/saas-stride-dfd.drawio --format svg

# Validate the repository and run all unit tests
npm run validate
npm test
```

## Pairing with `THREAT_MODEL.md`

When using `threat-model` mode in an application repository:

1. Store your diagram alongside your threat register (e.g., `docs/security/architecture-dfd.drawio` and `THREAT_MODEL.md`).
2. Label every data flow sequentially (`F1`, `F2`, ...) with protocol, authentication, and data classification.
3. Add a `TM-NNN [S/T/R/I/D/E]` badge on the `Threat Badges` layer for each identified threat and link it to a matching row in `THREAT_MODEL.md`:

```markdown
| Threat ID | STRIDE | DFD Target | Threat | Mitigation | Status |
| --- | --- | --- | --- | --- | --- |
| TM-001 | S, D | F1 -> P1 (Edge WAF / API GW) | Credential stuffing or L7 flood | WAF managed rules, rate limits, MFA/OIDC | Mitigated |
| TM-005 | I, T | D1 (Primary PostgreSQL) | Cross-tenant PII leak or tampering | Private VPC, TLS 1.3, RLS, KMS encryption | Mitigated |
```

4. Gate pull requests in CI by running `validate-diagram.mjs docs/security/architecture-dfd.drawio --mode threat-model --strict`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for instructions on adding icons, refreshing catalogs from Draw.io, authoring new overlays, and running tests.

## License

[MIT](LICENSE)
