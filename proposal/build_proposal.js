// Build a 7-page college final-project proposal as .docx
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, LevelFormat, HeadingLevel,
  BorderStyle, WidthType, ShadingType, PageBreak, PageNumber,
  TabStopType, TabStopPosition,
} = require("docx");

// ---------- helpers ----------
const PT = (n) => n * 2;             // size in half-points
const COL = (hex) => hex.replace("#", "");
const PRIMARY = "1F3A93";            // navy
const ACCENT  = "00897B";            // teal
const MUTED   = "5B6B7D";

const border = (color = "CCCCCC", size = 4) => ({
  style: BorderStyle.SINGLE, size, color,
});
const fullBorders = (c, s) => ({
  top: border(c, s), bottom: border(c, s), left: border(c, s), right: border(c, s),
});

const para = (text, opts = {}) => new Paragraph({
  spacing: { before: opts.before ?? 80, after: opts.after ?? 80, line: 320 },
  alignment: opts.alignment,
  pageBreakBefore: opts.pageBreakBefore,
  indent: opts.indent,
  numbering: opts.numbering,
  children: [new TextRun({
    text,
    size: opts.size ?? PT(11),
    bold: opts.bold,
    italics: opts.italics,
    color: opts.color,
    font: opts.font ?? "Calibri",
  })],
});

const richPara = (runs, opts = {}) => new Paragraph({
  spacing: { before: opts.before ?? 80, after: opts.after ?? 80, line: 320 },
  alignment: opts.alignment,
  pageBreakBefore: opts.pageBreakBefore,
  indent: opts.indent,
  children: runs,
});

const heading = (text, level = HeadingLevel.HEADING_1, opts = {}) => new Paragraph({
  heading: level,
  spacing: { before: opts.before ?? 280, after: opts.after ?? 120 },
  pageBreakBefore: opts.pageBreakBefore,
  children: [new TextRun({
    text, bold: true,
    font: "Calibri",
    color: opts.color ?? PRIMARY,
    size: level === HeadingLevel.HEADING_1 ? PT(16) : level === HeadingLevel.HEADING_2 ? PT(13) : PT(12),
  })],
});

const bullet = (text, level = 0) => new Paragraph({
  numbering: { reference: "bullets", level },
  spacing: { before: 40, after: 40, line: 300 },
  children: [new TextRun({ text, size: PT(11), font: "Calibri" })],
});

// ---------- content blocks ----------

const cover = [
  new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun("")] }),
  new Paragraph({ spacing: { before: 2200, after: 0 }, children: [new TextRun("")] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 80 },
    children: [new TextRun({ text: "FINAL PROJECT PROPOSAL", bold: true, size: PT(11), color: ACCENT, font: "Calibri" })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 200 },
    border: { bottom: { ...border(ACCENT, 12), space: 4 } },
    children: [new TextRun("")],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 60 },
    children: [new TextRun({
      text: "Data Quality Sensitivity of Quantum vs. Classical Portfolio Optimisation",
      bold: true, size: PT(22), color: PRIMARY, font: "Calibri",
    })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 600 },
    children: [new TextRun({
      text: "An interactive QAOA – Markowitz benchmark study of estimation risk in portfolio selection",
      italics: true, size: PT(12), color: MUTED, font: "Calibri",
    })],
  }),

  // Author table — clean centered block
  new Table({
    width: { size: 7200, type: WidthType.DXA },
    columnWidths: [2700, 4500],
    alignment: AlignmentType.CENTER,
    borders: {
      top:    { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left:   { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right:  { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "E0E4EA" },
      insideVertical:   { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      ["Submitted by", "Ronaldo Rajan Salamon"],
      ["Course",       "[Course Name]"],
      ["Programme",    "[Programme / Year]"],
      ["Supervisor",   "[Professor Name]"],
      ["Institution",  "[University Name]"],
      ["Date",         new Date().toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })],
    ].map(([k, v]) => new TableRow({
      children: [
        new TableCell({
          width: { size: 2700, type: WidthType.DXA },
          borders: fullBorders("FFFFFF", 0),
          margins: { top: 100, bottom: 100, left: 120, right: 120 },
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: k, color: MUTED, size: PT(11), font: "Calibri" })],
          })],
        }),
        new TableCell({
          width: { size: 4500, type: WidthType.DXA },
          borders: fullBorders("FFFFFF", 0),
          margins: { top: 100, bottom: 100, left: 120, right: 120 },
          children: [new Paragraph({
            children: [new TextRun({ text: v, bold: true, size: PT(11), font: "Calibri" })],
          })],
        }),
      ],
    })),
  }),

  new Paragraph({ spacing: { before: 1800, after: 0 }, children: [new TextRun("")] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Faculty of [Department]", italics: true, color: MUTED, size: PT(10.5), font: "Calibri" })],
  }),
];

