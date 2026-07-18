import "reflect-metadata";
import { Handler, Context, Callback } from "aws-lambda";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";
import serverlessExpress from "@codegenie/serverless-express";
import express from "express";
import { Logger } from "@nestjs/common";

let cachedServer: Handler;

const logger = new Logger("Lambda");
logger.log = console.log;
logger.error = console.error;

async function bootstrap(): Promise<Handler> {
  const expressApp = express();
  const adapter = new ExpressAdapter(expressApp);
  const app = await NestFactory.create(AppModule, adapter);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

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

  logger.log(`Evento recebido: ${JSON.stringify(event)}`);

  return cachedServer(event, context, callback);
};
