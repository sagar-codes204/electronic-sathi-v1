/* ==========================================================================
   CircuitSathi – Your Electronics Learning Companion
   Main JavaScript Module (Vanilla ES6, Zero External Dependencies)
   ========================================================================== */

"use strict";

/* --------------------------------------------------------------------------
   1. SHARED CONSTANTS & FORMATTING HELPERS
   -------------------------------------------------------------------------- */

const RESISTANCE_UNITS = {
  Ohm: { factor: 1, label: "Ω" },
  kOhm: { factor: 1e3, label: "kΩ" },
  MOhm: { factor: 1e6, label: "MΩ" },
};

const VOLTAGE_UNITS = {
  V: { factor: 1, label: "V" },
  mV: { factor: 1e-3, label: "mV" },
  kV: { factor: 1e3, label: "kV" },
};

const CURRENT_UNITS = {
  A: { factor: 1, label: "A" },
  mA: { factor: 1e-3, label: "mA" },
  uA: { factor: 1e-6, label: "µA" },
};

const STORAGE_KEY_BEST_SCORE = "circuitsathi_quiz_best_score";
const MAX_RESISTORS = 10;
const MIN_RESISTORS = 2;

/**
 * Formats a number cleanly without ugly floating-point trailing zeros.
 * Example: 4.700000000000001 -> "4.7", 10000 -> "10,000"
 */
function formatNumber(value, maxDecimals = 4) {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";

  const absVal = Math.abs(value);
  if (absVal > 0 && absVal < 0.0001) {
    return value.toExponential(3);
  }
  if (absVal >= 1e9) {
    return value.toExponential(3);
  }

  const rounded = Number(value.toFixed(maxDecimals));
  return rounded.toLocaleString("en-US", {
    maximumFractionDigits: maxDecimals,
  });
}

/**
 * Formats resistance in the most human-readable unit (Ω, kΩ, MΩ, or GΩ).
 */
function formatResistanceAuto(ohms) {
  if (!Number.isFinite(ohms)) return "—";
  const abs = Math.abs(ohms);
  if (abs >= 1e9) return `${formatNumber(ohms / 1e9, 4)} GΩ`;
  if (abs >= 1e6) return `${formatNumber(ohms / 1e6, 4)} MΩ`;
  if (abs >= 1e3) return `${formatNumber(ohms / 1e3, 4)} kΩ`;
  return `${formatNumber(ohms, 4)} Ω`;
}

function formatVoltageAuto(volts) {
  if (!Number.isFinite(volts)) return "—";
  const abs = Math.abs(volts);
  if (abs >= 1e3) return `${formatNumber(volts / 1e3, 3)} kV`;
  if (abs > 0 && abs < 1) return `${formatNumber(volts * 1e3, 3)} mV`;
  return `${formatNumber(volts, 4)} V`;
}

function formatCurrentAuto(amps) {
  if (!Number.isFinite(amps)) return "—";
  const abs = Math.abs(amps);
  if (abs === 0) return "0 A";
  if (abs < 1e-3) return `${formatNumber(amps * 1e6, 3)} µA`;
  if (abs < 1) return `${formatNumber(amps * 1e3, 3)} mA`;
  return `${formatNumber(amps, 4)} A`;
}

function formatPowerAuto(watts) {
  if (!Number.isFinite(watts)) return "—";
  const abs = Math.abs(watts);
  if (abs === 0) return "0 W";
  if (abs >= 1e3) return `${formatNumber(watts / 1e3, 3)} kW`;
  if (abs < 1e-3) return `${formatNumber(watts * 1e6, 3)} µW`;
  if (abs < 1) return `${formatNumber(watts * 1e3, 3)} mW`;
  return `${formatNumber(watts, 4)} W`;
}

/**
 * Helper to create an SVG element cleanly with attributes.
 */
function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, String(val));
  }
  return el;
}

/**
 * Replaces the contents of an ordered list with step strings (safe textContent).
 */
function renderStepsList(listEl, steps) {
  listEl.innerHTML = "";
  steps.forEach((stepText) => {
    const li = document.createElement("li");
    li.textContent = stepText;
    listEl.appendChild(li);
  });
}

function showError(boxEl, message) {
  boxEl.textContent = message;
  boxEl.classList.remove("hidden");
}

function hideError(boxEl) {
  boxEl.textContent = "";
  boxEl.classList.add("hidden");
}

/* --------------------------------------------------------------------------
   2. NAVIGATION & MOBILE MENU
   -------------------------------------------------------------------------- */

function initNavigation() {
  const menuBtn = document.getElementById("mobileMenuBtn");
  const mainNav = document.getElementById("mainNav");
  const navLinks = Array.from(document.querySelectorAll(".main-nav .nav-link"));

  menuBtn.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("open");
    menuBtn.classList.toggle("open", isOpen);
    menuBtn.setAttribute("aria-expanded", String(isOpen));
  });

  // Close mobile menu after clicking a link
  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      mainNav.classList.remove("open");
      menuBtn.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });
  });

  // Highlight active section in navbar on scroll
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const targetId = `#${entry.target.id}`;
            navLinks.forEach((link) => {
              link.classList.toggle("active", link.getAttribute("href") === targetId);
            });
          }
        });
      },
      { rootMargin: "-30% 0px -60% 0px" }
    );
    sections.forEach((sec) => observer.observe(sec));
  }
}

/* --------------------------------------------------------------------------
   3. 4-BAND RESISTOR COLOUR CODE CALCULATOR (IEC 60062)
   -------------------------------------------------------------------------- */

const RESISTOR_COLOURS = {
  black:  { name: "Black",  hex: "#111827", digit: 0,    multiplier: 1,          multLabel: "×1 Ω",      tolerance: null },
  brown:  { name: "Brown",  hex: "#78350f", digit: 1,    multiplier: 10,         multLabel: "×10 Ω",     tolerance: 1 },
  red:    { name: "Red",    hex: "#dc2626", digit: 2,    multiplier: 100,        multLabel: "×100 Ω",    tolerance: 2 },
  orange: { name: "Orange", hex: "#ea580c", digit: 3,    multiplier: 1000,       multLabel: "×1 kΩ",     tolerance: null },
  yellow: { name: "Yellow", hex: "#facc15", digit: 4,    multiplier: 10000,      multLabel: "×10 kΩ",    tolerance: null },
  green:  { name: "Green",  hex: "#16a34a", digit: 5,    multiplier: 100000,     multLabel: "×100 kΩ",   tolerance: 0.5 },
  blue:   { name: "Blue",   hex: "#2563eb", digit: 6,    multiplier: 1000000,    multLabel: "×1 MΩ",     tolerance: 0.25 },
  violet: { name: "Violet", hex: "#7c3aed", digit: 7,    multiplier: 10000000,   multLabel: "×10 MΩ",    tolerance: 0.1 },
  grey:   { name: "Grey",   hex: "#64748b", digit: 8,    multiplier: 100000000,  multLabel: "×100 MΩ",   tolerance: 0.05 },
  white:  { name: "White",  hex: "#f8fafc", digit: 9,    multiplier: 1000000000, multLabel: "×1 GΩ",     tolerance: null },
  gold:   { name: "Gold",   hex: "#d4af37", digit: null, multiplier: 0.1,        multLabel: "×0.1 Ω",    tolerance: 5 },
  silver: { name: "Silver", hex: "#94a3b8", digit: null, multiplier: 0.01,       multLabel: "×0.01 Ω",   tolerance: 10 },
  none:   { name: "None",   hex: "#e5c68f", digit: null, multiplier: null,       multLabel: "—",         tolerance: 20 },
};

function populateResistorReferenceTable() {
  const tbody = document.getElementById("colourRefTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  Object.values(RESISTOR_COLOURS).forEach((colour) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    const swatch = document.createElement("span");
    swatch.className = "table-swatch";
    swatch.style.backgroundColor = colour.name === "None" ? "transparent" : colour.hex;
    if (colour.name === "None") swatch.style.borderStyle = "dashed";
    tdName.appendChild(swatch);
    tdName.appendChild(document.createTextNode(colour.name));

    const tdDigit = document.createElement("td");
    tdDigit.textContent = colour.digit !== null ? String(colour.digit) : "—";

    const tdMult = document.createElement("td");
    tdMult.textContent = colour.multLabel;

    const tdTol = document.createElement("td");
    tdTol.textContent = colour.tolerance !== null ? `±${colour.tolerance}%` : "—";

    tr.append(tdName, tdDigit, tdMult, tdTol);
    tbody.appendChild(tr);
  });
}

function initResistorCalculator() {
  const band1Sel = document.getElementById("band1Select");
  const band2Sel = document.getElementById("band2Select");
  const band3Sel = document.getElementById("band3Select");
  const band4Sel = document.getElementById("band4Select");

  const swatches = {
    b1: document.getElementById("swatchBand1"),
    b2: document.getElementById("swatchBand2"),
    b3: document.getElementById("swatchBand3"),
    b4: document.getElementById("swatchBand4"),
  };

  const svgBands = {
    b1: document.getElementById("svgBand1"),
    b2: document.getElementById("svgBand2"),
    b3: document.getElementById("svgBand3"),
    b4: document.getElementById("svgBand4"),
  };

  const svgLabels = {
    b1: document.getElementById("svgBand1Label"),
    b2: document.getElementById("svgBand2Label"),
    b3: document.getElementById("svgBand3Label"),
    b4: document.getElementById("svgBand4Label"),
  };

  const calcBtn = document.getElementById("calcResistorBtn");
  const resetBtn = document.getElementById("resetResistorBtn");
  const errorBox = document.getElementById("resistorError");
  const resultPanel = document.getElementById("resistorResult");

  // Populate dropdown options based on IEC 60062 standard rules
  const entries = Object.entries(RESISTOR_COLOURS);
  entries.forEach(([key, data]) => {
    // Band 1: digits 1–9 (standard 4-band resistor doesn't start with black 0)
    if (data.digit !== null && data.digit >= 1) {
      band1Sel.add(new Option(`${data.name} (${data.digit})`, key));
    }
    // Band 2: digits 0–9
    if (data.digit !== null) {
      band2Sel.add(new Option(`${data.name} (${data.digit})`, key));
    }
    // Band 3: multiplier
    if (data.multiplier !== null) {
      band3Sel.add(new Option(`${data.name} (${data.multLabel})`, key));
    }
    // Band 4: tolerance
    if (data.tolerance !== null) {
      band4Sel.add(new Option(`${data.name} (±${data.tolerance}%)`, key));
    }
  });

  function updateVisualBands() {
    const map = [
      { sel: band1Sel, swatch: swatches.b1, rect: svgBands.b1, label: svgLabels.b1, defaultText: "Band 1" },
      { sel: band2Sel, swatch: swatches.b2, rect: svgBands.b2, label: svgLabels.b2, defaultText: "Band 2" },
      { sel: band3Sel, swatch: swatches.b3, rect: svgBands.b3, label: svgLabels.b3, defaultText: "Multiplier" },
      { sel: band4Sel, swatch: swatches.b4, rect: svgBands.b4, label: svgLabels.b4, defaultText: "Tolerance" },
    ];

    map.forEach(({ sel, swatch, rect, label, defaultText }) => {
      const colour = RESISTOR_COLOURS[sel.value];
      sel.classList.remove("is-invalid");

      if (!colour) {
        swatch.style.backgroundColor = "#e2e8f0";
        swatch.style.borderStyle = "solid";
        rect.setAttribute("fill", "#cbd5e1");
        label.textContent = defaultText;
      } else {
        swatch.style.backgroundColor = sel.value === "none" ? "transparent" : colour.hex;
        swatch.style.borderStyle = sel.value === "none" ? "dashed" : "solid";
        rect.setAttribute("fill", colour.hex);
        label.textContent = colour.name;
      }
    });
  }

  /**
   * Core calculation for a 4-band resistor:
   * Resistance = ((Digit1 * 10) + Digit2) * Multiplier
   */
  function calculateResistor(showMissingErrors = true) {
    const selects = [
      { el: band1Sel, name: "Band 1 (1st Digit)" },
      { el: band2Sel, name: "Band 2 (2nd Digit)" },
      { el: band3Sel, name: "Band 3 (Multiplier)" },
      { el: band4Sel, name: "Band 4 (Tolerance)" },
    ];

    const missing = selects.filter((item) => !item.el.value);
    if (missing.length > 0) {
      resultPanel.classList.add("hidden");
      if (showMissingErrors) {
        missing.forEach((item) => item.el.classList.add("is-invalid"));
        showError(
          errorBox,
          `Please select all four resistor bands before calculating. Missing: ${missing.map((m) => m.name).join(", ")}.`
        );
      }
      return;
    }

    hideError(errorBox);

    const b1 = RESISTOR_COLOURS[band1Sel.value];
    const b2 = RESISTOR_COLOURS[band2Sel.value];
    const b3 = RESISTOR_COLOURS[band3Sel.value];
    const b4 = RESISTOR_COLOURS[band4Sel.value];

    const significantDigits = b1.digit * 10 + b2.digit;
    const rawOhms = significantDigits * b3.multiplier;
    const ohms = Number(rawOhms.toPrecision(12));
    const kiloOhms = ohms / 1e3;
    const megaOhms = ohms / 1e6;

    const tolPercent = b4.tolerance;
    const tolDelta = (ohms * tolPercent) / 100;
    const minOhms = ohms - tolDelta;
    const maxOhms = ohms + tolDelta;

    document.getElementById("resistorBandSummary").textContent =
      `${b1.name} • ${b2.name} • ${b3.name} • ${b4.name}`;
    document.getElementById("resOhms").textContent = `${formatNumber(ohms, 4)} Ω`;
    document.getElementById("resKiloOhms").textContent = `${formatNumber(kiloOhms, 6)} kΩ`;
    document.getElementById("resMegaOhms").textContent = `${formatNumber(megaOhms, 6)} MΩ`;
    document.getElementById("resTolerance").textContent = `±${tolPercent}%`;

    document.getElementById("resMinValue").textContent = formatResistanceAuto(minOhms);
    document.getElementById("resNominalValue").textContent = formatResistanceAuto(ohms);
    document.getElementById("resMaxValue").textContent = formatResistanceAuto(maxOhms);

    const steps = [
      `Band 1 (${b1.name}) = first significant digit: ${b1.digit}`,
      `Band 2 (${b2.name}) = second significant digit: ${b2.digit}`,
      `Combine the first two digits: ${b1.digit}${b2.digit} (${significantDigits})`,
      `Multiply by Band 3 (${b3.name}, ${b3.multLabel}): ${significantDigits} × ${b3.multiplier} = ${formatNumber(ohms, 4)} Ω`,
      `Convert units: ${formatNumber(kiloOhms, 6)} kΩ  |  ${formatNumber(megaOhms, 6)} MΩ`,
      `Apply Band 4 tolerance (${b4.name}, ±${tolPercent}%): ±${formatResistanceAuto(tolDelta)}, so actual range is ${formatResistanceAuto(minOhms)} to ${formatResistanceAuto(maxOhms)}.`,
    ];
    renderStepsList(document.getElementById("resistorSteps"), steps);
    resultPanel.classList.remove("hidden");
  }

  [band1Sel, band2Sel, band3Sel, band4Sel].forEach((sel) => {
    sel.addEventListener("change", () => {
      updateVisualBands();
      if (band1Sel.value && band2Sel.value && band3Sel.value && band4Sel.value) {
        calculateResistor(false);
      } else {
        hideError(errorBox);
        resultPanel.classList.add("hidden");
      }
    });
  });

  calcBtn.addEventListener("click", () => calculateResistor(true));

  resetBtn.addEventListener("click", () => {
    band1Sel.value = "";
    band2Sel.value = "";
    band3Sel.value = "";
    band4Sel.value = "";
    updateVisualBands();
    hideError(errorBox);
    resultPanel.classList.add("hidden");
  });

  // Quick presets for effortless learning & classroom demos
  document.querySelectorAll("[data-resistor-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [c1, c2, c3, c4] = btn.dataset.resistorPreset.split(",");
      band1Sel.value = c1;
      band2Sel.value = c2;
      band3Sel.value = c3;
      band4Sel.value = c4;
      updateVisualBands();
      calculateResistor(true);
    });
  });

  // Default welcoming example: 4.7 kΩ ±5% (Yellow, Violet, Red, Gold)
  band1Sel.value = "yellow";
  band2Sel.value = "violet";
  band3Sel.value = "red";
  band4Sel.value = "gold";
  updateVisualBands();
  calculateResistor(false);
}

