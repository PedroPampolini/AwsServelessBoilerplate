import { SQSEvent } from "aws-lambda";
import pino from "pino";
import { APP } from "../app.constants";

const logger = pino({
  name: "SqsConsumer",
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: APP.SERVICE_NAME, context: "SqsConsumer" },
});

export const handler = async (event: SQSEvent) => {
  logger.info({ recordCount: event.Records.length }, "SQS event received");

  for (const record of event.Records) {
    try {
      const body = JSON.parse(record.body);
      logger.info({ body, messageId: record.messageId }, "SQS message processed");
    } catch (error) {
      logger.error({ error, messageId: record.messageId, body: record.body }, "SQS message failed");
      throw error;
    }
  }
};
