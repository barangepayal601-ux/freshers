const { sendJson, readJson, checkOrigin, requireAdmin, sbRest, isValidHttpUrl, isUuid } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });
  const user = await requireAdmin(req, res);
  if (!user) return;

  try {
    const b = await readJson(req);
    const { data: setRows } = await sbRest("event_settings?select=voting_open&id=eq.1");
    const settings = Array.isArray(setRows) ? setRows[0] : null;
    if (settings && settings.voting_open) {
      return sendJson(res, 409, { error: "Close voting before changing finalists." });
    }

    if (b.delete_id) {
      if (!isUuid(b.delete_id)) return sendJson(res, 400, { error: "Invalid finalist ID." });
      await sbRest(`candidates?id=eq.${encodeURIComponent(b.delete_id)}`, { method: "DELETE" });
    } else {
      const name = String(b.name || "").trim();
      const category = String(b.category || "").trim();
      const photoUrl = b.photo_url ? String(b.photo_url).trim() : null;
      if (name.length < 2 || name.length > 80 || !["mister", "miss"].includes(category)) {
        return sendJson(res, 400, { error: "Enter a valid name and category." });
      }
      if (!isValidHttpUrl(photoUrl)) {
        return sendJson(res, 400, { error: "Photo URL must start with https:// or http://." });
      }
      await sbRest("candidates", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: { name, category, photo_url: photoUrl || null }
      });
    }

    const { data: candidates } = await sbRest(
      "candidates?select=id,name,category,photo_url,is_active&order=category.asc,name.asc"
    );
    return sendJson(res, 200, { candidates: candidates || [] });
  } catch (err) {
    console.error("admin candidates error", err);
    return sendJson(res, 500, { error: "Could not update finalists." });
  }
};
