(() => {
  "use strict";
  const get = (key) => document.getElementById(key),
    scene = get("street3d"),
    c = scene.getContext("2d");
  const { shift, brief, gap, reducedMotion } = window.shiftStory;
  let choice = "base";
  let angle = 0.39,
    lift = 0.39,
    drag,
    frame;
  let progress = 1,
    manualView = false;
  const caption = get("streetCaption");
  const slab = "#213129",
    light = "#e5ebd9",
    red = "#b54e2b";
  const sun = "#f4b971",
    blue = "#476a61";
  const tau = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  function results() {
    const budget = shift();
    const before = journeys.base.flatlands[480];
    const ride = journeys[choice].flatlands[480];
    const deadline = 28800 + 60 * budget;
    const finish = brief(ride.arrival) + (ride.arrival % 60 ? ":30" : "");
    const saved = before.arrival - ride.arrival;
    const extra =
      invitations.plans[choice][budget].black -
      invitations.plans.base[budget].black;
    const arrival =
      ride.arrival <= deadline ? "Makes the shift" : "Misses the shift";
    get("reformShift").textContent = brief(deadline);
    get("reformTime").textContent = "Maya arrives at " + finish;
    get("reformAccess").textContent =
      arrival +
      (saved ? " · " + gap(saved) + " saved." : ".") +
      " " +
      (choice === "base"
        ? fmt(invitations.plans.base[budget].black) +
          " Black Brooklyn residents could reach this shift."
        : extra
          ? fmt(extra) +
            " more Black Brooklyn residents could reach this shift."
          : "The number of Black Brooklyn residents who could make the shift stays the same.");
    get("fundPlan").textContent =
      choice === "base"
        ? "Open Budget lab ↗"
        : "Test " + money(DB.projects[choice].cost) + " in Budget lab ↗";
  }
  // A small orthographic street model. All walls, roofs, track and vehicle parts
  // use the same projection. Angles stay on the open side of the cutaway.
  let width, height, unit, ox, oy, ca, sa, ce, se;
  const xy = ([x, y, z]) => [
    ox + unit * (x * ca - z * sa),
    oy + unit * ((x * sa + z * ca) * se - y * ce),
  ];
  function path(points, fill, stroke, weight = 0.033) {
    c.beginPath();
    for (const [i, p] of points.entries()) {
      const [x, y] = xy(p);
      if (!i) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = Math.max(0.52, weight * unit);
      c.stroke();
    }
  }
  const ink = (p, col = slab, w = 0.04) => path(p, null, col, w);
  function front(x, y, z, w, h, col, outline) {
    path(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + h, z],
        [x, y + h, z],
      ],
      col,
      outline,
    );
  }
  function side(x, y, z, d, h, col, outline) {
    path(
      [
        [x, y, z],
        [x, y, z + d],
        [x, y + h, z + d],
        [x, y + h, z],
      ],
      col,
      outline,
    );
  }
  function top(x, y, z, w, d, col, outline) {
    path(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y, z + d],
        [x, y, z + d],
      ],
      col,
      outline,
    );
  }
  function box(x, y, z, w, h, d, face, roof, wall, outline = slab) {
    side(x + w, y, z, d, h, wall, outline);
    front(x, y, z + d, w, h, face, outline);
    top(x, y + h, z, w, d, roof, outline);
  }
  function disk(x, y, z, r, col, line) {
    const [a, b] = xy([x, y, z]);
    c.beginPath();
    c.arc(a, b, r * unit, 0, tau);
    c.fillStyle = col;
    c.fill();
    if (line) {
      c.lineWidth = 0.035 * unit;
      c.strokeStyle = line;
      c.stroke();
    }
  }
  function sign(x, y, z, txt, size = 0.33, col = light) {
    c.save();
    c.translate(...xy([x, y, z]));
    c.transform(ca, sa * se, 0, ce, 0, 0);
    c.fillStyle = col;
    c.font = "800 " + Math.max(6, size * unit) + "px DM, Arial";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(txt, 0, 0);
    c.restore();
  }
  function tank(x, y, z) {
    for (const off of [-0.63, 0.63]) {
      ink(
        [
          [x + off, y, z],
          [x + off, y + 0.97, z],
        ],
        slab,
        0.1,
      );
      ink(
        [
          [x + off, y, z],
          [x - off, y + 0.97, z],
        ],
        slab,
        0.05,
      );
    }
    box(
      x - 0.79,
      y + 0.86,
      z - 0.64,
      1.58,
      1.55,
      1.28,
      "#974938",
      "#b66142",
      "#502936",
    );
    for (let i = 0; i < 8; i++)
      ink(
        [
          [x - 0.73 + i * 0.18, y + 0.9, z + 0.65],
          [x - 0.73 + i * 0.18, y + 2.34, z + 0.65],
        ],
        "#e69858",
        0.03,
      );
    for (const h of [1.1, 2.16])
      front(x - 0.84, y + h, z + 0.66, 1.68, 0.09, slab);
    path(
      [
        [x - 1.12, y + 2.38, z + 0.75],
        [x + 1.1, y + 2.38, z + 0.75],
        [x, y + 3.15, z],
      ],
      slab,
      slab,
    );
    path(
      [
        [x + 1.1, y + 2.38, z + 0.75],
        [x + 1.1, y + 2.38, z - 0.7],
        [x, y + 3.15, z],
      ],
      "#465475",
      slab,
    );
  }
  function shop(x, w, n, face, wall, awning, txt, idx) {
    const h = 2.42 + 1.46 * n,
      z = -5.25,
      d = 3.95,
      f = z + d;
    box(x, 0.18, z, w, h, d, face, "#f4b574", wall);
    for (let j = 0; j < n; j++) {
      const y = 2.86 + j * 1.46;
      for (let k = 0; k < 3; k++) {
        const l = x + w * (0.09 + 0.31 * k),
          ww = w * 0.185;
        front(l, y, f, ww, 0.97, slab, slab);
        front(
          l + 0.075,
          y + 0.15,
          f,
          ww * 0.39,
          0.72,
          (k + j + idx) % 3 === 0 ? sun : "#92b2c4",
        );
        front(
          l + 0.51 * ww,
          y + 0.15,
          f,
          ww * 0.32,
          0.72,
          (k + j + idx) % 3 === 0 ? "#ffdf89" : "#476593",
        );
        front(l, y + 0.48, f, ww, 0.063, slab);
        front(l - 0.09, y - 0.07, f, ww + 0.18, 0.11, "#ffcc87", slab);
        front(l - 0.09, y + 0.98, f, ww + 0.18, 0.13, "#f6ac62", slab);
      }
      for (let m = 0; m < 2; m++)
        side(x + w, y, z + 0.5 + m * 1.69, 0.83, 0.95, "#2a2a43", slab);
    }
    box(
      x - 0.08,
      h + 0.15,
      z - 0.06,
      w + 0.16,
      0.22,
      d + 0.19,
      slab,
      light,
      "#492e37",
    );
    top(x + 0.21, h + 0.38, z + 0.26, w - 0.42, d - 0.44, "#99513f", slab);
    box(x + w - 0.79, h + 0.39, z + 0.4, 0.47, 0.65, 0.58, face, light, wall);
    if (idx === 1) tank(x + 1.8, h + 0.39, -3.3);
    if (idx === 3)
      box(x + 0.41, h + 0.39, z + 0.7, 1.4, 0.68, 1.63, "#53677e", light, slab);
    if (idx % 2 === 0) {
      for (let j = 0; j < n; j++) {
        const y = 2.78 + j * 1.46;
        box(x + 0.12, y, f, w * 0.65, 0.08, 0.48, slab, slab, slab);
        for (let k = 0; k < 10; k++)
          front(x + 0.13 + k * w * 0.07, y, f + 0.48, 0.035, 0.48, slab);
        front(x + 0.12, y + 0.47, f + 0.48, w * 0.65, 0.06, slab);
        if (j) {
          for (let m = 0; m < 8; m++)
            front(
              x + 0.2 + m * 0.21,
              y - 1.35 + m * 0.19,
              f + 0.49,
              0.32,
              0.055,
              slab,
            );
          ink(
            [
              [x + 0.2, y - 1.31, f + 0.49],
              [x + 1.86, y + 0.13, f + 0.49],
            ],
            slab,
            0.07,
          );
        }
      }
    }
    front(x + 0.14, 0.23, f, w - 0.28, 1.8, slab, slab);
    for (let k = 0; k < 4; k++) {
      const a = x + 0.27 + (k * (w - 0.42)) / 4;
      front(
        a,
        0.39,
        f,
        (w - 0.4) / 4 - 0.13,
        1.26,
        k === 1 ? "#ef9353" : "#ffcf6a",
      );
      front(a, 0.41, f, (w - 0.4) / 4 - 0.13, 0.29, "#be5937");
      ink(
        [
          [a + 0.03, 1.06, f],
          [a + 0.36, 1.49, f],
        ],
        light,
        0.075,
      );
    }
    front(x + 0.1, 2.01, f, w - 0.2, 0.53, slab);
    sign(x + w / 2, 2.29, f, txt, 0.34);
    for (let k = 0; k < 12; k++) {
      const a = x + 0.09 + (k * (w - 0.18)) / 12,
        b = a + (w - 0.18) / 12;
      const fabric = k % 2 ? awning : light;
      path(
        [
          [a, 2.02, f],
          [b, 2.02, f],
          [b, 1.8, f + 0.63],
          [a, 1.8, f + 0.63],
        ],
        fabric,
      );
      front(a, 1.62, f + 0.63, b - a, 0.18, k % 2 ? wall : "#ffc885");
    }
  }
  function tree(x, z, seed) {
    top(x - 0.44, 0.22, z - 0.45, 0.89, 0.87, "#746454", slab);
    ink(
      [
        [x, 0.21, z],
        [x, 2.35, z],
      ],
      slab,
      0.15,
    );
    for (let i = 0; i < 13; i++) {
      const a = i * 13.44 + seed,
        r = 0.32 + (0.56 * (i % 5)) / 5;
      disk(
        x + Math.cos(a) * r,
        2.25 + Math.sin(a) * r,
        z + (i % 3) * 0.14,
        0.39 + 0.17 * (i % 2),
        ["#90432b", "#c56922", "#eca226", "#ffcb40", "#ffde70"][i % 5],
      );
    }
    ink(
      [
        [x, 1.4, z + 0.48],
        [x - 0.37, 2.19, z + 0.48],
      ],
      "#673831",
      0.06,
    );
  }
  function bus(x, z, rapid) {
    const wide = 6.1;
    top(x - 0.23, 0.02, z - 0.16, wide + 0.3, 1.95, "#19203199");
    box(x, 0.34, z, wide, 1.6, 1.57, light, "#fff4c5", blue);
    box(x + 1.5, 1.95, z + 0.23, 2.58, 0.16, 1.1, "#99b2c0", light, "#536276");
    const f = z + 1.58;
    front(x, 0.46, f, wide, 0.29, rapid ? red : blue);
    front(x, 0.87, f, wide, 0.91, slab);
    for (let i = 0; i < 7; i++) {
      front(
        x + 0.14 + i * 0.72,
        1.02,
        f,
        0.61,
        0.6,
        i % 3 ? "#527398" : "#89aabd",
      );
      ink(
        [
          [x + 0.2 + i * 0.72, 1.07, f],
          [x + 0.55 + i * 0.72, 1.56, f],
        ],
        "#ffe2ac",
        0.038,
      );
    }
    side(x + wide, 0.88, z + 0.11, 1.35, 0.83, slab);
    for (const k of [0.8, 4.83]) {
      disk(x + k, 0.43, f, 0.423, slab);
      disk(x + k, 0.43, f, 0.226, "#99a9b1");
      disk(x + k, 0.43, f, 0.115, slab);
    }
    front(x + 5.14, 0.45, f, 0.7, 1.23, slab);
    for (const off of [5.22, 5.53])
      front(x + off, 0.63, f, 0.23, 0.91, "#86a3ad");
    sign(x + 2.73, 0.57, f, rapid ? "RAPID" : "B46", 0.26);
    for (const a of [0.19, 1.18]) side(x + wide, 0.49, z + a, 0.26, 0.19, sun);
  }
  function tunnel() {
    front(-11.8, -3.8, 5.97, 23.6, 3.43, "#1b3328");
    front(-11.7, -3.6, 6, 23.4, 0.2, "#b8885c");
    front(-11.7, -0.76, 6, 23.4, 0.2, "#985135");
    for (let x = -11; x < 12; x += 1.3) front(x, -1.1, 6, 0.59, 0.075, sun);
    for (let k = 0; k < 3; k++) {
      const x = -11.55 + k * 7.38 + 0.68 * progress;
      front(x, -3.28, 6.1, 7.18, 2.06, "#c0c8c5", slab);
      front(x, -3.05, 6.11, 7.18, 0.12, blue);
      for (let i = 0; i < 7; i++) {
        const u = x + 0.2 + i * 0.89;
        if (i === 2 || i === 5)
          front(u - 0.04, -3.24, 6.11, 0.82, 1.9, "#758798", slab);
        front(u, -2.5, 6.12, 0.74, 0.95, slab);
        front(u + 0.06, -2.35, 6.13, 0.59, 0.68, i % 2 ? sun : "#ffda95");
      }
      disk(x + 6.72, -2.05, 6.14, 0.364, "#16614d", slab);
      sign(x + 6.72, -2.07, 6.15, "4", 0.47);
    }
    for (let x = -11.86; x < 11.99; x += 7.89)
      front(x, -3.7, 6.18, 0.21, 3.32, "#295043");
  }
  function drawBlock() {
    const r = scene.getBoundingClientRect();
    if (!r.width || !r.height) return;
    width = r.width;
    height = r.height;
    const px = Math.min(devicePixelRatio || 1, 2);
    if (
      scene.width !== Math.round(width * px) ||
      scene.height !== Math.round(height * px)
    ) {
      scene.width = Math.round(width * px);
      scene.height = Math.round(height * px);
    }
    c.setTransform(px, 0, 0, px, 0, 0);
    c.clearRect(0, 0, width, height);
    c.lineJoin = "round";
    c.lineCap = "round";
    ca = Math.cos(angle);
    sa = Math.sin(angle);
    ce = Math.cos(lift);
    se = Math.sin(lift);
    unit = 1;
    ox = oy = 0;
    const mapped = [
      [-12, 7, -6],
      [-5.6, 10.24, -3.45],
      [12, -4, 6],
      [-12, 0, 6],
      [12, 0, -6],
    ].map(xy);
    const ys = mapped.map((q) => q[1]),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    unit = Math.min(
      width / (24 * ca + 12 * sa + 2),
      height / (maxY - minY + 1),
    );
    ox = width / 2;
    oy = height / 2 - ((minY + maxY) * unit) / 2;
    // Distant skyline and hand-printed sun.
    const skyY = height * 0.44;
    c.fillStyle = "#f3d19d83";
    c.beginPath();
    c.arc(width * 0.77, height * 0.22, unit * 2.55, 0, tau);
    c.fill();
    for (let j = 0; j < 61; j++) {
      const x = (width * j) / 60,
        ht = unit * (0.7 + (Math.sin(j * 71) + 1) * 1.4);
      c.fillStyle = "#8269761a";
      c.fillRect(x, skyY - ht, width / 61, ht);
      if (j % 5 === 0) c.fillRect(x + 3, skyY - ht - 10, 4, 10);
    }
    const transit = choice === "B" || choice === "C",
      rapid = choice === "A" || choice === "C";
    c.save();
    c.shadowColor = "#703c2680";
    c.shadowBlur = unit * 0.6;
    top(-11.55, -4.33, -5.72, 24, 12, "#5e373a4f");
    c.restore();
    box(-12, -4, -6, 24, 4, 12, "#628572", "#455859", "#324c40");
    for (let y = -3.9; y < -0.5; y += 0.38)
      front(-12, y, 6, 24, 0.05, "#a4c1af55");
    if (transit) tunnel();
    else {
      for (let i = 0; i < 45; i++) {
        front(
          -11.9 + ((i * 7.23) % 23),
          -3.9 + ((i * 9.8) % 3.25),
          6,
          0.23 + 0.44 * (i % 2),
          0.07,
          "#bcddd077",
        );
      }
      front(-12, -0.55, 6, 24, 0.19, "#86a596");
    }
    box(-12, 0.01, -6, 24, 0.18, 6.75, "#c49372", "#f4cd98", "#b68061");
    box(-12, 0.01, 5.1, 24, 0.15, 0.9, "#bc8159", "#e4b182", "#77423a");
    for (let i = -11; i < 12; i += 1.42)
      ink(
        [
          [i, 0.2, -1.21],
          [i, 0.2, 0.71],
        ],
        "#a87754",
        0.026,
      );
    if (rapid) top(-12, 0.01, 0.8, 24, 2.32, "#b23e2c");
    for (let x = -11.8; x < 11.7; x += 2.2)
      top(x, 0.02, 3.18, 1.28, 0.1, "#ffde96");
    for (const x of [-11.18, 9.3]) {
      for (let z = 0.9; z < 5; z += 0.63)
        top(x, 0.021, z, 1.61, 0.35, "#fff1d4");
    }
    const blocks = [
      [-11.5, 4.1, 2, "#c76139", "#783640", "#ee5431", "CAFÉ"],
      [-7.35, 4.45, 3, "#e18b4c", "#863941", blue, "BOOKS"],
      [-2.85, 4.05, 2, "#bd4e32", "#6e3540", red, "DELI"],
      [1.25, 5.19, 3, "#d56d43", "#793440", "#28548a", "MARKET"],
      [6.5, 4.92, 2, "#eea257", "#a34432", "#247263", "FLOWERS"],
    ];
    blocks.forEach((b, i) => shop(...b, i));
    tree(-10.3, 0.08, 2);
    tree(0.82, -0.1, 3);
    tree(10.6, 0, 1);
    for (const x of [-7.35, 7.64]) {
      ink(
        [
          [x, 0.21, 0.48],
          [x, 3.15, 0.48],
          [x, 3.33, 1.28],
        ],
        slab,
        0.088,
      );
      box(x - 0.12, 3.22, 1.22, 0.25, 0.12, 0.62, slab, slab, slab);
    }
    if (transit) {
      box(2.11, 0.23, -0.54, 4.65, 0.87, 1.01, slab, "#485873", slab);
      for (const x of [2.28, 6.52]) {
        ink(
          [
            [x, 0.23, 0.49],
            [x, 1.92, 0.49],
          ],
          slab,
          0.11,
        );
        disk(x, 1.98, 0.5, 0.254, "#1b8660", slab);
        disk(x, 1.89, 0.51, 0.176, light);
      }
      sign(4.43, 0.68, 0.5, choice === "C" ? "CHURCH AV" : "UTICA AV", 0.33);
    }
    const shelter = rapid ? "#b43d25" : blue;
    if (rapid) box(-6.45, 1.89, -0.34, 3.65, 0.13, 1.08, shelter, sun, slab);
    for (const off of rapid ? [-6.26, -3] : [-6.26]) {
      ink(
        [
          [off, 0.19, 0.3],
          [off, 2, 0.3],
        ],
        slab,
        0.089,
      );
    }
    disk(-6.26, 2.26, 0.31, 0.36, shelter, slab);
    sign(-6.26, 2.26, 0.32, "B", 0.4);
    const busX = -8.42 + progress * (rapid ? 5.3 : 2.6);
    bus(busX, 1.05, rapid);

    tree(-9.01, 5.52, 3);
    tree(8.62, 5.58, 8);
    front(-3.04, -0.47, 6.22, 6.08, 0.52, slab);
    sign(0, -0.21, 6.23, "UTICA AVENUE", 0.36);
    followMaya(busX);
  }
  function describeRide() {
    let text;
    if (choice === "B") {
      text =
        progress < 0.64
          ? "Maya enters the new station at Avenue N."
          : "The 4 takes Maya straight to Fulton Street.";
    } else if (choice === "C") {
      text =
        progress < 0.5
          ? "Maya rides the rapid bus up Utica Avenue."
          : "At Church Avenue, Maya switches to the extended 4.";
    } else if (choice === "A") {
      text =
        "The rapid bus has a dedicated lane. Maya changes to the A in Brooklyn.";
    } else {
      text = "Maya takes the B46, then switches to the B6 and the 5 train.";
    }
    if (caption.textContent !== text) caption.textContent = text;
  }
  function followMaya(busX) {
    const home = [-8.3, 0.23, 0.79];
    const entrance = [2.5, 0.23, 0.1];
    const platform = [2.5, -1.78, 6.25];
    const subwayExit = [9.5, -1.78, 6.25];
    const busSeat = [busX + 2.15, 1.5, 2.68];
    const ride =
      choice === "B"
        ? [home, entrance, platform, subwayExit]
        : choice === "C"
          ? [home, busSeat, entrance, platform, subwayExit]
          : [home, busSeat];
    const position = progress * (ride.length - 1);
    const step = Math.min(ride.length - 2, Math.floor(position));
    const dot = ride[step].map(
      (v, axis) => v + (ride[step + 1][axis] - v) * (position - step),
    );
    const seen = [...ride.slice(0, step + 1), dot];
    ink(seen, light, 0.27);
    ink(seen, red, 0.14);
    disk(...dot, 0.25, red, light);
    const [x, y] = xy(dot);
    const size = Math.max(11, Math.min(17, unit * 0.75));
    c.font = "700 " + size + "px DM, sans-serif";
    const label = c.measureText("Maya").width + 17;
    c.fillStyle = slab;
    c.fillRect(x - label / 2, y - size - 21, label, size + 9);
    c.fillStyle = light;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("Maya", x, y - size / 2 - 16);
  }
  function choose(selected, animate = true) {
    choice = selected;
    manualView = false;
    document
      .querySelectorAll("[data-model]")
      .forEach((button) =>
        button.setAttribute("aria-pressed", button.dataset.model === choice),
      );
    cancelAnimationFrame(frame);
    results();
    if (!animate || reducedMotion.matches) {
      progress = 1;
      get("reformResult").style.visibility = "visible";
      describeRide();
      drawBlock();
      return;
    }
    progress = 0;
    get("reformResult").style.visibility = "hidden";
    const initialAngle = angle;
    const initialLift = lift;
    const rail = choice === "B" || choice === "C";
    const began = performance.now();
    const tick = (now) => {
      progress = clamp((now - began) / 1800, 0, 1);
      if (!manualView) {
        angle = initialAngle + ((rail ? 0.16 : 0.39) - initialAngle) * progress;
        lift = initialLift + ((rail ? 0.29 : 0.39) - initialLift) * progress;
      }
      describeRide();
      drawBlock();
      if (progress < 1) frame = requestAnimationFrame(tick);
      else get("reformResult").style.visibility = "visible";
    };
    frame = requestAnimationFrame(tick);
  }
  function rotate(x, y = 0) {
    manualView = true;
    angle = clamp(x, 0.06, 0.86);
    lift = clamp(y || lift, 0.18, 0.66);
    drawBlock();
  }
  scene.onpointerdown = (e) => {
    scene.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, angle, lift];
  };
  scene.onpointermove = (e) => {
    if (drag)
      rotate(
        drag[2] + (e.clientX - drag[0]) * 0.004,
        drag[3] + (e.clientY - drag[1]) * 0.004,
      );
  };
  scene.onpointerup =
    scene.onlostpointercapture =
    scene.onpointercancel =
      () => (drag = null);
  scene.onkeydown = (e) => {
    const step = {
      ArrowLeft: [-0.08, 0],
      ArrowRight: [0.08, 0],
      ArrowUp: [0, 0.05],
      ArrowDown: [0, -0.05],
    }[e.key];
    if (step) {
      e.preventDefault();
      rotate(angle + step[0], lift + step[1]);
    }
  };
  get("frontView").onclick = () => rotate(0.39, 0.39);
  document
    .querySelectorAll("[data-model]")
    .forEach((btn) => (btn.onclick = () => choose(btn.dataset.model)));
  new ResizeObserver(drawBlock).observe(scene);
  function enterStreet() {
    if (location.hash === "#reform") choose(choice, false);
    else cancelAnimationFrame(frame);
  }
  window.addEventListener("hashchange", enterStreet);
  enterStreet();
  get("fundPlan").addEventListener("click", () => {
    t = 45;
    id = "BK1801";
    tract = null;
    project = choice === "base" ? "B" : choice;
    goal = "closure";
    plan = choice;
    budget = choice === "base" ? 7000 : DB.projects[choice].cost;
  });
})();
