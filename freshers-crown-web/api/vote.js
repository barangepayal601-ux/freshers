const { sendJson, readJson, checkOrigin, sbRest, isUuid } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!checkOrigin(req)) return sendJson(res, 403, { error: "Invalid request origin." });
  try {
    const body = await readJson(req);
    const code = String(body.code || "").trim().toUpperCase();
    const mister = String(body.misterCandidateId || "").trim();
    const miss = String(body.missCandidateId || "").trim();

    if (!/^[A-Z0-9-]{6,32}$/.test(code) || !isUuid(mister) || !isUuid(miss)) {
      return sendJson(res, 400, { error: "Enter a valid code and select one finalist in each category." });
    }

    const { data } = await sbRest("rpc/submit_freshers_vote", {
      method: "POST",
      body: {
        p_code: code,
        p_mister_id: mister,
        p_miss_id: miss
      }
    });

    if (data !== "OK") {
      return sendJson(res, 400, { error: "This code is invalid, already used, or voting is closed." });
    }

    return sendJson(res, 200, { success: true });
  } catch (err) {
    console.error("vote submission error", err);
    return sendJson(res, 500, { error: "Your vote could not be submitted. Please contact the host." });
  }
};
