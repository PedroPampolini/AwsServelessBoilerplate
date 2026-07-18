import { Test, TestingModule } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { DynamoDBDocument } from "@aws-sdk/lib-dynamodb";
import { UsersRepository } from "../../src/users/users.repository";
import { UserDto } from "../../src/users/entities/user.entity";

describe("UsersRepository", () => {
  let repository: UsersRepository;
  let mockDynamo: { send: jest.Mock };

  beforeEach(async () => {
    mockDynamo = { send: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersRepository,
        {
          provide: DynamoDBDocument.name,
          useValue: mockDynamo,
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue("test-table") },
        },
      ],
    }).compile();

    repository = module.get<UsersRepository>(UsersRepository);
  });

  describe("create", () => {
    it("should put item in dynamo and return user", async () => {
      mockDynamo.send.mockResolvedValue({});

      const user = new UserDto({
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Test",
        age: 25,
      });

      const result = await repository.create(user);

      expect(result).toEqual(user);
      expect(mockDynamo.send).toHaveBeenCalledTimes(1);
      expect(mockDynamo.send.mock.calls[0][0].input.TableName).toBe(
        "test-table",
      );
    });
  });

  describe("findAll", () => {
    it("should return users array from dynamo", async () => {
      mockDynamo.send.mockResolvedValue({
        Items: [
          {
            id: "550e8400-e29b-41d4-a716-446655440000",
            name: "Test",
            age: 25,
          },
        ],
      });

      const result = await repository.findAll();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe("Test");
    });

    it("should return empty array when no items", async () => {
      mockDynamo.send.mockResolvedValue({ Items: undefined });

      const result = await repository.findAll();

      expect(result).toEqual([]);
    });
  });

  describe("findById", () => {
    it("should return user when found", async () => {
      mockDynamo.send.mockResolvedValue({
        Items: [
          {
            id: "550e8400-e29b-41d4-a716-446655440000",
            name: "Test",
            age: 25,
          },
        ],
      });

      const result = await repository.findById(
        "550e8400-e29b-41d4-a716-446655440000",
      );

      expect(result).not.toBeNull();
      expect(result!.name).toBe("Test");
    });

    it("should return null when user not found", async () => {
      mockDynamo.send.mockResolvedValue({ Items: [] });

      const result = await repository.findById("nonexistent");

      expect(result).toBeNull();
    });
  });
});
