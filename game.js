"use strict";

(() => {
  const canvas = document.getElementById("game-canvas");
  const context = canvas.getContext("2d");
  const overlay = document.getElementById("game-overlay");
  const startButton = document.getElementById("start-button");
  const overlayIcon = document.getElementById("overlay-icon");
  const overlayEyebrow = document.getElementById("overlay-eyebrow");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayCopy = document.getElementById("overlay-copy");
  const overlayHint = document.getElementById("overlay-hint");
  const levelTagline = document.getElementById("level-tagline");
  const gameCard = document.getElementById("game-card");
  const levelEyebrow = document.getElementById("level-eyebrow");
  const levelTitle = document.getElementById("level-title");
  const levelIndicator = document.getElementById("level-indicator");
  const lessonStep = document.getElementById("lesson-step");
  const lessonInstruction = document.getElementById("lesson-instruction");
  const restartLevelButton = document.getElementById("restart-level-button");
  const continueLevelButton = document.getElementById("continue-level-button");
  const siphonButtons = [
    document.getElementById("siphon-a-select"),
    document.getElementById("siphon-b-select")
  ];
  const gateButtons = [
    document.getElementById("gate-a-toggle"),
    document.getElementById("gate-b-toggle")
  ];
  const centerGateButton = document.getElementById("center-gate-toggle");
  const flowRange = document.getElementById("flow-range");
  const flowLabel = document.getElementById("flow-label");
  const flowValue = document.getElementById("flow-value");
  const controlStatus = document.getElementById("control-status");
  const pressureFeedback = document.getElementById("pressure-feedback");
  const hudPlayerDepth = document.getElementById("hud-player-depth");
  const hudPlayerDepthLabel = document.getElementById("hud-player-depth-label");
  const hudVesselLevels = [
    document.getElementById("hud-vessel-a-level"),
    document.getElementById("hud-vessel-b-level")
  ];
  const hudVesselFlows = [
    document.getElementById("hud-vessel-a-flow"),
    document.getElementById("hud-vessel-b-flow")
  ];
  const hudGateStates = [
    document.getElementById("hud-gate-a"),
    document.getElementById("hud-gate-b")
  ];
  const hudCenterGate = document.getElementById("hud-center-gate");
  const hudPressure = document.querySelector(".hud-pressure");
  const hudPressureValue = document.getElementById("hud-pressure-value");
  const hudPressureState = document.getElementById("hud-pressure-state");
  const levelReadouts = [
    document.getElementById("level-a-readout"),
    document.getElementById("level-b-readout")
  ];

  const width = canvas.width;
  const height = canvas.height;
  const keys = new Set();
  const levelSettings = {
    1: {
      name: "The Calm Cove",
      title: "Balance the tide.",
      eyebrow: "LEVEL 1 · CALM TIDEPOOL",
      target: 70,
      tolerance: 2,
      levels: [56, 52],
      flows: [30, 25]
    },
    2: {
      name: "The Narrow Channel",
      title: "Steady the current.",
      eyebrow: "LEVEL 2 · NARROW CHANNEL",
      target: 65,
      tolerance: 1,
      levels: [55, 52],
      flows: [30, 25]
    }
  };
  const gameState = {
    player: { x: 100, y: 270, radius: 17, speed: 245 },
    currentLevel: 1,
    hasStarted: false,
    level2Unlocked: false,
    outcome: null,
    running: false,
    lastFrame: 0,
    elapsed: 0,
    tutorial: { flowAdjusted: false, step: 1, complete: false },
    system: {
      vessels: [
        { waterLevel: 56, targetWaterLevel: 70, targetTolerance: 2 },
        { waterLevel: 52, targetWaterLevel: 70, targetTolerance: 2 }
      ],
      siphons: [{ flow: 30 }, { flow: 25 }],
      gates: [{ open: false }, { open: false }],
      centerGate: { open: false },
      clepsydraFlow: 0,
      pressure: 50,
      pressureZones: { safeMax: 59, warningMax: 79, criticalMin: 80 },
      selectedSiphon: 0,
      selectedControl: { type: "siphon", index: 0 }
    }
  };
  const system = gameState.system;

  const bubbles = Array.from({ length: 24 }, (_, index) => ({
    x: (index * 173 + 45) % width,
    y: (index * 97 + 30) % height,
    radius: 1 + (index % 4),
    phase: index * 0.7
  }));

  function updateLevelUi() {
    const level = gameState.currentLevel;
    const settings = levelSettings[level];
    levelTagline.textContent = `LEVEL ${level} · ${settings.name.toUpperCase()}`;
    levelEyebrow.textContent = settings.eyebrow;
    levelTitle.textContent = settings.title;
    levelIndicator.textContent = String(level);
    restartLevelButton.textContent = `Restart Level ${level}`;
    restartLevelButton.hidden = !gameState.hasStarted;
    gameCard.setAttribute("aria-label", `Level ${level}: ${settings.name} tidepool lesson`);
    canvas.setAttribute("aria-label", `Level ${level} tidepool lesson with two vessels and a center gate`);
    continueLevelButton.hidden = !gameState.level2Unlocked
      || level === 2
      || gameState.outcome === "win";
    document.title = `Tidepool - Level ${level}: ${settings.name}`;
  }

  function resetCurrentLevel() {
    const settings = levelSettings[gameState.currentLevel];
    gameState.elapsed = 0;
    gameState.player.x = 100;
    gameState.player.y = height / 2;
    gameState.outcome = null;
    gameState.tutorial.flowAdjusted = false;
    gameState.tutorial.step = 1;
    gameState.tutorial.complete = false;
    for (let index = 0; index < system.vessels.length; index += 1) {
      system.vessels[index].waterLevel = settings.levels[index];
      system.vessels[index].targetWaterLevel = settings.target;
      system.vessels[index].targetTolerance = settings.tolerance;
      system.siphons[index].flow = settings.flows[index];
    }
    system.gates.forEach((gate) => {
      gate.open = false;
    });
    system.centerGate.open = false;
    system.clepsydraFlow = 0;
    system.selectedSiphon = 0;
    system.selectedControl = { type: "siphon", index: 0 };
    updateLevelUi();
    updateTutorialProgress();
    updateControlUi();
  }

  function updateTutorialProgress() {
    const level = gameState.currentLevel;
    const settings = levelSettings[level];
    if (gameState.tutorial.complete) {
      gameState.tutorial.step = 3;
      lessonStep.textContent = "3 / 3";
      setTutorialInstruction(`Level ${level} complete: both vessels are balanced.`);
      return;
    }

    gameState.tutorial.step = !gameState.tutorial.flowAdjusted
      ? 1
      : isCenterGateReady()
        ? 3
        : 2;
    lessonStep.textContent = `${gameState.tutorial.step} / 3`;
    const compact = window.innerHeight <= 480;
    const instruction = gameState.tutorial.step === 1
      ? compact
        ? "Step 1: change a siphon drip rate."
        : `Step 1: change a siphon drip with the slider or [ and ]. Target: ${settings.target}% ±${settings.tolerance}%.`
      : gameState.tutorial.step === 2
        ? compact
          ? `Step 2: match vessels to ${settings.target - settings.tolerance}-${settings.target + settings.tolerance}%.`
          : `Step 2: adjust both drips until each vessel reaches ${settings.target - settings.tolerance}-${settings.target + settings.tolerance}%.`
        : compact
          ? "Step 3: keep pressure <80 kPa; open Center."
          : "Step 3: both match. Keep pressure below 80 kPa, then open the center gate.";
    setTutorialInstruction(instruction);
  }

  function setTutorialInstruction(instruction) {
    if (lessonInstruction.textContent !== instruction) lessonInstruction.textContent = instruction;
  }

  function updateLevelReadouts() {
    for (let index = 0; index < system.vessels.length; index += 1) {
      const vessel = system.vessels[index];
      levelReadouts[index].textContent = `LEVEL ${Math.floor(vessel.waterLevel)}% / TARGET ${vessel.targetWaterLevel}% ±${vessel.targetTolerance}%`;
    }
  }

  function updateControlUi() {
    const name = String.fromCharCode(65 + system.selectedSiphon);
    updateLevelReadouts();
    for (let index = 0; index < siphonButtons.length; index += 1) {
      siphonButtons[index].setAttribute("aria-pressed", String(index === system.selectedSiphon));
    }

    flowRange.value = String(system.siphons[system.selectedSiphon].flow);
    flowLabel.textContent = `DRIP · SIPHON ${name}`;
    flowValue.textContent = `${system.siphons[system.selectedSiphon].flow}%`;

    for (let index = 0; index < gateButtons.length; index += 1) {
      const gateName = String.fromCharCode(65 + index);
      const isOpen = system.gates[index].open;
      const targetReached = isWithinTargetRange(index);
      gateButtons[index].textContent = `Gate ${gateName}: ${isOpen ? "Open" : "Closed"}`;
      gateButtons[index].disabled = !isOpen && !targetReached;
      gateButtons[index].setAttribute("aria-pressed", String(isOpen));
      gateButtons[index].setAttribute("aria-label", isOpen
        ? `Gate ${gateName} is open`
        : targetReached
          ? `Gate ${gateName} is closed and ready to open`
          : `Gate ${gateName} is unavailable until the vessel is within ${system.vessels[index].targetWaterLevel}% plus or minus ${system.vessels[index].targetTolerance}%`);
      gateButtons[index].dataset.selected = String(system.selectedControl.type === "gate" && system.selectedControl.index === index);
    }

    const centerReady = isCenterGateReady();
    const centerStatus = system.centerGate.open ? "Open" : centerReady ? "Ready" : "Unavailable";
    centerGateButton.textContent = `Center: ${centerStatus}`;
    centerGateButton.disabled = false;
    centerGateButton.dataset.gateState = centerStatus.toLowerCase();
    centerGateButton.setAttribute("aria-pressed", String(system.centerGate.open));
    centerGateButton.setAttribute("aria-label", system.centerGate.open
      ? "Center gate is open"
      : centerReady
        ? "Center gate is ready to open"
        : "Center gate unavailable; match both vessel target ranges to open");
    centerGateButton.dataset.selected = String(system.selectedControl.type === "centerGate");

    if (system.selectedControl.type === "centerGate") {
      controlStatus.textContent = `Center gate ${system.centerGate.open ? "open" : centerReady ? "ready" : "unavailable"} · both targets must match`;
    } else if (system.selectedControl.type === "gate") {
      const vessel = system.vessels[system.selectedSiphon];
      controlStatus.textContent = system.gates[system.selectedSiphon].open
        ? `Selected: Gate ${name} · Siphon ${name}`
        : isWithinTargetRange(system.selectedSiphon)
          ? `Gate ${name} ready · target ${vessel.targetWaterLevel}%`
          : `Fill vessel ${name} to ${vessel.targetWaterLevel}% ±${vessel.targetTolerance}%.`;
    } else if (system.selectedControl.type === "flow") {
      controlStatus.textContent = `Adjusting drip: Siphon ${name}`;
    } else {
      controlStatus.textContent = `Selected: Siphon ${name}`;
    }
    updateHud();
  }

  function getPressureState(pressure) {
    if (pressure >= system.pressureZones.criticalMin) return "critical";
    if (pressure > system.pressureZones.safeMax) return "warning";
    return "safe";
  }

  function setHudText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function updateHud() {
    const playerDepth = Math.round(
      ((gameState.player.y - gameState.player.radius) / (height - gameState.player.radius * 2)) * 100
    );
    const depthLabel = playerDepth < 33 ? "NEAR SURFACE" : playerDepth > 66 ? "DEEP WATER" : "MIDWATER";
    setHudText(hudPlayerDepth, `${playerDepth}%`);
    setHudText(hudPlayerDepthLabel, `PLAYER · ${depthLabel}`);

    for (let index = 0; index < system.vessels.length; index += 1) {
      const vessel = system.vessels[index];
      setHudText(hudVesselLevels[index], `${Math.floor(vessel.waterLevel)}% / ${vessel.targetWaterLevel}%`);
      setHudText(hudVesselFlows[index], `DRIP ${system.siphons[index].flow}%`);
      const gateState = system.gates[index].open
        ? "open"
        : isWithinTargetRange(index)
          ? "ready"
          : "locked";
      if (hudGateStates[index].dataset.gateState !== gateState) hudGateStates[index].dataset.gateState = gateState;
      setHudText(hudGateStates[index], `${String.fromCharCode(65 + index)} · ${gateState.toUpperCase()}`);
    }

    const centerState = system.centerGate.open
      ? "open"
      : isCenterGateReady()
        ? "ready"
        : "unavailable";
    if (hudCenterGate.dataset.gateState !== centerState) hudCenterGate.dataset.gateState = centerState;
    setHudText(hudCenterGate, `CENTER · ${centerState.toUpperCase()}`);

    const pressureState = getPressureState(system.pressure);
    if (hudPressure.dataset.pressureState !== pressureState) hudPressure.dataset.pressureState = pressureState;
    setHudText(hudPressureValue, `${system.pressure} kPa`);
    setHudText(hudPressureState, pressureState.toUpperCase());
  }

  function updatePressureFeedback() {
    const zones = system.pressureZones;
    const pressureState = getPressureState(system.pressure);
    let message;

    if (pressureState === "critical") {
      message = `CRITICAL · Pressure limit exceeded (${zones.criticalMin} kPa).`;
    } else if (pressureState === "warning") {
      message = `WARNING · Above safe pressure. Reduce drip or close a gate before ${zones.criticalMin} kPa.`;
    } else {
      message = `SAFE · Maximum safe pressure ${zones.safeMax} kPa. Redline ${zones.criticalMin} kPa.`;
    }

    if (pressureFeedback.dataset.pressureState !== pressureState) {
      pressureFeedback.dataset.pressureState = pressureState;
      pressureFeedback.textContent = message;
    }
  }

  function selectControl(type, index) {
    system.selectedSiphon = index;
    system.selectedControl = { type, index };
    updateControlUi();
  }

  function adjustFlow(amount) {
    const siphon = system.siphons[system.selectedSiphon];
    setFlow(siphon.flow + amount);
  }

  function setFlow(value) {
    const siphon = system.siphons[system.selectedSiphon];
    const previousFlow = siphon.flow;
    siphon.flow = Math.max(0, Math.min(100, Number(value)));
    if (gameState.running && siphon.flow !== previousFlow) {
      gameState.tutorial.flowAdjusted = true;
      updateTutorialProgress();
    }
    system.selectedControl = { type: "flow", index: system.selectedSiphon };
    updateControlUi();
  }

  function toggleGate(index) {
    if (!system.gates[index].open && !isWithinTargetRange(index)) {
      selectControl("gate", index);
      return;
    }
    system.gates[index].open = !system.gates[index].open;
    selectControl("gate", index);
  }

  function isCenterGateReady() {
    return system.vessels.every((_, index) => isWithinTargetRange(index));
  }

  function toggleCenterGate() {
    if (!system.centerGate.open && !isCenterGateReady()) {
      system.selectedControl = { type: "centerGate", index: 0 };
      updateControlUi();
      controlStatus.textContent = "Fill both vessels to target range to open the center gate.";
      return;
    }

    system.centerGate.open = !system.centerGate.open;
    system.selectedControl = { type: "centerGate", index: 0 };
    updateControlUi();
  }

  function isWithinTargetRange(index) {
    const vessel = system.vessels[index];
    return Math.abs(vessel.waterLevel - vessel.targetWaterLevel) <= vessel.targetTolerance;
  }

  function getEffectiveFlow(index) {
    const vessel = system.vessels[index];
    if (system.gates[index].open) return vessel.waterLevel > 0 ? system.siphons[index].flow : 0;
    return vessel.waterLevel < vessel.targetWaterLevel ? system.siphons[index].flow : 0;
  }

  function updateSystemState(delta) {
    const targetStates = system.vessels.map((_, index) => isWithinTargetRange(index));
    const levelStates = system.vessels.map((vessel) => Math.floor(vessel.waterLevel));
    for (let index = 0; index < system.vessels.length; index += 1) {
      const vessel = system.vessels[index];
      if (gameState.running) {
        const flowDelta = getEffectiveFlow(index) * 0.012 * delta;
        vessel.waterLevel = system.gates[index].open
          ? Math.max(0, vessel.waterLevel - flowDelta)
          : Math.min(vessel.targetWaterLevel, vessel.waterLevel + flowDelta);
      }
    }

    let totalWaterLevel = 0;
    let netSiphonFlow = 0;
    for (const vessel of system.vessels) {
      totalWaterLevel += vessel.waterLevel;
    }

    const targetChanged = system.vessels.some((_, index) => targetStates[index] !== isWithinTargetRange(index));
    const levelChanged = system.vessels.some((vessel, index) => levelStates[index] !== Math.floor(vessel.waterLevel));
    updateTutorialProgress();
    if (system.centerGate.open && !isCenterGateReady()) {
      system.centerGate.open = false;
      system.selectedControl = { type: "centerGate", index: 0 };
    }
    system.clepsydraFlow = system.centerGate.open
      ? Math.round(system.siphons.reduce((total, siphon) => total + siphon.flow, 0) / system.siphons.length)
      : 0;
    for (let index = 0; index < system.vessels.length; index += 1) {
      const activeFlow = getEffectiveFlow(index);
      netSiphonFlow += system.gates[index].open ? -activeFlow : activeFlow;
    }
    const averageLevel = totalWaterLevel / system.vessels.length;
    const flowPressure = (netSiphonFlow / system.vessels.length) * 0.1;
    const clepsydraPressure = system.clepsydraFlow * 0.3;
    system.pressure = Math.max(0, Math.min(100, Math.round(averageLevel + flowPressure + clepsydraPressure)));
    if (targetChanged || levelChanged) {
      updateControlUi();
    }
    updateHud();
    updatePressureFeedback();
    if (gameState.running && system.pressure >= system.pressureZones.criticalMin) {
      endGame("pressure");
    } else if (gameState.running && system.centerGate.open && isCenterGateReady()) {
      endGame("win");
    }
  }

  function showOverlay(kind) {
    const won = kind === "win";
    const pressureFailure = kind === "pressure";
    const level = gameState.currentLevel;
    const levelName = `Level ${level}`;
    overlayIcon.textContent = won ? "✧" : "↻";
    overlayEyebrow.textContent = won
      ? `${levelName.toUpperCase()} COMPLETE`
      : pressureFailure
        ? "PRESSURE REDLINE"
        : "THE TIDE HAS TURNED";
    overlayTitle.textContent = won
      ? level === 1 ? "The tide is balanced." : "The channel is steady."
      : pressureFailure
        ? "Pressure critical."
        : `Try ${levelName} again?`;
    overlayCopy.textContent = won
      ? level === 1
        ? "You matched both vessel targets and opened the clepsydra gate while pressure stayed below the 80 kPa redline. Level 2 is now unlocked."
        : "You held the narrower vessel targets and opened the clepsydra gate below the pressure redline."
      : pressureFailure
        ? `Pressure reached ${system.pressureZones.criticalMin} kPa, the critical redline. Lower both drip rates and balance the vessels before reopening the gate.`
        : "Adjust the siphon flow gently, match both target bands, then open the center gate.";
    startButton.textContent = won && level === 1
      ? "Continue to Level 2"
      : won || pressureFailure
        ? `Restart ${levelName}`
        : "Start Level 1";
    overlayHint.textContent = won && level === 1
      ? "Level 2 is unlocked. Continue now, or restart Level 1 using the control below or R."
      : won || pressureFailure
        ? `Use Restart Level ${level} below or press R to play again.`
        : "Adjust the siphons, match both targets, then open Center. Press R to restart.";
    overlay.hidden = false;
  }

  function startLevel(level) {
    if (level === 2 && !gameState.level2Unlocked) return;
    gameState.currentLevel = level;
    gameState.hasStarted = true;
    resetCurrentLevel();
    overlay.hidden = true;
    gameState.running = true;
    gameState.lastFrame = performance.now();
    canvas.focus();
  }

  function handleOverlayAction() {
    if (gameState.outcome === "win" && gameState.currentLevel === 1 && gameState.level2Unlocked) {
      startLevel(2);
      return;
    }
    startLevel(gameState.currentLevel);
  }

  function endGame(reason) {
    gameState.running = false;
    gameState.outcome = reason;
    gameState.tutorial.complete = reason === "win";
    if (reason === "win" && gameState.currentLevel === 1) gameState.level2Unlocked = true;
    updateTutorialProgress();
    updateLevelUi();
    showOverlay(reason);
    startButton.focus();
  }

  function update(delta) {
    gameState.elapsed += delta;

    let moveX = 0;
    let moveY = 0;
    if (keys.has("ArrowLeft") || keys.has("a")) moveX -= 1;
    if (keys.has("ArrowRight") || keys.has("d")) moveX += 1;
    if (keys.has("ArrowUp") || keys.has("w")) moveY -= 1;
    if (keys.has("ArrowDown") || keys.has("s")) moveY += 1;
    const magnitude = Math.hypot(moveX, moveY) || 1;

    gameState.player.x = Math.max(gameState.player.radius, Math.min(width - gameState.player.radius, gameState.player.x + (moveX / magnitude) * gameState.player.speed * delta));
    gameState.player.y = Math.max(gameState.player.radius, Math.min(height - gameState.player.radius, gameState.player.y + (moveY / magnitude) * gameState.player.speed * delta));

  }

  function drawTidepool(x, y, radiusX, radiusY) {
    context.save();
    context.fillStyle = "#92704f";
    context.beginPath();
    context.ellipse(x, y, radiusX + 7, radiusY + 6, -0.08, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#d1a878";
    context.beginPath();
    context.ellipse(x - 2, y - 2, radiusX + 3, radiusY + 3, -0.08, 0, Math.PI * 2);
    context.fill();
    const pool = context.createRadialGradient(x - radiusX * 0.25, y - radiusY * 0.35, 2, x, y, radiusX);
    pool.addColorStop(0, "#73c7b5");
    pool.addColorStop(0.6, "#277e83");
    pool.addColorStop(1, "#15515d");
    context.fillStyle = pool;
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, -0.08, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "rgba(205, 239, 199, 0.5)";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(x - 1, y - 1, radiusX - 5, radiusY - 4, -0.08, Math.PI * 1.08, Math.PI * 1.88);
    context.stroke();
    context.restore();
  }

  function drawSchematicLabel(text, x, y) {
    context.save();
    context.font = "500 10px 'DM Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const paddingX = 9;
    const labelWidth = context.measureText(text).width + paddingX * 2;
    context.fillStyle = "rgba(8, 47, 54, 0.88)";
    context.beginPath();
    context.roundRect(x - labelWidth / 2, y - 10, labelWidth, 20, 6);
    context.fill();
    context.fillStyle = "#e4f2d5";
    context.fillText(text, x, y + 0.5);
    context.restore();
  }

  function drawVessel(x, y, name, index) {
    const isSelected = system.selectedSiphon === index;
    const waterLevel = system.vessels[index].waterLevel;
    const targetLevel = system.vessels[index].targetWaterLevel;
    context.save();
    context.lineJoin = "round";
    context.fillStyle = isSelected ? "rgba(25, 95, 92, 0.98)" : "rgba(17, 69, 73, 0.92)";
    context.strokeStyle = isSelected ? "#fff0ab" : "rgba(225, 233, 196, 0.92)";
    context.lineWidth = isSelected ? 4 : 3;
    if (isSelected) {
      context.shadowColor = "rgba(255, 227, 155, 0.8)";
      context.shadowBlur = 12;
    }
    context.beginPath();
    context.moveTo(x - 20, y - 42);
    context.lineTo(x + 20, y - 42);
    context.lineTo(x + 17, y - 25);
    context.quadraticCurveTo(x + 38, y + 6, x + 31, y + 32);
    context.quadraticCurveTo(x + 28, y + 48, x, y + 49);
    context.quadraticCurveTo(x - 28, y + 48, x - 31, y + 32);
    context.quadraticCurveTo(x - 38, y + 6, x - 17, y - 25);
    context.closePath();
    context.fill();

    context.save();
    context.beginPath();
    context.moveTo(x - 15, y - 38);
    context.lineTo(x + 15, y - 38);
    context.lineTo(x + 13, y - 24);
    context.quadraticCurveTo(x + 34, y + 6, x + 27, y + 30);
    context.quadraticCurveTo(x + 24, y + 44, x, y + 45);
    context.quadraticCurveTo(x - 24, y + 44, x - 27, y + 30);
    context.quadraticCurveTo(x - 34, y + 6, x - 13, y - 24);
    context.closePath();
    context.clip();

    const surfaceY = y + 41 - (waterLevel / 100) * 76;
    const targetTolerance = system.vessels[index].targetTolerance;
    const targetHighY = y + 41 - ((targetLevel + targetTolerance) / 100) * 76;
    const targetLowY = y + 41 - ((targetLevel - targetTolerance) / 100) * 76;
    const waterFill = context.createLinearGradient(0, surfaceY, 0, y + 48);
    waterFill.addColorStop(0, "#88d9c0");
    waterFill.addColorStop(1, "#347f80");
    context.fillStyle = waterFill;
    context.fillRect(x - 40, surfaceY, 80, y + 50 - surfaceY);
    context.strokeStyle = "rgba(220, 255, 222, 0.86)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 27, surfaceY);
    context.quadraticCurveTo(x, surfaceY - 5, x + 27, surfaceY);
    context.stroke();
    context.fillStyle = "rgba(255, 228, 160, 0.16)";
    context.fillRect(x - 25, targetHighY, 50, targetLowY - targetHighY);
    context.strokeStyle = "#ffe4a0";
    context.lineWidth = 2;
    context.setLineDash([3, 3]);
    context.beginPath();
    context.moveTo(x - 25, targetHighY);
    context.lineTo(x + 25, targetHighY);
    context.moveTo(x - 25, targetLowY);
    context.lineTo(x + 25, targetLowY);
    context.stroke();
    context.setLineDash([]);
    context.font = "600 8px 'DM Mono', monospace";
    context.textAlign = "center";
    context.fillStyle = "#f0f3d9";
    context.fillText(`${Math.floor(waterLevel)}%`, x, y + 35);
    context.restore();

    context.strokeStyle = isSelected ? "#fff0ab" : "rgba(225, 233, 196, 0.92)";
    context.lineWidth = isSelected ? 4 : 3;
    context.beginPath();
    context.moveTo(x - 20, y - 42);
    context.lineTo(x + 20, y - 42);
    context.lineTo(x + 17, y - 25);
    context.quadraticCurveTo(x + 38, y + 6, x + 31, y + 32);
    context.quadraticCurveTo(x + 28, y + 48, x, y + 49);
    context.quadraticCurveTo(x - 28, y + 48, x - 31, y + 32);
    context.quadraticCurveTo(x - 38, y + 6, x - 17, y - 25);
    context.closePath();
    context.stroke();

    context.strokeStyle = "#e1c995";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x - 23, y - 45);
    context.lineTo(x + 23, y - 45);
    context.stroke();
    context.restore();

    drawSchematicLabel(name, x, y - 93);
    drawSchematicLabel(
      `LEVEL ${Math.floor(waterLevel)}% / TARGET ${targetLevel}% ±${system.vessels[index].targetTolerance}%`,
      x,
      y + 65
    );
    drawSiphonDrip(x, y, index);
  }

  function drawSiphonDrip(x, y, index) {
    if (!gameState.running || system.gates[index].open) return;
    const flow = getEffectiveFlow(index);
    if (flow === 0) return;

    const surfaceY = y + 41 - (system.vessels[index].waterLevel / 100) * 76;
    const dripSpan = Math.max(1, surfaceY - (y - 39));
    const dripCount = Math.min(3, Math.ceil(flow / 35));
    context.save();
    context.strokeStyle = "#e1c995";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x - 9, y - 56);
    context.lineTo(x - 9, y - 48);
    context.quadraticCurveTo(x - 9, y - 43, x - 3, y - 43);
    context.lineTo(x + 3, y - 43);
    context.stroke();

    context.fillStyle = "#c8fff0";
    context.shadowColor = "rgba(151, 248, 229, 0.75)";
    context.shadowBlur = 7;
    for (let indexInDrip = 0; indexInDrip < dripCount; indexInDrip += 1) {
      const progress = (gameState.elapsed * (15 + flow * 0.75) + indexInDrip * dripSpan / dripCount) % dripSpan;
      const dropY = y - 39 + progress;
      context.beginPath();
      context.ellipse(x + 3, dropY, 2, 3.5, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawPressureGauge(x, y, pressure, clepsydraFlow) {
    const pressureBand = getPressureState(pressure).toUpperCase();
    const bandColor = pressureBand === "SAFE"
      ? "#72d69a"
      : pressureBand === "WARNING"
        ? "#f0c45e"
        : "#ff554d";
    const startAngle = Math.PI * 0.78;
    const sweep = Math.PI * 1.44;
    const warningStart = (system.pressureZones.safeMax + 1) / 100;
    const criticalStart = system.pressureZones.criticalMin / 100;

    context.save();
    context.fillStyle = "rgba(8, 43, 52, 0.96)";
    context.strokeStyle = "#e8d5a5";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y, 42, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.lineWidth = 7;
    context.lineCap = "butt";
    context.strokeStyle = "#72d69a";
    context.beginPath();
    context.arc(x, y, 35, startAngle, startAngle + sweep * warningStart);
    context.stroke();
    context.strokeStyle = "#f0c45e";
    context.beginPath();
    context.arc(x, y, 35, startAngle + sweep * warningStart, startAngle + sweep * criticalStart);
    context.stroke();
    context.strokeStyle = "#ff554d";
    context.beginPath();
    context.arc(x, y, 35, startAngle + sweep * criticalStart, startAngle + sweep);
    context.stroke();
    const redlineAngle = startAngle + sweep * criticalStart;
    context.strokeStyle = "#ff332f";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + Math.cos(redlineAngle) * 27, y + Math.sin(redlineAngle) * 27);
    context.lineTo(x + Math.cos(redlineAngle) * 41, y + Math.sin(redlineAngle) * 41);
    context.stroke();

    context.fillStyle = "#e4edcf";
    context.beginPath();
    context.arc(x, y, 31, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#376d6c";
    context.lineWidth = 2;
    for (let index = 0; index <= 8; index += 1) {
      const angle = startAngle + sweep * index / 8;
      const innerRadius = index % 2 === 0 ? 23 : 26;
      context.beginPath();
      context.moveTo(x + Math.cos(angle) * innerRadius, y + Math.sin(angle) * innerRadius);
      context.lineTo(x + Math.cos(angle) * 29, y + Math.sin(angle) * 29);
      context.stroke();
    }

    const needleAngle = startAngle + sweep * (pressure / 100);
    context.strokeStyle = pressureBand === "CRITICAL" ? "#d92f2a" : "#cb6e50";
    context.lineWidth = pressureBand === "CRITICAL" ? 4 : 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(needleAngle) * 22, y + Math.sin(needleAngle) * 22);
    context.stroke();
    context.fillStyle = "#cb6e50";
    if (pressureBand === "CRITICAL") context.fillStyle = "#d92f2a";
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();

    drawSchematicLabel("PRESSURE", x, y - 58);
    context.save();
    context.font = "500 9px 'DM Mono', monospace";
    context.textAlign = "center";
    context.font = "700 9px 'DM Mono', monospace";
    context.fillStyle = bandColor;
    context.fillText(`${pressureBand} · ${pressure} kPa`, x, y + 56);
    context.font = "500 8px 'DM Mono', monospace";
    context.fillStyle = clepsydraFlow > 0 ? "#9de8cf" : "#91aaa2";
    context.fillText(`CLEPSYDRA FLOW ${clepsydraFlow}%`, x, y + 69);
    context.restore();

    drawSchematicLabel(
      `SAFE 0-${system.pressureZones.safeMax} / WARNING ${system.pressureZones.safeMax + 1}-${system.pressureZones.warningMax} / CRITICAL ${system.pressureZones.criticalMin}+`,
      x,
      y + 86
    );
  }

  function getSchematicLayout() {
    const basinX = width * 0.5;
    const basinY = height * 0.65;
    const basinRadiusX = width * 0.205;
    const basinRadiusY = height * 0.22;
    const vesselY = height * 0.66;
    const leftVesselX = width * 0.17;
    const rightVesselX = width * 0.83;
    const basinLeft = basinX - basinRadiusX + 8;
    const basinRight = basinX + basinRadiusX - 8;
    return {
      basinX,
      basinY,
      basinRadiusX,
      basinRadiusY,
      vesselY,
      leftVesselX,
      rightVesselX,
      basinLeft,
      basinRight,
      leftGateX: (leftVesselX + 34 + basinLeft) / 2,
      rightGateX: (basinRight + rightVesselX - 34) / 2,
      centerGateX: basinX
    };
  }

  function drawFlowParticles(index, startX, endX, y) {
    const flow = getEffectiveFlow(index);
    if (flow === 0) return;

    const particleCount = Math.ceil(flow / 25);
    for (let particle = 0; particle < particleCount; particle += 1) {
      const progress = (gameState.elapsed * flow * 0.003 + particle / particleCount) % 1;
      const x = startX + (endX - startX) * progress;
      context.fillStyle = index === system.selectedSiphon ? "#fff0ab" : "#b7f4df";
      context.beginPath();
      context.arc(x, y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGate(x, y, index, gate = system.gates[index], label = `GATE ${String.fromCharCode(65 + index)}`) {
    const isCenterGate = index === 2;
    const isSelected = isCenterGate
      ? system.selectedControl.type === "centerGate"
      : system.selectedControl.type === "gate" && system.selectedControl.index === index;
    const targetReached = isCenterGate ? isCenterGateReady() : isWithinTargetRange(index);
    context.save();
    context.fillStyle = gate.open ? "#245d5c" : targetReached ? "#557d61" : "#8a594e";
    context.strokeStyle = isSelected ? "#fff0ab" : "#e4d3a6";
    context.lineWidth = isSelected ? 3 : 2;
    context.beginPath();
    context.roundRect(x - 12, y - 15, 24, 30, 5);
    context.fill();
    context.stroke();

    context.strokeStyle = "#f4eacb";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.beginPath();
    if (gate.open) {
      context.moveTo(x - 5, y + 8);
      context.lineTo(x + 5, y - 8);
    } else {
      context.moveTo(x, y - 8);
      context.lineTo(x, y + 8);
    }
    context.stroke();
    context.restore();

    const state = gate.open ? "OPEN" : targetReached ? "READY" : "UNAVAILABLE";
    drawSchematicLabel(`${label} ${state}`, x, y - 31);
  }

  function drawCenterFlowParticles(startX, endX, y) {
    if (system.clepsydraFlow === 0) return;
    const particleCount = Math.max(2, Math.ceil(system.clepsydraFlow / 30));
    for (let index = 0; index < particleCount; index += 1) {
      const progress = (gameState.elapsed * system.clepsydraFlow * 0.003 + index / particleCount) % 1;
      context.fillStyle = "#fff0ab";
      context.beginPath();
      context.arc(startX + (endX - startX) * progress, y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawSystemSchematic() {
    const {
      basinX,
      basinY,
      basinRadiusX,
      basinRadiusY,
      vesselY,
      leftVesselX,
      rightVesselX,
      basinLeft,
      basinRight,
      leftGateX,
      rightGateX,
      centerGateX
    } = getSchematicLayout();

    context.save();
    context.fillStyle = "rgba(12, 72, 76, 0.35)";
    context.strokeStyle = "rgba(220, 237, 196, 0.82)";
    context.lineWidth = 4;
    context.beginPath();
    context.ellipse(basinX, basinY, basinRadiusX, basinRadiusY, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.strokeStyle = "rgba(182, 232, 205, 0.52)";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(basinX, basinY + 10, basinRadiusX - 12, basinRadiusY - 13, 0, 0.16, Math.PI - 0.16);
    context.stroke();

    context.lineCap = "round";
    context.strokeStyle = "#e1c995";
    context.lineWidth = 19;
    context.beginPath();
    context.moveTo(leftVesselX + 34, vesselY);
    context.lineTo(basinLeft, vesselY);
    context.moveTo(basinLeft, vesselY);
    context.lineTo(centerGateX - 14, vesselY);
    context.moveTo(centerGateX + 14, vesselY);
    context.lineTo(basinRight, vesselY);
    context.moveTo(basinRight, vesselY);
    context.lineTo(rightVesselX - 34, vesselY);
    context.stroke();
    context.strokeStyle = "rgba(23, 86, 91, 0.96)";
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(leftVesselX + 34, vesselY);
    context.lineTo(basinLeft, vesselY);
    context.moveTo(basinLeft, vesselY);
    context.lineTo(centerGateX - 14, vesselY);
    context.moveTo(centerGateX + 14, vesselY);
    context.lineTo(basinRight, vesselY);
    context.moveTo(basinRight, vesselY);
    context.lineTo(rightVesselX - 34, vesselY);
    context.stroke();
    context.restore();

    drawFlowParticles(
      0,
      system.gates[0].open ? leftVesselX + 34 : basinLeft,
      system.gates[0].open ? basinLeft : leftVesselX + 34,
      vesselY
    );
    drawFlowParticles(
      1,
      system.gates[1].open ? rightVesselX - 34 : basinRight,
      system.gates[1].open ? basinRight : rightVesselX - 34,
      vesselY
    );
    drawCenterFlowParticles(leftVesselX + 34, rightVesselX - 34, vesselY);
    drawSchematicLabel("MAIN WATER BASIN", basinX, basinY - basinRadiusY + 21);
    drawVessel(leftVesselX, vesselY, "SIPHON A", 0);
    drawVessel(rightVesselX, vesselY, "SIPHON B", 1);
    drawGate(leftGateX, vesselY, 0);
    drawGate(rightGateX, vesselY, 1);

    drawGate(centerGateX, vesselY, 2, system.centerGate, "CENTER GATE");
    drawPressureGauge(basinX, basinY + 58, system.pressure, system.clepsydraFlow);
  }

  function drawBackground() {
    const water = context.createLinearGradient(0, 0, width * 0.18, height);
    water.addColorStop(0, "#62b9ad");
    water.addColorStop(0.38, "#329b9a");
    water.addColorStop(1, "#17677a");
    context.fillStyle = water;
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalAlpha = 0.1;
    for (let index = 0; index < 5; index += 1) {
      const x = ((index * 245 + gameState.elapsed * (8 + index * 2)) % (width + 200)) - 100;
      context.fillStyle = "#e0e9b9";
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + 28, 0);
      context.lineTo(x + 250, height);
      context.lineTo(x + 150, height);
      context.closePath();
      context.fill();
    }
    context.restore();

    const cliff = context.createLinearGradient(0, 0, 0, 190);
    cliff.addColorStop(0, "#d5b17b");
    cliff.addColorStop(0.55, "#b18a60");
    cliff.addColorStop(1, "#765f49");
    context.fillStyle = cliff;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(width, 0);
    context.lineTo(width, height * 0.17);
    context.bezierCurveTo(width * 0.9, height * 0.17, width * 0.89, height * 0.27, width * 0.79, height * 0.29);
    context.bezierCurveTo(width * 0.69, height * 0.32, width * 0.66, height * 0.2, width * 0.57, height * 0.23);
    context.bezierCurveTo(width * 0.48, height * 0.26, width * 0.45, height * 0.32, width * 0.36, height * 0.3);
    context.bezierCurveTo(width * 0.26, height * 0.28, width * 0.22, height * 0.2, width * 0.14, height * 0.24);
    context.bezierCurveTo(width * 0.08, height * 0.27, width * 0.06, height * 0.18, 0, height * 0.16);
    context.closePath();
    context.fill();

    context.strokeStyle = "rgba(238, 211, 158, 0.75)";
    context.lineWidth = 5;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(0, height * 0.16);
    context.bezierCurveTo(width * 0.1, height * 0.19, width * 0.1, height * 0.27, width * 0.18, height * 0.26);
    context.bezierCurveTo(width * 0.28, height * 0.25, width * 0.3, height * 0.33, width * 0.39, height * 0.31);
    context.bezierCurveTo(width * 0.49, height * 0.29, width * 0.52, height * 0.21, width * 0.6, height * 0.24);
    context.bezierCurveTo(width * 0.71, height * 0.27, width * 0.73, height * 0.34, width * 0.82, height * 0.3);
    context.bezierCurveTo(width * 0.9, height * 0.27, width * 0.91, height * 0.19, width, height * 0.17);
    context.stroke();

    context.save();
    context.globalAlpha = 0.22;
    context.fillStyle = "#72563f";
    for (let index = 0; index < 17; index += 1) {
      const x = (index * 71 + 24) % width;
      const y = 12 + (index * 29) % Math.max(25, height * 0.13);
      context.beginPath();
      context.ellipse(x, y, 7 + index % 9, 3 + index % 4, index * 0.3, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();

    context.fillStyle = "rgba(15, 75, 79, 0.22)";
    context.beginPath();
    context.moveTo(0, height * 0.48);
    context.quadraticCurveTo(width * 0.04, height * 0.4, width * 0.08, height * 0.5);
    context.lineTo(width * 0.065, height * 0.78);
    context.quadraticCurveTo(width * 0.02, height * 0.74, 0, height * 0.83);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(width, height * 0.42);
    context.quadraticCurveTo(width * 0.95, height * 0.47, width * 0.92, height * 0.58);
    context.lineTo(width * 0.95, height * 0.79);
    context.quadraticCurveTo(width * 0.98, height * 0.74, width, height * 0.83);
    context.closePath();
    context.fill();

    drawTidepool(width * 0.075, height * 0.72, width * 0.043, height * 0.035);
    drawTidepool(width * 0.17, height * 0.9, width * 0.038, height * 0.031);
    drawTidepool(width * 0.83, height * 0.91, width * 0.045, height * 0.034);
    drawTidepool(width * 0.94, height * 0.68, width * 0.034, height * 0.029);
    drawSystemSchematic();

    for (const glint of bubbles) {
      const y = glint.y + Math.sin(gameState.elapsed * 1.5 + glint.phase) * 2;
      context.strokeStyle = "rgba(226, 249, 218, 0.28)";
      context.lineWidth = 1.3;
      context.beginPath();
      context.ellipse(glint.x, y, glint.radius * 2.2, glint.radius * 0.55, -0.2, 0, Math.PI * 2);
      context.stroke();
    }

    for (let index = 0; index < 10; index += 1) {
      const x = index * 104 + 24;
      const sway = Math.sin(gameState.elapsed * 1.3 + index) * 5;
      context.strokeStyle = index % 2 ? "#247d71" : "#32907c";
      context.lineWidth = 4;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(x, height - 12);
      context.quadraticCurveTo(x + sway - 9, height - 39, x + sway, height - 60 - (index % 3) * 8);
      context.stroke();
    }
  }

  function drawPlayer() {
    context.save();

    const tailWag = Math.sin(gameState.elapsed * 12) * 3;
    context.fillStyle = "#f3a45e";
    context.beginPath();
    context.moveTo(gameState.player.x - 11, gameState.player.y);
    context.lineTo(gameState.player.x - 25, gameState.player.y - 10 + tailWag);
    context.lineTo(gameState.player.x - 23, gameState.player.y + 10 + tailWag);
    context.closePath();
    context.fill();

    context.fillStyle = "#ffc17a";
    context.beginPath();
    context.ellipse(gameState.player.x, gameState.player.y, 19, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ffe0a2";
    context.beginPath();
    context.ellipse(gameState.player.x + 4, gameState.player.y - 5, 9, 4, -0.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#143b4a";
    context.beginPath();
    context.arc(gameState.player.x + 11, gameState.player.y - 2, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function draw() {
    drawBackground();
    drawPlayer();
  }

  function getCanvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(bounds.width / width, bounds.height / height);
    const offsetX = (bounds.width - width * scale) / 2;
    const offsetY = (bounds.height - height * scale) / 2;
    return {
      x: (event.clientX - bounds.left - offsetX) / scale,
      y: (event.clientY - bounds.top - offsetY) / scale
    };
  }

  function getCanvasControl(point) {
    const layout = getSchematicLayout();
    const gates = [layout.leftGateX, layout.rightGateX];
    for (let index = 0; index < gates.length; index += 1) {
      if (Math.abs(point.x - gates[index]) <= 25 && Math.abs(point.y - layout.vesselY) <= 38) {
        return { type: "gate", index };
      }
    }

    if (Math.abs(point.x - layout.centerGateX) <= 23 && Math.abs(point.y - layout.vesselY) <= 24) {
      return { type: "centerGate", index: 0 };
    }

    const vessels = [layout.leftVesselX, layout.rightVesselX];
    for (let index = 0; index < vessels.length; index += 1) {
      if (Math.abs(point.x - vessels[index]) <= 43 && Math.abs(point.y - layout.vesselY) <= 57) {
        return { type: "siphon", index };
      }
    }
    return null;
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - gameState.lastFrame) / 1000, 0.05);
    gameState.lastFrame = timestamp;
    if (gameState.running) update(delta);
    updateSystemState(gameState.running ? delta : 0);
    draw();
    requestAnimationFrame(frame);
  }

  siphonButtons.forEach((button, index) => {
    button.addEventListener("click", () => selectControl("siphon", index));
    button.addEventListener("focus", () => selectControl("siphon", index));
  });

  gateButtons.forEach((button, index) => {
    button.addEventListener("click", () => toggleGate(index));
    button.addEventListener("focus", () => selectControl("gate", index));
  });

  centerGateButton.addEventListener("click", toggleCenterGate);
  centerGateButton.addEventListener("focus", () => {
    system.selectedControl = { type: "centerGate", index: 0 };
    updateSystemState(0);
    updateControlUi();
  });

  flowRange.addEventListener("focus", () => selectControl("flow", system.selectedSiphon));
  flowRange.addEventListener("input", () => setFlow(flowRange.value));

  canvas.addEventListener("pointermove", (event) => {
    const control = getCanvasControl(getCanvasPoint(event));
    canvas.style.cursor = control ? "pointer" : "default";
  });

  canvas.addEventListener("pointerleave", () => {
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("click", (event) => {
    const control = getCanvasControl(getCanvasPoint(event));
    if (!control) return;
    canvas.focus();
    if (control.type === "centerGate") toggleCenterGate();
    else if (control.type === "gate") toggleGate(control.index);
    else selectControl("siphon", control.index);
  });

  document.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "r" && !event.repeat) {
      event.preventDefault();
      startLevel(gameState.currentLevel);
      return;
    }
    if (event.target instanceof HTMLInputElement && event.target.type === "range") return;
    if (event.target instanceof HTMLButtonElement) return;

    if (event.target === canvas) {
      if (key === "1" || key === "2") {
        event.preventDefault();
        selectControl("siphon", Number(key) - 1);
        return;
      }
      if (key === "[" || key === "-") {
        event.preventDefault();
        adjustFlow(-5);
        return;
      }
      if (key === "]" || key === "=" || key === "+") {
        event.preventDefault();
        adjustFlow(5);
        return;
      }
      if (key === "c") {
        event.preventDefault();
        toggleCenterGate();
        return;
      }
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(key)) event.preventDefault();
    keys.add(key);
  });

  document.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  });

  window.addEventListener("blur", () => keys.clear());
  startButton.addEventListener("click", handleOverlayAction);
  restartLevelButton.addEventListener("click", () => startLevel(gameState.currentLevel));
  continueLevelButton.addEventListener("click", () => startLevel(2));
  updateLevelUi();
  updateControlUi();

  updateTutorialProgress();
  draw();
  requestAnimationFrame(frame);
})();
