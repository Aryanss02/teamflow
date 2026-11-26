
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;

  console.error("API Error:", {
    message: err.message,
    method: req.method,
    path: req.originalUrl,
  });

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Internal server error"
        : err.message,
  });
};

module.exports = errorHandler;
