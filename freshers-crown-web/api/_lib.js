const COOKIE_NAME = "fc_access_token";

function getConfig() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const eventTitle = (process.env.EVENT_TITLE || process.env.NEXT_PUBLIC_EVENT_TITLE || "FRESHERS' NIGHT 2026").trim();
  return { url, anonKey, serviceKey, adminEmail, eventTitle };
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    return req.body ? JSON.parse(req.body) : {};
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 100000) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isSecureRequest(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return proto.includes("https") || process.env.VERCEL === "1";
}

function makeCookieHeader(token, maxAgeSeconds, req) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`
  ];
  if (isSecureRequest(req)) parts.push("Secure");
  return parts.join("; ");
}

function checkOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function assertServiceConfig() {
  const cfg = getConfig();
  if (!cfg.url || !cfg.serviceKey) {
    throw new Error("Missing Supabase server environment variables.");
  }
  return cfg;
}

async function sbRest(path, options = {}) {
  const { url, serviceKey } = assertServiceConfig();
  const method = options.method || "GET";
  const headers = {
    apikey: serviceKey,
    Accept: "application/json",
    ...(options.headers || {})
  };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  let body;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  const resp = await fetch(`${url}/rest/v1/${path}`, { method, headers, body });
  const contentRange = resp.headers.get("content-range") || "";
  const countMatch = contentRange.match(/\/(\d+)$/);
  const count = countMatch ? Number(countMatch[1]) : null;
  const text = await resp.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!resp.ok) {
    const err = new Error(typeof data === "object" && data && data.message ? data.message : `Supabase error (${resp.status})`);
    err.status = resp.status;
    err.details = data;
    throw err;
  }
  return { data, count };
}

async function requireAdmin(req, res) {
  const cfg = getConfig();
  if (!cfg.url || !cfg.anonKey || !cfg.adminEmail) {
    sendJson(res, 500, { error: "Server authentication is not configured." });
    return null;
  }
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) {
    sendJson(res, 401, { error: "Unauthorized" });
    return null;
  }
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`
      }
    });
    if (!resp.ok) {
      sendJson(res, 401, { error: "Unauthorized" });
      return null;
    }
    const user = await resp.json();
    const email = String(user.email || "").trim().toLowerCase();
    if (!email || email !== cfg.adminEmail) {
      sendJson(res, 401, { error: "Unauthorized" });
      return null;
    }
    return user;
  } catch (err) {
    console.error("auth check error", err);
    sendJson(res, 401, { error: "Unauthorized" });
    return null;
  }
}

function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ""));
}

module.exports = {
  COOKIE_NAME,
  getConfig,
  sendJson,
  readJson,
  parseCookies,
  makeCookieHeader,
  checkOrigin,
  sbRest,
  requireAdmin,
  isValidHttpUrl,
  isUuid
};
