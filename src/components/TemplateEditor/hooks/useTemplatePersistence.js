import { useEffect, useRef, useState } from "react";
import { api } from "../../../api/api";
import { toast } from "react-toastify";
import { API_ERROR_DISPLAY, API_SAVE_DISPLAY } from "../../../config/appConfig";

/**
 * Owns template API loading/saving state and notifications.
 * The editor keeps the form values and SVG editor instance; this hook receives
 * those values and commits them through the existing templates API.
 *
 * `resolvePendingSvg` lets the playground hand over edits it has not applied to
 * the working SVG yet. Saving what is merely on screen would otherwise persist
 * the pre-edit document, so Save takes the pending string over state when the
 * two disagree.
 */
export default function useTemplatePersistence({
  id,
  isEdit,
  navigate,
  name,
  description,
  frontSvg,
  backSvg,
  side,
  resolvePendingSvg,
  setName,
  setDescription,
  setFrontSvg,
  setBackSvg,
  setAppliedSvg,
}) {
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const showApiError = (apiError, fallback = "An unexpected error occurred.") => {
    const message = apiError?.message || fallback;

    if (API_ERROR_DISPLAY.inline) setError(message);
    if (API_ERROR_DISPLAY.toast) toast.error(message);
  };

  const showSaveSuccess = (message) => {
    if (API_SAVE_DISPLAY.inline) setSavedMessage(message);
    if (API_SAVE_DISPLAY.toast) toast.success(message);
  };

  useEffect(() => {
    if (!isEdit) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError("");

    api.templates
      .get(id)
      .then((template) => {
        if (!active) return;
        setName(template.name || "");
        setDescription(template.description || "");
        const loadedFront = template.front_svg || "";
        const loadedBack = template.back_svg || "";
        setFrontSvg(loadedFront);
        setBackSvg(loadedBack);
        setAppliedSvg({ front: loadedFront, back: loadedBack });
      })
      .catch((e) => {
        if (active) showApiError(e, "Unable to load template.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const save = async (event) => {
    event.preventDefault();

    // State updates are asynchronous; the ref blocks rapid duplicate submits.
    if (savingRef.current || loading) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    setSavedMessage("");

    // React state holds the working SVG for both sides, except for edits the
    // playground is still holding for the side on screen. Those are read
    // directly rather than applied first: setCurrentSvg would not re-render
    // before this function reads frontSvg/backSvg, so state is a tick stale.
    let latestFront = frontSvg;
    let latestBack = backSvg;

    const pending = resolvePendingSvg?.();

    if (pending?.error) {
      const markupError = new Error(
        `Fix the ${side} SVG markup before saving: ${pending.error}`,
      );
      showApiError(markupError, markupError.message);
      savingRef.current = false;
      setSaving(false);
      return;
    }

    if (pending?.svg) {
      if (side === "front") latestFront = pending.svg;
      else latestBack = pending.svg;
    }

    if (!name.trim()) {
      const validationError = new Error("Template name is required.");
      if (API_ERROR_DISPLAY.inline) setError(validationError.message);
      if (API_ERROR_DISPLAY.toast) toast.error(validationError.message);
      savingRef.current = false;
      setSaving(false);
      return;
    }

    try {
      const payload = {
        name: name.trim(),
        description,
        front_svg: latestFront,
        back_svg: latestBack,
      };

      setFrontSvg(latestFront);
      setBackSvg(latestBack);
      const saved = isEdit
        ? await api.templates.update(id, payload)
        : await api.templates.create(payload);

      setAppliedSvg({ front: latestFront, back: latestBack });
      showSaveSuccess("Template saved successfully.");
      if (!isEdit) navigate(`/templates/${saved.id}/edit`, { replace: true });
    } catch (e) {
      showApiError(e, "Unable to save template.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return { loading, saving, error, savedMessage, save };
}
