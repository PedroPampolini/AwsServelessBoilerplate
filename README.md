# Server Boilerplate

NestJS serverless boilerplate running on AWS Lambda + API Gateway + DynamoDB.

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22 + TypeScript |
| Framework | NestJS 11 |
| Database | DynamoDB (single-table design) |
| Infrastructure | AWS CDK 2 |
| Lambda adapter | @codegenie/serverless-express |
| Validation | class-validator + class-transformer |
| Tests | Jest + supertest |

## Infrastructure

```
API Gateway (REST, custom domain + SSL)
  └── proxy → Lambda (NestJS)
                ├── DynamoDB (single-table)
                ├── SQS   (opt-in, async jobs)
                ├── SNS   (opt-in, notifications)
                └── SES   (opt-in, emails)
```

All provisioned via CDK. See `lib/aws_server-stack.ts`.

## Getting Started

```bash
node -v        # needs >= 22
yarn install
```

### Run locally

```bash
yarn build
# then run the compiled NestJS:
node dist/src/main.js
```

### Run tests

```bash
yarn test           # unit + integration
yarn test:e2e       # e2e tests
```

### Deploy to AWS

```bash
# 1. configure .env first
# 2. set up AWS credentials
yarn deploy
```

## Project Structure

```
src/
├── main.ts                          # Local bootstrap (port 3000)
├── lambda.ts                        # Lambda handler (warm cache)
├── app.module.ts                    # Root module
├── app.controller.ts                # Health check (GET /)
├── app.constants.ts                 # Service-wide constants (rename here)
├── global/
│   ├── entity/base.entity.ts        # BaseDto for DynamoDB single-table
│   └── environment/EnvConfig.ts     # Maps env vars to config keys
├── users/                           # Example CRUD module
│   ├── users.module.ts
│   ├── users.controller.ts
│   ├── users.service.ts
│   ├── users.repository.ts
│   ├── dto/create-user.dto.ts
│   └── entities/user.entity.ts
├── lambdas/                         # Standalone Lambda handlers (no NestJS)
│   ├── sqs-consumer.ts              # SQS message logger
│   └── sns-consumer.ts              # SNS message logger
└── aws/                             # Optional AWS integrations (opt-in)
    ├── sqs/sqs.service.ts           # SQS producer
    ├── sqs/sqs.module.ts
    ├── sns/sns.service.ts           # SNS publisher
    └── sns/sns.module.ts

lib/
├── aws/aws.module.ts                # DynamoDBDocument provider
├── aws_server-stack.ts              # CDK stack (Lambda + API GW + Dynamo)
├── lambda-stack/lambda-stack.base.ts # Reusable Lambda construct
├── dynamo-stack/dynamo-stack.base.ts # Reusable DynamoDB table construct
├── sqs-stack/sqs-stack.base.ts      # Reusable SQS queue construct (opt-in)
└── sns-stack/sns-stack.base.ts      # Reusable SNS topic construct (opt-in)

test/
├── unit/                            # Unit tests (controller, service)
├── integration/                     # Integration tests (repository)
└── e2e/                             # E2E tests (supertest)
```

## Creating a new entity module

1. **Create the entity** in `src/<name>/entities/<name>.entity.ts`
   - Extend `BaseDto`
   - Set `PK_PREFIX` and `SK_PREFIX` referencing `ENTITY_PREFIXES` from `app.constants.ts`
   - Implement `getIdForPartitionKey()` and `getIdForSortKey()`

2. **Create the DTO** in `src/<name>/dto/` with `class-validator` decorators

3. **Create the repository** in `src/<name>/<name>.repository.ts`
   ```ts
   @Injectable()
   export class XRepository {
     constructor(
       @Inject(DynamoDBDocument.name) private readonly dynamo: DynamoDBDocument,
       private readonly configService: ConfigService,
     ) {}
     get table() { return this.configService.get<string>(EnvConfig.xTableName); }
   }
   ```

4. **Create the service** and **controller** with NestJS decorators

5. **Register the module** in `src/app.module.ts`

6. **Add the DynamoDB table** in `lib/aws_server-stack.ts`:
   ```ts
   new DynamoDbStack(this, {
     name: environment[EnvConfig.xTableName],
     partitionKey: { name: "partitionKey", type: dynamodb.AttributeType.STRING },
     sortKey:      { name: "sortKey",      type: dynamodb.AttributeType.STRING },
   }).grantPermissions(apiLambda.lambda, ["READ_WRITE"]);
   ```

7. **Add env var** in `.env` and in `src/global/environment/EnvConfig.ts`

## Enabling SQS / SNS

Both are **opt-in** — nothing is deployed until you uncomment.

### SQS

| File | Action |
|---|---|
| `lib/aws_server-stack.ts` topo | Uncomment `import { SqsStack }` |
| `lib/aws_server-stack.ts` corpo | Uncomment the `// ---------- SQS ----------` block |
| `src/users/users.module.ts` | Uncomment `SqsModule` import |
| `src/users/users.service.ts` | Uncomment `SqsService` injection + `sendToSqs()` |
| `src/users/users.controller.ts` | Uncomment `POST /users/sqs` |

### SNS

| File | Action |
|---|---|
| `lib/aws_server-stack.ts` topo | Uncomment `import { SnsStack }` |
| `lib/aws_server-stack.ts` corpo | Uncomment the `// ---------- SNS ----------` block |
| `src/users/users.module.ts` | Uncomment `SnsModule` import |
| `src/users/users.service.ts` | Uncomment `SnsService` injection + `sendToSns()` |
| `src/users/users.controller.ts` | Uncomment `POST /users/sns` |

## Creating a new service from this boilerplate

1. **Clone and reset**
   ```bash
   git clone <repo> my-new-service && cd my-new-service
   rm -rf .git && git init
   ```

2. **Edit `src/app.constants.ts`** — change `SERVICE_NAME`, `STACK_ID_PREFIX`, `ENTITY_PREFIXES`

3. **Edit `.env`** — set your table name and domain

4. **Edit `src/global/environment/EnvConfig.ts`** — map any new env vars

5. **Build your entities, modules, and tests** following the patterns above

6. **Deploy**
   ```bash
   yarn deploy
   ```

## API Endpoints (example)

| Method | Path | Description |
|---|---|---|
| GET | `/` | Health check |
| GET | `/users` | List all users |
| GET | `/users/:id` | Get user by ID |
| POST | `/users` | Create a user |
| POST | `/users/sqs` | Send message to SQS (opt-in) |
| POST | `/users/sns` | Publish message to SNS (opt-in) |
