import { SQSEvent } from "aws-lambda";

export const handler = async (event: SQSEvent) => {
  for (const record of event.Records) {
    try {
      const body = JSON.parse(record.body);
      console.log("[SQS] Received message:", body);
    } catch (error) {
      console.error("[SQS] Failed to process message:", record.body, error);
      throw error;
    }
  }
};