/* --------------------------------------------------------------------------
   4. OHM'S LAW CALCULATOR
   -------------------------------------------------------------------------- */

function initOhmsLawCalculator() {
  const vInput = document.getElementById("ohmVoltage");
  const iInput = document.getElementById("ohmCurrent");
  const rInput = document.getElementById("ohmResistance");
  const vUnit = document.getElementById("ohmVoltageUnit");
  const iUnit = document.getElementById("ohmCurrentUnit");
  const rUnit = document.getElementById("ohmResistanceUnit");

  const calcBtn = document.getElementById("calcOhmBtn");
  const resetBtn = document.getElementById("resetOhmBtn");
  const errorBox = document.getElementById("ohmError");
  const resultPanel = document.getElementById("ohmResult");
  const flowDots = document.getElementById("ohmFlowDots");

  const svgV = document.getElementById("svgOhmV");
  const svgI = document.getElementById("svgOhmI");
  const svgR = document.getElementById("svgOhmR");
  const svgP = document.getElementById("svgOhmP");

  const cardV = document.getElementById("cardOhmV");
  const cardI = document.getElementById("cardOhmI");
  const cardR = document.getElementById("cardOhmR");

  function clearInvalidStates() {
    [vInput, iInput, rInput].forEach((el) => el.classList.remove("is-invalid"));
    [cardV, cardI, cardR].forEach((card) => card.classList.remove("solved-highlight"));
  }

  function resetDiagram() {
    svgV.textContent = "V = ?";
    svgI.textContent = "I = ?";
    svgR.textContent = "R = ?";
    svgP.textContent = "Power P = ?";
    flowDots.classList.add("hidden");
  }

  function parseOptionalNumber(inputEl) {
    const raw = inputEl.value.trim();
    if (raw === "") return { provided: false, value: NaN };
    const num = Number(raw);
    if (!Number.isFinite(num)) return { provided: true, valid: false, value: NaN };
    return { provided: true, valid: true, value: num };
  }

  function calculateOhmsLaw() {
    clearInvalidStates();
    hideError(errorBox);

    const vParsed = parseOptionalNumber(vInput);
    const iParsed = parseOptionalNumber(iInput);
    const rParsed = parseOptionalNumber(rInput);

    // Check malformed numbers
    if (
      (vParsed.provided && !vParsed.valid) ||
      (iParsed.provided && !iParsed.valid) ||
      (rParsed.provided && !rParsed.valid)
    ) {
      if (vParsed.provided && !vParsed.valid) vInput.classList.add("is-invalid");
      if (iParsed.provided && !iParsed.valid) iInput.classList.add("is-invalid");
      if (rParsed.provided && !rParsed.valid) rInput.classList.add("is-invalid");
      resultPanel.classList.add("hidden");
      resetDiagram();
      showError(errorBox, "Please enter valid numeric values only.");
      return;
    }

    const providedCount =
      (vParsed.provided ? 1 : 0) +
      (iParsed.provided ? 1 : 0) +
      (rParsed.provided ? 1 : 0);

    if (providedCount < 2) {
      resultPanel.classList.add("hidden");
      resetDiagram();
      showError(errorBox, "Please enter any TWO values (V, I, or R) and leave the third field blank.");
      return;
    }

    if (providedCount === 3) {
      resultPanel.classList.add("hidden");
      resetDiagram();
      showError(errorBox, "You entered all three values. Please clear ONE field so CircuitSathi knows which quantity to calculate.");
      return;
    }

    // Check negative values
    if (vParsed.provided && vParsed.value < 0) {
      vInput.classList.add("is-invalid");
      showError(errorBox, "Voltage cannot be negative in this basic DC calculator.");
      resultPanel.classList.add("hidden");
      resetDiagram();
      return;
    }
    if (iParsed.provided && iParsed.value < 0) {
      iInput.classList.add("is-invalid");
      showError(errorBox, "Current cannot be negative in this basic DC calculator.");
      resultPanel.classList.add("hidden");
      resetDiagram();
      return;
    }
    if (rParsed.provided && rParsed.value < 0) {
      rInput.classList.add("is-invalid");
      showError(errorBox, "Resistance cannot be negative.");
      resultPanel.classList.add("hidden");
      resetDiagram();
      return;
    }

    // Convert entered values to SI base units (Volts, Amperes, Ohms)
    let V = vParsed.provided ? vParsed.value * VOLTAGE_UNITS[vUnit.value].factor : NaN;
    let I = iParsed.provided ? iParsed.value * CURRENT_UNITS[iUnit.value].factor : NaN;
    let R = rParsed.provided ? rParsed.value * RESISTANCE_UNITS[rUnit.value].factor : NaN;

    let formulaText = "";
    let solvedLabel = "";
    const steps = [];

    if (!vParsed.provided) {
      // Solve for Voltage: V = I × R
      V = I * R;
      formulaText = "V = I × R";
      solvedLabel = `Solved for Voltage: ${formatVoltageAuto(V)}`;
      cardV.classList.add("solved-highlight");
      steps.push(`Selected formula to find Voltage: V = I × R`);
      steps.push(`Convert to SI units: I = ${formatNumber(I, 6)} A, R = ${formatNumber(R, 4)} Ω`);
      steps.push(`Substitute values: V = ${formatNumber(I, 6)} × ${formatNumber(R, 4)} = ${formatNumber(V, 4)} V (${formatVoltageAuto(V)})`);
    } else if (!iParsed.provided) {
      // Solve for Current: I = V / R
      if (R === 0) {
        rInput.classList.add("is-invalid");
        resultPanel.classList.add("hidden");
        resetDiagram();
        showError(errorBox, "Resistance cannot be 0 Ω when solving for Current (division by zero).");
        return;
      }
      I = V / R;
      formulaText = "I = V ÷ R";
      solvedLabel = `Solved for Current: ${formatCurrentAuto(I)}`;
      cardI.classList.add("solved-highlight");
      steps.push(`Selected formula to find Current: I = V ÷ R`);
      steps.push(`Convert to SI units: V = ${formatNumber(V, 4)} V, R = ${formatNumber(R, 4)} Ω`);
      steps.push(`Substitute values: I = ${formatNumber(V, 4)} ÷ ${formatNumber(R, 4)} = ${formatNumber(I, 6)} A (${formatCurrentAuto(I)})`);
    } else {
      // Solve for Resistance: R = V / I
      if (I === 0) {
        iInput.classList.add("is-invalid");
        resultPanel.classList.add("hidden");
        resetDiagram();
        showError(errorBox, "Current cannot be 0 A when solving for Resistance (division by zero).");
        return;
      }
      R = V / I;
      formulaText = "R = V ÷ I";
      solvedLabel = `Solved for Resistance: ${formatResistanceAuto(R)}`;
      cardR.classList.add("solved-highlight");
      steps.push(`Selected formula to find Resistance: R = V ÷ I`);
      steps.push(`Convert to SI units: V = ${formatNumber(V, 4)} V, I = ${formatNumber(I, 6)} A`);
      steps.push(`Substitute values: R = ${formatNumber(V, 4)} ÷ ${formatNumber(I, 6)} = ${formatNumber(R, 4)} Ω (${formatResistanceAuto(R)})`);
    }

    const P = V * I;
    steps.push(`Bonus — Electrical Power: P = V × I = ${formatNumber(V, 4)} × ${formatNumber(I, 6)} = ${formatPowerAuto(P)}`);

    // Update Result Panel
    document.getElementById("ohmSolvedBadge").textContent = solvedLabel;
    document.getElementById("ohmFormulaPill").textContent = formulaText;
    document.getElementById("resOhmV").textContent = formatVoltageAuto(V);
    document.getElementById("resOhmI").textContent = formatCurrentAuto(I);
    document.getElementById("resOhmR").textContent = formatResistanceAuto(R);
    document.getElementById("resOhmP").textContent = formatPowerAuto(P);
    renderStepsList(document.getElementById("ohmSteps"), steps);
    resultPanel.classList.remove("hidden");

    // Update Live SVG Circuit Diagram
    svgV.textContent = formatVoltageAuto(V);
    svgI.textContent = `I = ${formatCurrentAuto(I)}`;
    svgR.textContent = formatResistanceAuto(R);
    svgP.textContent = `Power = ${formatPowerAuto(P)}`;

    if (I > 0) {
      flowDots.classList.remove("hidden");
    } else {
      flowDots.classList.add("hidden");
    }
  }

  calcBtn.addEventListener("click", calculateOhmsLaw);

  // Support pressing Enter inside any input field
  [vInput, iInput, rInput].forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        calculateOhmsLaw();
      }
    });
    input.addEventListener("input", () => input.classList.remove("is-invalid"));
  });

  resetBtn.addEventListener("click", () => {
    vInput.value = "";
    iInput.value = "";
    rInput.value = "";
    vUnit.value = "V";
    iUnit.value = "A";
    rUnit.value = "Ohm";
    clearInvalidStates();
    hideError(errorBox);
    resultPanel.classList.add("hidden");
    resetDiagram();
  });

  // Example presets
  document.querySelectorAll("[data-ohm-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pairs = Object.fromEntries(
        btn.dataset.ohmPreset.split(",").map((p) => p.split("="))
      );
      vInput.value = pairs.v ?? "";
      vUnit.value = pairs.vUnit ?? "V";
      iInput.value = pairs.i ?? "";
      iUnit.value = pairs.iUnit ?? "A";
      rInput.value = pairs.r ?? "";
      rUnit.value = pairs.rUnit ?? "Ohm";
      calculateOhmsLaw();
    });
  });

  resetDiagram();
}

