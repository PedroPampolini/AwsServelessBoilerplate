import * as cdk from "aws-cdk-lib";
import * as sqs from "aws-cdk-lib/aws-sqs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { Construct } from "constructs";
import { APP } from "../../src/app.constants";

export interface SqsStackProps {
  queueName: string;
  lambdaConsumer?: lambda.IFunction;
  visibilityTimeout?: cdk.Duration;
  retentionPeriod?: cdk.Duration;
  maxReceiveCount?: number;
}

export class SqsStack extends Construct {
  public readonly queue: sqs.Queue;
  public readonly deadLetterQueue: sqs.Queue;

  constructor(scope: Construct, props: SqsStackProps) {
    const id = `${APP.STACK_ID_PREFIX}-${props.queueName}`;
    super(scope, id);

    this.deadLetterQueue = new sqs.Queue(this, "DeadLetterQueue", {
      queueName: `${props.queueName}-dlq`,
      retentionPeriod: cdk.Duration.days(14),
    });

    this.queue = new sqs.Queue(this, "Queue", {
      queueName: props.queueName,
      visibilityTimeout: props.visibilityTimeout ?? cdk.Duration.seconds(30),
      retentionPeriod: props.retentionPeriod ?? cdk.Duration.days(4),
      deadLetterQueue: {
        queue: this.deadLetterQueue,
        maxReceiveCount: props.maxReceiveCount ?? 3,
      },
    });

    if (props.lambdaConsumer) {
      this.queue.grantConsumeMessages(props.lambdaConsumer);
      props.lambdaConsumer.addEventSourceMapping("SqsEventSource", {
        eventSourceArn: this.queue.queueArn,
        batchSize: 10,
      });
    }
  }

  grantSendMessages(lambda: lambda.IFunction) {
    this.queue.grantSendMessages(lambda);
  }
}
