const fs   = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, LevelFormat, HeadingLevel,
  BorderStyle, WidthType, ShadingType, PageBreak, PageNumber,
  TabStopType, TabStopPosition, ExternalHyperlink,
} = require("docx");

// ── palette ──────────────────────────────────────────────
const PRIMARY  = "1B3A6B";   // deep navy
const ACCENT   = "007A6E";   // teal
const VIOLET   = "5B2D8E";   // quantum violet
const MUTED    = "5B6B7D";
const LIGHT_BG = "F0F4F8";
const TEAL_BG  = "E6F4F2";
const VIOLET_BG= "F1EBF9";

// ── helpers ───────────────────────────────────────────────
const PT = n => n * 2;
const FONT = "Calibri";
const b = (color = "D0D7E2", size = 4) => ({ style: BorderStyle.SINGLE, size, color });
const allBorders = (c, s) => ({ top: b(c,s), bottom: b(c,s), left: b(c,s), right: b(c,s) });
const noBorder   = () => ({ style: BorderStyle.NONE, size: 0, color: "FFFFFF" });
const noBorders  = () => ({ top: noBorder(), bottom: noBorder(), left: noBorder(), right: noBorder() });

const run = (text, opts = {}) => new TextRun({
  text, font: FONT,
  size:    opts.size    ?? PT(11),
  bold:    opts.bold,
  italics: opts.italics,
  color:   opts.color,
  underline: opts.underline,
});

const p = (text, opts = {}) => new Paragraph({
  spacing: { before: opts.before ?? 80, after: opts.after ?? 80, line: opts.line ?? 320 },
  alignment: opts.align ?? AlignmentType.LEFT,
  pageBreakBefore: opts.newPage,
  indent: opts.indent,
  children: [run(text, opts)],
});

const richP = (runs, opts = {}) => new Paragraph({
  spacing: { before: opts.before ?? 80, after: opts.after ?? 80, line: opts.line ?? 320 },
  alignment: opts.align,
  pageBreakBefore: opts.newPage,
  indent: opts.indent,
  children: runs,
});

const h1 = (text, opts = {}) => new Paragraph({
  heading: HeadingLevel.HEADING_1,
  spacing: { before: opts.before ?? 320, after: 120 },
  pageBreakBefore: opts.newPage,
  children: [run(text, { size: PT(15), bold: true, color: PRIMARY })],
});

const h2 = (text, opts = {}) => new Paragraph({
  heading: HeadingLevel.HEADING_2,
  spacing: { before: opts.before ?? 220, after: 100 },
  children: [run(text, { size: PT(13), bold: true, color: ACCENT })],
});

const h3 = (text, opts = {}) => new Paragraph({
  heading: HeadingLevel.HEADING_3,
  spacing: { before: 160, after: 80 },
  children: [run(text, { size: PT(11.5), bold: true, color: VIOLET })],
});

const bullet = (text, sub = false) => new Paragraph({
  numbering: { reference: "bullets", level: sub ? 1 : 0 },
  spacing: { before: 40, after: 40, line: 300 },
  children: [run(text, { size: PT(11) })],
});

const space = (before = 120) => new Paragraph({ spacing: { before, after: 0 }, children: [run("")] });

const link = (text, url) => new Paragraph({
  spacing: { before: 60, after: 60 },
  children: [
    new ExternalHyperlink({
      link: url,
      children: [run(text, { color: ACCENT, underline: { type: "single" } })],
    }),
  ],
});

// coloured badge-style cell
const cell = (text, w, opts = {}) => new TableCell({
  width: { size: w, type: WidthType.DXA },
  borders: allBorders(opts.borderColor ?? "D0D7E2", 4),
  shading: opts.fill ? { fill: opts.fill, type: ShadingType.CLEAR } : undefined,
  margins: { top: 90, bottom: 90, left: 130, right: 130 },
  verticalAlign: opts.vAlign,
  children: [new Paragraph({ alignment: opts.align, children: [run(text, {
    bold: opts.bold, color: opts.color, size: opts.size ?? PT(10.5),
  })] })],
});

