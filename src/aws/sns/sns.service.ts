import { Injectable } from "@nestjs/common";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

@Injectable()
export class SnsService {
  private readonly client = new SNSClient({});

  async publish(topicArn: string, body: any) {
    await this.client.send(
      new PublishCommand({
        TopicArn: topicArn,
        Message: JSON.stringify(body),
      }),
    );
  }
}
