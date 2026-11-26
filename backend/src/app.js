const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const organizationRoutes = require("./routes/organization.routes");
const projectRoutes = require("./routes/project.routes");
const taskRoutes = require("./routes/task.routes");
const commentRoutes = require("./routes/comment.routes");
const aiRoutes = require("./routes/ai.routes");
const userRoutes = require("./routes/user.routes");
const errorHandler = require("./middleware/error.middleware");
const pool = require("./config/db");
const helmet = require("helmet");





const app = express();
app.use((req, res, next) => {
  console.log(`Instance: ${process.env.HOSTNAME} | ${req.method} ${req.url}`);
  next();
});

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "TeamFlow API is running",
  });
});

// Application health check
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "teamflow-api",
  });
});

// Database readiness check
app.get("/ready", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ready",
      database: "connected",
    });
  } catch (error) {
    console.error("Readiness check failed:", error.message);

    res.status(503).json({
      status: "not_ready",
      database: "disconnected",
    });
  }
});




app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api", projectRoutes);
app.use("/api", taskRoutes);
app.use("/api", commentRoutes);
app.use("/api/ai", aiRoutes);
app.use(errorHandler);




module.exports = app;
