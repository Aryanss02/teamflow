process.env.AI_API_KEY = "test-api-key";
process.env.JWT_SECRET = "test-jwt-secret";

jest.mock("../src/config/db", () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

jest.mock("../src/config/redis", () => ({
  on: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  quit: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock authentication
jest.mock("../src/middleware/auth.middleware", () => {
  return (req, res, next) => {
    req.user = { id: 1 };
    next();
  };
});

// Mock organization membership middleware for project routes
jest.mock("../src/middleware/organization.middleware", () => {
  return (req, res, next) => {
    req.organization = {
      id: Number(req.params.organizationId),
      role: "OWNER",
    };
    next();
  };
});

// Mock role middleware
jest.mock("../src/middleware/role.middleware", () => {
  return () => (req, res, next) => next();
});

// Mock cache helper so tests execute the cache callback directly
jest.mock("../src/utils/cache", () => ({
  getOrSetCache: jest.fn(async (key, ttl, callback) => callback()),
}));

const request = require("supertest");
const app = require("../src/app");
const pool = require("../src/config/db");
const redis = require("../src/config/redis");

describe("Projects and Tasks API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // 1. CREATE PROJECT SUCCESSFULLY
  it("should create a project successfully", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 10,
          organization_id: 1,
          name: "Test Project",
          description: "Test description",
          created_by: 1,
        },
      ],
    });

    const response = await request(app)
      .post("/api/organizations/1/projects")
      .send({
        name: "Test Project",
        description: "Test description",
      });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe(
      "Project created successfully"
    );
    expect(response.body.project.name).toBe(
      "Test Project"
    );

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(redis.del).toHaveBeenCalledWith(
      "organization:1:projects"
    );
  });

  // 2. REJECT EMPTY PROJECT NAME
  it("should reject an empty project name", async () => {
    const response = await request(app)
      .post("/api/organizations/1/projects")
      .send({
        name: "   ",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Project name is required"
    );
    expect(pool.query).not.toHaveBeenCalled();
  });

  // 3. FETCH PROJECTS
  it("should fetch projects for an organization", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 10,
          organization_id: 1,
          name: "Test Project",
        },
      ],
    });

    const response = await request(app)
      .get("/api/organizations/1/projects");

    expect(response.status).toBe(200);
    expect(response.body.projects).toHaveLength(1);
    expect(response.body.projects[0].name).toBe(
      "Test Project"
    );
  });

  // 4. CREATE TASK SUCCESSFULLY
  it("should create a task successfully", async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            organization_id: 1,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ role: "OWNER" }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 20,
            project_id: 10,
            title: "Test Task",
            description: "Task description",
            status: "TODO",
            priority: "HIGH",
            assigned_to: null,
            created_by: 1,
          },
        ],
      });

    const response = await request(app)
      .post("/api/projects/10/tasks")
      .send({
        title: "Test Task",
        description: "Task description",
        priority: "HIGH",
      });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe(
      "Task created successfully"
    );
    expect(response.body.task.title).toBe("Test Task");
    expect(response.body.task.priority).toBe("HIGH");

    expect(pool.query).toHaveBeenCalledTimes(3);
    expect(redis.del).toHaveBeenCalledWith(
      "project:10:tasks"
    );
  });

  // 5. REJECT INVALID TASK PRIORITY
  it("should reject an invalid task priority", async () => {
    const response = await request(app)
      .post("/api/projects/10/tasks")
      .send({
        title: "Test Task",
        priority: "URGENT",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Priority must be LOW, MEDIUM or HIGH"
    );
    expect(pool.query).not.toHaveBeenCalled();
  });

  // 6. UPDATE TASK SUCCESSFULLY
  it("should update a task successfully", async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            organization_id: 1,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ role: "OWNER" }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 20 }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 20,
            project_id: 10,
            title: "Updated Task",
            status: "DONE",
            priority: "HIGH",
          },
        ],
      });

    const response = await request(app)
      .patch("/api/projects/10/tasks/20")
      .send({
        title: "Updated Task",
        status: "DONE",
        priority: "HIGH",
      });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "Task updated successfully"
    );
    expect(response.body.task.title).toBe(
      "Updated Task"
    );
    expect(response.body.task.status).toBe("DONE");

    expect(pool.query).toHaveBeenCalledTimes(4);
    expect(redis.del).toHaveBeenCalledWith(
      "project:10:tasks",
      "project:10:task:20"
    );
  });

  // 7. REJECT NON-MEMBER
  it("should reject a non-member creating a task", async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            organization_id: 1,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [],
      });

    const response = await request(app)
      .post("/api/projects/10/tasks")
      .send({
        title: "Unauthorized Task",
      });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      "You are not a member of this organization"
    );

    expect(pool.query).toHaveBeenCalledTimes(2);
  });
});