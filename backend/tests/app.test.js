
jest.mock("../src/config/redis", () => ({
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
}));

jest.mock("../src/config/db", () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

jest.mock("../src/ai/ai.service", () => ({}));
jest.mock("../src/ai/task-generator.service", () => ({}));

jest.mock("../src/middleware/auth.middleware", () => 
  (req, res, next) => {
    req.user = { id: 1 };
    next();
  }
);

jest.mock("../src/middleware/organization.middleware", () => 
  (req, res, next) => {
    req.organization = {
      id: Number(req.params.organizationId),
      role: "OWNER",
    };
    next();
  }
);

jest.mock("../src/middleware/role.middleware", () => 
  (...roles) => (req, res, next) => {
    next();
  }
);

jest.mock("../src/utils/cache", () => ({
  getOrSetCache: jest.fn((key, ttl, fetchData) => fetchData()),
}));

process.env.JWT_SECRET = "test-secret";

const request = require("supertest");
const app = require("../src/app");
const pool = require("../src/config/db");
const redis = require("../src/config/redis");
const { getOrSetCache } = require("../src/utils/cache");
const bcrypt = require("bcrypt");

beforeEach(() => {
  pool.query.mockReset();
  pool.connect.mockReset();

  redis.del.mockReset();

  getOrSetCache.mockClear();
  getOrSetCache.mockImplementation((key, ttl, fetchData) => fetchData());
});

afterEach(() => {
  jest.restoreAllMocks();
});



describe("Auth API validation", () => {
  test("POST /api/auth/register rejects missing fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Name, email and password are required"
    );
  });

  test("POST /api/auth/register rejects short passwords", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "12345",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Password must be at least 6 characters"
    );
  });

  test("POST /api/auth/login rejects missing fields", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Email and password are required"
    );
  });

  test("POST /api/auth/register successfully registers a user", async () => {
    jest.spyOn(bcrypt, "hash").mockResolvedValue("fake-hash");

    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: "Test User",
            email: "test@example.com",
            created_at: new Date(),
          },
        ],
      });

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "password123",
      });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("Registration successful");
    expect(response.body.user.email).toBe("test@example.com");
    expect(response.body.token).toBeDefined();

    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(bcrypt.hash).toHaveBeenCalled();
  });

  test("POST /api/auth/login successfully logs in a user", async () => {
    jest.spyOn(bcrypt, "compare").mockResolvedValue(true);

    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          name: "Test User",
          email: "test@example.com",
          password_hash: "fake-hash",
          created_at: new Date(),
        },
      ],
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "test@example.com",
        password: "password123",
      });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Login successful");
    expect(response.body.user.email).toBe("test@example.com");
    expect(response.body.token).toBeDefined();

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(bcrypt.compare).toHaveBeenCalledWith(
      "password123",
      "fake-hash"
    );
  });

  test("POST /api/auth/login rejects incorrect credentials", async () => {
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
});

describe("Organizations API", () => {
  test("GET /api/organizations returns the user's organizations", async () => {
    const organizations = [
      {
        id: 10,
        name: "TeamFlow",
        created_by: 1,
        role: "OWNER",
      },
    ];

    pool.query.mockResolvedValueOnce({
      rows: organizations,
    });

    const response = await request(app)
      .get("/api/organizations");

    expect(response.status).toBe(200);
    expect(response.body.organizations).toEqual(organizations);

    expect(getOrSetCache).toHaveBeenCalledWith(
      "user:1:organizations",
      60,
      expect.any(Function)
    );

    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  test("GET /api/organizations returns an empty list when user has no organizations", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [],
    });

    const response = await request(app)
      .get("/api/organizations");

    expect(response.status).toBe(200);
    expect(response.body.organizations).toEqual([]);
  });

  test("GET /api/organizations returns 500 when database fails", async () => {
    pool.query.mockRejectedValueOnce(
      new Error("Database failure")
    );

    const response = await request(app)
      .get("/api/organizations");

    expect(response.status).toBe(500);
    expect(response.body.message).toBe(
      "Failed to fetch organizations"
    );
  });

  test("POST /api/organizations rejects an empty name", async () => {
    const client = {
      query: jest.fn(),
      release: jest.fn(),
    };

    pool.connect.mockResolvedValueOnce(client);

    const response = await request(app)
      .post("/api/organizations")
      .send({ name: " " });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Organization name is required"
    );

    expect(client.release).toHaveBeenCalled();
  });

  test("POST /api/organizations successfully creates an organization", async () => {
    const organization = {
      id: 10,
      name: "TeamFlow",
      created_by: 1,
    };

    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [organization] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({}),
      release: jest.fn(),
    };

    pool.connect.mockResolvedValueOnce(client);

    const response = await request(app)
      .post("/api/organizations")
      .send({ name: " TeamFlow " });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe(
      "Organization created successfully"
    );
    expect(response.body.organization).toEqual(organization);
    expect(response.body.role).toBe("OWNER");

    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.query).toHaveBeenNthCalledWith(1, "BEGIN");
    expect(client.query).toHaveBeenNthCalledWith(4, "COMMIT");

    expect(redis.del).toHaveBeenCalledWith(
      "user:1:organizations"
    );

    expect(client.release).toHaveBeenCalled();
  });

  test("GET /api/organizations/:organizationId returns organization details", async () => {
    const organization = {
      id: 10,
      name: "TeamFlow",
      created_by: 1,
    };

    pool.query.mockResolvedValueOnce({
      rows: [organization],
    });

    const response = await request(app)
      .get("/api/organizations/10");

    expect(response.status).toBe(200);
    expect(response.body.organization).toEqual(organization);

    expect(getOrSetCache).toHaveBeenCalledWith(
      "organization:10:details",
      60,
      expect.any(Function)
    );
  });

  test("GET /api/organizations/:organizationId/members returns members", async () => {
    const members = [
      {
        id: 1,
        name: "Test User",
        email: "test@example.com",
        role: "OWNER",
      },
    ];

    pool.query.mockResolvedValueOnce({
      rows: members,
    });

    const response = await request(app)
      .get("/api/organizations/10/members");

    expect(response.status).toBe(200);
    expect(response.body.members).toEqual(members);

    expect(getOrSetCache).toHaveBeenCalledWith(
      "organization:10:members",
      60,
      expect.any(Function)
    );
  });

  test("POST /api/organizations/:organizationId/members rejects missing email", async () => {
    const response = await request(app)
      .post("/api/organizations/10/members")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Email is required");
  });

  test("POST /api/organizations/:organizationId/members returns 404 for unknown user", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [],
    });

    const response = await request(app)
      .post("/api/organizations/10/members")
      .send({ email: "unknown@example.com" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("User not found");
  });

  test("POST /api/organizations/:organizationId/members successfully adds a member", async () => {
    const user = {
      id: 2,
      name: "Another User",
      email: "another@example.com",
    };

    pool.query
      .mockResolvedValueOnce({ rows: [user] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({});

    const response = await request(app)
      .post("/api/organizations/10/members")
      .send({ email: "  ANOTHER@example.com  " });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("Member added successfully");

    expect(response.body.member).toEqual({
      id: 2,
      name: "Another User",
      email: "another@example.com",
      role: "MEMBER",
    });

    expect(pool.query).toHaveBeenCalledTimes(3);

    expect(redis.del).toHaveBeenCalledWith(
      "organization:10:members",
      "user:2:organizations"
    );
  });
});