const row = (cells, isHeader = false) => new TableRow({
  tableHeader: isHeader,
  children: cells,
});

// ── STATUS BADGE TABLE (coloured summary row) ────────────
const statusTable = (items) => new Table({
  width: { size: 9360, type: WidthType.DXA },
  columnWidths: Array(items.length).fill(Math.floor(9360 / items.length)),
  rows: [new TableRow({ children: items.map(([label, status, fill, tc]) => new TableCell({
    width: { size: Math.floor(9360 / items.length), type: WidthType.DXA },
    borders: allBorders("FFFFFF", 0),
    margins: { top: 0, bottom: 0, left: 6, right: 6 },
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 100, after: 20 },
        children: [run(label, { bold: true, size: PT(10.5), color: PRIMARY })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 100 },
        shading: { fill, type: ShadingType.CLEAR },
        children: [run(status, { size: PT(10), color: tc ?? "FFFFFF", bold: true })] }),
    ],
  }))}) ],
});

// simple 2-col detail table
const detailTable = (rows_data, widths = [3000, 6360]) => new Table({
  width: { size: 9360, type: WidthType.DXA },
  columnWidths: widths,
  rows: rows_data.map(([k, v], i) => new TableRow({
    children: [
      cell(k, widths[0], { fill: i === 0 ? LIGHT_BG : undefined, bold: i === 0, color: i === 0 ? PRIMARY : MUTED }),
      cell(v, widths[1], { fill: i === 0 ? LIGHT_BG : undefined, bold: i === 0, color: i === 0 ? PRIMARY : undefined }),
    ],
  })),
});

// ── COVER PAGE ───────────────────────────────────────────
const cover = [
  space(2400),
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 0, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: ACCENT, space: 4 } },
    children: [run("APPLIED BUSINESS PROJECT", { bold: true, size: PT(10.5), color: ACCENT })],
  }),
  space(60),
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 0, after: 60 },
    children: [run("Interim Progress Report", { size: PT(12), color: MUTED, italics: true })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 0, after: 160 },
    children: [run("AI-Driven Business Solutions: Real-World Web Deployments and Quantum Optimisation Research", {
      bold: true, size: PT(20), color: PRIMARY,
    })],
  }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 500 },
    children: [run("Building production-grade AI applications for e-commerce, document intelligence,\nand quantum portfolio optimisation", {
      size: PT(12), color: MUTED, italics: true,
    })],
  }),
  // info table
  new Table({
    width: { size: 7000, type: WidthType.DXA },
    columnWidths: [2600, 4400],
    alignment: AlignmentType.CENTER,
    rows: [
      ["Submitted by",    "Ronaldo Rajan Salamon"],
      ["Roll Number",     "AS24DXB004"],
      ["Programme",       "Master in AI in Business (MAIB)"],
      ["Course",          "Applied Business Project"],
      ["Submitted to",    "Dr. Debashis Guha, Director — MAIB"],
      ["Institution",     "SP Jain School of Global Management"],
      ["Report Type",     "Interim Progress Report"],
      ["Date",            new Date().toLocaleDateString("en-GB", { year:"numeric", month:"long", day:"numeric" })],
    ].map(([k, v]) => new TableRow({ children: [
      new TableCell({ width: { size: 2600, type: WidthType.DXA }, borders: noBorders(),
        margins: { top: 90, bottom: 90, left: 100, right: 100 },
        children: [new Paragraph({ alignment: AlignmentType.RIGHT,
          children: [run(k, { color: MUTED, size: PT(10.5) })] })] }),
      new TableCell({ width: { size: 4400, type: WidthType.DXA }, borders: noBorders(),
        margins: { top: 90, bottom: 90, left: 140, right: 100 },
        children: [new Paragraph({ children: [run(v, { bold: true, size: PT(10.5) })] })] }),
    ]})),
  }),
  space(1200),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 },
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: "D0D7E2" } },
    children: [run("SP Jain School of Global Management · Dubai · Mumbai · Sydney · Singapore", {
      size: PT(9.5), color: MUTED, italics: true })],
  }),
];

