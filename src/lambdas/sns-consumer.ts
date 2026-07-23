import { SNSEvent } from "aws-lambda";
import pino from "pino";
import { APP } from "../app.constants";

const logger = pino({
  name: "SnsConsumer",
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: APP.SERVICE_NAME, context: "SnsConsumer" },
});

export const handler = async (event: SNSEvent) => {
  logger.info({ recordCount: event.Records.length }, "SNS event received");

  for (const record of event.Records) {
    try {
      const body = JSON.parse(record.Sns.Message);
      logger.info({ body, messageId: record.Sns.MessageId }, "SNS message processed");
    } catch (error) {
      logger.error({ error, messageId: record.Sns.MessageId, message: record.Sns.Message }, "SNS message failed");
      throw error;
    }
  }
};
