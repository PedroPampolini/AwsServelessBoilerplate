import { Body, Controller, Get, NotFoundException, Param, Post } from "@nestjs/common";
import { CreateUserDto } from "./dto/create-user.dto";
import { UsersService } from "./users.service";

@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAll() {
    return this.usersService.findAll();
  }

  @Get(":id")
  async findById(@Param("id") id: string) {
    const user = await this.usersService.findById(id);
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  @Post()
  async create(@Body() body: CreateUserDto) {
    return this.usersService.create(body);
  }

  // ---------- SQS / SNS (descomente ao ativar as integrações) ----------

  @Post("sqs")
  async sendToSqs(@Body() body: any) {
    return this.usersService.sendToSqs(body);
  }

  @Post("sns")
  async sendToSns(@Body() body: any) {
    return this.usersService.sendToSns(body);
  }
}
