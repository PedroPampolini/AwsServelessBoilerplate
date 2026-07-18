import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EnvConfig } from "../global/environment/EnvConfig";
import { UserDto } from "./entities/user.entity";
import {
  DynamoDBDocument,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";

@Injectable()
export class UsersRepository {
  constructor(
    @Inject(DynamoDBDocument.name)
    private readonly dynamoDBDocument: DynamoDBDocument,
    private readonly configService: ConfigService,
  ) {}

  get table() {
    return this.configService.get<string>(EnvConfig.usersTableName);
  }

  async create(user: UserDto): Promise<UserDto> {
    const command = new PutCommand({
      TableName: this.table,
      Item: user.toItem(),
    });
    await this.dynamoDBDocument.send(command);
    return user;
  }

  async findAll(): Promise<UserDto[]> {
    const command = new ScanCommand({
      TableName: this.table,
      FilterExpression: "begins_with(partitionKey, :pk)",
      ExpressionAttributeValues: {
        ":pk": UserDto.PK_PREFIX,
      },
    });
    const result = await this.dynamoDBDocument.send(command);
    if (!result.Items) return [];
    return result.Items.map((item) => new UserDto(item));
  }

  async findById(id: string): Promise<UserDto | null> {
    const pk = UserDto.buildPartitionKey(id);
    const sk = UserDto.buildSortKey(id);
    const command = new QueryCommand({
      TableName: this.table,
      KeyConditionExpression: "partitionKey = :pk AND sortKey = :sk",
      ExpressionAttributeValues: {
        ":pk": pk,
        ":sk": sk,
      },
    });
    const result = await this.dynamoDBDocument.send(command);
    if (!result.Items || result.Items.length === 0) return null;
    return new UserDto(result.Items[0]);
  }
}
