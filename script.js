/**
 * Jurassic Explorer Encyclopedia
 * Front-end logic © 2026 John Fred B. Delos Santos
 */

const main = document.getElementById("main");
const dinoGrid = document.getElementById("dinoGrid");
const resultsInfo = document.getElementById("resultsInfo");
const activeFiltersEl = document.getElementById("activeFilters");

const searchInput = document.getElementById("searchInput");
const filterMenu = document.querySelector(".filter-menu");
const periodButtons = document.querySelectorAll("[data-period]");
const catalogView = document.getElementById("catalogView");
const specimenView = document.getElementById("specimenView");
const compareView = document.getElementById("compareView");
const compareTray = document.getElementById("compareTray");
const compareSlots = document.getElementById("compareSlots");
const compareCount = document.getElementById("compareCount");
const compareStatus = document.getElementById("compareStatus");
const comparePicker = document.getElementById("comparePicker");
const compareChoice = document.getElementById("compareChoice");
const openCompare = document.getElementById("openCompare");
const dietFilter = document.getElementById("dietFilter");
const sizeFilter = document.getElementById("sizeFilter");
const sortSelect = document.getElementById("sortSelect");
const favoritesOnly = document.getElementById("favoritesOnly");
const favoritesView = document.getElementById("favoritesView");
const favoritesGrid = document.getElementById("favoritesGrid");
const favoritesCount = document.getElementById("favoritesCount");
const favoritesStatus = document.getElementById("favoritesStatus");
const undoFavorite = document.getElementById("undoFavorite");
const resetBtn = document.getElementById("resetBtn");

const compareResult = document.getElementById("compareResult");

const state = {
  dinosaurs: [],
  period: "All",
  comparison: [null, null],
  favorites: getFavorites(),
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  try {
    const response = await fetch("dinosaurs.json");
    if (!response.ok) throw new Error("Could not load specimen data.");

    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error("Specimen data is empty.");
    state.dinosaurs = data;
  } catch {
    showErrorState();
    return;
  }

  document.querySelector(".catalog-tools").hidden = false;
  bindEvents();
  updateDisplay();
  renderRoute();
}

