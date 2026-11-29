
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

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const pool = require("../src/config/db");

const createToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET);

describe("Organization & RBAC API", () => {
  beforeEach(() => {
  jest.resetAllMocks();
});

  describe("Organization membership middleware", () => {
    it("should block a user who is not an organization member", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .get("/api/organizations/1")
        .set("Authorization", `Bearer ${createToken(10)}`);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "You are not a member of this organization"
      );
    });
  });

  describe("POST /api/:organizationId/members", () => {
    it("should block a MEMBER from adding other members", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ role: "MEMBER" }],
      });

      const response = await request(app)
        .post("/api/organizations/1/members")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ email: "new@example.com" });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "You do not have permission to perform this action"
      );
      expect(pool.query).toHaveBeenCalledTimes(1);
    });

    it("should reject requests without an email", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ role: "OWNER" }],
      });

      const response = await request(app)
        .post("/api/organizations/1/members")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Email is required");
    });

    it("should return 404 when the invited user does not exist", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post("/api/organizations/1/members")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ email: "unknown@example.com" });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("User not found");
    });

    it("should reject an existing organization member", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "ADMIN" }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 20,
              name: "Existing User",
              email: "existing@example.com",
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 5 }] });

      const response = await request(app)
        .post("/api/organizations/1/members")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ email: "existing@example.com" });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "User is already a member of this organization"
      );
    });

    it("should allow an OWNER to add a member", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 20,
              name: "New User",
              email: "new@example.com",
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post("/api/organizations/1/members")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ email: "NEW@example.com" });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe(
        "Member added successfully"
      );
      expect(response.body.member.role).toBe("MEMBER");

      expect(pool.query).toHaveBeenCalledTimes(4);
    });

    it("should allow an ADMIN to add a member", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "ADMIN" }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 20,
              name: "New User",
              email: "new@example.com",
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post("/api/organizations/1/members")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ email: "new@example.com" });

      expect(response.status).toBe(201);
      expect(response.body.member.role).toBe("MEMBER");
    });
  });

  describe("PATCH /api/organizations/:organizationId/members/:userId/role", () => {
    it("should block an ADMIN from changing roles", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ role: "ADMIN" }],
      });

      const response = await request(app)
        .patch("/api/organizations/1/members/20/role")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ role: "MEMBER" });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "You do not have permission to perform this action"
      );
    });

    it("should reject invalid roles", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ role: "OWNER" }],
      });

      const response = await request(app)
        .patch("/api/organizations/1/members/20/role")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ role: "OWNER" });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "Role must be ADMIN or MEMBER"
      );
    });

    it("should prevent changing the OWNER role", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 10,
              name: "Owner",
              email: "owner@example.com",
              role: "OWNER",
            },
          ],
        });

      const response = await request(app)
        .patch("/api/organizations/1/members/10/role")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ role: "ADMIN" });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "Owner role cannot be changed"
      );
    });

    it("should allow an OWNER to change a MEMBER to ADMIN", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 20,
              name: "Member",
              email: "member@example.com",
              role: "MEMBER",
            },
          ],
        })
        .mockResolvedValueOnce({
          rows: [{ role: "ADMIN" }],
        });

      const response = await request(app)
        .patch("/api/organizations/1/members/20/role")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ role: "ADMIN" });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Member role updated successfully"
      );
      expect(response.body.member.role).toBe("ADMIN");
    });

    it("should return 404 when the target user is not a member", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .patch("/api/organizations/1/members/99/role")
        .set("Authorization", `Bearer ${createToken(10)}`)
        .send({ role: "ADMIN" });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe(
        "User is not a member of this organization"
      );
    });
  });

  describe("DELETE /api/organizations/:organizationId/members/:userId", () => {
    it("should prevent removing the OWNER", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({
          rows: [{ user_id: 10, role: "OWNER" }],
        });

      const response = await request(app)
        .delete("/api/organizations/1/members/10")
        .set("Authorization", `Bearer ${createToken(10)}`);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "Owner cannot be removed"
      );
    });

    it("should prevent a user from removing themselves", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "MEMBER" }] })
        .mockResolvedValueOnce({
          rows: [{ user_id: 20, role: "MEMBER" }],
        });

      const response = await request(app)
        .delete("/api/organizations/1/members/20")
        .set("Authorization", `Bearer ${createToken(20)}`);

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "You cannot remove yourself"
      );
    });

    it("should prevent a MEMBER from removing other members", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "MEMBER" }] })
        .mockResolvedValueOnce({
          rows: [{ user_id: 30, role: "MEMBER" }],
        });

      const response = await request(app)
        .delete("/api/organizations/1/members/30")
        .set("Authorization", `Bearer ${createToken(20)}`);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "You do not have permission to remove members"
      );
    });

    it("should prevent an ADMIN from removing another ADMIN", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "ADMIN" }] })
        .mockResolvedValueOnce({
          rows: [{ user_id: 30, role: "ADMIN" }],
        });

      const response = await request(app)
        .delete("/api/organizations/1/members/30")
        .set("Authorization", `Bearer ${createToken(20)}`);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "Admins can only remove members"
      );
    });

    it("should allow an ADMIN to remove a MEMBER", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "ADMIN" }] })
        .mockResolvedValueOnce({
          rows: [{ user_id: 30, role: "MEMBER" }],
        })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete("/api/organizations/1/members/30")
        .set("Authorization", `Bearer ${createToken(20)}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Member removed successfully"
      );
    });

    it("should allow an OWNER to remove an ADMIN", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({
          rows: [{ user_id: 30, role: "ADMIN" }],
        })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete("/api/organizations/1/members/30")
        .set("Authorization", `Bearer ${createToken(10)}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Member removed successfully"
      );
    });

    it("should return 404 when the target user is not a member", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ role: "OWNER" }] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete("/api/organizations/1/members/99")
        .set("Authorization", `Bearer ${createToken(10)}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe(
        "User is not a member of this organization"
      );
    });
  });

});

