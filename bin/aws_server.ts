#!/usr/bin/env node
import "dotenv/config";
import "reflect-metadata";
import * as cdk from "aws-cdk-lib/core";
import { APP } from "../src/app.constants";
import { AwsServerStack } from "../lib/aws_server-stack";

const app = new cdk.App();

const stackName = `${APP.SERVICE_NAME}-stack`;

new AwsServerStack(app, `${APP.STACK_ID_PREFIX}-main`, {
  stackName,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});