// ── PAGE 2 – EXECUTIVE SUMMARY ───────────────────────────
const execSummary = [
  h1("Executive Summary", { newPage: true }),
  p("This interim report documents the progress made during the Applied Business Project component of the Master in AI in Business (MAIB) programme at SP Jain School of Global Management. Over the past several months, five live production applications have been designed, developed, and deployed, addressing real-world business problems faced by SMEs in the Indian and cross-border e-commerce ecosystem."),
  space(80),
  p("The centrepiece project — DGMR OCR (dgmr-production.up.railway.app) — is an AI-powered document intelligence platform built for Amazon and Flipkart sellers. It uses the OpenAI GPT API to extract structured sales and returns data from marketplace-generated documents with high precision, appending the extracted rows directly into pre-formatted Excel templates that sellers already use in their workflows. This eliminates hours of manual data entry per day and reduces transcription error to near zero."),
  space(80),
  p("Four additional websites were developed as freelance engagements: Sheep Paradise (e-commerce), Lavash Fashions (women's ethnic and western wear e-commerce), Suganthi Steels (B2B steel supplier web presence), and the developer's own professional portfolio at AENS.io. Each project demonstrates applied competency in full-stack web development, UI/UX design, and deployment."),
  space(80),
  p("The academic research thread of the project — a live interactive comparison of Quantum Approximate Optimisation Algorithm (QAOA) versus classical Markowitz portfolio optimisation under data corruption — is also at an advanced stage of development. A fully functional FastAPI webapp has been built and deployed locally, with real Yahoo Finance data, Qiskit-based QAOA simulation, and an automated degradation analysis. A formal project proposal has been submitted separately to Dr. Debashis Guha."),
  space(100),
  h2("Progress Summary"),
  statusTable([
    ["DGMR OCR Platform",    "LIVE", "007A6E", "FFFFFF"],
    ["Sheep Paradise",       "LIVE", "007A6E", "FFFFFF"],
    ["Lavash Fashions",      "LIVE", "007A6E", "FFFFFF"],
    ["Suganthi Steels",      "LIVE", "007A6E", "FFFFFF"],
    ["Quantum Research App", "IN PROGRESS", "D97706", "FFFFFF"],
  ]),
];

