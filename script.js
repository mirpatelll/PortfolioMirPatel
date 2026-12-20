(function () {
  "use strict";
  document.documentElement.classList.remove("no-js");

  /* ---------- Header + mobile nav ---------- */
  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("nav-menu");

  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("is-open", open);
    if (open) header.classList.add("is-scrolled"); else onScroll();
  }
  if (toggle && menu) {
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (menu.classList.contains("is-open") && !header.contains(e.target)) setMenu(false);
    });
    var mq = window.matchMedia("(min-width: 860px)");
    var onMq = function (ev) { if (ev.matches) setMenu(false); };
    if (mq.addEventListener) mq.addEventListener("change", onMq); else if (mq.addListener) mq.addListener(onMq);
  }
  function onScroll() {
    if (!header) return;
    var open = menu && menu.classList.contains("is-open");
    header.classList.toggle("is-scrolled", open || window.scrollY > 40);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Copy email ---------- */
  var copyBtn = document.querySelector(".copy-btn");
  function fallbackCopy(text, cb) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) { window.prompt("Copy this email:", text); }
    document.body.removeChild(ta);
  }
  if (copyBtn) {
    var original = copyBtn.textContent;
    copyBtn.addEventListener("click", function () {
      var value = copyBtn.getAttribute("data-copy");
      var done = function () {
        copyBtn.textContent = "Copied";
        copyBtn.classList.add("is-copied");
        setTimeout(function () { copyBtn.textContent = original; copyBtn.classList.remove("is-copied"); }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, function () { fallbackCopy(value, done); });
      } else { fallbackCopy(value, done); }
    });
  }

  /* ---------- Active nav link ---------- */
  var navAnchors = Array.prototype.slice.call(document.querySelectorAll(".nav-links a[href^='#']"));
  var sections = navAnchors.map(function (a) { return document.querySelector(a.getAttribute("href")); }).filter(Boolean);
  function setActive(id) {
    navAnchors.forEach(function (a) {
      var on = a.getAttribute("href") === "#" + id;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  if ("IntersectionObserver" in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    sections.forEach(function (s) { spy.observe(s); });
    window.addEventListener("scroll", function () { if (window.scrollY < 300) setActive(""); }, { passive: true });
  }

  /* ---------- Reveal on scroll ---------- */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var io = null;
  if ("IntersectionObserver" in window && !reduceMotion) {
    io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); obs.unobserve(entry.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
  }
  function reveal(el) { if (io) io.observe(el); else el.classList.add("is-visible"); }
  document.querySelectorAll(".reveal").forEach(reveal);

  /* ---------- Helpers ---------- */
  function timeAgo(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    var units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (var i = 0; i < units.length; i++) {
      var n = Math.floor(s / units[i][1]);
      if (n >= 1) return n + " " + units[i][0] + (n > 1 ? "s" : "") + " ago";
    }
    return "just now";
  }
  function cachedJSON(url, ttlMs) {
    var key = "gh:" + url;
    try {
      var hit = JSON.parse(sessionStorage.getItem(key) || "null");
      if (hit && Date.now() - hit.t < ttlMs) return Promise.resolve(hit.d);
    } catch (e) {}
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
      return d;
    });
  }

  /* ---------- Live status: is each app reachable right now? ---------- */
  var statusEls = Array.prototype.slice.call(document.querySelectorAll("[data-status-url]"));
  function ping(url) {
    var ctrl = "AbortController" in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    return fetch(url, { mode: "no-cors", cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function () { clearTimeout(timer); return true; }, function () { clearTimeout(timer); return false; });
  }
  if (statusEls.length && window.fetch) {
    Promise.all(statusEls.map(function (el) {
      return ping(el.getAttribute("data-status-url")).then(function (up) {
        if (up) { el.hidden = false; el.title = "Reachable when this page loaded"; }
        return up;
      });
    })).then(function (results) {
      var up = results.filter(Boolean).length;
      var total = results.length;
      var line = document.querySelector("[data-live-summary]");
      if (!line || up === 0) return;
      line.querySelector("[data-live-text]").textContent =
        up === total ? "All " + total + " of my live apps are online right now" : up + " of " + total + " live apps online right now";
      line.hidden = false;
    });
  }

  /* ---------- Live GitHub data ---------- */
  var USER = "mirpatelll";
  var PROJECTS = {
    "mirpatelll/PortfolioMirPatel": "This portfolio",
    "mirpatelll/ColorCanyonUtah": "Color Canyon RV Resort",
    "mirpatelll/FinalProject_Battleship": "Multiplayer Battleship",
    "nando727/TeamTeam-4910-Project": "Good Driver Rewards Platform"
  };
  var LANG = { JavaScript: "#F1E05A", Python: "#3572A5", HTML: "#E34C26", CSS: "#563D7C", TypeScript: "#3178C6", PHP: "#4F5D95", Dart: "#00B4AB", Java: "#B07219" };
  var REPO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7h6"/></svg>';
  var TTL = 15 * 60 * 1000;
  var ghSection = document.querySelector("[data-github]");

  if (window.fetch) {
    Promise.all([
      cachedJSON("https://api.github.com/users/" + USER, TTL),
      cachedJSON("https://api.github.com/users/" + USER + "/repos?sort=pushed&per_page=100", TTL),
      cachedJSON("https://api.github.com/repos/nando727/TeamTeam-4910-Project", TTL).catch(function () { return null; })
    ]).then(function (res) {
      var user = res[0], repos = res[1], team = res[2];
      if (!user || !Array.isArray(repos) || !repos.length) return;
      var all = repos.slice();
      if (team && team.full_name) all.push(team);

      // "Updated X ago" on project cards
      document.querySelectorAll("[data-repo]").forEach(function (el) {
        var name = el.getAttribute("data-repo");
        var r = all.filter(function (x) { return x.full_name === name; })[0];
        if (r && r.pushed_at) { el.textContent = "Updated " + timeAgo(r.pushed_at); el.hidden = false; }
      });

      if (!ghSection) return;
      var picked = all.filter(function (r) { return PROJECTS[r.full_name] && r.pushed_at; })
        .sort(function (a, b) { return new Date(b.pushed_at) - new Date(a.pushed_at); });
      if (!picked.length) return;

      var latest = repos.reduce(function (m, r) { return r.pushed_at && (!m || r.pushed_at > m) ? r.pushed_at : m; }, null);
      ghSection.querySelector('[data-gh="repos"]').textContent = String(user.public_repos);
      ghSection.querySelector('[data-gh="last"]').textContent = latest ? timeAgo(latest) : "";

      var list = ghSection.querySelector('[data-gh="list"]');
      picked.forEach(function (r) {
        var li = document.createElement("li");
        li.className = "gh-item";
        var a = document.createElement("a");
        a.href = r.html_url; a.target = "_blank"; a.rel = "noopener";
        var icon = document.createElement("span"); icon.className = "gh-icon"; icon.innerHTML = REPO_ICON;
        var mid = document.createElement("span");
        var name = document.createElement("span"); name.className = "gh-name"; name.textContent = PROJECTS[r.full_name];
        var meta = document.createElement("span"); meta.className = "gh-meta";
        if (r.language) {
          var lang = document.createElement("span"); lang.className = "gh-lang"; lang.textContent = r.language;
          lang.style.setProperty("--lang", LANG[r.language] || "#94A3B8");
          meta.appendChild(lang);
        }
        var slug = document.createElement("span"); slug.textContent = r.full_name.split("/")[0] === USER ? "Owner" : "Team repo";
        meta.appendChild(slug);
        mid.appendChild(name); mid.appendChild(meta);
        var when = document.createElement("span"); when.className = "gh-when"; when.textContent = "Pushed " + timeAgo(r.pushed_at);
        a.appendChild(icon); a.appendChild(mid); a.appendChild(when);
        li.appendChild(a);
        list.appendChild(li);
      });
      ghSection.hidden = false;
      ghSection.querySelectorAll(".reveal").forEach(reveal);
    }).catch(function () { /* leave the section hidden: no fake data */ });
  }
})();
