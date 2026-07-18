import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocument } from "@aws-sdk/lib-dynamodb";
import { Module } from "@nestjs/common";

@Module({
  providers: [
    {
      provide: DynamoDBClient.name,
      useFactory: () => new DynamoDBClient(),
    },
    {
      provide: DynamoDBDocument.name,
      useFactory: (client: DynamoDBClient) => DynamoDBDocument.from(client),
      inject: [DynamoDBClient.name],
    },
  ],
  exports: [DynamoDBClient.name, DynamoDBDocument.name],
})
export class AwsModule {}
