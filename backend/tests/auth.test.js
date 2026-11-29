
process.env.AI_API_KEY = "test-api-key";
process.env.JWT_SECRET = "test-jwt-secret";

jest.mock("../src/config/db", () => ({
  query: jest.fn(),
}));

jest.mock("../src/config/redis", () => ({
  on: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  quit: jest.fn(),
  disconnect: jest.fn(),
}));

const request = require("supertest");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const pool = require("../src/config/db");

describe("Authentication API", () => {
  let passwordHash;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash("password123", 10);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /api/auth/register", () => {
    it("should reject missing fields", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "Name, email and password are required"
      );
    });

    it("should reject passwords shorter than 6 characters", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Test User",
          email: "test@example.com",
          password: "123",
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "Password must be at least 6 characters"
      );
    });

    it("should reject an already registered email", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ id: 1 }],
      });

      const response = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Test User",
          email: "test@example.com",
          password: "password123",
        });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Email already registered"
      );
    });

    it("should register a user successfully", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              name: "Test User",
              email: "test@example.com",
              created_at: "2026-01-01",
            },
          ],
        });

      const response = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Test User",
          email: "TEST@example.com",
          password: "password123",
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe(
        "Registration successful"
      );
      expect(response.body.user.email).toBe(
        "test@example.com"
      );
      expect(response.body.token).toBeDefined();

      expect(
        jwt.verify(response.body.token, process.env.JWT_SECRET)
          .userId
      ).toBe(2);

      expect(pool.query).toHaveBeenCalledTimes(2);
    });
  });

  describe("POST /api/auth/login", () => {
    it("should reject missing fields", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "Email and password are required"
      );
    });

    it("should reject an unknown email", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [],
      });

      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "unknown@example.com",
          password: "password123",
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Invalid email or password"
      );
    });

    it("should reject an incorrect password", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: "Test User",
            email: "test@example.com",
            password_hash: passwordHash,
          },
        ],
      });

      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "test@example.com",
          password: "wrongpassword",
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Invalid email or password"
      );
    });

    it("should login successfully", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: "Test User",
            email: "test@example.com",
            password_hash: passwordHash,
            created_at: "2026-01-01",
          },
        ],
      });

      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "TEST@example.com",
          password: "password123",
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Login successful"
      );
      expect(response.body.user.email).toBe(
        "test@example.com"
      );
      expect(response.body.token).toBeDefined();

      expect(
        jwt.verify(response.body.token, process.env.JWT_SECRET)
          .userId
      ).toBe(1);
    });
  });

  describe("GET /api/auth/me", () => {
    it("should reject requests without a token", async () => {
      const response = await request(app).get(
        "/api/auth/me"
      );

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Authentication required"
      );
    });

    it("should reject an invalid token", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid-token");

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Invalid or expired token"
      );
    });

    it("should return the authenticated user", async () => {
      const token = jwt.sign(
        { userId: 1 },
        process.env.JWT_SECRET
      );

      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: "Test User",
            email: "test@example.com",
            created_at: "2026-01-01",
          },
        ],
      });

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.user.id).toBe(1);
      expect(response.body.user.email).toBe(
        "test@example.com"
      );
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("WHERE id = $1"),
        [1]
      );
    });

    it("should return 404 when authenticated user does not exist", async () => {
      const token = jwt.sign(
        { userId: 99 },
        process.env.JWT_SECRET
      );

      pool.query.mockResolvedValueOnce({
        rows: [],
      });

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe(
        "User not found"
      );
    });
  });
});
