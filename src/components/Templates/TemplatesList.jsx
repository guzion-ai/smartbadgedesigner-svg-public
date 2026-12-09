"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/api/api";
import { toast } from "react-toastify";
import { API_ERROR_DISPLAY } from "@/config/appConfig";

const svgToDataUrl = (svg) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export default function TemplatesList() {
  const router = useRouter();
  const [templates, setTemplates] = useState([]);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [cloningId, setCloningId] = useState("");
  const [loading, setLoading] = useState(true);

  const showApiError = (error, fallback = "An unexpected error occurred.") => {
    const message = error?.message || fallback;
    if (API_ERROR_DISPLAY.inline) setError(message);
    if (API_ERROR_DISPLAY.toast) toast.error(message);
  };

  const load = async () => {
    setError("");
    setLoading(true);

    try {
      const rows = await api.templates.list();
      setTemplates(rows);
    } catch (e) {
      showApiError(e, "Unable to load templates.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (template) => {
    if (!window.confirm(`Delete template "${template.name}"?`)) return;

    setDeletingId(template.id);
    try {
      await api.templates.remove(template.id);
      setTemplates((current) => current.filter((item) => item.id !== template.id));
    } catch (e) {
      showApiError(e, "Unable to delete template.");
    } finally {
      setDeletingId("");
    }
  };

  const clone = async (template) => {
    setError("");
    setCloningId(template.id);

    try {
      const clonedTemplate = await api.templates.create({
        name: `${template.name} (Copy)`,
        description: template.description || "",
        front_svg: template.front_svg || "",
        back_svg: template.back_svg || "",
      });

      setTemplates((current) => [clonedTemplate, ...current]);

      if (API_ERROR_DISPLAY.toast) {
        toast.success("Template cloned successfully.");
      }
    } catch (e) {
      showApiError(e, "Unable to clone template.");
    } finally {
      setCloningId("");
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 20 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={loading || Boolean(deletingId) || Boolean(cloningId)}
          onClick={() => router.push("/templates/new")}
        >
          + New Template
        </button>
      </div>

      {API_ERROR_DISPLAY.inline && error && (
        <p role="alert" className="app-error">
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="app-muted">
          Loading templates...
        </p>
      ) : templates.length === 0 ? (
        !error && <p className="app-muted">No templates yet.</p>
      ) : null}

      {!loading &&
        templates.map((template) => (
          <div key={template.id} className="panel template-card">
            <div className="template-thumb">
              <div className="template-thumb-inner">
                {template.front_svg ? (
                  <img src={svgToDataUrl(template.front_svg)} alt={`${template.name} preview`} />
                ) : (
                  <span className="template-thumb-empty">No preview</span>
                )}
              </div>
              {template.front_svg && (
                <div className="template-thumb-preview">
                  <img src={svgToDataUrl(template.front_svg)} alt={`${template.name} full preview`} />
                </div>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <strong>{template.name}</strong>
              {template.description && (
                <div className="template-description">{template.description}</div>
              )}
              <div className="template-status">
                Front: {template.front_svg ? "Available" : "Empty"}
                {" | "}
                Back: {template.back_svg ? "Available" : "Empty"}
              </div>
            </div>
            <div className="template-actions">
              <button
                type="button"
                className="btn"
                disabled={Boolean(deletingId) || Boolean(cloningId)}
                onClick={() => router.push(`/templates/${template.id}/edit`)}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn"
                disabled={Boolean(deletingId) || Boolean(cloningId)}
                onClick={() => clone(template)}
              >
                {cloningId === template.id ? "Cloning..." : "Clone"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={Boolean(deletingId) || Boolean(cloningId)}
                onClick={() => remove(template)}
              >
                {deletingId === template.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        ))}
    </div>
  );
}