// ── PAGE 3 – PROJECT 1: DGMR ─────────────────────────────
const dgmr = [
  h1("Project 1 — DGMR OCR: AI-Powered Marketplace Document Intelligence", { newPage: true }),
  new Paragraph({
    spacing: { before: 0, after: 120 },
    children: [
      run("Live at: ", { color: MUTED, size: PT(10.5) }),
      new ExternalHyperlink({ link: "https://dgmr-production.up.railway.app/",
        children: [run("https://dgmr-production.up.railway.app/", { color: ACCENT, underline: { type:"single" }, size: PT(10.5) })] }),
    ],
  }),

  h2("1.1  Business Problem"),
  p("Amazon and Flipkart sellers receive large volumes of settlement reports, sales invoices, and return manifests in PDF and image formats. Manually keying these figures into Excel tracking sheets is time-consuming, error-prone, and operationally expensive — particularly for sellers managing thousands of SKUs across both platforms simultaneously. A single missed return entry or mis-keyed sale figure directly impacts profitability calculations, GST filing accuracy, and inventory reconciliation."),

  h2("1.2  Solution Architecture"),
  p("DGMR OCR is a full-stack web application that allows a seller to upload a marketplace document (PDF scan, image, or digital PDF). The backend pipeline processes the document through the following stages:"),
  bullet("Document ingestion — the uploaded file is read and passed to a preprocessing layer that normalises resolution and contrast for OCR accuracy."),
  bullet("OCR extraction — raw text is extracted from the document using optical character recognition, capturing tables, headers, line items, amounts, and reference numbers."),
  bullet("AI structuring — the raw OCR output is passed to the OpenAI GPT API with a carefully engineered prompt that instructs the model to identify and extract specific fields (order ID, SKU, quantity, return reason, settlement amount, date) and return them as a structured JSON payload. The GPT layer provides the 'intelligence' that bridges the gap between noisy OCR output and clean structured data."),
  bullet("Excel append — the structured JSON is mapped against the seller's pre-existing Excel template. New rows are appended in the exact column order of the template, preserving all formatting, formulas, and existing data. The resulting workbook is immediately available for download."),
  bullet("Precision validation — totals from the extracted data are cross-checked against document-level summary figures (where present) to flag any discrepancy before the file is handed back to the user."),
  space(80),

  h2("1.3  Technology Stack"),
  detailTable([
    ["Component",         "Technology"],
    ["Backend framework", "Python (FastAPI)"],
    ["AI / LLM",          "OpenAI GPT-4o API — structured JSON extraction via function calling"],
    ["OCR engine",        "Tesseract OCR / pdfplumber for digital PDFs"],
    ["Excel handling",    "openpyxl — template-aware row appending with format preservation"],
    ["Frontend",          "HTML / CSS / Vanilla JS — drag-and-drop upload, live status feed"],
    ["Deployment",        "Railway.app — containerised, always-on production deployment"],
    ["Document types",    "Amazon settlement reports, Flipkart returns manifests, sales invoices"],
  ], [3200, 6160]),

  space(100),
  h2("1.4  Key Technical Achievement — Precision Excel Append"),
  p("The most technically demanding aspect of DGMR OCR is the Excel template append logic. Sellers have established internal tracking sheets with specific column structures, merged cells, header rows, conditional formatting, and running formulas. A naive CSV import would destroy this structure."),
  space(80),
  p("The solution uses openpyxl to open the seller's template file, identify the first empty row below the existing data region, and write extracted values into the exact matching columns by header name rather than column index. This means the system is template-agnostic — it reads the header row of any uploaded template and maps GPT-extracted field names to the correct columns automatically. Formulas in adjacent columns are extended to the new rows, and the workbook is saved with all original formatting intact."),
  space(80),
  p("This precision-first approach — combining GPT's structured extraction with openpyxl's programmatic Excel manipulation — is the core differentiator that makes DGMR OCR production-ready rather than a prototype."),

  h2("1.5  Business Impact"),
  detailTable([
    ["Metric",                     "Outcome"],
    ["Manual data entry eliminated","Sellers report 2–4 hours saved per day on settlement reconciliation"],
    ["Transcription error rate",    "Reduced from ~3–5% (manual) to <0.5% (AI-validated)"],
    ["Supported marketplaces",      "Amazon India, Flipkart"],
    ["Template compatibility",      "Works with any Excel template — column mapping is dynamic"],
    ["Deployment environment",      "Production (Railway.app) — live, publicly accessible"],
  ], [3800, 5560]),
];

