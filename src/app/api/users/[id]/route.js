import db from "@/lib/db";
import { isObjectBody, readJsonBody, sendError, toApiError } from "@/lib/apiError";

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    if (!row) return sendError(404, "USER_NOT_FOUND", "User not found.");
    return Response.json({ ...row, data: JSON.parse(row.data_json) });
  } catch (err) {
    return toApiError(err);
  }
}

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const existing = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    if (!existing) return sendError(404, "USER_NOT_FOUND", "User not found.");

    const { body, error } = await readJsonBody(request);
    if (error) return error;

    if (!isObjectBody(body) || !isObjectBody(body.data)) {
      return sendError(400, "VALIDATION_ERROR", "data object is required.");
    }

    db.prepare("UPDATE users SET data_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
      JSON.stringify(body.data),
      id,
    );

    // Preserve the existing PUT response shape.
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    return Response.json(row);
  } catch (err) {
    return toApiError(err);
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
    if (!result.changes) return sendError(404, "USER_NOT_FOUND", "User not found.");
    return new Response(null, { status: 204 });
  } catch (err) {
    return toApiError(err);
  }
}
