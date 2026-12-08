(() => {
  const root = document.documentElement;
  const store = (s) => ({
    get: (k) => { try { return s.getItem(k); } catch { return null; } },
    put: (k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, v); } catch {} },
  });
  const local = store(window.localStorage);
  const session = store(window.sessionStorage);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  const head = document.querySelector(".site-head");
  if (head) {
    const onScroll = () => head.classList.toggle("scrolled", scrollY > 8);
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const menu = head.querySelector(".menu-btn");
    const setOpen = (open) => { menu.setAttribute("aria-expanded", String(open)); head.classList.toggle("open", open); };
    menu?.addEventListener("click", () => setOpen(menu.getAttribute("aria-expanded") !== "true"));
    head.querySelectorAll(".nav a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && head.classList.contains("open")) { setOpen(false); menu.focus(); }
    });
  }

  const themeBtn = document.querySelector(".theme-btn");
  if (themeBtn) {
    const themes = ["auto", "light", "dark"];
    const labels = themeBtn.dataset.labels.split("|");
    const base = themeBtn.getAttribute("aria-label").split(":")[0];
    const show = () => {
      const label = labels[themes.indexOf(root.dataset.theme || "auto")];
      themeBtn.querySelector(".theme-l").textContent = label;
      themeBtn.setAttribute("aria-label", `${base}: ${label}`);
    };
    themeBtn.addEventListener("click", () => {
      const next = themes[(themes.indexOf(root.dataset.theme || "auto") + 1) % themes.length];
      const apply = () => {
        if (next === "auto") delete root.dataset.theme; else root.dataset.theme = next;
        local.put("theme", next === "auto" ? null : next);
        show();
        document.dispatchEvent(new CustomEvent("themechange"));
      };
      if (document.startViewTransition && !reduce.matches) document.startViewTransition(apply); else apply();
    });
    show();
  }

  const split = (el) => {
    el.setAttribute("aria-label", el.textContent.trim().replace(/\s+/g, " "));
    const parts = [];
    el.childNodes.forEach((node) => {
      if (node.nodeType === 3) node.textContent.split(/(\s+)/).forEach((t) => t && parts.push(/^\s+$/.test(t) ? " " : t));
      else parts.push(node.cloneNode(true));
    });
    el.textContent = "";
    let i = 0;
    parts.forEach((part) => {
      if (part === " ") { el.append(" "); return; }
      const outer = document.createElement("span");
      const inner = document.createElement("span");
      outer.className = "w";
      outer.setAttribute("aria-hidden", "true");
      inner.style.setProperty("--i", i++);
      inner.append(part);
      outer.append(inner);
      el.append(outer);
    });
    el.classList.add("split");
    return el;
  };
  const items = [...document.querySelectorAll("[data-reveal]"), ...[...document.querySelectorAll("[data-split]")].map(split)];
  if (items.length && "IntersectionObserver" in window) {
    root.classList.add("reveal-ready");
    const intro = document.querySelector("[data-intro]");
    const first = intro ? items.filter((el) => intro.contains(el)) : [];
    const frame = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));
    if (first.length) {
      if (session.get("intro") || reduce.matches) {
        first.forEach((el) => el.classList.add("no-anim", "in"));
        frame(() => first.forEach((el) => el.classList.remove("no-anim")));
      } else {
        frame(() => first.forEach((el) => el.classList.add("in")));
      }
      session.put("intro", "1");
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.filter((el) => !first.includes(el)).forEach((el) => io.observe(el));
  }

  addEventListener("pageswap", (event) => {
    if (!event.viewTransition || !event.activation?.entry?.url) return;
    const to = new URL(event.activation.entry.url);
    const link = [...document.querySelectorAll("a.row, .list a")].find((a) => a.origin === to.origin && a.pathname === to.pathname);
    if (!link) return;
    const title = link.querySelector(".row-title") || link;
    title.style.viewTransitionName = "title";
    event.viewTransition.finished.finally(() => { title.style.viewTransitionName = ""; });
  });
  addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) return;
    const from = window.navigation?.activation?.from?.url;
    const h1 = document.querySelector(".article > header h1");
    if (!h1 || !from || new URL(from).origin !== location.origin) return;
    h1.style.viewTransitionName = "title";
    event.viewTransition.finished.finally(() => { h1.style.viewTransitionName = ""; });
  });

  const ws = document.getElementById("workshop");
  const mode = ws?.querySelector(".ws-mode");
  if (ws && mode) {
    const toggle = mode.querySelector("[data-ws-toggle]");
    const [toClassic, to3d] = toggle.dataset.labels.split("|");
    const webgl = () => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } };
    let api = null;
    let busy = false;
    const stylesheet = () => new Promise((resolve) => {
      if (document.getElementById("ws-css")) return resolve();
      const link = Object.assign(document.createElement("link"), { id: "ws-css", rel: "stylesheet", href: "/assets/css/workshop.css" });
      link.onload = link.onerror = () => resolve();
      document.head.append(link);
    });
    const start = async () => {
      busy = true;
      ws.classList.add("ws-on");
      toggle.textContent = toClassic;
      try {
        const [m] = await Promise.all([import("/assets/js/workshop.js"), stylesheet()]);
        if (!busy) return;
        api = m.start(ws, JSON.parse(document.getElementById("ws-data").textContent));
      } catch (error) {
        ws.classList.remove("ws-on", "ws-ready");
        mode.hidden = true;
        console.warn(error);
      }
      busy = false;
    };
    const stop = () => {
      busy = false;
      api?.destroy();
      api = null;
      ws.classList.remove("ws-on", "ws-ready");
      toggle.textContent = to3d;
    };
    if (!reduce.matches && !navigator.connection?.saveData && webgl()) {
      mode.hidden = false;
      toggle.addEventListener("click", () => {
        if (api || busy) { stop(); local.put("ws", "classic"); } else { local.put("ws", null); start(); }
      });
      if (local.get("ws") === "classic") toggle.textContent = to3d; else start();
    }
  }

  if (document.querySelector("[data-trace]")) import("/assets/js/trace.js").catch((error) => console.warn(error));

  const links = [...document.querySelectorAll(".toc a")];
  if (!links.length || !("IntersectionObserver" in window)) return;
  const heads = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  let atEnd = false;
  const mark = () => {
    let current = 0;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.3) current = i; });
    if (atEnd) current = heads.length - 1;
    links.forEach((a, i) => (i === current ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
  };
  const observer = new IntersectionObserver(mark, { rootMargin: "0px 0px -70% 0px" });
  heads.forEach((h) => observer.observe(h));
  const footer = document.querySelector(".site-foot");
  if (footer) new IntersectionObserver(([entry]) => { atEnd = entry.isIntersecting; mark(); }, { threshold: 0.1 }).observe(footer);
  mark();
})();
