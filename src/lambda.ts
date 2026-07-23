import "reflect-metadata";
import { Handler, Context, Callback } from "aws-lambda";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { LoggerErrorInterceptor } from "nestjs-pino";
import { AppModule } from "./app.module";
import serverlessExpress from "@codegenie/serverless-express";
import express from "express";
import pino from "pino";

const logger = pino({ name: "Lambda" });

let cachedServer: Handler;

async function bootstrap(): Promise<Handler> {
  const expressApp = express();
  const adapter = new ExpressAdapter(expressApp);
  const app = await NestFactory.create(AppModule, adapter, {
    bufferLogs: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalInterceptors(new LoggerErrorInterceptor());

  await app.init();

  const server = serverlessExpress({ app: expressApp });

  return server;
}

export const handler: Handler = async (
  event: any,
  context: Context,
  callback: Callback,
) => {
  if (!cachedServer) {
    cachedServer = await bootstrap();
  }

  logger.info({ eventType: event.rawPath ? "http" : "other" }, "Lambda invoked");

  return cachedServer(event, context, callback);
};