/* --------------------------------------------------------------------------
   5. SERIES & PARALLEL RESISTANCE CALCULATORS + DYNAMIC SVG DIAGRAMS
   -------------------------------------------------------------------------- */

/**
 * Generates a crisp zigzag horizontal resistor symbol inside an SVG group.
 */
function appendHorizontalResistor(svg, xStart, y, label, valueText) {
  // Zigzag width = 56px centered starting at xStart
  const points = [
    [xStart, y],
    [xStart + 8, y],
    [xStart + 13, y - 10],
    [xStart + 21, y + 10],
    [xStart + 29, y - 10],
    [xStart + 37, y + 10],
    [xStart + 45, y - 10],
    [xStart + 50, y],
    [xStart + 58, y],
  ]
    .map((p) => p.join(","))
    .join(" ");

  svg.appendChild(
    createSvgEl("polyline", {
      points,
      fill: "none",
      stroke: "#0f172a",
      "stroke-width": 2.6,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
    })
  );

  const labelEl = createSvgEl("text", {
    x: xStart + 29,
    y: y - 18,
    "text-anchor": "middle",
    "font-size": 12,
    "font-weight": 700,
    fill: "#1d4ed8",
  });
  labelEl.textContent = label;
  svg.appendChild(labelEl);

  const valEl = createSvgEl("text", {
    x: xStart + 29,
    y: y + 25,
    "text-anchor": "middle",
    "font-size": 10.5,
    "font-weight": 600,
    fill: "#334155",
  });
  valEl.textContent = valueText;
  svg.appendChild(valEl);
}

/**
 * Draws a dynamic SVG schematic for N resistors in SERIES.
 */
function renderSeriesDiagram(container, resistors, totalOhms = null) {
  container.innerHTML = "";
  const count = resistors.length;
  const rWidth = 58;
  const gap = 28;
  const leftPad = 60;
  const rightPad = 40;
  const totalBranchW = count * rWidth + (count - 1) * gap;
  const width = Math.max(360, leftPad + totalBranchW + rightPad);
  const height = 165;
  const topY = 64;
  const botY = 128;

  const svg = createSvgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: Math.min(width, 540),
    height,
    role: "img",
    "aria-label": `Series circuit diagram with ${count} resistors`,
  });

  // Left battery source
  svg.appendChild(createSvgEl("line", { x1: 30, y1: topY, x2: 30, y2: 86, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: 30, y1: 106, x2: 30, y2: botY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: 19, y1: 86, x2: 41, y2: 86, stroke: "#0f172a", "stroke-width": 3.5 }));
  svg.appendChild(createSvgEl("line", { x1: 23, y1: 96, x2: 37, y2: 96, stroke: "#0f172a", "stroke-width": 2.5 }));
  svg.appendChild(createSvgEl("line", { x1: 19, y1: 106, x2: 41, y2: 106, stroke: "#0f172a", "stroke-width": 3.5 }));

  const plusTxt = createSvgEl("text", { x: 14, y: 82, "font-size": 12, "font-weight": 700, fill: "#dc2626" });
  plusTxt.textContent = "+";
  svg.appendChild(plusTxt);

  // Top leading wire and bottom return wire
  svg.appendChild(createSvgEl("line", { x1: 30, y1: topY, x2: leftPad, y2: topY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: leftPad + totalBranchW, y1: topY, x2: width - 20, y2: topY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: width - 20, y1: topY, x2: width - 20, y2: botY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: width - 20, y1: botY, x2: 30, y2: botY, stroke: "#1e293b", "stroke-width": 2.6 }));

  // Current arrow
  svg.appendChild(createSvgEl("polygon", { points: "52,64 43,59 43,69", fill: "#0ea5e9" }));

  // Draw each resistor in series
  resistors.forEach((r, idx) => {
    const xStart = leftPad + idx * (rWidth + gap);
    const valStr = r.ohms > 0 ? formatResistanceAuto(r.ohms) : "?";
    appendHorizontalResistor(svg, xStart, topY, `R${idx + 1}`, valStr);

    if (idx < count - 1) {
      svg.appendChild(
        createSvgEl("line", {
          x1: xStart + rWidth,
          y1: topY,
          x2: xStart + rWidth + gap,
          y2: topY,
          stroke: "#1e293b",
          "stroke-width": 2.6,
        })
      );
    }
  });

  // Bottom total label
  const totalTxt = createSvgEl("text", {
    x: width / 2,
    y: 150,
    "text-anchor": "middle",
    "font-size": 12,
    "font-weight": 700,
    fill: totalOhms !== null ? "#15803d" : "#64748b",
  });
  totalTxt.textContent =
    totalOhms !== null ? `Total Rₜ = ${formatResistanceAuto(totalOhms)}` : "Same current I flows through all resistors";
  svg.appendChild(totalTxt);

  container.appendChild(svg);
}

/**
 * Draws a dynamic SVG schematic for N resistors in PARALLEL.
 */
function renderParallelDiagram(container, resistors, eqOhms = null) {
  container.innerHTML = "";
  const count = resistors.length;
  const branchSpacing = 66;
  const topPad = 36;
  const bottomPad = 48;
  const width = 360;
  const height = topPad + (count - 1) * branchSpacing + bottomPad + 24;
  const leftBusX = 95;
  const rightBusX = 285;
  const midX = (leftBusX + rightBusX) / 2 - 29; // resistor starts here (width 58)

  const svg = createSvgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: 360,
    height,
    role: "img",
    "aria-label": `Parallel circuit diagram with ${count} resistors`,
  });

  const firstY = topPad;
  const lastY = topPad + (count - 1) * branchSpacing;
  const returnY = lastY + 28;
  const busMidY = (firstY + returnY) / 2;

  // Vertical left (+ bus) and right (− bus)
  svg.appendChild(createSvgEl("line", { x1: leftBusX, y1: firstY, x2: leftBusX, y2: lastY, stroke: "#1e293b", "stroke-width": 2.8 }));
  svg.appendChild(createSvgEl("line", { x1: rightBusX, y1: firstY, x2: rightBusX, y2: lastY, stroke: "#1e293b", "stroke-width": 2.8 }));

  // Electrically accurate battery loop:
  // (+) top terminal -> leftBusX, (−) bottom terminal -> return wire -> rightBusX
  svg.appendChild(createSvgEl("line", { x1: 36, y1: firstY, x2: leftBusX, y2: firstY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: 36, y1: firstY, x2: 36, y2: busMidY - 10, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: 36, y1: busMidY + 10, x2: 36, y2: returnY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: 36, y1: returnY, x2: rightBusX, y2: returnY, stroke: "#1e293b", "stroke-width": 2.6 }));
  svg.appendChild(createSvgEl("line", { x1: rightBusX, y1: lastY, x2: rightBusX, y2: returnY, stroke: "#1e293b", "stroke-width": 2.6 }));

  // Battery symbol (plates cleanly span busMidY - 10 to busMidY + 10)
  svg.appendChild(createSvgEl("line", { x1: 24, y1: busMidY - 10, x2: 48, y2: busMidY - 10, stroke: "#0f172a", "stroke-width": 3.5 }));
  svg.appendChild(createSvgEl("line", { x1: 29, y1: busMidY, x2: 43, y2: busMidY, stroke: "#0f172a", "stroke-width": 2.5 }));
  svg.appendChild(createSvgEl("line", { x1: 24, y1: busMidY + 10, x2: 48, y2: busMidY + 10, stroke: "#0f172a", "stroke-width": 3.5 }));

  const vPlus = createSvgEl("text", { x: 14, y: busMidY - 12, "font-size": 12, "font-weight": 700, fill: "#dc2626" });
  vPlus.textContent = "+";
  svg.appendChild(vPlus);

  const vMinus = createSvgEl("text", { x: 15, y: busMidY + 20, "font-size": 14, "font-weight": 700, fill: "#2563eb" });
  vMinus.textContent = "−";
  svg.appendChild(vMinus);

  // Draw each parallel branch
  resistors.forEach((r, idx) => {
    const y = topPad + idx * branchSpacing;
    // Branch wires
    svg.appendChild(createSvgEl("line", { x1: leftBusX, y1: y, x2: midX, y2: y, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: midX + 58, y1: y, x2: rightBusX, y2: y, stroke: "#1e293b", "stroke-width": 2.4 }));

    // Connection nodes
    svg.appendChild(createSvgEl("circle", { cx: leftBusX, cy: y, r: 3.5, fill: "#0ea5e9" }));
    svg.appendChild(createSvgEl("circle", { cx: rightBusX, cy: y, r: 3.5, fill: "#0ea5e9" }));

    const valStr = r.ohms > 0 ? formatResistanceAuto(r.ohms) : "?";
    appendHorizontalResistor(svg, midX, y, `R${idx + 1}`, valStr);
  });

  // Bottom equivalent label
  const eqTxt = createSvgEl("text", {
    x: width / 2,
    y: height - 8,
    "text-anchor": "middle",
    "font-size": 12,
    "font-weight": 700,
    fill: eqOhms !== null ? "#15803d" : "#64748b",
  });
  eqTxt.textContent =
    eqOhms !== null ? `Equivalent Rₑq = ${formatResistanceAuto(eqOhms)}` : "Same voltage V across every branch";
  svg.appendChild(eqTxt);

  container.appendChild(svg);
}

/**
 * Reusable controller for both Series and Parallel resistor list sections.
 */
