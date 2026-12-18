"use strict";
const $ = (s) => document.querySelector(s),
  panel = $("#panel"),
  canvas = $("#canvas"),
  ctx = canvas.getContext("2d");
const names = {
  base: "No construction",
  A: "Utica bus rapid transit",
  B: "Subway to Kings Plaza",
  C: "Church Ave rail + BRT",
  I: "Interborough Express",
  AI: "Utica BRT + IBX",
  BI: "Full subway + IBX",
  CI: "Church Ave + BRT + IBX",
};
const groups = {
  pop: "All residents",
  white: "White",
  black: "Black",
  asian: "Asian",
  latino: "Hispanic or Latino",
  poor: "Below poverty",
  above: "At or above poverty",
  carless: "No vehicle",
  withcar: "Has a vehicle",
  near: "Within 800 m of rail",
  far: "Beyond 800 m",
  under: "Lowest-access fifth",
  pop0: "Under $50k",
  pop50000: "$50k to $99,999",
  pop100000: "$100k or more",
};
const priorities = {
  jobs_per_resident: "Average gain",
  poor: "Below poverty",
  closure: "Narrow the gap",
  low_access: "Lowest access",
};
const nta = Object.fromEntries(DB.ntas.map((r) => [r.id, r])),
  fmt = (x) => Math.round(x).toLocaleString("en-US"),
  pct = (x) => (x == null ? "—" : (100 * x).toFixed(1) + "%"),
  plus = (x) => `${x >= 0 ? "+" : ""}${fmt(x)}`,
  money = (x) =>
    x >= 1000 ? "$" + Number((x / 1000).toFixed(2)) + "B" : "$" + x + "M";
const ordered = DB.ntas.slice().sort((a, b) => a.name.localeCompare(b.name));
let compare = "BK1703",
  view = "atlas",
  t = 45,
  id = "BK1801",
  tract = null,
  project = "B",
  slow = false,
  budget = 7000,
  plan = "AI",
  goal = "jobs_per_resident",
  mode = "access",
  network = true;
const active = () =>
  view === "budget"
    ? plan
    : ["projects", "utica", "profile"].includes(view)
      ? project
      : "base";
const key = () =>
  active() + ((view === "projects" || view === "utica") && slow ? "slow" : "");
const local = () => nta[id],
  value = (n, k = "base") => n[k + "_" + t],
  gain = (n, k = key()) => value(n, k) - value(n);
const option = (k = key()) =>
  DB.options.find((o) => o.scenario === k && o.minutes === t);
const mean = (group = "pop", k = "base") =>
  DB.findings.find(
    (f) => f.group === group && f.minutes === t && f.scenario === k,
  ).mean;
const sortedPlans = () =>
  DB.options
    .filter(
      (o) =>
        o.minutes === t && o.scenario in names && (o.cost_m || 0) <= budget && (goal !== "closure" || (o.black >= 0 && o.white >= 0)),
    )
    .sort((a, b) => b[goal] - a[goal] || (a.cost_m || 0) - (b.cost_m || 0));
const tag = (x) => `<div class="tag">${x}</div>`,
  row = (x, y) => `<div class="row"><span>${x}</span><b>${y}</b></div>`,
  action = (x, url) =>
    `<a class="action" href="#${url}">${x}<span>→</span></a>`;
function seg(k, labels, sel) {
  return `<div class="seg">${Object.entries(labels)
    .map(
      ([i, f]) =>
        `<button data-${k}="${i}" aria-pressed="${i == sel}" class="${i == sel ? "active" : ""}">${f}</button>`,
    )
    .join("")}</div>`;
}
const threshold = () =>
  `<div class="tiny">Travel time</div>` +
  seg("time", { 30: "30 min", 45: "45 min", 60: "60 min" }, t);
const bars = (items, max = Math.max(...items.map((v) => v[1]))) =>
  items
    .map(
      ([label, v, alt]) =>
        `<div class="between bartext"><span>${label}</span><strong>${fmt(v)}</strong></div><div class="bar ${alt ? "alt" : ""}"><div style="width:${Math.max(0, (v / Math.max(1, max)) * 100)}%"></div></div>`,
    )
    .join("");
const selector = (choices, selected, field) =>
  `<select aria-label="${field}" data-field="${field}">${Object.entries(choices)
    .map(
      ([k, name]) =>
        `<option value="${k}" ${selected === k ? "selected" : ""}>${name}</option>`,
    )
    .join("")}</select>`;
const neighborhood = () =>
  selector(
    Object.fromEntries(ordered.map((n) => [n.id, n.name + " · " + n.borough])),
    id,
    "Neighborhood",
  );
const stats = (n) =>
  row("Residents", fmt(n.pop)) +
  row("Black, non-Hispanic", pct(n.black)) +
  row("Below poverty", pct(n.poverty)) +
  row("Households without a vehicle", pct(n.carless)) +
  row("Within 800 m of rail", pct(n.near));
