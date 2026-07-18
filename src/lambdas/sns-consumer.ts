import { SNSEvent } from "aws-lambda";

export const handler = async (event: SNSEvent) => {
  for (const record of event.Records) {
    try {
      const body = JSON.parse(record.Sns.Message);
      console.log("[SNS] Received message:", body);
    } catch (error) {
      console.error("[SNS] Failed to process message:", record.Sns.Message, error);
      throw error;
    }
  }
};
