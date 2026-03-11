(() => {
  const GAME_CONFIG = {
    powerball: {
      name: "Powerball",
      mainLabel: "Pick 5 numbers (1-69)",
      specialLabel: "Pick 1 Powerball (1-26)",
      mainMax: 69,
      specialMax: 26,
      apiUrl: "https://data.ny.gov/resource/d6yy-54nr.json?$limit=5000"
    },
    megamillions: {
      name: "Mega Millions",
      mainLabel: "Pick 5 numbers (1-70)",
      specialLabel: "Pick 1 Mega Ball (1-25)",
      mainMax: 70,
      specialMax: 25,
      apiUrl: "https://data.ny.gov/resource/5xaw-6ayf.json?$limit=5000"
    }
  };

  const state = {
    game: "powerball",
    selectedMain: new Set(),
    selectedSpecial: null,
    activeResultToken: 0
  };

  const elements = {
    gameButtons: document.querySelectorAll(".toggle-btn"),
    mainGrid: document.getElementById("mainGrid"),
    specialGrid: document.getElementById("specialGrid"),
    mainLabel: document.getElementById("mainLabel"),
    specialLabel: document.getElementById("specialLabel"),
    mainCount: document.getElementById("mainCount"),
    specialCount: document.getElementById("specialCount"),
    checkBtn: document.getElementById("checkBtn"),
    clearBtn: document.getElementById("clearBtn"),
    message: document.getElementById("message"),
    userNumbers: document.getElementById("userNumbers"),
    drawNumbers: document.getElementById("drawNumbers"),
    bestMatch: document.getElementById("bestMatch"),
    drawDate: document.getElementById("drawDate"),
    jackpot: document.getElementById("jackpot"),
    liveDetails: document.getElementById("liveDetails"),
    verifyLink: document.getElementById("verifyLink"),
    totalMatches: document.getElementById("totalMatches"),
    exactMessage: document.getElementById("exactMessage"),
    threeMatches: document.getElementById("threeMatches"),
    fourMatches: document.getElementById("fourMatches"),
    closestMatch: document.getElementById("closestMatch"),
    dataSource: document.getElementById("dataSource")
  };

  function init() {
    bindEvents();
    renderGameUI();
  }

  function bindEvents() {
    elements.gameButtons.forEach((btn) => {
      btn.addEventListener("click", () => switchGame(btn.dataset.game));
    });

    elements.checkBtn.addEventListener("click", onCheckResults);
    elements.clearBtn.addEventListener("click", clearSelections);
  }

  function switchGame(gameKey) {
    if (!GAME_CONFIG[gameKey] || state.game === gameKey) return;

    state.game = gameKey;
    clearSelections();
    renderGameUI();
    clearResults();
  }

  function renderGameUI() {
    const game = GAME_CONFIG[state.game];

    elements.gameButtons.forEach((btn) => {
      const isActive = btn.dataset.game === state.game;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    elements.mainLabel.textContent = game.mainLabel;
    elements.specialLabel.textContent = game.specialLabel;

    renderGrid(elements.mainGrid, game.mainMax, "main");
    renderGrid(elements.specialGrid, game.specialMax, "special");
    updateCountPills();
  }

  function renderGrid(container, max, type) {
    container.innerHTML = "";

    for (let num = 1; num <= max; num += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "number-btn";
      btn.textContent = String(num);
      btn.dataset.value = String(num);
      btn.setAttribute("aria-label", `${type} number ${num}`);
      btn.addEventListener("click", () => onNumberClick(type, num));
      container.appendChild(btn);
    }
  }

  function onNumberClick(type, value) {
    clearMessage();

    if (type === "main") {
      handleMainPick(value);
      syncMainButtons();
    } else {
      handleSpecialPick(value);
      syncSpecialButtons();
    }

    updateCountPills();
  }

  function handleMainPick(value) {
    if (state.selectedMain.has(value)) {
      state.selectedMain.delete(value);
      return;
    }

    if (state.selectedMain.size >= 5) {
      setMessage("You can only choose 5 main numbers.");
      return;
    }

    state.selectedMain.add(value);
  }

  function handleSpecialPick(value) {
    state.selectedSpecial = state.selectedSpecial === value ? null : value;
  }

  function syncMainButtons() {
    const buttons = elements.mainGrid.querySelectorAll(".number-btn");
    buttons.forEach((btn) => {
      const value = Number(btn.dataset.value);
      btn.classList.toggle("selected", state.selectedMain.has(value));
    });
  }

  function syncSpecialButtons() {
    const buttons = elements.specialGrid.querySelectorAll(".number-btn");
    buttons.forEach((btn) => {
      const value = Number(btn.dataset.value);
      btn.classList.toggle("selected", state.selectedSpecial === value);
    });
  }

  function updateCountPills() {
    elements.mainCount.textContent = `${state.selectedMain.size} / 5 selected`;
    elements.specialCount.textContent = `${state.selectedSpecial ? 1 : 0} / 1 selected`;
  }

  function clearSelections() {
    state.selectedMain.clear();
    state.selectedSpecial = null;
    syncMainButtons();
    syncSpecialButtons();
    updateCountPills();
    clearMessage();
  }

  function setMessage(text) {
    elements.message.textContent = text;
  }

  function clearMessage() {
    elements.message.textContent = "";
  }

  function clearResults() {
    elements.userNumbers.textContent = "";
    elements.drawNumbers.textContent = "";
    elements.bestMatch.textContent = "";
    elements.drawDate.textContent = "";
    elements.jackpot.textContent = "";
    elements.liveDetails.textContent = "";
    elements.verifyLink.textContent = "";
    elements.verifyLink.removeAttribute("href");
    elements.totalMatches.textContent = "";
    elements.exactMessage.textContent = "";
    elements.threeMatches.textContent = "0";
    elements.fourMatches.textContent = "0";
    elements.closestMatch.textContent = "";
    elements.dataSource.textContent = "Not loaded";
  }

  async function onCheckResults() {
    clearMessage();
    elements.exactMessage.textContent = "";
    const resultToken = ++state.activeResultToken;

    if (state.selectedMain.size !== 5 || state.selectedSpecial === null) {
      setMessage("Pick exactly 5 main numbers and 1 special number before checking.");
      return;
    }

    const userMain = [...state.selectedMain].sort((a, b) => a - b);
    const userSpecial = state.selectedSpecial;
    elements.dataSource.textContent = "Loading...";

    try {
      const { draws, sourceLabel } = await loadDrawData(state.game);
      if (!Array.isArray(draws) || draws.length === 0) {
        throw new Error("No valid draw data returned.");
      }

      const analysis = analyzeDraws(draws, userMain, userSpecial);
      renderResults(analysis, sourceLabel, userMain, userSpecial, state.game);

      if (analysis.best) {
        enrichResultWithApiDetails(analysis.best.draw, state.game, resultToken);
      }
    } catch (error) {
      console.error(error);
      setMessage("Could not load live draw data from the API. Please try again.");
      elements.dataSource.textContent = "Failed to load";
    }
  }

  async function loadDrawData(gameKey) {
    const game = GAME_CONFIG[gameKey];

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const apiResponse = await fetch(game.apiUrl, {
        cache: "no-store",
        signal: controller.signal
      });

      if (!apiResponse.ok) {
        throw new Error(`API request failed: ${apiResponse.status}`);
      }

      const apiData = await apiResponse.json();
      const parsedFromApi = normalizeDrawRows(apiData);
      if (parsedFromApi.length === 0) {
        throw new Error("API returned no valid draw rows.");
      }

      return {
        draws: parsedFromApi,
        sourceLabel: `${game.name} API (data.ny.gov)`
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function enrichResultWithApiDetails(bestDraw, gameKey, token) {
    elements.liveDetails.textContent = "Loading draw details...";

    try {
      const details = await loadDrawDetailsByDate(gameKey, bestDraw.drawDate);
      if (token !== state.activeResultToken) return;

      const jackpotFromDetails = details.jackpot || details.estimated_jackpot || details.prize || "";
      if (hasApiJackpot(jackpotFromDetails) && !hasApiJackpot(bestDraw.jackpot)) {
        elements.jackpot.textContent = jackpotFromDetails.trim();
      } else if (!hasApiJackpot(bestDraw.jackpot)) {
        elements.jackpot.textContent = "Not published by source API (use Verify draw)";
      }

      const liveDetails = buildLiveDetailsFromApi(details, gameKey, bestDraw);
      if (liveDetails) {
        elements.liveDetails.textContent = liveDetails;
      } else {
        elements.liveDetails.textContent = "Multiplier and extra details not provided by this draw record.";
      }

      elements.dataSource.textContent = `${GAME_CONFIG[gameKey].name} API + per-draw API details`;
    } catch (error) {
      if (token !== state.activeResultToken) return;
      if (!hasApiJackpot(bestDraw.jackpot)) {
        elements.jackpot.textContent = "Not published by source API (use Verify draw)";
      }
      elements.liveDetails.textContent = "Could not load extra draw details.";
      console.warn("API details enrichment failed", error);
    }
  }

  async function loadDrawDetailsByDate(gameKey, rawDate) {
    const game = GAME_CONFIG[gameKey];
    const isoDate = normalizeToIsoDate(rawDate);
    if (!isoDate) {
      throw new Error("Invalid draw date for details lookup.");
    }

    const start = `${isoDate}T00:00:00`;
    const end = `${isoDate}T23:59:59`;
    const where = encodeURIComponent(`draw_date between '${start}' and '${end}'`);
    const detailUrl = `${game.apiUrl}&$where=${where}&$limit=1`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(detailUrl, {
        cache: "no-store",
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Detail request failed: ${response.status}`);
      }

      const rows = await response.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return {};
      }

      return rows[0];
    } finally {
      clearTimeout(timeoutId);
    }
  }

  function buildLiveDetailsFromApi(details, gameKey, bestDraw) {
    const parts = [];
    const multiplier = details.multiplier || "";
    const specialName = gameKey === "powerball" ? "Powerball" : "Mega Ball";

    if (specialName && Number.isFinite(bestDraw.special)) {
      parts.push(`${specialName}: ${bestDraw.special}`);
    }

    if (multiplier) {
      parts.push(`Multiplier: ${multiplier}x`);
    }

    if (details.winning_numbers) {
      parts.push("Draw record confirmed via live API lookup");
    }

    return parts.join(" | ");
  }

  function normalizeDrawRows(rows) {
    if (!Array.isArray(rows)) return [];

    return rows
      .map((row) => {
        const numberText = typeof row.winning_numbers === "string" ? row.winning_numbers : "";
        const numbers = (numberText.match(/\d+/g) || []).map(Number);
        const specialFromRow = Number(
          row.mega_ball || row.power_ball || row.powerball || row.mega || row.cash_ball
        );
        const special = numbers.length >= 6 ? numbers[5] : specialFromRow;
        if (numbers.length < 5 || !Number.isFinite(special)) return null;

        return {
          drawDate: row.draw_date || row.draw_date_ts || row.drawing_date || "Unknown date",
          jackpot: row.jackpot || row.estimated_jackpot || row.prize || "Not listed",
          multiplier: row.multiplier || "",
          main: numbers.slice(0, 5),
          special
        };
      })
      .filter(Boolean);
  }

  function analyzeDraws(draws, userMain, userSpecial) {
    const userMainSet = new Set(userMain);
    let best = null;
    let countThreeMain = 0;
    let countFourMain = 0;
    let exactFound = false;

    draws.forEach((draw) => {
      const mainMatches = draw.main.reduce(
        (sum, num) => sum + (userMainSet.has(num) ? 1 : 0),
        0
      );
      const specialMatch = draw.special === userSpecial ? 1 : 0;
      const totalMatches = mainMatches + specialMatch;

      if (mainMatches === 3) countThreeMain += 1;
      if (mainMatches === 4) countFourMain += 1;
      if (mainMatches === 5 && specialMatch === 1) exactFound = true;

      const score = {
        draw,
        mainMatches,
        specialMatch,
        totalMatches
      };

      if (!best || isBetterScore(score, best)) {
        best = score;
      }
    });

    return {
      best,
      countThreeMain,
      countFourMain,
      exactFound
    };
  }

  function isBetterScore(candidate, currentBest) {
    if (candidate.totalMatches !== currentBest.totalMatches) {
      return candidate.totalMatches > currentBest.totalMatches;
    }

    if (candidate.mainMatches !== currentBest.mainMatches) {
      return candidate.mainMatches > currentBest.mainMatches;
    }

    const candidateDate = new Date(candidate.draw.drawDate).getTime();
    const bestDate = new Date(currentBest.draw.drawDate).getTime();
    return Number.isFinite(candidateDate) && candidateDate > bestDate;
  }

  function renderResults(analysis, sourceLabel, userMain, userSpecial, gameKey) {
    if (!analysis.best) {
      setMessage("No comparable drawing data found.");
      return;
    }

    const { best, countThreeMain, countFourMain, exactFound } = analysis;
    const userMainSet = new Set(userMain);
    const drawMainSet = new Set(best.draw.main);

    const userMainMatches = new Set(userMain.filter((num) => drawMainSet.has(num)));
    const drawMainMatches = new Set(best.draw.main.filter((num) => userMainSet.has(num)));
    const isSpecialMatch = best.specialMatch === 1;

    elements.userNumbers.innerHTML = createResultBallMarkup(userMain, userSpecial, userMainMatches, isSpecialMatch);
    elements.drawNumbers.innerHTML = createResultBallMarkup(
      best.draw.main,
      best.draw.special,
      drawMainMatches,
      isSpecialMatch
    );

    elements.bestMatch.textContent = `${best.mainMatches} main + ${best.specialMatch} special (${best.totalMatches} total)`;
    elements.drawDate.textContent = formatDate(best.draw.drawDate);
    elements.jackpot.textContent = formatJackpot(best.draw.jackpot);
    elements.totalMatches.textContent = String(best.totalMatches);
    elements.threeMatches.textContent = String(countThreeMain);
    elements.fourMatches.textContent = String(countFourMain);
    elements.closestMatch.textContent = `${best.mainMatches} main and ${best.specialMatch} special`;
    elements.dataSource.textContent = sourceLabel;

    const verifyUrl = getVerifyUrl(gameKey, best.draw.drawDate);
    if (verifyUrl) {
      elements.verifyLink.href = verifyUrl;
      elements.verifyLink.textContent = "Open official draw page";
    } else {
      elements.verifyLink.textContent = "Unavailable for this draw date";
      elements.verifyLink.removeAttribute("href");
    }

    if (exactFound) {
      elements.exactMessage.textContent = "These numbers were the winning jackpot combination!";
    } else {
      elements.exactMessage.textContent = "No exact jackpot match found in loaded history.";
    }
  }

  function createResultBallMarkup(mainNumbers, specialNumber, matchedMainNumbers, specialMatched) {
    const mainMarkup = mainNumbers
      .map((num) => {
        const classes = ["result-ball"];
        if (matchedMainNumbers.has(num)) {
          classes.push("match");
        }

        return `<span class="${classes.join(" ")}">${num}</span>`;
      })
      .join("");

    const specialClasses = ["result-ball", "special"];
    if (specialMatched) {
      specialClasses.push("match");
    }

    return `${mainMarkup}<span class="${specialClasses.join(" ")}">${specialNumber}</span>`;
  }

  function hasApiJackpot(jackpotText) {
    return typeof jackpotText === "string" && jackpotText.trim().length > 0 && jackpotText.trim().toLowerCase() !== "not listed";
  }

  function formatJackpot(rawJackpot) {
    if (!hasApiJackpot(rawJackpot)) {
      return "Unavailable in this API response";
    }

    return rawJackpot.trim();
  }

  function getVerifyUrl(gameKey, rawDate) {
    const isoDate = normalizeToIsoDate(rawDate);
    if (!isoDate) return "";

    if (gameKey === "powerball") {
      return `https://www.powerball.com/draw-result?DATE=${isoDate}&gc=powerball`;
    }

    if (gameKey === "megamillions") {
      return `https://www.powerball.com/draw-result?DATE=${isoDate}&gc=mega-millions`;
    }

    return "";
  }

  function normalizeToIsoDate(rawDate) {
    const date = new Date(rawDate);
    if (!Number.isFinite(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatDate(rawDate) {
    const date = new Date(rawDate);
    if (!Number.isFinite(date.getTime())) return String(rawDate || "Unknown date");

    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  }

  init();
})();
