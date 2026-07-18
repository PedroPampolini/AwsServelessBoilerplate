import { IsInt, IsString, IsUUID, Min } from "class-validator";
import { BaseDto } from "../../global/entity/base.entity";
import { ENTITY_PREFIXES } from "../../app.constants";

export interface IUser {
  id: string;
  name: string;
  age: number;
}

export class UserDto extends BaseDto implements IUser {
  public static PK_PREFIX = ENTITY_PREFIXES.USER;
  public static SK_PREFIX = ENTITY_PREFIXES.USER;

  constructor(data: Partial<UserDto>) {
    super();
    Object.assign(this, data);
  }

  protected getIdForPartitionKey(): string {
    return this.id;
  }

  protected getIdForSortKey(): string {
    return this.id;
  }

  @IsString()
  @IsUUID()
  id: string;

  @IsString()
  name: string;

  @IsInt()
  @Min(0)
  age: number;
}
