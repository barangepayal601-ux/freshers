const { sendJson, checkOrigin, requireAdmin, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });
  const user = await requireAdmin(req, res);
  if (!user) return;

  try {
    const { data: setRows } = await sbRest("event_settings?select=voting_open,results_announced&id=eq.1");
    const settings = Array.isArray(setRows) ? setRows[0] : null;
    if (settings && settings.voting_open) {
      return sendJson(res, 409, { error: "Close voting before announcing winners." });
    }
    if (settings && settings.results_announced) {
      return sendJson(res, 409, { error: "Winners have already been announced." });
    }

    const [candRes, voteRes] = await Promise.all([
      sbRest("candidates?select=id,name,category,photo_url"),
      sbRest("votes?select=mister_candidate_id,miss_candidate_id")
    ]);
    const candidates = candRes.data || [];
    const votes = voteRes.data || [];
    const winners = [];

    for (const category of ["mister", "miss"]) {
      const list = candidates
        .filter((c) => c.category === category)
        .map((c) => ({
          ...c,
          votes: votes.filter((v) =>
            category === "mister" ? v.mister_candidate_id === c.id : v.miss_candidate_id === c.id
          ).length
        }));
      const max = Math.max(0, ...list.map((c) => c.votes));
      const top = list.filter((c) => c.votes === max);
      if (max === 0 || top.length !== 1) {
        return sendJson(res, 409, {
          error: `${category === "mister" ? "Mister" : "Miss"} category has a tie or no votes. Resolve it manually before announcing.`
        });
      }
      winners.push({
        category,
        candidate_id: top[0].id,
        candidate_name: top[0].name,
        photo_url: top[0].photo_url || null
      });
    }

    await sbRest("announced_winners", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: winners
    });

    await sbRest("event_settings?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: { results_announced: true }
    });

    return sendJson(res, 200, { success: true });
  } catch (err) {
    console.error("admin announce error", err);
    return sendJson(res, 500, { error: "Could not announce winners." });
  }
};
