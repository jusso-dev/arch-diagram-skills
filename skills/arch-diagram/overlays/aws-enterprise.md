# AWS Enterprise Architecture Overlay

Visual standards aligned with official AWS Architecture Diagram Guidelines, exact AWS4 group container hierarchy, category colours, and conventions for `aws` mode diagrams.

## 1. Official AWS Group Container Hierarchy

Use verified `mxgraph.aws4.group` presets from `catalog/aws-icons.json` (`aws.group.*`):

1. **AWS Cloud** (`aws.group.aws_cloud` — `grIcon=mxgraph.aws4.group_aws_cloud_alt`)
   - Solid AWS Squid Ink border `#232F3E`, `#FAFAFA` fill, icon badge top-left.
2. **AWS Region** (`aws.group.region` — `grIcon=mxgraph.aws4.group_region`)
   - Dashed teal border `#00A4A6`, `#147EBA` header text (e.g., `AWS Region (ap-southeast-2)`).
   - Edge/global services (`Route 53`, `CloudFront`, `WAF`, `IAM`) sit inside **AWS Cloud** but **outside** the **Region** container (or at the Cloud edge).
3. **Amazon VPC** (`aws.group.vpc` — `grIcon=mxgraph.aws4.group_vpc2`)
   - Solid purple border `#8C4FFF`, soft tint `#FBF9FF`, CIDR in title (e.g., `VPC (10.0.0.0/16)`).
4. **Availability Zone** (`aws.group.availability_zone`)
   - Dashed blue border `#147EBA`, no fill, e.g., `Availability Zone A (ap-southeast-2a)`.
5. **Subnets**:
   - **Public Subnet** (`aws.group.public_subnet`): solid green `#7AA116` border, light green fill `#F2F6E8`, green lock badge.
   - **Private Subnet** (`aws.group.private_subnet`): solid teal `#00A4A6` border, light cyan fill `#E6F6F7`, teal lock badge.
6. **Security Group** (`aws.group.security_group`): solid red `#DD3522` border when explicitly illustrating stateful SG boundaries.

## 2. Official AWS4 Service Category Colours

Every AWS4 `resourceIcon` MUST retain its official AWS category `fillColor` (provided automatically by `icon-catalog.mjs`):

| Category | Official Fill | Representative Services |
| --- | --- | --- |
| Compute & Containers | `#ED7100` | EC2, Lambda, ECS, EKS, Fargate, ECR |
| Networking & Content Delivery | `#8C4FFF` | CloudFront, Route 53, API Gateway, ELB/ALB, VPC Endpoints, Transit Gateway |
| Database | `#C925D1` | DynamoDB, RDS, Aurora, ElastiCache |
| Storage | `#7AA116` | S3, EFS, EBS |
| Security, Identity & Compliance | `#DD344C` | WAF, Shield, Cognito, IAM, KMS, Secrets Manager, GuardDuty, ACM |
| Application Integration & Management | `#E7157B` | SQS, SNS, EventBridge, Step Functions, CloudWatch, CloudTrail |
| AI / Machine Learning | `#01A88D` | Bedrock, SageMaker |

## 3. Standard Left-to-Right Tier Layout

1. **External**: Users / Browser / Mobile clients (`aws.general.users` or `aws.general.client`).
2. **AWS Global Edge (inside AWS Cloud, outside Region)**: Amazon CloudFront (`aws.networking.cloudfront`), AWS WAF (`aws.security_identity_compliance.waf`), Amazon Route 53 (`aws.networking.route_53`).
3. **Regional Managed API & Auth**: Amazon API Gateway (`aws.networking.api_gateway`), Amazon Cognito (`aws.security_identity_compliance.cognito`).
4. **VPC / Multi-AZ Compute**:
   - Public Subnets: ALB, NAT Gateway (when outbound internet is required).
   - Private Subnets: AWS Lambda (`aws.compute.lambda`), ECS/Fargate, EKS, or EC2.
   - VPC Endpoints (`aws.networking.endpoints`) for private AWS service access (DynamoDB Gateway Endpoint, S3 Gateway Endpoint, KMS/Secrets Manager Interface Endpoints).
5. **Regional Managed Data & Storage (inside Region, outside VPC)**: Amazon DynamoDB (`aws.database.dynamodb`), Amazon S3 (`aws.storage.s3`), RDS/Aurora (inside Private Data Subnets when VPC-hosted).
6. **Security, Encryption & Observability Band**: AWS KMS (`aws.security_identity_compliance.key_management_service`), AWS IAM (`aws.security_identity_compliance.identity_and_access_management`), Amazon CloudWatch (`aws.management.cloudwatch_2`), AWS CloudTrail (`aws.management.cloudtrail`).

## 4. Enterprise AWS Conventions

- Place **managed regional services** (API Gateway, DynamoDB, S3, Cognito, KMS, CloudWatch) inside the **Region** box and **outside** the **VPC** box — never draw S3 or DynamoDB inside a VPC subnet (draw a VPC Endpoint inside the VPC instead!).
- Label authentication mechanisms on edges (`OIDC JWT (Cognito)`, `IAM Execution Role (SigV4)`, `SSE-KMS CMK`).
- Keep `shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.<token>;` exact as returned by `icon-catalog.mjs`.
