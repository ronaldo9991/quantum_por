// ============================================================
// Quantum Portfolio Lab — frontend logic
// ============================================================

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const STATE = {
  tickers: [],
  selectedTickers: new Set(),
  corruption_types: [],
  corruption: "return_noise",
  dataInfo: null,
  result: null,
  tab: "ret",
};

const CORRUPTION_LABELS = {
  return_noise:     "Return noise",
  missing_data:     "Missing data",
  outliers:         "Outliers",
  covariance_error: "Cov. error",
};

const CORRUPTION_EXPLAIN = {
  return_noise:
    "Adds Gaussian noise (σ on the x-axis) to the estimated mean returns. Models analyst-forecast error: you think AAPL will return 12%, the truth is closer to 8%.",
  missing_data:
    "Randomly NaN-outs a fraction of the daily return observations before recomputing μ and Σ. Models partial reporting, data outages, or weekend gaps.",
  outliers:
    "Injects fat-tail shocks (±intensity) into a handful of return cells. Models crisis-day spikes or upstream data-feed errors.",
  covariance_error:
    "Blends the true covariance Σ with a scaled identity matrix (intensity = blending weight). At intensity 1.0 the model thinks the assets are uncorrelated.",
};

const PLOT_LAYOUT = {
  paper_bgcolor: "rgba(0,0,0,0)",
  plot_bgcolor:  "rgba(0,0,0,0)",
  font:   { family: "IBM Plex Mono, monospace", color: "#9aa7c0", size: 11 },
  margin: { l: 64, r: 18, t: 12, b: 50 },
  xaxis:  { gridcolor: "rgba(255,255,255,0.06)", zerolinecolor: "rgba(255,255,255,0.10)" },
  yaxis:  { gridcolor: "rgba(255,255,255,0.06)", zerolinecolor: "rgba(255,255,255,0.10)" },
  legend: { orientation: "h", x: 0, y: 1.15, font: { size: 12, color: "#e7edf7" } },
};
const PLOT_CONFIG = { displayModeBar: false, responsive: true };
const COL_C = "#00c2a8";  // classical teal
const COL_Q = "#c084fc";  // quantum violet

// ----------------------------------------------------------------
// Init flow
// ----------------------------------------------------------------
async function boot() {
  setStatus("connecting…", "warn");
  try {
    const meta = await fetchJSON("/api/tickers");
    STATE.tickers          = meta.tickers;
    STATE.corruption_types = meta.corruption_types;
    STATE.selectedTickers  = new Set(STATE.tickers);

    renderChips();
    renderSegmented();
    updateCorruptionExplainer();

    const info = await fetchJSON("/api/data-info");
    STATE.dataInfo = info;
    renderDataMeta(info);

    // Wire controls.
    ["k", "trials", "reps"].forEach((id) => {
      const slider = $("#" + id);
      const label  = $("#" + id + "-val");
      slider.addEventListener("input", () => (label.textContent = slider.value));
    });
    $$(".tab").forEach((t) => t.addEventListener("click", () => {
      $$(".tab").forEach((x) => x.classList.remove("active"));
      t.classList.add("active");
      STATE.tab = t.dataset.tab;
      if (STATE.result) renderDegradation();
    }));
    $("#run-btn").addEventListener("click", runExperiment);

    // Auto-run an initial experiment so the user lands on a populated dashboard.
    await runExperiment(/*initial=*/true);
  } catch (e) {
    setStatus("init failed", "warn");
    console.error(e);
  }
}

function setStatus(text, kind) {
  const pill = $("#data-pill");
  pill.textContent = text;
  pill.classList.remove("warn");
  if (kind === "warn") pill.classList.add("warn");
}

async function fetchJSON(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
}

// ----------------------------------------------------------------
// Render: controls
// ----------------------------------------------------------------
function renderChips() {
  const el = $("#ticker-chips");
  el.innerHTML = "";
  STATE.tickers.forEach((t) => {
    const c = document.createElement("div");
    c.className = "chip" + (STATE.selectedTickers.has(t) ? " active" : "");
    c.textContent = t;
    c.onclick = () => {
      if (STATE.selectedTickers.has(t)) {
        if (STATE.selectedTickers.size <= 4) return;
        STATE.selectedTickers.delete(t);
      } else STATE.selectedTickers.add(t);
      renderChips();
    };
    el.appendChild(c);
  });
}

