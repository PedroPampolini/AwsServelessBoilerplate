# Context — Server Boilerplate

> Este arquivo serve como contexto para conversas futuras sobre este boilerplate.
> Mantenha-o atualizado com decisões de arquitetura, estrutura e padrões.

---

## Stack

| Componente | Tecnologia |
|---|---|
| Runtime | Node.js 22 + TypeScript 5.9 |
| Framework | NestJS 11 |
| AWS SDK | v3 (`@aws-sdk/*`) |
| Database | DynamoDB (single-table design) |
| Infra as Code | AWS CDK 2 |
| Lambda Adapter | @codegenie/serverless-express |
| Validação | class-validator + class-transformer |
| Logger | `pino` + `nestjs-pino` (JSON estruturado) |
| Observabilidade | Grafana Cloud Loki (CloudWatch → Lambda forwarder) |
| Testes | Jest + ts-jest + supertest |
| Package manager | Yarn v1 |

---

## Estrutura de diretórios

```
src/
├── main.ts                          # Bootstrap local (porta 3000)
├── lambda.ts                        # Handler Lambda com warm cache
├── app.module.ts                    # Módulo raiz
├── app.controller.ts                # Health check (GET /)
├── app.constants.ts                 # CONSTANTES CENTRAIS (renomeie aqui)
├── global/
│   ├── entity/base.entity.ts        # BaseDto abstrato para DynamoDB
│   └── environment/EnvConfig.ts     # Mapeamento de env vars
├── users/                           # Módulo CRUD de exemplo
│   ├── users.module.ts, controller, service, repository
│   ├── dto/create-user.dto.ts
│   └── entities/user.entity.ts      # UserDto extends BaseDto
├── lambdas/                         # Lambdas standalone (sem NestJS)
│   ├── sqs-consumer.ts              # Consumer SQS (pino logger)
│   ├── sns-consumer.ts              # Consumer SNS (pino logger)
│   └── loki-log-forwarder.ts        # Forwarder CloudWatch → Grafana Loki
└── aws/                             # Integrações AWS opt-in
    ├── sqs/sqs.service.ts, module.ts
    └── sns/sns.service.ts, module.ts

grafana-dashboards/
└── main-dashboard.json              # Dashboard Grafana com métricas do Loki

lib/
├── aws/aws.module.ts                # Provider DynamoDBDocument
├── aws_server-stack.ts              # Stack CDK principal
├── lambda-stack/lambda-stack.base.ts # Construct Lambda reutilizável
├── dynamo-stack/dynamo-stack.base.ts # Construct DynamoDB reutilizável
├── sqs-stack/sqs-stack.base.ts      # Construct SQS reutilizável (opt-in)
└── sns-stack/sns-stack.base.ts      # Construct SNS reutilizável (opt-in)
```

---

## CDK Stack (`lib/aws_server-stack.ts`)

Cria uma stack CloudFormation chamada `ServerBoilerplate-stack` com:

### Sempre ativo
- **Lambda** (`NodejsFunction`) — NestJS via `@codegenie/serverless-express`
- **API Gateway REST** — proxy `{proxy+}` para Lambda, com API Key + Usage Plan
- **Tabela DynamoDB** — single-table com PK `partitionKey`, SK `sortKey`
- **Loki Forwarder** — Lambda standalone + subscription filters (API, SQS consumer, SNS consumer) que enviam logs do CloudWatch para Grafana Cloud Loki

### Opt-in (comentado)
- **SQS** — fila + consumer Lambda + env var `SQS_QUEUE_URL`
- **SNS** — tópico + subscriber Lambda + env var `SNS_TOPIC_ARN`

### Como ativar uma integração opt-in
1. Descomentar o `import` no topo do stack
2. Descomentar o bloco de criação no construtor
3. Descomentar o import do módulo NestJS correspondente
4. Descomentar os endpoints/métodos no UsersController/Service

---

## Constructs reutilizáveis

### LambdaStack
```ts
new LambdaStack(scope, {
  id: "MyLambda",
  entry: "dist/src/lambdas/my-handler.js",
  functionName: "my-function-name",
  environment: { KEY: "value" },
})
```
Propriedades: `id`, `entry`, `functionName`, `environment?`, `handler?` (default "handler"), `runtime?` (default NODEJS_22_X), `timeout?`, `memorySize?`, `bundlingOverrides?`
Acesso: `.lambda` (NodejsFunction)

### DynamoDbStack
```ts
new DynamoDbStack(scope, {
  name: "my-table",
  partitionKey: { name: "PK", type: AttributeType.STRING },
  sortKey: { name: "SK", type: AttributeType.STRING },
})
```
Acesso: `.table` (Table)
Métodos: `.grantPermissions(lambda, ["READ_WRITE"])`

### SqsStack (opt-in)
```ts
new SqsStack(scope, {
  queueName: "my-queue",
  lambdaConsumer?: myLambda,      // consumer automático
  visibilityTimeout?: Duration,
  retentionPeriod?: Duration,
  maxReceiveCount?: number,       // default 3 (DLQ automático)
})
```
Acesso: `.queue` (Queue), `.deadLetterQueue` (Queue)
Métodos: `.grantSendMessages(lambda)`

