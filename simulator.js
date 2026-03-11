(() => {
  const GAME_CONFIG = {
    powerball: {
      name: "Powerball",
      mainMax: 69,
      specialMax: 26,
      apiUrl: "https://data.ny.gov/resource/d6yy-54nr.json?$limit=5000"
    },
    megamillions: {
      name: "Mega Millions",
      mainMax: 70,
      specialMax: 25,
      apiUrl: "https://data.ny.gov/resource/5xaw-6ayf.json?$limit=5000"
    }
  };

  const state = {
    game: "powerball",
    simulation: {
      running: false,
      timerId: null,
      targetAttempts: 0,
      currentAttempts: 0,
      winningTicket: null,
      targetDraw: null,
      targetMainSet: null,
      closest: null,
      gameKey: "powerball"
    }
  };

  const elements = {
    gameButtons: document.querySelectorAll(".toggle-btn"),
    simulateBtn: document.getElementById("simulateBtn"),
    stopSimBtn: document.getElementById("stopSimBtn"),
    simOdds: document.getElementById("simOdds"),
    simTargetDraw: document.getElementById("simTargetDraw"),
    simTargetNumbers: document.getElementById("simTargetNumbers"),
    simAttempts: document.getElementById("simAttempts"),
    simCurrentPick: document.getElementById("simCurrentPick"),
    simClosestSummary: document.getElementById("simClosestSummary"),
    simClosestBalls: document.getElementById("simClosestBalls"),
    simVerifyLink: document.getElementById("simVerifyLink"),
    simMessage: document.getElementById("simMessage")
  };

  function init() {
    bindEvents();
    updateGameToggle();
    elements.simOdds.textContent = formatOdds(getJackpotOdds(GAME_CONFIG[state.game]));
  }

  function bindEvents() {
    elements.gameButtons.forEach((btn) => {
      btn.addEventListener("click", () => switchGame(btn.dataset.game));
    });

    elements.simulateBtn.addEventListener("click", startJackpotSimulation);
    elements.stopSimBtn.addEventListener("click", stopJackpotSimulation);
  }

  function switchGame(gameKey) {
    if (!GAME_CONFIG[gameKey] || state.game === gameKey) return;

    state.game = gameKey;
    stopJackpotSimulation();
    resetSimulationPanel();
    updateGameToggle();
    elements.simOdds.textContent = formatOdds(getJackpotOdds(GAME_CONFIG[state.game]));
  }

  function updateGameToggle() {
    elements.gameButtons.forEach((btn) => {
      const isActive = btn.dataset.game === state.game;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
  }

  async function startJackpotSimulation() {
    stopJackpotSimulation();

    const game = GAME_CONFIG[state.game];
    elements.simMessage.textContent = "Loading the most recent official draw numbers for simulation...";

    let latestDraw;
    try {
      const { draws } = await loadDrawData(state.game);
      latestDraw = getLatestDraw(draws);
      if (!latestDraw) {
        throw new Error("No draw data available for simulator.");
      }
    } catch (error) {
      console.error(error);
      elements.simMessage.textContent = "Could not start simulator because draw data failed to load.";
      return;
    }

    const odds = getJackpotOdds(game);
    const targetAttempts = sampleGeometricAttempts(1 / odds);

    state.simulation.running = true;
    state.simulation.gameKey = state.game;
    state.simulation.targetAttempts = targetAttempts;
    state.simulation.currentAttempts = 0;
    state.simulation.targetDraw = latestDraw;
    state.simulation.targetMainSet = new Set(latestDraw.main);
    state.simulation.winningTicket = {
      main: [...latestDraw.main].sort((a, b) => a - b),
      special: latestDraw.special
    };
    state.simulation.closest = null;

    elements.simMessage.textContent = "Simulation running: each attempt equals one generated ticket trying to match the latest official draw numbers.";
    elements.simAttempts.textContent = "0";
    elements.simOdds.textContent = formatOdds(odds);
    elements.simTargetDraw.textContent = `${formatDate(latestDraw.drawDate)} (${GAME_CONFIG[state.game].name})`;
    elements.simTargetNumbers.innerHTML = createPlainTicketBallMarkup(state.simulation.winningTicket);
    elements.simCurrentPick.innerHTML = createPlainTicketBallMarkup(generateRandomTicket(game));
    elements.simClosestSummary.textContent = "No attempts yet";
    elements.simClosestBalls.innerHTML = "";
    elements.simVerifyLink.textContent = "";
    elements.simVerifyLink.removeAttribute("href");

    tickJackpotSimulation();
  }

  function tickJackpotSimulation() {
    if (!state.simulation.running) return;

    const game = GAME_CONFIG[state.game];
    const remaining = state.simulation.targetAttempts - state.simulation.currentAttempts;
    const batchSize = Math.max(1, Math.min(2000, Math.ceil(remaining / 80)));
    const attemptsThisTick = Math.min(batchSize, remaining);

    let currentPick = generateRandomTicket(game);
    for (let i = 0; i < attemptsThisTick; i += 1) {
      state.simulation.currentAttempts += 1;

      if (state.simulation.currentAttempts !== state.simulation.targetAttempts) {
        currentPick = generateRandomTicket(game);
      } else {
        currentPick = state.simulation.winningTicket;
      }

      const score = scoreTicketAgainstTarget(currentPick);
      updateSimulationClosest(currentPick, score, state.simulation.currentAttempts);

      if (state.simulation.currentAttempts === state.simulation.targetAttempts) {
        break;
      }
    }

    elements.simAttempts.textContent = formatInteger(state.simulation.currentAttempts);
    elements.simCurrentPick.innerHTML = createPlainTicketBallMarkup(currentPick);
    renderSimulationClosest();

    if (state.simulation.currentAttempts >= state.simulation.targetAttempts) {
      elements.simMessage.textContent = `Jackpot hit after ${formatInteger(state.simulation.targetAttempts)} attempts by matching the latest official draw numbers.`;

      const verifyUrl = getVerifyUrl(
        state.simulation.gameKey,
        state.simulation.targetDraw ? state.simulation.targetDraw.drawDate : ""
      );
      if (verifyUrl) {
        elements.simVerifyLink.href = verifyUrl;
        elements.simVerifyLink.textContent = "Open official draw page";
      }

      stopJackpotSimulation(false);
      return;
    }

    state.simulation.timerId = window.setTimeout(tickJackpotSimulation, 22);
  }

  function stopJackpotSimulation(resetMessage = true) {
    if (state.simulation.timerId) {
      window.clearTimeout(state.simulation.timerId);
      state.simulation.timerId = null;
    }

    if (state.simulation.running && resetMessage) {
      elements.simMessage.textContent = "Simulation stopped.";
    }

    state.simulation.running = false;
  }

  function resetSimulationPanel() {
    elements.simTargetDraw.textContent = "-";
    elements.simTargetNumbers.innerHTML = "";
    elements.simAttempts.textContent = "0";
    elements.simCurrentPick.innerHTML = "";
    elements.simClosestSummary.textContent = "";
    elements.simClosestBalls.innerHTML = "";
    elements.simVerifyLink.textContent = "";
    elements.simVerifyLink.removeAttribute("href");
    elements.simMessage.textContent = "";
    state.simulation.closest = null;
    state.simulation.targetMainSet = null;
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

      return { draws: parsedFromApi };
    } finally {
      clearTimeout(timeoutId);
    }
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
          main: numbers.slice(0, 5),
          special
        };
      })
      .filter(Boolean);
  }

  function getLatestDraw(draws) {
    if (!Array.isArray(draws) || draws.length === 0) return null;

    return draws.reduce((latest, draw) => {
      if (!latest) return draw;
      const drawTs = new Date(draw.drawDate).getTime();
      const latestTs = new Date(latest.drawDate).getTime();
      if (Number.isFinite(drawTs) && Number.isFinite(latestTs)) {
        return drawTs > latestTs ? draw : latest;
      }
      return latest;
    }, null);
  }

  function getJackpotOdds(game) {
    return combination(game.mainMax, 5) * game.specialMax;
  }

  function combination(n, k) {
    if (k > n || k < 0) return 0;
    const r = Math.min(k, n - k);
    let result = 1;
    for (let i = 1; i <= r; i += 1) {
      result = (result * (n - r + i)) / i;
    }
    return Math.round(result);
  }

  function sampleGeometricAttempts(probability) {
    let u = Math.random();
    if (u >= 1) {
      u = 0.9999999999999999;
    }

    const denominator = Math.log1p(-probability);
    const attempts = Math.floor(Math.log(1 - u) / denominator) + 1;
    if (Number.isFinite(attempts) && attempts > 0) {
      return attempts;
    }

    return Math.max(1, Math.ceil(10 / probability));
  }

  function generateRandomTicket(game) {
    const mainSet = new Set();
    while (mainSet.size < 5) {
      mainSet.add(randomIntInRange(game.mainMax));
    }

    const main = [...mainSet].sort((a, b) => a - b);
    const special = randomIntInRange(game.specialMax);
    return { main, special };
  }

  function randomIntInRange(max) {
    return Math.floor(Math.random() * max) + 1;
  }

  function scoreTicketAgainstTarget(ticket) {
    let mainMatches = 0;
    if (state.simulation.targetMainSet) {
      ticket.main.forEach((num) => {
        if (state.simulation.targetMainSet.has(num)) {
          mainMatches += 1;
        }
      });
    }

    const specialMatch =
      state.simulation.winningTicket && ticket.special === state.simulation.winningTicket.special ? 1 : 0;
    return {
      mainMatches,
      specialMatch,
      totalMatches: mainMatches + specialMatch
    };
  }

  function updateSimulationClosest(ticket, score, attemptNumber) {
    const currentBest = state.simulation.closest;
    if (!currentBest || isBetterSimulationScore(score, currentBest.score)) {
      state.simulation.closest = {
        attemptNumber,
        ticket: {
          main: [...ticket.main],
          special: ticket.special
        },
        score
      };
    }
  }

  function isBetterSimulationScore(candidate, currentBest) {
    if (candidate.totalMatches !== currentBest.totalMatches) {
      return candidate.totalMatches > currentBest.totalMatches;
    }

    if (candidate.mainMatches !== currentBest.mainMatches) {
      return candidate.mainMatches > currentBest.mainMatches;
    }

    return candidate.specialMatch > currentBest.specialMatch;
  }

  function renderSimulationClosest() {
    const closest = state.simulation.closest;
    if (!closest) {
      elements.simClosestSummary.textContent = "No attempts yet";
      elements.simClosestBalls.innerHTML = "";
      return;
    }

    elements.simClosestSummary.textContent = `${closest.score.mainMatches} main + ${closest.score.specialMatch} special (${closest.score.totalMatches} total) on attempt ${formatInteger(closest.attemptNumber)}`;

    const matchedMain = new Set(
      closest.ticket.main.filter((num) => state.simulation.targetMainSet && state.simulation.targetMainSet.has(num))
    );
    const specialMatched =
      Boolean(state.simulation.winningTicket) && closest.ticket.special === state.simulation.winningTicket.special;

    elements.simClosestBalls.innerHTML = createResultBallMarkup(
      closest.ticket.main,
      closest.ticket.special,
      matchedMain,
      specialMatched
    );
  }

  function createPlainTicketBallMarkup(ticket) {
    if (!ticket) return "";
    return createResultBallMarkup(ticket.main, ticket.special, new Set(), false);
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

  function formatOdds(odds) {
    return `1 in ${formatInteger(odds)}`;
  }

  function formatInteger(value) {
    return Number(value).toLocaleString();
  }

  init();
})();
