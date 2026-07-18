import { randomUUID } from "crypto";
import { Injectable } from "@nestjs/common";
import { CreateUserDto } from "./dto/create-user.dto";
import { UserDto } from "./entities/user.entity";
import { UsersRepository } from "./users.repository";

import { SqsService } from "../aws/sqs/sqs.service";
import { SnsService } from "../aws/sns/sns.service";

@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly sqsService: SqsService,
    private readonly snsService: SnsService,
  ) {}

  async create(dto: CreateUserDto): Promise<UserDto> {
    const user = new UserDto({
      id: randomUUID(),
      name: dto.name,
      age: dto.age,
    });
    return this.repository.create(user);
  }

  async findAll(): Promise<UserDto[]> {
    return this.repository.findAll();
  }

  async findById(id: string): Promise<UserDto | null> {
    return this.repository.findById(id);
  }

  // ---------- SQS / SNS (descomente ao ativar as integrações) ----------

  async sendToSqs(data: any) {
    const queueUrl = process.env.SQS_QUEUE_URL;
    if (!queueUrl) throw new Error("SQS_QUEUE_URL not configured");
    return this.sqsService.send(queueUrl, data);
  }

  async sendToSns(data: any) {
    const topicArn = process.env.SNS_TOPIC_ARN;
    if (!topicArn) throw new Error("SNS_TOPIC_ARN not configured");
    return this.snsService.publish(topicArn, data);
  }
}