function mapType() {
  return seg(
    "mode",
    { access: "Before", after: "After", delta: "Jobs gained" },
    mode,
  );
}
function atlas() {
  const n = local(),
    a = value(n),
    city = mean(),
    ratio = a / city;
  return (
    tag("New York City  /  Access atlas") +
    `<h1>Who benefits from the next subway expansion?</h1>
 <p>How many jobs can you reach by transit? Explore the five boroughs on a weekday morning.</p>` +
    threshold() +
    `<hr><div class="between"><div class="tiny">${n.borough}</div><a class="small" href="#profile">Local profile ↗</a></div>
 <div class="area">${n.name}</div>
 <div class="big">${fmt(a)}</div>
 <p class="small">jobs within ${t} minutes · <b class="accent">${pct(Math.abs(ratio - 1))} ${ratio > 1 ? "above" : "below"} NYC</b></p>` +
    bars([
      ["Neighborhood", a],
      ["City average", city, true],
    ]) +
    action("Explore proposed routes", "projects") +
    comparePlaces() +
    `<details ${tract !== null ? "open" : ""}><summary>${tract === null ? "Choose a neighborhood" : "Tract " + DB.tracts[tract].geoid}</summary>${neighborhood()}${tract === null ? "" : tractDetails()}</details>`
  );
}
function tractDetails() {
  let u = DB.tracts[tract];
  return (
    row("Tract jobs in reach", fmt(value(u))) +
    row(
      "Median household income",
      u.income ? "$" + fmt(u.income) : "Unavailable",
    ) +
    row("Nearest rail station", fmt(u.distance_m) + " m") +
    `<small>${u.station} · Straight-line distance. ${!u.linked ? "No stop within the modeled walk limit." : ""}</small>`
  );
}
function comparePlaces() {
  const n = local(),
    other = nta[compare];
  return (
    "<details><summary>Compare neighborhoods</summary>" +
    selector(
      Object.fromEntries(
        ordered.map((n) => [n.id, n.name + " · " + n.borough]),
      ),
      compare,
      "Compare with",
    ) +
    bars([
      [n.name, value(n)],
      [other.name, value(other), true],
    ]) +
    "<small>Mean jobs within " +
    t +
    " minutes per resident.</small></details>"
  );
}
function disparities() {
  const gap = 1 - mean("black") / mean("white");
  const chart = (list) =>
    bars(list.map((k) => [groups[k], mean(k), k !== "black" && k !== "poor"]));
  return (
    tag("Disparities  /  Citywide") +
    `<h2>Whose jobs are in reach?</h2>` +
    threshold() +
    `<div class="big accent">${pct(gap)}</div><p>fewer reachable jobs for Black residents on average than for white residents.</p>` +
    chart(["white", "asian", "latino", "black"]) +
    `<small>Black, white and Asian are non-Hispanic, single-race groups. Hispanic or Latino includes any race. All residents in a tract share one access estimate.</small>
 <h3>Poverty status</h3>` +
    chart(["above", "poor"]) +
    `<h3>Tract median household income</h3>` +
    chart(["pop0", "pop50000", "pop100000"]) +
    `<p class="small">These are residents of places in each income band. Individual earnings are unknown.</p><h3>Vehicle availability · households</h3>` +
    chart(["carless", "withcar"]) +
    `<h3>Distance to subway or SIR</h3>` +
    chart(["near", "far"]) +
    `<p class="small">Straight-line distance from the tract origin. Removing buses from the network reduces the city average by ${fmt(mean() - mean("pop", "railonly"))} jobs.</p>
 <details><summary>What changes after adjustment?</summary>At 45 minutes, a ten percentage point higher Black population share is associated with ${fmt(-DB.models[1].jobs_per_10pp)} fewer reachable jobs after accounting for tract income, poverty and car ownership. Adding density, borough and station distance gives ${fmt(-DB.models[2].jobs_per_10pp)} fewer. Nearby residuals remain correlated. These are neighborhood associations. They cannot identify discrimination or individual outcomes.</details>` +
    action("Compare investments", "budget")
  );
}
function choices(keys, sel, attr) {
  return keys
    .map(
      (k) =>
        `<button class="pick ${sel === k ? "active" : ""}" data-${attr}="${k}" aria-pressed="${sel === k}"><i class="mark ${k}">${k}</i>${names[k]}<span>${money(DB.projects[k].cost)}</span></button>`,
    )
    .join("");
}
function projects() {
  const n = local(),
    p = DB.projects[project],
    o = option();
  const desc = {
    A: "16 stops between Woodhull Hospital and Kings Plaza. Added buses run every five minutes at 21 km/h.",
    B: "Seven new stops south of Crown Heights. The model extends terminal 4 trains along Utica Avenue at 36 km/h.",
    C: "Two new rail stops to Church Avenue plus the full rapid bus corridor, routed together.",
    I: "18 light-rail stops between Brooklyn Army Terminal and Roosevelt Avenue. Five-minute service and a 32-minute end-to-end trip.",
  };
  return (
    tag("Network scenarios") +
    `<h2>Redraw the commute</h2>` +
    choices(["A", "B", "C", "I"], project, "project") +
    `<div class="small">MTA study construction costs · 2027 dollars</div><h3>${project === "I" ? "Brooklyn to Queens" : "Utica Avenue"} · ${slow ? "slower test" : "central test"}</h3>
 <p class="small">${slow ? { A: "Bus every eight minutes, 16 km/h.", B: "Every other terminal train at 28 km/h.", C: "Every other train at 28 km/h and buses every eight minutes at 16 km/h.", I: "Eight-minute headway, 40 minutes end to end." }[project] : desc[project]} Independent service model.</p>` +
    mapType() +
    `<div class="area">${n.name}</div><div class="big">${plus(gain(n))}</div><p class="small">reachable jobs per resident in ${t} minutes</p>` +
    bars([
      ["Before", value(n), true],
      ["After", value(n, key())],
    ]) +
    threshold() +
    seg(
      "speed",
      { central: "Central test", slow: "Slower service" },
      slow ? "slow" : "central",
    ) +
    `<h3>Gains across NYC</h3>` +
    bars([
      ["All residents", o.jobs_per_resident, true],
      ["Black residents", o.black],
      ["White residents", o.white, true],
      ["Below poverty", o.poor],
    ]) +
    `<details><summary>Station list & official comparison</summary>${routesText(project)}<p>MTA’s separate 2045 study projects ${fmt(p.riders)} daily riders and ${p.saved} minutes saved per trip. Its service plan differs from this experiment.</p></details>` +
    action("Allocate a budget", "budget")
  );
}
function routesText(k) {
  return [
    ["brt", /[AC]/.test(k), "Bus rapid transit"],
    ["rail", /[BC]/.test(k), "Subway"],
    ["ibx", k.includes("I"), "Light rail"],
  ]
    .map(([m, on, title]) =>
      on
        ? `<p><b>${title}</b><br>${DB.stops[m]
            .slice(0, m === "rail" && k.includes("C") ? 3 : undefined)
            .map((r) => r[2])
            .join(" → ")}</p>`
        : "",
    )
    .join("");
}
function lab() {
  const choices = sortedPlans(),
    best = choices[0];
  if (!choices.some((o) => o.scenario === plan)) plan = best.scenario;
  const o = option(),
    winner = best.scenario;
  return (
    tag("Budget lab  /  2027 dollars") +
    `<h2>Where would you invest?</h2>
 <div class="between"><b>Construction budget</b><b id="money">${money(budget)}</b></div>
 <input type="range" min="0" max="22000" step="10" aria-label="Construction budget in millions" value="${budget}" id="range">
 <div class="tiny">Maximize</div>` +
    selector(priorities, goal, "Objective") +
    `<p class="small">${{ closure: "Reduce the absolute white–Black mean gap without lowering access.", poor: "Gain per person below poverty.", jobs_per_resident: "Gain per resident, counting everyone equally.", low_access: "Gain per resident in the bottom fifth of baseline 45-minute access." }[goal]}</p>
 <div class="note"><b>Highest score · ${names[winner]}</b><br>${fmt(best[goal])} jobs · ${money(best.cost_m || 0)} construction</div>
 <div class="tiny">Your choice · ${choices.length} feasible plans</div>` +
    selector(
      Object.fromEntries(
        choices.map((a) => [
          a.scenario,
          names[a.scenario] + " · " + money(a.cost_m || 0),
        ]),
      ),
      plan,
      "Plan",
    ) +
    `<div class="between tiny"><span>${t} min · jobs</span><span>Yours &nbsp; / &nbsp; Highest</span></div>` +
    Object.entries(priorities)
      .map(([k, label]) => row(label, `${fmt(o[k])}  /  ${fmt(best[k])}`))
      .join("") +
    `<button class="action" data-plan="${winner}">Use highest-scoring plan <span>↗</span></button>` +
    threshold() +
    `<p class="small">All seven build options were routed separately. Choose at most one Utica plan, with or without IBX. Cost caps use MTA comparison figures as proxies. Fleet, operations, capacity and delivery dates are outside this exercise.</p>`
  );
}

