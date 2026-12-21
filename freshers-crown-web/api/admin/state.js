const { sendJson, requireAdmin, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  const user = await requireAdmin(req, res);
  if (!user) return;
  try {
    const [candRes, setRes, voteRes, unusedRes] = await Promise.all([
      sbRest("candidates?select=id,name,category,photo_url,is_active&order=category.asc,name.asc"),
      sbRest("event_settings?select=voting_open,results_announced&id=eq.1"),
      sbRest("votes?select=id", { method: "HEAD", headers: { Prefer: "count=exact" } }),
      sbRest("voting_codes?select=id&used=eq.false", { method: "HEAD", headers: { Prefer: "count=exact" } })
    ]);
    const settings = Array.isArray(setRes.data) ? setRes.data[0] : null;
    return sendJson(res, 200, {
      candidates: candRes.data || [],
      voting_open: !!(settings && settings.voting_open),
      results_announced: !!(settings && settings.results_announced),
      totalVotes: voteRes.count || 0,
      unusedCodes: unusedRes.count || 0
    });
  } catch (err) {
    console.error("admin state error", err);
    return sendJson(res, 500, { error: "Could not load dashboard data." });
  }
};
