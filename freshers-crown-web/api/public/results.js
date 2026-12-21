const { sendJson, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const { data: setRows } = await sbRest("event_settings?select=results_announced&id=eq.1");
    const settings = Array.isArray(setRows) ? setRows[0] : null;
    if (!settings || !settings.results_announced) {
      return sendJson(res, 200, { announced: false, winners: [] });
    }
    const { data: winners } = await sbRest(
      "announced_winners?select=category,candidate_id,candidate_name,photo_url&order=category.asc"
    );
    return sendJson(res, 200, { announced: true, winners: winners || [] });
  } catch (err) {
    console.error("public results error", err);
    return sendJson(res, 500, { error: "Could not load results." });
  }
};