// ----- Page 2: Abstract + TOC-style outline -----
const page2 = [
  heading("Abstract", HeadingLevel.HEADING_1, { pageBreakBefore: true }),
  para(
    "Mean-variance portfolio optimisation, introduced by Harry Markowitz in 1952, remains the canonical " +
    "framework for asset allocation, yet it is famously sensitive to errors in the estimated mean " +
    "returns and covariance matrix that it consumes as input. Quantum optimisation algorithms such as " +
    "the Quantum Approximate Optimization Algorithm (QAOA) have been proposed as alternative " +
    "solvers for the underlying combinatorial selection problem. This project asks a question that has " +
    "received comparatively little empirical attention: when the input financial data is corrupted or " +
    "noisy, does a QAOA-based portfolio selector degrade faster or slower than the classical Markowitz " +
    "solver, and does that degradation pattern differ by the type of corruption applied?",
  ),
  para(
    "I will build a reproducible, interactive web application that pulls one year of daily prices for a " +
    "small universe of US large-cap stocks, formulates the equal-weighted asset-selection problem as a " +
    "Quadratic Unconstrained Binary Optimisation (QUBO), and solves it two ways in parallel: a " +
    "brute-force classical Markowitz solver and a QAOA circuit constructed and simulated with IBM's " +
    "Qiskit toolkit. Four families of data corruption — additive return noise, missing observations, " +
    "fat-tail outliers, and covariance misspecification — are then injected at six intensity levels each. " +
    "Both solvers' resulting portfolios are scored against the clean ground-truth statistics, allowing a " +
    "direct comparison of robustness curves. A web-based dashboard exposes the experiment live so " +
    "that the comparison can be replayed and explored interactively.",
  ),

  heading("Document outline", HeadingLevel.HEADING_2),
  ...[
    ["1.", "Introduction and motivation", "3"],
    ["2.", "Background and related work", "3"],
    ["3.", "Research question and hypotheses", "4"],
    ["4.", "Methodology", "4"],
    ["5.", "Deliverables and evaluation", "5"],
    ["6.", "Tools, software, and reproducibility", "6"],
    ["7.", "Project plan and timeline", "6"],
    ["8.", "Risks and mitigations", "7"],
    ["9.", "Expected outcomes and contribution", "7"],
    ["10.", "References", "7"],
  ].map(([n, t, p]) => new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
    spacing: { before: 40, after: 40, line: 300 },
    children: [
      new TextRun({ text: `${n}  `, color: ACCENT, bold: true, size: PT(11), font: "Calibri" }),
      new TextRun({ text: t, size: PT(11), font: "Calibri" }),
      new TextRun({ text: `\t${p}`, color: MUTED, size: PT(11), font: "Calibri" }),
    ],
  })),
];

