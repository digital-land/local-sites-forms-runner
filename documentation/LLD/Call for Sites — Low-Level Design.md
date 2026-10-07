# Call for Sites — Low-Level Design

Sep 29, 2026 · Prepared By: aman.mohammed@communities.gov.uk

## Overview

This is a single GOV.UK form service — "Call for Sites" — that lets landowners and developers submit candidate sites to a local planning authority for its Local Plan. It is built from two repositories:

- **`local-sites-forms-runner`** — a Node.js/Hapi application built on DEFRA's `@defra/forms-engine-plugin`, which renders and validates the multi-page form from a JSON form definition and stores submitted answers.
- **`local-plans-infrastructure`** — Terraform that provisions the AWS platform the app runs on: one isolated environment (VPC, ECS Fargate service, DocumentDB, Redis, ALB) per dev/staging/prod AWS account.

One running deployment serves multiple local planning authorities ("tenants") from a single ECS service and a single form definition, distinguishing them by the request's Host header rather than by separate deployments per council.

## Multi-tenancy model

Tenancy is resolved at the application layer, per request, not by running separate infrastructure per council.

- A Hapi `onRequest` extension (`tenant-context.js`) reads the request's `Host` header and looks it up in a `TENANTS` map (`tenants.js`). Every field — service name, phase banner, logo, brand colours, the local planning authority's name/email/phone, and its GOV.UK Notify template IDs — is overridable per tenant and merged onto a default tenant config.
- The `TENANTS` value itself is a single JSON blob stored in AWS Secrets Manager (`modules/secrets`) and loaded into the container's environment, so adding or rebranding a tenant is a secret update plus a DNS record, not a code change or redeploy.
- A `Host` header that matches no configured tenant gets a 404, except `/health`, which the platform's own health probe can hit directly without a matching tenant.
- All tenants share the **same** ECS service, the **same** form definition (`call-for-sites.json`), and the **same** DocumentDB/Redis instances — isolation is logical (per-tenant branding and correspondence) rather than physical.
- In infrastructure, each tenant hostname becomes one Route 53 `A`/alias record pointing at the shared ALB (`modules/route53`, keyed off the same tenant map plus an optional apex-domain alias).

## Application design

`createServer()` (`src/server/index.js`) builds a single Hapi server and registers two layers of plugins:

1. **Platform plugins**, registered first: `tenantContext` (above), `crumb` (CSRF), request logging/tracing, `secureContext` (TLS trust store), `pulse` (graceful shutdown), a session cache backed by Redis in production, `nunjucks`, and the app's own `router` (health check and static routes).
2. **`@defra/forms-engine-plugin`**, registered with the compiled form definition, a `services` object (submission/export/email side effects, `forms-service.js`), and a map of **custom page controllers** keyed by name.

The form itself is data, not code: `call-for-sites.json` declares \~40 pages, their components (fields), `sections` (grouping for the check-your-answers summary), and `conditions` (branching logic — e.g. skip the "on behalf of someone else" pages, or show constraint-specific follow-ups only when that constraint was found). The engine walks this definition to decide page order, relevance and validation from the JSON alone.

Custom controllers extend the engine's `QuestionPageController` / `SummaryPageController` only where the JSON-driven behaviour isn't enough — there are about 20 of them, falling into a few recurring patterns:

- **Validation message overrides** — several engine field types (`YesNoField`, `RadiosField`, `MonthYearField`) don't read a JSON-configured custom error message for every failure type, so controllers like `AwareOfOtherConstraintsController` and the three date-page controllers (`SiteReadyForDevelopmentController`, `FirstUnitsReadyOnSiteController`, `SiteDevelopmentCompleteController`) rewrite `context.errors` before rendering, via shared helpers (`custom-validation-message-controller.js`, `month-year-validation-message-controller.js`).
- **Custom branching not expressible in JSON conditions** — e.g. `FindTheNewSiteController` stashes a "return to constraints" intent in the session (`yar`) so a redrawn site boundary is re-checked against constraints before the user can return to check-your-answers.
- **The constraints sub-flow** (`ConstraintsPageController`, `ConstraintQuestionController`, `ConstraintMitigationController`) looks up which planning constraints (green belt, flood risk, etc.) intersect the drawn site boundary via the Planning Data API, then drives a dynamic, per-constraint question loop that isn't a fixed set of JSON pages.
- **`CheckYourAnswersController`** extends the summary controller to splice in the dynamically generated constraint rows, apply clearer screen-reader text on "Change" links, and embed a static mini-map of the drawn boundary.

Submitted state lives in two stores: Redis holds the in-progress session (via Hapi's `yar` and the forms engine's own state), and DocumentDB (accessed with the MongoDB driver) persists completed submissions and save-and-exit tokens, keyed by the engine's session/document ID rather than partitioned by tenant.

## Request flow

&#91;embedded content: request flow · tenant + session resolution\]

