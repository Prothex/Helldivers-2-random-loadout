(function () {
  "use strict";

  var DATA = window.STRATAGEM_DATA;
  var SLOTS = 4;
  var STORAGE_KEY = "stratagem-randomizer:v1";

  var TYPE_LABEL = {
    support: "Support weapon",
    backpack: "Backpack",
    vehicle: "Vehicle",
    orbital: "Orbital",
    eagle: "Eagle",
    sentry: "Sentry",
    emplacement: "Emplacement"
  };

  var groupName = {};
  DATA.groups.forEach(function (g) { groupName[g.id] = g.name; });
  DATA.stratagems.forEach(function (s, i) { s.id = i; });

  // ---- State -------------------------------------------------------------
  // `disabled` holds names of stratagems removed from the pool, so stratagems
  // added to data.js later are in the pool by default.
  var state = { mode: "restricted", disabled: {}, open: {} };
  var loadout = [];

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved) {
        if (saved.mode === "pure" || saved.mode === "restricted") state.mode = saved.mode;
        (saved.disabled || []).forEach(function (n) { state.disabled[n] = true; });
      }
    } catch (e) { /* storage unavailable: use defaults */ }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: state.mode,
        disabled: Object.keys(state.disabled)
      }));
    } catch (e) { /* ignore */ }
  }

  function inPool(s) { return !state.disabled[s.name]; }
  function pool() { return DATA.stratagems.filter(inPool); }

  // ---- Rules -------------------------------------------------------------
  // Restricted mode: at most one support weapon, one item using the backpack slot
  // (backpacks and support weapons that come with a backpack), one vehicle.
  function fits(candidate, others) {
    if (state.mode === "pure") return true;
    var support = 0, backpack = 0, vehicle = 0;
    others.concat([candidate]).forEach(function (s) {
      if (s.type === "support") support++;
      if (s.bp) backpack++;
      if (s.type === "vehicle") vehicle++;
    });
    return support <= 1 && backpack <= 1 && vehicle <= 1;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function roll() {
    var picked = [];
    shuffle(pool()).forEach(function (s) {
      if (picked.length < SLOTS && fits(s, picked)) picked.push(s);
    });
    loadout = shuffle(picked);
    renderLoadout(null);
    if (picked.length < SLOTS) {
      setMessage(picked.length === 0
        ? "The pool is empty. Turn some stratagems on below."
        : "Only " + picked.length + " stratagem" + (picked.length === 1 ? "" : "s") +
          " could be picked from the current pool" + (state.mode === "restricted" ? " with restricted rules." : "."));
    } else {
      setMessage("");
    }
  }

  function rerollSlot(index) {
    var others = loadout.filter(function (_, i) { return i !== index; });
    var taken = {};
    loadout.forEach(function (s) { taken[s.id] = true; });
    var options = pool().filter(function (s) { return !taken[s.id] && fits(s, others); });
    if (!options.length) {
      setMessage("No other stratagem fits that slot with the current pool.");
      return;
    }
    loadout[index] = options[Math.floor(Math.random() * options.length)];
    setMessage("");
    renderLoadout(index);
  }

  // ---- Rendering ---------------------------------------------------------
  var el = {
    loadout: document.getElementById("loadout"),
    groups: document.getElementById("groups"),
    count: document.getElementById("pool-count"),
    message: document.getElementById("message")
  };

  function setMessage(text) { el.message.textContent = text; }

  function icon(s, size) {
    var img = document.createElement("img");
    img.src = "icons/" + s.icon;
    img.alt = "";
    img.width = size; img.height = size;
    img.loading = "lazy";
    return img;
  }

  function renderLoadout(only) {
    el.loadout.textContent = "";
    for (var i = 0; i < SLOTS; i++) {
      var li = document.createElement("li");
      var s = loadout[i];
      if (!s) {
        li.className = "slot empty";
        li.textContent = "?";
        el.loadout.appendChild(li);
        continue;
      }
      li.className = "slot" + (only === null || only === i ? " pop" : "");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", s.name + ", " + TYPE_LABEL[s.type] + ". Reroll this slot");
      btn.dataset.index = i;
      var img = icon(s, 72);
      img.loading = "eager";
      var name = document.createElement("span");
      name.className = "name"; name.textContent = s.name;
      var tag = document.createElement("span");
      tag.className = "tag " + s.type; tag.textContent = TYPE_LABEL[s.type];
      var src = document.createElement("span");
      src.className = "src"; src.textContent = s.source === "ship" ? "Base game" : groupName[s.source];
      btn.append(img, name, tag, src);
      li.appendChild(btn);
      el.loadout.appendChild(li);
    }
  }

  function renderGroups() {
    el.groups.textContent = "";
    DATA.groups.forEach(function (g) {
      var items = DATA.stratagems.filter(function (s) { return s.source === g.id; });
      var box = document.createElement("div");
      box.className = "group";
      box.dataset.group = g.id;

      var head = document.createElement("div");
      head.className = "group-head";
      var label = document.createElement("label");
      var all = document.createElement("input");
      all.type = "checkbox";
      all.className = "group-check";
      var title = document.createElement("span");
      title.textContent = g.name;
      var count = document.createElement("span");
      count.className = "count";
      label.append(all, title, count);

      var bodyId = "group-" + g.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "toggle";
      toggle.setAttribute("aria-controls", bodyId);
      head.append(label, toggle);

      var body = document.createElement("div");
      body.className = "group-body";
      body.id = bodyId;
      items.forEach(function (s) {
        var row = document.createElement("label");
        row.className = "item";
        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "item-check";
        cb.dataset.id = s.id;
        var txt = document.createElement("span");
        txt.textContent = s.name;
        row.append(cb, icon(s, 26), txt);
        body.appendChild(row);
      });

      box.append(head, body);
      el.groups.appendChild(box);
    });
    syncChecks();
  }

  // Reflect state into checkboxes, counts and collapsed sections.
  function syncChecks() {
    DATA.groups.forEach(function (g) {
      var box = el.groups.querySelector('[data-group="' + CSS.escape(g.id) + '"]');
      var items = DATA.stratagems.filter(function (s) { return s.source === g.id; });
      var on = items.filter(inPool).length;
      var gc = box.querySelector(".group-check");
      gc.checked = on === items.length;
      gc.indeterminate = on > 0 && on < items.length;
      box.querySelector(".count").textContent = on + "/" + items.length;
      box.querySelectorAll(".item-check").forEach(function (cb) {
        cb.checked = inPool(DATA.stratagems[cb.dataset.id]);
      });
      var open = !!state.open[g.id];
      box.querySelector(".group-body").hidden = !open;
      var t = box.querySelector(".toggle");
      t.textContent = open ? "Hide" : "Show";
      t.setAttribute("aria-expanded", String(open));
    });
    el.count.textContent = pool().length + " of " + DATA.stratagems.length + " in pool";
  }

  // ---- Events ------------------------------------------------------------
  document.getElementById("roll").addEventListener("click", roll);

  el.loadout.addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-index]");
    if (btn) rerollSlot(Number(btn.dataset.index));
  });

  document.querySelectorAll('input[name="mode"]').forEach(function (r) {
    r.checked = r.value === state.mode;
    r.addEventListener("change", function () {
      state.mode = r.value;
      save();
    });
  });

  el.groups.addEventListener("change", function (e) {
    var t = e.target;
    if (t.classList.contains("item-check")) {
      var s = DATA.stratagems[t.dataset.id];
      if (t.checked) delete state.disabled[s.name]; else state.disabled[s.name] = true;
    } else if (t.classList.contains("group-check")) {
      var gid = t.closest(".group").dataset.group;
      DATA.stratagems.forEach(function (s) {
        if (s.source !== gid) return;
        if (t.checked) delete state.disabled[s.name]; else state.disabled[s.name] = true;
      });
    } else {
      return;
    }
    save();
    syncChecks();
  });

  el.groups.addEventListener("click", function (e) {
    var t = e.target.closest(".toggle");
    if (!t) return;
    var gid = t.closest(".group").dataset.group;
    state.open[gid] = !state.open[gid];
    syncChecks();
  });

  document.querySelector(".pool-actions").addEventListener("click", function (e) {
    var action = e.target.dataset && e.target.dataset.action;
    if (!action) return;
    state.disabled = {};
    DATA.stratagems.forEach(function (s) {
      if (action === "none" || (action === "base" && s.source !== "ship")) state.disabled[s.name] = true;
    });
    save();
    syncChecks();
  });

  // ---- Init --------------------------------------------------------------
  load();
  document.querySelectorAll('input[name="mode"]').forEach(function (r) { r.checked = r.value === state.mode; });
  renderGroups();
  renderLoadout(null);
})();