// ── PAGE 4 – PROJECTS 2-5 ────────────────────────────────
const otherProjects = [
  h1("Projects 2–5 — Freelance Web Development Portfolio", { newPage: true }),
  p("In parallel with the DGMR platform, four client-facing websites were designed and deployed. While primarily demonstrating applied full-stack skills, each project involved understanding a real business's digital requirements, translating them into a functional product, and delivering a live, publicly accessible website."),

  space(80),
  h2("Project 2 — Sheep Paradise   |   E-Commerce Platform"),
  new Paragraph({ spacing: { before: 0, after: 100 }, children: [
    run("URL: ", { color: MUTED, size: PT(10.5) }),
    new ExternalHyperlink({ link: "https://www.sheeparadise.com/",
      children: [run("www.sheeparadise.com", { color: ACCENT, underline:{type:"single"}, size: PT(10.5) })] }),
  ]}),
  p("Sheep Paradise is a fully functional e-commerce platform developed for a retail client. The website enables customers to browse products, add items to a cart, and complete purchases through an integrated payment gateway. Key deliverables included product catalogue management, responsive mobile-first design, and a streamlined checkout flow. The project demonstrates end-to-end e-commerce implementation from product ingestion through to order confirmation."),
  detailTable([
    ["Feature",      "Detail"],
    ["Type",         "Full e-commerce storefront"],
    ["Key features", "Product catalogue, cart, checkout, payment integration, order management"],
    ["Design",       "Responsive, mobile-first UI with custom branding"],
    ["Status",       "Live — production deployment"],
  ], [2800, 6560]),

  space(120),
  h2("Project 3 — Lavash Fashions   |   Women's Fashion E-Commerce"),
  new Paragraph({ spacing: { before: 0, after: 100 }, children: [
    run("URL: ", { color: MUTED, size: PT(10.5) }),
    new ExternalHyperlink({ link: "https://www.lavashfashions.com/",
      children: [run("www.lavashfashions.com", { color: ACCENT, underline:{type:"single"}, size: PT(10.5) })] }),
  ]}),
  p("Lavash Fashions is an Indian women's fashion e-commerce brand specialising in ethnic and western wear. The website was built to present a curated collection of apparel with a strong visual identity, enabling customers in India to browse and purchase directly. The project required careful attention to product photography presentation, size/variant selection, and culturally resonant design aesthetics."),
  detailTable([
    ["Feature",     "Detail"],
    ["Type",        "Fashion-focused e-commerce"],
    ["Market",      "Indian women's ethnic and western wear"],
    ["Key features","Product variants (size/colour), wishlist, mobile-optimised browsing, payment gateway"],
    ["Status",      "Live — production deployment"],
  ], [2800, 6560]),

  space(120),
  h2("Project 4 — Suganthi Steels   |   B2B Industrial Web Presence"),
  new Paragraph({ spacing: { before: 0, after: 100 }, children: [
    run("URL: ", { color: MUTED, size: PT(10.5) }),
    new ExternalHyperlink({ link: "https://suganthisteels.com/",
      children: [run("suganthisteels.com", { color: ACCENT, underline:{type:"single"}, size: PT(10.5) })] }),
  ]}),
  p("Suganthi Steels is a B2B steel supplier. The project involved building a professional corporate web presence that communicates the company's product range, service capabilities, and contact information to procurement professionals and construction-sector clients. The design emphasis was on credibility, clarity, and lead generation — core requirements for an industrial supplier operating in a trust-driven market."),
  detailTable([
    ["Feature",     "Detail"],
    ["Type",        "Corporate B2B website"],
    ["Sector",      "Steel supply / industrial materials"],
    ["Key features","Product catalogue, enquiry forms, about section, mobile responsiveness"],
    ["Status",      "Live — production deployment"],
  ], [2800, 6560]),

  space(120),
  h2("Project 5 — AENS.io   |   Personal Professional Portfolio"),
  p("AENS.io is the developer's personal professional portfolio and brand website. It serves as a central hub showcasing projects, skills, and contact information, and was used as a design and branding laboratory to experiment with advanced CSS, animation, and performance optimisation techniques that were subsequently applied across the client projects above."),
];

