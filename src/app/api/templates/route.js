import crypto from "node:crypto";
import db from "@/lib/db";
import { isObjectBody, readJsonBody, sendError, toApiError } from "@/lib/apiError";

export async function GET() {
  try {
    const rows = db
      .prepare(
        `
        SELECT id, name, description, front_svg, back_svg,
               created_at, updated_at
        FROM cardtemplate
        ORDER BY updated_at DESC
      `,
      )
      .all();
    return Response.json(rows);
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

    const { name, description = "", front_svg = "", back_svg = "" } = body;

    if (typeof name !== "string" || !name.trim()) {
      return sendError(400, "VALIDATION_ERROR", "name is required.");
    }

    if (![description, front_svg, back_svg].every((value) => typeof value === "string")) {
      return sendError(
        400,
        "VALIDATION_ERROR",
        "description, front_svg, and back_svg must be strings.",
      );
    }

    const id = crypto.randomUUID();
    db.prepare(
      `
      INSERT INTO cardtemplate
        (id, name, description, front_svg, back_svg)
      VALUES (?, ?, ?, ?, ?)
    `,
    ).run(id, name.trim(), description, front_svg, back_svg);

    const row = db.prepare("SELECT * FROM cardtemplate WHERE id = ?").get(id);
    return Response.json(row, { status: 201 });
  } catch (err) {
    return toApiError(err);
  }
}