function utica() {
  const n = local(),
    p = DB.projects[project];
  return (
    tag("Case study  /  Brooklyn") +
    `<h2>Three futures for Utica Avenue</h2>
 <p>The bus runs north to Woodhull. Full rail reaches Kings Plaza. The hybrid pairs a shorter extension with the entire bus route.</p>` +
    choices(["A", "B", "C"], project, "project") +
    `<h3>${n.name} · ${t} minutes</h3>` +
    bars([
      ["Rapid bus", gain(n, "A")],
      ["Full subway", gain(n, "B")],
      ["Hybrid", gain(n, "C")],
    ]) +
    `<p class="small">Additional jobs in reach per resident. Select a place on the map to compare these routes.</p>` +
    threshold() +
    `<h3>${names[project]}</h3>` +
    row("Central gain", plus(gain(n, project))) +
    row("Slower test", plus(gain(n, project + "slow"))) +
    row(
      "NYC gain per $1B",
      fmt(option(project).jobs_per_resident_per_billion),
    ) +
    `<details><summary>Example trip to Atlantic Avenue</summary>At 8 a.m. from the representative point in Flatlands tract 36047065000, the earliest modeled arrival at Atlantic Av–Barclays Ctr (2345 platform group) takes 36½ minutes in the baseline and ${project === "B" ? "31" : "36½"} minutes under this option. This includes access and waiting, ending at the station.</details>
 <h3>What the MTA estimated</h3>` +
    row("2045 daily riders", fmt(p.riders)) +
    row("Minutes saved per trip", p.saved) +
    row("Annual operations", money(p.operations / 1e6)) +
    `<p class="small">MTA results include wider service changes. The independent test preserves current buses and uses existing 4 train slots. Gains depend on where a rider starts and the commute limit.</p>` +
    routesText(project) +
    action("Print a neighborhood profile", "profile")
  );
}
const links = `<h3>Participate locally</h3>
<p><a href="https://www.nyc.gov/site/communityboards/about/brooklyn-boards.page">Brooklyn community board directory ↗</a><br><a href="https://communityprofiles.planning.nyc.gov/">Find your community district ↗</a><br><a href="https://ibx.mta.info/get-involved/">IBX meetings and updates ↗</a><br><a href="https://www.mta.info/transparency/board-and-committee-meetings">MTA board meetings ↗</a><br><a href="https://www.ridersny.org/">Riders Alliance ↗</a><br><a href="https://access.nyc.gov/programs/fair-fares/">Check Fair Fares eligibility ↗</a></p>`;
function profile() {
  const n = local();
  return (
    tag("Local profile  /  " + n.borough) +
    `<h2>${n.name}</h2>` +
    neighborhood() +
    threshold() +
    bars([
      ["Neighborhood", value(n)],
      ["NYC", mean(), true],
    ]) +
    stats(n) +
    `<h3>Potential gains per resident</h3>` +
    ["A", "B", "C", "I"].map((k) => row(names[k], plus(gain(n, k)))).join("") +
    selector(
      Object.fromEntries(["A", "B", "C", "I"].map((k) => [k, names[k]])),
      project,
      "Profile route",
    ) +
    `<button class="action" id="printer">Print or save profile <span>↓</span></button>
 <a href="nta2020.csv" download>Download all neighborhoods (CSV)</a>` +
    links +
    `<p class="small">Neighborhood tabulation areas can cross community board boundaries. Check your address before contacting a board. No agency or community endorsement is implied.</p>`
  );
}
function methods() {
  return (
    tag("Research notes") +
    `<h2>How the numbers work</h2>
 <p>Each tract gets a count of existing jobs reachable on foot and by scheduled transit. The count averages five departures on Wednesday, December 9, 2026, every 15 minutes from 7:30 to 8:30 a.m.</p>
 <h3>The 8:45 shift</h3><p>Maya and Leo start about 12.2 km from Fulton Street in a straight line. Maya leaves from a census tract in Flatlands, a neighborhood that is about 62% Black. Leo leaves from a tract in Gravesend (East)–Homecrest, a neighborhood that is about 66% white. Their trips illustrate differences in routes and transfers. The characters and their employment are fictional.</p>
 <p>The Brooklyn comparison counts residents whose modeled tract origin can reach the Fulton Street 4/5 platform after an 8 AM departure. Group counts use the Black and white non-Hispanic single-race populations from the 2019–23 American Community Survey. The deadline comparisons use scheduled connections. Maya’s missed-train branch changes her trip only.</p>
 <h3>1 · From home to work</h3><p>One populated block near each tract’s population center represents its residents. We route to 25,445 job blocks in the five boroughs. Jobs outside NYC, commuter trains, ferries and PATH are excluded.</p>
 <p>Walks follow an OpenStreetMap network at 1.25 m/s for up to 1,200 m each way. Transfers allow 450 m. Rail entry takes another 90 seconds and exit 60. The timetable determines waits. Eight origins have no linked stop. Direct walks still count.</p>
 <h3>2 · Who benefits?</h3><p>Group means weight each tract by its estimated count of residents in that group. Vehicle comparisons use households. The ACS is a survey. Small-area estimates can be noisy, and within-tract differences are hidden. No causal interpretation follows from these differences.</p>
 <h3>3 · Proposed service</h3><p>Utica alternatives follow MTA comparison maps. Added service keeps today’s routes, including B46. Through-running extends terminal 4 trips instead of implementing MTA’s proposed 5 and 8 service. IBX uses the project map, 32 minutes and five-minute intervals. All results are independent scenarios.</p>
 <p>Budgets use construction estimates in 2027 dollars from one study. The newer IBX alignment and altered operations make these rough cost proxies. See the slower tests for sensitivity.</p>
 <h3>Time to an opportunity target</h3><p>The editorial curves rerun the baseline at five-minute intervals from 20 through 60 minutes. A crossing is the first tested threshold where the population-weighted average reaches the target. Differences between group curves describe aggregate access, and exact crossing times within each interval are unknown.</p>
 <h3>4 · What’s missing?</h3><p>These are existing jobs within reach. Hiring, wages, fare barriers, disability access, crowding, delays and housing displacement can change who actually benefits. Homes and workplaces stay fixed.</p>
 <h3>Sources and downloads</h3>
 <p><a href="https://www.mta.info/developers">MTA schedules</a> · <a href="https://data.ny.gov/d/q43a-ygsk">MTA evaluation</a> · <a href="https://future.mta.info/documents/20-YearNeedsAssessment_ComparativeEvaluation.pdf#page=34">Utica plans</a> · <a href="https://ibx.mta.info/about/">IBX</a><br>
 <a href="https://lehd.ces.census.gov/data/">LODES 8 WAC 2023</a> · <a href="https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/">ACS 2019–23</a> · <a href="https://data.cityofnewyork.us/d/63ge-mke6">NYC Planning tracts</a> · <a href="https://www.openstreetmap.org/copyright">OSM contributors</a><br>
 <a href="https://www.nyc.gov/assets/climate/downloads/pdfs/EJNYC_Report.pdf#page=61">EJNYC, p. 59</a> · <a href="https://dashboard.transitcenter.org/data">TransitCenter</a><br><a href="opportunity.csv" download>Measured time curves ↓ CSV</a> · <a href="operating-sensitivity.csv" download>Slower service scenarios ↓ CSV</a></p>
 ${["findings", "alternatives", "nta2020", "tracts"].map((k, i) => `<a href="${k}.csv" download>${["Group means", "Scenario comparison", "Neighborhoods", "Tracts and margins of error"][i]} ↓ CSV</a><br>`).join("")}`
  );
}
function render(top = false) {
  let scroll = top ? 0 : panel.scrollTop;
  document.body.dataset.view = view;
  document
    .querySelectorAll("header a")
    .forEach((a) => a.classList.toggle("on", a.hash === "#" + view));
  panel.innerHTML =
    {
      atlas,
      gaps: disparities,
      projects,
      budget: lab,
      utica,
      profile,
      methods,
    }[view]() +
    `<p class="foot">Independent research prototype · Scheduled service<br>ACS 2019–23 · LODES 2023 · MTA December 2026<br><a href="#methods">Methods & data downloads</a></p>`;
  const trail={
    atlas:["Who has fewer options?","gaps"],
    gaps:["Bring the gap to Utica Avenue","reform"],
    projects:["Follow Maya’s route","utica"],
    utica:["What can the city afford?","budget"],
    budget:["See the local impact","profile"],
    profile:["Try the commute again","riders"],
    methods:["Back to the street model","reform"]
  }[view];
  if(trail){
    const next=document.createElement("a");
    next.className="researchNext";
    next.href="#"+trail[1];
    next.textContent=trail[0]+" →";
    panel.querySelector("h1,h2").after(next);
  }
  panel.scrollTop = scroll;
  draw();
}
const palettes = [
  [
    "#fff1c7",
    "#ffd588",
    "#ffab58",
    "#f4773e",
    "#dc4536",
    "#ad2946",
    "#711c46",
    "#371937",
  ],
  [
    "#e6e5dc",
    "#c7e2dc",
    "#92d0c1",
    "#53b5a8",
    "#278f91",
    "#0c6978",
    "#154469",
    "#152348",
  ],
];
const cuts = [
  [50000, 150000, 300000, 600000, 1000000, 1800000, 2500000],
  [1, 1000, 5000, 15000, 40000, 100000, 200000],
];
function path(rings) {
  const p = new Path2D();
  for (const ring of rings) {
    ring.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  }
  return p;
}
const shapes = DB.areas.map(path),
  contextLand = path(DB.around),
  outlines = Object.fromEntries(
    Object.entries(DB.boundary).map(([k, v]) => [k, path(v)]),
  );
