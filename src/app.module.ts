import { Module } from "@nestjs/common";
import { LoggerModule } from "nestjs-pino";
import { UsersModule } from "./users/users.module";
import { AppController } from "./app.controller";
import { APP } from "./app.constants";

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        autoLogging: {
          ignore: ({ url }: { url?: string }) =>
            url === "/" || url === "/health",
        },
        customProps: () => ({ service: APP.SERVICE_NAME }),
        redact: {
          paths: ['req.headers.authorization', 'req.headers["x-api-key"]'],
          censor: "***",
        },
        transport:
          process.env.LAMBDA_TASK_ROOT
            ? undefined
            : {
                target: "pino-pretty",
                options: { colorize: true, translateTime: true },
              },
      },
    }),
    UsersModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
