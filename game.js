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
    isComplete: isComplete
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.TAOFantasy = api;
  }
})(typeof window !== "undefined" ? window : this);
