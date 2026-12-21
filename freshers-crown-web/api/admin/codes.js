const { randomBytes, createHash } = require("crypto");
const { sendJson, readJson, checkOrigin, requireAdmin, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });
  const user = await requireAdmin(req, res);
  if (!user) return;

  try {
    const b = await readJson(req);
    const count = Number(b.count);
    if (count !== 40) {
      return sendJson(res, 400, { error: "This event is configured for exactly 40 voters." });
    }
    const { data: setRows } = await sbRest("event_settings?select=voting_open&id=eq.1");
    const settings = Array.isArray(setRows) ? setRows[0] : null;
    if (settings && settings.voting_open) {
      return sendJson(res, 409, { error: "Close voting before generating codes." });
    }

    const codes = Array.from({ length: 40 }, () => randomBytes(6).toString("hex").toUpperCase());
    const rows = codes.map((code) => ({
      code_hash: createHash("sha256").update(code).digest("hex")
    }));

    await sbRest("voting_codes", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: rows
    });

    return sendJson(res, 200, { codes });
  } catch (err) {
    console.error("admin codes error", err);
    return sendJson(res, 500, { error: "Could not generate codes. Try again." });
  }
};
