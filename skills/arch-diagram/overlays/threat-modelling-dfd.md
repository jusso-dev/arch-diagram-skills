# STRIDE Threat-Modelling Data Flow Diagram (DFD) Overlay

Standards for Yourdon/DeMarco Data Flow Diagrams (Level 0 Context & Level 1 Detailed) and STRIDE threat annotation in `threat-model` mode.

## 1. DFD Levels

- **Level 0 (Context Diagram)**: Single central system Multi-Process surrounded by External Entities, primary Trust Boundary, and high-level numbered flows. Use for executive threat framing.
- **Level 1 (Detailed Decomposition — Default)**: Breaks the system into distinct Processes (Web Frontend, API Gateway, Auth Service, Core Worker, Billing Service), Data Stores (Primary DB, Object Storage, Secrets Vault, Audit Log), nested Trust Boundaries, numbered Data Flows, and STRIDE callout badges.

## 2. Canonical Yourdon/DeMarco Shapes (`catalog/dfd-shapes.json`)

| Element | Catalog ID | Visual Form | Labelling Convention |
| --- | --- | --- | --- |
| External Entity | `dfd.entities.external_entity` | Sharp rectangle (`#F1F5F9` fill, `#334155` border) | `E1: Customer Browser` |
| Threat Actor (optional) | `dfd.entities.threat_actor` | Red-bordered hexagon (`#FEF2F2` fill, `#B91C1C` border) | `A1: External Attacker` |
| Process | `dfd.processes.process` | Circle / Ellipse (`#EFF6FF` fill, `#1D4ED8` border) | `P1: API Gateway` |
| Multi-Process | `dfd.processes.multi_process` | Double Ellipse (`#DBEAFE` fill, `#1E40AF` border) | `P2: Microservices Cluster` |
| Data Store | `dfd.data_stores.data_store` | Open-sided parallel horizontal lines (`#ECFDF5` fill, `#047857` border) | `D1: PostgreSQL (PII)` |
| Secrets / Key Store | `dfd.data_stores.secret_store` | Open-sided parallel lines (`#FEF3C7` fill, `#B45309` border) | `D3: KMS / Secrets Vault` |
| Trust Boundary | `dfd.boundaries.trust_boundary` | Red dashed container (`#DC2626`, `dashed=1;dashPattern=8 4`) | `TB-1: Public Internet / Edge Trust Boundary` |
| Inner Trust Boundary | `dfd.boundaries.sub_trust_boundary` | Orange dashed container (`#EA580C`, `dashed=1;dashPattern=6 3`) | `TB-2: Private Data Tier Boundary` |

## 3. Mandatory Numbered Data Flow Format

Every edge in `threat-model` mode MUST:
1. Be numbered sequentially: `F1`, `F2`, `F3`, ...
2. State **protocol/transport**, **authentication**, and **data classification** where relevant:
   - Example: `F1: HTTPS/TLS 1.3 + OIDC JWT (Session/API)`
   - Example: `F4: TLS 1.3 + mTLS (PII Write)`
   - Example: `F6: HTTPS + Managed Identity (DB Credentials)`
3. Use `dfd.flows.sensitive_flow` (`#B91C1C`) for flows carrying credentials, signing keys, payment tokens, or regulated PII across a Trust Boundary.
4. Never draw a direct edge between two Data Stores or two External Entities without a mediating Process (strict DFD rule).

## 4. STRIDE Threat Callout Badge System

Place pill badges (`dfd.threats.stride_badge` or category-specific badges) on the dedicated `Threat Badges` layer adjacent to the threatened process, store, or boundary crossing — **never overlapping the target node or edge label**:

- Format: `TM-NNN [Categories]` where categories use single-letter codes:
  - `[S]` **Spoofing** (identity / auth bypass)
  - `[T]` **Tampering** (input, payload, or storage integrity)
  - `[R]` **Repudiation** (missing tamper-evident audit logs)
  - `[I]` **Information Disclosure** (PII/secret leakage, overly permissive reads)
  - `[D]` **Denial of Service** (rate-limit/resource exhaustion)
  - `[E]` **Elevation of Privilege** (RBAC/tenant isolation bypass, SSRF, RCE)
- Examples: `TM-001 [S/D]`, `TM-002 [T/E]`, `TM-003 [I/T]`, `TM-004 [R/I]`.

## 5. Pairing with `THREAT_MODEL.md`

Every `TM-NNN` badge in the `.drawio` DFD MUST map 1-to-1 to a row in the repository's `THREAT_MODEL.md` threat register:

| Threat ID | STRIDE | Element / Flow | Threat Description | Mitigation / Control | Status |
| --- | --- | --- | --- | --- | --- |
| `TM-001` | S, D | `F1 -> P1 (Edge WAF / API GW)` | Credential stuffing or L7 volumetric flood | Rate limiting, WAF managed rules, MFA/OIDC | Mitigated |
| `TM-002` | T, E | `P2 (Core API)` | Broken object-level authorization (BOLA) across tenants | Tenant-scoped claims + PostgreSQL RLS | In Progress |
| `TM-003` | I, T | `D1 (Customer DB)` | Unauthorized PII exfiltration or tampering | Private VPC access, TLS 1.3, KMS encryption, least-privilege IAM | Mitigated |

## 6. Validation Requirements

`validate-diagram.mjs --mode threat-model` enforces:
- At least one dashed red Trust Boundary (`MISSING_TRUST_BOUNDARY`).
- Every edge label numbered with `F<n>` or `<n>:` (`UNNUMBERED_DFD_FLOW`).
- At least one `TM-<n> [S/T/R/I/D/E]` callout badge (`MISSING_STRIDE_BADGES`).
- Zero overlapping badges, nodes, or boundaries.
