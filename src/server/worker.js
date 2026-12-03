import { handleApi } from "./api.js";
import assets from "sparkfile:assets";

const policy =
  "default-src 'self'; script-src 'self' blob:; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/") || path === "/mcp")
      return handleApi(request, env);
    if (!["GET", "HEAD"].includes(request.method))
      return new Response("Method not allowed", { status: 405 });
    const a = assets[path === "/" ? "/index.html" : path];
    if (!a) return new Response("Not found", { status: 404 });
    const headers = {
      "content-type": a.type,
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "cache-control": path.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "private, max-age=0, must-revalidate",
    };
    if (a.type.startsWith("text/html"))
      headers["content-security-policy"] = policy;
    const content =
      request.method === "HEAD"
        ? null
        : a.binary
          ? Uint8Array.from(atob(a.data), (c) => c.charCodeAt(0))
          : a.data;
    return new Response(content, { headers });
  },
};