// ----- Page 3: Introduction & Background -----
const page3 = [
  heading("1.  Introduction and motivation", HeadingLevel.HEADING_1, { pageBreakBefore: true }),
  para(
    "Portfolio construction sits at the heart of quantitative finance. Even seventy years after " +
    "Markowitz's original formulation, practitioners continue to rely on mean-variance optimisation " +
    "either directly or as a building block inside larger pipelines. The framework is mathematically " +
    "elegant, but a long line of empirical research — most prominently Michaud (1989) and Chopra and " +
    "Ziemba (1993) — has shown that its outputs are surprisingly fragile when the inputs are estimated " +
    "from finite samples rather than known with certainty.",
  ),
  para(
    "Meanwhile, quantum optimisation has emerged as a candidate technology for solving combinatorial " +
    "selection problems. QAOA in particular has attracted attention as a near-term-hardware-friendly " +
    "algorithm, and several papers have demonstrated proof-of-concept portfolio optimisation on small " +
    "qubit counts. The bulk of these studies, however, benchmark the two approaches on clean inputs. " +
    "The practitioner question — how each method behaves when the inputs are unreliable — has been " +
    "examined only in fragmented form.",
  ),
  para(
    "This project closes that gap with a deliberately narrow, reproducible study. By restricting the " +
    "universe to ten liquid US stocks, equal-weighting the chosen assets, and confining ourselves to a " +
    "single year of daily data, we can run thousands of paired experiments quickly on a laptop while " +
    "still capturing the structural behaviours that scale up to larger universes.",
  ),

  heading("2.  Background and related work", HeadingLevel.HEADING_1),
  heading("2.1  Markowitz mean-variance optimisation", HeadingLevel.HEADING_2),
  para(
    "Markowitz (1952) framed portfolio choice as maximising the trade-off between expected return and " +
    "variance: choose weights w to maximise μᵀw − q·wᵀΣw, where μ is the vector of asset mean " +
    "returns, Σ is the asset return covariance matrix, and q is a risk-aversion parameter. With " +
    "continuous weights the problem is a quadratic program; with the binary ‘pick exactly k assets’ " +
    "constraint that we adopt here, it becomes a combinatorial selection problem.",
  ),
  heading("2.2  QUBO and Ising formulations", HeadingLevel.HEADING_2),
  para(
    "Any binary quadratic problem can be re-expressed as a Quadratic Unconstrained Binary Optimisation " +
    "by folding hard constraints into quadratic penalty terms. After the substitution x = (1 − z) / 2 " +
    "the QUBO maps to an Ising Hamiltonian with single-qubit fields hᵢ and pair couplings Jᵢⱼ — the " +
    "exact form that quantum optimisers operate on.",
  ),
];

// ----- Page 4: QAOA + Research Question + Methodology start -----
const page4 = [
  heading("2.3  The Quantum Approximate Optimisation Algorithm", HeadingLevel.HEADING_2, { pageBreakBefore: true }),
  para(
    "QAOA, introduced by Farhi, Goldstone, and Gutmann (2014), is a parameterised quantum circuit " +
    "that alternates between a cost-Hamiltonian phase (rotation by angle γ around Hᴄ) and a transverse " +
    "mixer (rotation by β around Hᵀ) for p layers. The 2p variational angles are tuned classically to " +
    "minimise the expected energy of the prepared state; measuring that state then yields candidate " +
    "low-energy bitstrings. As p grows, QAOA provably approaches the true optimum.",
  ),
  para(
    "Three properties of QAOA matter for this study. First, it is stochastic: even on identical inputs " +
    "the algorithm returns a distribution over bitstrings rather than a single deterministic choice. " +
    "Second, it is approximate: at small p it rarely returns the exact optimum on classical benchmarks. " +
    "Third, the cost landscape exposed to the classical outer optimiser is itself noisy because every " +
    "energy estimate is a finite Monte-Carlo sample. Each of these properties might plausibly help or " +
    "hurt under data corruption, which is what makes the empirical question worth asking.",
  ),

  heading("3.  Research question and hypotheses", HeadingLevel.HEADING_1),
  para(
    "Primary research question: when input financial data is corrupted or noisy, does QAOA-based " +
    "portfolio selection degrade faster or slower than classical mean-variance optimisation, and does " +
    "the degradation pattern differ by corruption type?",
  ),
  para("Working hypotheses I will test:"),
  bullet("H1  On clean data, classical brute-force Markowitz produces a strictly higher score than QAOA at depth p ∈ {1, 2, 3} on this problem size."),
  bullet("H2  Under additive Gaussian noise on μ, classical Markowitz exhibits a piecewise-flat-then-cliff degradation pattern, jumping when the noise magnitude exceeds the spread between the top-k and runner-up assets."),
  bullet("H3  Under outlier injection, QAOA degrades more slowly than classical Markowitz because its sampling-based selection does not commit fully to whichever asset the corrupted ranking declares best."),
  bullet("H4  Decision stability — the fraction of trials returning the clean-baseline portfolio — falls more abruptly for the classical solver than for QAOA across all four corruption channels."),

  heading("4.  Methodology", HeadingLevel.HEADING_1),
  heading("4.1  Asset universe and data", HeadingLevel.HEADING_2),
  para(
    "Ten liquid US large-cap stocks across sectors: AAPL, MSFT, GOOGL, AMZN, JPM, JNJ, XOM, PG, KO, " +
    "NVDA. One year of daily adjusted closes is fetched from Yahoo Finance via the yfinance Python " +
    "library and cached locally so the experiment is fully offline-replayable. Daily simple returns are " +
    "annualised: μ = mean(r) × 252, Σ = cov(r) × 252.",
  ),
];

