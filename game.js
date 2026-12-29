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

  const bubbles = Array.from({ length: 34 }, (_, index) => ({
    x: (index * 173 + 45) % width,
    y: (index * 97 + 30) % height,
    radius: 1 + (index % 4),
    speed: 8 + (index % 5) * 4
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

  function drawBackground() {
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "#0b4960");
    gradient.addColorStop(0.55, "#0a3b52");
    gradient.addColorStop(1, "#082b42");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalAlpha = 0.09;
    for (let index = 0; index < 5; index += 1) {
      const x = ((index * 245 + elapsed * (8 + index * 2)) % (width + 200)) - 100;
      context.fillStyle = "#8ee5cf";
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + 36, 0);
      context.lineTo(x + 220, height);
      context.lineTo(x + 120, height);
      context.closePath();
      context.fill();
    }
    context.restore();

    for (const bubble of bubbles) {
      const y = (bubble.y - elapsed * bubble.speed) % height;
      context.beginPath();
      context.arc(bubble.x, y < 0 ? y + height : y, bubble.radius, 0, Math.PI * 2);
      context.strokeStyle = "rgba(185, 238, 224, 0.24)";
      context.lineWidth = 1;
      context.stroke();
    }

    context.fillStyle = "#082a37";
    context.beginPath();
    context.moveTo(0, height - 18);
    for (let x = 0; x <= width; x += 32) {
      context.lineTo(x, height - 24 - Math.sin(x * 0.017) * 13);
    }
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.fill();

    for (let index = 0; index < 11; index += 1) {
      const x = index * 95 + 22;
      const sway = Math.sin(elapsed * 1.3 + index) * 5;
      context.strokeStyle = index % 2 ? "#247d71" : "#32907c";
      context.lineWidth = 4;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(x, height - 25);
      context.quadraticCurveTo(x + sway - 9, height - 52, x + sway, height - 73 - (index % 3) * 9);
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
