export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// Prisma errors that have a clear meaning for the caller.
const DATABASE_ERRORS = {
  P2002: [409, "A record with this information already exists"],
  P2003: [400, "A linked record does not exist"],
  P2025: [404, "Record not found"],
};

// Express recognises error handlers by their four parameters.
export function errorHandler(error, req, res, _next) {
  const reply = (status, message) => res.status(status).json({ success: false, message });

  if (error.message?.includes("not allowed by CORS")) {
    return reply(403, "This origin is not allowed to access the LOCO API");
  }

  if (error.code === "LIMIT_FILE_SIZE") {
    return reply(400, "The photo is too large. Maximum size is 3 MB.");
  }

  if (error.type === "entity.parse.failed") {
    return reply(400, "The request body is not valid JSON");
  }

  if (Object.hasOwn(DATABASE_ERRORS, error.code ?? "")) {
    return reply(...DATABASE_ERRORS[error.code]);
  }

  // 4xx messages are written for the person using the app: always show them.
  if (error.status >= 400 && error.status < 500) {
    return reply(error.status, error.message);
  }

  console.error(error);

  if (
    error.name === "PrismaClientInitializationError" ||
    (typeof error.code === "string" && /^P10\d\d$/.test(error.code))
  ) {
    return reply(503, "The database is currently unavailable. Please try again shortly.");
  }

  return reply(
    error.status || 500,
    process.env.NODE_ENV === "production"
      ? "An unexpected server error occurred"
      : error.message || "An unexpected server error occurred"
  );
}