function renderSegmented() {
  const el = $("#corruption-seg");
  el.innerHTML = "";
  STATE.corruption_types.forEach((c) => {
    const b = document.createElement("button");
    b.className = "seg-btn" + (c === STATE.corruption ? " active" : "");
    b.textContent = CORRUPTION_LABELS[c] || c;
    b.onclick = () => {
      STATE.corruption = c;
      renderSegmented();
      updateCorruptionExplainer();
    };
    el.appendChild(b);
  });
}

function updateCorruptionExplainer() {
  $("#corruption-explainer").textContent = CORRUPTION_EXPLAIN[STATE.corruption] || "";
}

function renderDataMeta(info) {
  setStatus(
    info.source.startsWith("Yahoo")
      ? `live data · ${info.start} → ${info.end}`
      : "synthetic data · yfinance offline",
    info.source.startsWith("Yahoo") ? null : "warn",
  );
  const muRows = Object.entries(info.mu_annual)
    .map(([k, v]) => `${k.padEnd(6)} μ=${(v * 100).toFixed(1)}%/yr`)
    .join("   ");
  $("#data-meta").textContent =
    `${info.source} · ${info.rows} trading days · ${info.start} → ${info.end}\n${muRows}`;
}

// ----------------------------------------------------------------
// Run experiment
// ----------------------------------------------------------------
async function runExperiment(initial = false) {
  const btn = $("#run-btn");
  const prog = $("#progress");
  btn.disabled = true;
  prog.classList.remove("hidden");
  $("#run-meta").textContent =
    initial ? "running initial experiment…" : "running experiment…";

  const body = {
    tickers: Array.from(STATE.selectedTickers),
    k:              parseInt($("#k").value,      10),
    corruption_type: STATE.corruption,
    n_trials:       parseInt($("#trials").value, 10),
    qaoa_reps:      parseInt($("#reps").value,   10),
  };

  const t0 = performance.now();
  try {
    STATE.result = await fetchJSON("/api/run-experiment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const dt = ((performance.now() - t0) / 1000).toFixed(1);
    $("#run-meta").textContent =
      `done in ${dt}s · ${body.n_trials} trials × ${STATE.result.levels.length} levels · QAOA depth ${body.qaoa_reps}`;
    renderAll();
  } catch (e) {
    $("#run-meta").textContent = `error: ${e.message}`;
  } finally {
    btn.disabled = false;
    prog.classList.add("hidden");
  }
}

// ----------------------------------------------------------------
// Render: results
// ----------------------------------------------------------------
function renderAll() {
  renderVerdict();
  renderKPIs();
  renderPortfolio();
  renderDegradation();
  renderStability();
}

function fmtPct(x)   { return (x * 100).toFixed(2) + "%"; }
function fmtNum(x)   { return x.toFixed(4); }
function fmtSigned(x){ return (x >= 0 ? "+" : "") + (x * 100).toFixed(2) + "%"; }

function renderVerdict() {
  const r = STATE.result;
  const cBase = r.baseline.classical;
  const qBase = r.baseline.quantum;
  const lastIdx = r.levels.length - 1;
  const cTop = r.classical[lastIdx];
  const qTop = r.quantum[lastIdx];

  // robustness = how much each method's expected return dropped from clean to worst corruption
  const cDrop = (cBase.expected_return - cTop.ret_mean);
  const qDrop = (qBase.expected_return - qTop.ret_mean);

  // Winner: smaller drop = more robust
  let winner, badgeClass, winnerName;
  if (Math.abs(cDrop - qDrop) < 1e-6) {
    winner = "Tie";
    badgeClass = "tie";
    winnerName = "neither";
  } else if (cDrop < qDrop) {
    winner = "Classical wins";
    badgeClass = "classical";
    winnerName = "Markowitz";
  } else {
    winner = "Quantum wins";
    badgeClass = "quantum";
    winnerName = "QAOA";
  }

  const badge = $("#verdict-badge");
  badge.textContent = winner;
  badge.className = "verdict-badge " + badgeClass;
  badge.classList.remove("hidden");

  $("#verdict-title").textContent =
    `${winnerName === "neither" ? "Both methods degraded equally" : winnerName + " was more robust"} to ${CORRUPTION_LABELS[r.corruption_type].toLowerCase()}.`;

  const corrTopLevel = r.levels[lastIdx];
  const sameBaseline = cBase.selection.every((v, i) => v === qBase.selection[i]);

  $("#verdict-body").innerHTML =
    `On <strong>clean</strong> data, classical Markowitz scored ` +
      `<span class="pill">${fmtNum(cBase.score)}</span> and QAOA scored ` +
      `<span class="pill">${fmtNum(qBase.score)}</span>. ` +
      `Their portfolios ${sameBaseline ? "<span class='v-pos'>matched exactly</span>" : "<span class='v-neg'>differed</span>"}. ` +
    `As <em>${CORRUPTION_LABELS[r.corruption_type].toLowerCase()}</em> climbed to intensity <span class="pill">${corrTopLevel}</span>, ` +
      `classical's expected return fell by <span class="${cDrop>=0?"v-neg":"v-pos"}">${fmtSigned(-cDrop)}</span> and quantum's fell by ` +
      `<span class="${qDrop>=0?"v-neg":"v-pos"}">${fmtSigned(-qDrop)}</span>. ` +
    `The chart below visualises the full sweep — flatter lines mean greater robustness.`;
}

function renderKPIs() {
  const r = STATE.result;
  const c = r.baseline.classical;
  const q = r.baseline.quantum;
  $("#kpi-c-score").textContent = fmtNum(c.score);
  $("#kpi-q-score").textContent = fmtNum(q.score);
  $("#kpi-c-detail").textContent = `μᵀw=${fmtPct(c.expected_return)} · σ²=${fmtNum(c.variance)}`;
  $("#kpi-q-detail").textContent = `μᵀw=${fmtPct(q.expected_return)} · σ²=${fmtNum(q.variance)}`;

  const lastIdx = r.levels.length - 1;
  const cDrop = c.expected_return - r.classical[lastIdx].ret_mean;
  const qDrop = q.expected_return - r.quantum[lastIdx].ret_mean;
  let label, detail;
  if (Math.abs(cDrop - qDrop) < 1e-6) { label = "TIE";      detail = "equal degradation"; }
  else if (cDrop < qDrop)             { label = "CLASSICAL"; detail = `loses ${fmtPct(cDrop)} vs ${fmtPct(qDrop)}`; }
  else                                { label = "QUANTUM";   detail = `loses ${fmtPct(qDrop)} vs ${fmtPct(cDrop)}`; }
  $("#kpi-winner").textContent = label;
  $("#kpi-winner-detail").textContent = detail;
}

function renderPortfolio() {
  const r = STATE.result;
  const tickers = r.tickers;
  const c = r.baseline.classical;
  const q = r.baseline.quantum;
  const same = (i) => c.selection[i] === q.selection[i];

  function rows(sel, weights) {
    return tickers.map((t, i) => {
      if (!sel[i]) return "";
      const klass = same(i) ? "match" : "diff";
      const tag = same(i) ? "shared" : "unique";
      return `<div class="asset-row ${klass}">
        <span class="ticker">${t}</span>
        <span class="weight">${(weights[i] * 100).toFixed(1)}%</span>
        <span class="tag">${tag}</span>
      </div>`;
    }).join("");
  }

  $("#portfolio-table").innerHTML = `
    <div class="pf-col classical">
      <div class="pf-head">
        <div class="pf-h">Classical Markowitz <span class="pf-tag">brute-force</span></div>
        <div class="pf-score">${fmtNum(c.score)}</div>
      </div>
      ${rows(c.selection, c.weights)}
    </div>
    <div class="pf-col quantum">
      <div class="pf-head">
        <div class="pf-h">Quantum QAOA <span class="pf-tag">Qiskit Aer</span></div>
        <div class="pf-score">${fmtNum(q.score)}</div>
      </div>
      ${rows(q.selection, q.weights)}
    </div>
  `;
}

function curveTraces(metric) {
  const r = STATE.result;
  const levels = r.levels;
  const cMean = r.classical.map((d) => d[metric + "_mean"]);
  const cStd  = r.classical.map((d) => d[metric + "_std"]);
  const qMean = r.quantum  .map((d) => d[metric + "_mean"]);
  const qStd  = r.quantum  .map((d) => d[metric + "_std"]);

  const band = (mean, std, color) => ({
    x: [...levels, ...levels.slice().reverse()],
    y: [...mean.map((m, i) => m + std[i]), ...mean.map((m, i) => m - std[i]).slice().reverse()],
    fill: "toself", fillcolor: color, line: { color: "rgba(0,0,0,0)" },
    hoverinfo: "skip", showlegend: false,
  });

  return [
    band(cMean, cStd, "rgba(0,194,168,0.14)"),
    band(qMean, qStd, "rgba(192,132,252,0.14)"),
    {
      x: levels, y: cMean, name: "Classical Markowitz",
      mode: "lines+markers",
      line: { color: COL_C, width: 2.5, shape: "spline" },
      marker: { size: 7, color: COL_C, line: { color: "#0b1220", width: 2 } },
      hovertemplate: "intensity=%{x}<br>value=%{y:.4f}<extra>Classical</extra>",
    },
    {
      x: levels, y: qMean, name: "Quantum QAOA",
      mode: "lines+markers",
      line: { color: COL_Q, width: 2.5, shape: "spline" },
      marker: { size: 7, color: COL_Q, line: { color: "#0b1220", width: 2 } },
      hovertemplate: "intensity=%{x}<br>value=%{y:.4f}<extra>Quantum</extra>",
    },
  ];
}

function renderDegradation() {
  const metric = STATE.tab;
  const traces = curveTraces(metric);
  const layout = {
    ...PLOT_LAYOUT,
    xaxis: { ...PLOT_LAYOUT.xaxis, title: { text: "Corruption intensity", standoff: 12 } },
    yaxis: {
      ...PLOT_LAYOUT.yaxis,
      title: {
        text: metric === "ret"
          ? "Expected return (scored on clean μ)"
          : "Portfolio variance (scored on clean Σ)",
        standoff: 14,
      },
    },
  };
  Plotly.react("chart-deg", traces, layout, PLOT_CONFIG);

  $("#deg-caption").textContent =
    metric === "ret"
      ? "Read the chart left-to-right: at intensity 0 both methods are at their clean baselines. As intensity grows, lines should slope downward — the slower-falling line is the more robust optimiser."
      : "Variance often goes down as corruption forces the optimiser into a worse but less concentrated portfolio. Compare slopes rather than absolute values.";
}

function renderStability() {
  const r = STATE.result;
  const levels = r.levels.map(String);
  const traces = [
    { x: levels, y: r.classical.map((d) => d.stability), name: "Classical",
      type: "bar", marker: { color: COL_C, line: { color: "#0b1220", width: 1 } } },
    { x: levels, y: r.quantum  .map((d) => d.stability), name: "Quantum",
      type: "bar", marker: { color: COL_Q, line: { color: "#0b1220", width: 1 } } },
  ];
  const layout = {
    ...PLOT_LAYOUT,
    barmode: "group", bargap: 0.35, bargroupgap: 0.12,
    xaxis: { ...PLOT_LAYOUT.xaxis, title: { text: "Corruption intensity", standoff: 12 }, type: "category" },
    yaxis: { ...PLOT_LAYOUT.yaxis, range: [0, 1.05], title: { text: "Match rate vs clean", standoff: 12 } },
  };
  Plotly.react("chart-stab", traces, layout, PLOT_CONFIG);
}

// boot
boot();
