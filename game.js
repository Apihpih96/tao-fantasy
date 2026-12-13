/* TAO Fantasy — pure game logic (no DOM, no I/O).
   Used by app.js in the browser and by tests under Node.
   Rules live in SCORING.md; keep this file and that doc in agreement. */
(function (root) {
  "use strict";

  var CAP_TAO = 0.10;   // salary cap for a full 5-pick team
  var TEAM_SIZE = 5;
  var EPS = 1e-9;       // float tolerance on the cap

  // Weekly score, 0-100. Same formula as SCORING.md.
  function weeklyScore(s, maxEmission) {
    var emissionPart = maxEmission > 0 ? 50 * ((s.emission_percent || 0) / maxEmission) : 0;
    var momentum = s.price_change_7d;
    if (momentum === null || momentum === undefined || isNaN(momentum)) momentum = 0;
    var momentumPart = 30 * Math.min(1, Math.max(0, (momentum + 20) / 40));
    var healthPart = s.validators === null || s.validators === undefined
      ? 10
      : 20 * Math.min(1, s.validators / 16);
    return emissionPart + momentumPart + healthPart;
  }

  // Salary = dTAO price (TAO per alpha). Missing price = undraftable (0 salary
  // would be free, so treat null price as Infinity instead).
  function salaryOf(s) {
    if (s.price === null || s.price === undefined || isNaN(s.price)) return Infinity;
    return Number(s.price);
  }

  // team: array of netuids. byId: {netuid: subnet row}.
  function teamSalary(team, byId) {
    return team.reduce(function (sum, id) {
      var s = byId[id];
      return sum + (s ? salaryOf(s) : 0);
    }, 0);
  }

  function hasPick(team, netuid) {
    return team.indexOf(netuid) !== -1;
  }

  // Returns { ok: true } or { ok: false, reason: "picked"|"full"|"over-cap" }.
  function canAdd(team, s, byId) {
    if (hasPick(team, s.netuid)) return { ok: false, reason: "picked" };
    if (team.length >= TEAM_SIZE) return { ok: false, reason: "full" };
    if (teamSalary(team, byId) + salaryOf(s) > CAP_TAO + EPS) {
      return { ok: false, reason: "over-cap" };
    }
    return { ok: true };
  }

  // Returns a new team array; throws Error(reason) when the pick is illegal.
  function addPick(team, s, byId) {
    var check = canAdd(team, s, byId);
    if (!check.ok) throw new Error(check.reason);
    return team.concat([s.netuid]);
  }

  function removePick(team, netuid) {
    return team.filter(function (id) { return id !== netuid; });
  }

  // Sum of the team's weekly scores. Returns { total, average, members }.
  function teamScore(team, byId, maxEmission) {
    var members = team.map(function (id) {
      var s = byId[id];
      return s ? { netuid: id, name: s.name, salary: salaryOf(s),
                   score: weeklyScore(s, maxEmission) } : null;
    }).filter(function (m) { return m !== null; });
    var total = members.reduce(function (sum, m) { return sum + m.score; }, 0);
    return {
      total: total,
      average: members.length ? total / members.length : 0,
      members: members
    };
  }

  // Where would this average score rank on the per-subnet leaderboard?
  // rank = 1 + number of subnets scoring strictly above it.
  function averageRank(average, allScores) {
    var above = allScores.filter(function (sc) { return sc > average; }).length;
    return above + 1;
  }

  function isComplete(team) { return team.length === TEAM_SIZE; }

  // Keyless commentator: deterministic lines from the same live numbers that
  // score the team. No API key ever ships in this static site (a Nineteen
  // SN19 key in frontend code would be public), so Phase 3 commentary is
  // generated locally; an SN19-backed voice can replace these lines later
  // behind a backend without changing the UI. Returns an array of strings.
  function commentary(team, byId, maxEmission) {
    var rows = team.map(function (id) { return byId[id]; })
      .filter(function (s) { return !!s; })
      .map(function (s) {
        return { s: s, score: weeklyScore(s, maxEmission), salary: salaryOf(s) };
      });
    if (!rows.length) return [];
    var lines = [];
    var salary = teamSalary(team, byId);
    var star = rows.reduce(function (a, b) { return b.score > a.score ? b : a; });
    var value = rows.reduce(function (a, b) {
      return (b.salary > 0 && b.score / b.salary > a.score / a.salary) ? b : a;
    });
    var weakest = rows.reduce(function (a, b) { return b.score < a.score ? b : a; });

    if (!isComplete(team)) {
      lines.push(team.length + " pick" + (team.length === 1 ? "" : "s") +
        " in, " + (TEAM_SIZE - team.length) + " to go — " +
        (CAP_TAO - salary).toFixed(4) + " TAO of cap left to spend.");
    } else {
      var avg = rows.reduce(function (sum, r) { return sum + r.score; }, 0) / rows.length;
      lines.push("Team locked at " + salary.toFixed(4) + " / " + CAP_TAO.toFixed(2) +
        " TAO, averaging " + avg.toFixed(1) + " a subnet. " +
        (avg >= 50 ? "That's a contender — the cap did not scare you."
          : avg >= 35 ? "Solid, not scary. One cheap riser could change that."
          : "Bold. Or asleep. The leaderboard will decide."));
    }
    lines.push("⭐ " + (star.s.name || ("#" + star.s.netuid)) + " carries this team at " +
      star.score.toFixed(1) + " — emission is doing the heavy lifting.");
    if (value.s.netuid !== star.s.netuid) {
      lines.push("💎 Value pick: " + (value.s.name || ("#" + value.s.netuid)) +
        " scores " + value.score.toFixed(1) + " for just " +
        value.salary.toFixed(4) + " TAO. That's how caps get beaten.");
    }
    var momentum = weakest.s.price_change_7d;
    if (momentum !== null && momentum !== undefined && momentum < 0) {
      lines.push("⚠️ Watch " + (weakest.s.name || ("#" + weakest.s.netuid)) +
        ": down " + Math.abs(momentum).toFixed(1) +
        "% in 7 days and your lowest scorer at " + weakest.score.toFixed(1) +
        ". One free transfer a week — use it or defend the pick.");
    } else if (weakest.s.validators !== null && weakest.s.validators !== undefined &&
               weakest.s.validators < 4) {
      lines.push("⚠️ " + (weakest.s.name || ("#" + weakest.s.netuid)) +
        " runs on only " + weakest.s.validators +
        " validator(s). Fitness risk, whatever the score says.");
    }
    return lines;
  }

  var api = {
    CAP_TAO: CAP_TAO,
    TEAM_SIZE: TEAM_SIZE,
    weeklyScore: weeklyScore,
    salaryOf: salaryOf,
    teamSalary: teamSalary,
    hasPick: hasPick,
    canAdd: canAdd,
    addPick: addPick,
    removePick: removePick,
    teamScore: teamScore,
    averageRank: averageRank,
    isComplete: isComplete,
    commentary: commentary
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.TAOFantasy = api;
  }
})(typeof window !== "undefined" ? window : this);