The ALB terminates TLS and forwards to whichever ECS task the target group picks; the WAF (regional web ACL) sits in front of it. Inside the task, tenant resolution happens before routing (so an unrecognised Host 404s immediately), then the forms engine loads the in-progress session from Redis, renders or validates the current page, and writes the updated session back to Redis on every request. DocumentDB is only touched on the terminal actions — final submission and save-and-exit — not on every page view.

## AWS infrastructure

`local-plans-infrastructure` is a single Terraform root module composed from \~10 child modules (`main.tf`), applied once per environment against its own AWS account and its own S3/DynamoDB state backend (`environments/{dev,staging,prod}.tfbackend`):

| Module | Provisions |
| --- | --- |
| `vpc` | VPC, 2 AZs × (public, private, firewall) subnets, one NAT gateway, AWS Network Firewall on the egress path, and the account-wide `aws_vpc_block_public_access_options` (root `main.tf`, applied once per account) |
| `security_groups` | Security groups for the ALB, ECS tasks, DocumentDB and Redis, plus their ingress/egress rules |
| `ecr` | The container image repository |
| `alb` | Application Load Balancer, HTTP→HTTPS redirect listener, target group, WAF association, and the S3 buckets/replication for access logs |
| `ecs` | Fargate task definition, service, and its CloudWatch log group/KMS key |
| `documentdb` | DocumentDB (Mongo-compatible) cluster + instance, KMS-encrypted, with audit/profiler logs to CloudWatch |
| `elasticache` | Redis (single instance or cluster mode via `use_single_instance_cache`), KMS-encrypted |
| `secrets` | The app's Secrets Manager secret — DB connection strings, the `TENANTS` map, API keys, session secret |
| `iam` | ECS task execution role and task role |
| `route53` | One record per tenant hostname (+ optional apex alias), pointed at the ALB |
| `github-oidc-role` | The OIDC role GitHub Actions assumes to push images and deploy, scoped to this environment's ECR repo and ECS service |

Each environment is a fully separate AWS account (dev, staging, prod), so there is no shared VPC or shared data store between them — promotion between environments is purely about which image gets deployed (see CI/CD below), not about shared infrastructure.

## Security

**Network isolation.** Only the ALB's security group accepts inbound traffic from the internet (80/443). The ECS task security group accepts inbound only from the ALB on the container port; its egress is a set of named rules (DNS, HTTPS to third-party APIs, DocumentDB, Redis) rather than an open outbound rule. DocumentDB and Redis security groups accept inbound only from the ECS task security group. All egress from the private subnets is routed through the AWS Network Firewall before the NAT gateway.

**Edge protection.** AWS WAF (regional web ACL) is associated with the ALB. `aws_vpc_block_public_access_options` blocks public internet access for the whole account by default; the VPC's own `aws_vpc_block_public_access_exclusion` opts this one VPC back in (since it legitimately serves public traffic via the ALB).

**Identity and secrets.** The ECS task execution role can only pull the image and read the one Secrets Manager secret/KMS key it needs; the task role is scoped to what the running app needs at runtime. The GitHub Actions deploy role (assumed via OIDC, no long-lived AWS keys in CI) is scoped to one ECR repo and one ECS service/cluster per environment. Application secrets — DB credentials, the `TENANTS` map, the Ordnance Survey and Notify keys — live in Secrets Manager, not in Terraform state or environment files, and DocumentDB/Redis/the secret itself are encrypted with customer-managed KMS keys.

**Data at rest.** DocumentDB storage and its audit/profiler CloudWatch logs, Redis, the Secrets Manager secret, and the ALB access-log S3 buckets are all encrypted with KMS (SSE-S3 specifically for the ALB log buckets, an AWS hard requirement for ALB log delivery).

## CI/CD and environments

The image is built exactly once and promoted unchanged — nothing is rebuilt between environments:

1. A push to `main` triggers `publish.yml`: run tests, then build and push the image to **dev**'s ECR, tagged with the release, and upload it as a build artifact.
2. `publish.yml` calls `deploy.yml` to roll that image out to the **dev** ECS service automatically.
3. Once dev looks good, a maintainer manually runs `promote-to-staging.yml` from the Actions tab: it downloads that exact build artifact (by run ID), re-tags and pushes it to **staging**'s ECR, and deploys it to staging.
4. Once staging looks good, `promote-to-prod.yml` does the same into **prod**.

Each step authenticates to its own AWS account via a GitHub Actions OIDC role (no static AWS credentials stored in CI). Promotion is a separate, manually triggered workflow per environment rather than a single pipeline gated by GitHub's required-reviewers feature, because that feature needs a GitHub plan this repo doesn't have.

Infrastructure changes follow a separate path: Terraform is applied by hand (`terraform plan`/`apply` with the relevant `environments/<env>.tfbackend` and `.tfvars`) against dev, then staging, then prod, independently of the application deploy pipeline above.

## Network topology

&#91;embedded content: network topology · ingress vs. egress paths\]

This pattern repeats identically in each of the three AWS accounts (dev, staging, prod); nothing below the VPC layer is shared between environments.