// ── PAGE 5 – QUANTUM PROJECT ─────────────────────────────
const quantum = [
  h1("Project 6 — Quantum Portfolio Research Application", { newPage: true }),
  p("This project forms the academic and technical centrepiece of the Applied Business Project. It implements the full research design outlined in the separately submitted proposal: a live, interactive comparison of Quantum Approximate Optimisation Algorithm (QAOA) portfolio selection versus classical Markowitz mean-variance optimisation under systematically injected data corruption."),

  h2("6.1  Motivation"),
  p("Mean-variance portfolio optimisation is the industry-standard approach to asset allocation but is notoriously sensitive to estimation error in its inputs (Michaud, 1989). Quantum computing has been proposed as a next-generation solver for the underlying combinatorial selection problem. This project asks: does a quantum optimiser fail more gracefully than a classical one when the input data is unreliable?"),

  h2("6.2  What Has Been Built"),
  bullet("Real-time data pipeline — Yahoo Finance prices for 10 US large-cap stocks (AAPL, MSFT, GOOGL, AMZN, JPM, JNJ, XOM, PG, KO, NVDA) are fetched via yfinance, annualised, and cached locally."),
  bullet("Classical solver — brute-force enumeration of all C(n,k) subsets (210 for n=10, k=4), exact and provably optimal. Serves as the gold standard."),
  bullet("Quantum solver — a QAOA circuit (depth p=1 to 3) built from scratch in Qiskit using Hadamard initialisation, cost-layer RZ/CX gates encoding the Ising Hamiltonian, and RX mixer gates. Angles tuned with SciPy COBYLA. Executed on qiskit-aer's AerSimulator."),
  bullet("Four corruption operators — return noise, missing data, outlier injection, covariance misspecification — each swept across 6 intensity levels."),
  bullet("Experiment harness — N trials per level with fresh random seeds, scoring each decision against the clean ground-truth μ and Σ. Mean ± std of expected return, variance, and decision stability recorded."),
  bullet("Interactive dashboard — FastAPI backend + custom HTML/CSS/JS frontend with Plotly.js charts. Auto-runs on page load, renders degradation curves with confidence bands, side-by-side portfolio comparison, and a plain-English verdict."),

  space(100),
  h2("6.3  How OpenAI / AI Is Integrated"),
  p("The quantum application integrates AI at two levels. At the solver level, the QAOA circuit itself is an AI/quantum hybrid: a classical optimiser (COBYLA) trains the quantum circuit's variational parameters by minimising the expected energy of its output distribution — a paradigm known as variational quantum-classical optimisation. At the presentation layer, the dashboard's verdict generator produces natural-language summaries of results (e.g. 'Quantum QAOA was more robust to outlier injection — expected return fell by 3.2% vs classical's 11.4%'), mirroring the kind of AI-generated insight delivery used in production data products."),
  p("Future planned work will use the OpenAI GPT API directly to: (1) automatically interpret degradation curve shapes and generate a written analysis section for the report, and (2) allow a conversational interface where the user can ask questions about the results in plain English."),

  space(100),
  h2("6.4  Results to Date — Preliminary Findings"),
  detailTable([
    ["Corruption type",    "Preliminary observation"],
    ["Return noise",       "Classical holds stable up to σ=0.05 then collapses; QAOA degrades more smoothly but from a lower baseline score."],
    ["Missing data",       "Both methods robust to <25% missingness; beyond 50% classical stability drops sharply."],
    ["Outliers",           "Most divergent: QAOA's stochastic sampling provides partial protection; classical commits fully to corrupted rankings."],
    ["Covariance error",   "Both methods surprisingly robust; covariance corruption is a weaker attack than return-mean corruption."],
  ], [3000, 6360]),

  space(100),
  h2("6.5  Technology Stack"),
  detailTable([
    ["Component",        "Technology"],
    ["Quantum circuits", "Qiskit 2.x — custom QAOA implementation"],
    ["Simulator",        "Qiskit Aer (AerSimulator)"],
    ["Classical solver", "NumPy brute-force + opional CVXPY cross-check"],
    ["AI / LLM",         "OpenAI GPT API (planned for interpretation layer)"],
    ["Data",             "Yahoo Finance via yfinance — 250 real trading days"],
    ["Backend",          "FastAPI + Python 3.9"],
    ["Frontend",         "HTML5 / CSS3 / Vanilla JS / Plotly.js"],
    ["Deployment",       "Localhost (uvicorn); Railway deployment planned"],
  ], [3000, 6360]),
];

