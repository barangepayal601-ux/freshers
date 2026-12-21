const { getConfig, sendJson, readJson, checkOrigin, makeCookieHeader } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });

  const cfg = getConfig();
  if (!cfg.url || !cfg.anonKey || !cfg.adminEmail) {
    return sendJson(res, 500, { error: "Server authentication is not configured." });
  }

  try {
    const body = await readJson(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password) {
      return sendJson(res, 400, { error: "Enter your email and password." });
    }

    const resp = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: cfg.anonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    if (!resp.ok) {
      return sendJson(res, 401, { error: "Login failed. Check your credentials." });
    }

    const auth = await resp.json();
    const signedEmail = String((auth.user && auth.user.email) || "").trim().toLowerCase();
    if (!auth.access_token || signedEmail !== cfg.adminEmail) {
      return sendJson(res, 403, { error: "This account is not authorized as host." });
    }

    const maxAge = Math.min(Number(auth.expires_in) || 3600, 28800);
    return sendJson(res, 200, { ok: true }, { "Set-Cookie": makeCookieHeader(auth.access_token, maxAge, req) });
  } catch (err) {
    console.error("admin login error", err);
    return sendJson(res, 500, { error: "Could not sign in right now." });
  }
};