// ----- Page 5: methodology continued + deliverables -----
const page5 = [
  heading("4.2  Problem formulation", HeadingLevel.HEADING_2, { pageBreakBefore: true }),
  para(
    "Equal-weighted ‘pick exactly k’ selection. Choose x ∈ {0,1}ⁿ with Σxᵢ = k, weight wᵢ = xᵢ / k. " +
    "Objective: maximise the mean-variance utility μᵀw − q·wᵀΣw with q = 1. The cardinality " +
    "constraint is incorporated into the QUBO as a quadratic penalty large enough to dominate any " +
    "constraint-violating solution.",
  ),
  heading("4.3  Solvers", HeadingLevel.HEADING_2),
  para(
    "Classical solver: brute-force enumeration of all C(n,k) subsets. For n = 10, k = 4 this is 210 " +
    "subsets, evaluated in milliseconds. Because it is exact and provably optimal, it serves as the " +
    "gold standard against which QAOA is benchmarked.",
  ),
  para(
    "Quantum solver: a depth-p QAOA circuit built directly in Qiskit using Hadamard initialisation, " +
    "a cost layer of RZ(2γhᵢ) single-qubit rotations and CX–RZ(2γJᵢⱼ)–CX two-qubit terms, " +
    "and a transverse-field mixer of RX(2β). The variational angles (γ, β) are tuned with SciPy COBYLA " +
    "by sampling expected energy on qiskit-aer's AerSimulator. After tuning, the circuit is resampled " +
    "and the lowest-energy bitstring with cardinality k is returned as the quantum portfolio.",
  ),
  heading("4.4  Corruption operators", HeadingLevel.HEADING_2),

  // table summarising corruptions
  new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [2200, 4600, 2200],
    rows: [
      ["Corruption", "How it is applied", "Levels"],
      ["Return noise", "Add Gaussian noise ε ~ N(0, σ²) to μ", "σ ∈ {0, .01, .02, .05, .10, .20}"],
      ["Missing data", "Randomly NaN-out a fraction p of return cells, recompute μ, Σ", "p ∈ {0, .05, .10, .25, .50, .75}"],
      ["Outliers",     "Inject ±intensity shocks into ≈2% of return cells",                  "{0, .05, .10, .20, .40, .80}"],
      ["Covariance error", "Blend Σ̃ = (1 − α)·Σ + α·diag·I, identity at α = 1", "α ∈ {0, .1, .25, .5, .75, 1.0}"],
    ].map((row, i) => new TableRow({
      tableHeader: i === 0,
      children: row.map((cell, ci) => new TableCell({
        width: { size: [2200, 4600, 2200][ci], type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        borders: fullBorders("D7DCE4", 4),
        shading: i === 0 ? { fill: "EFF3F8", type: ShadingType.CLEAR } : undefined,
        children: [new Paragraph({ children: [new TextRun({
          text: cell, bold: i === 0, size: PT(10.5), font: "Calibri", color: i === 0 ? PRIMARY : undefined,
        })] })],
      })),
    })),
  }),

  heading("4.5  Scoring and trials", HeadingLevel.HEADING_2, { before: 200 }),
  para(
    "Every corrupted-input decision is evaluated against the clean ground-truth μ and Σ. This is the " +
    "rigorous answer to the question ‘did the noisy input cause a worse real-world decision?’ " +
    "For each corruption type and intensity level we run both solvers N ∈ [20, 50] times with fresh " +
    "random seeds and record the mean and standard deviation of expected return, variance, and " +
    "decision-stability (the fraction of trials whose selected portfolio matches the clean baseline).",
  ),

  heading("5.  Deliverables and evaluation", HeadingLevel.HEADING_1),
  para("By the end of the project I will submit:"),
  bullet("A reproducible Python codebase implementing the data layer, both solvers, the corruption operators, and the sweep harness, all unit-testable in isolation."),
  bullet("An interactive web dashboard (FastAPI + a static HTML/JS/Plotly front end) that auto-runs the experiment and renders degradation curves, decision stability bars, and a side-by-side baseline portfolio comparison with a plain-English verdict."),
  bullet("A written report covering background, method, results, and interpretation against the existing estimation-risk literature."),
];

