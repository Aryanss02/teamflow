const express = require("express");

const pool = require("../config/db");
const authenticate = require("../middleware/auth.middleware");
const checkOrganizationMember = require("../middleware/organization.middleware");
const requireRole = require("../middleware/role.middleware");
const { getOrSetCache } = require("../utils/cache");
const redis = require("../config/redis");

const router = express.Router();

// CREATE PROJECT
router.post(
  "/organizations/:organizationId/projects",
  authenticate,
  checkOrganizationMember,
  requireRole("OWNER", "ADMIN"),
  async (req, res) => {
    try {
      const { name, description } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({
          message: "Project name is required",
        });
      }

      const result = await pool.query(
        `INSERT INTO projects (
          organization_id,
          name,
          description,
          created_by
        )
        VALUES ($1, $2, $3, $4)
        RETURNING id, organization_id, name, description, created_by, created_at`,
        [
          req.organization.id,
          name.trim(),
          description?.trim() || null,
          req.user.id,
        ]
      );

      // Invalidate cached projects for this organization
      await redis.del(
        `organization:${req.organization.id}:projects`
      );

      res.status(201).json({
        message: "Project created successfully",
        project: result.rows[0],
      });
    } catch (error) {
      console.error("Create project error:", error);

      res.status(500).json({
        message: "Server error",
      });
    }
  }
);



// GET ALL PROJECTS
router.get(
  "/organizations/:organizationId/projects",
  authenticate,
  checkOrganizationMember,
  async (req, res) => {
    try {
      const organizationId = req.organization.id;
      const cacheKey = `organization:${organizationId}:projects`;

      const data = await getOrSetCache(cacheKey, 60, async () => {
        const result = await pool.query(
          `SELECT
           id,
           organization_id,
           name,
           description,
           created_by,
           created_at
         FROM projects
         WHERE organization_id = $1
         ORDER BY created_at DESC`,
          [organizationId]
        );

        return {
          projects: result.rows,
        };
      });

      res.json(data);
    } catch (error) {
      console.error("Get projects error:", error.message);

      res.status(500).json({
        message: "Failed to fetch projects",
      });
    }
  }
);



// GET SINGLE PROJECT
router.get(
  "/organizations/:organizationId/projects/:projectId",
  authenticate,
  checkOrganizationMember,
  async (req, res) => {
    try {
      const organizationId = req.organization.id;
      const projectId = req.params.projectId;

      const cacheKey = `organization:${organizationId}:project:${projectId}`;

      const data = await getOrSetCache(cacheKey, 60, async () => {
        const result = await pool.query(
          `SELECT *
           FROM projects
           WHERE id = $1 AND organization_id = $2`,
          [projectId, organizationId]
        );

        if (result.rows.length === 0) {
          return null;
        }

        return {
          project: result.rows[0],
        };
      });

      if (!data) {
        return res.status(404).json({
          message: "Project not found",
        });
      }

      res.json(data);
    } catch (error) {
      console.error("Get project error:", error.message);

      res.status(500).json({
        message: "Failed to fetch project",
      });
    }
  }
);


// UPDATE PROJECT
router.patch(
  "/organizations/:organizationId/projects/:projectId",
  authenticate,
  checkOrganizationMember,
  requireRole("OWNER", "ADMIN"),
  async (req, res) => {
    try {
      const { projectId } = req.params;
      const { name, description } = req.body;

      if (name !== undefined && !name.trim()) {
        return res.status(400).json({
          message: "Project name cannot be empty",
        });
      }

      const existingProject = await pool.query(
        `SELECT id
         FROM projects
         WHERE id = $1
         AND organization_id = $2`,
        [projectId, req.organization.id]
      );

      if (existingProject.rows.length === 0) {
        return res.status(404).json({
          message: "Project not found",
        });
      }

      const result = await pool.query(
        `UPDATE projects
         SET
           name = COALESCE($1, name),
           description = COALESCE($2, description)
         WHERE id = $3
         AND organization_id = $4
         RETURNING
           id,
           organization_id,
           name,
           description,
           created_by,
           created_at`,
        [
          name !== undefined ? name.trim() : null,
          description !== undefined ? description.trim() : null,
          projectId,
          req.organization.id,
        ]
      );

        await redis.del(
    `organization:${req.organization.id}:projects`,
    `organization:${req.organization.id}:project:${req.params.projectId}`
  );

      res.json({
        message: "Project updated successfully",
        project: result.rows[0],
      });
    } catch (error) {
      console.error("Update project error:", error);

      res.status(500).json({
        message: "Server error",
      });
    }
  }
);







// DELETE PROJECT
router.delete(
  "/organizations/:organizationId/projects/:projectId",
  authenticate,
  checkOrganizationMember,
  requireRole("OWNER", "ADMIN"),
  async (req, res) => {
    try {
      const { projectId } = req.params;

      const result = await pool.query(
        `DELETE FROM projects
         WHERE id = $1
         AND organization_id = $2
         RETURNING id, name`,
        [projectId, req.organization.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Project not found",
        });
      }

      await redis.del(
  `organization:${req.organization.id}:projects`,
  `organization:${req.organization.id}:project:${req.params.projectId}`
);

      res.json({
        message: "Project deleted successfully",
        project: result.rows[0],
      });
    } catch (error) {
      console.error("Delete project error:", error);

      res.status(500).json({
        message: "Server error",
      });
    }
  }
);







module.exports = router;