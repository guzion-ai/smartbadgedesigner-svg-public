import crypto from "node:crypto";
import db from "@/lib/db";
import { isObjectBody, readJsonBody, sendError, toApiError } from "@/lib/apiError";

export async function GET() {
  try {
    const rows = db.prepare("SELECT * FROM users ORDER BY updated_at DESC").all();
    return Response.json(rows.map((row) => ({ ...row, data: JSON.parse(row.data_json) })));
  } catch (err) {
    return toApiError(err);
  }
}

export async function POST(request) {
  try {
    const { body, error } = await readJsonBody(request);
    if (error) return error;

    if (!isObjectBody(body)) {
      return sendError(400, "INVALID_REQUEST_BODY", "Request body must be a JSON object.");
    }

    const { data, id } = body;
    if (!isObjectBody(data)) {
      return sendError(400, "VALIDATION_ERROR", "data object is required.");
    }
    if (id !== undefined && (typeof id !== "string" || !id.trim())) {
      return sendError(400, "VALIDATION_ERROR", "id must be a non-empty string when provided.");
    }

    const userId = id || crypto.randomUUID();
    db.prepare("INSERT INTO users (id, data_json) VALUES (?, ?)").run(userId, JSON.stringify(data));

    // Preserve the existing POST response shape.
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    return Response.json(row, { status: 201 });
  } catch (err) {
    return toApiError(err);
  }
}
