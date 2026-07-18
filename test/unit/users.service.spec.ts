import { Test, TestingModule } from "@nestjs/testing";
import { UsersService } from "../../src/users/users.service";
import { UsersRepository } from "../../src/users/users.repository";
import { CreateUserDto } from "../../src/users/dto/create-user.dto";
import { UserDto } from "../../src/users/entities/user.entity";

describe("UsersService", () => {
  let service: UsersService;
  let repository: jest.Mocked<UsersRepository>;

  const mockUser = new UserDto({
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Test User",
    age: 30,
  });

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn(),
      findAll: jest.fn(),
      findById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repository = module.get(UsersRepository);
  });

  describe("create", () => {
    it("should create a user with uuid and return it", async () => {
      const dto: CreateUserDto = { name: "Test User", age: 30 };
      repository.create.mockImplementation((user) => Promise.resolve(user));

      const result = await service.create(dto);

      expect(result.name).toBe("Test User");
      expect(result.age).toBe(30);
      expect(result.id).toBeDefined();
      expect(repository.create).toHaveBeenCalledTimes(1);
    });
  });

  describe("findAll", () => {
    it("should return all users", async () => {
      repository.findAll.mockResolvedValue([mockUser]);

      const result = await service.findAll();

      expect(result).toEqual([mockUser]);
      expect(repository.findAll).toHaveBeenCalledTimes(1);
    });

    it("should return empty array when no users", async () => {
      repository.findAll.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe("findById", () => {
    it("should return a user by id", async () => {
      repository.findById.mockResolvedValue(mockUser);

      const result = await service.findById(mockUser.id);

      expect(result).toEqual(mockUser);
      expect(repository.findById).toHaveBeenCalledWith(mockUser.id);
    });

    it("should return null when user not found", async () => {
      repository.findById.mockResolvedValue(null);

      const result = await service.findById("nonexistent");

      expect(result).toBeNull();
    });
  });
});
