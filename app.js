(function () {
  "use strict";

  const details = window.FLAG_DETAILS || {};
  const countries = window.FLAG_COUNTRIES.map((country, index) => ({
    ...country,
    ...(details[country.code] || {}),
    dataOrder: index
  }));
  const regions = window.FLAG_REGIONS;
  const fameGroups = window.FLAG_FAME_GROUPS || [];
  const regionNames = Object.fromEntries(regions.map((region) => [region.id, region.name]));
  const fameNames = Object.fromEntries(fameGroups.map((group) => [group.id, group.name]));
  const FAME_ORDER = Object.fromEntries(
    fameGroups.map((group, index) => [group.id, fameGroups.length - index])
  );
  const STATUS_GROUPS = [
    { id: "to-learn", name: "待记忆" },
    { id: "all", name: "全部" },
    { id: "known", name: "已记住" }
  ];
  const statusNames = Object.fromEntries(STATUS_GROUPS.map((group) => [group.id, group.name]));
  const KNOWN_STORAGE_KEY = "flag-memory-known-v1";
  const SHOW_NAMES_STORAGE_KEY = "flag-memory-show-names-v1";
  const DEFAULT_KNOWN = ["cn", "jp", "us"];

  // 固定序号：先按知名度从高到低，再按数据中的地区顺序。
  const serialOrder = countries.slice().sort((a, b) =>
    ((FAME_ORDER[b.fame] || 0) - (FAME_ORDER[a.fame] || 0)) || (a.dataOrder - b.dataOrder)
  );
  serialOrder.forEach((country, index) => {
    country.serial = index + 1;
  });

  const elements = {
    status: document.getElementById("status"),
    nameToggle: document.getElementById("name-toggle"),
    fameBar: document.getElementById("fame-bar"),
    regionBar: document.getElementById("region-bar"),
    statusBar: document.getElementById("status-bar"),
    learnCard: document.getElementById("learn-card"),
    learnFlag: document.getElementById("learn-flag"),
    learnSerial: document.getElementById("learn-serial"),
    learnHint: document.getElementById("learn-hint"),
    learnAnswer: document.getElementById("learn-answer"),
    learnName: document.getElementById("learn-name"),
    learnFame: document.getElementById("learn-fame"),
    learnRegion: document.getElementById("learn-region"),
    learnKnownPill: document.getElementById("learn-known-pill"),
    learnExplainer: document.getElementById("learn-explainer"),
    learnMeaning: document.getElementById("learn-meaning"),
    learnToggle: document.getElementById("learn-toggle"),
    learnNav: document.getElementById("learn-nav"),
    learnShortcut: document.getElementById("learn-shortcut"),
    learnEmpty: document.getElementById("learn-empty"),
    learnEmptyTitle: document.getElementById("learn-empty-title"),
    learnEmptyText: document.getElementById("learn-empty-text"),
    prevBtn: document.getElementById("prev-btn"),
    randomBtn: document.getElementById("random-btn"),
    knownBtn: document.getElementById("known-btn"),
    nextBtn: document.getElementById("next-btn")
  };

  function loadKnown() {
    const validCodes = new Set(countries.map((country) => country.code));
    try {
      const raw = window.localStorage.getItem(KNOWN_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((code) => validCodes.has(code)));
        }
      }
    } catch (error) {
      // 本地存储不可用时，使用默认的已记住列表。
    }
    return new Set(DEFAULT_KNOWN.filter((code) => validCodes.has(code)));
  }

  function saveKnown() {
    try {
      window.localStorage.setItem(KNOWN_STORAGE_KEY, JSON.stringify([...state.known]));
    } catch (error) {
      // 无法写入时，本次打开期间仍保留状态。
    }
  }

  function loadShowNames() {
    try {
      return window.localStorage.getItem(SHOW_NAMES_STORAGE_KEY) === "true";
    } catch (error) {
      return false;
    }
  }

  function saveShowNames() {
    try {
      window.localStorage.setItem(SHOW_NAMES_STORAGE_KEY, String(state.showNames));
    } catch (error) {
      // 无法写入时，本次打开期间仍保留状态。
    }
  }

  function matchesStatus(country) {
    if (state.status === "all") return true;
    if (state.status === "known") return state.known.has(country.code);
    return !state.known.has(country.code);
  }

  const state = {
    fame: fameGroups[0]?.id || "all",
    region: "all",
    status: "to-learn",
    known: loadKnown(),
    showNames: loadShowNames(),
    learnIndex: 0,
    learnRevealed: false,
    learnCode: null
  };
  state.learnRevealed = state.showNames;

  function getPool() {
    return countries
      .filter((country) =>
        (state.fame === "all" || country.fame === state.fame) &&
        (state.region === "all" || country.region === state.region) &&
        matchesStatus(country)
      )
      .sort((a, b) =>
        ((FAME_ORDER[b.fame] || 0) - (FAME_ORDER[a.fame] || 0)) || (a.dataOrder - b.dataOrder)
      );
  }

  function flagSrc(country) {
    return `flags/${country.code}.svg`;
  }

  function regionName(regionId) {
    return regionNames[regionId] || "";
  }

  function fameName(fameId) {
    return fameNames[fameId] || "";
  }

  function replayAnimation(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  function updateNameToggleUI() {
    elements.nameToggle.setAttribute("aria-checked", String(state.showNames));
    elements.nameToggle.title = state.showNames
      ? "关闭后，卡片会默认隐藏国家名称"
      : "开启后，每张卡片会默认显示国家名称和释义";
  }

  function updateStatus() {
    const total = getPool().length;
    if (total === 0) {
      elements.status.textContent = state.status === "to-learn"
        ? "本组已全部记住"
        : state.status === "known" ? "本组暂无已记住" : "本组暂无国家";
    } else {
      elements.status.textContent = `第 ${state.learnIndex + 1} / ${total} 张`;
    }
  }

  function renderFilterBar(container, items, activeId, countFor) {
    const previousScroll = container.scrollLeft;
    container.innerHTML = "";

    items.forEach((item) => {
      const active = item.id === activeId;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `filter-btn${active ? " is-active" : ""}`;
      button.dataset.filter = item.id;
      button.setAttribute("aria-pressed", String(active));

      const name = document.createElement("span");
      name.textContent = item.name;
      const countLabel = document.createElement("span");
      countLabel.className = "filter-count";
      countLabel.textContent = String(countFor(item.id));

      button.append(name, countLabel);
      container.appendChild(button);
    });

    container.scrollLeft = previousScroll;

    const activeButton = container.querySelector(".filter-btn.is-active");
    if (activeButton) {
      const containerRect = container.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      if (buttonRect.left < containerRect.left) {
        container.scrollLeft -= containerRect.left - buttonRect.left;
      } else if (buttonRect.right > containerRect.right) {
        container.scrollLeft += buttonRect.right - containerRect.right;
      }
    }
  }

  function renderFilters() {
    const byRegion = countries.filter((country) =>
      (state.region === "all" || country.region === state.region) && matchesStatus(country)
    );
    const byFame = countries.filter((country) =>
      (state.fame === "all" || country.fame === state.fame) && matchesStatus(country)
    );
    const byRegionAndFame = countries.filter((country) =>
      (state.region === "all" || country.region === state.region) &&
      (state.fame === "all" || country.fame === state.fame)
    );

    renderFilterBar(
      elements.fameBar,
      [{ id: "all", name: "全部" }, ...fameGroups],
      state.fame,
      (fameId) => fameId === "all"
        ? byRegion.length
        : byRegion.filter((country) => country.fame === fameId).length
    );

    renderFilterBar(
      elements.regionBar,
      regions.map((region) => region.id === "all" ? { ...region, name: "全部地区" } : region),
      state.region,
      (regionId) => regionId === "all"
        ? byFame.length
        : byFame.filter((country) => country.region === regionId).length
    );

    renderFilterBar(
      elements.statusBar,
      STATUS_GROUPS,
      state.status,
      (statusId) => {
        if (statusId === "all") return byRegionAndFame.length;
        const knownCount = byRegionAndFame.filter((country) => state.known.has(country.code)).length;
        return statusId === "known" ? knownCount : byRegionAndFame.length - knownCount;
      }
    );
  }

  function renderLearn() {
    const pool = getPool();

    if (pool.length === 0) {
      state.learnIndex = 0;
      state.learnRevealed = false;
      elements.learnCard.hidden = true;
      elements.learnExplainer.hidden = true;
      elements.learnNav.hidden = true;
      elements.learnShortcut.hidden = true;
      elements.learnEmpty.hidden = false;

      if (state.status === "to-learn") {
        elements.learnEmptyTitle.textContent = "这个分组里的国旗都已经记住";
        elements.learnEmptyText.textContent = "可以切换到“已记住”查看它们，也可以换个分组继续练习。";
      } else if (state.status === "known") {
        elements.learnEmptyTitle.textContent = "这个分组里还没有已记住的国旗";
        elements.learnEmptyText.textContent = "先去“待记忆”里练习，记住的国旗会自动出现在这里。";
      } else {
        elements.learnEmptyTitle.textContent = "这个筛选组合下没有国家";
        elements.learnEmptyText.textContent = "换一个知名度或地区试试。";
      }

      updateStatus();
      return;
    }

    elements.learnEmpty.hidden = true;
    elements.learnCard.hidden = false;
    elements.learnNav.hidden = false;
    elements.learnShortcut.hidden = false;

    state.learnIndex = ((state.learnIndex % pool.length) + pool.length) % pool.length;
    const country = pool[state.learnIndex];
    const isKnown = state.known.has(country.code);
    const changed = state.learnCode !== country.code;
    state.learnCode = country.code;

    elements.learnFlag.src = flagSrc(country);
    elements.learnFlag.alt = state.learnRevealed ? `${country.name}的国旗` : "待识别的国旗";
    if (changed) replayAnimation(elements.learnFlag, "flag-enter");

    elements.learnSerial.textContent = `No. ${String(country.serial).padStart(3, "0")}`;
    elements.learnSerial.setAttribute("aria-label", `序号 ${country.serial}`);
    elements.learnName.textContent = country.name;
    elements.learnKnownPill.hidden = !isKnown;
    elements.learnFame.textContent = fameName(country.fame);
    elements.learnFame.className = `learn-pill learn-pill--${country.fame}`;
    elements.learnRegion.textContent = regionName(country.region);
    elements.learnHint.hidden = state.learnRevealed;
    elements.learnAnswer.hidden = !state.learnRevealed;
    elements.learnExplainer.hidden = !state.learnRevealed;
    elements.learnMeaning.textContent = state.learnRevealed ? country.meaning : "";
    elements.learnToggle.textContent = state.learnRevealed ? "隐藏" : "显示";
    elements.learnCard.classList.toggle("is-revealed", state.learnRevealed);
    elements.learnCard.setAttribute(
      "aria-label",
      state.learnRevealed
        ? `序号 ${country.serial}，${country.name}${isKnown ? "，已记住" : ""}，${fameName(country.fame)}，${regionName(country.region)}。点击隐藏名称`
        : `序号 ${country.serial}，点击卡片查看国家名称`
    );

    elements.knownBtn.textContent = isKnown ? "恢复学习" : "✓ 已记住";
    elements.knownBtn.className = `btn btn-quiet btn-known${isKnown ? " is-restore" : ""}`;
    elements.knownBtn.setAttribute("aria-pressed", String(isKnown));
    elements.knownBtn.setAttribute("aria-label", isKnown ? "把当前国旗恢复到待记忆" : "把当前国旗标记为已记住");
    elements.knownBtn.title = isKnown ? "恢复到待记忆列表" : "标记为已记住，之后不再出现在待记忆列表";

    updateStatus();
  }

  function toggleLearnReveal() {
    state.learnRevealed = !state.learnRevealed;
    renderLearn();
  }

  function moveLearn(step) {
    const pool = getPool();
    if (pool.length === 0) return;
    state.learnIndex = (state.learnIndex + step + pool.length) % pool.length;
    state.learnRevealed = state.showNames;
    renderLearn();
  }

  function randomLearn() {
    const pool = getPool();
    if (pool.length === 0) return;

    if (pool.length > 1) {
      let next = state.learnIndex;
      while (next === state.learnIndex) {
        next = Math.floor(Math.random() * pool.length);
      }
      state.learnIndex = next;
    }

    state.learnRevealed = state.showNames;
    renderLearn();
  }

  function toggleKnown() {
    const poolBefore = getPool();
    if (poolBefore.length === 0) return;
    const country = poolBefore[state.learnIndex];
    if (!country) return;

    const wasRevealed = state.learnRevealed;
    const wasKnown = state.known.has(country.code);
    if (wasKnown) {
      state.known.delete(country.code);
    } else {
      state.known.add(country.code);
    }
    saveKnown();

    const poolAfter = getPool();
    if (poolAfter.length === 0) {
      state.learnIndex = 0;
      state.learnRevealed = false;
    } else {
      const sameIndex = poolAfter.findIndex((item) => item.code === country.code);
      if (sameIndex >= 0) {
        state.learnIndex = sameIndex;
        state.learnRevealed = wasRevealed;
      } else {
        state.learnIndex = state.learnIndex % poolAfter.length;
        state.learnRevealed = state.showNames;
      }
    }

    renderFilters();
    renderLearn();
  }

  function toggleShowNames() {
    state.showNames = !state.showNames;
    saveShowNames();
    state.learnRevealed = state.showNames;
    updateNameToggleUI();
    renderLearn();
  }

  function resetPractice() {
    state.learnIndex = 0;
    state.learnRevealed = state.showNames;
    state.learnCode = null;
  }

  function refreshAfterFilterChange() {
    renderFilters();
    renderLearn();
  }

  function changeRegion(regionId) {
    if (!regionNames[regionId] || regionId === state.region) return;

    state.region = regionId;
    resetPractice();
    refreshAfterFilterChange();
  }

  function changeFame(fameId) {
    if (fameId !== "all" && !fameNames[fameId]) return;
    if (fameId === state.fame) return;

    state.fame = fameId;
    resetPractice();
    refreshAfterFilterChange();
  }

  function changeStatus(statusId) {
    if (!statusNames[statusId] || statusId === state.status) return;

    state.status = statusId;
    resetPractice();
    refreshAfterFilterChange();
  }

  function handleKeydown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveLearn(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveLearn(1);
    }
  }

  elements.nameToggle.addEventListener("click", toggleShowNames);

  elements.fameBar.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest(".filter-btn");
    if (!button) return;
    changeFame(button.dataset.filter);
  });

  elements.regionBar.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest(".filter-btn");
    if (!button) return;
    changeRegion(button.dataset.filter);
  });

  elements.statusBar.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest(".filter-btn");
    if (!button) return;
    changeStatus(button.dataset.filter);
  });

  elements.learnCard.addEventListener("click", toggleLearnReveal);
  elements.prevBtn.addEventListener("click", () => moveLearn(-1));
  elements.nextBtn.addEventListener("click", () => moveLearn(1));
  elements.randomBtn.addEventListener("click", randomLearn);
  elements.knownBtn.addEventListener("click", toggleKnown);
  document.addEventListener("keydown", handleKeydown);

  renderFilters();
  updateNameToggleUI();
  renderLearn();
})();