function createResistorNetworkCalculator(config) {
  const {
    mode, // "series" or "parallel"
    listEl,
    addBtn,
    calcBtn,
    resetBtn,
    exampleBtn,
    errorEl,
    resultEl,
    svgContainer,
    ohmsEl,
    kiloEl,
    megaEl,
    stepsEl,
    sanityEl,
    defaultValues,
    exampleValues,
  } = config;

  // Store state as array of { value: string, unit: "Ohm"|"kOhm"|"MOhm" }
  let rows = defaultValues.map((item) => ({ ...item }));

  function getParsedPreviewRows() {
    return rows.map((row) => {
      const n = Number(row.value);
      const valid = row.value.trim() !== "" && Number.isFinite(n) && n > 0;
      return { ohms: valid ? n * RESISTANCE_UNITS[row.unit].factor : 0 };
    });
  }

  function renderDiagram(computedTotal = null) {
    const preview = getParsedPreviewRows();
    if (mode === "series") {
      renderSeriesDiagram(svgContainer, preview, computedTotal);
    } else {
      renderParallelDiagram(svgContainer, preview, computedTotal);
    }
  }

  function renderRows() {
    listEl.innerHTML = "";
    rows.forEach((row, idx) => {
      const rowDiv = document.createElement("div");
      rowDiv.className = "resistor-row";

      const label = document.createElement("span");
      label.className = "resistor-row-label";
      label.textContent = `R${idx + 1}`;

      const input = document.createElement("input");
      input.type = "number";
      input.step = "any";
      input.min = "0";
      input.className = "form-control";
      input.placeholder = "e.g., 100";
      input.value = row.value;
      input.setAttribute("aria-label", `${mode} resistor ${idx + 1} value`);

      input.addEventListener("input", () => {
        rows[idx].value = input.value;
        input.classList.remove("is-invalid");
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          calculate();
        }
      });

      const select = document.createElement("select");
      select.className = "unit-select";
      select.setAttribute("aria-label", `${mode} resistor ${idx + 1} unit`);
      Object.entries(RESISTANCE_UNITS).forEach(([key, u]) => {
        select.add(new Option(u.label, key, false, row.unit === key));
      });
      select.addEventListener("change", () => {
        rows[idx].unit = select.value;
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn-remove-row";
      removeBtn.textContent = "×";
      removeBtn.title = `Remove R${idx + 1}`;
      removeBtn.setAttribute("aria-label", `Remove resistor R${idx + 1}`);
      removeBtn.disabled = rows.length <= MIN_RESISTORS;
      removeBtn.addEventListener("click", () => {
        if (rows.length > MIN_RESISTORS) {
          rows.splice(idx, 1);
          renderRows();
          renderDiagram(null);
          resultEl.classList.add("hidden");
          hideError(errorEl);
        }
      });

      rowDiv.append(label, input, select, removeBtn);
      listEl.appendChild(rowDiv);
    });

    addBtn.disabled = rows.length >= MAX_RESISTORS;
  }

  function calculate() {
    hideError(errorEl);
    const inputs = listEl.querySelectorAll("input.form-control");
    inputs.forEach((inp) => inp.classList.remove("is-invalid"));

    const ohmsValues = [];
    for (let i = 0; i < rows.length; i += 1) {
      const raw = rows[i].value.trim();
      const num = Number(raw);
      if (raw === "" || !Number.isFinite(num) || num <= 0) {
        inputs[i].classList.add("is-invalid");
        resultEl.classList.add("hidden");
        renderDiagram(null);
        showError(
          errorEl,
          `Please enter a valid positive resistance (> 0) for R${i + 1}.`
        );
        return;
      }
      ohmsValues.push(num * RESISTANCE_UNITS[rows[i].unit].factor);
    }

    let totalOhms = 0;
    const steps = [];

    if (mode === "series") {
      // Series: R_total = R1 + R2 + ... + Rn
      totalOhms = ohmsValues.reduce((sum, val) => sum + val, 0);
      const formulaLabels = ohmsValues.map((_, i) => `R${i + 1}`).join(" + ");
      const valueList = ohmsValues.map((v) => `${formatNumber(v, 4)} Ω`).join(" + ");
      steps.push(`Formula: Rₜ = ${formulaLabels}`);
      steps.push(`Convert all resistors to Ohms (Ω) and substitute:`);
      steps.push(`Rₜ = ${valueList} = ${formatNumber(totalOhms, 4)} Ω`);
      steps.push(`Unit conversion: ${formatNumber(totalOhms / 1e3, 6)} kΩ  |  ${formatNumber(totalOhms / 1e6, 6)} MΩ`);
    } else {
      // Parallel: 1 / R_eq = 1/R1 + 1/R2 + ... + 1/Rn
      const reciprocals = ohmsValues.map((val) => 1 / val);
      const sumReciprocals = reciprocals.reduce((sum, val) => sum + val, 0);
      totalOhms = 1 / sumReciprocals;

      const formulaLabels = ohmsValues.map((_, i) => `1/R${i + 1}`).join(" + ");
      const subTerms = ohmsValues.map((v) => `1/${formatNumber(v, 4)}`).join(" + ");
      const decTerms = reciprocals.map((r) => formatNumber(r, 6)).join(" + ");

      steps.push(`Formula: 1/Rₑq = ${formulaLabels}`);
      steps.push(`Substitute in Ohms: 1/Rₑq = ${subTerms}`);
      steps.push(`Evaluate reciprocals: 1/Rₑq = ${decTerms} = ${formatNumber(sumReciprocals, 6)} S`);
      steps.push(`Take reciprocal: Rₑq = 1 ÷ ${formatNumber(sumReciprocals, 6)} = ${formatNumber(totalOhms, 4)} Ω`);
      steps.push(`Unit conversion: ${formatNumber(totalOhms / 1e3, 6)} kΩ  |  ${formatNumber(totalOhms / 1e6, 6)} MΩ`);

      if (sanityEl) {
        const smallest = Math.min(...ohmsValues);
        sanityEl.textContent = `Sanity Check Passed: Parallel Rₑq (${formatResistanceAuto(totalOhms)}) is smaller than the smallest branch resistor (${formatResistanceAuto(smallest)}).`;
      }
    }

    ohmsEl.textContent = `${formatNumber(totalOhms, 4)} Ω`;
    kiloEl.textContent = `${formatNumber(totalOhms / 1e3, 6)} kΩ`;
    megaEl.textContent = `${formatNumber(totalOhms / 1e6, 6)} MΩ`;
    renderStepsList(stepsEl, steps);
    resultEl.classList.remove("hidden");
    renderDiagram(totalOhms);
  }

  addBtn.addEventListener("click", () => {
    if (rows.length < MAX_RESISTORS) {
      rows.push({ value: "", unit: "Ohm" });
      renderRows();
      renderDiagram(null);
      resultEl.classList.add("hidden");
    }
  });

  calcBtn.addEventListener("click", calculate);

  resetBtn.addEventListener("click", () => {
    rows = [
      { value: "", unit: "Ohm" },
      { value: "", unit: "Ohm" },
    ];
    hideError(errorEl);
    resultEl.classList.add("hidden");
    renderRows();
    renderDiagram(null);
  });

  exampleBtn.addEventListener("click", () => {
    rows = exampleValues.map((item) => ({ ...item }));
    renderRows();
    calculate();
  });

  // Initial render
  renderRows();
  renderDiagram(null);
}

function initSeriesParallelCalculators() {
  createResistorNetworkCalculator({
    mode: "series",
    listEl: document.getElementById("seriesList"),
    addBtn: document.getElementById("addSeriesBtn"),
    calcBtn: document.getElementById("calcSeriesBtn"),
    resetBtn: document.getElementById("resetSeriesBtn"),
    exampleBtn: document.getElementById("seriesExampleBtn"),
    errorEl: document.getElementById("seriesError"),
    resultEl: document.getElementById("seriesResult"),
    svgContainer: document.getElementById("seriesSvgContainer"),
    ohmsEl: document.getElementById("seriesOhms"),
    kiloEl: document.getElementById("seriesKiloOhms"),
    megaEl: document.getElementById("seriesMegaOhms"),
    stepsEl: document.getElementById("seriesSteps"),
    defaultValues: [
      { value: "100", unit: "Ohm" },
      { value: "220", unit: "Ohm" },
    ],
    exampleValues: [
      { value: "100", unit: "Ohm" },
      { value: "220", unit: "Ohm" },
      { value: "330", unit: "Ohm" },
    ],
  });

  createResistorNetworkCalculator({
    mode: "parallel",
    listEl: document.getElementById("parallelList"),
    addBtn: document.getElementById("addParallelBtn"),
    calcBtn: document.getElementById("calcParallelBtn"),
    resetBtn: document.getElementById("resetParallelBtn"),
    exampleBtn: document.getElementById("parallelExampleBtn"),
    errorEl: document.getElementById("parallelError"),
    resultEl: document.getElementById("parallelResult"),
    svgContainer: document.getElementById("parallelSvgContainer"),
    ohmsEl: document.getElementById("parallelOhms"),
    kiloEl: document.getElementById("parallelKiloOhms"),
    megaEl: document.getElementById("parallelMegaOhms"),
    stepsEl: document.getElementById("parallelSteps"),
    sanityEl: document.getElementById("parallelSanityNote"),
    defaultValues: [
      { value: "100", unit: "Ohm" },
      { value: "100", unit: "Ohm" },
    ],
    exampleValues: [
      { value: "100", unit: "Ohm" },
      { value: "200", unit: "Ohm" },
      { value: "200", unit: "Ohm" },
    ],
  });
}

/* --------------------------------------------------------------------------
   6. ELECTRONICS QUIZ (10 QUESTIONS + LOCALSTORAGE BEST SCORE)
   -------------------------------------------------------------------------- */

const QUIZ_QUESTIONS = [
  {
    topic: "Basic Electrical Quantities",
    question: "What is the SI unit of electrical current?",
    options: ["Volt (V)", "Ampere (A)", "Ohm (Ω)", "Watt (W)"],
    correctIndex: 1,
    explanation: "Electrical current measures the rate of flow of electric charge and is measured in Amperes (A).",
  },
  {
    topic: "Basic Electrical Quantities",
    question: "Which electrical quantity is defined as the opposition offered to the flow of electric current?",
    options: ["Voltage", "Power", "Resistance", "Charge"],
    correctIndex: 2,
    explanation: "Resistance (R), measured in Ohms (Ω), opposes the flow of current in a circuit.",
  },
  {
    topic: "Resistors & Colour Code",
    question: "What is the resistance value of a 4-band resistor coloured Brown – Black – Red – Gold?",
    options: ["100 Ω ±5%", "1 kΩ ±5%", "10 kΩ ±5%", "1.2 kΩ ±5%"],
    correctIndex: 1,
    explanation: "Brown = 1, Black = 0, Red multiplier = ×100, Gold = ±5%. So 10 × 100 = 1,000 Ω = 1 kΩ ±5%.",
  },
  {
    topic: "Resistors & Colour Code",
    question: "In a 4-band resistor, what does the fourth band (usually Gold or Silver) represent?",
    options: ["First digit", "Power rating", "Multiplier", "Tolerance"],
    correctIndex: 3,
    explanation: "The 4th band indicates tolerance — Gold is ±5%, Silver is ±10%, and no band means ±20%.",
  },
  {
    topic: "Ohm's Law",
    question: "According to Ohm's Law, if a 12 V battery is connected across a 4 Ω resistor, what is the current?",
    options: ["0.33 A", "3 A", "8 A", "48 A"],
    correctIndex: 1,
    explanation: "Using I = V ÷ R: I = 12 V ÷ 4 Ω = 3 A.",
  },
  {
    topic: "Ohm's Law",
    question: "How much voltage is required to push a current of 20 mA through a 1 kΩ resistor?",
    options: ["2 V", "20 V", "50 V", "200 V"],
    correctIndex: 1,
    explanation: "Convert units: 20 mA = 0.02 A and 1 kΩ = 1000 Ω. By V = I × R = 0.02 × 1000 = 20 V.",
  },
  {
    topic: "Series Circuits",
    question: "Three resistors of 100 Ω, 220 Ω, and 330 Ω are connected in series. What is the total resistance?",
    options: ["55 Ω", "330 Ω", "650 Ω", "750 Ω"],
    correctIndex: 2,
    explanation: "In a series circuit, resistances simply add up: Rₜ = 100 + 220 + 330 = 650 Ω.",
  },
  {
    topic: "Series Circuits",
    question: "In a series circuit, which electrical quantity stays the SAME through every component?",
    options: ["Voltage", "Current", "Power", "Resistance"],
    correctIndex: 1,
    explanation: "There is only one single path for charge in a series circuit, so the current is identical everywhere.",
  },
  {
    topic: "Parallel Circuits",
    question: "Two identical 100 Ω resistors are connected in parallel. What is their equivalent resistance?",
    options: ["25 Ω", "50 Ω", "100 Ω", "200 Ω"],
    correctIndex: 1,
    explanation: "1/Rₑq = 1/100 + 1/100 = 2/100, so Rₑq = 50 Ω (half of one resistor when two are equal).",
  },
  {
    topic: "Parallel Circuits",
    question: "Which statement is ALWAYS true about the equivalent resistance of resistors in parallel?",
    options: [
      "It is greater than the largest resistor",
      "It equals the average of all resistors",
      "It is smaller than the smallest resistor",
      "It equals the sum of all resistors",
    ],
    correctIndex: 2,
    explanation: "Adding parallel paths lets more current flow, so the total equivalent resistance is always less than the smallest branch resistor.",
  },
];

function getSavedBestScore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BEST_SCORE);
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed <= QUIZ_QUESTIONS.length) {
      return parsed;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
  return 0;
}

function saveBestScore(score) {
  try {
    localStorage.setItem(STORAGE_KEY_BEST_SCORE, String(score));
  } catch {
    // Ignore storage access errors
  }
}