function line(pts, p = new Path2D()) {
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  return p;
}
const rails = DB.lines.reduce((p, pts) => line(pts, p), new Path2D());
let cx,
  cy,
  scale,
  w,
  h,
  px,
  drag = null;
const screen = (x, y) => [(x - cx) * scale + w / 2, (cy - y) * scale + h / 2];
function fit(x, y, width, height) {
  cx = x;
  cy = y;
  scale = Math.min(w / width, h / height);
}
function home(all = false) {
  if (all) fit(586400, 4506500, 51800, 53500);
  else if (["utica", "projects", "budget"].includes(view)) {
    if (active() === "base") fit(587000, 4506500, 48000, 50000);
    else if (active().includes("I")) fit(590000, 4503500, 18500, 20500);
    else if (active() === "B") fit(590350, 4499100, 10600, 12400);
    else fit(590250, 4501200, 12300, 15100);
  } else if (view === "profile") fit(local().x, local().y, 9000, 9000);
  else fit(587000, 4506500, 48000, 49300);
}
function resize() {
  const r = canvas.getBoundingClientRect();
  w = r.width;
  h = r.height;
  px = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * px;
  canvas.height = h * px;
  home();
  draw();
}
function label(txt, x, y, size, fill = "#27313c", bg = "#fffdfa") {
  ctx.font = "700 " + size + "px DM, Arial";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = bg;
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(txt, x, y);
}
const subwayColor = "#252334";
function draw() {
  if (!w || !h) return;
  const k = key(),
    isGain = mode === "delta" && k !== "base",
    pal = palettes[+isGain],
    bounds = cuts[+isGain];
  const mapKey = mode === "after" ? k : "base";
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.fillStyle = "#a3c9d9";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, -scale);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = "#f5dfbc";
  ctx.fill(contextLand);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  shapes.forEach((p, i) => {
    let r = DB.tracts[i],
      v = isGain ? gain(r) : value(r, mapKey);
    ctx.fillStyle = r.pop
      ? pal[bounds.filter((b) => v >= b).length]
      : "#d9c9a5";
    ctx.fill(p);
    ctx.lineWidth = Math.min(1.1, 0.24 + scale * 10) / scale;
    ctx.strokeStyle = "#fffdf7b8";
    ctx.stroke(p);
  });
  function stroke(path, color, width) {
    ctx.lineWidth = width / scale;
    ctx.strokeStyle = color;
    ctx.stroke(path);
  }
  if (network) {
    stroke(rails, "#fffdf6b8", scale > 0.035 ? 3.7 : 2.25);
    stroke(rails, subwayColor, scale > 0.035 ? 1.7 : 1);
    let p = new Path2D(),
      rad = (scale > 0.04 ? 2.7 : 1.45) / scale;
    for (const [x, y] of DB.stops.subway) {
      p.moveTo(x + rad, y);
      p.arc(x, y, rad, 0, Math.PI * 2);
    }
    ctx.fillStyle = "#fffdf5";
    ctx.fill(p);
    stroke(p, subwayColor, scale > 0.04 ? 1.2 : 0.75);
  }
  const selected = ["atlas", "profile", "utica", "projects"].includes(view);
  if (selected) {
    stroke(outlines[id], "#fff", 4.2);
    stroke(outlines[id], "#202739", 2.1);
  }
  const proposed = [];
  function route(m, c, title, points) {
    let stops = DB.stops[m].slice(
      0,
      m === "rail" && k.includes("C") ? 3 : undefined,
    );
    let p = line(points || stops);
    stroke(p, "#ffffff", 7);
    if (m === "brt") ctx.setLineDash([7 / scale, 3 / scale]);
    stroke(p, c, 4.5);
    ctx.setLineDash([]);
    for (let [x, y] of stops) {
      ctx.beginPath();
      ctx.arc(x, y, 4 / scale, 0, 7);
      ctx.fillStyle = "white";
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.4 / scale;
      ctx.stroke();
    }
    proposed.push([m, c, title, stops]);
  }
  if (mode !== "access") {
    if (/[AC]/.test(k)) route("brt", "#cf321c", "Rapid bus");
    if (/[BC]/.test(k)) route("rail", "#6440bc", "Subway extension");
    if (k.includes("I")) route("ibx", "#1956c0", "IBX", DB.ibx);
  }
  ctx.restore();
  const small = w < 560;
  if (scale < 0.032) {
    for (const [txt, x, y] of [
      ["M A N H A T T A N", 586230, 4514310],
      ["T H E  B R O N X", 597030, 4522520],
      ["Q U E E N S", 601000, 4509250],
      ["B R O O K L Y N", 584800, 4498960],
      ["S T A T E N  I S L A N D", 572800, 4492050],
      ["N E W  J E R S E Y", 573400, 4510000],
    ]) {
      const [a, b] = screen(x, y);
      if (a > 25 && a < w - 25 && b > 67 && b < h - 22)
        label(txt, a, b, small ? 8 : 11, "#252434", "#fffef7ed");
    }
    for (const [txt, x, y] of [
      ["Upper Bay", 580100, 4499900],
      ["Jamaica Bay", 597500, 4494250],
      ["Long Island Sound", 608500, 4520750],
      ["Atlantic Ocean", 593700, 4485800],
    ]) {
      ctx.font = "italic " + (small ? 11 : 15) + "px Georgia";
      ctx.fillStyle = "#647f91";
      ctx.fillText(txt, ...screen(x, y));
    }
  } else {
    const placed = [];
    for (const n of [...ordered].sort((a, b) => b.pop - a.pop)) {
      let [x, y] = screen(n.x, n.y);
      if (
        n.id === id ||
        x < 45 ||
        y < 75 ||
        x > w - 55 ||
        y > h - 55 ||
        (x < 326 && y > h - 160) ||
        placed.some(
          ([a, b]) => Math.abs(x - a) < 134 && Math.abs(y - b) < 48,
        ) ||
        proposed.some((r) =>
          r[3].some(
            ([u, v]) =>
              Math.hypot(x - screen(u, v)[0], y - screen(u, v)[1]) < 85,
          ),
        )
      )
        continue;
      if (n.pop > 8000) {
        label(n.name.split("-")[0], x, y, 11);
        placed.push([x, y]);
      }
    }
  }
  if (scale > 0.022)
    for (const [m, c, title, st] of proposed) {
      for (let i = 0; i < st.length; i++) {
        if (i !== st.length - 1 && i !== 0 && i % (scale < 0.043 ? 4 : 1))
          continue;
        if (m === "brt" && k.includes("C") && [6, 8].includes(i)) continue;
        let [x, y] = screen(...st[i]);
        ctx.textAlign = "left";
        let txt = st[i][2];
        ctx.font = "700 11px DM";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#fff";
        ctx.strokeText(txt, x + 9, y + 4);
        ctx.fillStyle = c;
        ctx.fillText(txt, x + 9, y + 4);
      }
    }
  const n = local(),
    [a, b] = screen(n.x, n.y),
    bubble = $("#bubble");
  bubble.hidden =
    !selected ||
    a < 65 ||
    b < 106 ||
    a > w - 65 ||
    b > h - 28 ||
    (view !== "atlas" && view !== "profile");
  if (!bubble.hidden) {
    ctx.beginPath();
    ctx.arc(a, b, 6, 0, 7);
    ctx.fillStyle = "#141b29";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
    bubble.style.left = a + "px";
    bubble.style.top = b + "px";
    bubble.innerHTML = `<b>${n.name}</b>${isGain ? plus(gain(n)) : fmt(value(n, mapKey))} jobs`;
  }
  $("#legend").innerHTML =
    `${isGain ? "Additional jobs" : "Reachable jobs"} · ${t} min<div class="scale">${pal.map((c) => `<i style="background:${c}"></i>`).join("")}</div><div class="between">${(isGain ? ["0", "1k", "15k", "100k", "200k+"] : ["0", "150k", "600k", "1.8m", "2.5m+"]).map((x) => `<span>${x}</span>`).join("")}</div>` +
    (proposed.length
      ? `<div class="network">${proposed.map(([m, c, name]) => `<span><i style="color:${c}"></i>${name}</span>`).join("")}</div>`
      : "");
}

