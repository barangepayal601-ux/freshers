const { sendJson, readJson, checkOrigin, requireAdmin, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });
  const user = await requireAdmin(req, res);
  if (!user) return;

  try {
    const b = await readJson(req);
    const open = !!b.voting_open;
    const { data: setRows } = await sbRest("event_settings?select=voting_open,results_announced&id=eq.1");
    const settings = Array.isArray(setRows) ? setRows[0] : null;

    if (open) {
      if (settings && settings.results_announced) {
        return sendJson(res, 409, { error: "Results have already been announced." });
      }
      const { data: cands } = await sbRest("candidates?select=category&is_active=eq.true");
      const list = cands || [];
      const misterCount = list.filter((x) => x.category === "mister").length;
      const missCount = list.filter((x) => x.category === "miss").length;
      if (misterCount !== 4 || missCount !== 4) {
        return sendJson(res, 400, { error: "You need exactly 4 active Mister and 4 active Miss finalists." });
      }
      const { count } = await sbRest("voting_codes?select=id&used=eq.false", {
        method: "HEAD",
        headers: { Prefer: "count=exact" }
      });
      if ((count || 0) < 40) {
        return sendJson(res, 400, { error: "Generate 40 unused voting codes before opening voting." });
      }
    }

    await sbRest("event_settings?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: { voting_open: open }
    });

    return sendJson(res, 200, { voting_open: open });
  } catch (err) {
    console.error("admin event error", err);
    return sendJson(res, 500, { error: "Could not update event status." });
  }
};