// ----- Page 6: Tools + Plan -----
const page6 = [
  heading("6.  Tools, software, and reproducibility", HeadingLevel.HEADING_1, { pageBreakBefore: true }),

  new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [2600, 6400],
    rows: [
      ["Qiskit (IBM)",   "QAOA circuit construction, primitive sampling, expectation estimation."],
      ["qiskit-aer",     "Aer simulator backend for executing the parameterised circuit."],
      ["SciPy",          "Classical outer optimiser (COBYLA) for tuning the QAOA variational angles."],
      ["CVXPY",          "Cross-check the continuous-relaxation Markowitz solution against the brute-force binary one."],
      ["NumPy / pandas", "Numerical computation, returns matrix construction, and the corruption operators."],
      ["yfinance",       "Historical daily price retrieval from Yahoo Finance, with a local CSV cache for offline replay."],
      ["FastAPI",        "Backend HTTP API exposing /api/run-experiment and /api/data-info to the dashboard."],
      ["Plotly.js",      "Interactive degradation and stability charts inside the dashboard."],
      ["Git / GitHub",   "Version control and submission archive; every figure in the report can be regenerated from a single command."],
    ].map(([k, v]) => new TableRow({
      children: [
        new TableCell({
          width: { size: 2600, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          borders: fullBorders("D7DCE4", 4),
          children: [new Paragraph({ children: [new TextRun({ text: k, bold: true, size: PT(10.5), color: PRIMARY, font: "Calibri" })] })],
        }),
        new TableCell({
          width: { size: 6400, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          borders: fullBorders("D7DCE4", 4),
          children: [new Paragraph({ children: [new TextRun({ text: v, size: PT(10.5), font: "Calibri" })] })],
        }),
      ],
    })),
  }),

  heading("7.  Project plan and timeline", HeadingLevel.HEADING_1),

  new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [1400, 7600],
    rows: [
      ["Week", "Milestone"],
      ["1",  "Literature review on estimation risk and quantum portfolio optimisation. Data acquisition and cleaning pipeline implemented."],
      ["2",  "QUBO formulation finalised. Classical brute-force solver implemented and unit-tested against a small hand-computed example."],
      ["3",  "QAOA circuit constructed in Qiskit. Verified on clean data that QAOA recovers the optimum with high probability at p ≥ 1."],
      ["4",  "Corruption operators (return noise, missing data) coded. Initial degradation sweeps run."],
      ["5",  "Outlier and covariance-error corruption operators completed. Full sweep across all four channels with N = 20 trials per level."],
      ["6",  "Dashboard implemented (FastAPI + static front end). Auto-run experiment on page load. Verdict generator written."],
      ["7",  "Statistical analysis: confidence intervals, paired comparison of degradation slopes. Draft of report sections 1–5."],
      ["8",  "Final report writing. Figures embedded. Cross-reference against the estimation-risk literature for the discussion."],
    ].map((row, i) => new TableRow({
      tableHeader: i === 0,
      children: row.map((cell, ci) => new TableCell({
        width: { size: [1400, 7600][ci], type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        borders: fullBorders("D7DCE4", 4),
        shading: i === 0 ? { fill: "EFF3F8", type: ShadingType.CLEAR } : undefined,
        children: [new Paragraph({ children: [new TextRun({
          text: cell, bold: i === 0 || ci === 0, size: PT(10.5), font: "Calibri",
          color: i === 0 ? PRIMARY : (ci === 0 ? ACCENT : undefined),
        })] })],
      })),
    })),
  }),
];

