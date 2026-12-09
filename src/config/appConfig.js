export const appConfig = {
  ENUM_BARCODE: ["barcode", "Barcode", "BARCODE"],

  // Empty means use the current application's origin.
  ASSET_BASE_URL: "",

  DEFAULT_ELEMENT_ID_ATTRIBUTE: "id",

  // Empty incoming values do not erase template placeholders.
  EMPTY_VALUE_BEHAVIOR: "preserve",
};

export const resolveAssetUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  const url = value.trim();

  // Data URLs and absolute URLs are used as supplied.
  if (/^(data:|https?:\/\/|blob:)/i.test(url)) {
    return url;
  }

  const baseUrl =
    appConfig.ASSET_BASE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");

  if (!baseUrl) {
    return url;
  }

  return new URL(url, `${baseUrl.replace(/\/+$/, "")}/`).href;
};

export const API_ERROR_DISPLAY = {
  inline: false,
  toast: true,
};

export const API_SAVE_DISPLAY = {
  inline: false,
  toast: true,
};

// Toast notification behavior. Duration is in milliseconds.
export const TOAST_CONFIG = {
  autoClose: 2000, // Close after 2 seconds.
  pauseOnFocusLoss: false, // Keep countdown running when the browser loses focus.
  pauseOnHover: true, // Pause while the pointer is over the toast.
  hideProgressBar: true,
};