function bindEvents() {
  // Debounced search feels smoother
  document.querySelector(".skip-link").addEventListener("click", (event) => {
    event.preventDefault();
    main.focus();
  });
  const debouncedUpdate = debounce(updateDisplay, 120);
  searchInput.addEventListener("input", debouncedUpdate);

  window.addEventListener("hashchange", renderRoute);
  main.addEventListener("focusin", (event) => keepAboveTray(event.target));
  periodButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.period = button.dataset.period;
      updateDisplay();
    });
  });
  dietFilter.addEventListener("change", updateDisplay);
  sizeFilter.addEventListener("change", updateDisplay);
  sortSelect.addEventListener("change", updateDisplay);
  filterMenu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !filterMenu.open) return;
    event.preventDefault();
    filterMenu.open = false;
    filterMenu.querySelector("summary").focus();
  });
  favoritesOnly.addEventListener("change", updateDisplay);

  favoritesGrid.addEventListener("click", (event) => {
    const remove = event.target.closest(".remove-favorite");
    if (remove) {
      const buttons = [...favoritesGrid.querySelectorAll(".remove-favorite")];
      const index = buttons.indexOf(remove);
      const dino = state.dinosaurs.find((item) => item.id === remove.dataset.id);
      toggleFavorite(dino.id);
      undoFavorite.dataset.id = dino.id;
      undoFavorite.hidden = false;
      favoritesStatus.textContent = dino.name + " removed from Favorites.";
      const remaining = favoritesGrid.querySelectorAll(".remove-favorite");
      (remaining[index] || remaining[index - 1] || undoFavorite).focus();
    }
    const compare = event.target.closest(".compare-btn");
    if (compare) toggleComparison(compare);
  });

  undoFavorite.addEventListener("click", () => {
    const id = undoFavorite.dataset.id;
    if (!state.favorites.includes(id)) toggleFavorite(id);
    undoFavorite.hidden = true;
    const restored = favoritesGrid.querySelector('[data-id="' + id + '"]');
    favoritesStatus.textContent = restored
      ? state.dinosaurs.find((dino) => dino.id === id).name + " restored to Favorites."
      : "";
    (restored || document.getElementById("favoritesTitle")).focus();
  });

  compareSlots.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const slot = Number(button.dataset.slot);
    if (button.dataset.action === "remove") {
      changeComparison(slot, null);
      focusSlot(slot);
    } else {
      showComparePicker(slot);
    }
  });

  comparePicker.addEventListener("submit", (event) => {
    event.preventDefault();
    const slot = Number(comparePicker.dataset.slot);
    if (!compareChoice.value) return;
    changeComparison(slot, compareChoice.value);
    focusSlot(slot);
  });
  document.getElementById("cancelCompare").addEventListener("click", closeComparePicker);
  comparePicker.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeComparePicker();
  });

  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--tray-height", (compareTray.parentElement === main ? compareTray.offsetHeight : 0) + "px");
  }).observe(compareTray);

  resetBtn.addEventListener("click", () => {
    resetFilters();
    searchInput.focus();
  });

  specimenView.addEventListener("click", (event) => {
    const compareButton = event.target.closest(".compare-btn");
    if (compareButton) {
      toggleComparison(compareButton);
      return;
    }
    const button = event.target.closest(".favorite-btn");
    if (!button) return;
    toggleFavorite(button.dataset.id);
    const selected = state.favorites.includes(button.dataset.id);
    button.dataset.saved = String(selected);
    button.querySelector(".save-label").textContent = selected ? "Remove from Favorites" : "Save to Favorites";
    button.querySelector(".star").textContent = selected ? "★" : "☆";
  });

  activeFiltersEl.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;

    const key = chip.dataset.chip;
    if (key === "search") searchInput.value = "";
    if (key === "period") state.period = "All";
    if (key === "diet") dietFilter.value = "All";
    if (key === "size") sizeFilter.value = "All";
    if (key === "favorites") favoritesOnly.checked = false;

    updateDisplay();
    const nextChip = activeFiltersEl.querySelector(".chip");
    (nextChip || searchInput).focus();
  });

  dinoGrid.addEventListener("click", (event) => {
    const favoriteBtn = event.target.closest(".favorite-btn");
    const inlineResetBtn = event.target.closest(".inline-reset-btn");
    const compareBtn = event.target.closest(".compare-btn");

    if (favoriteBtn) {
      toggleFavorite(favoriteBtn.dataset.id);
      const updatedButton = dinoGrid.querySelector('[data-id="' + favoriteBtn.dataset.id + '"]');
      (updatedButton || searchInput).focus({ preventScroll: true });
    }

    if (inlineResetBtn) {
      resetFilters();
      searchInput.focus();
    }

    if (compareBtn) toggleComparison(compareBtn);
  });
}

function debounce(fn, wait = 150) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

function getFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem("dinoFavorites"));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem("dinoFavorites", JSON.stringify(state.favorites));
  } catch {
    // Favorites remain usable in this session if browser storage is unavailable.
  }
}

function toggleFavorite(dinoId) {
  const isFavorite = state.favorites.includes(dinoId);

  state.favorites = isFavorite
    ? state.favorites.filter((id) => id !== dinoId)
    : [...state.favorites, dinoId];

  saveFavorites();
  updateDisplay();
  if (!favoritesView.hidden) renderFavorites();
}

function favoriteButton(dino, showLabel = false) {
  const selected = state.favorites.includes(dino.id);
  return `
    <button class="favorite-btn" data-id="${dino.id}" type="button"
      ${showLabel ? `data-saved="${selected}"` : `aria-label="Favorite ${dino.name}" aria-pressed="${selected}"`}>
      <span class="star" aria-hidden="true">${selected ? "★" : "☆"}</span>
      ${showLabel ? `<span class="save-label">${selected ? "Remove from Favorites" : "Save to Favorites"}</span>` : ""}
    </button>
  `;
}

