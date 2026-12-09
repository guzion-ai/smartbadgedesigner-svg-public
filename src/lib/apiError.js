export const sendError = (status, code, message) =>
  Response.json({ error: { code, message } }, { status });

export const toApiError = (err) => {
  console.error("[API error]", err);

  if (typeof err?.code === "string" && err.code.startsWith("SQLITE_CONSTRAINT")) {
    return sendError(409, "CONFLICT", "The request conflicts with existing data.");
  }

  return sendError(500, "INTERNAL_SERVER_ERROR", "Internal server error.");
};

export const isObjectBody = (body) =>
  body !== null && typeof body === "object" && !Array.isArray(body);

export const isOptionalString = (value) => value == null || typeof value === "string";

export const readJsonBody = async (request) => {
  try {
    return { body: await request.json() };
  } catch {
    return { error: sendError(400, "INVALID_JSON", "Request body contains invalid JSON.") };
  }
};
