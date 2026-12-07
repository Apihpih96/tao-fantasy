/* TAO Fantasy — leaderboard renderer (no build step, no dependencies).
   Loads data/subnets.json (written by fetch_subnets.py) and renders a
   weekly-score leaderboard. Scoring matches SCORING.md. */
(function () {
  "use strict";

  var board = document.getElementById("board");
  var meta = document.getElementById("meta");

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

  function fmt(n, digits) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return Number(n).toFixed(digits === undefined ? 2 : digits);
  }

  function pct(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    var cls = n >= 0 ? "pos" : "neg";
    return '<span class="' + cls + '">' + (n >= 0 ? "+" : "") + Number(n).toFixed(2) + "%</span>";
  }

  fetch("data/subnets.json")
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (data) {
      var subs = (data.subnets || []).filter(function (s) { return s.netuid !== 0; });
      var maxEmission = Math.max.apply(null, subs.map(function (s) { return s.emission_percent || 0; }));
      subs.forEach(function (s) { s.weekly_score = weeklyScore(s, maxEmission); });
      subs.sort(function (a, b) { return b.weekly_score - a.weekly_score; });

      var fetched = data.fetched_at ? new Date(data.fetched_at) : null;
      meta.innerHTML = "<b>" + subs.length + " subnets</b> · live data via " +
        (data.source || "Taoswap API") + (fetched ? " · updated " + fetched.toLocaleString() : "");

      var rows = subs.slice(0, 50).map(function (s, i) {
        var cls = i < 3 ? ' class="top3"' : "";
        return "<tr" + cls + ">" +
          "<td>" + (i + 1) + "</td>" +
          "<td><span class='name'>" + escapeHtml(s.name || "?") + "</span> " +
            "<span class='netuid'>#" + s.netuid + "</span></td>" +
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
        "<p style='color:#6b7a90;font-size:.8rem;margin:10px 0 0'>Top 50 of " + subs.length +
        " subnets. Salary = dTAO price per alpha — the draft cost of picking this subnet.</p>";
    })
    .catch(function (err) {
      board.innerHTML = '<p class="error">Could not load leaderboard data: ' +
        escapeHtml(err.message) + '. Run <code>python3 fetch_subnets.py</code> first.</p>';
      meta.textContent = "Data unavailable — run the fetcher.";
    });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
})();
