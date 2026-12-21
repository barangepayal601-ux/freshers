const { sendJson, checkOrigin, makeCookieHeader } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });
  const clearCookie = makeCookieHeader("", 0, req);
  if (String(req.headers.accept || "").includes("application/json")) {
    return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearCookie });
  }
  res.statusCode = 303;
  res.setHeader("Set-Cookie", clearCookie);
  res.setHeader("Location", "/admin/login");
  res.end();
};