function initQuiz() {
  let currentIndex = 0;
  // Store user's selected option index per question (null if unanswered)
  let userAnswers = new Array(QUIZ_QUESTIONS.length).fill(null);

  const counterEl = document.getElementById("quizCounter");
  const liveScoreEl = document.getElementById("quizLiveScore");
  const bestScoreEl = document.getElementById("quizBestScore");
  const heroBestScoreEl = document.getElementById("heroBestScore");
  const progressTrack = document.getElementById("quizProgressTrack");
  const progressFill = document.getElementById("quizProgressFill");

  const questionView = document.getElementById("quizQuestionView");
  const summaryView = document.getElementById("quizSummaryView");

  const topicBadge = document.getElementById("quizTopicBadge");
  const questionText = document.getElementById("quizQuestionText");
  const optionsContainer = document.getElementById("quizOptionsContainer");
  const feedbackEl = document.getElementById("quizFeedback");

  const prevBtn = document.getElementById("quizPrevBtn");
  const nextBtn = document.getElementById("quizNextBtn");
  const restartBtn = document.getElementById("restartQuizBtn");
  const clearBestBtn = document.getElementById("clearBestScoreBtn");

  const letters = ["A", "B", "C", "D"];

  function updateBestScoreDisplays() {
    const best = getSavedBestScore();
    bestScoreEl.textContent = `${best} / ${QUIZ_QUESTIONS.length}`;
    if (heroBestScoreEl) {
      heroBestScoreEl.textContent = `${best}/${QUIZ_QUESTIONS.length}`;
    }
  }

  function calculateCurrentScore() {
    return userAnswers.reduce((score, chosen, idx) => {
      return score + (chosen === QUIZ_QUESTIONS[idx].correctIndex ? 1 : 0);
    }, 0);
  }

  function renderQuestion() {
    const total = QUIZ_QUESTIONS.length;
    const item = QUIZ_QUESTIONS[currentIndex];
    const selected = userAnswers[currentIndex];

    questionView.classList.remove("hidden");
    summaryView.classList.add("hidden");

    counterEl.textContent = `Question ${currentIndex + 1} of ${total}`;
    liveScoreEl.textContent = `${calculateCurrentScore()} / ${total}`;
    progressTrack.setAttribute("aria-valuenow", String(currentIndex + 1));
    progressFill.style.width = `${((currentIndex + 1) / total) * 100}%`;

    topicBadge.textContent = item.topic;
    questionText.textContent = `${currentIndex + 1}. ${item.question}`;

    optionsContainer.innerHTML = "";
    item.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(selected === optIdx));

      const letterSpan = document.createElement("span");
      letterSpan.className = "option-letter";
      letterSpan.textContent = letters[optIdx];

      const textSpan = document.createElement("span");
      textSpan.textContent = optText;

      btn.append(letterSpan, textSpan);

      if (selected !== null) {
        btn.disabled = true;
        if (optIdx === item.correctIndex) {
          btn.classList.add("correct");
        } else if (optIdx === selected) {
          btn.classList.add("incorrect");
        }
      } else {
        btn.addEventListener("click", () => handleAnswerSelect(optIdx));
      }

      optionsContainer.appendChild(btn);
    });

    if (selected !== null) {
      const isCorrect = selected === item.correctIndex;
      feedbackEl.classList.remove("hidden", "correct-fb", "incorrect-fb");
      feedbackEl.classList.add(isCorrect ? "correct-fb" : "incorrect-fb");
      feedbackEl.innerHTML = "";
      const strong = document.createElement("strong");
      strong.textContent = isCorrect ? "Correct! " : "Not quite. ";
      feedbackEl.appendChild(strong);
      feedbackEl.appendChild(document.createTextNode(item.explanation));
    } else {
      feedbackEl.classList.add("hidden");
    }

    prevBtn.disabled = currentIndex === 0;
    nextBtn.textContent = currentIndex === total - 1 ? "Finish Quiz ✓" : "Next Question →";
  }

  function handleAnswerSelect(selectedIdx) {
    userAnswers[currentIndex] = selectedIdx;
    renderQuestion();
  }

  function showSummary() {
    const total = QUIZ_QUESTIONS.length;
    const score = calculateCurrentScore();
    const percent = Math.round((score / total) * 100);
    const prevBest = getSavedBestScore();

    questionView.classList.add("hidden");
    summaryView.classList.remove("hidden");

    const circle = document.getElementById("quizScoreCircle");
    circle.classList.toggle("high-score", percent >= 70);

    document.getElementById("finalScoreNum").textContent = `${score}/${total}`;
    document.getElementById("finalScorePercent").textContent = `${percent}%`;
    liveScoreEl.textContent = `${score} / ${total}`;

    const newBestBanner = document.getElementById("newBestBanner");
    if (score > prevBest) {
      saveBestScore(score);
      updateBestScoreDisplays();
      newBestBanner.classList.remove("hidden");
    } else {
      newBestBanner.classList.add("hidden");
    }

    const titleEl = document.getElementById("quizResultTitle");
    const msgEl = document.getElementById("quizResultMessage");
    if (percent >= 90) {
      titleEl.textContent = "Outstanding! Circuit Master!";
      msgEl.textContent = "You have an excellent grasp of resistor codes, Ohm's law, and series/parallel networks.";
    } else if (percent >= 70) {
      titleEl.textContent = "Great Job!";
      msgEl.textContent = "Solid understanding of electronics fundamentals. Review any missed questions below to hit 10/10.";
    } else if (percent >= 50) {
      titleEl.textContent = "Good Progress!";
      msgEl.textContent = "You're getting there! Try the interactive calculators and retake the quiz to boost your score.";
    } else {
      titleEl.textContent = "Keep Learning!";
      msgEl.textContent = "Use the Formula Reference and calculators above, then give the quiz another shot!";
    }

    // Build review list
    const reviewList = document.getElementById("quizReviewList");
    reviewList.innerHTML = "";
    QUIZ_QUESTIONS.forEach((q, idx) => {
      const chosen = userAnswers[idx];
      const isRight = chosen === q.correctIndex;
      const itemDiv = document.createElement("div");
      itemDiv.className = `review-item ${isRight ? "rev-correct" : "rev-wrong"}`;

      const qTitle = document.createElement("div");
      qTitle.className = "review-q";
      qTitle.textContent = `Q${idx + 1}: ${q.question}`;

      const ansLine = document.createElement("div");
      const chosenText = chosen !== null ? q.options[chosen] : "Not answered";
      ansLine.textContent = isRight
        ? `Your Answer: ${chosenText} ✓`
        : `Your Answer: ${chosenText}  |  Correct Answer: ${q.options[q.correctIndex]}`;

      itemDiv.append(qTitle, ansLine);
      reviewList.appendChild(itemDiv);
    });
  }

  prevBtn.addEventListener("click", () => {
    if (currentIndex > 0) {
      currentIndex -= 1;
      renderQuestion();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (currentIndex < QUIZ_QUESTIONS.length - 1) {
      currentIndex += 1;
      renderQuestion();
    } else {
      showSummary();
    }
  });

  restartBtn.addEventListener("click", () => {
    currentIndex = 0;
    userAnswers = new Array(QUIZ_QUESTIONS.length).fill(null);
    renderQuestion();
  });

  clearBestBtn.addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_KEY_BEST_SCORE);
    } catch {
      // Ignore storage errors
    }
    updateBestScoreDisplays();
    document.getElementById("newBestBanner").classList.add("hidden");
  });

  updateBestScoreDisplays();
  renderQuestion();
}

/* --------------------------------------------------------------------------
   7. AC REACTIVE & RLC CIRCUIT ANALYZER (C, L, LC, RC, RLC)
   -------------------------------------------------------------------------- */

const FREQUENCY_UNITS = {
  Hz:  { factor: 1, label: "Hz" },
  kHz: { factor: 1e3, label: "kHz" },
  MHz: { factor: 1e6, label: "MHz" },
};

const INDUCTANCE_UNITS = {
  uH: { factor: 1e-6, label: "µH" },
  mH: { factor: 1e-3, label: "mH" },
  H:  { factor: 1, label: "H" },
};

const CAPACITANCE_UNITS = {
  pF: { factor: 1e-12, label: "pF" },
  nF: { factor: 1e-9, label: "nF" },
  uF: { factor: 1e-6, label: "µF" },
  mF: { factor: 1e-3, label: "mF" },
};

function formatFreqAuto(hz) {
  if (!Number.isFinite(hz)) return "—";
  const abs = Math.abs(hz);
  if (abs >= 1e6) return `${formatNumber(hz / 1e6, 4)} MHz`;
  if (abs >= 1e3) return `${formatNumber(hz / 1e3, 4)} kHz`;
  return `${formatNumber(hz, 3)} Hz`;
}

function formatTimeAuto(sec) {
  if (!Number.isFinite(sec)) return "—";
  const abs = Math.abs(sec);
  if (abs === 0) return "0 s";
  if (abs < 1e-6) return `${formatNumber(sec * 1e9, 3)} ns`;
  if (abs < 1e-3) return `${formatNumber(sec * 1e6, 3)} µs`;
  if (abs < 1) return `${formatNumber(sec * 1e3, 3)} ms`;
  return `${formatNumber(sec, 4)} s`;
}

function formatEnergyAuto(joules) {
  if (!Number.isFinite(joules)) return "—";
  const abs = Math.abs(joules);
  if (abs === 0) return "0 J";
  if (abs < 1e-9) return `${formatNumber(joules * 1e12, 3)} pJ`;
  if (abs < 1e-6) return `${formatNumber(joules * 1e9, 3)} nJ`;
  if (abs < 1e-3) return `${formatNumber(joules * 1e6, 3)} µJ`;
  if (abs < 1) return `${formatNumber(joules * 1e3, 3)} mJ`;
  return `${formatNumber(joules, 4)} J`;
}

function formatVarAuto(vars) {
  if (!Number.isFinite(vars)) return "—";
  const abs = Math.abs(vars);
  if (abs < 1e-4) return "0 VAR";
  if (abs >= 1e3) return `${formatNumber(vars / 1e3, 3)} kVAR`;
  if (abs < 1) return `${formatNumber(vars * 1e3, 3)} mVAR`;
  return `${formatNumber(vars, 3)} VAR`;
}

function formatVAAuto(va) {
  if (!Number.isFinite(va)) return "—";
  const abs = Math.abs(va);
  if (abs < 1e-4) return "0 VA";
  if (abs >= 1e3) return `${formatNumber(va / 1e3, 3)} kVA`;
  if (abs < 1) return `${formatNumber(va * 1e3, 3)} mVA`;
  return `${formatNumber(va, 3)} VA`;
}

function formatCapAuto(farads) {
  if (!Number.isFinite(farads)) return "—";
  const abs = Math.abs(farads);
  if (abs >= 1e-3) return `${formatNumber(farads * 1e3, 3)} mF`;
  if (abs >= 1e-6) return `${formatNumber(farads * 1e6, 3)} µF`;
  if (abs >= 1e-9) return `${formatNumber(farads * 1e9, 3)} nF`;
  return `${formatNumber(farads * 1e12, 3)} pF`;
}

function formatIndAuto(henries) {
  if (!Number.isFinite(henries)) return "—";
  const abs = Math.abs(henries);
  if (abs >= 1) return `${formatNumber(henries, 3)} H`;
  if (abs >= 1e-3) return `${formatNumber(henries * 1e3, 3)} mH`;
  return `${formatNumber(henries * 1e6, 3)} µH`;
}

const AC_CIRCUIT_META = {
  C: {
    title: "Pure Capacitor (C) AC Circuit",
    desc: "Current leads voltage by 90°. Find capacitive reactance Xc, RMS & peak current, reactive power, and peak stored energy.",
    needsR: false,
    needsL: false,
    needsC: true,
    hasTopology: false,
    preset: { v: "12", vUnit: "V", f: "50", fUnit: "Hz", c: "100", cUnit: "uF" },
  },
  L: {
    title: "Pure Inductor (L) AC Circuit",
    desc: "Voltage leads current by 90°. Find inductive reactance XL, RMS & peak current, reactive power, and peak magnetic energy.",
    needsR: false,
    needsL: true,
    needsC: false,
    hasTopology: false,
    preset: { v: "12", vUnit: "V", f: "50", fUnit: "Hz", l: "100", lUnit: "mH" },
  },
  LC: {
    title: "Inductor + Capacitor (LC) Circuit",
    desc: "Compare inductive and capacitive reactance, locate resonance frequency f₀, and see how current behaves in Series or Parallel.",
    needsR: false,
    needsL: true,
    needsC: true,
    hasTopology: true,
    preset: { v: "10", vUnit: "V", f: "100", fUnit: "Hz", l: "100", lUnit: "mH", c: "10", cUnit: "uF" },
  },
  RC: {
    title: "Resistor + Capacitor (RC) Circuit",
    desc: "Analyze impedance Z, phase shift φ, power factor, time constant τ = RC, cutoff frequency f_c, and component voltages/currents.",
    needsR: true,
    needsL: false,
    needsC: true,
    hasTopology: true,
    preset: { v: "12", vUnit: "V", f: "100", fUnit: "Hz", r: "100", rUnit: "Ohm", c: "10", cUnit: "uF" },
  },
  RLC: {
    title: "Resistor + Inductor + Capacitor (RLC) Circuit",
    desc: "Complete AC analysis: find Z, I, X_L, X_C, φ, power factor, real/reactive/apparent power, resonance f₀, Q-factor, and bandwidth.",
    needsR: true,
    needsL: true,
    needsC: true,
    hasTopology: true,
    preset: { v: "24", vUnit: "V", f: "150", fUnit: "Hz", r: "50", rUnit: "Ohm", l: "100", lUnit: "mH", c: "10", cUnit: "uF" },
  },
};

