# Visual Craft & Design Floor Standards

Non-negotiable layout, typography, routing, and accessibility rules applied to every diagram regardless of cloud provider or mode.

## 1. Grid, Sizing & Spacing

- **Grid snap**: Every `(x, y, width, height)` coordinate MUST align to a **10px grid** (`gridSize="10"`).
- **Consistent icon sizing**:
  - Azure2 service icons: max dimension `60px` with `aspect=fixed` (use catalog `defaultWidth x defaultHeight`).
  - AWS4 service icons (`resourceIcon`): `64x64` (sub-resource shapes: `56x56`).
  - DFD shapes: External Entities `140x70`, Processes `130x90`, Data Stores `150x64`, STRIDE badges `96x24` to `110x24`.
- **Container padding**:
  - Top header reserve: `>= 40px` below container top border before first child vertex.
  - Inner left/right margin: `>= 24px` (prefer `30px`).
  - Inner bottom margin: `>= 40px` below the last row of cloud icons (leaves room for bottom-aligned labels!).
- **Sibling node clearance**:
  - Horizontal center-to-center spacing between adjacent icon nodes: `>= 150px` (minimum `80px` gap between icon bounding boxes so 2-line labels never collide).
  - Vertical spacing between icon rows: `>= 110px` from top of row N to top of row N+1 (minimum `50px` gap below icon box for multi-line labels).
- **Container corner radius**: Whenever `rounded=1` is used on a container, ALWAYS include `absoluteArcSize=1;arcSize=12;` (or `arcSize=10;`) so large containers keep crisp architectural corners instead of percentage-based pill curves that clip top-left headers.
- **Routing gutters**:
  - Leave `>= 40px` between adjacent containers and `>= 60px` between major architectural tiers so orthogonal edges route cleanly through open channels.

## 2. Typography & Label Hygiene

- **Font family**: Clean sans-serif (`Helvetica` / `Arial` / Draw.io default); never mix decorative fonts.
- **Minimum font sizes**:
  - Diagram title: `18px–20px` bold (`#0F172A`).
  - Diagram subtitle / metadata: `11px–12px` regular (`#475569`).
  - Top-level container headers (Cloud / Subscription / Region / Trust Boundary): `12px–13px` bold.
  - Nested container headers (VNet / VPC / Subnet / AZ): `11px–12px` bold.
  - Node labels: `11px–12px` (`#0F172A` or `#1E293B`), max 2–3 concise lines, max ~24 characters per line.
  - Edge labels: `10px` (`#0F172A`), ALWAYS with `labelBackgroundColor=#FFFFFF;` so lines never strike through text.
  - STRIDE callout badges: `10px` bold.
  - Footer / Legend items: `10px–11px`.
- **Contrast**: Minimum WCAG AA contrast (`>= 4.5:1`) for all label text against its background fill. Never place light grey text on tinted containers.

## 3. Edge Routing Rules

- **Orthogonal routing only**: Every edge MUST include:
  ```
  edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;labelBackgroundColor=#FFFFFF;
  ```
- **No unlabelled flows**: Every arrow MUST state what travels across it (protocol, port, auth, or flow ID).
- **No crossing boxes or bottom labels**: Use explicit `exitX`, `exitY`, `entryX`, `entryY` anchors and `<Array as="points">` waypoints to route around containers and sibling nodes. For cloud icons with `verticalLabelPosition=bottom`, avoid exiting `exitX=0.5;exitY=1` directly downward through the label text; exit via left/right ports (`exitX=0`/`exitX=1`) into a clean vertical gutter instead.
- **Semantic line styles**:
  - Solid dark slate (`#1E293B`, `strokeWidth=1.5`): primary synchronous request/data flow.
  - Solid cloud accent (`#0078D4` Azure / `#232F3E` AWS, `strokeWidth=1.8`): primary user ingress path.
  - Dashed (`dashed=1;dashPattern=6 4;strokeColor=#475569;`): control plane, identity/auth verification, telemetry/logging, or async event flow.
  - Red solid/bold (`#B91C1C`, `strokeWidth=1.8`): high-sensitivity PII/secret transfer or cross-trust-boundary alert flow.

## 4. Mandatory Enterprise Chrome

Every finished diagram MUST contain:
1. **Title Block** (top banner):
   - System / Architecture Title
   - Scope & Pattern (e.g., `Azure Hub-and-Spoke Landing Zone — Production Web Platform`)
   - Right-aligned metadata badge: `Version`, `Date`, `Classification` (e.g., `v1.0 | 2026-12-18 | Internal`).
2. **Legend** (bottom panel):
   - Explains every container border style, line style (sync vs async/telemetry vs private link), and any badges (NSG, Private Endpoint, STRIDE categories).
3. **Layer Discipline**:
   - Place elements cleanly across Draw.io layers (`Background / Boundaries`, `Containers`, `Nodes`, `Connections`, `Threat Badges`, `Title & Legend`) so reviewers can toggle overlays in Draw.io Desktop or Confluence.
