import * as cdk from "aws-cdk-lib";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { NodejsFunction, NodejsFunctionProps } from "aws-cdk-lib/aws-lambda-nodejs";

export interface LambdaStackProps {
  id: string;
  entry: string;
  functionName: string;
  environment?: Record<string, string>;
  handler?: string;
  runtime?: lambda.Runtime;
  timeout?: cdk.Duration;
  memorySize?: number;
  bundlingOverrides?: Partial<NodejsFunctionProps["bundling"]>;
}

export class LambdaStack extends Construct {
  public readonly lambda: NodejsFunction;

  constructor(scope: Construct, props: LambdaStackProps) {
    super(scope, props.id);

    this.lambda = new NodejsFunction(this, "Function", {
      runtime: props.runtime ?? lambda.Runtime.NODEJS_22_X,
      entry: props.entry,
      handler: props.handler ?? "handler",
      functionName: props.functionName,
      environment: props.environment,
      timeout: props.timeout,
      memorySize: props.memorySize,
      logRetention: logs.RetentionDays.ONE_MONTH,
      bundling: {
        tsconfig: "tsconfig.json",
        minify: false,
        keepNames: true,
        sourceMap: true,
        externalModules: [
          "mqtt", "amqplib", "nats", "kafkajs",
          "@grpc/grpc-js", "@grpc/proto-loader",
          "ioredis", "@nestjs/platform-socket.io",
          "amqp-connection-manager", "socket.io", "redis",
        ],
        ...props.bundlingOverrides,
      },
    });
  }
}