const meters = new Intl.NumberFormat("en", { style: "unit", unit: "meter", maximumFractionDigits: 1 });

function specimenMeasurement(dino) {
  if (dino.wingspanM != null) return "Wingspan up to " + meters.format(dino.wingspanM);
  return dino.lengthM == null ? "Body length uncertain" : "About " + meters.format(dino.lengthM) + " long";
}

function catalogName(dino) {
  return dino.displayName || dino.name;
}

function createDinoCard(dino, inFavorites = false) {
  return `
    <article class="dino-card" data-era="${dino.period}">
      <img class="specimen-art" src="${dino.image}" alt="" loading="lazy">
      <header class="card-heading">
        <p class="eyebrow">${dino.period}</p>
        <h3><a class="card-link" href="#specimen/${dino.id}">${catalogName(dino)}<span aria-hidden="true">↗</span></a></h3>
      </header>
      <p class="card-facts">${dino.diet} <span aria-hidden="true">/</span> ${specimenMeasurement(dino)}</p>
      <footer class="card-actions">
        ${inFavorites
          ? `<button class="remove-favorite" type="button" data-id="${dino.id}" aria-label="Remove ${dino.name} from Favorites">Remove</button>`
          : favoriteButton(dino)}
        ${compareButton(dino)}
      </footer>
    </article>
  `;
}

function renderFavorites() {
  const saved = state.dinosaurs.filter((dino) => state.favorites.includes(dino.id))
    .sort((a, b) => catalogName(a).localeCompare(catalogName(b)));
  favoritesCount.textContent = saved.length + (saved.length === 1 ? " saved specimen" : " saved specimens");
  favoritesGrid.innerHTML = saved.length
    ? saved.map((dino) => createDinoCard(dino, true)).join("")
    : `<div class="favorites-empty">
        <span class="empty-star" aria-hidden="true">☆</span>
        <h2>No saved specimens yet</h2>
        <p>Use the star on any specimen to save it here.</p>
        <a href="#catalog">Browse the catalog <span aria-hidden="true">↗</span></a>
      </div>`;
}

