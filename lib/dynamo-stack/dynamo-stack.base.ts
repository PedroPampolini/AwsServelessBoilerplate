import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Construct } from "constructs";
import { APP } from "../../src/app.constants";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";

export interface DynamoDBTableConstructProps {
  name: string;
  partitionKey: {
    name: string;
    type: dynamodb.AttributeType;
  };
  sortKey?: {
    name: string;
    type: dynamodb.AttributeType;
  };
  tableProps?: Partial<dynamodb.TableProps>;
}

export type TablePermissions =
  | "READ"
  | "WRITE"
  | "READ_WRITE"
  | "STREAM"
  | "STREAM_READ"
  | "FULL_ACCESS";

export class DynamoDbStack extends Construct {
  public readonly table: dynamodb.Table;

  constructor(scope: Construct, props: DynamoDBTableConstructProps) {
    const id = `${APP.STACK_ID_PREFIX}-${props.name}`;
    super(scope, id);

    this.table = new dynamodb.Table(this, "Table", {
      tableName: props.name,
      partitionKey: props.partitionKey,
      sortKey: props.sortKey,
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      ...props.tableProps,
    });
  }

  grantPermissions(lambda: NodejsFunction, permissions: TablePermissions[]) {
    permissions.forEach((permission) => {
      switch (permission) {
        case "READ":
          this.table.grantReadData(lambda);
          break;
        case "WRITE":
          this.table.grantWriteData(lambda);
          break;
        case "READ_WRITE":
          this.table.grantReadWriteData(lambda);
          break;
        case "STREAM":
          this.table.grantStream(lambda);
          break;
        case "STREAM_READ":
          this.table.grantStreamRead(lambda);
          break;
        case "FULL_ACCESS":
          this.table.grantFullAccess(lambda);
          break;
        default:
          throw new Error(`Permission ${permission} not found`);
      }
    });
  }
}
