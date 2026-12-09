import db from "@/lib/db";
import { isObjectBody, isOptionalString, readJsonBody, sendError, toApiError } from "@/lib/apiError";

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const row = db.prepare("SELECT * FROM cardtemplate WHERE id = ?").get(id);
    if (!row) return sendError(404, "TEMPLATE_NOT_FOUND", "Template not found.");
    return Response.json(row);
  } catch (err) {
    return toApiError(err);
  }
}

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const { body, error } = await readJsonBody(request);
    if (error) return error;

    if (!isObjectBody(body)) {
      return sendError(400, "INVALID_REQUEST_BODY", "Request body must be a JSON object.");
    }

    const existing = db.prepare("SELECT * FROM cardtemplate WHERE id = ?").get(id);
    if (!existing) return sendError(404, "TEMPLATE_NOT_FOUND", "Template not found.");

    const { name, description, front_svg, back_svg } = body;

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return sendError(400, "VALIDATION_ERROR", "name must be a non-empty string.");
    }

    if (![description, front_svg, back_svg].every(isOptionalString)) {
      return sendError(
        400,
        "VALIDATION_ERROR",
        "description, front_svg, and back_svg must be strings when provided.",
      );
    }

    const values = {
      name: name === undefined ? existing.name : name.trim(),
      description: description ?? existing.description,
      front_svg: front_svg ?? existing.front_svg ?? existing.svg ?? "",
      back_svg: back_svg ?? existing.back_svg ?? "",
    };

    db.prepare(
      `
      UPDATE cardtemplate
      SET name = ?, description = ?, front_svg = ?, back_svg = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `,
    ).run(values.name, values.description, values.front_svg, values.back_svg, id);

    const row = db.prepare("SELECT * FROM cardtemplate WHERE id = ?").get(id);
    return Response.json(row);
  } catch (err) {
    return toApiError(err);
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const result = db.prepare("DELETE FROM cardtemplate WHERE id = ?").run(id);
    if (!result.changes) return sendError(404, "TEMPLATE_NOT_FOUND", "Template not found.");
    return new Response(null, { status: 204 });
  } catch (err) {
    return toApiError(err);
  }
}
