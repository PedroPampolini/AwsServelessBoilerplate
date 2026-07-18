import { IsDefined, IsInt, IsString, Min } from "class-validator";

export class CreateUserDto {
  @IsString()
  @IsDefined()
  name: string;

  @IsInt()
  @Min(0)
  @IsDefined()
  age: number;
}