function renderRoute() {
  const route = location.hash;
  const wasViewingSpecimen = !specimenView.hidden;
  const wasComparing = !compareView.hidden;
  const wasViewingFavorites = !favoritesView.hidden;
  favoritesView.hidden = route !== "#favorites";
  if (wasViewingFavorites && favoritesView.hidden) {
    undoFavorite.hidden = true;
    favoritesStatus.textContent = "";
  }

  const isSpecimen = route.startsWith("#specimen/");
  let returnView = "#catalog";
  if (wasViewingFavorites) returnView = "#favorites";
  if (wasComparing) returnView = "#compare";
  if (wasViewingSpecimen) returnView = specimenView.dataset.returnView;
  const currentNav = isSpecimen ? returnView : route === "#favorites" || route === "#compare" ? route : "#catalog";
  document.querySelectorAll(".site-header nav a").forEach((link) => {
    if (link.hash === currentNav) link.setAttribute("aria-current", isSpecimen ? "location" : "page");
    else link.removeAttribute("aria-current");
  });

  comparePicker.hidden = true;
  compareView.hidden = route !== "#compare";
  if (!compareView.hidden) {
    compareResult.before(compareTray);
    catalogView.hidden = true;
    specimenView.hidden = true;
    document.title = "Compare specimens | Jurassic Explorer";
    renderComparison();
    document.getElementById("compareTitle").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return;
  }
  if (compareTray.parentElement !== main) main.append(compareTray);
  renderComparison();

  if (!favoritesView.hidden) {
    catalogView.hidden = true;
    specimenView.hidden = true;
    document.title = "Favorites | Jurassic Explorer";
    renderFavorites();
    const opener = wasViewingSpecimen && favoritesGrid.querySelector(
      'a[href="' + CSS.escape(specimenView.dataset.route) + '"]'
    );
    if (opener) opener.focus();
    else {
      document.getElementById("favoritesTitle").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    return;
  }

  if (!isSpecimen) {
    catalogView.hidden = false;
    specimenView.hidden = true;
    document.title = "Jurassic Explorer Encyclopedia";
    const opener = wasViewingSpecimen && specimenView.dataset.returnView === "#catalog"
      && dinoGrid.querySelector('a[href="' + CSS.escape(specimenView.dataset.route) + '"]');
    if (opener && (!route || route === "#catalog")) {
      opener.focus();
    } else if (route === "#catalog") {
      document.getElementById("catalog").scrollIntoView();
      document.querySelector(".catalog-heading h2").focus({ preventScroll: true });
    } else if (wasViewingSpecimen || wasComparing || wasViewingFavorites) {
      document.getElementById("hero-title").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    return;
  }

  if (!state.dinosaurs.length) return;
  const dino = state.dinosaurs.find((item) => item.id === route.slice(10));

  catalogView.hidden = true;
  specimenView.hidden = false;
  const returnLabel = { "#compare": "Compare", "#favorites": "Favorites", "#catalog": "Specimen catalog" }[returnView];
  specimenView.dataset.returnView = returnView;
  specimenView.dataset.route = route;
  document.title = (dino ? dino.name : "Specimen not found") + " | Jurassic Explorer";
  specimenView.innerHTML = `
    <a class="back-link" href="${returnView}"><span aria-hidden="true">←</span> ${returnLabel}</a>
    ${dino ? `
      <article class="specimen-detail" data-era="${dino.period}">
        <header class="specimen-heading">
          <p class="eyebrow">${dino.period}</p>
          <h1 id="specimenTitle" tabindex="-1">${dino.name}</h1>
        </header>
        <figure class="detail-plate">
          <img src="${dino.image}" alt="${dino.artwork.type} of ${dino.artwork.taxon}">
          <figcaption>${dino.name}</figcaption>
        </figure>
        <div class="detail-content">
          <p class="field-notes">${dino.description || "No field notes recorded."}</p>
          <dl class="specimen-facts">
            <div><dt>Period</dt><dd>${dino.period}</dd></div>
            <div><dt>Diet</dt><dd>${dino.diet}</dd></div>
            ${dino.size ? `<div><dt>Body-length class</dt><dd>${dino.size}</dd></div>` : ""}
            <div><dt>${dino.wingspanM != null ? "Maximum wingspan" : "Estimated body length"}</dt>
              <dd>${dino.wingspanM != null ? meters.format(dino.wingspanM) : dino.lengthM == null ? "Uncertain" : meters.format(dino.lengthM)}</dd>
            </div>
          </dl>
          <div class="detail-actions">${favoriteButton(dino, true)} ${compareButton(dino)}</div>
          <p class="source-note">Reference <a href="${dino.sourceUrl}">${dino.source}</a>
            ${dino.researchUrl ? ` · <a href="${dino.researchUrl}">Classification research</a>` : ""}
          </p>
          <p class="source-note">
            <a href="${dino.artwork.sourceUrl}">${dino.artwork.type}</a> by ${dino.artwork.credit} ·
            <a href="${dino.artwork.licenseUrl}">${dino.artwork.license}</a>
          </p>
        </div>
      </article>
    ` : '<div class="empty-state"><h1 id="specimenTitle" tabindex="-1">Specimen not found</h1><p>Return to the catalog to find a specimen.</p></div>'}
  `;
  specimenView.querySelector("h1").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function renderDinosaurs(data) {
  if (data.length === 0) {
    const noFavorites = favoritesOnly.checked && state.favorites.length === 0;
    const emptyTitle = noFavorites ? "No favorites yet" : "No specimens found";
    const emptyMsg = noFavorites
      ? "Save a specimen from the catalog to start your favorites."
      : "Try changing your search or filters.";

    dinoGrid.innerHTML = `
      <div class="empty-state">
        <h3>${emptyTitle}</h3>
        <p>${emptyMsg}</p>
        <button class="inline-reset-btn" type="button">Clear Filters</button>
      </div>
    `;

    resultsInfo.textContent = "0 specimens";
    return;
  }

  dinoGrid.innerHTML = data.map((dino) => createDinoCard(dino)).join("");
  resultsInfo.textContent = `Showing ${data.length} of ${state.dinosaurs.length} specimens · Favorites: ${state.favorites.length}`;
}

function normalizeSpecimenName(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").trim();
}

function filterDinosaurs(data) {
   const searchValue = searchInput.value.toLowerCase().trim();
   const nameQuery = normalizeSpecimenName(searchValue);
   const period = state.period;
   const diet = dietFilter.value;
   const size = sizeFilter.value;
   const favOnly = favoritesOnly.checked;

   return data.filter((dino) => {
      const desc = (dino.description || "").toLowerCase();

      const matchesSearch =
      !searchValue ||
      (nameQuery !== "" && [dino.name, dino.displayName].some(
        (name) => name && normalizeSpecimenName(name).includes(nameQuery)
      )) ||
      desc.includes(searchValue);

      const matchesPeriod = period === "All" || dino.period === period;
      const matchesDiet = diet === "All" || dino.diet === diet;
      const matchesSize = size === "All" || dino.size === size;
      const matchesFavorites = !favOnly || state.favorites.includes(dino.id);

      return (
      matchesSearch &&
      matchesPeriod &&
      matchesDiet &&
      matchesSize &&
      matchesFavorites
      );
   });
}

function sortDinosaurs(data) {
  const sorted = [...data];
  const sortValue = sortSelect.value;

  if (sortValue === "name-asc") sorted.sort((a, b) => catalogName(a).localeCompare(catalogName(b)));
  if (sortValue === "name-desc") sorted.sort((a, b) => catalogName(b).localeCompare(catalogName(a)));
  if (sortValue === "length-asc" || sortValue === "length-desc") {
    const direction = sortValue === "length-asc" ? 1 : -1;
    sorted.sort((a, b) => {
      if (a.lengthM == null && b.lengthM == null) return a.name.localeCompare(b.name);
      if (a.lengthM == null) return 1;
      if (b.lengthM == null) return -1;
      return direction * (a.lengthM - b.lengthM);
    });
  }

  return sorted;
}

function renderActiveFilters() {
  const chips = [];

  const q = searchInput.value.trim();
  if (q) chips.push({ key: "search", label: `Search: “${q.length > 18 ? q.slice(0, 18) + "…" : q}”` });

  if (state.period !== "All") chips.push({ key: "period", label: `Period: ${state.period}` });
  if (dietFilter.value !== "All") chips.push({ key: "diet", label: `Diet: ${dietFilter.value}` });
  if (sizeFilter.value !== "All") chips.push({ key: "size", label: `Size: ${sizeFilter.value}` });
  if (favoritesOnly.checked) chips.push({ key: "favorites", label: `Favorites only` });

  activeFiltersEl.replaceChildren(...chips.map(({ key, label }) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.dataset.chip = key;
    chip.setAttribute("aria-label", "Remove filter: " + label);
    chip.textContent = label + " ×";
    return chip;
  }));
  resetBtn.hidden = chips.length === 0 && sortSelect.value === "name-asc";

  periodButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.period === state.period));
  });
}

