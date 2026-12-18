(() => {
  const by = (id) => document.getElementById(id);
  const coats = ["#ff926e", "#a9edc5"];
  const locations = ["Flatlands", "Homecrest"];
  const scheduled = [
    journeys.base.flatlands[480],
    journeys.base.homecrest[480],
  ];
  const transfer = scheduled[0].rides.at(-1);
  const first = 28800;
  const deadline = 31500;
  const last = scheduled[0].miss.arrival;
  const range = by("scrub");
  const control = by("play");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let trips = scheduled;
  let elapsed = 0;
  let shift = 45;
  let playing = false;
  let decision = false;
  let fork = false;
  let frame;
  let resumeAt = 0;

  const clock = (n) => {
    const hh = Math.floor(n / 3600);
    const mm = String(Math.floor(n / 60) % 60).padStart(2, "0");
    const ss = String(n % 60).padStart(2, "0");
    return hh + ":" + mm + ":" + ss;
  };
  const brief = (n) => clock(n).slice(0, -3);
  const gap = (n) =>
    Math.floor(Math.abs(n) / 60) + (Math.abs(n) % 60 ? "½" : "") + " min";
  const streets = streetInk.map((segments) => {
    const p = new Path2D();
    for (const segment of segments)
      line(
        segment.map(([x, y]) => [587000 + x * 3, 4502000 - y * 3]),
        p,
      );
    return p;
  });
  const land = Object.values(outlines).reduce((p, shape) => {
    p.addPath(shape);
    return p;
  }, new Path2D());

  function pen(ctx, vertices, color, weight, dash = []) {
    ctx.beginPath();
    vertices.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function mark(ctx, x, y, r, fill, edge) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }
  function label(
    ctx,
    words,
    [x, y],
    ink,
    align = "center",
    size = 12,
    weight = 680,
  ) {
    ctx.font = weight + " " + size + "px DM, sans-serif";
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#203529";
    ctx.strokeText(words, x, y);
    ctx.fillStyle = ink;
    ctx.fillText(words, x, y);
  }
  function makeMap(id, isCover) {
    const element = by(id);
    const ctx = element.getContext("2d");
    const paper = document.createElement("canvas");
    const bg = paper.getContext("2d");
    let w, h, scale, density, ox, oy;
    function plot([x, y]) {
      return [ox + (x - 587400) * scale, oy - (y - 4501350) * scale];
    }
    function size() {
      w = element.clientWidth;
      h = element.clientHeight;
      if (!w || !h) return;
      density = Math.min(devicePixelRatio || 1, 2);
      paper.width = element.width = Math.round(w * density);
      paper.height = element.height = Math.round(h * density);
      scale = Math.min(w / 12900, h / 13750);
      ox = w * 0.53;
      oy = h * 0.49;
      bg.scale(density, density);
      bg.fillStyle = "#142920";
      bg.fillRect(0, 0, w, h);
      bg.strokeStyle = "#c4ebcf16";
      bg.lineWidth = 1;
      for (let x = 0; x < w; x += 26) {
        bg.beginPath();
        bg.moveTo(x, 0);
        bg.lineTo(x, h);
        bg.stroke();
      }
      for (let y = 0; y < h; y += 26) {
        bg.beginPath();
        bg.moveTo(0, y);
        bg.lineTo(w, y);
        bg.stroke();
      }
      bg.save();
      bg.translate(ox, oy);
      bg.scale(scale, -scale);
      bg.translate(-587400, -4501350);
      bg.fillStyle = "#253c31";
      for (const shore of [contextLand, land]) {
        bg.fill(shore);
        bg.strokeStyle = "#658573";
        bg.lineWidth = 1.4 / scale;
        bg.stroke(shore);
      }
      bg.strokeStyle = "#77968446";
      bg.lineWidth = 0.54 / scale;
      bg.stroke(streets[0]);
      bg.strokeStyle = "#9ec3aa60";
      bg.lineWidth = 0.9 / scale;
      bg.stroke(streets[1]);
      bg.fillStyle = "#365746";
      bg.fill(streets[2]);
      bg.fillStyle = "#142920";
      bg.fill(streets[3]);
      bg.restore();
      if (w > 450) {
        label(
          bg,
          "UPPER BAY",
          plot([581100, 4501200]),
          "#b9d1c4",
          "center",
          10,
          570,
        );
        label(
          bg,
          "BROOKLYN",
          plot([587750, 4501330]),
          "#c6dfcf",
          "center",
          11,
          680,
        );
        label(
          bg,
          "MANHATTAN",
          plot([582600, 4508050]),
          "#c6dfcf",
          "center",
          10,
          630,
        );
      }
      draw();
    }
    function draw() {
      if (!element.clientWidth || !w) return;
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.drawImage(paper, 0, 0, w, h);
      const routes = isCover ? scheduled : trips;
      const shown = isCover ? Infinity : first + elapsed;
      function project(point, i) {
        const p = plot(point);
        if (point[1] > 4503860 && point[0] < 586750) {
          p[0] += (i === 0 ? 3 : -3) * Math.min(1, (point[1] - 4503860) / 260);
        }
        return p;
      }
      routes.forEach((trip, i) => {
        const whole = trip.points.map((p) => project(p, i));
        pen(ctx, whole, "#142920", 7);
        pen(ctx, whole, coats[i], isCover ? 3 : 2, isCover ? [] : [2, 6]);
      });
      routes.forEach((trip, i) => {
        const travel = [project(trip.points[0], i)];
        for (let j = 1; j < trip.points.length; j++) {
          const next = trip.points[j];
          if (next[2] <= shown) {
            travel.push(project(next, i));
            continue;
          }
          const prev = trip.points[j - 1];
          const f = Math.max(
            0,
            Math.min(1, (shown - prev[2]) / Math.max(1, next[2] - prev[2])),
          );
          travel.push(
            project(
              [
                prev[0] + (next[0] - prev[0]) * f,
                prev[1] + (next[1] - prev[1]) * f,
              ],
              i,
            ),
          );
          break;
        }
        pen(ctx, travel, coats[i], 3.8);
        const [x, y] = travel[0];
        const side = i === 0 ? 1 : -1;
        mark(ctx, x, y, 4, "#142920", coats[i]);
        label(
          ctx,
          locations[i],
          [x + side * 10, y + 15],
          coats[i],
          i ? "right" : "left",
          w < 410 ? 11 : 14,
        );
        if (!isCover && first + elapsed < trip.arrival)
          mark(ctx, ...travel.at(-1), 6, coats[i], "#142920");
        for (const ride of trip.rides.slice(1)) {
          const point = trip.points.find((p) => p[2] >= ride.dep);
          if (point) mark(ctx, ...project(point, i), 3, "#142920", coats[i]);
        }
      });
      const [x, y] = plot(scheduled[0].points.at(-1));
      mark(ctx, x, y, 7, "#f5f2e9", "#142920");
      label(
        ctx,
        "Fulton Street",
        [x + 14, y - 5],
        "#f5f2e9",
        "left",
        w < 410 ? 12 : 15,
      );
    }
    new ResizeObserver(size).observe(element);
    return { draw, size };
  }

  const coverMap = makeMap("coverMap", true);
  const routeMap = makeMap("rideMap", false);
  function showStatus(el, trip, i, time) {
    if (time >= trip.arrival) {
      el.textContent =
        brief(trip.arrival) +
        (trip.arrival % 60 ? ":30" : "") +
        " · " +
        (trip.arrival <= deadline ? "On time" : "Late");
      return;
    }
    if (time === first) {
      el.textContent = locations[i];
      return;
    }
    const ride = trip.rides.find((r) => time <= r.arr);
    el.textContent = !ride
      ? "Walking to work"
      : time < ride.ready
        ? ride === trip.rides[0]
          ? "Walking to the stop"
          : "Changing to the " + ride.service
        : time < ride.dep
          ? "Waiting for the " + ride.service
          : "On the " + ride.service;
  }
  function update() {
    const time = first + elapsed;
    const finished = time >= trips[0].arrival;
    const end = trips[0].arrival;
    if (+range.max !== end - first) {
      range.max = end - first;
      by("timelineEnd").textContent = clock(end).replace(/:00$/, "");
      by("scrub")
        .closest(".timeline")
        .style.setProperty(
          "--duty",
          (100 * (deadline - first)) / (end - first) + "%",
        );
    }
    elapsed = Math.min(elapsed, end - first);
    range.value = elapsed;
    range.setAttribute("aria-valuetext", clock(time) + " AM");
    by("clock").textContent = clock(time);
    control.textContent = playing ? "Ⅱ" : finished ? "↻" : "▶";
    control.setAttribute(
      "aria-label",
      playing ? "Pause" : finished ? "Replay" : "Play",
    );
    control.disabled = fork;
    by("rideFork").hidden = !fork;
    by("nextChapter").hidden = !finished;
    let head = "Out the door.";
    let copy =
      "Maya heads to the bus in Flatlands. Leo walks to the B train in Homecrest.";
    if (fork) {
      head = "19 seconds.";
      copy =
        "Maya has 19 seconds before the 5 leaves Brooklyn College. What happens if she misses it?";
    } else if (finished) {
      head = "One early. One late.";
      copy =
        "Leo clocks in " +
        gap(deadline - trips[1].arrival) +
        " early. Maya clocks in " +
        gap(trips[0].arrival - deadline) +
        " late.";
      if (trips !== scheduled) copy += " Missing the train adds 7 minutes.";
    } else if (time >= deadline) {
      head = "The shift starts.";
      copy = "Leo is at Fulton. Maya is still on the 5.";
    } else if (time >= trips[1].arrival) {
      head = "Leo clocks in.";
      copy = "He made one transfer. Maya’s route takes two.";
    } else if (trips !== scheduled && time < trips[0].rides.at(-1).dep) {
      head = "The next train.";
      copy =
        "Maya waits for the next 5. It leaves at " +
        clock(trips[0].rides.at(-1).dep) +
        ".";
    } else if (time >= transfer.dep) {
      head = "On the 5.";
      copy =
        "The two routes merge. Leo joins the same subway line at Atlantic Avenue.";
    } else if (time >= scheduled[0].rides[0].arr) {
      head = "One more bus.";
      copy =
        "Maya switches to the B6 before she reaches the subway. Leo is already on the B.";
    }
    if (head !== by("beatTitle").textContent)
      by("beatTitle").textContent = head;
    if (copy !== by("beatBody").textContent) by("beatBody").textContent = copy;
    trips.forEach((trip, i) =>
      showStatus(by(i ? "leoStatus" : "mayaStatus"), trip, i, time),
    );
    routeMap.draw();
  }
  function stop() {
    cancelAnimationFrame(frame);
    playing = false;
  }
  function repeat() {
    stop();
    trips = scheduled;
    elapsed = resumeAt = 0;
    fork = decision = false;
    update();
  }
  function play() {
    if (fork) return;
    if (playing) {
      stop();
      update();
      return;
    }
    if (first + elapsed >= trips[0].arrival) repeat();
    playing = true;
    let previous = performance.now();
    let position = elapsed;
    const tick = (now) => {
      if (now >= resumeAt) position += Math.min(50, now - previous) * 0.22;
      previous = now;
      const when = Math.floor(position);
      if (
        !decision &&
        first + when >= transfer.ready &&
        first + elapsed < transfer.ready
      ) {
        elapsed = transfer.ready - first;
        fork = true;
        stop();
        update();
        by("board").focus({ preventScroll: true });
        return;
      }
      if (first + elapsed < deadline && first + when >= deadline)
        resumeAt = now + 1100;
      elapsed = Math.min(trips[0].arrival - first, when);
      if (first + elapsed >= trips[0].arrival) stop();
      update();
      if (playing) frame = requestAnimationFrame(tick);
    };
    update();
    frame = requestAnimationFrame(tick);
  }
  function select(missed) {
    decision = true;
    fork = false;
    if (missed) trips = [scheduled[0].miss, scheduled[1]];
    play();
    control.focus({ preventScroll: true });
  }
  range.max = last - first;
  range.oninput = () => {
    stop();
    elapsed = +range.value;
    resumeAt = 0;
    fork = false;
    if (first + elapsed < transfer.ready) {
      decision = false;
      trips = scheduled;
    }
    update();
  };
  control.onclick = play;
  by("restart").onclick = repeat;
  by("board").onclick = () => select(false);
  by("miss").onclick = () => select(true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) {
      stop();
      update();
    }
  });

  const cells = Object.fromEntries(
    ["black", "white"].map((group) => {
      const grid = by(group + "Dots");
      return [
        group,
        Array.from({ length: 100 }, () =>
          grid.appendChild(document.createElement("i")),
        ),
      ];
    }),
  );
  function stats() {
    const row = invitations.plans.base[shift];
    for (const group of ["black", "white"]) {
      const rate = (100 * row[group]) / invitations.totals[group];
      by(group + "Share").textContent = rate.toFixed(1) + "%";
      cells[group].forEach((cell, index) =>
        cell.style.setProperty(
          "--fill",
          Math.max(0, Math.min(100, (rate - index) * 100)) + "%",
        ),
      );
    }
    by("reachClock").textContent = brief(first + shift * 60);
    by("reachNote").textContent =
      shift === 45
        ? "Leo is at work and Maya is still on the train. Across Brooklyn, the two groups are close at this deadline."
        : shift === 30
          ? "With an earlier shift, both coworkers are late. The share of Black residents who could make it is about half the white share."
          : "Both scheduled trips would make this shift. If Maya misses the 5, she gets to work at 9:04:30.";
    by("shiftOptions")
      .querySelectorAll("button")
      .forEach((button) =>
        button.setAttribute("aria-pressed", +button.dataset.shift === shift),
      );
  }
  by("shiftOptions").addEventListener("click", (e) => {
    if (!e.target.dataset.shift) return;
    shift = +e.target.dataset.shift;
    stats();
  });
  function enter() {
    stop();
    if (document.body.dataset.screen === "research") return;
    const hash = location.hash.slice(1);
    const stage = hash === "beyond" ? "reach" : hash;
    const next = ["shift", "riders", "reach", "reform"].includes(stage)
      ? stage
      : "guide";
    by("experience").dataset.case = next !== "guide";
    if (next === "shift") {
      repeat();
      shift = 45;
    }
    for (const chapter of document.querySelectorAll(".chapter"))
      chapter.hidden = chapter.id !== next;
    document
      .querySelectorAll(".experience-header nav a")
      .forEach((a) =>
        a.setAttribute(
          "aria-current",
          a.hash === "#" + next ? "page" : "false",
        ),
      );
    if (next === "reach") stats();
    if (next === "shift") coverMap.size();
    if (next === "riders") {
      routeMap.size();
      update();
    }
    scrollTo(0, 0);
  }
  window.shiftStory = { shift: () => shift, brief, gap, reducedMotion };
  window.addEventListener("hashchange", enter);
  document.fonts.ready.then(() => {
    coverMap.draw();
    routeMap.draw();
  });
  enter();
})();
