# Hybrid & Multi-Cloud Architecture Overlay

Visual standards for diagrams spanning two or more environments: Microsoft Azure, AWS, Cloudflare Edge, On-Premises data centres, and third-party SaaS (`hybrid` mode).

## 1. Environment Zone Partitioning

Assign each environment a distinct top-level container band with clear visual contrast so readers immediately identify provider boundaries:

| Environment | Container Style | Border | Fill |
| --- | --- | --- | --- |
| **On-Premises / Corporate DC** | `azure.group.on_premises` or `aws.group.corporate_data_center` | `#475569` dashed | `#F1F5F9` |
| **Cloudflare Edge / Zero Trust** | Rounded container (`strokeWidth=1.8`) | `#F38020` solid | `#FFF7ED` |
| **Microsoft Azure** | `azure.group.tenant` / `azure.group.subscription` | `#0078D4` solid/dashed | `#F0F6FC` |
| **Amazon Web Services (AWS)** | `aws.group.aws_cloud` -> `aws.group.region` | `#232F3E` solid | `#FAFAFA` |
| **Third-Party SaaS / External IdP** | Rounded container (`dashed=1`) | `#64748B` dashed | `#F8FAFC` |

## 2. Cross-Cloud & Hybrid Connectivity Conventions

Always make transport encryption, routing path, and peering explicit on cross-boundary edges:

- **Private WAN / Dedicated Interconnect** (`strokeWidth=2.2`, `#0F766E` teal solid):
  - Azure ExpressRoute (`img/lib/azure2/networking/ExpressRoute_Circuits.svg`)
  - AWS Direct Connect (`aws.networking.direct_connect`)
  - Label with bandwidth/peering type: `ExpressRoute Private Peering (1 Gbps, BGP)`.
- **Encrypted Tunnel over Internet** (`strokeWidth=1.8`, `#7C3AED` purple dashed):
  - Azure VPN Gateway (`img/lib/azure2/networking/Virtual_Network_Gateways.svg`) <-> AWS Site-to-Site VPN (`aws.networking.site_to_site_vpn`)
  - Cloudflare Tunnel (`cloudflared`) — label `Outbound mTLS Tunnel (QUIC/443)` with no inbound public ports.
- **Federated Identity & SSO** (`strokeWidth=1.5`, `#475569` slate dashed):
  - Microsoft Entra ID (`img/lib/azure2/identity/Azure_Active_Directory.svg`) -> AWS IAM Identity Center / AWS IAM OIDC Federation (`aws.security_identity_compliance.identity_and_access_management`).
  - Label exact protocol: `SAML 2.0 / OIDC Federation (Short-lived STS Tokens)`.

## 3. Handling Non-Azure/AWS Services (Cloudflare, SaaS, On-Prem)

- Use official Azure2 icons inside the Azure zone and official AWS4 icons inside the AWS zone — never mix styles inside a provider's own boundary.
- For **Cloudflare** (DNS, WAF, Zero Trust Access, Workers, R2, Tunnel) and **SaaS** services (GitHub, Datadog, PagerDuty, Stripe, Okta) where Draw.io has no Azure2/AWS4 icon:
  - Use clean, uniform rounded service cards (`rounded=1;whiteSpace=wrap;html=1;strokeWidth=1.5;fontSize=11;fontStyle=1;`) colour-coded to their zone (`#F38020`/`#FFF7ED` for Cloudflare; `#475569`/`#FFFFFF` for SaaS) with clear service name + role subtitle.
  - Never invent fake `img/lib/azure2/...` or `mxgraph.aws4.*` paths for non-Azure/AWS services.

## 4. Layout Topology for Multi-Cloud

Use a clean **3-column or 2x2 zonal layout** with a central **Connectivity & Identity Spine**:
- **Left**: Users, On-Premises DC, Cloudflare Edge / Zero Trust.
- **Center-Top**: Primary Cloud (e.g., Azure Landing Zone).
- **Center-Bottom** (or **Right**): Secondary Cloud (e.g., AWS Workload Account).
- **Shared Spine / Sidebar**: Federated Identity (Entra ID), Central SIEM/Observability (Sentinel / Log Analytics), and DNS resolution (`Azure DNS Private Resolver` <-> `Route 53 Resolver`).
