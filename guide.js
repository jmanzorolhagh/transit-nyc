(() => {
  const get = (id) => document.getElementById(id);
  const screens = [...document.querySelectorAll(".guide-screen")];
  const footer = document.querySelector(".guide-footer");
  const mapColors = [
    "#edebdc",
    "#d2d9b7",
    "#abc493",
    "#70a382",
    "#40836a",
    "#21614c",
    "#173e34",
  ];
  const gainColors = [
    "#e9eadf",
    "#deccb4",
    "#e7aa75",
    "#e78c4f",
    "#c35d32",
    "#963b25",
    "#612719",
  ];
  const accessCuts = [250000, 500000, 750000, 1000000, 1500000, 2000000];
  const gainCuts = [1, 10000, 50000, 100000, 250000, 500000];
  const mint = "#2b7659",
    bronze = "#aa4829",
    blue = "#496083";
  const city = opportunity.groups;
  const at45 = opportunity.minutes.indexOf(45);
  const baseline = city.white[at45] - city.black[at45];
  const geography = {
    work: [
      "Most jobs cluster in and around Manhattan. The dots show where workplaces are located.",
      "Dot size shows workplace jobs in each 900 m grid cell.",
    ],
    rail: [
      "The same distance can take very different amounts of time. The subway connects many parts of the city by very different routes.",
      "Lines show existing subway routes. The routing model also includes bus service and the Staten Island Railway.",
    ],
    access: [
      "Start at home. Darker areas can reach more jobs in 45 minutes by walking and taking scheduled transit.",
      "Reachable jobs per resident by tract · under 250K to 2M or more",
    ],
    black: [
      "This layer shows where Black residents live. Switch back to jobs in reach to compare how the patterns line up.",
      "Share of tract residents who are non-Hispanic Black alone · under 5% to 70% or more",
    ],
    low: [
      "The lowest-access fifth of NYC residents live across several boroughs. Nearby neighborhoods can reach very different numbers of jobs.",
      "Shaded tracts fall in the lowest-access fifth of residents at the 45-minute threshold.",
    ],
  };
  const projectNames = {
    base: "Today",
    A: "Rapid bus",
    C: "Bus + rail",
    B: "Full subway",
    I: "Interborough Express",
  };
  const aimNames = {
    jobs_per_resident: "Overall access",
    poor: "Residents below poverty",
    closure: "Black–white gap",
    low_access: "Lowest access",
  };
  const groupsByLens = {
    race: ["white", "asian", "latino", "black"],
    poverty: ["above", "poor"],
    income: ["pop0", "pop50000", "pop100000"],
    vehicle: ["carless", "withcar"],
    rail: ["near", "far"],
  };
  const samples = Object.fromEntries(
    DB.distribution.map((row) => [row.group, row]),
  );
  let screen = "";
  let layer = "work";
  let networkPlan = "base";
  let objective = "closure";
  let selectedPlan = "base";
  const memo = new Map();
  const plottedMaps = new Map();

  function activate(container, key, value) {
    get(container)
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset[key] === value)),
      );
  }
  function picks(id, initial) {
    const select = get(id);
    ordered.forEach((n) =>
      select.add(new Option(n.name + " · " + n.borough, n.id)),
    );
    select.value = initial;
    return select;
  }
  const geoPlace = picks("geoPlace", "BK1801"),
    curvePlace = picks("curvePlace", "BK1801"),
    networkPlace = picks("networkPlace", "BK1801"),
    briefPlace = picks("briefPlace", "BK1801");
  const cutColor = (value, cuts, palette) =>
    palette[cuts.filter((bound) => value >= bound).length];
  const ratioText = (a, b) => ((100 * a) / b).toFixed(1) + "%";
  const optionRows = DB.options.filter(
    (o) => o.minutes === 45 && o.scenario in names,
  );
  function fullName(key) {
    return key === "base" ? "Keep today’s network" : names[key];
  }

  function intro() {
    const white = city.white[at45];
    get("heroGap").textContent = Math.round((100 * baseline) / white) + "%";
    get("heroBars").innerHTML = [
      ["White residents", white, "white"],
      ["Black residents", city.black[at45], "black"],
    ]
      .map(([name, num, group]) => {
        const units = (100 * num) / white;
        const squares = Array.from(
          { length: 100 },
          (_, i) =>
            '<i style="--filled:' +
            Math.max(0, Math.min(100, (units - i) * 100)) +
            '%"></i>',
        ).join("");
        return (
          '<div class="hero-series ' +
          group +
          '"><div class="hero-label"><b>' +
          name +
          "</b><span><strong>" +
          fmt(num) +
          '</strong> jobs</span></div><div class="unit-grid" aria-hidden="true">' +
          squares +
          "</div><small>" +
          Math.round(units) +
          " of 100 relative units</small></div>"
        );
      })
      .join("");
  }

  function prepare(canvas) {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return null;
    const px = Math.min(2, devicePixelRatio || 1);
    if (
      canvas.width !== Math.round(width * px) ||
      canvas.height !== Math.round(height * px)
    ) {
      canvas.width = Math.round(width * px);
      canvas.height = Math.round(height * px);
    }
    const paint = canvas.getContext("2d");
    paint.setTransform(px, 0, 0, px, 0, 0);
    paint.clearRect(0, 0, width, height);
    return [paint, width, height];
  }

  const subway = DB.lines.reduce((out, pts) => line(pts, out), new Path2D());
  const utica = {
    A: line(DB.stops.brt),
    B: line(DB.stops.rail),
    C: line(DB.stops.rail.slice(0, 3)),
    I: line(DB.ibx),
  };
  const overview = [
    ["MANHATTAN", 584100, 4516350],
    ["BRONX", 599900, 4527960],
    ["QUEENS", 604000, 4510010],
    ["BROOKLYN", 588400, 4503030],
    ["STATEN ISLAND", 566350, 4499700],
  ];
  function drawMap(which, descriptor, plan, n) {
    const canvas = get(which);
    const layout = prepare(canvas);
    if (!layout) return;
    const [p, w, h] = layout;
    const isPlan = which === "networkMap";
    const east = isPlan ? 592400 : 589750;
    const north = isPlan ? 4507100 : 4510150;
    const z = Math.min(
      w / (isPlan ? 47200 : 64000),
      h / (isPlan ? 34800 : 47100),
    );
    const plot = ([x, y]) => [w / 2 + (x - east) * z, h / 2 + (north - y) * z];
    plottedMaps.set(which, { east, north, w, h, z });
    p.fillStyle = "#cfdfdf";
    p.fillRect(0, 0, w, h);
    p.save();
    p.translate(w / 2, h / 2);
    p.scale(z, -z);
    p.translate(-east, -north);
    p.fillStyle = "#daddcc";
    p.fill(contextLand);
    shapes.forEach((shape, i) => {
      const tract = DB.tracts[i],
        pop = tract.pop;
      p.fillStyle = "#f0eee3";
      if (pop) {
        if (descriptor === "access")
          p.fillStyle = cutColor(tract.base_45, accessCuts, mapColors);
        if (descriptor === "black")
          p.fillStyle = cutColor(
            tract.black / pop,
            [0.05, 0.1, 0.2, 0.35, 0.5, 0.7],
            mapColors,
          );
        if (descriptor === "low")
          p.fillStyle =
            tract.base_45 <= opportunity.lowCut ? "#256649" : "#e8e9dd";
        if (descriptor === "delta")
          p.fillStyle = cutColor(
            tract[plan + "_45"] - tract.base_45,
            gainCuts,
            gainColors,
          );
      }
      p.fill(shape);
      p.strokeStyle = "#fffefa80";
      p.lineWidth = 0.6 / z;
      p.stroke(shape);
    });
    const route = (shape, col, width) => {
      p.strokeStyle = col;
      p.lineWidth = width / z;
      p.lineJoin = "round";
      p.lineCap = "round";
      p.stroke(shape);
    };
    if (descriptor === "rail" || isPlan)
      route(subway, "#425a55", isPlan ? 1 : 1.7);
    if (isPlan && plan !== "base") {
      const path = utica[plan];
      const routeWithHalo = (q) => {
        route(q, "#fff7e8", 5.4);
        route(q, "#ad4527", 3);
      };
      if (plan === "C") routeWithHalo(utica.A);
      routeWithHalo(path);
    }
    if (outlines[n.id]) route(outlines[n.id], "#1a2d24", 2.5);
    p.restore();
    if (descriptor === "work") {
      for (const [x, y, count] of opportunity.jobBins) {
        if (!count) continue;
        const [u, v] = plot([x, y]);
        p.beginPath();
        p.arc(
          u,
          v,
          Math.max(1.25, Math.min(12, Math.sqrt(count) * 0.038)),
          0,
          Math.PI * 2,
        );
        p.fillStyle = "#903f2dc6";
        p.fill();
      }
    }
    p.font = "650 " + (w < 480 ? 9 : 11) + "px DM";
    p.textAlign = "center";
    p.textBaseline = "middle";
    p.lineJoin = "round";
    p.lineWidth = 3;
    p.strokeStyle = "#f5f0e6";
    p.fillStyle = "#293832";
    for (const [words, x, y] of overview) {
      const [u, v] = plot([x, y]);
      if (v > 19 && v < h - 16 && u > 55 && u < w - 55) {
        p.strokeText(words, u, v);
        p.fillText(words, u, v);
      }
    }
    const [x, y] = plot([n.x, n.y]);
    if (x > 0 && x < w && y > 0 && y < h) {
      p.beginPath();
      p.arc(x, y, 4, 0, Math.PI * 2);
      p.fillStyle = "#18291e";
      p.fill();
      p.font = "750 12px DM";
      const lx = Math.max(72, Math.min(x, w - 72)),
        ly = Math.max(11, y - 13);
      p.strokeText(n.name, lx, ly, w - 22);
      p.fillText(n.name, lx, ly, w - 22);
    }
  }

  function geo() {
    const n = nta[geoPlace.value];
    get("geoCopy").textContent = geography[layer][0];
    get("geoLegend").textContent = geography[layer][1];
    get("geoReadout").textContent =
      n.name +
      " · " +
      fmt(n.base_45) +
      " jobs on average within 45 minutes." +
      (layer === "black"
        ? " Black residents make up " + pct(n.black) + " of the neighborhood."
        : "");
    activate("geoLayers", "layer", layer);
    drawMap("geoMap", layer, "base", n);
  }

  const historyRecords = {
    housing: {
      title: "Racially integrated census tracts",
      values: [
        [1990, 22],
        [2010, 28],
      ],
      body: "Federal mortgage-risk maps in the 1930s penalized neighborhoods with Black residents. By 2010, the share of tracts the Furman Center classified as racially integrated was six percentage points higher than in 1990. Across a different set of years, CUNY found that 85% of populated blocks kept the same largest racial or ethnic group from 2000 to 2010. Neighborhoods can diversify while the broad geography of segregation persists.",
      source: "NYU Furman Center",
      link: "https://www.furmancenter.org/publication/the-changing-racial-and-ethnic-makeup-of-nyc-neighborhoods/",
      second:
        '<a class="guide-link" href="https://www.gc.cuny.edu/center-urban-research/research-projects/end-segregation-hardly">CUNY block analysis ↗</a> <a class="guide-link" href="https://dsl.richmond.edu/panorama/redlining/introduction">Redlining history ↗</a>',
    },
    jobs: {
      title: "Manhattan’s share of NYC private-sector jobs",
      values: [
        [1990, 64],
        [2018, 59],
      ],
      body: "Manhattan’s share fell as private-sector employment grew faster in other boroughs. Brooklyn’s private-sector employment grew 46% from 2009 to 2018, compared with 22% in Manhattan. Transit still has to connect residents to where work is concentrated.",
      source: "New York State Comptroller",
      link: "https://web.osc.state.ny.us/press/docs/nyc-employment-rpt.pdf#page=7",
    },
    utica: {
      title: "A corridor that changed in stages",
      steps: [
        [
          "1960s",
          "A subway extension was designed on Utica Avenue. It was never built.",
        ],
        [
          "2016",
          "Select Bus Service brought off-board fares and dedicated bus lanes to the corridor.",
        ],
        [
          "2020",
          "The MTA’s study described riders’ difficulty transferring from the bus to the subway.",
        ],
      ],
      body: "The proposals in this project explore what a different mix of bus and rail investment could change along that same corridor.",
      source: "MTA Utica Avenue Transit Improvements Study",
      link: "https://www.mta.info/document/16101#page=4",
      second:
        '<a class="guide-link" href="https://www.nyc.gov/assets/dcas/downloads/pdf/energy/onenyc_progress_report_2017.pdf#page=60">B46 launch date ↗</a>',
    },
  };
  let historyTopic = "housing";
  function history() {
    const r = historyRecords[historyTopic];
    activate("historyTopics", "history", historyTopic);
    get("historyBoard").innerHTML =
      "<h2>" +
      r.title +
      "</h2>" +
      (r.values
        ? r.values
            .map(
              ([year, share]) =>
                '<div class="history-row"><span>' +
                year +
                '</span><div aria-hidden="true"><i style="width:' +
                share +
                '%"></i></div><strong>' +
                share +
                "%</strong></div>",
            )
            .join("")
        : '<ol class="history-timeline">' +
          r.steps
            .map(
              ([when, what]) =>
                "<li><b>" + when + "</b><p>" + what + "</p></li>",
            )
            .join("") +
          "</ol>") +
      "<p>" +
      r.body +
      '</p><a class="guide-link" href="' +
      r.link +
      '">' +
      r.source +
      " ↗</a> " +
      (r.second || "");
  }

  function curves() {
    const target = +get("jobTarget").value;
    const chosen = nta[curvePlace.value];
    const series = [
      ["Black residents", city.black, mint],
      ["White residents", city.white, blue],
      [chosen.name, opportunity.neighborhoods[chosen.id], bronze],
    ];
    get("jobTargetLabel").textContent = fmt(target);
    get("jobTarget").setAttribute("aria-valuetext", fmt(target) + " jobs");
    get("crossings").innerHTML = series
      .map(([name, values, col]) => {
        const firstHit = values.findIndex((y) => y >= target);
        const text =
          firstHit < 0
            ? "Beyond the 60-minute window"
            : firstHit === 0
              ? "By 20 minutes"
              : opportunity.minutes[firstHit] + " min";
        return (
          '<div><span><i style="--marker:' +
          col +
          '"></i>' +
          name +
          "</span><b>" +
          text +
          "</b></div>"
        );
      })
      .join("");
    const layout = prepare(get("curve"));
    if (!layout) return;
    const [p, w, h] = layout;
    const max = Math.max(
        3000000,
        ...series.map(
          ([, values]) => Math.ceil(values.at(-1) / 1000000) * 1000000,
        ),
      ),
      l = 42,
      r = w - 16,
      top = 16,
      bottom = h - 25;
    const x = (v) => l + ((v - 20) * (r - l)) / 40,
      y = (v) => bottom - (v * (bottom - top)) / max;
    for (let n = 0; n <= max / 1000000; n++) {
      p.strokeStyle = "#aab7ac";
      p.lineWidth = 1;
      p.beginPath();
      p.moveTo(l, y(n * 1000000));
      p.lineTo(r, y(n * 1000000));
      p.stroke();
      p.fillStyle = "#3b5348";
      p.font = "12px DM";
      p.textAlign = "right";
      p.fillText(n === 0 ? "0" : n + "M", l - 8, y(n * 1000000) + 4);
    }
    for (const n of [20, 30, 40, 50, 60]) {
      p.textAlign = "center";
      p.fillText(n, x(n), bottom + 18);
    }
    p.strokeStyle = "#344638";
    p.setLineDash([4, 4]);
    p.beginPath();
    p.moveTo(l, y(target));
    p.lineTo(r, y(target));
    p.stroke();
    p.setLineDash([]);
    for (const [, values, col] of series) {
      p.strokeStyle = col;
      p.lineWidth = 2;
      p.beginPath();
      opportunity.minutes.forEach((n, i) =>
        i ? p.lineTo(x(n), y(values[i])) : p.moveTo(x(n), y(values[i])),
      );
      p.stroke();
      p.fillStyle = col;
      opportunity.minutes.forEach((n, i) => {
        p.beginPath();
        p.arc(x(n), y(values[i]), 2.8, 0, Math.PI * 2);
        p.fill();
      });
    }
  }

  function distribution() {
    const lens = get("groupLens").value;
    const subnotes = {
      race: "The lower tenth, median, and share below 250,000 show variation within each group.",
      poverty:
        "Poverty status and job access are calculated from Census counts and tract-level access.",
      income:
        "Income bands use the tract’s median household income. They describe neighborhood context.",
      vehicle:
        "Vehicle access is weighted by households. The jobs estimates still describe a transit trip.",
      rail: "Rail proximity uses an 800 m straight-line threshold at the tract origin. Buses are included in both groups.",
      borough:
        "Borough averages weight neighborhoods by their resident populations.",
      earnings:
        "Workplace jobs paying $1,250 per month or less, classified by Census LODES. This counts reachable jobs in that earnings band.",
    };
    get("groupNote").textContent = subnotes[lens];
    const box = get("distributionBoard");
    const heading = "<h2>Access within 45 minutes</h2>";
    if (lens === "earnings") {
      box.innerHTML =
        heading +
        groupsByLens.race
          .map((key) => {
            const row = DB.findings.find(
              (v) =>
                v.minutes === 45 && v.scenario === "base" && v.group === key,
            );
            return (
              '<div class="distribution-row"><b>' +
              groups[key] +
              "</b><div>" +
              fmt(row.mean_CE01) +
              ' lower-wage jobs within reach on average</div><i style="--median:' +
              (100 * row.mean_CE01) / 350000 +
              '%"></i></div>'
            );
          })
          .join("");
      return;
    }
    if (lens === "borough") {
      box.innerHTML =
        heading +
        Object.entries(opportunity.boroughs)
          .map(
            ([name, nums]) =>
              '<div class="distribution-row"><b>' +
              name +
              "</b><span>" +
              fmt(nums[at45]) +
              ' jobs on average</span><i style="--median:' +
              (100 * nums[at45]) / 3000000 +
              '%"></i></div>',
          )
          .join("");
      return;
    }
    box.innerHTML =
      heading +
      groupsByLens[lens]
        .map((key) => {
          const row = samples[key];
          return (
            '<div class="distribution-row"><b>' +
            groups[key] +
            "</b><div><span>Median " +
            fmt(row.p50) +
            "</span> · <span>Lower tenth " +
            fmt(row.p10) +
            '</span></div><i style="--median:' +
            (100 * row.p50) / 3000000 +
            "%;--tail:" +
            (100 * row.p10) / 3000000 +
            '%"></i><small>' +
            pct(row.fraction_below_250k) +
            " below 250,000 jobs</small></div>"
          );
        })
        .join("");
  }

  function networkGuide() {
    const n = nta[networkPlace.value];
    const before = n.base_45,
      after = n[networkPlan + "_45"];
    get("networkReadout").innerHTML =
      networkPlan === "base"
        ? "<strong>" +
          fmt(before) +
          "</strong> jobs within 45 minutes in " +
          n.name +
          "."
        : n.name +
          " · " +
          fmt(before) +
          " → <strong>" +
          fmt(after) +
          "</strong> jobs within 45 minutes. " +
          plus(after - before) +
          " jobs in reach.";
    get("networkLegend").textContent =
      networkPlan === "base"
        ? "Current network · darker tracts can reach more jobs. Lines show subway routes."
        : "Additional jobs by tract · from none to 500,000 or more. Orange lines mark the proposal.";
    activate("networkPlans", "plan", networkPlan);
    drawMap(
      "networkMap",
      networkPlan === "base" ? "access" : "delta",
      networkPlan,
      n,
    );
  }

  function feasible(cap) {
    return optionRows.filter(
      (o) => (o.cost_m || 0) <= cap && o.black >= 0 && o.white >= 0,
    );
  }
  function bestFor(options, goal) {
    return options
      .slice()
      .sort(
        (a, b) => b[goal] - a[goal] || (a.cost_m || 0) - (b.cost_m || 0),
      )[0];
  }
  function metricLine(title, current) {
    return "<div><span>" + title + "</span><b>" + current + "</b></div>";
  }
  function remaining(o) {
    const narrowed = o.closure;
    get("remainingText").textContent =
      fullName(o.scenario) +
      " closes " +
      ratioText(narrowed, baseline) +
      " of the modeled Black–white jobs gap. About " +
      fmt(o.gap) +
      " jobs of difference remain at 45 minutes.";
    const share = Math.max(0, (100 * narrowed) / baseline);
    get("remainingBar").innerHTML =
      '<div class="remaining-track" style="--closed:' +
      share +
      '%"></div><small>' +
      fmt(baseline) +
      " jobs before · " +
      fmt(o.gap) +
      " after</small>";
  }
  function budgetGuide() {
    const cap = +get("civicBudget").value;
    const available = feasible(cap);
    const o = bestFor(available, objective);
    selectedPlan = o.scenario;
    const localAreas =
      memo.get(o.scenario) ||
      DB.ntas
        .slice()
        .sort(
          (a, b) =>
            b[o.scenario + "_45"] -
            b.base_45 -
            (a[o.scenario + "_45"] - a.base_45),
        )
        .slice(0, 3);
    memo.set(o.scenario, localAreas);
    activate("invest", "aim", objective);
    get("civicBudgetValue").textContent = money(cap);
    get("civicTradeoff").textContent =
      cap === 21330 ? "Try the $15.79B cap" : "Try the $21.33B cap";
    get("civicBudget").setAttribute("aria-valuetext", money(cap));
    get("policyWinner").innerHTML =
      "<h2>" +
      fullName(o.scenario) +
      "</h2><p>" +
      money(o.cost_m || 0) +
      " construction proxy</p><div class='policy-rows'>" +
      metricLine("Jobs gained per resident", plus(o.jobs_per_resident)) +
      metricLine("Residents below poverty", plus(o.poor)) +
      metricLine("Lowest-access fifth", plus(o.low_access)) +
      metricLine("Black residents", plus(o.black)) +
      metricLine("White residents", plus(o.white)) +
      metricLine("Asian residents", plus(o.asian)) +
      metricLine("Hispanic or Latino residents", plus(o.latino)) +
      metricLine(
        "Black–white gap closed",
        fmt(o.closure) + " jobs · " + ratioText(o.closure, baseline),
      ) +
      '</div><p class="guide-note">Relative disparity goes from ' +
      ratioText(baseline, city.white[at45]) +
      " to " +
      pct(1 - o.ratio) +
      (o.scenario === "base"
        ? "."
        : ". Largest modeled neighborhood gains include " +
          localAreas.map((a) => a.name).join(", ") +
          ".") +
      "</p>";
    const winners = Object.keys(aimNames)
      .map((goal) =>
        metricLine(aimNames[goal], fullName(bestFor(available, goal).scenario)),
      )
      .join("");
    const frontier = available.filter(
      (a) =>
        !available.some(
          (b) =>
            Object.keys(aimNames).every((k) => b[k] >= a[k]) &&
            (b.cost_m || 0) <= (a.cost_m || 0) &&
            (Object.keys(aimNames).some((k) => b[k] > a[k]) ||
              (b.cost_m || 0) < (a.cost_m || 0)),
        ),
    );
    const agree =
      new Set(
        Object.keys(aimNames).map((goal) => bestFor(available, goal).scenario),
      ).size === 1;
    get("policyTable").innerHTML =
      "<p>" +
      (agree
        ? "All four priorities select the same plan at this cap."
        : "The priorities select different plans at this cap.") +
      '</p><div class="policy-rows">' +
      winners +
      '</div><p class="guide-note">These feasible plans offer tradeoffs in cost or benefits. No other plan costs as little and scores at least as well on every objective.</p><ul>' +
      frontier
        .map(
          (a) =>
            "<li>" +
            fullName(a.scenario) +
            " · " +
            money(a.cost_m || 0) +
            "</li>",
        )
        .join("") +
      '</ul><a class="guide-link" download href="alternatives.csv">All central scenario results ↓</a>';
    const slow = opportunity.slow[o.scenario];
    get("sensitivityResult").innerHTML = slow
      ? "<p>With slower modeled service, the same plan adds " +
        fmt(slow.jobs_per_resident) +
        " jobs per resident on average and " +
        fmt(slow.black) +
        " for Black residents. It closes " +
        fmt(slow.black - slow.white) +
        ' jobs of the Black–white gap.</p><a download class="guide-link" href="operating-sensitivity.csv">Download all slower runs ↓</a>'
      : "<p>Today’s schedules form the baseline for each slower test.</p>";
    remaining(o);
  }

  function selectFromMap(mapId, select, draw) {
    const canvas = get(mapId);
    canvas.addEventListener("click", (e) => {
      const frame = plottedMaps.get(mapId);
      if (!frame) return;
      const { east, north, w, h, z } = frame;
      const x = east + (e.offsetX - w / 2) / z;
      const y = north - (e.offsetY - h / 2) / z;
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.resetTransform();
      const tract =
        DB.tracts[shapes.findIndex((p) => ctx.isPointInPath(p, x, y))];
      ctx.restore();
      if (!tract || !nta[tract.nta2020]) return;
      select.value = tract.nta2020;
      briefPlace.value = select.value;
      draw();
    });
  }
  selectFromMap("geoMap", geoPlace, geo);
  selectFromMap("networkMap", networkPlace, networkGuide);
  get("geoLayers").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) {
      layer = b.dataset.layer;
      geo();
    }
  });
  geoPlace.onchange = geo;
  get("historyTopics").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) {
      historyTopic = b.dataset.history;
      history();
    }
  });

  curvePlace.onchange = curves;
  get("jobTarget").oninput = curves;
  get("groupLens").onchange = distribution;
  get("networkPlans").innerHTML = Object.entries(projectNames)
    .map(
      ([key, label]) =>
        '<button data-plan="' + key + '">' + label + "</button>",
    )
    .join("");
  get("networkPlans").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) {
      networkPlan = b.dataset.plan;
      networkGuide();
    }
  });
  networkPlace.onchange = () => {
    briefPlace.value = networkPlace.value;
    networkGuide();
  };
  get("invest").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-aim]");
    if (b) {
      objective = b.dataset.aim;
      budgetGuide();
    }
  });
  get("civicBudget").oninput = budgetGuide;
  get("civicTradeoff").onclick = () => {
    const input = get("civicBudget");
    input.value = +input.value === 21330 ? 15790 : 21330;
    budgetGuide();
    get("policyDetails").open = true;
  };
  get("openLab").onclick = () => {
    t = 45;
    goal = objective;
    budget = +get("civicBudget").value;
    plan = selectedPlan;
  };
  get("guideProfile").onclick = () => {
    id = briefPlace.value;
    tract = null;
    t = 45;
    project = networkPlan === "base" ? "B" : networkPlan;
  };
  function enterGuide() {
    const hash = location.hash.slice(1) || "cover";
    screen = screens.some((el) => el.id === hash) ? hash : "";
    get("opportunityGuide").hidden = !screen;
    if (!screen) return;
    for (const el of screens) el.hidden = el.id !== screen;
    footer
      .querySelectorAll("nav a")
      .forEach((a) =>
        a.setAttribute(
          "aria-current",
          a.hash === "#" + screen ? "step" : "false",
        ),
      );
    if (screen === "geography") geo();
    if (screen === "history") history();
    if (screen === "time") curves();
    if (screen === "underserved") distribution();
    if (screen === "network") networkGuide();
    if (screen === "invest" || screen === "remaining") budgetGuide();
  }
  const resize = new ResizeObserver(() => {
    if (screen === "geography") geo();
    if (screen === "time") curves();
    if (screen === "network") networkGuide();
  });
  for (const canvas of ["geoMap", "curve", "networkMap"])
    resize.observe(get(canvas));
  window.addEventListener("hashchange", enterGuide);
  intro();
  enterGuide();
})();
