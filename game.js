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
  const pearlCount = document.getElementById("pearl-count");
  const livesCount = document.getElementById("lives-count");
  const timeCount = document.getElementById("time-count");

  const width = canvas.width;
  const height = canvas.height;
  const keys = new Set();
  const player = { x: 100, y: 270, radius: 17, speed: 245, invulnerable: 0 };
  const pearls = [];
  const jellyfish = [];
  let collected = 0;
  let lives = 3;
  let timeLeft = 60;
  let running = false;
  let lastFrame = 0;
  let elapsed = 0;

  const bubbles = Array.from({ length: 24 }, (_, index) => ({
    x: (index * 173 + 45) % width,
    y: (index * 97 + 30) % height,
    radius: 1 + (index % 4),
    phase: index * 0.7
  }));

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function placePearls() {
    pearls.length = 0;
    for (let index = 0; index < 8; index += 1) {
      pearls.push({
        x: randomBetween(70, width - 70),
        y: randomBetween(80, height - 55),
        phase: randomBetween(0, Math.PI * 2),
        collected: false
      });
    }
  }

  function placeJellyfish() {
    jellyfish.length = 0;
    for (let index = 0; index < 4; index += 1) {
      jellyfish.push({
        x: randomBetween(180, width - 60),
        y: randomBetween(85, height - 95),
        phase: randomBetween(0, Math.PI * 2),
        speed: randomBetween(35, 65),
        direction: Math.random() < 0.5 ? -1 : 1,
        radius: randomBetween(17, 24)
      });
    }
  }

  function resetGame() {
    collected = 0;
    lives = 3;
    timeLeft = 60;
    elapsed = 0;
    player.x = 100;
    player.y = height / 2;
    player.invulnerable = 0;
    placePearls();
    placeJellyfish();
    updateStats();
  }

  function updateStats() {
    pearlCount.textContent = `${collected} / 8`;
    livesCount.textContent = String(lives);
    timeCount.textContent = String(Math.ceil(timeLeft));
  }

  function showOverlay(kind) {
    const won = kind === "win";
    overlayIcon.textContent = won ? "✧" : "↻";
    overlayEyebrow.textContent = won ? "A BRIGHT HAUL" : "THE TIDE HAS TURNED";
    overlayTitle.textContent = won ? "Pearls recovered!" : "Dive in again?";
    overlayCopy.textContent = won
      ? "The tidepool is sparkling thanks to you. What a lovely little haul."
      : "The sea has more treasures waiting. Take another swim and try again.";
    startButton.innerHTML = `${won ? "Play again" : "Try again"} <span aria-hidden="true">→</span>`;
    overlay.hidden = false;
  }

  function startGame() {
    resetGame();
    overlay.hidden = true;
    running = true;
    lastFrame = performance.now();
  }

  function endGame(won) {
    running = false;
    showOverlay(won ? "win" : "lose");
  }

  function update(delta) {
    elapsed += delta;
    timeLeft = Math.max(0, timeLeft - delta);
    player.invulnerable = Math.max(0, player.invulnerable - delta);

    let moveX = 0;
    let moveY = 0;
    if (keys.has("ArrowLeft") || keys.has("a")) moveX -= 1;
    if (keys.has("ArrowRight") || keys.has("d")) moveX += 1;
    if (keys.has("ArrowUp") || keys.has("w")) moveY -= 1;
    if (keys.has("ArrowDown") || keys.has("s")) moveY += 1;
    const magnitude = Math.hypot(moveX, moveY) || 1;

    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x + (moveX / magnitude) * player.speed * delta));
    player.y = Math.max(player.radius, Math.min(height - player.radius, player.y + (moveY / magnitude) * player.speed * delta));

    for (const pearl of pearls) {
      if (!pearl.collected && Math.hypot(player.x - pearl.x, player.y - pearl.y) < player.radius + 13) {
        pearl.collected = true;
        collected += 1;
      }
    }

    for (const jelly of jellyfish) {
      jelly.x += jelly.direction * jelly.speed * delta;
      jelly.y += Math.sin(elapsed * 1.6 + jelly.phase) * 14 * delta;
      if (jelly.x < 35 || jelly.x > width - 35) jelly.direction *= -1;

      if (player.invulnerable === 0 && Math.hypot(player.x - jelly.x, player.y - jelly.y) < player.radius + jelly.radius * 0.7) {
        lives -= 1;
        player.invulnerable = 1.2;
        player.x = Math.max(player.radius, player.x - 26);
        if (lives <= 0) {
          updateStats();
          endGame(false);
          return;
        }
      }
    }

    updateStats();
    if (collected === 8) endGame(true);
    else if (timeLeft <= 0) endGame(false);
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

  function drawVessel(x, y, name) {
    context.save();
    context.lineJoin = "round";
    context.fillStyle = "rgba(17, 69, 73, 0.92)";
    context.strokeStyle = "rgba(225, 233, 196, 0.92)";
    context.lineWidth = 3;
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
    context.stroke();

    context.strokeStyle = "rgba(210, 243, 206, 0.8)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 25, y + 12);
    context.quadraticCurveTo(x, y + 6, x + 25, y + 12);
    context.stroke();

    context.strokeStyle = "#e1c995";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x - 23, y - 45);
    context.lineTo(x + 23, y - 45);
    context.stroke();
    context.restore();

    drawSchematicLabel(name, x, y - 69);
  }

  function drawPressureGauge(x, y) {
    context.save();
    context.fillStyle = "rgba(8, 43, 52, 0.96)";
    context.strokeStyle = "#e8d5a5";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y, 42, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.fillStyle = "#e4edcf";
    context.beginPath();
    context.arc(x, y, 31, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#376d6c";
    context.lineWidth = 2;
    for (let index = 0; index <= 8; index += 1) {
      const angle = Math.PI * (0.78 + index * 0.18);
      const innerRadius = index % 2 === 0 ? 23 : 26;
      context.beginPath();
      context.moveTo(x + Math.cos(angle) * innerRadius, y + Math.sin(angle) * innerRadius);
      context.lineTo(x + Math.cos(angle) * 29, y + Math.sin(angle) * 29);
      context.stroke();
    }

    const needleAngle = Math.PI * 1.17;
    context.strokeStyle = "#cb6e50";
    context.lineWidth = 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(needleAngle) * 22, y + Math.sin(needleAngle) * 22);
    context.stroke();
    context.fillStyle = "#cb6e50";
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();

    drawSchematicLabel("PRESSURE", x, y - 58);
    context.save();
    context.font = "500 9px 'DM Mono', monospace";
    context.textAlign = "center";
    context.fillStyle = "#e4edcf";
    context.fillText("kPa", x, y + 57);
    context.restore();
  }

  function drawSystemSchematic() {
    const basinX = width * 0.5;
    const basinY = height * 0.65;
    const basinRadiusX = width * 0.205;
    const basinRadiusY = height * 0.22;
    const vesselY = height * 0.66;
    const leftVesselX = width * 0.17;
    const rightVesselX = width * 0.83;
    const basinLeft = basinX - basinRadiusX + 8;
    const basinRight = basinX + basinRadiusX - 8;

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
    context.moveTo(basinRight, vesselY);
    context.lineTo(rightVesselX - 34, vesselY);
    context.stroke();
    context.strokeStyle = "rgba(23, 86, 91, 0.96)";
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(leftVesselX + 34, vesselY);
    context.lineTo(basinLeft, vesselY);
    context.moveTo(basinRight, vesselY);
    context.lineTo(rightVesselX - 34, vesselY);
    context.stroke();
    context.restore();

    drawSchematicLabel("MAIN WATER BASIN", basinX, basinY - basinRadiusY + 21);
    drawVessel(leftVesselX, vesselY, "VESSEL A");
    drawVessel(rightVesselX, vesselY, "VESSEL B");
    drawPressureGauge(basinX, basinY + 8);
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
      const x = ((index * 245 + elapsed * (8 + index * 2)) % (width + 200)) - 100;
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
      const y = glint.y + Math.sin(elapsed * 1.5 + glint.phase) * 2;
      context.strokeStyle = "rgba(226, 249, 218, 0.28)";
      context.lineWidth = 1.3;
      context.beginPath();
      context.ellipse(glint.x, y, glint.radius * 2.2, glint.radius * 0.55, -0.2, 0, Math.PI * 2);
      context.stroke();
    }

    for (let index = 0; index < 10; index += 1) {
      const x = index * 104 + 24;
      const sway = Math.sin(elapsed * 1.3 + index) * 5;
      context.strokeStyle = index % 2 ? "#247d71" : "#32907c";
      context.lineWidth = 4;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(x, height - 12);
      context.quadraticCurveTo(x + sway - 9, height - 39, x + sway, height - 60 - (index % 3) * 8);
      context.stroke();
    }
  }

  function drawPearl(pearl) {
    if (pearl.collected) return;
    const bob = Math.sin(elapsed * 2.4 + pearl.phase) * 4;
    const x = pearl.x;
    const y = pearl.y + bob;
    context.save();
    context.shadowColor = "rgba(151, 248, 229, 0.75)";
    context.shadowBlur = 17;
    context.fillStyle = "#d9fff3";
    context.beginPath();
    context.arc(x, y, 7, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = "#9cebd4";
    context.beginPath();
    context.arc(x - 2, y - 2, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawJellyfish(jelly) {
    const bob = Math.sin(elapsed * 2 + jelly.phase) * 5;
    const y = jelly.y + bob;
    context.save();
    context.shadowColor = "rgba(255, 158, 211, 0.35)";
    context.shadowBlur = 14;
    context.fillStyle = "#d689bc";
    context.beginPath();
    context.arc(jelly.x, y, jelly.radius, Math.PI, 0);
    context.quadraticCurveTo(jelly.x + jelly.radius, y + 16, jelly.x + jelly.radius * 0.58, y + 10);
    context.quadraticCurveTo(jelly.x + jelly.radius * 0.2, y + 19, jelly.x, y + 10);
    context.quadraticCurveTo(jelly.x - jelly.radius * 0.4, y + 18, jelly.x - jelly.radius, y + 10);
    context.quadraticCurveTo(jelly.x - jelly.radius * 0.85, y + 4, jelly.x - jelly.radius, y);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(255, 204, 230, 0.65)";
    context.lineWidth = 2;
    for (let tentacle = -1; tentacle <= 1; tentacle += 1) {
      context.beginPath();
      context.moveTo(jelly.x + tentacle * 8, y + 10);
      context.quadraticCurveTo(jelly.x + tentacle * 10 + Math.sin(elapsed * 3 + tentacle) * 4, y + 22, jelly.x + tentacle * 7, y + 30);
      context.stroke();
    }
    context.fillStyle = "#482f53";
    context.beginPath();
    context.arc(jelly.x - 6, y - 1, 1.5, 0, Math.PI * 2);
    context.arc(jelly.x + 6, y - 1, 1.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawPlayer() {
    context.save();
    if (player.invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0) context.globalAlpha = 0.45;

    const tailWag = Math.sin(elapsed * 12) * 3;
    context.fillStyle = "#f3a45e";
    context.beginPath();
    context.moveTo(player.x - 11, player.y);
    context.lineTo(player.x - 25, player.y - 10 + tailWag);
    context.lineTo(player.x - 23, player.y + 10 + tailWag);
    context.closePath();
    context.fill();

    context.fillStyle = "#ffc17a";
    context.beginPath();
    context.ellipse(player.x, player.y, 19, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ffe0a2";
    context.beginPath();
    context.ellipse(player.x + 4, player.y - 5, 9, 4, -0.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#143b4a";
    context.beginPath();
    context.arc(player.x + 11, player.y - 2, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function draw() {
    drawBackground();
    for (const pearl of pearls) drawPearl(pearl);
    for (const jelly of jellyfish) drawJellyfish(jelly);
    drawPlayer();
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - lastFrame) / 1000, 0.05);
    lastFrame = timestamp;
    if (running) update(delta);
    draw();
    requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(key)) event.preventDefault();
    keys.add(key);
  });

  document.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  });

  window.addEventListener("blur", () => keys.clear());
  startButton.addEventListener("click", startGame);

  placePearls();
  placeJellyfish();
  draw();
  requestAnimationFrame(frame);
})();
