import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { DynamoDBDocument } from "@aws-sdk/lib-dynamodb";
import { ConfigService } from "@nestjs/config";
import { UsersModule } from "../../src/users/users.module";
import { AppController } from "../../src/app.controller";

describe("Users (e2e)", () => {
  let app: INestApplication;
  let mockDynamo: { send: jest.Mock };

  beforeAll(async () => {
    mockDynamo = { send: jest.fn() };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [UsersModule],
      controllers: [AppController],
    })
      .overrideProvider(DynamoDBDocument.name)
      .useValue(mockDynamo)
      .overrideProvider(ConfigService)
      .useValue({ get: jest.fn().mockReturnValue("test-table") })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("GET /users", () => {
    it("should return an empty array when no users exist", () => {
      mockDynamo.send.mockResolvedValue({ Items: [] });

      return request(app.getHttpServer())
        .get("/users")
        .expect(200)
        .expect([]);
    });

    it("should return users array", () => {
      mockDynamo.send.mockResolvedValue({
        Items: [
          {
            id: "550e8400-e29b-41d4-a716-446655440000",
            name: "Test",
            age: 30,
          },
        ],
      });

      return request(app.getHttpServer())
        .get("/users")
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveLength(1);
          expect(res.body[0].name).toBe("Test");
        });
    });
  });

  describe("POST /users", () => {
    it("should create a user (201)", () => {
      mockDynamo.send.mockResolvedValue({});

      return request(app.getHttpServer())
        .post("/users")
        .send({ name: "New User", age: 25 })
        .expect(201)
        .expect((res) => {
          expect(res.body.name).toBe("New User");
          expect(res.body.age).toBe(25);
          expect(res.body.id).toBeDefined();
        });
    });

    it("should return 400 when body is invalid", () => {
      return request(app.getHttpServer())
        .post("/users")
        .send({ name: "No Age" })
        .expect(400);
    });
  });

  describe("GET /users/:id", () => {
    it("should return a user by id", () => {
      mockDynamo.send.mockResolvedValue({
        Items: [
          {
            id: "550e8400-e29b-41d4-a716-446655440000",
            name: "Test",
            age: 30,
          },
        ],
      });

      return request(app.getHttpServer())
        .get("/users/550e8400-e29b-41d4-a716-446655440000")
        .expect(200)
        .expect((res) => {
          expect(res.body.name).toBe("Test");
        });
    });

    it("should return 404 when user not found", () => {
      mockDynamo.send.mockResolvedValue({ Items: [] });

      return request(app.getHttpServer())
        .get("/users/nonexistent")
        .expect(404);
    });
  });

  describe("GET /", () => {
    it("should return health check", () => {
      return request(app.getHttpServer())
        .get("/")
        .expect(200)
        .expect("Hello World");
    });
  });
});
