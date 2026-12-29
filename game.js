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
  const soundToggle = document.getElementById("sound-toggle");
  const siphonButtons = [
    document.getElementById("siphon-a-select"),
    document.getElementById("siphon-b-select"),
    document.getElementById("siphon-c-select")
  ];
  const gateButtons = [
    document.getElementById("gate-a-toggle"),
    document.getElementById("gate-b-toggle"),
    document.getElementById("gate-c-toggle")
  ];
  const centerGateButton = document.getElementById("center-gate-toggle");
  const flowRange = document.getElementById("flow-range");
  const flowLabel = document.getElementById("flow-label");
  const flowValue = document.getElementById("flow-value");
  const controlStatus = document.getElementById("control-status");
  const eddyObjective = document.getElementById("eddy-objective");
  const gateSequenceObjective = document.getElementById("gate-sequence-objective");
  const controlHelp = document.getElementById("control-help");
  const pressureFeedback = document.getElementById("pressure-feedback");
  const hudPlayerDepth = document.getElementById("hud-player-depth");
  const hudPlayerDepthLabel = document.getElementById("hud-player-depth-label");
  const systemHud = document.querySelector(".system-hud");
  const hudVesselLevels = [
    document.getElementById("hud-vessel-a-level"),
    document.getElementById("hud-vessel-b-level"),
    document.getElementById("hud-vessel-c-level")
  ];
  const hudVesselFlows = [
    document.getElementById("hud-vessel-a-flow"),
    document.getElementById("hud-vessel-b-flow"),
    document.getElementById("hud-vessel-c-flow")
  ];
  const hudGateStates = [
    document.getElementById("hud-gate-a"),
    document.getElementById("hud-gate-b"),
    document.getElementById("hud-gate-c")
  ];
  const hudCenterGate = document.getElementById("hud-center-gate");
  const hudPressure = document.querySelector(".hud-pressure");
  const hudPressureValue = document.getElementById("hud-pressure-value");
  const hudPressureState = document.getElementById("hud-pressure-state");
  const levelReadouts = [
    document.getElementById("level-a-readout"),
    document.getElementById("level-b-readout"),
    document.getElementById("level-c-readout")
  ];

  const width = canvas.width;
  const height = canvas.height;
  const keys = new Set();
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  let audioContext = null;
  let soundEnabled = Boolean(AudioContextConstructor);
  const moonEddyColors = ["#ffb6d2", "#ffe07c", "#a9d8ff"];
  const eddyTuningThreshold = 0.12;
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
      target: [62, 68, 64],
      tolerance: 1,
      levels: [55, 52, 48],
      flows: [30, 25, 20],
      eddyPeriod: 18,
      eddies: [{ phaseOffset: 0 }, { phaseOffset: 1 / 3 }, { phaseOffset: 2 / 3 }]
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
      gateSequenceStep: 0,
      gateOpenDuration: 0,
      eddies: [],
      eddyTuned: [],
      centerGate: { open: false },
      clepsydraFlow: 0,
      pressure: 50,
      pressureDisplay: 50,
      gateVisualOpen: [0, 0, 0],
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
    const eddyDescription = level === 2 ? " with moving moon tide eddies" : "";
    gameCard.setAttribute("aria-label", `Level ${level}: ${settings.name} tidepool lesson${eddyDescription}`);
    canvas.setAttribute("aria-label", `Level ${level} tidepool lesson with ${system.vessels.length} vessels, a center gate${eddyDescription}`);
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
    system.vessels = settings.levels.map((waterLevel, index) => ({
      waterLevel,
      targetWaterLevel: Array.isArray(settings.target) ? settings.target[index] : settings.target,
      targetTolerance: settings.tolerance
    }));
    system.siphons = settings.flows.map((flow) => ({ flow }));
    system.gates = settings.levels.map(() => ({ open: false }));
    system.gateSequenceStep = 0;
    system.gateOpenDuration = 0;
    system.eddies = (settings.eddies || []).map(({ phaseOffset }) => ({ phaseOffset }));
    system.eddyTuned = system.eddies.map(() => false);
    system.centerGate.open = false;
    system.clepsydraFlow = 0;
    system.pressure = 50;
    system.pressureDisplay = 50;
    system.gateVisualOpen = Array.from({ length: system.gates.length + 1 }, () => 0);
    system.selectedSiphon = 0;
    system.selectedControl = { type: "siphon", index: 0 };
    updateLevelUi();
    updateTutorialProgress();
    updateControlUi();
    updatePressureFeedback();
  }

  function updateTutorialProgress() {
    const level = gameState.currentLevel;
    const settings = levelSettings[level];
    if (gameState.tutorial.complete) {
      gameState.tutorial.step = 3;
      lessonStep.textContent = "3 / 3";
      setTutorialInstruction(`Level ${level} complete: all ${system.vessels.length} vessels are balanced.`);
      return;
    }

    const tuningStarted = level === 2
      ? system.eddyTuned.some(Boolean)
      : gameState.tutorial.flowAdjusted;
    gameState.tutorial.step = !tuningStarted
      ? 1
      : isCenterGateReady()
        ? 3
        : 2;
    lessonStep.textContent = `${gameState.tutorial.step} / 3`;
    const compact = window.innerHeight <= 480;
    const instruction = gameState.tutorial.step === 1
      ? compact
        ? level === 2
          ? "Step 1: select each siphon and adjust during its active eddy."
          : "Step 1: change a siphon drip rate."
        : level === 2
          ? `Step 1: select each node and adjust its drip during an active eddy. The ${settings.eddyPeriod}s loop shows PUSH or PULL and raises or lowers nearby water.`
          : `Step 1: change a siphon drip with the slider or [ and ]. Target: ${settings.target}% ±${settings.tolerance}%.`
      : gameState.tutorial.step === 2
        ? compact
          ? level === 2
            ? "Step 2: match each target, then pulse gates A → B → C in order."
            : `Step 2: match all ${system.vessels.length} vessels to ${settings.target - settings.tolerance}-${settings.target + settings.tolerance}%.`
          : level === 2
            ? `Step 2: tune every siphon during its eddy, match ${getTargetSummary()}, then open and close gates A → B → C in order.`
            : `Step 2: adjust each drip until all ${system.vessels.length} vessels reach ${settings.target - settings.tolerance}-${settings.target + settings.tolerance}%.`
        : compact
          ? level === 2
            ? "Step 3: time the center gate between eddy passes; stay <80 kPa."
            : "Step 3: keep pressure <80 kPa; open Center."
          : level === 2
            ? `Step 3: all ${system.vessels.length} match. Watch the moving eddies, keep pressure below 80 kPa, then open Center.`
            : `Step 3: all ${system.vessels.length} match. Keep pressure below 80 kPa, then open the center gate.`;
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

  function getTargetSummary() {
    return system.vessels.map((vessel, index) =>
      `${String.fromCharCode(65 + index)} ${vessel.targetWaterLevel}% ±${vessel.targetTolerance}%`
    ).join(", ");
  }

  function getGateStatus(index) {
    if (system.gates[index].open) return "open";
    if (gameState.currentLevel !== 2) {
      return isWithinTargetRange(index) ? "ready" : "locked";
    }
    if (index < system.gateSequenceStep) return "done";
    if (index > system.gateSequenceStep) return "wait";
    return isWithinTargetRange(index) ? "next" : "fill";
  }

  function updateControlUi() {
    const name = String.fromCharCode(65 + system.selectedSiphon);
    systemHud.dataset.vesselCount = String(system.vessels.length);
    document.querySelector(".flow-controls").dataset.vesselCount = String(system.vessels.length);
    controlHelp.textContent = gameState.currentLevel === 2
      ? "Canvas: 1/2/3 nodes · [ ] flow · G gate · C center"
      : "Canvas: 1/2 nodes · [ ] flow · G gate · C center";
    updateLevelReadouts();
    for (let index = 0; index < siphonButtons.length; index += 1) {
      const active = index < system.vessels.length;
      siphonButtons[index].hidden = !active;
      if (!active) continue;
      siphonButtons[index].setAttribute("aria-pressed", String(index === system.selectedSiphon));
      siphonButtons[index].dataset.targetState = isWithinTargetRange(index) ? "matched" : "seeking";
    }

    flowRange.value = String(system.siphons[system.selectedSiphon].flow);
    flowLabel.textContent = `DRIP · SIPHON ${name}`;
    flowValue.textContent = `${system.siphons[system.selectedSiphon].flow}%`;

    for (let index = 0; index < gateButtons.length; index += 1) {
      const active = index < system.vessels.length;
      gateButtons[index].hidden = !active;
      if (!active) continue;
      const gateName = String.fromCharCode(65 + index);
      const isOpen = system.gates[index].open;
      const targetReached = isWithinTargetRange(index);
      const state = getGateStatus(index);
      const gateStatus = {
        open: "Open",
        ready: "Ready",
        locked: "Locked",
        done: "Done",
        wait: "Wait",
        next: "Next",
        fill: "Fill"
      }[state];
      gateButtons[index].textContent = `Gate ${gateName}: ${gateStatus}`;
      gateButtons[index].disabled = false;
      gateButtons[index].dataset.gateState = state;
      gateButtons[index].setAttribute("aria-pressed", String(isOpen));
      gateButtons[index].setAttribute("aria-label", isOpen
        ? `Gate ${gateName} is open`
        : state === "done"
          ? `Gate ${gateName} sequence step complete`
          : state === "wait"
            ? `Gate ${gateName} is waiting; open Gate ${String.fromCharCode(65 + system.gateSequenceStep)} first`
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
        : `Center gate unavailable; ${getCenterGateRequirementMessage()}`);
    centerGateButton.dataset.selected = String(system.selectedControl.type === "centerGate");

    if (system.selectedControl.type === "centerGate") {
      controlStatus.textContent = system.centerGate.open
        ? "Center gate open"
        : centerReady
          ? "Center gate ready to open"
          : getCenterGateRequirementMessage();
    } else if (system.selectedControl.type === "gate") {
      const vessel = system.vessels[system.selectedSiphon];
      controlStatus.textContent = system.gates[system.selectedSiphon].open
        ? `Selected: Gate ${name} · Siphon ${name}`
        : getGateStatus(system.selectedSiphon) === "done"
          ? `Gate ${name} sequence complete`
          : getGateStatus(system.selectedSiphon) === "wait"
            ? `Open Gate ${String.fromCharCode(65 + system.gateSequenceStep)} next.`
            : isWithinTargetRange(system.selectedSiphon)
              ? `Gate ${name} ready · target ${vessel.targetWaterLevel}%`
          : `Fill vessel ${name} to ${vessel.targetWaterLevel}% ±${vessel.targetTolerance}%.`;
    } else if (system.selectedControl.type === "flow") {
      controlStatus.textContent = `Adjusting drip: Siphon ${name}`;
    } else {
      controlStatus.textContent = `Selected: Siphon ${name}`;
    }
    updateGateSequenceObjective();
    updateHud();
  }

  function updateGateSequenceObjective() {
    const active = gameState.currentLevel === 2;
    gateSequenceObjective.hidden = !active;
    if (!active) return;

    const nextGate = String.fromCharCode(65 + system.gateSequenceStep);
    const openIndex = system.gates.findIndex((gate) => gate.open);
    const message = openIndex >= 0
      ? `GATE SEQUENCE ${system.gateSequenceStep}/${system.gates.length} · ${String.fromCharCode(65 + openIndex)} OPEN · CLOSE TO ADVANCE`
      : system.gateSequenceStep === system.gates.length
        ? `GATE SEQUENCE COMPLETE · ALL CLOSED · CENTER NEXT`
        : `GATE SEQUENCE ${system.gateSequenceStep}/${system.gates.length} · ${nextGate} NEXT`;
    gateSequenceObjective.textContent = message;
    gateSequenceObjective.dataset.sequenceState = openIndex >= 0
      ? "active"
      : system.gateSequenceStep === system.gates.length ? "complete" : "waiting";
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
    const compactHud = systemHud.clientWidth <= 520;
    const playerDepth = Math.round(
      ((gameState.player.y - gameState.player.radius) / (height - gameState.player.radius * 2)) * 100
    );
    const depthLabel = playerDepth < 33 ? "NEAR SURFACE" : playerDepth > 66 ? "DEEP WATER" : "MIDWATER";
    setHudText(hudPlayerDepth, `${playerDepth}%`);
    setHudText(hudPlayerDepthLabel, `PLAYER · ${depthLabel}`);

    systemHud.dataset.vesselCount = String(system.vessels.length);
    for (let index = 0; index < hudVesselLevels.length; index += 1) {
      const active = index < system.vessels.length;
      const vesselCard = hudVesselLevels[index].closest(".hud-item");
      if (vesselCard.hidden === active) vesselCard.hidden = !active;
      if (hudGateStates[index].hidden === active) hudGateStates[index].hidden = !active;
      if (!active) continue;
      const vessel = system.vessels[index];
      setHudText(hudVesselLevels[index], `${Math.floor(vessel.waterLevel)}% / ${vessel.targetWaterLevel}%`);
      hudVesselLevels[index].dataset.targetState = isWithinTargetRange(index) ? "matched" : "seeking";
      setHudText(hudVesselFlows[index], `DRIP ${system.siphons[index].flow}%`);
      const gateState = getGateStatus(index);
      if (hudGateStates[index].dataset.gateState !== gateState) hudGateStates[index].dataset.gateState = gateState;
      const displayedGateState = compactHud && gateState === "locked" ? "LOCK" : gateState.toUpperCase();
      setHudText(hudGateStates[index], `${String.fromCharCode(65 + index)} · ${displayedGateState}`);
    }

    const centerState = system.centerGate.open
      ? "open"
      : isCenterGateReady()
        ? "ready"
        : "unavailable";
    if (hudCenterGate.dataset.gateState !== centerState) hudCenterGate.dataset.gateState = centerState;
    const displayedCenterState = compactHud
      ? centerState === "unavailable" ? "LOCK" : centerState.toUpperCase()
      : centerState.toUpperCase();
    setHudText(hudCenterGate, `${compactHud ? "CTR" : "CENTER"} · ${displayedCenterState}`);
    hudCenterGate.title = `CENTER · ${centerState.toUpperCase()}`;

    const pressureState = getPressureState(system.pressure);
    if (hudPressure.dataset.pressureState !== pressureState) hudPressure.dataset.pressureState = pressureState;
    setHudText(hudPressureValue, `${Math.round(system.pressure)} kPa`);
    setHudText(hudPressureState, pressureState.toUpperCase());
    updateEddyObjective();
    updateGateSequenceObjective();
  }

  function updateEddyObjective() {
    const active = gameState.currentLevel === 2;
    eddyObjective.hidden = !active;
    if (!active) return;

    const eddies = getMoonEddyStates();
    const tunedCount = system.eddyTuned.filter(Boolean).length;
    const statuses = system.vessels.map((_, index) => {
      const name = String.fromCharCode(65 + index);
      if (system.eddyTuned[index]) return `${name} DONE`;
      if (eddies[index].influence >= eddyTuningThreshold) {
        return `${name} ${index === system.selectedSiphon ? "ADJUST NOW" : "PASSING"}`;
      }
      return `${name} WAIT`;
    });
    const objective = `EDDY TUNING ${tunedCount}/${system.vessels.length} · ${statuses.join(" · ")}`;
    setHudText(eddyObjective, objective);
    eddyObjective.dataset.eddyState = tunedCount === system.vessels.length
      ? "complete"
      : eddies[system.selectedSiphon].influence >= eddyTuningThreshold
        ? "active"
        : "waiting";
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
      message = gameState.currentLevel === 2
        ? `SAFE · Pressure settles when gates close. Redline ${zones.criticalMin} kPa.`
        : `SAFE · Maximum safe pressure ${zones.safeMax} kPa. Redline ${zones.criticalMin} kPa.`;
    }

    if (pressureFeedback.dataset.pressureState !== pressureState) {
      pressureFeedback.dataset.pressureState = pressureState;
      pressureFeedback.textContent = message;
      if (pressureState === "warning") playSound("warning");
    }
  }

  function updateSoundButton() {
    if (!AudioContextConstructor) {
      soundEnabled = false;
      soundToggle.disabled = true;
      soundToggle.textContent = "Sound unavailable";
      soundToggle.setAttribute("aria-pressed", "false");
      soundToggle.setAttribute("aria-label", "Sound effects unavailable");
      soundToggle.title = "Visual game feedback remains available.";
      return;
    }

    soundToggle.disabled = false;
    soundToggle.textContent = `Sound: ${soundEnabled ? "On" : "Off"}`;
    soundToggle.setAttribute("aria-pressed", String(soundEnabled));
    soundToggle.setAttribute("aria-label", `${soundEnabled ? "Disable" : "Enable"} sound effects`);
    soundToggle.title = "Sound is optional; all game feedback remains visible.";
  }

  function setSoundUnavailable() {
    soundEnabled = false;
    soundToggle.disabled = true;
    soundToggle.textContent = "Sound unavailable";
    soundToggle.setAttribute("aria-pressed", "false");
    soundToggle.setAttribute("aria-label", "Sound effects unavailable");
    soundToggle.title = "The browser could not start audio. Visual game feedback remains available.";
  }

  function playSound(kind) {
    if (!soundEnabled || !audioContext || audioContext.state !== "running") return;

    const notes = {
      start: [392, 523],
      enable: [523],
      gateOpen: [349, 494],
      gateClose: [294],
      warning: [440, 370],
      critical: [220, 165, 220],
      win: [523, 659, 784]
    }[kind];
    if (!notes) return;

    notes.forEach((frequency, index) => {
      const start = audioContext.currentTime + index * 0.09;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.035, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.14);
    });
  }

  function prepareAudio(cue) {
    if (!soundEnabled || !AudioContextConstructor) return;
    if (!audioContext) {
      try {
        audioContext = new AudioContextConstructor();
      } catch {
        setSoundUnavailable();
        return;
      }
    }

    if (audioContext.state === "running") {
      playSound(cue);
      return;
    }
    audioContext.resume()
      .then(() => playSound(cue))
      .catch(() => setSoundUnavailable());
  }

  function toggleSound() {
    if (!AudioContextConstructor) {
      setSoundUnavailable();
      return;
    }
    soundEnabled = !soundEnabled;
    updateSoundButton();
    if (soundEnabled) prepareAudio("enable");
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
      if (gameState.currentLevel === 2) {
        const eddy = getMoonEddyStates()[system.selectedSiphon];
        if (eddy && eddy.influence >= eddyTuningThreshold) {
          system.eddyTuned[system.selectedSiphon] = true;
        }
      }
      updateTutorialProgress();
    }
    system.selectedControl = { type: "flow", index: system.selectedSiphon };
    updateControlUi();
  }

  function toggleGate(index) {
    const gate = system.gates[index];
    if (gameState.currentLevel === 2 && !gate.open && index !== system.gateSequenceStep) {
      selectControl("gate", index);
      controlStatus.textContent = `Gate ${String.fromCharCode(65 + system.gateSequenceStep)} must be opened next.`;
      return;
    }
    if (!gate.open && !isWithinTargetRange(index)) {
      selectControl("gate", index);
      return;
    }
    if (gameState.currentLevel === 2 && gate.open && system.gateOpenDuration < 1.5) {
      selectControl("gate", index);
      const secondsLeft = Math.ceil(1.5 - system.gateOpenDuration);
      controlStatus.textContent = `Hold Gate ${String.fromCharCode(65 + index)} open for ${secondsLeft} more second${secondsLeft === 1 ? "" : "s"}.`;
      return;
    }
    gate.open = !gate.open;
    playSound(gate.open ? "gateOpen" : "gateClose");
    if (gameState.currentLevel === 2) {
      if (gate.open) {
        system.gateOpenDuration = 0;
      } else {
        system.gateSequenceStep += 1;
        system.gateOpenDuration = 0;
      }
    }
    selectControl("gate", index);
  }

  function isCenterGateReady() {
    const vesselsReady = system.vessels.every((_, index) => isWithinTargetRange(index));
    const eddiesTuned = gameState.currentLevel !== 2
      || (system.eddyTuned.length === system.vessels.length && system.eddyTuned.every(Boolean));
    const gatesComplete = gameState.currentLevel !== 2
      || (system.gateSequenceStep === system.gates.length && system.gates.every((gate) => !gate.open));
    return vesselsReady && eddiesTuned && gatesComplete;
  }

  function getCenterGateRequirementMessage() {
    if (gameState.currentLevel === 2 && system.gateSequenceStep < system.gates.length) {
      const nextGate = String.fromCharCode(65 + system.gateSequenceStep);
      return system.gates[system.gateSequenceStep].open
        ? `close Gate ${nextGate} after a 1.5-second pressure pulse, then continue the sequence`
        : `open and close Gate ${nextGate} next; only one side gate at a time`;
    }
    const vesselsReady = system.vessels.every((_, index) => isWithinTargetRange(index));
    if (!vesselsReady) return `match all ${system.vessels.length} vessel target ranges to open`;
    if (gameState.currentLevel === 2) {
      const tunedCount = system.eddyTuned.filter(Boolean).length;
      return `adjust each siphon during its active eddy (${tunedCount}/${system.vessels.length} tuned) to open`;
    }
    return "match all vessel target ranges to open";
  }

  function toggleCenterGate() {
    if (!system.centerGate.open && !isCenterGateReady()) {
      system.selectedControl = { type: "centerGate", index: 0 };
      updateControlUi();
      controlStatus.textContent = getCenterGateRequirementMessage();
      return;
    }

    system.centerGate.open = !system.centerGate.open;
    playSound(system.centerGate.open ? "gateOpen" : "gateClose");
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

  function getMoonEddyStates(layout = getSchematicLayout()) {
    if (gameState.currentLevel !== 2 || system.eddies.length === 0) return [];

    const period = levelSettings[2].eddyPeriod;
    return system.eddies.map((eddy, index) => {
      const path = layout.channelPaths[index];
      const vessel = layout.vesselNodes[index];
      const cyclePosition = (gameState.elapsed / period + eddy.phaseOffset) % 1;
      const progress = cyclePosition < 0.5 ? cyclePosition * 2 : (1 - cyclePosition) * 2;
      const movingTowardVessel = cyclePosition >= 0.5;
      const x = path.start.x + (path.end.x - path.start.x) * progress;
      const y = path.start.y + (path.end.y - path.start.y) * progress;
      const distanceToVessel = Math.hypot(x - vessel.x, y - vessel.y);

      return {
        index,
        x,
        y,
        progress,
        movingTowardVessel,
        direction: movingTowardVessel ? 1 : -1,
        influence: Math.max(0, 1 - distanceToVessel / 120)
      };
    });
  }

  function updateSystemState(delta) {
    const targetStates = system.vessels.map((_, index) => isWithinTargetRange(index));
    const levelStates = system.vessels.map((vessel) => Math.floor(vessel.waterLevel));
    const moonEddies = gameState.currentLevel === 2 ? getMoonEddyStates() : [];
    for (let index = 0; index < system.vessels.length; index += 1) {
      const vessel = system.vessels[index];
      if (gameState.running) {
        const flowDelta = getEffectiveFlow(index) * 0.012 * delta;
        const flowDirection = system.gates[index].open ? -1 : 1;
        const eddy = moonEddies[index];
        const eddyDelta = eddy ? eddy.direction * eddy.influence * 0.85 * delta : 0;
        const maximumLevel = system.gates[index].open ? 100 : vessel.targetWaterLevel;
        vessel.waterLevel = Math.max(
          0,
          Math.min(maximumLevel, vessel.waterLevel + flowDirection * flowDelta + eddyDelta)
        );
      }
    }
    if (gameState.currentLevel === 2 && system.gates.some((gate) => gate.open)) {
      system.gateOpenDuration += delta;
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
    const clepsydraPressure = system.clepsydraFlow * 0.3;
    if (gameState.currentLevel === 2) {
      const openGateCount = system.gates.filter((gate) => gate.open).length;
      const openGateFlow = system.gates.reduce(
        (total, gate, index) => total + (gate.open ? system.siphons[index].flow : 0),
        0
      );
      const eddyPressure = moonEddies.reduce((total, eddy) => total + eddy.influence, 0) * 2.5;
      const pressureTarget = Math.max(0, Math.min(
        100,
        22
          + averageLevel * 0.38
          + (netSiphonFlow / system.vessels.length) * 0.18
          + openGateCount * 18
          + openGateFlow * 0.14
          + (system.centerGate.open ? 10 + system.clepsydraFlow * 0.1 : 0)
          + eddyPressure
      ));
      const pressureResponse = Math.min(1, delta * 1.2);
      system.pressure += (pressureTarget - system.pressure) * pressureResponse;
      system.pressure = Math.max(0, Math.min(100, system.pressure));
    } else {
      const flowPressure = (netSiphonFlow / system.vessels.length) * 0.1;
      system.pressure = Math.max(0, Math.min(100, Math.round(averageLevel + flowPressure + clepsydraPressure)));
    }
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

  function updateVisualAnimations(delta) {
    const blend = 1 - Math.exp(-delta * 9);
    system.pressureDisplay += (system.pressure - system.pressureDisplay) * blend;
    const gateTargets = system.gates.map((gate) => Number(gate.open));
    gateTargets.push(Number(system.centerGate.open));
    const gateBlend = 1 - Math.exp(-delta * 13);
    system.gateVisualOpen = gateTargets.map((target, index) => {
      const current = system.gateVisualOpen[index] === undefined ? target : system.gateVisualOpen[index];
      return current + (target - current) * gateBlend;
    });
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
        : `You matched all three targets, pulsed Gates A → B → C in order, and opened Center below the pressure redline.`
      : pressureFailure
        ? `Pressure reached ${system.pressureZones.criticalMin} kPa, the critical redline. Lower the drip rates, close the active gate, and retry the sequence.`
        : `Adjust the siphon flow gently, match all ${system.vessels.length} target bands, then open the center gate.`;
    startButton.textContent = won && level === 1
      ? "Continue to Level 2"
      : won || pressureFailure
        ? `Restart ${levelName}`
        : "Start Level 1";
    overlayHint.textContent = won && level === 1
      ? "Level 2 is unlocked. Continue now, or restart Level 1 using the control below or R."
      : won || pressureFailure
        ? `Use Restart Level ${level} below or press R to play again.`
        : level === 2
          ? "Adjust each siphon during its eddy, match its target, and pulse Gates A → B → C in order. Press R to restart."
          : `Adjust the siphons, match all ${system.vessels.length} targets, then open Center. Press R to restart.`;
    overlay.hidden = false;
  }

  function startLevel(level) {
    if (level === 2 && !gameState.level2Unlocked) return;
    prepareAudio("start");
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
    playSound(reason === "win" ? "win" : "critical");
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
    const targetReached = isWithinTargetRange(index);
    context.save();
    context.lineJoin = "round";
    context.fillStyle = isSelected ? "rgba(25, 95, 92, 0.98)" : "rgba(17, 69, 73, 0.92)";
    context.strokeStyle = isSelected ? "#fff0ab" : targetReached ? "#8be0bf" : "rgba(225, 233, 196, 0.92)";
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
    const wavePhase = gameState.elapsed * 2.2 + index * 1.65;
    const targetTolerance = system.vessels[index].targetTolerance;
    const targetHighY = y + 41 - ((targetLevel + targetTolerance) / 100) * 76;
    const targetLowY = y + 41 - ((targetLevel - targetTolerance) / 100) * 76;
    const waterFill = context.createLinearGradient(0, surfaceY, 0, y + 48);
    waterFill.addColorStop(0, "#88d9c0");
    waterFill.addColorStop(1, "#347f80");
    context.fillStyle = waterFill;
    context.beginPath();
    context.moveTo(x - 40, y + 50);
    context.lineTo(x - 40, surfaceY + Math.sin(wavePhase) * 1.5);
    for (let step = 1; step <= 12; step += 1) {
      const waveX = x - 40 + step * (80 / 12);
      const waveY = surfaceY + Math.sin(wavePhase + step * 0.55) * 1.5;
      context.lineTo(waveX, waveY);
    }
    context.lineTo(x + 40, y + 50);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(220, 255, 222, 0.86)";
    context.lineWidth = 2;
    context.beginPath();
    for (let step = 0; step <= 8; step += 1) {
      const waveX = x - 27 + step * (54 / 8);
      const waveY = surfaceY + Math.sin(wavePhase + step * 0.68) * 1.5;
      if (step === 0) context.moveTo(waveX, waveY);
      else context.lineTo(waveX, waveY);
    }
    context.stroke();
    const ripplePosition = (gameState.elapsed * 0.17 + index * 0.31) % 1;
    const rippleX = x - 18 + ripplePosition * 36;
    context.strokeStyle = "rgba(220, 255, 222, 0.45)";
    context.lineWidth = 1;
    context.beginPath();
    context.ellipse(rippleX, surfaceY + 8, 4 + ripplePosition * 5, 1.4, 0, 0, Math.PI * 2);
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

    const needleAngle = startAngle + sweep * (system.pressureDisplay / 100);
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
    context.fillText(`${pressureBand} · ${Math.round(pressure)} kPa`, x, y + 56);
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
    const leftGateX = (leftVesselX + 34 + basinLeft) / 2;
    const rightGateX = (basinRight + rightVesselX - 34) / 2;
    if (system.vessels.length === 2) {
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
        leftGateX,
        rightGateX,
        centerGateX: basinX,
        centerGateY: vesselY,
        pressureX: basinX,
        pressureY: basinY + 58,
        vesselNodes: [
          { x: leftVesselX, y: vesselY },
          { x: rightVesselX, y: vesselY }
        ],
        sideGates: [
          { x: leftGateX, y: vesselY },
          { x: rightGateX, y: vesselY }
        ]
      };
    }

    const vesselNodes = [
      { x: width * 0.15, y: height * 0.7 },
      { x: width * 0.85, y: height * 0.7 },
      { x: width * 0.5, y: height * 0.24 }
    ];
    const centerGateX = width * 0.5;
    const centerGateY = height * 0.7;
    const channelPaths = [
      { start: { x: vesselNodes[0].x + 34, y: vesselNodes[0].y }, end: { x: centerGateX - 14, y: centerGateY } },
      { start: { x: centerGateX + 14, y: centerGateY }, end: { x: vesselNodes[1].x - 34, y: vesselNodes[1].y } },
      { start: { x: vesselNodes[2].x, y: vesselNodes[2].y + 49 }, end: { x: centerGateX, y: centerGateY - 15 } }
    ];
    return {
      basinX,
      basinY: height * 0.55,
      basinRadiusX: width * 0.2,
      basinRadiusY: height * 0.17,
      vesselY: centerGateY,
      vesselNodes,
      sideGates: channelPaths.map(({ start, end }) => ({
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2
      })),
      channelPaths,
      centerGateX,
      centerGateY,
      pressureX: width * 0.8,
      pressureY: height * 0.34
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

  function drawGate(x, y, index, gate = system.gates[index], label = `GATE ${String.fromCharCode(65 + index)}`, isCenterGate = false) {
    const isSelected = isCenterGate
      ? system.selectedControl.type === "centerGate"
      : system.selectedControl.type === "gate" && system.selectedControl.index === index;
    const state = isCenterGate ? (isCenterGateReady() ? "ready" : "locked") : getGateStatus(index);
    const targetReached = state === "ready" || state === "next" || state === "open" || state === "done";
    const visualIndex = isCenterGate ? system.gates.length : index;
    const openAmount = system.gateVisualOpen[visualIndex];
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
    context.translate(x, y);
    context.rotate(-Math.PI / 3 * openAmount);
    context.moveTo(0, -8);
    context.lineTo(0, 8);
    context.stroke();
    context.restore();

    const displayState = {
      open: "OPEN",
      ready: "READY",
      next: "NEXT",
      done: "DONE",
      wait: "WAIT",
      fill: "FILL",
      locked: "UNAVAILABLE"
    }[state];
    drawSchematicLabel(`${label} ${displayState}`, x, y - 31);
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

  function drawBranchFlowParticles(index, path) {
    const flow = getEffectiveFlow(index);
    if (flow === 0) return;

    const particleCount = Math.ceil(flow / 25);
    for (let particle = 0; particle < particleCount; particle += 1) {
      const progress = (gameState.elapsed * flow * 0.003 + particle / particleCount) % 1;
      const pathProgress = system.gates[index].open ? 1 - progress : progress;
      const x = path.start.x + (path.end.x - path.start.x) * pathProgress;
      const y = path.start.y + (path.end.y - path.start.y) * pathProgress;
      context.fillStyle = index === system.selectedSiphon ? "#fff0ab" : "#b7f4df";
      context.beginPath();
      context.arc(x, y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawThreeVesselCenterFlow(paths) {
    if (system.clepsydraFlow === 0) return;
    const particleCount = Math.max(2, Math.ceil(system.clepsydraFlow / 30));
    for (const path of paths) {
      for (let index = 0; index < particleCount; index += 1) {
        const progress = (gameState.elapsed * system.clepsydraFlow * 0.003 + index / particleCount) % 1;
        const x = path.start.x + (path.end.x - path.start.x) * progress;
        const y = path.start.y + (path.end.y - path.start.y) * progress;
        context.fillStyle = "#fff0ab";
        context.beginPath();
        context.arc(x, y, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawMoonEddy(eddy, path) {
    const color = moonEddyColors[eddy.index];
    context.save();
    context.globalAlpha = 0.3;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.setLineDash([5, 9]);
    context.beginPath();
    context.moveTo(path.start.x, path.start.y);
    context.lineTo(path.end.x, path.end.y);
    context.stroke();
    context.setLineDash([]);

    for (let trail = 3; trail > 0; trail -= 1) {
      const trailProgress = Math.max(0, Math.min(
        1,
        eddy.progress + (eddy.movingTowardVessel ? 1 : -1) * trail * 0.045
      ));
      const trailX = path.start.x + (path.end.x - path.start.x) * trailProgress;
      const trailY = path.start.y + (path.end.y - path.start.y) * trailProgress;
      context.globalAlpha = 0.16 + (4 - trail) * 0.1;
      context.fillStyle = color;
      context.beginPath();
      context.arc(trailX, trailY, 2 + (4 - trail) * 0.7, 0, Math.PI * 2);
      context.fill();
    }

    const radius = 10 + eddy.influence * 4;
    context.globalAlpha = 0.8;
    context.shadowColor = color;
    context.shadowBlur = 15;
    context.fillStyle = "rgba(10, 55, 66, 0.96)";
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(eddy.x, eddy.y, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    context.lineWidth = 2;
    context.lineCap = "round";
    for (let ring = 0; ring < 2; ring += 1) {
      const startAngle = gameState.elapsed * (eddy.direction > 0 ? 2 : -2) + ring * Math.PI;
      context.beginPath();
      context.arc(eddy.x, eddy.y, radius * (0.38 + ring * 0.28), startAngle, startAngle + Math.PI * 1.35);
      context.stroke();
    }

    context.fillStyle = "#f4fbef";
    context.beginPath();
    context.arc(eddy.x, eddy.y, 2.7, 0, Math.PI * 2);
    context.fill();

    const travelAngle = Math.atan2(path.end.y - path.start.y, path.end.x - path.start.x)
      + (eddy.movingTowardVessel ? Math.PI : 0);
    context.translate(eddy.x, eddy.y);
    context.rotate(travelAngle);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(radius + 8, 0);
    context.lineTo(radius - 1, -4.5);
    context.lineTo(radius - 1, 4.5);
    context.closePath();
    context.fill();
    context.restore();

    const labelPositions = [
      { x: width * 0.33, y: height * 0.77 },
      { x: width * 0.67, y: height * 0.77 },
      { x: width * 0.59, y: height * 0.5 }
    ];
    const label = `MOON EDDY ${String.fromCharCode(65 + eddy.index)} · ${eddy.direction > 0 ? "PUSH" : "PULL"}`;
    drawSchematicLabel(label, labelPositions[eddy.index].x, labelPositions[eddy.index].y);
  }

  function drawEddyActiveMarker(eddy, vessel) {
    const color = moonEddyColors[eddy.index];
    context.save();
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.globalAlpha = 0.9;
    context.setLineDash([5, 4]);
    context.shadowColor = color;
    context.shadowBlur = 10;
    context.beginPath();
    context.arc(vessel.x, vessel.y + 4, 53, 0, Math.PI * 2);
    context.stroke();
    context.restore();

    drawSchematicLabel(
      `EDDY ${String.fromCharCode(65 + eddy.index)} ACTIVE · ADJUST`,
      vessel.x,
      vessel.y - 64
    );
  }

  function drawThreeVesselSchematic(layout) {
    context.save();
    context.fillStyle = "rgba(12, 72, 76, 0.35)";
    context.strokeStyle = "rgba(220, 237, 196, 0.82)";
    context.lineWidth = 4;
    context.beginPath();
    context.ellipse(layout.basinX, layout.basinY, layout.basinRadiusX, layout.basinRadiusY, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.strokeStyle = "rgba(182, 232, 205, 0.52)";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(layout.basinX, layout.basinY + 10, layout.basinRadiusX - 12, layout.basinRadiusY - 13, 0, 0.16, Math.PI - 0.16);
    context.stroke();

    for (const path of layout.channelPaths) {
      context.lineCap = "round";
      context.strokeStyle = "#e1c995";
      context.lineWidth = 19;
      context.beginPath();
      context.moveTo(path.start.x, path.start.y);
      context.lineTo(path.end.x, path.end.y);
      context.stroke();
      context.strokeStyle = "rgba(23, 86, 91, 0.96)";
      context.lineWidth = 11;
      context.beginPath();
      context.moveTo(path.start.x, path.start.y);
      context.lineTo(path.end.x, path.end.y);
      context.stroke();
    }
    context.restore();

    layout.channelPaths.forEach((path, index) => drawBranchFlowParticles(index, path));
    drawThreeVesselCenterFlow(layout.channelPaths);
    const moonEddies = getMoonEddyStates(layout);
    moonEddies.forEach((eddy) => drawMoonEddy(eddy, layout.channelPaths[eddy.index]));
    drawSchematicLabel(`MOON TIDE · ${levelSettings[2].eddyPeriod}s LOOP`, width * 0.8, height * 0.09);
    drawSchematicLabel("CLEPSYDRA BASIN", width * 0.74, layout.basinY + 3);
    layout.vesselNodes.forEach((node, index) => {
      drawVessel(node.x, node.y, `SIPHON ${String.fromCharCode(65 + index)}`, index);
    });
    moonEddies.forEach((eddy) => {
      if (!system.eddyTuned[eddy.index] && eddy.influence >= eddyTuningThreshold) {
        drawEddyActiveMarker(eddy, layout.vesselNodes[eddy.index]);
      }
    });
    layout.sideGates.forEach((gate, index) => {
      drawGate(gate.x, gate.y, index);
    });
    drawGate(layout.centerGateX, layout.centerGateY, system.gates.length, system.centerGate, "CENTER GATE", true);
    drawPressureGauge(layout.pressureX, layout.pressureY, system.pressure, system.clepsydraFlow);
  }

  function drawSystemSchematic() {
    const layout = getSchematicLayout();
    if (system.vessels.length > 2) {
      drawThreeVesselSchematic(layout);
      return;
    }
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
    } = layout;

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

    drawGate(centerGateX, vesselY, 2, system.centerGate, "CENTER GATE", true);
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
    for (let index = 0; index < layout.sideGates.length; index += 1) {
      const gate = layout.sideGates[index];
      if (Math.abs(point.x - gate.x) <= 25 && Math.abs(point.y - gate.y) <= 38) {
        return { type: "gate", index };
      }
    }

    if (Math.abs(point.x - layout.centerGateX) <= 23 && Math.abs(point.y - layout.centerGateY) <= 24) {
      return { type: "centerGate", index: 0 };
    }

    for (let index = 0; index < layout.vesselNodes.length; index += 1) {
      const vessel = layout.vesselNodes[index];
      if (Math.abs(point.x - vessel.x) <= 43 && Math.abs(point.y - vessel.y) <= 57) {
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
    updateVisualAnimations(delta);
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
  soundToggle.addEventListener("click", toggleSound);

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
      if (["1", "2", "3"].includes(key) && Number(key) <= system.vessels.length) {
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
      if (key === "g") {
        event.preventDefault();
        toggleGate(system.selectedSiphon);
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
  updateSoundButton();
  updateLevelUi();
  updateControlUi();

  updateTutorialProgress();
  draw();
  requestAnimationFrame(frame);
})();