function drawAcSource(svg, cx, cy, label = "Vs") {
  svg.appendChild(createSvgEl("circle", {
    cx, cy, r: 19,
    fill: "#eff6ff",
    stroke: "#1d4ed8",
    "stroke-width": 2.4,
  }));
  // Sine wave inside AC source
  svg.appendChild(createSvgEl("path", {
    d: `M${cx - 10} ${cy} Q${cx - 5} ${cy - 9} ${cx} ${cy} T${cx + 10} ${cy}`,
    fill: "none",
    stroke: "#1d4ed8",
    "stroke-width": 2,
    "stroke-linecap": "round",
  }));
  const txt = createSvgEl("text", {
    x: cx - 26,
    y: cy + 4,
    "text-anchor": "end",
    "font-size": 11,
    "font-weight": 700,
    fill: "#1e3a8a",
  });
  txt.textContent = label;
  svg.appendChild(txt);
}

function drawSvgComponentHorizontal(svg, type, xStart, y, label, valText) {
  const colorMap = { R: "#1d4ed8", L: "#b45309", C: "#0284c7" };
  const strokeColor = "#0f172a";

  if (type === "R") {
    const pts = [
      [xStart, y],
      [xStart + 7, y],
      [xStart + 12, y - 9],
      [xStart + 20, y + 9],
      [xStart + 28, y - 9],
      [xStart + 36, y + 9],
      [xStart + 44, y - 9],
      [xStart + 49, y],
      [xStart + 56, y],
    ].map((p) => p.join(",")).join(" ");
    svg.appendChild(createSvgEl("polyline", {
      points: pts, fill: "none", stroke: strokeColor, "stroke-width": 2.4,
      "stroke-linejoin": "round", "stroke-linecap": "round",
    }));
  } else if (type === "L") {
    // 3 smooth inductor coils
    const d = `M${xStart} ${y} H${xStart + 8} ` +
      `A7.5,9 0 0,1 ${xStart + 21} ${y} ` +
      `A7.5,9 0 0,1 ${xStart + 34} ${y} ` +
      `A7.5,9 0 0,1 ${xStart + 47} ${y} ` +
      `H${xStart + 56}`;
    svg.appendChild(createSvgEl("path", {
      d, fill: "none", stroke: strokeColor, "stroke-width": 2.4, "stroke-linecap": "round",
    }));
  } else if (type === "C") {
    svg.appendChild(createSvgEl("line", { x1: xStart, y1: y, x2: xStart + 23, y2: y, stroke: strokeColor, "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: xStart + 23, y1: y - 13, x2: xStart + 23, y2: y + 13, stroke: strokeColor, "stroke-width": 3 }));
    svg.appendChild(createSvgEl("line", { x1: xStart + 33, y1: y - 13, x2: xStart + 33, y2: y + 13, stroke: strokeColor, "stroke-width": 3 }));
    svg.appendChild(createSvgEl("line", { x1: xStart + 33, y1: y, x2: xStart + 56, y2: y, stroke: strokeColor, "stroke-width": 2.4 }));
  }

  const lEl = createSvgEl("text", {
    x: xStart + 28, y: y - 19, "text-anchor": "middle",
    "font-size": 12, "font-weight": 800, fill: colorMap[type],
  });
  lEl.textContent = label;
  svg.appendChild(lEl);

  if (valText) {
    const vEl = createSvgEl("text", {
      x: xStart + 28, y: y + 25, "text-anchor": "middle",
      "font-size": 10, "font-weight": 600, fill: "#334155",
    });
    vEl.textContent = valText;
    svg.appendChild(vEl);
  }
}

function renderAcSchematic(container, type, topology, labels = {}) {
  container.innerHTML = "";
  const comps = [];
  if (AC_CIRCUIT_META[type].needsR) comps.push({ type: "R", label: "R", val: labels.R || "" });
  if (AC_CIRCUIT_META[type].needsL) comps.push({ type: "L", label: "L", val: labels.L || "" });
  if (AC_CIRCUIT_META[type].needsC) comps.push({ type: "C", label: "C", val: labels.C || "" });

  const isParallel = topology === "parallel" && comps.length > 1;
  const width = 380;

  if (!isParallel) {
    const height = 165;
    const svg = createSvgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      width: 380,
      height,
      role: "img",
      "aria-label": `${type} series AC circuit schematic`,
    });

    const topY = 58;
    const botY = 126;
    const srcX = 56;
    const rightX = 344;

    // Loop wires
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: topY, x2: srcX, y2: 73, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: 111, x2: srcX, y2: botY, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: botY, x2: rightX, y2: botY, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: rightX, y1: topY, x2: rightX, y2: botY, stroke: "#1e293b", "stroke-width": 2.4 }));

    drawAcSource(svg, srcX, 92, labels.V || "Vrms");

    // Place components evenly across the top branch
    const spanStart = 96;
    const spanEnd = 316;
    const compW = 56;
    const totalCompW = comps.length * compW;
    const gap = (spanEnd - spanStart - totalCompW) / (comps.length + 1);

    let cursorX = srcX;
    comps.forEach((c) => {
      const compX = cursorX === srcX ? spanStart + gap : cursorX + gap;
      svg.appendChild(createSvgEl("line", { x1: cursorX, y1: topY, x2: compX, y2: topY, stroke: "#1e293b", "stroke-width": 2.4 }));
      drawSvgComponentHorizontal(svg, c.type, compX, topY, c.label, c.val);
      cursorX = compX + compW;
    });
    svg.appendChild(createSvgEl("line", { x1: cursorX, y1: topY, x2: rightX, y2: topY, stroke: "#1e293b", "stroke-width": 2.4 }));

    // Current arrow
    svg.appendChild(createSvgEl("polygon", { points: "92,58 83,53 83,63", fill: "#0ea5e9" }));

    const caption = createSvgEl("text", {
      x: width / 2, y: 150, "text-anchor": "middle",
      "font-size": 11.5, "font-weight": 700, fill: labels.I ? "#15803d" : "#64748b",
    });
    caption.textContent = labels.I ? `Series Current I = ${labels.I}` : `Series ${type} Circuit`;
    svg.appendChild(caption);

    container.appendChild(svg);
  } else {
    const branchSpacing = 62;
    const topY = 38;
    const lastY = topY + (comps.length - 1) * branchSpacing;
    const returnY = lastY + 26;
    const height = returnY + 34;
    const srcX = 56;
    const leftBusX = 122;
    const rightBusX = 318;
    const midX = (leftBusX + rightBusX) / 2 - 28;
    const srcMidY = (topY + returnY) / 2;

    const svg = createSvgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      width: 380,
      height,
      role: "img",
      "aria-label": `${type} parallel AC circuit schematic`,
    });

    // Vertical buses
    svg.appendChild(createSvgEl("line", { x1: leftBusX, y1: topY, x2: leftBusX, y2: lastY, stroke: "#1e293b", "stroke-width": 2.6 }));
    svg.appendChild(createSvgEl("line", { x1: rightBusX, y1: topY, x2: rightBusX, y2: returnY, stroke: "#1e293b", "stroke-width": 2.6 }));

    // Source loop
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: topY, x2: leftBusX, y2: topY, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: topY, x2: srcX, y2: srcMidY - 19, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: srcMidY + 19, x2: srcX, y2: returnY, stroke: "#1e293b", "stroke-width": 2.4 }));
    svg.appendChild(createSvgEl("line", { x1: srcX, y1: returnY, x2: rightBusX, y2: returnY, stroke: "#1e293b", "stroke-width": 2.4 }));

    drawAcSource(svg, srcX, srcMidY, labels.V || "Vrms");

    comps.forEach((c, idx) => {
      const y = topY + idx * branchSpacing;
      svg.appendChild(createSvgEl("line", { x1: leftBusX, y1: y, x2: midX, y2: y, stroke: "#1e293b", "stroke-width": 2.2 }));
      svg.appendChild(createSvgEl("line", { x1: midX + 56, y1: y, x2: rightBusX, y2: y, stroke: "#1e293b", "stroke-width": 2.2 }));
      svg.appendChild(createSvgEl("circle", { cx: leftBusX, cy: y, r: 3.5, fill: "#0ea5e9" }));
      svg.appendChild(createSvgEl("circle", { cx: rightBusX, cy: y, r: 3.5, fill: "#0ea5e9" }));
      drawSvgComponentHorizontal(svg, c.type, midX, y, c.label, c.val);
    });

    const caption = createSvgEl("text", {
      x: width / 2, y: height - 10, "text-anchor": "middle",
      "font-size": 11.5, "font-weight": 700, fill: labels.I ? "#15803d" : "#64748b",
    });
    caption.textContent = labels.I ? `Total Source Current I = ${labels.I}` : `Parallel ${type} Circuit`;
    svg.appendChild(caption);

    container.appendChild(svg);
  }
}

/**
 * Draws an interactive Voltage vs Current phasor diagram.
 * Reference vector sits along +X (0°); secondary vector rotates by angleDeg.
 */
function renderPhasorDiagram(container, angleDeg, refLabel, secLabel, isVoltageLead) {
  container.innerHTML = "";
  const w = 340;
  const h = 190;
  const cx = 135;
  const cy = 96;
  const refLen = 88;
  const secLen = 78;

  const svg = createSvgEl("svg", {
    viewBox: `0 0 ${w} ${h}`,
    width: 340,
    height: h,
    role: "img",
    "aria-label": `Phasor diagram showing phase angle ${formatNumber(angleDeg, 1)} degrees`,
  });

  // Axes
  svg.appendChild(createSvgEl("line", { x1: 24, y1: cy, x2: 268, y2: cy, stroke: "#cbd5e1", "stroke-width": 1.5, "stroke-dasharray": "4 4" }));
  svg.appendChild(createSvgEl("line", { x1: cx, y1: 18, x2: cx, y2: h - 18, stroke: "#cbd5e1", "stroke-width": 1.5, "stroke-dasharray": "4 4" }));

  // Subtle reference circle
  svg.appendChild(createSvgEl("circle", { cx, cy, r: 52, fill: "none", stroke: "#e2e8f0", "stroke-width": 1 }));

  // Marker definitions
  const defs = createSvgEl("defs");
  const makeArrow = (id, color) => {
    const marker = createSvgEl("marker", {
      id, markerWidth: 8, markerHeight: 8, refX: 6, refY: 3, orient: "auto",
    });
    marker.appendChild(createSvgEl("path", { d: "M0,0 L0,6 L7,3 z", fill: color }));
    return marker;
  };
  defs.appendChild(makeArrow("arrowBlue", "#0284c7"));
  defs.appendChild(makeArrow("arrowGreen", "#16a34a"));
  svg.appendChild(defs);

  // Reference vector along 0° (positive X)
  svg.appendChild(createSvgEl("line", {
    x1: cx, y1: cy, x2: cx + refLen, y2: cy,
    stroke: "#0284c7", "stroke-width": 3, "marker-end": "url(#arrowBlue)",
  }));
  const refTxt = createSvgEl("text", {
    x: cx + refLen + 10, y: cy + 4,
    "font-size": 12, "font-weight": 800, fill: "#0284c7",
  });
  refTxt.textContent = refLabel;
  svg.appendChild(refTxt);

  // Secondary vector rotated by angleDeg (in math coords, +angle is counter-clockwise = upward in SVG)
  const rad = (angleDeg * Math.PI) / 180;
  const ex = cx + secLen * Math.cos(rad);
  const ey = cy - secLen * Math.sin(rad);

  svg.appendChild(createSvgEl("line", {
    x1: cx, y1: cy, x2: ex, y2: ey,
    stroke: "#16a34a", "stroke-width": 3, "marker-end": "url(#arrowGreen)",
  }));

  const secTxt = createSvgEl("text", {
    x: ex + (Math.cos(rad) >= 0 ? 10 : -10),
    y: ey + (Math.sin(rad) >= 0 ? -6 : 14),
    "text-anchor": Math.cos(rad) >= 0 ? "start" : "end",
    "font-size": 12, "font-weight": 800, fill: "#16a34a",
  });
  secTxt.textContent = secLabel;
  svg.appendChild(secTxt);

  // Arc for phase angle
  if (Math.abs(angleDeg) > 1) {
    const arcR = 30;
    const ax = cx + arcR * Math.cos(rad);
    const ay = cy - arcR * Math.sin(rad);
    const sweep = angleDeg > 0 ? 0 : 1;
    svg.appendChild(createSvgEl("path", {
      d: `M${cx + arcR} ${cy} A${arcR} ${arcR} 0 0 ${sweep} ${ax} ${ay}`,
      fill: "none",
      stroke: "#ea580c",
      "stroke-width": 2,
    }));
  }

  // Angle badge on right side
  const badgeTxt = createSvgEl("text", {
    x: 274, y: 34, "font-size": 12, "font-weight": 800, fill: "#0f172a",
  });
  badgeTxt.textContent = `φ = ${formatNumber(angleDeg, 2)}°`;
  svg.appendChild(badgeTxt);

  const subTxt = createSvgEl("text", {
    x: 274, y: 50, "font-size": 10, "font-weight": 600, fill: "#64748b",
  });
  subTxt.textContent = Math.abs(angleDeg) < 0.05
    ? "In phase"
    : isVoltageLead
      ? (angleDeg > 0 ? "V leads I" : "I leads V")
      : (angleDeg > 0 ? "I leads V" : "V leads I");
  svg.appendChild(subTxt);

  container.appendChild(svg);
}

