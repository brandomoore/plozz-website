import * as anilist from "../functions/anilist.js";
import * as myanimelist from "../functions/myanimelist.js";
import * as anilistCallback from "../functions/auth/anilist/callback.js";
import * as malCallback from "../functions/auth/mal/callback.js";
import * as store from "../functions/api/store.js";
import * as redeem from "../functions/api/redeem.js";
import * as publicmetadb from "../functions/publicmetadb.js";
import { handlePairing } from "../functions/_lib/publicmetadb-pairing.js";
import { handleRoadmap } from "./roadmap.js";
import { handleRoadmapEditor } from "./roadmap-editor.js";
import { serveVideo } from "./video.js";
import { insights, monthNumber } from "./insights.js";

const ROUTES = {
  "/anilist": anilist,
  "/myanimelist": myanimelist,
  "/auth/anilist/callback": anilistCallback,
  "/auth/mal/callback": malCallback,
  "/api/store": store,
  "/api/redeem": redeem,
  "/publicmetadb": publicmetadb,
  "/pmdb": publicmetadb,
};

const HANDLERS = {
  GET: "onRequestGet",
  POST: "onRequestPost",
  OPTIONS: "onRequestOptions",
};

export default {
  async scheduled(event, env) {
    const current = Math.floor((event.scheduledTime - Date.UTC(1970, 0, 5)) / 604800000);
    if (env.INSIGHTS) await env.INSIGHTS.batch([
      env.INSIGHTS.prepare("DELETE FROM device_totals WHERE period = 'week' AND start < ?").bind(current - 14),
      env.INSIGHTS.prepare("DELETE FROM device_totals WHERE period = 'month' AND start < ?").bind(monthNumber(event.scheduledTime) - 12),
    ]);
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (["/stats/submit", "/stats/overview.svg", "/stats/weekly.json"].includes(path)) {
      return insights(request, env, path, {ctx});
    }
    if (url.pathname.startsWith("/videos/")) return serveVideo(request, env.ASSETS);
    if (path === "/api/roadmap") return handleRoadmap(request, ctx);
    if (path.startsWith("/api/roadmap/editor/") || path.startsWith("/auth/roadmap/")) {
      return handleRoadmapEditor(request, env, ctx);
    }
    if (path === "/api/publicmetadb/pairing" || path.startsWith("/api/publicmetadb/pairing/")) {
      return handlePairing(request, env);
    }
    const route = ROUTES[path];
    if (route) {
      const handler = route[HANDLERS[request.method]];
      if (handler) return handler({ request, env, ctx });
      const allowed = Object.entries(HANDLERS)
        .filter(([, name]) => route[name])
        .map(([method]) => method);
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: allowed.join(", ") },
      });
    }

    // Other static assets are served before this handler. Only unmatched requests
    // reach this fallback; /pair and the app association belong to another Worker.
    const page = await env.ASSETS.fetch(new URL("/404", url));
    const headers = new Headers();
    const type = page.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(page.body, { status: 404, headers });
  },
};