function updateDisplay() {
  const filtered = filterDinosaurs(state.dinosaurs);
  const sorted = sortDinosaurs(filtered);
  renderActiveFilters();
  renderDinosaurs(sorted);
}

function compareButton(dino) {
  const selected = state.comparison.includes(dino.id);
  return `<button class="compare-btn" data-compare="${dino.id}" type="button"
    aria-pressed="${selected}" aria-label="Compare ${dino.name}">${selected ? "✓ Compare" : "Compare"}</button>`;
}

function keepAboveTray(control) {
  if (compareTray.hidden || compareTray.parentElement !== main || compareTray.contains(control) || control === main) return;
  requestAnimationFrame(() => {
    if (compareTray.hidden || !control.isConnected) return;
    const trayTop = compareTray.getBoundingClientRect().top;
    const target = control.getBoundingClientRect();
    // The tray can appear after focus or a touch tap has already scrolled.
    if (target.top < window.innerHeight && trayTop < window.innerHeight && target.bottom > trayTop) {
      window.scrollBy(0, Math.ceil(target.bottom - trayTop + 8));
    }
  });
}

function toggleComparison(button) {
  const id = button.dataset.compare;
  const selectedSlot = state.comparison.indexOf(id);
  if (selectedSlot !== -1) {
    changeComparison(selectedSlot, null);
    return;
  }

  const emptySlot = state.comparison.indexOf(null);
  if (emptySlot !== -1) {
    changeComparison(emptySlot, id);
    keepAboveTray(button);
  } else {
    compareCount.textContent = "Tray full · replace or remove";
    compareTray.classList.remove("pair-ready");
    compareStatus.textContent = "The tray is full. Remove or replace a specimen.";
    focusSlot(0);
  }
}