function initAcCircuitAnalyzer() {
  const tabs = Array.from(document.querySelectorAll("[data-ac-type]"));
  const topoWrap = document.getElementById("acTopologyWrap");
  const topoBtns = Array.from(document.querySelectorAll("[data-ac-topology]"));

  const headingEl = document.getElementById("acCircuitHeading");
  const descEl = document.getElementById("acCircuitDesc");

  const resGroup = document.getElementById("acResGroup");
  const indGroup = document.getElementById("acIndGroup");
  const capGroup = document.getElementById("acCapGroup");

  const vInput = document.getElementById("acVoltage");
  const vUnit = document.getElementById("acVoltageUnit");
  const fInput = document.getElementById("acFrequency");
  const fUnit = document.getElementById("acFrequencyUnit");
  const rInput = document.getElementById("acResistance");
  const rUnit = document.getElementById("acResistanceUnit");
  const lInput = document.getElementById("acInductance");
  const lUnit = document.getElementById("acInductanceUnit");
  const cInput = document.getElementById("acCapacitance");
  const cUnit = document.getElementById("acCapacitanceUnit");

  const presetBtn = document.getElementById("acPresetBtn");
  const resPresetBtn = document.getElementById("acResonancePresetBtn");
  const calcBtn = document.getElementById("calcAcBtn");
  const resetBtn = document.getElementById("resetAcBtn");

  const errorBox = document.getElementById("acError");
  const resultPanel = document.getElementById("acResult");
  const resonanceNotice = document.getElementById("acResonanceNotice");
  const schematicContainer = document.getElementById("acSchematicContainer");
  const phasorContainer = document.getElementById("acPhasorContainer");
  const phasorCaption = document.getElementById("acPhasorCaption");

  let activeType = "C";
  let activeTopology = "series";

  function applyPresetValues() {
    const p = AC_CIRCUIT_META[activeType].preset;
    vInput.value = p.v || "";
    vUnit.value = p.vUnit || "V";
    fInput.value = p.f || "";
    fUnit.value = p.fUnit || "Hz";
    rInput.value = p.r || "";
    rUnit.value = p.rUnit || "Ohm";
    lInput.value = p.l || "";
    lUnit.value = p.lUnit || "mH";
    cInput.value = p.c || "";
    cUnit.value = p.cUnit || "uF";
  }

  function syncUiForType() {
    const meta = AC_CIRCUIT_META[activeType];
    headingEl.textContent = meta.title;
    descEl.textContent = meta.desc;

    resGroup.classList.toggle("hidden", !meta.needsR);
    indGroup.classList.toggle("hidden", !meta.needsL);
    capGroup.classList.toggle("hidden", !meta.needsC);
    topoWrap.classList.toggle("hidden", !meta.hasTopology);
    resPresetBtn.classList.toggle("hidden", !(meta.needsL && meta.needsC));

    if (!meta.hasTopology) {
      activeTopology = "series";
      topoBtns.forEach((b) => b.classList.toggle("active", b.dataset.acTopology === "series"));
    }

    tabs.forEach((tab) => {
      const isSelected = tab.dataset.acType === activeType;
      tab.classList.toggle("active", isSelected);
      tab.setAttribute("aria-selected", String(isSelected));
    });

    renderAcSchematic(schematicContainer, activeType, activeTopology);
  }

  function renderMetricCards(container, items) {
    container.innerHTML = "";
    items.forEach(({ label, value, highlight }) => {
      const div = document.createElement("div");
      div.className = `metric-box${highlight ? " primary-metric" : ""}`;
      const lbl = document.createElement("span");
      lbl.className = "metric-label";
      lbl.textContent = label;
      const val = document.createElement("strong");
      val.className = "metric-value";
      val.textContent = value;
      div.append(lbl, val);
      container.appendChild(div);
    });
  }

  function renderDetailCards(container, items) {
    container.innerHTML = "";
    items.forEach(({ label, value }) => {
      const div = document.createElement("div");
      div.className = "ac-detail-item";
      const lbl = document.createElement("span");
      lbl.textContent = label;
      const val = document.createElement("strong");
      val.textContent = value;
      div.append(lbl, val);
      container.appendChild(div);
    });
  }

  function requirePositive(inputEl, unitFactor, name) {
    const raw = inputEl.value.trim();
    const num = Number(raw);
    if (raw === "" || !Number.isFinite(num) || num <= 0) {
      inputEl.classList.add("is-invalid");
      throw new Error(`Please enter a valid positive number (> 0) for ${name}.`);
    }
    return num * unitFactor;
  }

  function analyzeCircuit() {
    hideError(errorBox);
    resonanceNotice.classList.add("hidden");
    [vInput, fInput, rInput, lInput, cInput].forEach((el) => el.classList.remove("is-invalid"));

    const meta = AC_CIRCUIT_META[activeType];
    let V, f, R = 0, L = 0, C = 0;

    try {
      V = requirePositive(vInput, VOLTAGE_UNITS[vUnit.value].factor, "Source Voltage (Vrms)");
      f = requirePositive(fInput, FREQUENCY_UNITS[fUnit.value].factor, "Frequency (f)");
      if (meta.needsR) R = requirePositive(rInput, RESISTANCE_UNITS[rUnit.value].factor, "Resistance (R)");
      if (meta.needsL) L = requirePositive(lInput, INDUCTANCE_UNITS[lUnit.value].factor, "Inductance (L)");
      if (meta.needsC) C = requirePositive(cInput, CAPACITANCE_UNITS[cUnit.value].factor, "Capacitance (C)");
    } catch (err) {
      resultPanel.classList.add("hidden");
      showError(errorBox, err.message);
      return;
    }

    const omega = 2 * Math.PI * f;
    const Vp = V * Math.SQRT2;
    const XL = meta.needsL ? omega * L : 0;
    const XC = meta.needsC ? 1 / (omega * C) : 0;
    const f0 = meta.needsL && meta.needsC ? 1 / (2 * Math.PI * Math.sqrt(L * C)) : null;

    let Z = 0;
    let I = 0;
    let phiDeg = 0; // Positive = inductive (V leads I), Negative = capacitive (I leads V)
    let isParallel = activeTopology === "parallel" && meta.hasTopology;
    let nature = "";
    let phaseSummary = "";
    const steps = [];
    const primary = [];
    const details = [];

    steps.push(`Angular frequency: ω = 2πf = 2π × ${formatFreqAuto(f)} = ${formatNumber(omega, 3)} rad/s`);
    if (meta.needsL) steps.push(`Inductive reactance: X_L = ωL = ${formatNumber(omega, 3)} × ${formatIndAuto(L)} = ${formatResistanceAuto(XL)}`);
    if (meta.needsC) steps.push(`Capacitive reactance: X_C = 1 ÷ (ωC) = ${formatResistanceAuto(XC)}`);

    let schematicLabels = {
      V: formatVoltageAuto(V),
      R: meta.needsR ? formatResistanceAuto(R) : "",
      L: meta.needsL ? formatIndAuto(L) : "",
      C: meta.needsC ? formatCapAuto(C) : "",
    };

    if (!isParallel) {
      // SERIES (also covers single C and L)
      const Xnet = XL - XC;
      const maxReact = Math.max(XL, XC);
      const isIdealLcRes =
        !meta.needsR &&
        meta.needsL &&
        meta.needsC &&
        Math.abs(Xnet) <= Math.max(1e-4, maxReact * 1e-4);
      Z = isIdealLcRes ? 0 : Math.sqrt(R * R + Xnet * Xnet);

      if (isIdealLcRes) {
        // Ideal Series LC at exact (or rounded f₀) resonance
        I = Infinity;
        phiDeg = 0;
        nature = "Ideal Series Resonance (Short Circuit)";
        phaseSummary = "X_L = X_C → Z ≈ 0 Ω";
        resonanceNotice.textContent = `Resonance Hit! At f₀ = ${formatFreqAuto(f0)}, X_L equals X_C (${formatResistanceAuto(XL)}), so ideal series impedance drops to 0 Ω and current spikes very high.`;
        resonanceNotice.classList.remove("hidden");
      } else {
        I = V / Z;
        phiDeg = (Math.atan2(Xnet, R) * 180) / Math.PI;
        if (Math.abs(phiDeg) < 0.005) phiDeg = 0;
      }

      if (!isIdealLcRes && Math.abs(Xnet) < Math.max(1e-6, Z * 1e-3) && meta.needsL && meta.needsC) {
        nature = "Resonant Series Circuit";
        phaseSummary = "In Phase (φ ≈ 0°)";
        if (f0) {
          resonanceNotice.textContent = `At resonance (f₀ = ${formatFreqAuto(f0)}): X_L ≈ X_C, impedance Z is at its MINIMUM (${formatResistanceAuto(Z)}), and current I is at its MAXIMUM (${formatCurrentAuto(I)}).`;
          resonanceNotice.classList.remove("hidden");
        }
      } else if (!isIdealLcRes && phiDeg > 0.05) {
        nature = "Inductive Circuit";
        phaseSummary = `V leads I by ${formatNumber(Math.abs(phiDeg), 2)}°`;
      } else if (!isIdealLcRes && phiDeg < -0.05) {
        nature = "Capacitive Circuit";
        phaseSummary = `I leads V by ${formatNumber(Math.abs(phiDeg), 2)}°`;
      } else if (!isIdealLcRes) {
        nature = "Purely Resistive";
        phaseSummary = "In Phase (0°)";
      }

      const Ip = Number.isFinite(I) ? I * Math.SQRT2 : Infinity;
      const phiRad = (phiDeg * Math.PI) / 180;
      let pf = Number.isFinite(I) ? Math.cos(phiRad) : 1;
      if (Math.abs(pf) < 1e-12) pf = 0;
      const S = Number.isFinite(I) ? V * I : Infinity;
      let P = Number.isFinite(I) ? S * pf : 0;
      if (Math.abs(P) < 1e-9) P = 0;
      let Q = Number.isFinite(I) ? S * Math.sin(phiRad) : 0;
      if (Math.abs(Q) < 1e-9) Q = 0;

      steps.push(`Net reactance: X = X_L − X_C = ${formatResistanceAuto(XL)} − ${formatResistanceAuto(XC)} = ${formatNumber(Xnet, 3)} Ω`);
      steps.push(`Series impedance: Z = √(R² + X²) = ${formatResistanceAuto(Z)}`);
      steps.push(Number.isFinite(I)
        ? `Total current (RMS): I = V ÷ Z = ${formatVoltageAuto(V)} ÷ ${formatResistanceAuto(Z)} = ${formatCurrentAuto(I)}`
        : `Total current (RMS): I → ∞ (ideal zero resistance at resonance)`);
      steps.push(`Phase angle: φ = atan2(X, R) = ${formatNumber(phiDeg, 2)}°  |  Power Factor = ${formatNumber(pf, 4)}`);

      primary.push(
        { label: "Total Current (Irms)", value: Number.isFinite(I) ? formatCurrentAuto(I) : "∞ (Short)", highlight: true },
        { label: "Impedance (Z)", value: formatResistanceAuto(Z) },
        { label: "Phase Angle (φ)", value: `${formatNumber(phiDeg, 2)}°` },
        { label: "Power Factor (cos φ)", value: formatNumber(pf, 4) }
      );

      details.push(
        { label: "Peak Voltage (Vp)", value: formatVoltageAuto(Vp) },
        { label: "Peak Current (Ip)", value: Number.isFinite(Ip) ? formatCurrentAuto(Ip) : "∞" },
        { label: "Angular Freq (ω)", value: `${formatNumber(omega, 2)} rad/s` },
        { label: "Real Power (P)", value: formatPowerAuto(P) },
        { label: "Reactive Power (Q)", value: Number.isFinite(Q) ? formatVarAuto(Q) : "∞" },
        { label: "Apparent Power (S)", value: Number.isFinite(S) ? formatVAAuto(S) : "∞" }
      );

      if (meta.needsR && Number.isFinite(I)) details.push({ label: "Voltage across R (VR)", value: formatVoltageAuto(I * R) });
      if (meta.needsL) {
        details.push({ label: "Inductive Reactance (XL)", value: formatResistanceAuto(XL) });
        if (Number.isFinite(I)) {
          const vL = I * XL;
          details.push({ label: "Voltage across L (VL)", value: formatVoltageAuto(vL) });
          details.push({ label: "Max Inductor Energy", value: formatEnergyAuto(0.5 * L * Ip * Ip) });
        }
      }
      if (meta.needsC) {
        details.push({ label: "Capacitive Reactance (XC)", value: formatResistanceAuto(XC) });
        if (Number.isFinite(I)) {
          const vC = I * XC;
          details.push({ label: "Voltage across C (VC)", value: formatVoltageAuto(vC) });
          details.push({ label: "Max Capacitor Energy", value: formatEnergyAuto(0.5 * C * (vC * Math.SQRT2) * (vC * Math.SQRT2)) });
        }
      }
      if (meta.needsR && meta.needsC && !meta.needsL) {
        const tau = R * C;
        const fc = 1 / (2 * Math.PI * R * C);
        details.push({ label: "Time Constant (τ = RC)", value: formatTimeAuto(tau) });
        details.push({ label: "Cutoff Freq (fc)", value: formatFreqAuto(fc) });
        steps.push(`RC Time constant τ = R × C = ${formatTimeAuto(tau)}  |  Cutoff frequency f_c = ${formatFreqAuto(fc)}`);
      }
      if (f0) {
        details.push({ label: "Resonance Freq (f₀)", value: formatFreqAuto(f0) });
        steps.push(`Resonance frequency: f₀ = 1 ÷ (2π√(LC)) = ${formatFreqAuto(f0)}`);
        if (meta.needsR) {
          const Qfactor = (1 / R) * Math.sqrt(L / C);
          const BW = f0 / Qfactor;
          details.push({ label: "Quality Factor (Q)", value: formatNumber(Qfactor, 3) });
          details.push({ label: "Bandwidth (BW)", value: formatFreqAuto(BW) });
        }
      }

      schematicLabels.I = Number.isFinite(I) ? formatCurrentAuto(I) : "∞";
      renderPhasorDiagram(phasorContainer, phiDeg, "I (ref)", "V", true);
      phasorCaption.textContent = "Series reference: Current (I) at 0°; Source Voltage (V) at angle φ.";
    } else {
      // PARALLEL (LC, RC, RLC)
      const G = meta.needsR ? 1 / R : 0;
      const BC = meta.needsC ? 1 / XC : 0;
      const BL = meta.needsL ? 1 / XL : 0;
      const Bnet = BC - BL; // Positive = capacitive (I leads V)
      const maxSusc = Math.max(BC, BL);
      const isIdealParLcRes =
        !meta.needsR &&
        meta.needsL &&
        meta.needsC &&
        Math.abs(Bnet) <= Math.max(1e-7, maxSusc * 1e-4);
      const Y = isIdealParLcRes ? 0 : Math.sqrt(G * G + Bnet * Bnet);

      if (isIdealParLcRes) {
        Z = Infinity;
        I = 0;
        phiDeg = 0;
        nature = "Ideal Parallel Resonance (Open Circuit)";
        phaseSummary = "B_C = B_L → Z → ∞";
        resonanceNotice.textContent = `Resonance Hit! At f₀ = ${formatFreqAuto(f0)}, branch currents I_L and I_C are equal and opposite, cancelling each other so net source current drops to 0 A.`;
        resonanceNotice.classList.remove("hidden");
      } else {
        Z = 1 / Y;
        I = V * Y;
        // Phase of current relative to voltage
        phiDeg = (Math.atan2(Bnet, G) * 180) / Math.PI;
        if (Math.abs(phiDeg) < 0.005) phiDeg = 0;
      }

      const Ip = I * Math.SQRT2;
      const phiRad = (phiDeg * Math.PI) / 180;
      let pf = isIdealParLcRes ? 1 : Math.cos(phiRad);
      if (Math.abs(pf) < 1e-12) pf = 0;
      const S = V * I;
      let P = S * pf;
      if (Math.abs(P) < 1e-9) P = 0;
      let Q = S * Math.sin(phiRad);
      if (Math.abs(Q) < 1e-9) Q = 0;

      if (!isIdealParLcRes && Math.abs(Bnet) < Math.max(1e-9, Y * 1e-3) && meta.needsL && meta.needsC) {
        nature = "Resonant Parallel Tank";
        phaseSummary = "In Phase (φ ≈ 0°)";
        if (f0) {
          resonanceNotice.textContent = `At parallel resonance (f₀ = ${formatFreqAuto(f0)}): impedance Z reaches its MAXIMUM (${Number.isFinite(Z) ? formatResistanceAuto(Z) : "∞"}), and source current is MINIMUM (${formatCurrentAuto(I)}).`;
          resonanceNotice.classList.remove("hidden");
        }
      } else if (!isIdealParLcRes && phiDeg > 0.05) {
        nature = "Capacitive Parallel";
        phaseSummary = `I leads V by ${formatNumber(Math.abs(phiDeg), 2)}°`;
      } else if (!isIdealParLcRes && phiDeg < -0.05) {
        nature = "Inductive Parallel";
        phaseSummary = `V leads I by ${formatNumber(Math.abs(phiDeg), 2)}°`;
      } else if (!isIdealParLcRes) {
        nature = "Purely Resistive";
        phaseSummary = "In Phase (0°)";
      }

      steps.push(`Conductance G = ${formatNumber(G, 6)} S  |  Susceptance B = B_C − B_L = ${formatNumber(Bnet, 6)} S`);
      steps.push(`Admittance Y = √(G² + B²) = ${formatNumber(Y, 6)} S  →  Impedance Z = 1/Y = ${Number.isFinite(Z) ? formatResistanceAuto(Z) : "∞"}`);
      steps.push(`Total source current: I = V × Y = ${formatCurrentAuto(I)}`);
      steps.push(`Current phase relative to V: φ = ${formatNumber(phiDeg, 2)}°  |  Power Factor = ${formatNumber(pf, 4)}`);

      primary.push(
        { label: "Total Current (Irms)", value: formatCurrentAuto(I), highlight: true },
        { label: "Impedance (Z)", value: Number.isFinite(Z) ? formatResistanceAuto(Z) : "∞ (Open)" },
        { label: "Phase Angle (φ)", value: `${formatNumber(phiDeg, 2)}°` },
        { label: "Power Factor (cos φ)", value: formatNumber(pf, 4) }
      );

      details.push(
        { label: "Peak Voltage (Vp)", value: formatVoltageAuto(Vp) },
        { label: "Peak Current (Ip)", value: formatCurrentAuto(Ip) },
        { label: "Admittance (Y)", value: `${formatNumber(Y, 5)} S` },
        { label: "Real Power (P)", value: formatPowerAuto(P) },
        { label: "Reactive Power (Q)", value: formatVarAuto(Q) },
        { label: "Apparent Power (S)", value: formatVAAuto(S) }
      );

      if (meta.needsR) details.push({ label: "Resistor Current (IR)", value: formatCurrentAuto(V / R) });
      if (meta.needsL) {
        const iL = V / XL;
        details.push({ label: "Inductive Reactance (XL)", value: formatResistanceAuto(XL) });
        details.push({ label: "Inductor Current (IL)", value: formatCurrentAuto(iL) });
        details.push({ label: "Max Inductor Energy", value: formatEnergyAuto(0.5 * L * (iL * Math.SQRT2) * (iL * Math.SQRT2)) });
      }
      if (meta.needsC) {
        const iC = V / XC;
        details.push({ label: "Capacitive Reactance (XC)", value: formatResistanceAuto(XC) });
        details.push({ label: "Capacitor Current (IC)", value: formatCurrentAuto(iC) });
        details.push({ label: "Max Capacitor Energy", value: formatEnergyAuto(0.5 * C * Vp * Vp) });
      }
      if (meta.needsR && meta.needsC && !meta.needsL) {
        details.push({ label: "Time Constant (τ = RC)", value: formatTimeAuto(R * C) });
        details.push({ label: "Cutoff Freq (fc)", value: formatFreqAuto(1 / (2 * Math.PI * R * C)) });
      }
      if (f0) {
        details.push({ label: "Resonance Freq (f₀)", value: formatFreqAuto(f0) });
        if (meta.needsR) {
          const Qp = R * Math.sqrt(C / L);
          details.push({ label: "Quality Factor (Q)", value: formatNumber(Qp, 3) });
          details.push({ label: "Bandwidth (BW)", value: formatFreqAuto(f0 / Qp) });
        }
      }

      schematicLabels.I = formatCurrentAuto(I);
      renderPhasorDiagram(phasorContainer, phiDeg, "V (ref)", "I", false);
      phasorCaption.textContent = "Parallel reference: Source Voltage (V) at 0°; Total Current (I) at angle φ.";
    }

    document.getElementById("acNatureBadge").textContent = nature;
    document.getElementById("acPhaseSummary").textContent = phaseSummary;
    renderMetricCards(document.getElementById("acPrimaryMetrics"), primary);
    renderDetailCards(document.getElementById("acDetailMetrics"), details);
    renderStepsList(document.getElementById("acSteps"), steps);
    renderAcSchematic(schematicContainer, activeType, activeTopology, schematicLabels);
    resultPanel.classList.remove("hidden");
  }

  // Event bindings
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeType = tab.dataset.acType;
      hideError(errorBox);
      syncUiForType();
      applyPresetValues();
      analyzeCircuit();
    });
  });

  topoBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTopology = btn.dataset.acTopology;
      topoBtns.forEach((b) => b.classList.toggle("active", b === btn));
      analyzeCircuit();
    });
  });

  presetBtn.addEventListener("click", () => {
    applyPresetValues();
    analyzeCircuit();
  });

  resPresetBtn.addEventListener("click", () => {
    const lVal = Number(lInput.value) * INDUCTANCE_UNITS[lUnit.value].factor;
    const cVal = Number(cInput.value) * CAPACITANCE_UNITS[cUnit.value].factor;
    if (lVal > 0 && cVal > 0) {
      const f0 = 1 / (2 * Math.PI * Math.sqrt(lVal * cVal));
      if (f0 >= 1e6) {
        fInput.value = (f0 / 1e6).toFixed(4);
        fUnit.value = "MHz";
      } else if (f0 >= 1e3) {
        fInput.value = (f0 / 1e3).toFixed(4);
        fUnit.value = "kHz";
      } else {
        fInput.value = f0.toFixed(3);
        fUnit.value = "Hz";
      }
      analyzeCircuit();
    } else {
      showError(errorBox, "Enter valid positive L and C values first to tune to resonance.");
    }
  });

  calcBtn.addEventListener("click", analyzeCircuit);

  resetBtn.addEventListener("click", () => {
    [vInput, fInput, rInput, lInput, cInput].forEach((el) => {
      el.value = "";
      el.classList.remove("is-invalid");
    });
    hideError(errorBox);
    resonanceNotice.classList.add("hidden");
    resultPanel.classList.add("hidden");
    renderAcSchematic(schematicContainer, activeType, activeTopology);
    renderPhasorDiagram(phasorContainer, 0, "I (ref)", "V", true);
  });

  [vInput, fInput, rInput, lInput, cInput].forEach((inp) => {
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        analyzeCircuit();
      }
    });
    inp.addEventListener("input", () => inp.classList.remove("is-invalid"));
  });

  // Initialize with a welcoming default calculation on Pure Capacitor
  syncUiForType();
  applyPresetValues();
  analyzeCircuit();
}

/* --------------------------------------------------------------------------
   8. INITIALIZE ALL MODULES ON DOM READY
   -------------------------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  populateResistorReferenceTable();
  initResistorCalculator();
  initOhmsLawCalculator();
  initSeriesParallelCalculators();
  initAcCircuitAnalyzer();
  initQuiz();
});
