const { sendJson, requireAdmin, sbRest } = require("../_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  const user = await requireAdmin(req, res);
  if (!user) return;

  try {
    const [candRes, voteRes] = await Promise.all([
      sbRest("candidates?select=id,name,category&order=category.asc,name.asc"),
      sbRest("votes?select=mister_candidate_id,miss_candidate_id", {
        headers: { Prefer: "count=exact" }
      })
    ]);
    const candidates = candRes.data || [];
    const votes = voteRes.data || [];
    const totalVotes = voteRes.count !== null ? voteRes.count : votes.length;

    const results = candidates.map((c) => {
      const n = votes.filter((v) =>
        c.category === "mister" ? v.mister_candidate_id === c.id : v.miss_candidate_id === c.id
      ).length;
      return {
        candidate_id: c.id,
        name: c.name,
        category: c.category,
        votes: n,
        percentage: totalVotes ? Math.round((n / totalVotes) * 100) : 0
      };
    });

    return sendJson(res, 200, { results, totalVotes });
  } catch (err) {
    console.error("admin results error", err);
    return sendJson(res, 500, { error: "Could not load results." });
  }
};
