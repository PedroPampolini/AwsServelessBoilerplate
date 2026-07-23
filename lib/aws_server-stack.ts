import { APP } from "../src/app.constants";
import * as cdk from "aws-cdk-lib/core";
import { Construct } from "constructs";
import path from "path";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import { LambdaStack } from "./lambda-stack/lambda-stack.base";
import { DynamoDbStack } from "./dynamo-stack/dynamo-stack.base";
import { EnvConfig } from "../src/global/environment/EnvConfig";
import { SqsStack } from "./sqs-stack/sqs-stack.base";
import { SnsStack } from "./sns-stack/sns-stack.base";

export class AwsServerStack extends cdk.Stack {
  loadEnvironment() {
    const env: Record<string, string | undefined> = {};
    env[EnvConfig.usersTableName] = process.env[EnvConfig.usersTableName];
    env[EnvConfig.apiDomainName] = process.env[EnvConfig.apiDomainName];
    env[EnvConfig.lokiUrl] = process.env[EnvConfig.lokiUrl];
    env[EnvConfig.lokiUsername] = process.env[EnvConfig.lokiUsername];
    env[EnvConfig.lokiToken] = process.env[EnvConfig.lokiToken];

    const definedEnvs = [
      env[EnvConfig.usersTableName],
      env[EnvConfig.apiDomainName],
    ];

    definedEnvs.forEach((_env) => {
      if (!_env) {
        throw new Error("Some env variables are undefined");
      }
    });

    return env as Record<string, string>;
  }

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const environment = this.loadEnvironment();

    // ---------- LAMBDA ----------

    const apiLambda = new LambdaStack(this, {
      id: "ApiLambda",
      entry: path.join(__dirname, "..", "dist", "src", "lambda.js"),
      functionName: `${APP.SERVICE_NAME}-api`,
      environment: environment,
    });

    // ---------- API GATEWAY ----------

    const gateway = new apigateway.RestApi(this, "ApiGateway", {
      restApiName: `${APP.SERVICE_NAME}-api`,
      deployOptions: { stageName: "prod" },
    });

    const proxyResource = gateway.root.addResource("{proxy+}");

    proxyResource.addMethod(
      "ANY",
      new apigateway.LambdaIntegration(apiLambda.lambda, { proxy: true }),
      { apiKeyRequired: true },
    );

    gateway.root.addMethod(
      "ANY",
      new apigateway.LambdaIntegration(apiLambda.lambda, { proxy: true }),
      { apiKeyRequired: true },
    );

    // ---------- API KEY ----------

    const apikey = gateway.addApiKey("ApiKey", {
      apiKeyName: `${APP.SERVICE_NAME}-api-key`,
    });

    const usagePlan = gateway.addUsagePlan("UsagePlan", {
      name: `${APP.SERVICE_NAME}-usage-plan`,
      throttle: { rateLimit: 100, burstLimit: 20 },
      quota: { limit: 100_000, period: apigateway.Period.MONTH },
    });

    usagePlan.addApiKey(apikey);
    usagePlan.addApiStage({ stage: gateway.deploymentStage });

    // ---------- SQS (opcional — descomente para ativar + o import no topo) ----------

    const sqsConsumer = new LambdaStack(this, {
      id: "SqsConsumer",
      entry: path.join(
        __dirname,
        "..",
        "dist",
        "src",
        "lambdas",
        "sqs-consumer.js",
      ),
      functionName: `${APP.SERVICE_NAME}-sqs-consumer`,
    });

    const sqsStack = new SqsStack(this, {
      queueName: `${APP.SERVICE_NAME}-queue`,
      lambdaConsumer: sqsConsumer.lambda,
    });
    sqsStack.grantSendMessages(apiLambda.lambda);
    apiLambda.lambda.addEnvironment("SQS_QUEUE_URL", sqsStack.queue.queueUrl);

    // ---------- SNS (opcional — descomente para ativar + o import no topo) ----------

    const snsConsumer = new LambdaStack(this, {
      id: "SnsConsumer",
      entry: path.join(
        __dirname,
        "..",
        "dist",
        "src",
        "lambdas",
        "sns-consumer.js",
      ),
      functionName: `${APP.SERVICE_NAME}-sns-consumer`,
    });

    const snsStack = new SnsStack(this, {
      topicName: `${APP.SERVICE_NAME}-topic`,
      lambdaSubscriber: snsConsumer.lambda,
    });
    snsStack.grantPublish(apiLambda.lambda);
    apiLambda.lambda.addEnvironment("SNS_TOPIC_ARN", snsStack.topic.topicArn);

    // ---------- LOKI FORWARDER ----------

    const lokiForwarder = new LambdaStack(this, {
      id: "LokiForwarder",
      entry: path.join(
        __dirname,
        "..",
        "dist",
        "src",
        "lambdas",
        "loki-log-forwarder.js",
      ),
      functionName: `${APP.SERVICE_NAME}-loki-forwarder`,
      environment: {
        [EnvConfig.lokiUrl]: environment[EnvConfig.lokiUrl],
        [EnvConfig.lokiUsername]: environment[EnvConfig.lokiUsername],
        [EnvConfig.lokiToken]: environment[EnvConfig.lokiToken],
      },
    });

    const lokiSubscriptions = [
      { id: "ApiLambda", lambda: apiLambda.lambda },
      { id: "SqsLambda", lambda: sqsConsumer.lambda },
      { id: "SnsLambda", lambda: snsConsumer.lambda },
    ];

    for (const { id, lambda: fn } of lokiSubscriptions) {
      const logGroupName = `/aws/lambda/${fn.functionName}`;
      const sourceArn = `arn:aws:logs:${this.region}:${this.account}:log-group:${logGroupName}:*`;

      const permission = new lambda.CfnPermission(this, `${id}CwLogsPermission`, {
        functionName: lokiForwarder.lambda.functionArn,
        principal: "logs.amazonaws.com",
        action: "lambda:InvokeFunction",
        sourceArn,
      });

      const subscription = new logs.CfnSubscriptionFilter(this, `${id}LogSubscription`, {
        logGroupName,
        filterPattern: "",
        destinationArn: lokiForwarder.lambda.functionArn,
      });
      subscription.node.addDependency(permission);
    }

    // ---------- DOMAIN (opcional, descomente se for usar) ----------
    //
    // const certificate = new certificateManager.Certificate(this, "Cert", {
    //   domainName: environment[EnvConfig.apiDomainName],
    //   validation: certificateManager.CertificateValidation.fromDns(),
    // });
    //
    // const domainName = new apigateway.DomainName(this, "DomainName", {
    //   domainName: environment[EnvConfig.apiDomainName],
    //   certificate,
    //   endpointType: apigateway.EndpointType.REGIONAL,
    //   securityPolicy: apigateway.SecurityPolicy.TLS_1_2,
    // });
    //
    // new apigateway.BasePathMapping(this, "BasePathMapping", {
    //   domainName,
    //   restApi: gateway,
    //   stage: gateway.deploymentStage,
    // });

    // ---------- DYNAMODB ----------

    const usersTable = new DynamoDbStack(this, {
      name: environment[EnvConfig.usersTableName],
      partitionKey: {
        name: "partitionKey",
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: "sortKey",
        type: dynamodb.AttributeType.STRING,
      },
    });

    usersTable.grantPermissions(apiLambda.lambda, ["READ_WRITE"]);

    // ---------- OUTPUTS ----------

    new cdk.CfnOutput(this, "Output", {
      value: JSON.stringify({ tableName: usersTable.table.tableName }, null, 2),
    });
  }
}
