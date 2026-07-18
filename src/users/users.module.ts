import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AwsModule } from "../../lib/aws/aws.module";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";
import { UsersRepository } from "./users.repository";

import { SqsModule } from "../aws/sqs/sqs.module";
import { SnsModule } from "../aws/sns/sns.module";

@Module({
  // imports: [AwsModule, ConfigModule],
  imports: [AwsModule, ConfigModule, SqsModule, SnsModule],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService],
})
export class UsersModule {}
