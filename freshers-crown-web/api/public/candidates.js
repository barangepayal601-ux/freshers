const { sendJson, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const [candRes, setRes] = await Promise.all([
      sbRest("candidates?select=id,name,category,photo_url&is_active=eq.true&order=category.asc,name.asc"),
      sbRest("event_settings?select=voting_open,results_announced&id=eq.1")
    ]);
    const settings = Array.isArray(setRes.data) ? setRes.data[0] : null;
    if (!settings || !settings.voting_open) {
      return sendJson(res, 403, { error: "Voting is not open." });
    }
    return sendJson(res, 200, { candidates: candRes.data || [] });
  } catch (err) {
    console.error("public candidates error", err);
    return sendJson(res, 500, { error: "Could not load finalists." });
  }
};