function navigate() {
  view = location.hash.slice(1);
  if (
    ![
      "atlas",
      "projects",
      "budget",
      "profile",
      "utica",
      "methods",
      "gaps",
    ].includes(view)
  )
    {document.body.dataset.screen="story";return;}
  document.body.dataset.screen="research";
  if(view==="utica"&&project==="I")project="B";
  if (view === "projects" && project === "I" && id === "BK1801") id = "BK1703";
  mode = ["atlas", "gaps", "methods"].includes(view) ? "access" : "delta";
  slow = false;
  render(true);
  resize();
  window.scrollTo(0, 0);
  $("nav a.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function selectArea(i, index = null, zoom = false) {
  id = i;
  tract = index;
  if (zoom || view === "profile") fit(local().x, local().y, 11000, 11000);
  if (!["atlas", "projects", "utica", "profile"].includes(view)) {
    if (view === "budget" && plan !== "base") project = plan[0];
    view = "profile";
    location.hash = "profile";
  }
  render(true);
}
panel.onclick = (e) => {
  let el = e.target.closest("button");
  if (!el) return;
  let d = el.dataset;
  if (d.time) t = Number(d.time);
  else if (d.mode) mode = d.mode;
  else if (d.speed) slow = d.speed === "slow";
  else if (d.plan) {
    plan = d.plan;
    home();
  } else if (d.project) {
    project = d.project;
    mode = "delta";
    home();
  } else if (el.id === "printer") {
    const n = local();
    $("#print").innerHTML =
      tag("TransitEquity NYC · Independent scenario") +
      `<h1>${n.name}</h1><p>${n.borough} · ${t} minutes · ${names[project]} · tract-level gains</p><img src="${canvas.toDataURL()}">` +
      `<p class="small">Darker teal indicates larger gains. Bins start at 0, 1, 1k, 5k, 15k, 40k, 100k and 200k jobs.</p>` +
      row(
        "Reachable jobs per resident",
        `${fmt(value(n))} → ${fmt(value(n, project))} (${plus(gain(n))})`,
      ) +
      row("NYC baseline", fmt(mean())) +
      stats(n) +
      '<h3>Compare the local options</h3>' +
      ["A", "B", "C", "I"].map(k => row(names[k], plus(gain(n, k)) + " jobs per resident")).join("") +
      row("Selected-plan citywide gains", "Black " + plus(mean("black", project)-mean("black")) + " · White " + plus(mean("white", project)-mean("white"))) +
      `<p class="small">ACS 2019–23 · LODES 2023 · NYC Planning · MTA GTFS, Dec 9 2026 · © OpenStreetMap contributors. Average of five AM departures, NYC jobs only. Addresses, fares, reliability and displacement can change outcomes. Fixed population, proposed service, no hiring forecast.</p><small>Find a board at communityprofiles.planning.nyc.gov · Plans at data.ny.gov/d/q43a-ygsk and ibx.mta.info</small>`;
    window.print();
    return;
  } else return;
  render();
  if (d.time || d.mode || d.speed)
    panel
      .querySelector("[data-" + Object.keys(d)[0] + "].active")
      ?.focus({ preventScroll: true });
};
panel.oninput = (e) => {
  if (e.target.id === "range") $("#money").textContent = money(+e.target.value);
};
panel.onchange = (e) => {
  const f = e.target.dataset.field,
    v = e.target.value;
  if (f === "Neighborhood") {
    selectArea(v, null, true);
    return;
  }
  if (f === "Compare with") {
    compare = v;
    render();
    panel.querySelector('[data-field="Compare with"]').closest("details").open =
      true;
    return;
  }
  if (f === "Objective") goal = v;
  if (f === "Plan") plan = v;
  if (f === "Profile route") project = v;
  if (e.target.id === "range") budget = +v;
  render();
  if (view === "budget") {
    home();
    draw();
  }
  panel
    .querySelector(f ? '[data-field="' + f + '"]' : "#range")
    ?.focus({ preventScroll: true });
};
const q = $("#query"),
  result = $("#results");
function search() {
  const v = q.value.toLowerCase().trim();
  const hits = ordered
    .filter((n) => n.name.toLowerCase().includes(v))
    .slice(0, 10);
  const matches = /^\d{3,}/.test(v)
    ? DB.tracts.filter((u) => u.pop && u.geoid.includes(v)).slice(0, 8)
    : [];
  result.innerHTML =
    matches
      .map(
        (u) =>
          `<button data-id="${u.nta2020}" data-index="${DB.tracts.indexOf(u)}">${u.geoid} · ${nta[u.nta2020].name}</button>`,
      )
      .join("") +
      hits
        .map(
          (n) => `<button data-id="${n.id}">${n.name} · ${n.borough}</button>`,
        )
        .join("") || "<small>No matching location</small>";
}
q.oninput = q.onfocus = search;
q.onkeydown = (e) => {
  if (e.key === "Enter") result.querySelector("button")?.click();
  if (e.key === "Escape") result.innerHTML = "";
};
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search")) result.innerHTML = "";
});
result.onclick = (e) => {
  if (e.target.dataset.id) {
    selectArea(
      e.target.dataset.id,
      e.target.dataset.index ? +e.target.dataset.index : null,
      true,
    );
    q.value = "";
    result.innerHTML = "";
    q.blur();
  }
};
function zoom(f, x = w / 2, y = h / 2) {
  const s = scale;
  scale = Math.max(Math.min(w, h) / 75000, Math.min(0.45, scale * f));
  cx += (x - w / 2) * (1 / s - 1 / scale);
  cy -= (y - h / 2) * (1 / s - 1 / scale);
  draw();
}
$("#plus").onclick = () => zoom(1.5);
$("#minus").onclick = () => zoom(1 / 1.5);
$("#reset").onclick = () => {
  home(true);
  draw();
};
$("#lines").onclick = () => {
  network = !network;
  $("#lines").setAttribute("aria-pressed", network);
  draw();
};
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.offsetX, e.offsetY);
};
function hit(x, y) {
  ctx.save();
  ctx.resetTransform();
  let i = shapes.findIndex((p) =>
    ctx.isPointInPath(p, cx + (x - w / 2) / scale, cy - (y - h / 2) / scale),
  );
  ctx.restore();
  return i;
}
const hover = $("#hover");
canvas.onpointerdown = (e) => {
  drag = [e.offsetX, e.offsetY, cx, cy];
  canvas.setPointerCapture(e.pointerId);
  hover.style.display = "none";
};
canvas.onpointermove = (e) => {
  let x = e.offsetX,
    y = e.offsetY;
  if (drag) {
    cx = drag[2] - (x - drag[0]) / scale;
    cy = drag[3] + (y - drag[1]) / scale;
    draw();
    return;
  }
  if (e.pointerType !== "mouse") return;
  const u = DB.tracts[hit(x, y)];
  canvas.style.cursor = u?.pop ? "pointer" : "grab";
  hover.style.display = u && !drag ? "block" : "none";
  if (!u) return;
  hover.style.left = Math.max(100, Math.min(x, w - 110)) + "px";
  hover.style.top = Math.max(115, y) + "px";
  hover.innerHTML = u.pop
    ? `<b>${nta[u.nta2020].name}</b>Tract ${u.geoid.slice(5)} · ${mode === "delta" && key() !== "base" ? plus(gain(u)) : fmt(value(u, mode === "after" ? key() : "base"))} jobs`
    : "No resident estimate";
};
canvas.onpointerleave = () => (hover.style.display = "none");
canvas.onpointerup = (e) => {
  if (drag && Math.hypot(e.offsetX - drag[0], e.offsetY - drag[1]) < 5) {
    let i = hit(e.offsetX, e.offsetY),
      u = DB.tracts[i];
    if (u?.pop) selectArea(u.nta2020, i);
  }
  drag = null;
};
canvas.onpointercancel = () => (drag = null);
window.addEventListener("hashchange", navigate);
window.addEventListener("resize", resize);
navigate();
document.fonts.ready.then(draw);
