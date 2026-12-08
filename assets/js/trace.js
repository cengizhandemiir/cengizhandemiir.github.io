const NS = "http://www.w3.org/2000/svg";
const DRAW = 0.6;

const svgEl = (name, attrs, parent) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent?.append(node);
  return node;
};

function mount(fig) {
  const lanes = fig.dataset.lanes.split("|");
  const list = fig.querySelector(".trace-steps");
  const steps = [...list.children].map((li) => ({
    li, at: +li.dataset.at, from: +li.dataset.from, to: +li.dataset.to, label: li.dataset.label || "",
    kind: li.classList.contains("err") ? "err" : li.classList.contains("ok") ? "ok" : "",
  }));
  const W = 560, pad = 54, top = 46, gap = 36;
  const H = top + 26 + steps.length * gap;
  const x = (i) => pad + i * ((W - 2 * pad) / (lanes.length - 1));
  const y = (i) => top + 22 + i * gap;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" });
  const heads = lanes.map((name, i) => {
    svgEl("line", { class: "lane", x1: x(i), x2: x(i), y1: top - 6, y2: H - 8 }, svg);
    const text = svgEl("text", { class: "lane-h", x: x(i), y: top - 16, "text-anchor": "middle" }, svg);
    text.textContent = name;
    return text;
  });
  const now = svgEl("line", { class: "now", x1: 10, x2: W - 10, y1: y(0), y2: y(0) }, svg);
  const marks = steps.map((s, i) => {
    const g = svgEl("g", { opacity: 0 }, svg);
    const Y = y(i);
    const self = s.from === s.to;
    const cls = self ? "self" : s.kind;
    let d, len, tip, lx, ly, anchor;
    if (self) {
      const X = x(s.from);
      d = `M${X} ${Y - 9} h24 v18 h-18`;
      len = 60;
      tip = `${X + 2},${Y + 9} ${X + 9},${Y + 5} ${X + 9},${Y + 13}`;
      lx = X + 30; ly = Y + 4; anchor = "start";
    } else {
      const dir = Math.sign(s.to - s.from);
      const end = x(s.to) - dir * 7;
      d = `M${x(s.from)} ${Y} H${end}`;
      len = Math.abs(end - x(s.from));
      tip = `${x(s.to) - dir * 1},${Y} ${x(s.to) - dir * 9},${Y - 4.5} ${x(s.to) - dir * 9},${Y + 4.5}`;
      lx = (x(s.from) + x(s.to)) / 2; ly = Y - 7; anchor = "middle";
    }
    const path = svgEl("path", { class: `msg ${cls}`, d }, g);
    path.style.strokeDasharray = len;
    const head = svgEl("polygon", { class: `head ${cls}`, points: tip, opacity: 0 }, g);
    const label = svgEl("text", { class: `lbl ${s.kind}`, x: lx, y: ly, "text-anchor": anchor }, g);
    label.textContent = s.label;
    const pkt = self ? null : svgEl("circle", { class: "pkt", r: 3.5, cx: x(s.from), cy: Y }, g);
    return { g, path, head, pkt, len, x0: x(s.from), x1: self ? 0 : x(s.to) - Math.sign(s.to - s.from) * 7 };
  });
  fig.querySelector(".trace-lanes").append(svg);

  const ctl = fig.querySelector(".trace-ctl");
  const playBtn = ctl.querySelector('[data-act="play"]');
  const speedBtn = ctl.querySelector('[data-act="speed"]');
  const playLabels = playBtn.dataset.labels.split("|");
  const clock = fig.querySelector(".trace-clock");
  const lang = document.documentElement.lang;
  const unit = fig.dataset.unit || "s";
  const fmt = (v) => `${v.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${unit}`;
  const end = steps.at(-1).at;
  const total = end + DRAW + 0.8;
  let t = 0, speed = 1, playing = false, last = 0, raf = 0, cur = -1, userPaused = false, visible = false;

  const follow = (li) => {
    if (list.scrollHeight <= list.clientHeight + 1) return;
    const offset = li.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTo({ top: Math.max(0, offset - list.clientHeight / 2 + li.offsetHeight / 2), behavior: "smooth" });
  };

  const render = () => {
    let next = -1;
    steps.forEach((s, i) => {
      const on = t >= s.at;
      const p = Math.min(1, Math.max(0, (t - s.at) / DRAW));
      const m = marks[i];
      if (on) next = i;
      m.g.setAttribute("opacity", on ? 1 : 0);
      m.path.style.strokeDashoffset = m.len * (1 - p);
      m.head.setAttribute("opacity", p >= 1 ? 1 : 0);
      if (m.pkt) {
        m.pkt.setAttribute("cx", m.x0 + (m.x1 - m.x0) * p);
        m.pkt.setAttribute("opacity", on && p < 1 ? 1 : 0);
      }
      s.li.classList.toggle("seen", on);
    });
    if (next !== cur) {
      cur = next;
      steps.forEach((s, i) => s.li.classList.toggle("cur", i === cur));
      heads.forEach((h, i) => h.classList.toggle("on", cur >= 0 && (steps[cur].from === i || steps[cur].to === i)));
      if (cur >= 0 && visible) follow(steps[cur].li);
    }
    const span = cur < 0 ? 0 : cur + 1 < steps.length ? Math.min(1, (t - steps[cur].at) / (steps[cur + 1].at - steps[cur].at)) : 0;
    const ny = cur < 0 ? y(0) - gap / 2 : y(cur) + span * gap;
    now.setAttribute("y1", ny);
    now.setAttribute("y2", ny);
    clock.textContent = `${fmt(Math.min(t, end))} / ${fmt(end)}`;
    fig.classList.toggle("done", t >= total);
  };

  const tick = (stamp) => {
    t += Math.min(0.1, (stamp - last) / 1000) * speed;
    last = stamp;
    if (t >= total) { t = total; render(); setPlaying(false); return; }
    render();
    raf = requestAnimationFrame(tick);
  };
  const setPlaying = (on) => {
    playing = on;
    playBtn.textContent = playLabels[on ? 1 : 0];
    cancelAnimationFrame(raf);
    if (!on) return;
    if (t >= total) t = 0;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  playBtn.addEventListener("click", () => { userPaused = playing; setPlaying(!playing); });
  ctl.querySelector('[data-act="restart"]').addEventListener("click", () => { t = 0; userPaused = false; render(); setPlaying(true); });
  speedBtn.addEventListener("click", () => {
    speed = speed === 1 ? 2 : 1;
    speedBtn.setAttribute("aria-pressed", String(speed === 2));
  });

  fig.classList.add("live");
  render();
  let started = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) { started = true; setPlaying(true); }
    else if (visible && !userPaused && t < total && !playing) setPlaying(true);
    else if (!visible && playing) setPlaying(false);
  }, { threshold: 0.35 }).observe(fig);
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.querySelectorAll("[data-trace]").forEach(mount);