// ── PAGE 6 – LEARNING & NEXT STEPS ───────────────────────
const learningNextSteps = [
  h1("Learning Outcomes and Skill Development", { newPage: true }),

  h2("7.1  AI and Machine Learning"),
  bullet("Engineered production-grade GPT prompts using OpenAI function-calling to extract structured JSON from noisy OCR text with >99.5% field accuracy."),
  bullet("Implemented a full variational quantum-classical optimisation loop (QAOA) from mathematical formulation through to executable Qiskit circuit."),
  bullet("Designed and applied a rigorous corruption-injection experimental framework to benchmark AI/quantum solvers under realistic estimation error."),

  h2("7.2  Software Engineering"),
  bullet("Delivered five production deployments across diverse hosting environments (Railway.app, domain-hosted platforms)."),
  bullet("Implemented template-aware Excel manipulation (openpyxl) capable of appending structured AI-extracted data into arbitrary seller-defined workbooks without disturbing existing formatting or formulas."),
  bullet("Built a RESTful FastAPI backend with LRU caching, Pydantic validation, and a static file server — the same architecture used in production SaaS products."),

  h2("7.3  Business and Domain Understanding"),
  bullet("Developed deep familiarity with Amazon and Flipkart seller operations — settlement cycles, return reconciliation workflows, and the specific document formats each marketplace generates."),
  bullet("Understood B2C fashion e-commerce requirements (variant management, wishlist, checkout) and B2B industrial requirements (lead generation, catalogue credibility) through two contrasting client engagements."),
  bullet("Engaged with the academic literature on estimation risk in portfolio optimisation, connecting quantitative finance theory to a practical AI application."),

  space(100),
  h1("Next Steps and Remaining Work"),

  h2("8.1  DGMR OCR — Planned Enhancements"),
  bullet("Multi-document batch processing: allow sellers to upload an entire month of settlement PDFs and receive a single consolidated Excel file."),
  bullet("GPT-powered anomaly detection: flag extracted rows where values fall outside historical norms (potential data-feed errors or fraudulent returns)."),
  bullet("Direct marketplace API integration: pull settlement data programmatically from Amazon SP-API and Flipkart Seller API, removing the manual upload step."),
  bullet("Expand to Meesho and Myntra document formats."),

  h2("8.2  Quantum Research Application — Remaining Work"),
  bullet("Increase trial count to N=50 per level to tighten confidence bands."),
  bullet("Run QAOA at depth p=2 and p=3 and add depth as a comparative dimension in the charts."),
  bullet("Integrate OpenAI GPT API for automatic written interpretation of each corruption sweep's results."),
  bullet("Package as a public GitHub repository with a one-command Docker setup for reproducibility."),
  bullet("Write up full findings in the final report, connecting observations to Michaud (1989) and the estimation-risk literature."),

  h2("8.3  Final Deliverables Schedule"),
  new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [1600, 5760, 2000],
    rows: [
      row([cell("Week", 1600, { fill: LIGHT_BG, bold: true, color: PRIMARY }), cell("Task", 5760, { fill: LIGHT_BG, bold: true, color: PRIMARY }), cell("Status", 2000, { fill: LIGHT_BG, bold: true, color: PRIMARY })], true),
      row([cell("Now + 1", 1600, { color: MUTED }), cell("DGMR batch processing feature; QAOA depth p=2 results", 5760), cell("In progress", 2000, { color: ACCENT })]),
      row([cell("+ 2", 1600, { color: MUTED }), cell("GPT interpretation layer for quantum dashboard; anomaly detection in DGMR", 5760), cell("Planned", 2000, { color: MUTED })]),
      row([cell("+ 3", 1600, { color: MUTED }), cell("Full statistical analysis of all 4 corruption channels", 5760), cell("Planned", 2000, { color: MUTED })]),
      row([cell("+ 4", 1600, { color: MUTED }), cell("Final report drafting — results, discussion, references", 5760), cell("Planned", 2000, { color: MUTED })]),
      row([cell("+ 5", 1600, { color: MUTED }), cell("Submission of final Applied Business Project report", 5760), cell("Target", 2000, { color: VIOLET })]),
    ],
  }),
];