// ----- Page 7: Risks + Outcomes + References -----
const page7 = [
  heading("8.  Risks and mitigations", HeadingLevel.HEADING_1, { pageBreakBefore: true }),

  new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [3000, 6000],
    rows: [
      ["Risk", "Mitigation"],
      ["yfinance throttling or downtime breaks data ingestion.",
        "Cache the cleaned returns CSV on first successful pull; ship a synthetic-returns fallback that preserves the experiment shape for offline demonstrations."],
      ["QAOA depth p > 1 makes the sweep prohibitively slow.",
        "Keep the default sweep at p = 1 with a configurable slider; pre-tune (γ, β) on clean data and warm-start corrupted-data optimisations."],
      ["QAOA's stochasticity drowns the corruption signal at small N.",
        "Default to N = 20 trials per level and expose N as a user-facing slider; report standard errors as shaded bands on every curve."],
      ["Findings are specific to the chosen universe.",
        "Discuss this scope limitation explicitly; sketch an extension path to larger universes that would require real quantum hardware or tensor-network simulation."],
    ].map((row, i) => new TableRow({
      tableHeader: i === 0,
      children: row.map((cell, ci) => new TableCell({
        width: { size: [3000, 6000][ci], type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        borders: fullBorders("D7DCE4", 4),
        shading: i === 0 ? { fill: "EFF3F8", type: ShadingType.CLEAR } : undefined,
        children: [new Paragraph({ children: [new TextRun({
          text: cell, bold: i === 0, size: PT(10.5), font: "Calibri",
          color: i === 0 ? PRIMARY : undefined,
        })] })],
      })),
    })),
  }),

  heading("9.  Expected outcomes and contribution", HeadingLevel.HEADING_1),
  para(
    "I anticipate that this project will produce three concrete contributions. First, an empirical, " +
    "side-by-side characterisation of QAOA versus classical Markowitz under four families of data " +
    "corruption — a comparison that, to the best of my knowledge, has not been published at this " +
    "granularity. Second, a publicly shareable interactive dashboard that lets others reproduce and " +
    "extend the experiment in their browsers, lowering the barrier to entry for quantum-finance " +
    "research. Third, a clear writeup that connects the empirical findings back to the classical " +
    "estimation-risk literature, helping bridge two communities that rarely cite one another.",
  ),
  para(
    "If the hypotheses hold, the project will offer initial evidence that QAOA's stochasticity — a " +
    "drawback on clean benchmarks — functions as a useful form of decision regularisation under " +
    "realistic input noise. If the hypotheses fail, the project will still document why, and in doing " +
    "so will tighten the published claims about where quantum optimisation is and is not likely to " +
    "deliver practical value in portfolio construction.",
  ),

  heading("10.  References", HeadingLevel.HEADING_1),
  ...[
    "Markowitz, H. (1952). Portfolio Selection. The Journal of Finance, 7(1), 77–91.",
    "Farhi, E., Goldstone, J., & Gutmann, S. (2014). A Quantum Approximate Optimization Algorithm. arXiv:1411.4028.",
    "Orús, R., Mugel, S., & Lizaso, E. (2019). Quantum computing for finance: Overview and prospects. Reviews in Physics, 4, 100028.",
    "Michaud, R. O. (1989). The Markowitz Optimization Enigma: Is ‘Optimized’ Optimal? Financial Analysts Journal, 45(1), 31–42.",
    "Chopra, V. K., & Ziemba, W. T. (1993). The Effect of Errors in Means, Variances, and Covariances on Optimal Portfolio Choice. The Journal of Portfolio Management, 19(2), 6–11.",
    "Kondratyev, A., & Schwarz, C. (2020). The Market Generator and Quantum Boltzmann Machines for Finance. Risk Magazine.",
    "IBM Quantum / Qiskit Documentation. https://qiskit.org — accessed during project preparation.",
  ].map((r, i) => new Paragraph({
    spacing: { before: 40, after: 40, line: 280 },
    indent: { left: 360, hanging: 360 },
    children: [
      new TextRun({ text: `[${i + 1}]  `, bold: true, size: PT(10.5), color: ACCENT, font: "Calibri" }),
      new TextRun({ text: r, size: PT(10.5), font: "Calibri" }),
    ],
  })),
];

