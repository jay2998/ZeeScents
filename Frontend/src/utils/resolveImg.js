// Product/CMS images are served by the API, while the storefront is hosted
// on a different domain. Normalize both the older `/uploads/...` paths and
// `/api/uploads/...` paths to the public API origin.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");
const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, "");
const API_UPLOADS_URL = `${API_ORIGIN}/api/uploads`;

const isLocalHost = (hostname) => hostname === "localhost" || hostname === "127.0.0.1";

export const resolveImg = (value) => {
  if (!value || typeof value !== "string") return "";
  const path = value.trim();
  if (!path) return "";

  if (/^https?:\/\//i.test(path)) {
    try {
      const parsed = new URL(path);
      if (isLocalHost(parsed.hostname) && /^\/(?:api\/)?uploads\//i.test(parsed.pathname)) {
        return `${API_UPLOADS_URL}${parsed.pathname.replace(/^\/(?:api\/)?uploads/i, "")}${parsed.search}${parsed.hash}`;
      }
      return path;
    } catch {
      return path;
    }
  }

  if (/^\/?(?:api\/)?uploads\//i.test(path)) {
    return `${API_UPLOADS_URL}${path.replace(/^\/?(?:api\/)?uploads/i, "")}`;
  }

  return path;
};