function changeComparison(slot, id) {
  if (id && state.comparison[1 - slot] === id) return;
  const previous = state.comparison[slot];
  state.comparison[slot] = id;
  comparePicker.hidden = true;
  renderComparison();
  const count = state.comparison.filter(Boolean).length;
  const name = state.dinosaurs.find((dino) => dino.id === (id || previous)).name;
  const action = !id ? name + " removed." : name + (previous ? " replaced the previous specimen." : " added.");
  compareStatus.textContent = action + " " + count + " of 2 specimens selected.";

  document.querySelectorAll(".compare-btn").forEach((button) => {
    const selected = state.comparison.includes(button.dataset.compare);
    button.setAttribute("aria-pressed", String(selected));
    button.textContent = selected ? "✓ Compare" : "Compare";
  });
}

function focusSlot(slot) {
  const button = compareSlots.querySelector('[data-action="pick"][data-slot="' + slot + '"]');
  if (compareTray.hidden) {
    if (!specimenView.hidden) specimenView.querySelector(".compare-btn")?.focus();
    else document.querySelector('a[href="#compare"]').focus();
  } else if (button?.getClientRects().length) {
    button.focus();
  } else {
    openCompare.focus();
  }
}

function showComparePicker(slot) {
  const selected = state.comparison[slot];
  const other = state.comparison[1 - slot];
  const action = selected ? "Replace" : "Add";
  comparePicker.dataset.slot = slot;
  comparePicker.querySelector("label").textContent = action + " specimen " + (slot === 0 ? "A" : "B");
  document.getElementById("confirmCompare").textContent = action;
  compareChoice.replaceChildren(
    new Option("Choose a specimen", ""),
    ...state.dinosaurs.filter((dino) => dino.id !== selected && dino.id !== other)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((dino) => new Option(dino.name, dino.id))
  );
  comparePicker.hidden = false;
  compareChoice.focus();
}

function closeComparePicker() {
  comparePicker.hidden = true;
  focusSlot(Number(comparePicker.dataset.slot));
}