### SnsStack (opt-in)
```ts
new SnsStack(scope, {
  topicName: "my-topic",
  lambdaSubscriber?: myLambda,    // subscriber automático
})
```
Acesso: `.topic` (Topic)
Métodos: `.grantPublish(lambda)`

---

## Padrões de código

### Entidade DynamoDB (single-table)
```ts
export class XDto extends BaseDto implements IX {
  static PK_PREFIX = ENTITY_PREFIXES.X;
  static SK_PREFIX = ENTITY_PREFIXES.X;

  constructor(data: Partial<XDto>) { super(); Object.assign(this, data); }
  protected getIdForPartitionKey(): string { return this.id; }
  protected getIdForSortKey(): string { return this.id; }

  @IsString() id: string;
  // ... campos com class-validator
}
```

### Repository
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

### Module importa AwsModule + ConfigModule para acesso ao DynamoDB

---

## Testes

| Tipo | Onde | O que testa |
|---|---|---|
| Unit | `test/unit/` | Controller, Service (com mocks) |
| Integration | `test/integration/` | Repository (DynamoDB mock) |
| E2E | `test/e2e/` | NestJS TestingModule + supertest |

Comandos:
```bash
yarn test           # unit + integration
yarn test:e2e       # e2e
```

---

## CI/CD

- Deploy: `yarn deploy` (roda `tsc`, `cdk bootstrap`, `cdk deploy --all`)
- `cdk.json` aponta para `bin/aws_server.ts`
- As variáveis de ambiente são carregadas via `dotenv` no entry point do CDK

---

## Custos (princípio: zero quando ocioso)

| Recurso | Custo ocioso | Observação |
|---|---|---|
| Lambda | $0 (sem invocações) | Pay-per-use |
| API Gateway | $0 (sem requests) | Pay-per-use |
| DynamoDB | ~$0.10/mês (1GB armazenado) | Pay-per-request |
| SQS | $0 (sem mensagens) | 1M requests grátis/mês |
| SNS | $0 (sem publicações) | 1M publicações grátis/mês |
| SES | $0 (sem envios) | $0.10/1000 emails |
| S3 | ~$0.023/GB/mês vazio | Mínimo centavos |
| EventBridge | $0 (sem regras) | Scheduler custa ~$1/mês por regra |

| Grafana Cloud Loki | $0 (até 50 GB/mês) | 14 dias de retenção no free tier |

Nada de EC2, ECS, RDS — tudo serverless, pay-per-use.

---

## Logging e Observabilidade (Grafana Cloud Loki)

### Pipeline de logs

```
NestJS (Lambda) → pino → stdout (JSON) → CloudWatch Logs
                                              ↓
                                      subscription filter
                                              ↓
                                Loki-forwarder Lambda
                                              ↓
                         POST /loki/api/v1/push (HTTP Basic Auth)
                                              ↓
                                   Grafana Cloud Loki
                                              ↓
                                  Dashboards no Grafana
```

### Labels do Loki

| Label | Valor | Exemplo |
|---|---|---|
| `service` | `APP.SERVICE_NAME` | `ServerBoilerplate` |
| `context` | Nome da classe | `UsersService`, `Lambda` |
| `level` | Nível do log | `info`, `error`, `warn` |
| `lambda` | Nome da função Lambda | `ServerBoilerplate-api` |

### Env vars necessárias

| Variável | Descrição |
|---|---|
| `GRAFANA_LOKI_URL` | URL base do Loki (`https://<instance>.grafana.net`) |
| `GRAFANA_INSTANCE_NAME` | Instance ID do Grafana Cloud (user ID) |
| `GRAFANA_LOKI_WRITE` | Token de escrita (Access Policy) |

### Dashboards

O arquivo `grafana-dashboards/main-dashboard.json` contém um dashboard pré-construído com:
- Total Requests, Error Rate, Avg Latency (stat)
- Requests/min por método + URL (timeseries)
- Erros 4xx/5xx por minuto (timeseries)
- Latência p50/p95/p99 (timeseries)
- Status Codes Breakdown (stacked)
- Top 10 Endpoints (bargauge)

### autoLogging

O `nestjs-pino` usa `pino-http` com `autoLogging: true`, logando automaticamente toda request/response. Em ambiente Lambda, o API Gateway encerra a conexão abruptamente após receber a resposta, fazendo o `pino-http` emitir `"request aborted"` como falso positivo (não afeta o funcionamento, apenas o log).

---

## Configuração inicial para novo serviço

1. `src/app.constants.ts` — `SERVICE_NAME`, `STACK_ID_PREFIX`, `ENTITY_PREFIXES`
2. `.env` — tabela, domínio, Loki URL/User/Token
3. `src/global/environment/EnvConfig.ts` — mapeamento de env vars
