/* TAO Fantasy — leaderboard + draft + team view (no build step, no deps).
   Loads data/subnets.json (written by fetch_subnets.py) and renders the
   leaderboard, the draft picker and the saved team. Scoring/cap rules live
   in game.js and match SCORING.md. Team is saved in localStorage. */
(function () {
  "use strict";

  var G = window.TAOFantasy;
  var STORE_KEY = "tao-fantasy-team-v1";

  var board = document.getElementById("board");
  var meta = document.getElementById("meta");
  var draftEl = document.getElementById("draft");
  var teamEl = document.getElementById("team");
  var seasonsEl = document.getElementById("seasons");

  var subnets = [];      // scored + sorted desc by weekly score
  var byId = {};         // netuid -> subnet row
  var maxEmission = 0;
  var team = loadTeam(); // array of netuids
  var filterText = "";

  function loadTeam() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (id) { return typeof id === "number"; });
    } catch (e) { return []; }
  }

  function saveTeam() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(team)); } catch (e) {}
  }

  function fmt(n, digits) {
    if (n === null || n === undefined || isNaN(n) || !isFinite(n)) return "—";
    return Number(n).toFixed(digits === undefined ? 2 : digits);
  }

  function pct(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    var cls = n >= 0 ? "pos" : "neg";
    return '<span class="' + cls + '">' + (n >= 0 ? "+" : "") + Number(n).toFixed(2) + "%</span>";
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- leaderboard ---------- */

  function renderBoard() {
    var rows = subnets.slice(0, 50).map(function (s, i) {
      var cls = i < 3 ? ' class="top3"' : "";
      var picked = G.hasPick(team, s.netuid) ? " ★" : "";
      return "<tr" + cls + ">" +
        "<td>" + (i + 1) + "</td>" +
        "<td><span class='name'>" + escapeHtml(s.name || "?") + "</span> " +
          "<span class='netuid'>#" + s.netuid + "</span>" + picked + "</td>" +
        "<td>" + fmt(s.emission_percent, 2) + "%</td>" +
        "<td class='salary'>" + fmt(s.price, 4) + "</td>" +
        "<td class='hide-sm'>" + pct(s.price_change_7d) + "</td>" +
        "<td class='hide-sm'>" + (s.validators === null || s.validators === undefined ? "—" : s.validators) + "</td>" +
        "<td class='score'>" + s.weekly_score.toFixed(1) + "</td>" +
      "</tr>";
    }).join("");

    board.innerHTML =
      "<div style='overflow-x:auto'><table><thead><tr><th>#</th><th>Subnet</th><th>Emission</th>" +
      "<th>Salary</th><th class='hide-sm'>7d</th><th class='hide-sm'>Validators</th>" +
      "<th>Score</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      "<p style='color:#6b7a90;font-size:.8rem;margin:10px 0 0'>Top 50 of " + subnets.length +
      " subnets. Salary = dTAO price per alpha — the draft cost of picking this subnet. ★ = on your team.</p>";
  }

  /* ---------- draft ---------- */

  function pickButtonLabel(s) {
    var check = G.canAdd(team, s, byId);
    if (check.ok) return { text: "＋ Add", disabled: false, cls: "btn-add" };
    if (check.reason === "picked") return { text: "✓ Picked", disabled: true, cls: "btn-picked" };
    if (check.reason === "full") return { text: "Team full", disabled: true, cls: "btn-off" };
    return { text: "Over cap", disabled: true, cls: "btn-off" }; // over-cap
  }

  function renderDraft() {
    var salary = G.teamSalary(team, byId);
    var remaining = Math.max(0, G.CAP_TAO - salary);
    var pctUsed = Math.min(100, (salary / G.CAP_TAO) * 100);
    var overCap = salary > G.CAP_TAO + 1e-9;

    var q = filterText.trim().toLowerCase();
    var list = subnets.filter(function (s) {
      if (!q) return true;
      return (s.name || "").toLowerCase().indexOf(q) !== -1 ||
        String(s.netuid) === q || ("#" + s.netuid) === q;
    });
    var shown = list; // all matching subnets — cheap value picks live far down the score list, so never paginate the draft

    var rows = shown.map(function (s) {
      var btn = pickButtonLabel(s);
      return "<tr>" +
        "<td><span class='name'>" + escapeHtml(s.name || "?") + "</span> " +
          "<span class='netuid'>#" + s.netuid + "</span></td>" +
        "<td class='salary'>" + fmt(s.price, 4) + "</td>" +
        "<td class='score'>" + s.weekly_score.toFixed(1) + "</td>" +
        "<td><button class='btn " + btn.cls + "' data-add='" + s.netuid + "'" +
          (btn.disabled ? " disabled" : "") + ">" + btn.text + "</button></td>" +
      "</tr>";
    }).join("");

    draftEl.innerHTML =
      "<div class='meter-row'><span>Salary <b>" + fmt(salary, 4) + " / " + G.CAP_TAO.toFixed(2) +
        " TAO</b> · <b>" + team.length + "/" + G.TEAM_SIZE + "</b> picks · " +
        fmt(remaining, 4) + " left</span></div>" +
      "<div class='meter'><div class='meter-fill" + (overCap ? " over" : "") +
        "' style='width:" + pctUsed.toFixed(1) + "%'></div></div>" +
      (overCap ? "<p class='warn'>⚠️ Your saved team now costs more than the cap after a data refresh. " +
        "Remove a pick (or clear the team) to get back under it.</p>" : "") +
      "<input id='draft-filter' type='search' placeholder='Filter by name or #netuid…' " +
        "value='" + escapeHtml(filterText) + "' autocomplete='off'>" +
      "<div style='overflow-x:auto'><table class='pick-table'><thead><tr><th>Subnet</th><th>Salary</th>" +
      "<th>Score</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      "<p style='color:#6b7a90;font-size:.8rem;margin:10px 0 0'>Salary = dTAO price. " +
      "The #1 subnet costs more than the whole cap — nobody can afford it. " +
      "Value picks win leagues.</p>";
  }

  /* ---------- team view ---------- */

  function renderTeam() {
    var ts = G.teamScore(team, byId, maxEmission);
    var allScores = subnets.map(function (s) { return s.weekly_score; });
    var rank = ts.members.length ? G.averageRank(ts.average, allScores) : null;
    var salary = G.teamSalary(team, byId);

    if (!team.length) {
      teamEl.innerHTML = "<p>No team yet — pick 5 subnets in the draft below. " +
        "Your team is saved on this device and survives reloads.</p>";
      return;
    }

    var rows = ts.members.map(function (m) {
      return "<tr>" +
        "<td><span class='name'>" + escapeHtml(m.name || "?") + "</span> " +
          "<span class='netuid'>#" + m.netuid + "</span></td>" +
        "<td class='salary'>" + fmt(m.salary, 4) + "</td>" +
        "<td class='score'>" + m.score.toFixed(1) + "</td>" +
        "<td><button class='btn btn-remove' data-remove='" + m.netuid + "'>✕</button></td>" +
      "</tr>";
    }).join("");

    var missing = team.filter(function (id) { return !byId[id]; });
    var note = "";
    if (missing.length) {
      note = "<p class='warn'>⚠️ " + missing.length + " saved pick(s) are gone from the " +
        "latest data (delisted subnet?). Remove them to re-draft.</p>";
    }

    teamEl.innerHTML =
      "<div class='team-summary'>" +
        "<div><span class='big'>" + ts.total.toFixed(1) + "</span><span class='lbl'>team score</span></div>" +
        "<div><span class='big'>" + ts.average.toFixed(1) + "</span><span class='lbl'>avg / subnet</span></div>" +
        "<div><span class='big'>#" + rank + "</span><span class='lbl'>avg would rank</span></div>" +
        "<div><span class='big'>" + fmt(salary, 4) + "</span><span class='lbl'>salary used</span></div>" +
      "</div>" +
      note +
      "<div style='overflow-x:auto'><table class='pick-table'><thead><tr><th>Subnet</th><th>Salary</th>" +
      "<th>Score</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      (G.isComplete(team)
        ? "<p style='color:#4ade80'>✅ Team complete — 5 picks, " + fmt(salary, 4) + " / " +
            G.CAP_TAO.toFixed(2) + " TAO. Scores refresh weekly with new data.</p>"
        : "<p style='color:#fbbf24'>Pick " + (G.TEAM_SIZE - team.length) + " more to complete your team.</p>") +
      "<div class='commentary'><p><b>🎙️ Commentator</b></p>" +
      G.commentary(team, byId, maxEmission).map(function (line) {
        return "<p>" + escapeHtml(line) + "</p>";
      }).join("") + "</div>" +
      "<button class='btn btn-clear' id='clear-team'>Clear team</button>";
  }

  function renderAll() {
    renderBoard();
    renderDraft();
    renderTeam();
  }

  /* ---------- seasons ---------- */

  function renderSeasons() {
    fetch("data/seasons/index.json")
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (idx) {
        var snaps = idx.snapshots || [];
        if (!snaps.length) {
          seasonsEl.innerHTML = "<p>No snapshots yet. Run <code>python3 snapshot_season.py</code> on Mondays.</p>";
          return;
        }
        var rows = snaps.slice().reverse().map(function (sn) {
          return "<tr><td>" + escapeHtml(sn.date) + "</td><td>" + escapeHtml(sn.season || "—") +
            "</td><td>" + escapeHtml(sn.week || "—") + "</td><td>" + (sn.subnet_count || "—") +
            "</td><td>" + escapeHtml(sn.top_subnet || "—") + "</td></tr>";
        }).join("");
        seasonsEl.innerHTML = "<div style='overflow-x:auto'><table><thead><tr><th>Date</th>" +
          "<th>Season</th><th>Week</th><th>Subnets</th><th>Top subnet</th>" +
          "</tr></thead><tbody>" + rows + "</tbody></table></div>" +
          "<p style='color:#6b7a90;font-size:.8rem;margin:10px 0 0'>Snapshots are taken every " +
          "Monday 00:00 UTC. A season is 4 weekly rounds; team score = sum of the 5 weekly scores.</p>";
      })
      .catch(function () {
        seasonsEl.innerHTML = "<p>No snapshots yet. Run <code>python3 snapshot_season.py</code> " +
          "on Mondays to start a season (see README).</p>";
      });
  }

  /* ---------- events (delegated) ---------- */

  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t.id === "clear-team") {
      team = []; saveTeam(); renderAll();
      return;
    }
    var add = t.getAttribute && t.getAttribute("data-add");
    if (add !== null && add !== undefined) {
      var s = byId[Number(add)];
      if (!s) return;
      try {
        team = G.addPick(team, s, byId);
        saveTeam(); renderAll();
      } catch (e) { renderDraft(); } // illegal pick: just re-render (button is disabled anyway)
      return;
    }
    var rem = t.getAttribute && t.getAttribute("data-remove");
    if (rem !== null && rem !== undefined) {
      team = G.removePick(team, Number(rem));
      saveTeam(); renderAll();
    }
  });

  document.addEventListener("input", function (ev) {
    if (ev.target && ev.target.id === "draft-filter") {
      filterText = ev.target.value;
      // Re-render list only; keep focus by restoring it after render.
      var pos = ev.target.selectionStart;
      renderDraft();
      var input = document.getElementById("draft-filter");
      if (input) { input.focus(); input.setSelectionRange(pos, pos); }
    }
  });

  /* ---------- load ---------- */

  fetch("data/subnets.json")
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (data) {
      subnets = (data.subnets || []).filter(function (s) { return s.netuid !== 0; });
      maxEmission = Math.max.apply(null, subnets.map(function (s) { return s.emission_percent || 0; }));
      subnets.forEach(function (s) { s.weekly_score = G.weeklyScore(s, maxEmission); });
      subnets.sort(function (a, b) { return b.weekly_score - a.weekly_score; });
      subnets.forEach(function (s) { byId[s.netuid] = s; });

      // Drop saved picks that no longer exist in the data (delisted subnets).
      var before = team.length;
      team = team.filter(function (id) { return byId[id]; });
      if (team.length !== before) saveTeam();

      var fetched = data.fetched_at ? new Date(data.fetched_at) : null;
      meta.innerHTML = "<b>" + subnets.length + " subnets</b> · live data via " +
        (data.source || "Taoswap API") + (fetched ? " · updated " + fetched.toLocaleString() : "");

      renderAll();
      renderSeasons();
    })
    .catch(function (err) {
      board.innerHTML = '<p class="error">Could not load leaderboard data: ' +
        escapeHtml(err.message) + '. Run <code>python3 fetch_subnets.py</code> first.</p>';
      meta.textContent = "Data unavailable — run the fetcher.";
      draftEl.innerHTML = '<p class="error">Draft unavailable — no subnet data.</p>';
      teamEl.innerHTML = '<p class="error">Team unavailable — no subnet data.</p>';
      seasonsEl.innerHTML = '<p class="error">Seasons unavailable — no subnet data.</p>';
    });
})();
