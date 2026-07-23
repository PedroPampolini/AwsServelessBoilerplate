import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { LoggerErrorInterceptor } from "nestjs-pino";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalInterceptors(new LoggerErrorInterceptor());

  await app.listen(3000);
}

bootstrap();
