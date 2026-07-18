import * as sns from "aws-cdk-lib/aws-sns";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { Construct } from "constructs";
import { LambdaSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import { APP } from "../../src/app.constants";

export interface SnsStackProps {
  topicName: string;
  lambdaSubscriber?: lambda.IFunction;
}

export class SnsStack extends Construct {
  public readonly topic: sns.Topic;

  constructor(scope: Construct, props: SnsStackProps) {
    const id = `${APP.STACK_ID_PREFIX}-${props.topicName}`;
    super(scope, id);

    this.topic = new sns.Topic(this, "Topic", {
      topicName: props.topicName,
    });

    if (props.lambdaSubscriber) {
      this.topic.addSubscription(new LambdaSubscription(props.lambdaSubscriber));
    }
  }

  grantPublish(lambda: lambda.IFunction) {
    this.topic.grantPublish(lambda);
  }
}
