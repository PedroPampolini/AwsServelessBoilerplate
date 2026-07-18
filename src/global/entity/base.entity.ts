import { Expose, instanceToPlain } from "class-transformer";

export abstract class BaseDto {
  static readonly PK_PREFIX: string;
  static readonly SK_PREFIX: string;

  static buildPartitionKey(id: string) {
    return `${this.PK_PREFIX}#${id}`;
  }

  static buildSortKey(id: string) {
    return `${this.SK_PREFIX}#${id}`;
  }

  toItem(): Record<string, any> {
    return instanceToPlain(this, { groups: ["dynamo"] });
  }

  toJson(): Record<string, any> {
    return instanceToPlain(this);
  }

  protected abstract getIdForPartitionKey(): string;

  @Expose({ groups: ["dynamo"] })
  get partitionKey(): string {
    return (this.constructor as typeof BaseDto).buildPartitionKey(
      this.getIdForPartitionKey(),
    );
  }
  set partitionKey(value: string) {}

  protected abstract getIdForSortKey(): string;

  @Expose({ groups: ["dynamo"] })
  get sortKey(): string {
    return (this.constructor as typeof BaseDto).buildSortKey(
      this.getIdForSortKey(),
    );
  }

  set sortKey(value: string) {}
}
