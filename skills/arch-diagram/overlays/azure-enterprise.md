# Microsoft Azure Enterprise Architecture Overlay

Visual standards, Cloud Adoption Framework (CAF) / Landing Zone hierarchy, colour palette, and service conventions for `azure` mode diagrams.

## 1. Container Nesting Hierarchy

Follow strict Microsoft Azure CAF containment order (outermost to innermost):

1. **Microsoft Entra Tenant / Management Group** (`azure.group.tenant`)
   - Solid Azure Blue border `#0078D4` (`strokeWidth=2`), light slate fill `#F8FAFC`.
2. **Azure Subscription** (`azure.group.subscription`)
   - Dashed Azure Blue border `#0078D4` (`dashed=1;dashPattern=8 4`), pale tint `#F0F6FC`.
   - Separate **Platform / Connectivity Subscription (Hub)** from **Workload / Application Subscription (Spoke)** when depicting enterprise Landing Zones.
3. **Virtual Network (VNet)** (`azure.group.vnet`)
   - Solid royal blue border `#2563EB` (`strokeWidth=1.5`), soft blue fill `#EFF6FF`.
   - Always include CIDR in header when known (e.g., `Spoke VNet — Prod Web (10.10.0.0/16)`).
4. **Subnet** (`azure.group.subnet`)
   - Dashed sky-blue border `#0EA5E9` (`dashed=1;dashPattern=6 3`), white fill `#FFFFFF`.
   - Include CIDR and attached NSG/UDR in header (e.g., `snet-app (10.10.1.0/24) • NSG`).
5. **Resource Group** (`azure.group.resource_group`) — optional when illustrating logical lifecycle grouping for PaaS resources outside VNets.

## 2. Official Azure Palette

| Role | Stroke | Fill | Font |
| --- | --- | --- | --- |
| Tenant / Platform | `#0078D4` | `#F8FAFC` | `#0F172A` |
| Subscription | `#0078D4` | `#F0F6FC` | `#005A9E` |
| Hub / Spoke VNet | `#2563EB` | `#EFF6FF` | `#1E40AF` |
| Subnet | `#0EA5E9` | `#FFFFFF` | `#0369A1` |
| PaaS / Private Link Zone | `#0284C7` | `#F0F9FF` | `#0C4A6E` |
| Identity & Security Governance | `#7C3AED` | `#F5F3FF` | `#5B21B6` |
| Monitoring & SecOps | `#0F766E` | `#F0FDFA` | `#115E59` |
| Primary Ingress Flow | `#0078D4` | — | `#0F172A` |
| Private Link / VNet Peering | `#0284C7` | — | `#0C4A6E` |
| Auth / Telemetry (Dashed) | `#64748B` | — | `#334155` |

## 3. Standard Left-to-Right Tier Layout

1. **Column 1 — External & Edge**: Users/Clients, Azure DNS (`img/lib/azure2/networking/DNS_Zones.svg`), Azure Front Door + WAF (`img/lib/azure2/networking/Front_Doors.svg`).
2. **Column 2 — Connectivity Hub VNet**: Azure Firewall (`img/lib/azure2/networking/Firewalls.svg`), Azure Bastion (`img/lib/azure2/networking/Bastions.svg`), Application Gateway (`img/lib/azure2/networking/Application_Gateways.svg`), VPN / ExpressRoute Gateway (`img/lib/azure2/networking/Virtual_Network_Gateways.svg` / `ExpressRoute_Circuits.svg`).
3. **Column 3 — Application Spoke VNet**:
   - Delegated Compute Subnet: App Service (`img/lib/azure2/app_services/App_Services.svg`), AKS (`img/lib/azure2/containers/Kubernetes_Services.svg`), Functions (`img/lib/azure2/compute/Function_Apps.svg`), or Container Apps (`img/lib/azure2/other/Worker_Container_App.svg`).
   - Private Endpoint Subnet (`snet-pe`): Azure Private Endpoint (`img/lib/azure2/networking/Private_Endpoint.svg`) icons terminating private traffic into PaaS services.
4. **Column 4 — Private PaaS Data & Secrets**: Azure SQL Database (`img/lib/azure2/databases/SQL_Database.svg`), Cosmos DB (`img/lib/azure2/databases/Azure_Cosmos_DB.svg`), Storage Account (`img/lib/azure2/storage/Storage_Accounts.svg`), Azure Key Vault (`img/lib/azure2/security/Key_Vaults.svg`) — all with public network access disabled, accessed via Private Endpoints.
5. **Right Sidebar / Bottom Governance Band — Identity, Security & Observability**:
   - Microsoft Entra ID (`img/lib/azure2/identity/Azure_Active_Directory.svg`) + Managed Identities (`img/lib/azure2/identity/Managed_Identities.svg`)
   - Microsoft Defender for Cloud (`img/lib/azure2/security/Azure_Defender.svg`)
   - Microsoft Sentinel (`img/lib/azure2/security/Azure_Sentinel.svg`)
   - Log Analytics Workspace (`img/lib/azure2/management_governance/Log_Analytics_Workspaces.svg`) / Azure Monitor (`img/lib/azure2/management_governance/Monitor.svg`)

## 4. Enterprise Azure Conventions

- Always show **Private Endpoints** explicitly when compute accesses PaaS databases, Storage, or Key Vault in private-only production designs.
- Label **VNet Peering** edges clearly (`VNet Peering (Hub <-> Spoke)`).
- Label **Managed Identity** authentication on flows to Key Vault, SQL, and Storage rather than implying static connection strings.
- Never use legacy `img/lib/azure/...` (Azure v1) paths; always verify `img/lib/azure2/...` paths via `icon-catalog.mjs`.
