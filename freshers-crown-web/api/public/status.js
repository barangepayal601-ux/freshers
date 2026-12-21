const { getConfig, sendJson, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const cfg = getConfig();
    const { data } = await sbRest("event_settings?select=voting_open,results_announced&id=eq.1");
    const row = Array.isArray(data) ? data[0] : null;
    return sendJson(res, 200, {
      voting_open: !!(row && row.voting_open),
      results_announced: !!(row && row.results_announced),
      event_title: cfg.eventTitle
    });
  } catch (err) {
    console.error("public status error", err);
    return sendJson(res, 500, { error: "Could not load event status." });
  }
};
