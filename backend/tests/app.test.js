process.env.AI_API_KEY = "test-api-key";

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
const app = require("../src/app");
const pool = require("../src/config/db");

describe("TeamFlow API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /", () => {
    it("should return the API running message", async () => {
      const response = await request(app).get("/");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        message: "TeamFlow API is running",
      });
    });
  });

  describe("GET /health", () => {
    it("should return healthy status", async () => {
      const response = await request(app).get("/health");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: "healthy",
        service: "teamflow-api",
      });
    });
  });

  describe("GET /ready", () => {
    it("should return ready when database is connected", async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ "?column?": 1 }] });

      const response = await request(app).get("/ready");

      expect(pool.query).toHaveBeenCalledWith("SELECT 1");
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: "ready",
        database: "connected",
      });
    });

    it("should return 503 when database is unavailable", async () => {
      pool.query.mockRejectedValueOnce(new Error("Database unavailable"));

      const response = await request(app).get("/ready");

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        status: "not_ready",
        database: "disconnected",
      });
    });
  });
});