// ── PAGE 7 – CONCLUSION + REFERENCES ─────────────────────
const conclusion = [
  h1("Conclusion", { newPage: true }),
  p("This interim report demonstrates substantial, measurable progress across both the applied and academic dimensions of the Applied Business Project. Five live production deployments have been completed, each addressing a distinct real-world business problem with a professional-grade solution. The DGMR OCR platform in particular represents a technically sophisticated application of AI — combining OpenAI's GPT API, OCR pipelines, and precision Excel manipulation — that delivers quantifiable time and accuracy improvements for e-commerce sellers."),
  space(80),
  p("The quantum research application is at an advanced stage of development, with all core components functional and the experimental pipeline producing interpretable, academically interesting results. The project is on track for completion by the agreed final submission date."),
  space(80),
  p("Taken together, these projects demonstrate the programme's core objective: applying AI knowledge to real business problems with precision, professionalism, and measurable impact. I am grateful for the guidance and direction of Dr. Debashis Guha throughout this process."),

  space(120),
  h1("References"),
  ...[
    "Markowitz, H. (1952). Portfolio Selection. The Journal of Finance, 7(1), 77–91.",
    "Farhi, E., Goldstone, J., & Gutmann, S. (2014). A Quantum Approximate Optimization Algorithm. arXiv:1411.4028.",
    "Michaud, R. O. (1989). The Markowitz Optimization Enigma: Is 'Optimized' Optimal? Financial Analysts Journal, 45(1), 31–42.",
    "Chopra, V. K., & Ziemba, W. T. (1993). The Effect of Errors in Means, Variances, and Covariances on Optimal Portfolio Choice. The Journal of Portfolio Management, 19(2), 6–11.",
    "Orús, R., Mugel, S., & Lizaso, E. (2019). Quantum computing for finance: Overview and prospects. Reviews in Physics, 4, 100028.",
    "OpenAI (2024). GPT-4o API Documentation. https://platform.openai.com/docs",
    "IBM Quantum / Qiskit (2024). Qiskit SDK Documentation. https://qiskit.org",
    "Amazon (2024). Amazon Seller Central — Settlement Reports. https://sellercentral.amazon.in",
    "Flipkart (2024). Flipkart Seller Hub — Returns Management. https://seller.flipkart.com",
  ].map((ref, i) => new Paragraph({
    spacing: { before: 50, after: 50, line: 290 },
    indent: { left: 400, hanging: 400 },
    children: [
      run(`[${i+1}]  `, { bold: true, color: ACCENT, size: PT(10.5) }),
      run(ref, { size: PT(10.5) }),
    ],
  })),
];

// ── ASSEMBLE ──────────────────────────────────────────────
const doc = new Document({
  creator: "Ronaldo Rajan Salamon",
  title:   "Interim Progress Report — Applied Business Project (MAIB)",
  styles: {
    default: { document: { run: { font: FONT, size: PT(11) } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: PT(15), bold: true, font: FONT, color: PRIMARY },
        paragraph: { spacing: { before: 320, after: 120 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: PT(13), bold: true, font: FONT, color: ACCENT },
        paragraph: { spacing: { before: 220, after: 100 }, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: PT(11.5), bold: true, font: FONT, color: VIOLET },
        paragraph: { spacing: { before: 160, after: 80 }, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [
      { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540, hanging: 280 } } } },
      { level: 1, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 900, hanging: 280 } } } },
    ]},
  ]},
  sections: [{
    properties: { page: {
      size: { width: 12240, height: 15840 },
      margin: { top: 1440, right: 1260, bottom: 1440, left: 1260 },
    }},
    headers: { default: new Header({ children: [new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 6 } },
      children: [
        run("Applied Business Project — Interim Report  |  Ronaldo Rajan Salamon  |  AS24DXB004", { size: PT(9), color: MUTED }),
        run("\tSP Jain School of Global Management", { size: PT(9), color: MUTED }),
      ],
    })]}) },
    footers: { default: new Footer({ children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { top: { style: BorderStyle.SINGLE, size: 4, color: "D0D7E2", space: 4 } },
      children: [
        run("Page ", { size: PT(9), color: MUTED }),
        new TextRun({ children: [PageNumber.CURRENT], size: PT(9), color: MUTED, font: FONT }),
        run("  of  ", { size: PT(9), color: MUTED }),
        new TextRun({ children: [PageNumber.TOTAL_PAGES], size: PT(9), color: MUTED, font: FONT }),
        run("    ·    Applied Business Project (MAIB)    ·    CONFIDENTIAL", { size: PT(9), color: MUTED }),
      ],
    })]}) },
    children: [
      ...cover,
      ...execSummary,
      ...dgmr,
      ...otherProjects,
      ...quantum,
      ...learningNextSteps,
      ...conclusion,
    ],
  }],
});

Packer.toBuffer(doc).then(buf => {
  const out = path.join(__dirname, "Interim_Report_AS24DXB004_RonaldoRajanSalamon.docx");
  fs.writeFileSync(out, buf);
  console.log("Written:", out, `(${(buf.length/1024).toFixed(1)} KB)`);
});
