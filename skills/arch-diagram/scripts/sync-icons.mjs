#!/usr/bin/env node
/**
 * sync-icons.mjs — Maintainer script to build/verify azure-icons.json and aws-icons.json
 * directly from Draw.io's official Azure2 SVG library and AWS4 sidebar definitions.
 *
 * Sources supported (zero external npm dependencies, Node 20+ built-ins only):
 *   1. Local Draw.io Desktop installation (app.asar) — default if present
 *   2. Official jgraph/drawio GitHub repository (--from-github)
 *
 * Usage:
 *   node skills/arch-diagram/scripts/sync-icons.mjs [--asar <path>] [--from-github] [--check]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_DIR = path.resolve(__dirname, "..", "catalog");

const DEFAULT_ASAR_PATHS = [
  "/Applications/draw.io.app/Contents/Resources/app.asar",
  "/opt/drawio/resources/app.asar",
  "C:\\Program Files\\draw.io\\resources\\app.asar",
];

// Curated enterprise Azure overrides: official display name + search aliases + preferred category
const AZURE_CURATED = {
  "img/lib/azure2/identity/Azure_Active_Directory.svg": {
    name: "Microsoft Entra ID (Azure AD)",
    aliases: ["entra", "entra id", "azure ad", "aad", "active directory", "idp", "sso", "identity provider"],
  },
  "img/lib/azure2/identity/Entra_ID_Protection.svg": {
    name: "Microsoft Entra ID Protection",
    aliases: ["entra id protection", "aad identity protection"],
  },
  "img/lib/azure2/identity/Entra_Managed_Identities.svg": {
    name: "Entra Managed Identities",
    aliases: ["managed identity", "msi", "uami", "sami", "workload identity"],
  },
  "img/lib/azure2/identity/Managed_Identities.svg": {
    name: "Azure Managed Identities",
    aliases: ["managed identity", "msi", "system assigned", "user assigned"],
  },
  "img/lib/azure2/identity/App_Registrations.svg": {
    name: "Entra App Registrations",
    aliases: ["app registration", "service principal", "oidc client", "oauth app"],
  },
  "img/lib/azure2/identity/Enterprise_Applications.svg": {
    name: "Entra Enterprise Applications",
    aliases: ["enterprise app", "service principal", "sso app"],
  },
  "img/lib/azure2/identity/Entra_Privileged_Identity_Management.svg": {
    name: "Entra Privileged Identity Management (PIM)",
    aliases: ["pim", "jit", "privileged access"],
  },
  "img/lib/azure2/security/Azure_Sentinel.svg": {
    name: "Microsoft Sentinel",
    aliases: ["sentinel", "azure sentinel", "siem", "soar", "secops"],
  },
  "img/lib/azure2/security/Azure_Defender.svg": {
    name: "Microsoft Defender for Cloud",
    aliases: ["defender", "defender for cloud", "mdc", "cspm", "cwpp", "security center"],
  },
  "img/lib/azure2/security/Security_Center.svg": {
    name: "Microsoft Defender for Cloud (Security Center)",
    aliases: ["security center", "defender for cloud", "posture"],
  },
  "img/lib/azure2/security/Key_Vaults.svg": {
    name: "Azure Key Vault",
    aliases: ["key vault", "akv", "secrets", "certificates", "hsm", "kms"],
  },
  "img/lib/azure2/security/Conditional_Access.svg": {
    name: "Entra Conditional Access",
    aliases: ["conditional access", "ca policy", "zero trust"],
  },
  "img/lib/azure2/networking/Front_Doors.svg": {
    name: "Azure Front Door",
    aliases: ["front door", "afd", "global load balancer", "cdn", "edge waf"],
  },
  "img/lib/azure2/networking/Web_Application_Firewall_Policies_WAF.svg": {
    name: "Azure Web Application Firewall (WAF)",
    aliases: ["waf", "web application firewall", "owasp"],
  },
  "img/lib/azure2/networking/Application_Gateways.svg": {
    name: "Azure Application Gateway",
    aliases: ["application gateway", "app gateway", "appgw", "agw", "l7 load balancer", "ingress"],
  },
  "img/lib/azure2/networking/Firewalls.svg": {
    name: "Azure Firewall",
    aliases: ["firewall", "azfw", "egress firewall", "hub firewall", "nva"],
  },
  "img/lib/azure2/networking/Bastions.svg": {
    name: "Azure Bastion",
    aliases: ["bastion", "jumpbox", "rdp", "ssh"],
  },
  "img/lib/azure2/networking/Virtual_Networks.svg": {
    name: "Azure Virtual Network (VNet)",
    aliases: ["vnet", "virtual network", "hub vnet", "spoke vnet"],
  },
  "img/lib/azure2/networking/Subnet.svg": {
    name: "Azure Subnet",
    aliases: ["subnet", "snet", "delegated subnet"],
  },
  "img/lib/azure2/networking/Private_Endpoint.svg": {
    name: "Azure Private Endpoint",
    aliases: ["private endpoint", "pe", "private link", "privatelink"],
  },
  "img/lib/azure2/networking/Private_Link.svg": {
    name: "Azure Private Link",
    aliases: ["private link", "pls", "private endpoint"],
  },
  "img/lib/azure2/networking/Network_Security_Groups.svg": {
    name: "Network Security Group (NSG)",
    aliases: ["nsg", "network security group", "firewall rules", "acl"],
  },
  "img/lib/azure2/networking/Load_Balancers.svg": {
    name: "Azure Load Balancer",
    aliases: ["load balancer", "alb", "ilb", "l4 load balancer"],
  },
  "img/lib/azure2/networking/NAT.svg": {
    name: "Azure NAT Gateway",
    aliases: ["nat gateway", "nat", "outbound nat", "egress"],
  },
  "img/lib/azure2/networking/ExpressRoute_Circuits.svg": {
    name: "Azure ExpressRoute",
    aliases: ["expressroute", "er", "private wan", "hybrid connectivity"],
  },
  "img/lib/azure2/networking/Virtual_Network_Gateways.svg": {
    name: "Azure VPN Gateway",
    aliases: ["vpn gateway", "vpngw", "s2s vpn", "site to site", "p2s"],
  },
  "img/lib/azure2/networking/DNS_Zones.svg": {
    name: "Azure DNS",
    aliases: ["dns", "dns zone", "private dns"],
  },
  "img/lib/azure2/networking/DNS_Private_Resolver.svg": {
    name: "Azure DNS Private Resolver",
    aliases: ["private dns resolver", "dns resolver", "hybrid dns"],
  },
  "img/lib/azure2/networking/DDoS_Protection_Plans.svg": {
    name: "Azure DDoS Protection",
    aliases: ["ddos", "ddos protection"],
  },
  "img/lib/azure2/networking/Route_Tables.svg": {
    name: "Azure Route Table (UDR)",
    aliases: ["route table", "udr", "user defined route"],
  },
  "img/lib/azure2/app_services/App_Services.svg": {
    name: "Azure App Service",
    aliases: ["app service", "web app", "webapp", "paas web", "api app"],
  },
  "img/lib/azure2/app_services/App_Service_Plans.svg": {
    name: "Azure App Service Plan",
    aliases: ["app service plan", "asp"],
  },
  "img/lib/azure2/app_services/API_Management_Services.svg": {
    name: "Azure API Management (APIM)",
    aliases: ["apim", "api management", "api gateway"],
  },
  "img/lib/azure2/compute/Function_Apps.svg": {
    name: "Azure Functions",
    aliases: ["functions", "function app", "serverless", "faas"],
  },
  "img/lib/azure2/compute/Virtual_Machine.svg": {
    name: "Azure Virtual Machine (VM)",
    aliases: ["vm", "virtual machine", "iaas", "compute"],
  },
  "img/lib/azure2/compute/VM_Scale_Sets.svg": {
    name: "Azure Virtual Machine Scale Sets (VMSS)",
    aliases: ["vmss", "scale set", "autoscaling vm"],
  },
  "img/lib/azure2/containers/Kubernetes_Services.svg": {
    name: "Azure Kubernetes Service (AKS)",
    aliases: ["aks", "kubernetes", "k8s", "cluster"],
  },
  "img/lib/azure2/containers/Container_Registries.svg": {
    name: "Azure Container Registry (ACR)",
    aliases: ["acr", "container registry", "docker registry", "oci"],
  },
  "img/lib/azure2/containers/Container_Instances.svg": {
    name: "Azure Container Instances (ACI)",
    aliases: ["aci", "container instance"],
  },
  "img/lib/azure2/databases/SQL_Database.svg": {
    name: "Azure SQL Database",
    aliases: ["azure sql", "sql database", "sqldb", "mssql", "rdbms"],
  },
  "img/lib/azure2/databases/SQL_Managed_Instance.svg": {
    name: "Azure SQL Managed Instance",
    aliases: ["sql mi", "managed instance"],
  },
  "img/lib/azure2/databases/Azure_Database_PostgreSQL_Server.svg": {
    name: "Azure Database for PostgreSQL",
    aliases: ["postgres", "postgresql", "pg", "flexible server"],
  },
  "img/lib/azure2/databases/Azure_Database_MySQL_Server.svg": {
    name: "Azure Database for MySQL",
    aliases: ["mysql"],
  },
  "img/lib/azure2/databases/Azure_Cosmos_DB.svg": {
    name: "Azure Cosmos DB",
    aliases: ["cosmos", "cosmos db", "nosql", "documentdb"],
  },
  "img/lib/azure2/databases/Cache_Redis.svg": {
    name: "Azure Cache for Redis",
    aliases: ["redis", "cache", "in-memory cache"],
  },
  "img/lib/azure2/databases/Data_Factory.svg": {
    name: "Azure Data Factory (ADF)",
    aliases: ["adf", "data factory", "etl", "pipeline"],
  },
  "img/lib/azure2/storage/Storage_Accounts.svg": {
    name: "Azure Storage Account",
    aliases: ["storage account", "blob storage", "adls", "azure files", "table storage", "queue storage"],
  },
  "img/lib/azure2/storage/Recovery_Services_Vaults.svg": {
    name: "Azure Recovery Services Vault",
    aliases: ["backup", "azure backup", "asr", "site recovery", "dr"],
  },
  "img/lib/azure2/integration/Service_Bus.svg": {
    name: "Azure Service Bus",
    aliases: ["service bus", "asb", "message queue", "pub sub", "topic"],
  },
  "img/lib/azure2/integration/Event_Grid_Topics.svg": {
    name: "Azure Event Grid",
    aliases: ["event grid", "eventing", "webhook router"],
  },
  "img/lib/azure2/analytics/Event_Hubs.svg": {
    name: "Azure Event Hubs",
    aliases: ["event hubs", "kafka", "streaming", "telemetry ingestion"],
  },
  "img/lib/azure2/integration/Logic_Apps.svg": {
    name: "Azure Logic Apps",
    aliases: ["logic apps", "workflow", "orchestration"],
  },
  "img/lib/azure2/management_governance/Monitor.svg": {
    name: "Azure Monitor",
    aliases: ["monitor", "azure monitor", "metrics", "alerts", "observability"],
  },
  "img/lib/azure2/management_governance/Log_Analytics_Workspaces.svg": {
    name: "Log Analytics Workspace",
    aliases: ["log analytics", "law", "kql", "logs", "central logging"],
  },
  "img/lib/azure2/devops/Application_Insights.svg": {
    name: "Application Insights",
    aliases: ["app insights", "apm", "tracing", "opentelemetry"],
  },
  "img/lib/azure2/devops/Azure_DevOps.svg": {
    name: "Azure DevOps",
    aliases: ["ado", "azure devops", "pipelines", "ci cd"],
  },
  "img/lib/azure2/management_governance/Policy.svg": {
    name: "Azure Policy",
    aliases: ["policy", "guardrails", "governance", "compliance"],
  },
  "img/lib/azure2/ai_machine_learning/Azure_OpenAI.svg": {
    name: "Azure OpenAI Service",
    aliases: ["openai", "aoai", "llm", "gpt", "genai"],
  },
  "img/lib/azure2/ai_machine_learning/AI_Foundry.svg": {
    name: "Azure AI Foundry",
    aliases: ["ai foundry", "ai studio", "ml"],
  },
  "img/lib/azure2/general/Subscriptions.svg": {
    name: "Azure Subscription",
    aliases: ["subscription", "sub", "landing zone"],
  },
  "img/lib/azure2/general/Resource_Groups.svg": {
    name: "Azure Resource Group",
    aliases: ["resource group", "rg"],
  },
  "img/lib/azure2/general/Management_Groups.svg": {
    name: "Azure Management Group",
    aliases: ["management group", "mg", "caf hierarchy"],
  },
  "img/lib/azure2/other/Worker_Container_App.svg": {
    name: "Azure Container Apps",
    aliases: ["container apps", "aca", "serverless containers"],
  },
  "img/lib/azure2/other/Container_Apps_Environments.svg": {
    name: "Azure Container Apps Environment",
    aliases: ["aca environment", "container apps env"],
  },
};

// Curated enterprise AWS overrides by resIcon / shape identifier
const AWS_CURATED = {
  cloudfront: { name: "Amazon CloudFront", aliases: ["cloudfront", "cdn", "edge distribution"] },
  waf: { name: "AWS WAF", aliases: ["waf", "web application firewall", "owasp"] },
  shield: { name: "AWS Shield", aliases: ["shield", "ddos", "ddos protection"] },
  route_53: { name: "Amazon Route 53", aliases: ["route 53", "route53", "r53", "dns"] },
  api_gateway: { name: "Amazon API Gateway", aliases: ["api gateway", "apigw", "rest api", "http api", "websocket api"] },
  lambda: { name: "AWS Lambda", aliases: ["lambda", "serverless", "faas", "function"] },
  ec2: { name: "Amazon EC2", aliases: ["ec2", "virtual machine", "vm", "instance", "compute"] },
  elastic_kubernetes_service: { name: "Amazon EKS", aliases: ["eks", "kubernetes", "k8s"] },
  elastic_container_service: { name: "Amazon ECS", aliases: ["ecs", "containers"] },
  fargate: { name: "AWS Fargate", aliases: ["fargate", "serverless containers"] },
  elastic_container_registry: { name: "Amazon ECR", aliases: ["ecr", "container registry", "docker registry"] },
  elastic_load_balancing: { name: "Elastic Load Balancing (ELB)", aliases: ["elb", "load balancer"] },
  application_load_balancer: { name: "Application Load Balancer (ALB)", aliases: ["alb", "application load balancer", "l7 lb", "ingress"] },
  network_load_balancer: { name: "Network Load Balancer (NLB)", aliases: ["nlb", "network load balancer", "l4 lb"] },
  nat_gateway: { name: "NAT Gateway", aliases: ["nat gateway", "nat", "egress"] },
  internet_gateway: { name: "Internet Gateway (IGW)", aliases: ["igw", "internet gateway"] },
  transit_gateway: { name: "AWS Transit Gateway (TGW)", aliases: ["tgw", "transit gateway", "hub networking"] },
  direct_connect: { name: "AWS Direct Connect", aliases: ["direct connect", "dx", "private wan", "hybrid"] },
  site_to_site_vpn: { name: "AWS Site-to-Site VPN", aliases: ["vpn", "s2s vpn", "ipsec"] },
  vpc: { name: "Amazon VPC", aliases: ["vpc", "virtual private cloud"] },
  endpoints: { name: "VPC Endpoint (PrivateLink)", aliases: ["vpc endpoint", "vpce", "privatelink", "interface endpoint", "gateway endpoint"] },
  dynamodb: { name: "Amazon DynamoDB", aliases: ["dynamodb", "ddb", "nosql", "key value"] },
  rds: { name: "Amazon RDS", aliases: ["rds", "relational database", "postgres", "mysql", "sql"] },
  aurora: { name: "Amazon Aurora", aliases: ["aurora", "aurora postgres", "aurora mysql", "serverless db"] },
  elasticache: { name: "Amazon ElastiCache", aliases: ["elasticache", "redis", "valkey", "memcached", "cache"] },
  s3: { name: "Amazon S3", aliases: ["s3", "simple storage service", "object storage", "bucket"] },
  efs: { name: "Amazon EFS", aliases: ["efs", "nfs", "shared file system"] },
  ebs: { name: "Amazon EBS", aliases: ["ebs", "block storage", "volume"] },
  sqs: { name: "Amazon SQS", aliases: ["sqs", "queue", "message queue", "dlq"] },
  sns: { name: "Amazon SNS", aliases: ["sns", "pub sub", "notifications", "topic"] },
  eventbridge: { name: "Amazon EventBridge", aliases: ["eventbridge", "event bus", "cloudwatch events"] },
  step_functions: { name: "AWS Step Functions", aliases: ["step functions", "sfn", "workflow", "state machine"] },
  cognito: { name: "Amazon Cognito", aliases: ["cognito", "user pool", "oidc", "auth", "idp"] },
  identity_and_access_management: { name: "AWS IAM", aliases: ["iam", "identity", "roles", "policies", "rbac"] },
  key_management_service: { name: "AWS KMS", aliases: ["kms", "encryption", "cmk", "key management"] },
  secrets_manager: { name: "AWS Secrets Manager", aliases: ["secrets manager", "secrets", "credentials"] },
  certificate_manager_3: { name: "AWS Certificate Manager (ACM)", aliases: ["acm", "tls", "ssl", "certificates", "certificate manager"] },
  guardduty: { name: "Amazon GuardDuty", aliases: ["guardduty", "threat detection", "ids"] },
  security_hub: { name: "AWS Security Hub", aliases: ["security hub", "cspm", "posture"] },
  cloudwatch_2: { name: "Amazon CloudWatch", aliases: ["cloudwatch", "logs", "metrics", "alarms", "monitoring", "observability"] },
  cloudtrail: { name: "AWS CloudTrail", aliases: ["cloudtrail", "audit log", "governance"] },
  x_ray: { name: "AWS X-Ray", aliases: ["x-ray", "xray", "distributed tracing"] },
  systems_manager: { name: "AWS Systems Manager (SSM)", aliases: ["ssm", "parameter store", "session manager"] },
  bedrock: { name: "Amazon Bedrock", aliases: ["bedrock", "llm", "genai", "foundation models"] },
  sagemaker: { name: "Amazon SageMaker", aliases: ["sagemaker", "ml", "machine learning"] },
  kinesis: { name: "Amazon Kinesis", aliases: ["kinesis", "streaming", "data stream"] },
  athena: { name: "Amazon Athena", aliases: ["athena", "serverless sql"] },
  opensearch_service: { name: "Amazon OpenSearch Service", aliases: ["opensearch", "elasticsearch", "search"] },
  user: { name: "User", aliases: ["user", "end user", "client", "browser"] },
  users: { name: "Users", aliases: ["users", "customers", "clients"] },
  client: { name: "Client / Browser", aliases: ["client", "browser", "web client", "desktop"] },
  mobile_client: { name: "Mobile Client", aliases: ["mobile", "ios", "android", "app"] },
  internet_alt2: { name: "Internet", aliases: ["internet", "public internet", "external"] },
  traditional_server: { name: "On-Premises Server", aliases: ["server", "on-prem", "legacy server"] },
  corporate_data_center: { name: "Corporate Data Center", aliases: ["on-prem", "data center", "dc"] },
};

// Verified Azure architectural container/group presets (for azure-icons.json)
const AZURE_GROUPS = [
  {
    id: "azure.group.tenant",
    name: "Azure Tenant / Management Group Container",
    category: "groups",
    kind: "group",
    aliases: ["tenant", "management group", "azure cloud", "root container", "caf"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rounded",
    style: "rounded=1;absoluteArcSize=1;arcSize=12;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=8;fillColor=#F8FAFC;strokeColor=#0078D4;strokeWidth=2;fontColor=#0F172A;fontStyle=1;fontSize=13;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;",
    defaultWidth: 960,
    defaultHeight: 540,
    fillColor: "#F8FAFC",
    strokeColor: "#0078D4",
  },
  {
    id: "azure.group.subscription",
    name: "Azure Subscription Container",
    category: "groups",
    kind: "group",
    aliases: ["subscription", "landing zone", "sub container"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rounded",
    style: "rounded=1;absoluteArcSize=1;arcSize=12;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=8;fillColor=#F0F6FC;strokeColor=#0078D4;strokeWidth=1.5;dashed=1;dashPattern=8 4;fontColor=#005A9E;fontStyle=1;fontSize=12;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;",
    defaultWidth: 680,
    defaultHeight: 420,
    fillColor: "#F0F6FC",
    strokeColor: "#0078D4",
  },
  {
    id: "azure.group.resource_group",
    name: "Azure Resource Group Container",
    category: "groups",
    kind: "group",
    aliases: ["resource group", "rg container"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rounded",
    style: "rounded=1;absoluteArcSize=1;arcSize=10;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=10;spacingTop=6;fillColor=#FFFFFF;strokeColor=#64748B;strokeWidth=1;dashed=1;dashPattern=4 4;fontColor=#334155;fontStyle=1;fontSize=11;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;",
    defaultWidth: 360,
    defaultHeight: 240,
    fillColor: "#FFFFFF",
    strokeColor: "#64748B",
  },
  {
    id: "azure.group.vnet",
    name: "Azure Virtual Network (VNet) Container",
    category: "groups",
    kind: "group",
    aliases: ["vnet", "virtual network", "hub vnet", "spoke vnet", "network boundary"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rounded",
    style: "rounded=1;absoluteArcSize=1;arcSize=10;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=8;fillColor=#EFF6FF;strokeColor=#2563EB;strokeWidth=1.5;fontColor=#1E40AF;fontStyle=1;fontSize=12;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;",
    defaultWidth: 520,
    defaultHeight: 360,
    fillColor: "#EFF6FF",
    strokeColor: "#2563EB",
  },
  {
    id: "azure.group.subnet",
    name: "Azure Subnet Container",
    category: "groups",
    kind: "group",
    aliases: ["subnet", "snet", "private subnet", "app subnet", "data subnet"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rounded",
    style: "rounded=1;absoluteArcSize=1;arcSize=10;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=10;spacingTop=6;fillColor=#FFFFFF;strokeColor=#0EA5E9;strokeWidth=1.2;dashed=1;dashPattern=6 3;fontColor=#0369A1;fontStyle=1;fontSize=11;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;",
    defaultWidth: 220,
    defaultHeight: 160,
    fillColor: "#FFFFFF",
    strokeColor: "#0EA5E9",
  },
  {
    id: "azure.group.on_premises",
    name: "On-Premises / Corporate Network Container",
    category: "groups",
    kind: "group",
    aliases: ["on-prem", "on premises", "corporate network", "data center", "hybrid"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rounded",
    style: "rounded=1;absoluteArcSize=1;arcSize=10;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=8;fillColor=#F1F5F9;strokeColor=#475569;strokeWidth=1.5;dashed=1;dashPattern=6 3;fontColor=#334155;fontStyle=1;fontSize=12;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;",
    defaultWidth: 260,
    defaultHeight: 220,
    fillColor: "#F1F5F9",
    strokeColor: "#475569",
  },
];

// Official verified AWS4 Group container presets (exact styles from Draw.io Sidebar-AWS4)
const AWS_GROUPS = [
  {
    id: "aws.group.aws_cloud",
    name: "AWS Cloud",
    category: "groups",
    kind: "group",
    aliases: ["aws cloud", "account", "aws account", "cloud boundary"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_aws_cloud_alt",
    shape: "mxgraph.aws4.group",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=12;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_aws_cloud_alt;strokeColor=#232F3E;fillColor=#FAFAFA;verticalAlign=top;align=left;spacingLeft=34;spacingTop=4;fontColor=#232F3E;dashed=0;",
    defaultWidth: 960,
    defaultHeight: 540,
    fillColor: "#FAFAFA",
    strokeColor: "#232F3E",
  },
  {
    id: "aws.group.region",
    name: "AWS Region",
    category: "groups",
    kind: "group",
    aliases: ["region", "aws region", "us-east-1", "ap-southeast-2", "eu-west-1"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_region",
    shape: "mxgraph.aws4.group",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=12;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_region;strokeColor=#00A4A6;fillColor=none;verticalAlign=top;align=left;spacingLeft=34;spacingTop=4;fontColor=#147EBA;dashed=1;",
    defaultWidth: 860,
    defaultHeight: 460,
    fillColor: "none",
    strokeColor: "#00A4A6",
  },
  {
    id: "aws.group.vpc",
    name: "Amazon VPC",
    category: "groups",
    kind: "group",
    aliases: ["vpc", "virtual private cloud", "vpc container"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_vpc2",
    shape: "mxgraph.aws4.group",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=12;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_vpc2;strokeColor=#8C4FFF;fillColor=#FBF9FF;verticalAlign=top;align=left;spacingLeft=34;spacingTop=4;fontColor=#6B21A8;dashed=0;",
    defaultWidth: 620,
    defaultHeight: 380,
    fillColor: "#FBF9FF",
    strokeColor: "#8C4FFF",
  },
  {
    id: "aws.group.availability_zone",
    name: "Availability Zone",
    category: "groups",
    kind: "group",
    aliases: ["az", "availability zone", "multi-az"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rectangle",
    style: "fillColor=none;strokeColor=#147EBA;dashed=1;dashPattern=6 4;verticalAlign=top;align=left;spacingLeft=10;spacingTop=6;fontStyle=1;fontSize=11;fontColor=#147EBA;whiteSpace=wrap;html=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;",
    defaultWidth: 280,
    defaultHeight: 300,
    fillColor: "none",
    strokeColor: "#147EBA",
  },
  {
    id: "aws.group.public_subnet",
    name: "Public Subnet",
    category: "groups",
    kind: "group",
    aliases: ["public subnet", "dmz subnet", "ingress subnet"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_security_group",
    shape: "mxgraph.aws4.group",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=11;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_security_group;grStroke=0;strokeColor=#7AA116;fillColor=#F2F6E8;verticalAlign=top;align=left;spacingLeft=30;spacingTop=4;fontColor=#248814;dashed=0;",
    defaultWidth: 240,
    defaultHeight: 130,
    fillColor: "#F2F6E8",
    strokeColor: "#7AA116",
  },
  {
    id: "aws.group.private_subnet",
    name: "Private Subnet",
    category: "groups",
    kind: "group",
    aliases: ["private subnet", "app subnet", "data subnet", "isolated subnet"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_security_group",
    shape: "mxgraph.aws4.group",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=11;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_security_group;grStroke=0;strokeColor=#00A4A6;fillColor=#E6F6F7;verticalAlign=top;align=left;spacingLeft=30;spacingTop=4;fontColor=#147EBA;dashed=0;",
    defaultWidth: 240,
    defaultHeight: 130,
    fillColor: "#E6F6F7",
    strokeColor: "#00A4A6",
  },
  {
    id: "aws.group.security_group",
    name: "Security Group",
    category: "groups",
    kind: "group",
    aliases: ["security group", "sg", "firewall"],
    imagePath: null,
    resIcon: null,
    grIcon: null,
    shape: "rectangle",
    style: "fillColor=none;strokeColor=#DD3522;verticalAlign=top;align=left;spacingLeft=8;spacingTop=4;fontStyle=1;fontSize=11;fontColor=#DD3522;whiteSpace=wrap;html=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;",
    defaultWidth: 200,
    defaultHeight: 120,
    fillColor: "none",
    strokeColor: "#DD3522",
  },
  {
    id: "aws.group.auto_scaling_group",
    name: "Auto Scaling Group",
    category: "groups",
    kind: "group",
    aliases: ["asg", "auto scaling group", "autoscaling"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_auto_scaling_group",
    shape: "mxgraph.aws4.groupCenter",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=11;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.groupCenter;grIcon=mxgraph.aws4.group_auto_scaling_group;grStroke=1;strokeColor=#D86613;fillColor=none;verticalAlign=top;align=center;fontColor=#D86613;dashed=1;spacingTop=25;",
    defaultWidth: 240,
    defaultHeight: 140,
    fillColor: "none",
    strokeColor: "#D86613",
  },
  {
    id: "aws.group.corporate_data_center",
    name: "Corporate Data Center",
    category: "groups",
    kind: "group",
    aliases: ["on-prem", "corporate data center", "data center", "hybrid"],
    imagePath: null,
    resIcon: null,
    grIcon: "mxgraph.aws4.group_corporate_data_center",
    shape: "mxgraph.aws4.group",
    style: "points=[[0,0],[0.25,0],[0.5,0],[0.75,0],[1,0],[1,0.25],[1,0.5],[1,0.75],[1,1],[0.75,1],[0.5,1],[0.25,1],[0,1],[0,0.75],[0,0.5],[0,0.25]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=12;fontStyle=1;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_corporate_data_center;strokeColor=#7D8998;fillColor=#F8FAFC;verticalAlign=top;align=left;spacingLeft=34;spacingTop=4;fontColor=#5A6C86;dashed=0;",
    defaultWidth: 260,
    defaultHeight: 200,
    fillColor: "#F8FAFC",
    strokeColor: "#7D8998",
  },
];

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function humanizeFilename(filename) {
  return filename
    .replace(/\.svg$/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeAwsCategory(paletteName) {
  const map = {
    GeneralResources: "general",
    Groups: "groups",
    Analytics: "analytics",
    ApplicationIntegration: "app_integration",
    CloudFinancialManagement: "financial_management",
    Blockchain: "blockchain",
    BusinessApplications: "business_applications",
    Compute: "compute",
    ContactCenter: "contact_center",
    Containers: "containers",
    CustomerEnablement: "customer_enablement",
    CustomerEngagement: "customer_engagement",
    Database: "database",
    DeveloperTools: "developer_tools",
    EndUserComputing: "end_user_computing",
    FrontEndWebMobile: "frontend_web_mobile",
    Games: "games",
    InternetOfThings: "iot",
    ArtificialIntelligence: "ai_ml",
    ManagementGovernance: "management",
    MediaServices: "media",
    MigrationModernization: "migration",
    NetworkContentDelivery: "networking",
    QuantumTechnologies: "quantum",
    Satellite: "satellite",
    SecurityIdentityCompliance: "security_identity_compliance",
    Serverless: "serverless",
    Storage: "storage",
  };
  return map[paletteName] || slugify(paletteName);
}

function parseSvgDimensions(svgText) {
  const vb = svgText.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vb) {
    const parts = vb[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      const ratio = parts[2] / parts[3];
      if (ratio >= 1) {
        return { width: 60, height: Math.max(36, Math.round(60 / ratio)) };
      }
      return { width: Math.max(36, Math.round(60 * ratio)), height: 60 };
    }
  }
  return { width: 60, height: 60 };
}

function loadFromAsar(asarPath) {
  const buf = fs.readFileSync(asarPath);
  const headerSize = buf.readUInt32LE(12);
  const header = JSON.parse(buf.subarray(16, 16 + headerSize).toString("utf8"));
  const dataOffset = 8 + buf.readUInt32LE(4);

  function readFile(relPath) {
    let node = header;
    for (const part of relPath.split("/")) {
      node = node?.files?.[part];
      if (!node) return null;
    }
    const off = dataOffset + Number(node.offset);
    return buf.subarray(off, off + node.size).toString("utf8");
  }

  function walk(node, prefix = "") {
    const out = [];
    if (node.files) {
      for (const [k, v] of Object.entries(node.files)) {
        const p = prefix ? `${prefix}/${k}` : k;
        if (v.files) out.push(...walk(v, p));
        else out.push(p);
      }
    }
    return out;
  }

  const allFiles = walk(header);
  const azureFiles = allFiles
    .filter((p) => p.startsWith("drawio/src/main/webapp/img/lib/azure2/") && p.endsWith(".svg"))
    .sort();

  const azureEntries = azureFiles.map((fullPath) => {
    const imagePath = fullPath.replace("drawio/src/main/webapp/", "");
    const parts = imagePath.split("/");
    const category = parts[3];
    const fileName = parts[4];
    const svg = readFile(fullPath) || "";
    const dims = parseSvgDimensions(svg);
    return { imagePath, category, fileName, dims };
  });

  const appJs = readFile("drawio/src/main/webapp/js/app.min.js") || "";
  return {
    source: `drawio-desktop (${path.basename(asarPath)})`,
    azureEntries,
    awsSourceText: appJs,
  };
}

async function loadFromGitHub() {
  const headers = { "User-Agent": "arch-diagram-skills-sync" };
  const treeRes = await fetch(
    "https://api.github.com/repos/jgraph/drawio/git/trees/dev?recursive=1",
    { headers }
  );
  if (!treeRes.ok) {
    throw new Error(`GitHub tree API failed: ${treeRes.status} ${treeRes.statusText}`);
  }
  const tree = await treeRes.json();
  const azureEntries = (tree.tree || [])
    .filter(
      (item) =>
        item.type === "blob" &&
        item.path.startsWith("src/main/webapp/img/lib/azure2/") &&
        item.path.endsWith(".svg")
    )
    .map((item) => {
      const imagePath = item.path.replace("src/main/webapp/", "");
      const parts = imagePath.split("/");
      return {
        imagePath,
        category: parts[3],
        fileName: parts[4],
        dims: { width: 60, height: 60 },
      };
    })
    .sort((a, b) => a.imagePath.localeCompare(b.imagePath));

  const sidebarRes = await fetch(
    "https://raw.githubusercontent.com/jgraph/drawio/dev/src/main/webapp/js/diagramly/sidebar/Sidebar-AWS4.js",
    { headers }
  );
  if (!sidebarRes.ok) {
    throw new Error(`GitHub Sidebar-AWS4.js fetch failed: ${sidebarRes.status}`);
  }
  const awsSourceText = await sidebarRes.text();
  return {
    source: "jgraph/drawio (GitHub dev)",
    azureEntries,
    awsSourceText,
  };
}

function buildAzureCatalog(azureEntries, source) {
  const icons = [...AZURE_GROUPS];
  const seenIds = new Set(icons.map((i) => i.id));
  const categorySet = new Set(["groups"]);

  for (const entry of azureEntries) {
    categorySet.add(entry.category);
    const curated = AZURE_CURATED[entry.imagePath];
    const baseName = humanizeFilename(entry.fileName);
    const name = curated?.name || baseName;
    let id = `azure.${entry.category}.${slugify(entry.fileName.replace(/\.svg$/i, ""))}`;
    if (seenIds.has(id)) {
      id = `${id}_${seenIds.size}`;
    }
    seenIds.add(id);

    const aliasSet = new Set([
      baseName.toLowerCase(),
      entry.category.replace(/_/g, " "),
      ...(curated?.aliases || []),
    ]);

    icons.push({
      id,
      name,
      category: entry.category,
      kind: "node",
      aliases: [...aliasSet].filter(Boolean).sort(),
      imagePath: entry.imagePath,
      resIcon: null,
      grIcon: null,
      shape: null,
      style: `image;aspect=fixed;html=1;points=[];align=center;fontSize=12;fontColor=#1E293B;verticalLabelPosition=bottom;verticalAlign=top;image=${entry.imagePath};`,
      defaultWidth: entry.dims.width,
      defaultHeight: entry.dims.height,
      fillColor: null,
      strokeColor: null,
    });
  }

  return {
    $schema: "arch-diagram-catalog/v1",
    provider: "azure",
    version: "1.0.0",
    source,
    verifiedAt: new Date().toISOString().slice(0, 10),
    categories: [...categorySet].sort(),
    icons,
  };
}

function buildAwsCatalog(awsSourceText, source) {
  const icons = [...AWS_GROUPS];
  const seenKey = new Set(icons.map((i) => i.id));
  const categorySet = new Set(["groups"]);

  const paletteRe =
    /Sidebar\.prototype\.addAWS4([A-Z][A-Za-z0-9]*)Palette\s*=\s*function\([^)]*\)\{([\s\S]*?)(?=Sidebar\.prototype\.add(?:AWS4|Azure2|GCP)|$)/g;

  let m;
  while ((m = paletteRe.exec(awsSourceText)) !== null) {
    const paletteName = m[1];
    if (paletteName === "Arrows" || paletteName === "Illustrations" || paletteName === "Retired" || paletteName === "Groups") {
      continue;
    }
    const category = normalizeAwsCategory(paletteName);
    categorySet.add(category);
    const body = m[2].replace(/\r?\n/g, "");
    const fillMatch = body.match(/fillColor=(#[0-9A-Fa-f]{6})/);
    const fillColor = fillMatch ? fillMatch[1] : "#232F3E";

    // Match service resourceIcon entries (supports both minified "+d+" and unminified "+dt+"/"mxgraph.aws4")
    const resRe =
      /resIcon=(?:"\s*\+\s*[a-zA-Z0-9_$]+\s*\+\s*"\.|mxgraph\.aws4\.)([a-zA-Z0-9_]+);",[^,]+,[^,]+,"[^"]*","([^"]+)"/g;
    let r;
    while ((r = resRe.exec(body)) !== null) {
      const token = r[1];
      const rawLabel = r[2];
      const id = `aws.${category}.${token}`;
      if (seenKey.has(id)) continue;
      seenKey.add(id);

      const curated = AWS_CURATED[token];
      const name = curated?.name || rawLabel;
      const aliasSet = new Set([
        rawLabel.toLowerCase(),
        token.replace(/_/g, " "),
        category.replace(/_/g, " "),
        ...(curated?.aliases || []),
      ]);

      icons.push({
        id,
        name,
        category,
        kind: "node",
        aliases: [...aliasSet].filter(Boolean).sort(),
        imagePath: null,
        resIcon: `mxgraph.aws4.${token}`,
        grIcon: null,
        shape: "mxgraph.aws4.resourceIcon",
        style: `sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;fillColor=${fillColor};strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${token};`,
        defaultWidth: 64,
        defaultHeight: 64,
        fillColor,
        strokeColor: "#ffffff",
      });
    }

    // Match direct sub-resource / general shapes (e.g., application_load_balancer, nat_gateway, bucket, user, users, client)
    const directRe =
      /createVertexTemplateEntry\([a-zA-Z0-9_$]+\s*\+\s*"([a-zA-Z0-9_]+);",[^,]+,[^,]+,"[^"]*","([^"]+)"/g;
    while ((r = directRe.exec(body)) !== null) {
      const token = r[1];
      const rawLabel = r[2];
      if (["resourceIcon", "group", "groupCenter", "group2", "productIcon"].includes(token)) continue;
      const id = `aws.${category}.${token}`;
      if (seenKey.has(id)) continue;
      seenKey.add(id);

      const curated = AWS_CURATED[token];
      const name = curated?.name || rawLabel;
      const aliasSet = new Set([
        rawLabel.toLowerCase(),
        token.replace(/_/g, " "),
        category.replace(/_/g, " "),
        ...(curated?.aliases || []),
      ]);

      icons.push({
        id,
        name,
        category,
        kind: "node",
        aliases: [...aliasSet].filter(Boolean).sort(),
        imagePath: null,
        resIcon: null,
        grIcon: null,
        shape: `mxgraph.aws4.${token}`,
        style: `sketch=0;outlineConnect=0;fontColor=#232F3E;gradientColor=none;fillColor=${fillColor};strokeColor=none;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;pointerEvents=1;shape=mxgraph.aws4.${token};`,
        defaultWidth: 56,
        defaultHeight: 56,
        fillColor,
        strokeColor: null,
      });
    }
  }

  return {
    $schema: "arch-diagram-catalog/v1",
    provider: "aws",
    version: "1.0.0",
    source,
    verifiedAt: new Date().toISOString().slice(0, 10),
    categories: [...categorySet].sort(),
    icons,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const fromGithub = args.includes("--from-github");
  const checkOnly = args.includes("--check");
  const asarFlagIdx = args.indexOf("--asar");
  let asarPath = asarFlagIdx >= 0 ? args[asarFlagIdx + 1] : null;

  if (!fromGithub && !asarPath) {
    asarPath = DEFAULT_ASAR_PATHS.find((p) => fs.existsSync(p)) || null;
  }

  let extracted;
  if (!fromGithub && asarPath && fs.existsSync(asarPath)) {
    console.log(`Reading Draw.io libraries from local ASAR: ${asarPath}`);
    extracted = loadFromAsar(asarPath);
  } else {
    console.log("Fetching Draw.io libraries from jgraph/drawio on GitHub...");
    extracted = await loadFromGitHub();
  }

  const azureCatalog = buildAzureCatalog(extracted.azureEntries, extracted.source);
  const awsCatalog = buildAwsCatalog(extracted.awsSourceText, extracted.source);

  console.log(`Azure2 catalog built: ${azureCatalog.icons.length} entries across ${azureCatalog.categories.length} categories`);
  console.log(`AWS4 catalog built:   ${awsCatalog.icons.length} entries across ${awsCatalog.categories.length} categories`);

  if (checkOnly) {
    const existingAz = JSON.parse(fs.readFileSync(path.join(CATALOG_DIR, "azure-icons.json"), "utf8"));
    const existingAws = JSON.parse(fs.readFileSync(path.join(CATALOG_DIR, "aws-icons.json"), "utf8"));
    const validAz = new Set(azureCatalog.icons.map((i) => i.imagePath).filter(Boolean));
    const validAwsRes = new Set(awsCatalog.icons.map((i) => i.resIcon).filter(Boolean));
    const validAwsShape = new Set(awsCatalog.icons.map((i) => i.shape).filter(Boolean));

    const badAz = existingAz.icons.filter((i) => i.imagePath && !validAz.has(i.imagePath));
    const badAws = existingAws.icons.filter(
      (i) => (i.resIcon && !validAwsRes.has(i.resIcon)) || (i.shape && i.shape.startsWith("mxgraph.aws4.") && !["mxgraph.aws4.resourceIcon", "mxgraph.aws4.group", "mxgraph.aws4.groupCenter"].includes(i.shape) && !validAwsShape.has(i.shape))
    );
    if (badAz.length || badAws.length) {
      console.error("Catalog drift detected:", { badAz, badAws });
      process.exit(1);
    }
    console.log("Catalog check passed: 100% of paths match official Draw.io libraries.");
    return;
  }

  fs.mkdirSync(CATALOG_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(CATALOG_DIR, "azure-icons.json"),
    JSON.stringify(azureCatalog, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(CATALOG_DIR, "aws-icons.json"),
    JSON.stringify(awsCatalog, null, 2) + "\n",
    "utf8"
  );
  console.log(`Wrote ${path.join(CATALOG_DIR, "azure-icons.json")}`);
  console.log(`Wrote ${path.join(CATALOG_DIR, "aws-icons.json")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
