# Serverless URL Shortener

[![CI](https://github.com/Mas-HJ/serverless-url-shortener/actions/workflows/ci.yml/badge.svg)](https://github.com/Mas-HJ/serverless-url-shortener/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A small but production-shaped URL shortener on **AWS SAM + Lambda + DynamoDB** with a **React + Redux Toolkit + Vite** frontend. Multi-account safe (`dev` / `prod` via AWS Organizations), rate-limited, audit-logged, and deployable with one command per stage.

## Status

Fully deployed and verified end-to-end on AWS. A public live-demo URL is gated on custom-domain setup (see roadmap) so the raw API Gateway URL is not advertised here. To try it yourself, follow the [Deploy](#deploy) steps in your own AWS account.

## Architecture

```mermaid
flowchart LR
    User([User]) -->|POST /shorten| AGW[API Gateway]
    User -->|GET /u/:code| AGW
    User -->|GET /stats/:code| AGW
    AGW --> CSU[Lambda: createShortUrl]
    AGW --> RDR[Lambda: redirect]
    AGW --> STS[Lambda: getStats]
    CSU --> DDB[("DynamoDB: UrlTable-:stage")]
    RDR --> DDB
    STS --> DDB
    AGW -.access logs.-> ACCESS["/aws/apigateway/...-access"]
    CSU & RDR & STS -.execution logs.-> LL["/aws/lambda/..."]
    AGW -.- TH["Stage throttle: rate + burst"]
    BUD["Budgets: monthly email alerts"] -. account-wide .- AGW
```

Endpoints:
- `POST /shorten` — create a short URL
- `GET  /u/{code}` — public redirect (302, no-store, noindex, no-referrer)
- `GET  /stats/{code}` — fetch click stats

## Security model

The API is **public by design**. There is no API key — a key shipped in a SPA is not a secret. Abuse is constrained at multiple layers:

| Control | How it's enforced |
|---|---|
| API Gateway stage throttle | `ApiRateLimit` rps steady, `ApiBurstLimit` burst (defaults 10/20) |
| Monthly cost cap | `AWS::Budgets::Budget` with email alerts at 50% / 100% / forecasted |
| Pay-per-use storage | DynamoDB `PAY_PER_REQUEST` |
| URL validation | 2 KB length cap, only `http`/`https`, rejects all IP-literal hosts (decimal/hex/octal IPv4, IPv6) and `localhost`, rejects userinfo (`user:pass@`) |
| Body validation | 4 KB cap, `JSON.parse` failures handled, oversized bodies → 413 |
| Code generation | `crypto.randomInt`, collision retry up to 5x, 503 on exhaustion |
| Redirect headers | `302` + `Cache-Control: no-store` + `X-Robots-Tag: noindex, nofollow` + `Referrer-Policy: no-referrer` |
| IAM | Per-action least privilege: `PutItem` (create), `GetItem`+`UpdateItem` (redirect), `GetItem` (stats), each scoped to the table ARN |
| API Gateway access logs | Structured JSON, configurable retention, **`DataTraceEnabled: false`** so request bodies (containing user URLs) are never logged |
| Lambda execution logs | Explicit log groups with configurable retention |
| CORS | `*` (public read API; no credentials) |

## Repo layout

```
serverless-url-shortener/
├── .github/workflows/ci.yml      # typecheck + build on push/PR
├── backend/                      # Lambda handlers (TypeScript)
│   ├── src/
│   │   ├── db.ts                 # DynamoDB access layer
│   │   ├── utils.ts              # short code + URL validation
│   │   ├── cors.ts               # JSON_CORS_HEADERS
│   │   └── handlers/
│   │       ├── createShortUrl.ts
│   │       ├── redirect.ts
│   │       └── getStats.ts
│   └── tsconfig.json
├── frontend/                     # React + Redux Toolkit + Vite
├── infrastructure/
│   ├── account-bootstrap.yaml    # one-time per account/region (API GW CloudWatch role)
│   └── budget.yaml               # one-time per account in us-east-1
├── template.yaml                 # main SAM stack (per region, per stage)
├── samconfig.toml                # per-env deploy config (gitignored)
└── LICENSE
```

## Prerequisites

- Node.js 22+
- AWS CLI + AWS SAM CLI
- AWS Organizations with at least one member account, e.g. `dev`
- Local AWS profile with rights to assume `OrganizationAccountAccessRole` in that account

## Deploy

### One-time per account: account bootstrap

API Gateway needs an account-level IAM role to write logs to CloudWatch. Deploy this once per account, per region you plan to deploy in:

```bash
aws cloudformation deploy \
  --template-file infrastructure/account-bootstrap.yaml \
  --stack-name url-shortener-account-bootstrap \
  --region eu-north-1 \
  --profile dev \
  --capabilities CAPABILITY_IAM
```

(Repeat for `--profile prod` when you set up prod.)

### One-time per account: budget alarm

`AWS::Budgets::Budget` is a global service and can only be created from `us-east-1`. Deploy it once per account:

```bash
aws cloudformation deploy \
  --template-file infrastructure/budget.yaml \
  --stack-name url-shortener-budget \
  --region us-east-1 \
  --profile dev \
  --parameter-overrides Stage=dev AlertEmail=you@example.com MonthlyBudgetUsd=<your-cap>
```

(Repeat with `--profile prod` and `Stage=prod` for the prod account. `MonthlyBudgetUsd` is a number you choose — the budget exists to alert on runaway usage, so set it just above your expected idle.)

Note: AWS Budgets `EMAIL` subscribers do not receive a confirmation email — alerts simply fire when thresholds are breached.

### App stack

```bash
# 1) Build the Lambdas (TypeScript -> dist/)
cd backend && npm install && npm run build && cd ..

# 2) Deploy
sam build
sam deploy --config-env dev    # uses dev profile (eu-north-1)
# or
sam deploy --config-env prod   # uses prod profile (eu-north-1)
```

The `Stage` parameter (`dev` or `prod`) controls:
- DynamoDB table suffix (`UrlTable-dev`, `UrlTable-prod`)
- Lambda function names (`url-shortener-dev-create-short-url`, etc.)
- Log group names (`/aws/lambda/url-shortener-dev-*`, `/aws/apigateway/url-shortener-dev-access`)
- API Gateway stage path (`https://<id>.execute-api.<region>.amazonaws.com/dev` or `/prod`)

After deploy, copy the `ApiUrl` output into `frontend/.env`:

```bash
cp frontend/.env.example frontend/.env
# edit VITE_API_BASE_URL with the printed URL
cd frontend && npm install && npm run dev
```

Open `http://localhost:5173`.

## Multi-account deploy

The project is designed to live in two AWS Organizations member accounts:

- `dev` — experimentation, can be torn down freely
- `prod` — live demo

Each account has its own DynamoDB table (`UrlTable-dev` / `UrlTable-prod`) so the same stack name can coexist across accounts without collision.

## Design decisions

**Why no API key?**
The frontend is a SPA. Any "key" shipped in JS is in `view-source` — fake security. Instead the API is rate-limited, budget-bounded, and access-logged. Honest threat model.

**Why DynamoDB over RDS?**
Scales to zero, no idle compute, no connection pooling. Long-tailed access pattern (most short URLs clicked once) fits perfectly.

**Why namespace by `Stage` everywhere?**
Multi-account or multi-region deploys can collide on global resource names (Lambda function names, DynamoDB table names, log groups). Suffixing by stage keeps environments cleanly separated even when accidentally pointed at the same account.

**Why `crypto.randomInt` over `Math.random`?**
Predictable codes are a soft enumeration risk. Crypto-grade randomness costs the same.

**Why redirect with `302` not `301`?**
Browsers cache `301` aggressively; if a record is deleted or remapped, users keep going to the old destination. `302` keeps the lookup live.

**Why reject all IP-literal hostnames?**
Stops the shortener being used as a redirect to internal/private hosts (RFC1918, loopback, AWS metadata `169.254.169.254`) regardless of whether the IP is encoded in dotted decimal, decimal integer, hex, octal, or IPv6. Real users almost never need to shorten an IP-literal URL.

**Why `DataTraceEnabled: false`?**
With it `true`, API Gateway logs full request/response bodies to CloudWatch. The submit body of `POST /shorten` contains the user's `longUrl`, which may be sensitive. Keeping execution logs metadata-only avoids accidental PII storage.

**Why split bootstrap and budget into separate stacks?**
- `infrastructure/account-bootstrap.yaml`: contains `AWS::ApiGateway::Account`, a regional **singleton** that survives app stacks. Putting it in the app stack would mean deleting the app removes account-wide config.
- `infrastructure/budget.yaml`: `AWS::Budgets::Budget` is a global resource that can only be created from `us-east-1`. The app stack lives in `eu-north-1`, so the budget cannot be in the same template.

## Things to add (roadmap)

- Custom domain via Route53 + ACM (so the public URL is `s.example.com/abc1234` instead of the raw API Gateway hostname)
- GitHub Actions CI/CD with OIDC auth to AWS (no static keys)
- Click analytics: timestamp + UA per click, DynamoDB TTL on cold records
- Custom alias support (`POST /shorten { url, alias }`)
- Frontend deployment to S3 + CloudFront (would extend `template.yaml`)

## License

MIT
