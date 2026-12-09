const readResponseBody = async (response) => {
  if (response.status === 204) return null;

  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return response.json().catch(() => null);
  }

  const text = await response.text().catch(() => "");
  return text ? { message: text } : null;
};

const getErrorDetails = (body, response) => {
  const nestedError = body?.error;

  const message =
    (typeof nestedError === "object" && nestedError?.message) ||
    (typeof body?.message === "string" && body.message) ||
    (typeof nestedError === "string" && nestedError) ||
    (response.status === 502
      ? "The API server is unavailable. Check that the server is running and try again."
      : `Request failed with HTTP ${response.status}.`);

  const code =
    (typeof nestedError === "object" && nestedError?.code) ||
    body?.code ||
    `HTTP_${response.status}`;

  return { message, code, status: response.status };
};

const request = async (url, options = {}) => {
  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (cause) {
    const error = new Error(
      "Unable to connect to the server. Check that the server is running and try again."
    );
    error.code = "NETWORK_ERROR";
    error.status = 0;
    error.cause = cause;
    throw error;
  }

  const body = await readResponseBody(response);

  if (!response.ok) {
    const details = getErrorDetails(body, response);
    const error = new Error(details.message);
    error.code = details.code;
    error.status = details.status;
    error.body = body;
    throw error;
  }

  return body;
};

export const api = {
  health: () => request("/api/health"),
  templates: {
    list: () => request("/api/templates"),
    get: (id) => request(`/api/templates/${encodeURIComponent(id)}`),
    create: (data) =>
      request("/api/templates", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id, data) =>
      request(`/api/templates/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    remove: (id) =>
      request(`/api/templates/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
  },
  users: {
    list: () => request("/api/users"),
    get: (id) => request(`/api/users/${encodeURIComponent(id)}`),
    create: (data) =>
      request("/api/users", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id, data) =>
      request(`/api/users/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    remove: (id) =>
      request(`/api/users/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
  },
};
