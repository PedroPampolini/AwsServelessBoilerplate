import { NotFoundException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { UsersController } from "../../src/users/users.controller";
import { UsersService } from "../../src/users/users.service";
import { CreateUserDto } from "../../src/users/dto/create-user.dto";
import { UserDto } from "../../src/users/entities/user.entity";

describe("UsersController", () => {
  let controller: UsersController;
  let service: jest.Mocked<UsersService>;

  const mockUser = new UserDto({
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Test User",
    age: 30,
  });

  beforeEach(async () => {
    const mockService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get(UsersService);
  });

  describe("findAll", () => {
    it("should return all users", async () => {
      service.findAll.mockResolvedValue([mockUser]);

      const result = await controller.findAll();

      expect(result).toEqual([mockUser]);
      expect(service.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe("findById", () => {
    it("should return a user by id", async () => {
      service.findById.mockResolvedValue(mockUser);

      const result = await controller.findById(mockUser.id);

      expect(result).toEqual(mockUser);
      expect(service.findById).toHaveBeenCalledWith(mockUser.id);
    });

    it("should throw NotFoundException when user not found", async () => {
      service.findById.mockResolvedValue(null);

      await expect(controller.findById("nonexistent")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("create", () => {
    it("should create a user", async () => {
      const dto: CreateUserDto = { name: "Test User", age: 30 };
      service.create.mockResolvedValue(mockUser);

      const result = await controller.create(dto);

      expect(result).toEqual(mockUser);
      expect(service.create).toHaveBeenCalledWith(dto);
    });
  });
});