function renderComparison() {
  const specimens = state.comparison.map((id) => state.dinosaurs.find((dino) => dino.id === id));
  const count = specimens.filter(Boolean).length;
  compareTray.hidden = count === 0 && compareView.hidden;
  compareCount.textContent = count + " of 2 selected";
  openCompare.hidden = !compareView.hidden;
  compareTray.classList.toggle("pair-ready", count === 2);
  compareSlots.innerHTML = specimens.map((dino, slot) => {
    const label = slot === 0 ? "A" : "B";
    return `
      <div class="compare-slot">
        <div class="slot-name"><span aria-hidden="true">${label}</span><strong>${dino?.name || "Empty slot"}</strong></div>
        <div class="slot-actions">
          <button type="button" data-slot="${slot}" data-action="pick"
            aria-label="${dino ? "Replace " + dino.name : "Add specimen " + label}">${dino ? "Replace" : "Add"}</button>
          ${dino ? `<button type="button" data-slot="${slot}" data-action="remove" aria-label="Remove ${dino.name}">Remove</button>` : ""}
        </div>
      </div>`;
  }).join("");

  if (compareView.hidden) return;
  if (count !== 2) {
    compareResult.innerHTML = '<p class="empty-state">Choose two specimens in the tray or add them from the catalog.</p>';
    return;
  }

  const [first, second] = specimens;
  const sameBodyMeasure = specimens.every((dino) => dino.lengthM != null);
  const sameWingMeasure = specimens.every((dino) => dino.wingspanM != null);
  let summary = "Length and wingspan are listed separately.";
  if (sameBodyMeasure || sameWingMeasure) {
    const field = sameBodyMeasure ? "lengthM" : "wingspanM";
    const label = sameBodyMeasure ? "estimated body length" : "published maximum wingspan";
    const difference = Math.round((first[field] - second[field]) * 10) / 10;
    summary = difference === 0 ? "Both specimens have the same " + label + "."
      : (difference > 0 ? first.name : second.name) + " has a greater " + label + " by " + meters.format(Math.abs(difference)) + ".";
  } else if (specimens.some((dino) => dino.lengthM == null && dino.wingspanM == null)) {
    summary = "A directly comparable measurement is unavailable for this pair.";
  }
  const rows = [
    ["Period", (dino) => dino.period],
    ["Diet", (dino) => dino.diet],
    ["Body-length class", (dino) => dino.size || "Unavailable"],
    ["Measurement", specimenMeasurement],
  ];

  compareResult.innerHTML = `
    <p class="comparison-summary">${summary}</p>
    <table class="comparison-table">
      <caption class="sr-only">${first.name} and ${second.name} side by side</caption>
      <thead><tr>
        <td></td>
        ${specimens.map((dino) => `
          <th scope="col" data-era="${dino.period}">
            <img class="specimen-art" src="${dino.image}" alt="">
            <a href="#specimen/${dino.id}"${dino.displayName ? ` aria-label="${dino.displayName}, ${dino.name}"` : ""}>
              ${dino.displayName
                ? `<span class="comparison-name-full">${dino.name}</span><span class="comparison-name-short">${dino.displayName}</span>`
                : dino.name}
            </a>
          </th>`).join("")}
      </tr></thead>
      <tbody>
        ${rows.map(([label, value]) => `<tr><th scope="row">${label}</th>
          ${specimens.map((dino) => `<td>${value(dino)}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>
    <section class="comparison-notes" aria-labelledby="comparisonNotesTitle">
      <h2 id="comparisonNotesTitle">Field notes</h2>
      <div class="comparison-notes-grid">
        ${specimens.map((dino) => `<article>
          <h3>${dino.name}</h3>
          <p>${dino.description || "No field notes recorded."}</p>
        </article>`).join("")}
      </div>
    </section>`;
}

function resetFilters() {
  searchInput.value = "";
  state.period = "All";
  dietFilter.value = "All";
  sizeFilter.value = "All";
  sortSelect.value = "name-asc";
  favoritesOnly.checked = false;

  updateDisplay();
}

function showErrorState() {
  dinoGrid.innerHTML = `
    <div class="error-state">
      <h3>Could not load specimens</h3>
      <p>Reload to try again. If you opened the HTML file directly, start the local server first.</p>
      <button type="button" class="inline-reset-btn">Reload page</button>
    </div>
  `;
  dinoGrid.querySelector("button").addEventListener("click", () => window.location.reload());
  resultsInfo.textContent = "Specimen data unavailable";
  document.getElementById("catalog").scrollIntoView();
}