// ---------- assemble doc ----------
const doc = new Document({
  creator: "Ronaldo Rajan Salamon",
  title: "Data Quality Sensitivity of Quantum vs. Classical Portfolio Optimisation",
  description: "Final project proposal",
  styles: {
    default: { document: { run: { font: "Calibri", size: PT(11) } } },
    paragraphStyles: [
      {
        id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: PT(16), bold: true, font: "Calibri", color: PRIMARY },
        paragraph: { spacing: { before: 280, after: 120 }, outlineLevel: 0 },
      },
      {
        id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: PT(13), bold: true, font: "Calibri", color: ACCENT },
        paragraph: { spacing: { before: 220, after: 100 }, outlineLevel: 1 },
      },
    ],
  },
  numbering: {
    config: [{
      reference: "bullets",
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: "•",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540, hanging: 280 } } },
      }],
    }],
  },
  sections: [{
    properties: {
      page: {
        size: { width: 12240, height: 15840 }, // US Letter
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
      },
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          border: { bottom: { ...border(ACCENT, 6), space: 6 } },
          children: [
            new TextRun({ text: "Quantum Portfolio Optimisation — Final Project Proposal", size: PT(9), color: MUTED, font: "Calibri" }),
            new TextRun({ text: "\tRonaldo Rajan Salamon", size: PT(9), color: MUTED, font: "Calibri" }),
          ],
        })],
      }),
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "Page ", size: PT(9), color: MUTED, font: "Calibri" }),
            new TextRun({ children: [PageNumber.CURRENT], size: PT(9), color: MUTED, font: "Calibri" }),
            new TextRun({ text: " of ", size: PT(9), color: MUTED, font: "Calibri" }),
            new TextRun({ children: [PageNumber.TOTAL_PAGES], size: PT(9), color: MUTED, font: "Calibri" }),
          ],
        })],
      }),
    },
    children: [
      ...cover,
      ...page2,
      ...page3,
      ...page4,
      ...page5,
      ...page6,
      ...page7,
    ],
  }],
});

Packer.toBuffer(doc).then((buf) => {
  const out = path.join(__dirname, "Quantum_Portfolio_Proposal.docx");
  fs.writeFileSync(out, buf);
  console.log("Wrote " + out + " (" + buf.length + " bytes)");
});
