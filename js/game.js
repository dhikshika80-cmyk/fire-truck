/**
 * Fire Truck Run — 2D HTML5 Canvas Cartoon Racing Game
 */
(function () {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Logical coordinate system (scales smoothly with CSS + HiDPI)
  const W = 900;
  const H = 600;
  function configureCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  configureCanvasResolution();
  window.addEventListener("resize", configureCanvasResolution);

  // Dynamic road geometry (narrower streets on Level 2+)
  let ROAD_X = 210;
  let ROAD_W = 480;
  const LANE_COUNT = 4;
  let LANE_W = ROAD_W / LANE_COUNT;
  const SIDEWALK_W = 44;

  function applyLevelRoadLayout() {
    if (currentLevel >= 2) {
      ROAD_X = 250;
      ROAD_W = 400; // Narrower 4-lane city street (100px per lane)
    } else {
      ROAD_X = 210;
      ROAD_W = 480; // Wide starter street (120px per lane)
    }
    LANE_W = ROAD_W / LANE_COUNT;
    const minX = ROAD_X + player.w / 2 + 10;
    const maxX = ROAD_X + ROAD_W - player.w / 2 - 10;
    player.x = Math.max(minX, Math.min(maxX, player.x));
  }

  // HUD elements
  const hudLevel = document.getElementById("hudLevel");
  const hudScore = document.getElementById("hudScore");
  const hudTimer = document.getElementById("hudTimer");
  const hudFires = document.getElementById("hudFires");
  const hudSpeed = document.getElementById("hudSpeed");
  const hudBoostFill = document.getElementById("hudBoostFill");
  const hudWaterPct = document.getElementById("hudWaterPct");
  const hudLives = document.getElementById("hudLives");
  const btnMute = document.getElementById("btnMute");
  const btnPause = document.getElementById("btnPause");

  // Overlays
  const titleOverlay = document.getElementById("titleOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const gameOverReason = document.getElementById("gameOverReason");
  const completeLevelNum = document.getElementById("completeLevelNum");
  const completeScore = document.getElementById("completeScore");
  const completeTime = document.getElementById("completeTime");
  const completeFires = document.getElementById("completeFires");
  const titleBestScore = document.getElementById("titleBestScore");
  const finalScore = document.getElementById("finalScore");
  const finalFires = document.getElementById("finalFires");
  const finalCollisions = document.getElementById("finalCollisions");
  const finalWater = document.getElementById("finalWater");
  const finalDistance = document.getElementById("finalDistance");
  const finalBest = document.getElementById("finalBest");

  const btnStart = document.getElementById("btnStart");
  const btnResume = document.getElementById("btnResume");
  const btnContinue = document.getElementById("btnContinue");
  const btnRestart = document.getElementById("btnRestart");
  const btnRestartFromPause = document.getElementById("btnRestartFromPause");

  // Touch controls
  const touchLeft = document.getElementById("touchLeft");
  const touchRight = document.getElementById("touchRight");
  const touchBoost = document.getElementById("touchBoost");

  const sfx = new window.SoundFX();

  const STORAGE_KEY = "fire_truck_run_best_v1";
  let bestScore = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10) || 0;
  titleBestScore.textContent = String(bestScore);

  // Input state
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
  };

  // Game state
  let state = "title"; // "title" | "playing" | "paused" | "gameover"
  let selectedStartLevel = 1;
  let currentLevel = 1;
  let firesExtinguished = 0;
  let firesGoal = 5;
  let missionTimeLeft = 60;
  let totalFiresExtinguished = 0;
  let collisionsCount = 0;
  let waterConsumed = 0;
  let score = 0;
  let distance = 0;
  let lives = 3;
  const MAX_LIVES = 3;
  let roadScroll = 0;
  let speed = 260; // px/s
  let targetBaseSpeed = 260;
  // Vehicle physics constants
  const PHYSICS = {
    minSpeed: 130,
    maxSpeed: 620,
    maxBoostSpeed: 740,
    accelRate: 260,      // forward acceleration when holding Up/W
    brakeRate: 380,      // deceleration when holding Down/S
    friction: 140,       // natural rolling drag toward cruise speed
    steerAccel: 1850,    // lateral steering responsiveness
    steerFriction: 11.5, // lateral grip / damping
    maxSteerSpeed: 340,
    boostSteerSpeed: 410,
  };

  let boostEnergy = 100;
  let isBoosting = false;
  let boostSirenCooldown = 0;
  let invulnTimer = 0;
  let shakeTimer = 0;
  let shakeMagnitude = 0;
  let hitFlashTimer = 0;
  let curbCooldown = 0;
  let cleanStreakTimer = 0;
  let scorePopTimer = 0;
  let time = 0;
  let lastFrame = performance.now();

  // Water cannon targeting state
  const WATER_RANGE = 230;
  const WATER_CONE_X = 140;
  let activeWaterTarget = null;
  let isSprayingWater = false;

  // Progressive tutorial state (one mechanic at a time)
  const TUTORIAL_STEPS = [
    { key: "accel", text: "Press ↑ or W to Accelerate", color: "#51cf66" },
    { key: "steer", text: "Press ← / → or A / D to Steer", color: "#ffd43b" },
    { key: "brake", text: "Press ↓ or S to Brake", color: "#ff922b" },
    { key: "spray", text: "Hold SPACE to Spray Water!", color: "#4fc3f7" },
    { key: "done", text: "✓ Great job, Chief! Put out the fires!", color: "#51cf66" },
  ];
  let tutorialStep = 0;
  let tutorialDoneTimer = 0;

  // Player truck
  const player = {
    x: ROAD_X + LANE_W * 1.5,
    y: H - 120,
    w: 56,
    h: 102,
    vx: 0,
    tilt: 0,
  };

  // Entities
  let traffic = [];
  let pickups = [];
  let fireTargets = [];
  let switches = [];
  let particles = [];
  let popups = [];
  let props = [];
  let clouds = [];

  let trafficSpawnTimer = 0.7;
  let pickupSpawnTimer = 1.4;
  let fireSpawnTimer = 2.6;
  let switchSpawnTimer = 5.5;

  // Palette for cartoon city
  const BUILDING_COLORS = ["#ff8787", "#ffd43b", "#74c0fc", "#ffa94d", "#b197fc", "#63e6be", "#ff9ec4"];
  const ROOF_COLORS = ["#c92a2a", "#e67700", "#1864ab", "#d9480f", "#5f3dc4", "#099268", "#c2255c"];
  const CAR_PALETTES = [
    { body: "#ffd43b", roof: "#fff3bf", type: "taxi" },
    { body: "#339af0", roof: "#a5d8ff", type: "sedan" },
    { body: "#51cf66", roof: "#b2f2bb", type: "sedan" },
    { body: "#ff922b", roof: "#ffd8a8", type: "van" },
    { body: "#cc5de8", roof: "#eebefa", type: "sedan" },
    { body: "#20c997", roof: "#96f2d7", type: "van" },
  ];

  // Helper: rounded rectangle path
  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function laneCenter(laneIndex) {
    return ROAD_X + laneIndex * LANE_W + LANE_W / 2;
  }

  function initCityProps() {
    props = [];
    for (let y = -160; y < H + 160; y += 130) {
      props.push(makeCityProp("left", y + Math.random() * 20));
      props.push(makeCityProp("right", y + Math.random() * 20));
    }
    clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({
        x: Math.random() * W,
        y: Math.random() * H,
        scale: 0.7 + Math.random() * 0.7,
        speed: 18 + Math.random() * 24,
      });
    }
  }

  function makeCityProp(side, y) {
    const roll = Math.random();
    if (roll < 0.58) {
      const idx = Math.floor(Math.random() * BUILDING_COLORS.length);
      return {
        kind: "building",
        side,
        y,
        w: 96 + Math.random() * 34,
        h: 76 + Math.random() * 28,
        color: BUILDING_COLORS[idx],
        roof: ROOF_COLORS[idx],
        windows: Math.random() > 0.3 ? 3 : 2,
      };
    } else if (roll < 0.85) {
      return {
        kind: "tree",
        side,
        y,
        r: 22 + Math.random() * 10,
        shade: Math.random() > 0.5 ? "#2f9e44" : "#37b24d",
      };
    } else {
      return {
        kind: "hydrant",
        side,
        y,
      };
    }
  }

  function renderHearts() {
    hudLives.innerHTML = "";
    for (let i = 0; i < MAX_LIVES; i++) {
      const span = document.createElement("span");
      span.textContent = "❤️";
      if (i >= lives) span.className = "heart-lost";
      hudLives.appendChild(span);
    }
    hudLives.setAttribute("aria-label", `${lives} of ${MAX_LIVES} hearts`);
  }

  function updateHUD() {
    if (hudLevel) hudLevel.textContent = String(currentLevel);
    hudScore.textContent = String(Math.floor(score));
    if (hudTimer) {
      hudTimer.textContent = `${Math.ceil(missionTimeLeft)}s`;
      hudTimer.style.color = missionTimeLeft <= 10 ? "#c92a2a" : "#1e2433";
    }
    if (hudFires) hudFires.textContent = `${firesExtinguished}/${firesGoal}`;
    hudSpeed.textContent = String(Math.round(speed * 0.24));
    hudBoostFill.style.width = `${Math.max(0, Math.min(100, boostEnergy))}%`;
    if (hudWaterPct) hudWaterPct.textContent = String(Math.round(Math.max(0, Math.min(100, boostEnergy))));
    renderHearts();
  }

  function resetGame() {
    currentLevel = selectedStartLevel;
    firesExtinguished = 0;
    firesGoal = currentLevel >= 2 ? 7 : 5;
    applyLevelRoadLayout();
    missionTimeLeft = 60;
    totalFiresExtinguished = 0;
    collisionsCount = 0;
    waterConsumed = 0;
    score = 0;
    distance = 0;
    lives = MAX_LIVES;
    speed = 260;
    targetBaseSpeed = 260;
    boostEnergy = 100;
    isBoosting = false;
    invulnTimer = 0;
    shakeTimer = 0;
    traffic = [];
    pickups = [];
    fireTargets = [];
    switches = [];
    particles = [];
    popups = [];
    trafficSpawnTimer = 2.4; // minimal obstacles at start of Level 1
    pickupSpawnTimer = 1.8;
    fireSpawnTimer = 5.5;
    switchSpawnTimer = 6.5;

    player.x = ROAD_X + LANE_W * 1.5;
    player.y = H - 120;
    player.vx = 0;
    player.tilt = 0;
    tutorialStep = 0;
    tutorialDoneTimer = 2.6;

    // Level 1 guided starter fires: straight ahead first, then gentle lane shift
    fireTargets.push({
      kind: "vehicle",
      x: laneCenter(1),
      y: 230,
      r: 36,
      phase: 0,
      hp: 100,
      extinguished: false,
      isStarter: true,
    });
    fireTargets.push({
      kind: "zone",
      x: laneCenter(2),
      y: -140,
      r: 36,
      phase: 1.5,
      hp: 100,
      extinguished: false,
    });

    updateHUD();
  }

  function startGame() {
    sfx.unlock();
    sfx.playStart();
    resetGame();
    state = "playing";
    titleOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    if (levelCompleteOverlay) levelCompleteOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    btnPause.disabled = false;
    btnPause.textContent = "⏸";
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      pauseOverlay.classList.remove("hidden");
      btnPause.textContent = "▶";
    } else if (state === "paused") {
      state = "playing";
      pauseOverlay.classList.add("hidden");
      btnPause.textContent = "⏸";
      lastFrame = performance.now();
    }
  }

  function completeLevel() {
    state = "levelcomplete";
    btnPause.disabled = true;
    sfx.playMissionComplete();
    if (completeLevelNum) completeLevelNum.textContent = String(currentLevel);
    if (completeScore) completeScore.textContent = String(Math.floor(score));
    if (completeTime) completeTime.textContent = `${Math.ceil(missionTimeLeft)}s`;
    if (completeFires) completeFires.textContent = String(totalFiresExtinguished);
    if (levelCompleteOverlay) levelCompleteOverlay.classList.remove("hidden");
  }

  function continueNextLevel() {
    currentLevel += 1;
    firesExtinguished = 0;
    firesGoal += 2;
    missionTimeLeft = Math.min(99, missionTimeLeft + 35);
    // Strict water resource cap in Level 2+
    boostEnergy = currentLevel >= 2 ? 75 : 100;
    traffic = [];
    applyLevelRoadLayout();
    state = "playing";
    btnPause.disabled = false;
    if (levelCompleteOverlay) levelCompleteOverlay.classList.add("hidden");
    lastFrame = performance.now();
    updateHUD();
    if (currentLevel >= 2) {
      addPopup(W / 2, H / 2 - 20, "STRICT WATER CAP! AIM CAREFULLY", "#4fc3f7");
    }
  }

  function endGame(reason = "The truck needs a quick tune-up.") {
    state = "gameover";
    btnPause.disabled = true;
    sfx.playGameOver();
    if (gameOverReason) gameOverReason.textContent = reason;

    const finalScoreInt = Math.floor(score);
    if (finalScoreInt > bestScore) {
      bestScore = finalScoreInt;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
      titleBestScore.textContent = String(bestScore);
    }

    finalScore.textContent = String(finalScoreInt);
    if (finalFires) finalFires.textContent = String(totalFiresExtinguished);
    if (finalCollisions) finalCollisions.textContent = String(collisionsCount);
    if (finalWater) finalWater.textContent = `${Math.round(waterConsumed)}%`;
    finalDistance.textContent = `${Math.floor(distance)} m`;
    finalBest.textContent = String(bestScore);
    gameOverOverlay.classList.remove("hidden");
  }

  function spawnTraffic() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const x = laneCenter(lane);

    // Avoid spawning right on top of another vehicle in the same lane
    for (const v of traffic) {
      if (Math.abs(v.x - x) < 20 && v.y < 140) return;
    }

    const roll = Math.random();
    if (roll < (currentLevel >= 2 ? 0.28 : 0.16)) {
      // Road cone / barrier (more frequent in Level 2+)
      traffic.push({
        kind: "cone",
        x,
        y: -70,
        w: 46,
        h: 34,
        speed: 0,
      });
    } else if (currentLevel >= 2 && (lane === 0 || lane === LANE_COUNT - 1) && roll < 0.48) {
      // Parked vehicles along outer curb lanes in Level 2+
      const palette = CAR_PALETTES[Math.floor(Math.random() * CAR_PALETTES.length)];
      traffic.push({
        kind: "car",
        x,
        y: -120,
        w: 50,
        h: 84,
        speed: 0, // parked!
        body: palette.body,
        roof: palette.roof,
        type: palette.type,
      });
    } else {
      const palette = CAR_PALETTES[Math.floor(Math.random() * CAR_PALETTES.length)];
      const isVan = palette.type === "van";
      traffic.push({
        kind: "car",
        x,
        y: -120,
        w: isVan ? 54 : 50,
        h: isVan ? 96 : 84,
        speed: 75 + Math.random() * 90,
        body: palette.body,
        roof: palette.roof,
        type: palette.type,
      });
    }
  }

  function spawnPickup() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const x = laneCenter(lane);
    const roll = Math.random();
    const kind = roll < 0.65 ? "water" : roll < 0.9 ? "star" : "heart";

    pickups.push({
      kind,
      x,
      y: -50,
      r: 20,
      bob: Math.random() * Math.PI * 2,
    });
  }

  function spawnSwitch() {
    const switchLane1 = Math.floor(Math.random() * LANE_COUNT);
    const switchLane2 = (switchLane1 + 1 + Math.floor(Math.random() * (LANE_COUNT - 1))) % LANE_COUNT;
    const gateLane = Math.floor(Math.random() * LANE_COUNT);
    switches.push({
      x: laneCenter(switchLane1),
      y: -50,
      x2: laneCenter(switchLane2),
      y2: -150,
      gateX: laneCenter(gateLane),
      gateY: -260, // barrier sits ahead on the route
      r: 30,
      step1: false,
      activated: false,
      openProgress: 0,
      phase: Math.random() * Math.PI * 2,
      warnCooldown: 0,
    });
    // Place a guarded fire target directly behind the locked gate
    fireTargets.push({
      kind: "vehicle",
      x: laneCenter(gateLane),
      y: -340,
      r: 34,
      phase: Math.random() * Math.PI * 2,
      hp: 100,
      extinguished: false,
    });
  }

  function spawnFireTarget() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const x = laneCenter(lane);
    const kind = Math.random() < 0.55 ? "vehicle" : "zone";
    fireTargets.push({
      kind,
      x,
      y: -90,
      r: 34,
      phase: Math.random() * Math.PI * 2,
      extinguished: false,
    });
  }

  function findWaterTarget() {
    const range = currentLevel >= 2 ? 200 : WATER_RANGE;
    const coneX = currentLevel >= 2 ? 85 : WATER_CONE_X;
    let best = null;
    let bestDist = Infinity;
    for (const f of fireTargets) {
      if (f.extinguished) continue;
      const dx = f.x - player.x;
      const dy = f.y - player.y;
      const dist = Math.hypot(dx, dy);
      // Only lock on if target is ahead of the truck (forward direction) and within range
      if (dy < 15 && Math.abs(dx) <= coneX && dist <= range) {
        if (dist < bestDist) {
          bestDist = dist;
          best = f;
        }
      }
    }
    return best;
  }

  function addParticles(x, y, count, colors, spread = 120) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * spread;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        r: 4 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
      });
    }
  }

  function awardScore(amount, x, y, label, color = "#ffd43b") {
    score += amount;
    scorePopTimer = 0.25;
    if (hudScore && hudScore.parentElement) {
      hudScore.parentElement.style.transform = "scale(1.12)";
      hudScore.parentElement.style.transition = "transform 0.12s ease";
    }
    if (label) addPopup(x, y, label, color);
  }

  function addPopup(x, y, text, color = "#ffd43b") {
    popups.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  function rectsOverlap(a, b, pad = 6) {
    return (
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 - pad &&
      Math.abs(a.y - b.y) < (a.h + b.h) / 2 - pad
    );
  }

  // ===== Update Loop =====
  function update(dt) {
    time += dt;

    // Gentle scrolling even on title screen so the city feels alive
    const previewScroll = state === "title" ? 130 : 0;
    const activeScroll = state === "playing" ? speed : previewScroll;

    roadScroll = (roadScroll + activeScroll * dt) % 120;

    // Move city props
    for (const p of props) {
      p.y += activeScroll * dt;
      if (p.y > H + 120) {
        Object.assign(p, makeCityProp(p.side, -130));
      }
    }

    // Move clouds
    for (const c of clouds) {
      c.y += (c.speed + activeScroll * 0.12) * dt;
      if (c.y > H + 80) {
        c.y = -80;
        c.x = Math.random() * W;
      }
    }

    if (state !== "playing") {
      sfx.updateEngine(0, false);
      // Idle exhaust on title screen
      if (state === "title" && Math.random() < 0.18) {
        particles.push({
          x: player.x - 14 + Math.random() * 8,
          y: player.y + player.h / 2 + 4,
          vx: (Math.random() - 0.5) * 16,
          vy: 60,
          r: 6 + Math.random() * 4,
          color: "rgba(255,255,255,0.75)",
          life: 0.4,
          maxLife: 0.4,
        });
      }
      updateParticles(dt);
      return;
    }

    // Difficulty ramp
    targetBaseSpeed = Math.min(540, 260 + distance * 0.14);

    // Mission countdown timer (lose if time expires)
    missionTimeLeft = Math.max(0, missionTimeLeft - dt);
    if (missionTimeLeft <= 0) {
      updateHUD();
      endGame("Time expired before all fires were extinguished!");
      return;
    }

    // Lose if water tank is empty and no water pickups are available (mission impossible)
    if (boostEnergy <= 0.5 && !pickups.some((p) => p.kind === "water") && firesExtinguished < firesGoal) {
      updateHUD();
      endGame("Out of water with no refills nearby — mission impossible!");
      return;
    }

    // Water tank system: limited capacity consumed on each deployment
    if (keys.boost && boostEnergy > 0.5) {
      if (!isBoosting && boostSirenCooldown <= 0) {
        sfx.playBoost();
        boostSirenCooldown = 0.65;
      }
      isBoosting = true;
      const drainRate = currentLevel >= 2 ? 28 : 24;
      const used = Math.min(boostEnergy, drainRate * dt);
      boostEnergy = Math.max(0, boostEnergy - used);
      waterConsumed += used;
    } else {
      isBoosting = false;
      if (keys.boost && boostEnergy <= 0.5 && boostSirenCooldown <= 0) {
        addPopup(player.x, player.y - 54, "EMPTY! 💧", "#ff3b30");
        boostSirenCooldown = 0.8;
      }
    }
    if (boostSirenCooldown > 0) boostSirenCooldown -= dt;

    // Progressive tutorial advancement
    if (tutorialStep === 0 && keys.up) tutorialStep = 1;
    else if (tutorialStep === 1 && (keys.left || keys.right)) tutorialStep = 2;
    else if (tutorialStep === 2 && keys.down) tutorialStep = 3;
    else if (tutorialStep === 3 && isSprayingWater) tutorialStep = 4;
    else if (tutorialStep === 4 && tutorialDoneTimer > 0) {
      tutorialDoneTimer -= dt;
      if (tutorialDoneTimer <= 0) tutorialStep = 5;
    }

    // Vehicle physics: acceleration, braking, rolling friction & speed limits
    const levelSpeedBoost = currentLevel >= 2 ? 55 : 0;
    const cruiseSpeed = Math.min(PHYSICS.maxSpeed - 60, 260 + levelSpeedBoost + distance * 0.14);
    const currentMaxSpeed = isBoosting ? PHYSICS.maxBoostSpeed : PHYSICS.maxSpeed;

    if (isBoosting) {
      speed += PHYSICS.accelRate * 1.65 * dt;
    } else if (keys.up) {
      speed += PHYSICS.accelRate * dt;
    } else if (keys.down) {
      speed -= PHYSICS.brakeRate * dt;
    } else {
      // Natural rolling friction pulls speed smoothly toward cruiseSpeed
      if (speed > cruiseSpeed) {
        speed = Math.max(cruiseSpeed, speed - PHYSICS.friction * dt);
      } else if (speed < cruiseSpeed) {
        speed = Math.min(cruiseSpeed, speed + PHYSICS.friction * 0.7 * dt);
      }
    }
    speed = Math.max(PHYSICS.minSpeed, Math.min(currentMaxSpeed, speed));
    sfx.updateEngine(speed / PHYSICS.maxBoostSpeed, true);

    // Subtle vertical response for gas/brake, clamped to playable road screen bounds
    const targetY = H - 120 + (keys.down ? 28 : 0) - (keys.up || isBoosting ? 34 : 0);
    player.y += (targetY - player.y) * Math.min(1, dt * 6);
    const minY = player.h / 2 + 24;
    const maxY = H - player.h / 2 - 18;
    player.y = Math.max(minY, Math.min(maxY, player.y));

    // Steering physics: lateral acceleration, grip friction & road-boundary collision
    const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const maxLat = isBoosting ? PHYSICS.boostSteerSpeed : PHYSICS.maxSteerSpeed;
    if (steerInput !== 0) {
      player.vx += steerInput * PHYSICS.steerAccel * dt;
      player.vx = Math.max(-maxLat, Math.min(maxLat, player.vx));
    } else {
      // Lateral friction brings steering velocity smoothly to zero
      player.vx *= Math.max(0, 1 - PHYSICS.steerFriction * dt);
      if (Math.abs(player.vx) < 2) player.vx = 0;
    }
    player.x += player.vx * dt;

    if (curbCooldown > 0) curbCooldown -= dt;
    if (hitFlashTimer > 0) hitFlashTimer -= dt;

    const minX = ROAD_X + player.w / 2 + 10;
    const maxX = ROAD_X + ROAD_W - player.w / 2 - 10;
    if (player.x < minX) {
      player.x = minX;
      if (player.vx < -40 && curbCooldown <= 0) {
        addParticles(ROAD_X + 6, player.y, 6, ["#ffd43b", "#ffffff", "#ff6b6b"], 90);
        addPopup(ROAD_X + 42, player.y - 40, "CURB!", "#ffd43b");
        shakeTimer = Math.max(shakeTimer, 0.1);
        shakeMagnitude = Math.max(shakeMagnitude, 4);
        curbCooldown = 0.25;
      }
      player.vx = Math.abs(player.vx) * 0.35; // gentle curb bounce-back
    } else if (player.x > maxX) {
      player.x = maxX;
      if (player.vx > 40 && curbCooldown <= 0) {
        addParticles(ROAD_X + ROAD_W - 6, player.y, 6, ["#ffd43b", "#ffffff", "#ff6b6b"], 90);
        addPopup(ROAD_X + ROAD_W - 42, player.y - 40, "CURB!", "#ffd43b");
        shakeTimer = Math.max(shakeTimer, 0.1);
        shakeMagnitude = Math.max(shakeMagnitude, 4);
        curbCooldown = 0.25;
      }
      player.vx = -Math.abs(player.vx) * 0.35; // gentle curb bounce-back
    }
    player.tilt += (steerInput * 0.12 - player.tilt) * Math.min(1, dt * 10);

    // Exhaust particles when boosting or driving fast
    if (Math.random() < (isBoosting ? 0.9 : 0.25)) {
      particles.push({
        x: player.x + (Math.random() < 0.5 ? -16 : 16),
        y: player.y + player.h / 2 + 2,
        vx: (Math.random() - 0.5) * 30,
        vy: 90 + Math.random() * 50,
        r: isBoosting ? 7 + Math.random() * 5 : 4 + Math.random() * 4,
        color: isBoosting ? (Math.random() < 0.5 ? "#ffd43b" : "#ff6b6b") : "rgba(255,255,255,0.7)",
        life: 0.28,
        maxLife: 0.28,
      });
    }

    // Distance & passive score
    const distDelta = (speed * dt) / 28;
    distance += distDelta;
    score += distDelta * (isBoosting ? 1.8 : 1.0);

    // Timers
    if (invulnTimer > 0) invulnTimer -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;
    if (scorePopTimer > 0) {
      scorePopTimer -= dt;
      if (scorePopTimer <= 0 && hudScore && hudScore.parentElement) {
        hudScore.parentElement.style.transform = "scale(1)";
      }
    }

    // Avoiding collisions bonus (every 5 seconds of clean driving)
    cleanStreakTimer += dt;
    if (cleanStreakTimer >= 5.0) {
      cleanStreakTimer = 0;
      awardScore(100, player.x, player.y - 68, "CLEAN! +100", "#51cf66");
    }

    // Spawn traffic (minimal obstacles during Level 1 starter segment, denser in Level 2+)
    trafficSpawnTimer -= dt;
    if (trafficSpawnTimer <= 0) {
      spawnTraffic();
      if (currentLevel === 1 && distance < 180) {
        trafficSpawnTimer = 2.2 + Math.random() * 0.8;
      } else if (currentLevel >= 2) {
        trafficSpawnTimer = 0.72 + Math.random() * 0.42;
      } else {
        const difficultyFactor = Math.min(0.65, distance / 1800);
        trafficSpawnTimer = 1.05 - difficultyFactor + Math.random() * 0.45;
      }
    }

    // Spawn pickups
    pickupSpawnTimer -= dt;
    if (pickupSpawnTimer <= 0) {
      spawnPickup();
      pickupSpawnTimer = 1.6 + Math.random() * 1.1;
    }

    // Spawn interactive environmental switches
    switchSpawnTimer -= dt;
    if (switchSpawnTimer <= 0) {
      spawnSwitch();
      switchSpawnTimer = currentLevel >= 2 ? 5.2 + Math.random() * 2.5 : 8.5 + Math.random() * 3.0;
    }

    // Update sequential switches (1 -> 2) & linked road barriers
    for (let i = switches.length - 1; i >= 0; i--) {
      const sw = switches[i];
      sw.y += speed * dt;
      sw.y2 += speed * dt;
      sw.gateY += speed * dt;
      sw.phase += dt * 7;
      if (sw.warnCooldown > 0) sw.warnCooldown -= dt;

      if (sw.gateY > H + 100 && sw.y > H + 100) {
        switches.splice(i, 1);
        continue;
      }

      // Step 1 trigger zone
      if (!sw.step1 && Math.hypot(player.x - sw.x, player.y - sw.y) < 52) {
        sw.step1 = true;
        sfx.playSwitch();
        addParticles(sw.x, sw.y, 12, ["#ffd43b", "#51cf66", "#ffffff"], 120);
        awardScore(50, sw.x, sw.y - 26, "SWITCH 1 ✓", "#ffd43b");
      }

      // Step 2 trigger zone (requires Step 1 first!)
      if (!sw.activated && Math.hypot(player.x - sw.x2, player.y - sw.y2) < 52) {
        if (sw.step1) {
          sw.activated = true;
          sfx.playStar();
          addParticles(sw.x2, sw.y2, 16, ["#51cf66", "#ffd43b", "#ffffff"], 140);
          awardScore(150, sw.x2, sw.y2 - 26, "SEQUENCE CLEAR! +150", "#51cf66");
        } else if (sw.warnCooldown <= 0) {
          sw.warnCooldown = 0.9;
          addPopup(sw.x2, sw.y2 - 26, "HIT #1 FIRST!", "#ff922b");
        }
      }

      if (sw.activated && sw.openProgress < 1) {
        sw.openProgress = Math.min(1, sw.openProgress + dt * 3.2);
      }

      // If barrier is still closed, check collision with player
      if (sw.openProgress < 0.75 && invulnTimer <= 0) {
        const gateBox = { x: sw.gateX, y: sw.gateY, w: LANE_W - 14, h: 22 };
        if (rectsOverlap(player, gateBox, 6)) {
          lives -= 1;
          collisionsCount += 1;
          cleanStreakTimer = 0;
          invulnTimer = 1.35;
          hitFlashTimer = 0.22;
          shakeTimer = 0.3;
          shakeMagnitude = 10;
          speed = Math.max(PHYSICS.minSpeed, speed * 0.55);
          sfx.playCrash();
          addParticles(player.x, player.y - 10, 18, ["#ff3b30", "#ffd43b", "#ffffff"], 180);
          addPopup(player.x, player.y - 54, "LOCKED GATE!", "#ff3b30");
          if (lives <= 0) {
            updateHUD();
            endGame("The fire truck took too much damage!");
            return;
          }
        }
      }
    }

    // Spawn fire targets (burning vehicles & fire zones)
    fireSpawnTimer -= dt;
    if (fireSpawnTimer <= 0) {
      spawnFireTarget();
      fireSpawnTimer = 3.2 + Math.random() * 2.0;
    }

    // Update fire targets & Space-key water deployment
    activeWaterTarget = findWaterTarget();
    isSprayingWater = keys.boost && boostEnergy > 0.5;

    for (let i = fireTargets.length - 1; i >= 0; i--) {
      const f = fireTargets[i];
      f.y += speed * dt;
      f.phase += dt * 8;

      if (f.y > H + 110) {
        fireTargets.splice(i, 1);
        continue;
      }

      if (f.extinguished) continue;
      if (typeof f.hp !== "number") f.hp = 100;

      // Water stream extinguishes the locked-on target in range & direction
      if (isSprayingWater && activeWaterTarget === f) {
        f.hp -= 220 * dt;
        if (Math.random() < 0.7) {
          addParticles(f.x, f.y, 2, ["#339af0", "#74c0fc", "#ffffff"], 95);
        }
        if (f.hp <= 0) {
          f.extinguished = true;
          firesExtinguished += 1;
          totalFiresExtinguished += 1;
          const speedBonus = f.y < H * 0.55 ? 100 : 0;
          const efficiencyBonus = boostEnergy > 40 ? 50 : 0;
          const totalPts = 250 + speedBonus + efficiencyBonus;
          if (currentLevel === 1) {
            boostEnergy = Math.min(100, boostEnergy + 20);
          }
          sfx.playStar();
          addParticles(f.x, f.y, 22, ["#339af0", "#74c0fc", "#e7f5ff", "#ffffff"], 180);
          const tag = speedBonus ? `FAST OUT! +${totalPts}` : efficiencyBonus ? `EFFICIENT! +${totalPts}` : `OUT! +${totalPts}`;
          awardScore(totalPts, f.x, f.y - 36, tag, "#29b6f6");

          if (firesExtinguished >= firesGoal) {
            const timeBonus = Math.floor(missionTimeLeft) * 10;
            const noCrashBonus = collisionsCount === 0 ? 200 : 0;
            const missionBonus = 500 + timeBonus + noCrashBonus;
            awardScore(missionBonus, W / 2, H / 2 - 40, `LEVEL ${currentLevel} CLEAR! +${missionBonus}`, "#51cf66");
            updateHUD();
            completeLevel();
            return;
          }
        }
      }
    }

    // Update traffic
    for (let i = traffic.length - 1; i >= 0; i--) {
      const v = traffic[i];
      v.y += (speed - v.speed) * dt;

      if (v.y > H + 120) {
        traffic.splice(i, 1);
        continue;
      }

      if (invulnTimer <= 0 && rectsOverlap(player, v, 8)) {
        traffic.splice(i, 1);
        lives -= 1;
        collisionsCount += 1;
        cleanStreakTimer = 0;
        invulnTimer = 1.35;
        hitFlashTimer = 0.22;
        shakeTimer = 0.3;
        shakeMagnitude = 10;
        speed = Math.max(PHYSICS.minSpeed, speed * 0.55);
        sfx.playCrash();
        addParticles(player.x, player.y - 10, 18, ["#ff3b30", "#ffd43b", "#ffffff", "#495057"], 180);
        addPopup(player.x, player.y - 54, "CRASH!", "#ff3b30");

        if (lives <= 0) {
          updateHUD();
          endGame("The fire truck took too much damage!");
          return;
        }
      }
    }

    // Update pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y += speed * dt;
      p.bob += dt * 5;

      if (p.y > H + 60) {
        pickups.splice(i, 1);
        continue;
      }

      const dx = player.x - p.x;
      const dy = player.y - p.y;
      if (Math.hypot(dx, dy) < 48) {
        pickups.splice(i, 1);
        if (p.kind === "water") {
          score += 50;
          const refill = currentLevel >= 2 ? 12 : 28;
          boostEnergy = Math.min(100, boostEnergy + refill);
          sfx.playPickup();
          addParticles(p.x, p.y, 12, ["#339af0", "#74c0fc", "#ffffff"], 130);
          addPopup(p.x, p.y - 20, `+${refill}% 💧`, "#29b6f6");
        } else if (p.kind === "star") {
          score += 150;
          boostEnergy = Math.min(100, boostEnergy + 15);
          sfx.playStar();
          addParticles(p.x, p.y, 16, ["#ffd43b", "#ffe066", "#ffffff"], 160);
          addPopup(p.x, p.y - 20, "+150 ⭐", "#ffd43b");
        } else if (p.kind === "heart") {
          if (lives < MAX_LIVES) {
            lives += 1;
            addPopup(p.x, p.y - 20, "+1 HP ❤️", "#ff6b6b");
          } else {
            score += 200;
            addPopup(p.x, p.y - 20, "+200 ❤️", "#ff6b6b");
          }
          sfx.playStar();
          addParticles(p.x, p.y, 14, ["#ff6b6b", "#ffc9c9", "#ffffff"], 140);
        }
      }
    }

    updateParticles(dt);
    updateHUD();
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 55 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }
  }

  // ===== Enhanced City Rendering System =====
  const INTERSECTION_PERIOD = 640;
  const INTERSECTION_H = 110;
  let worldOffset = 0;

  function drawEnvironment() {
    worldOffset = (worldOffset + 0) % INTERSECTION_PERIOD; // updated in update()

    // Lush cartoon grass & city blocks
    ctx.fillStyle = "#6fd649";
    ctx.fillRect(0, 0, W, H);

    // Subtle mowed grass stripes
    ctx.fillStyle = "#63ca3e";
    for (let y = -120; y < H + 120; y += 120) {
      const sy = y + roadScroll;
      ctx.fillRect(0, sy, ROAD_X - SIDEWALK_W, 60);
      ctx.fillRect(ROAD_X + ROAD_W + SIDEWALK_W, sy, W - (ROAD_X + ROAD_W + SIDEWALK_W), 60);
    }

    // Sidewalks along main vertical road
    ctx.fillStyle = "#e9ecef";
    ctx.fillRect(ROAD_X - SIDEWALK_W, 0, SIDEWALK_W, H);
    ctx.fillRect(ROAD_X + ROAD_W, 0, SIDEWALK_W, H);

    // Sidewalk concrete tile seams
    ctx.strokeStyle = "#ced4da";
    ctx.lineWidth = 2;
    for (let y = -120; y < H + 120; y += 40) {
      const sy = y + (roadScroll % 40);
      ctx.beginPath();
      ctx.moveTo(ROAD_X - SIDEWALK_W, sy);
      ctx.lineTo(ROAD_X, sy);
      ctx.moveTo(ROAD_X + ROAD_W, sy);
      ctx.lineTo(ROAD_X + ROAD_W + SIDEWALK_W, sy);
      ctx.stroke();
    }

    // Outer sidewalk ink border
    ctx.strokeStyle = "#adb5bd";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ROAD_X - SIDEWALK_W, 0);
    ctx.lineTo(ROAD_X - SIDEWALK_W, H);
    ctx.moveTo(ROAD_X + ROAD_W + SIDEWALK_W, 0);
    ctx.lineTo(ROAD_X + ROAD_W + SIDEWALK_W, H);
    ctx.stroke();

    // Red/white cartoon curbs
    const curbW = 10;
    for (let y = -120; y < H + 120; y += 60) {
      const sy = y + roadScroll;
      ctx.fillStyle = Math.floor((y + 120) / 60) % 2 === 0 ? "#ff4d4f" : "#ffffff";
      ctx.fillRect(ROAD_X - curbW, sy, curbW, 60);
      ctx.fillRect(ROAD_X + ROAD_W, sy, curbW, 60);
    }

    // Main asphalt road
    ctx.fillStyle = "#414b5f";
    ctx.fillRect(ROAD_X, 0, ROAD_W, H);

    // Subtle asphalt grain / tire track shading per lane
    ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      ctx.fillRect(ROAD_X + lane * LANE_W + 16, 0, LANE_W - 32, H);
    }

    // Crisp outer road outlines
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ROAD_X, 0);
    ctx.lineTo(ROAD_X, H);
    ctx.moveTo(ROAD_X + ROAD_W, 0);
    ctx.lineTo(ROAD_X + ROAD_W, H);
    ctx.stroke();

    // Dashed lane dividers & double yellow center line
    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const lx = ROAD_X + lane * LANE_W;
      if (lane === 2) {
        ctx.strokeStyle = "#ffd43b";
        ctx.lineWidth = 5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(lx - 5, 0);
        ctx.lineTo(lx - 5, H);
        ctx.moveTo(lx + 5, 0);
        ctx.lineTo(lx + 5, H);
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 5;
        ctx.setLineDash([36, 44]);
        ctx.lineDashOffset = -roadScroll;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, H);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // Manhole covers & painted lane arrows
    drawRoadDetails();

    // Draw cross-street intersections with zebra crosswalks & traffic lights
    drawIntersections();

    // Draw cartoon city buildings, trees, lamps, and fire hydrants
    for (const p of props) {
      if (p.kind === "building") drawBuilding(p);
      else if (p.kind === "tree") drawTree(p);
      else drawHydrant(p);
    }
  }

  function drawRoadDetails() {
    // Painted forward arrows in each lane
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    for (let y = -160; y < H + 160; y += 240) {
      const ay = y + ((roadScroll * 2) % 240);
      for (let lane = 0; lane < LANE_COUNT; lane++) {
        const cx = laneCenter(lane);
        ctx.beginPath();
        ctx.moveTo(cx, ay - 16);
        ctx.lineTo(cx + 12, ay + 2);
        ctx.lineTo(cx + 5, ay + 2);
        ctx.lineTo(cx + 5, ay + 16);
        ctx.lineTo(cx - 5, ay + 16);
        ctx.lineTo(cx - 5, ay + 2);
        ctx.lineTo(cx - 12, ay + 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Subtle manhole cover scrolling in lane 1
    const mhY = ((distance * 28) % 520) - 40;
    const mhX = ROAD_X + LANE_W * 0.5 + 22;
    ctx.fillStyle = "#343a40";
    ctx.strokeStyle = "#212529";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mhX, mhY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawIntersections() {
    const period = currentLevel >= 2 ? 420 : INTERSECTION_PERIOD;
    const base = (distance * 28) % period;
    for (let iy = base - period; iy < H + INTERSECTION_H; iy += period) {
      if (iy + INTERSECTION_H < -40 || iy > H + 40) continue;

      // Side-street sidewalks (top & bottom of cross road)
      ctx.fillStyle = "#e9ecef";
      ctx.fillRect(0, iy - 16, ROAD_X - SIDEWALK_W, 16);
      ctx.fillRect(0, iy + INTERSECTION_H, ROAD_X - SIDEWALK_W, 16);
      ctx.fillRect(ROAD_X + ROAD_W + SIDEWALK_W, iy - 16, W - (ROAD_X + ROAD_W + SIDEWALK_W), 16);
      ctx.fillRect(ROAD_X + ROAD_W + SIDEWALK_W, iy + INTERSECTION_H, W - (ROAD_X + ROAD_W + SIDEWALK_W), 16);

      // Cross-street asphalt
      ctx.fillStyle = "#414b5f";
      ctx.fillRect(0, iy, W, INTERSECTION_H);

      // Cross-street dashed center line
      ctx.strokeStyle = "#ffd43b";
      ctx.lineWidth = 4;
      ctx.setLineDash([22, 18]);
      ctx.beginPath();
      ctx.moveTo(0, iy + INTERSECTION_H / 2);
      ctx.lineTo(ROAD_X - 18, iy + INTERSECTION_H / 2);
      ctx.moveTo(ROAD_X + ROAD_W + 18, iy + INTERSECTION_H / 2);
      ctx.lineTo(W, iy + INTERSECTION_H / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Zebra crosswalks (north & south of intersection)
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      for (let x = ROAD_X + 16; x < ROAD_X + ROAD_W - 18; x += 32) {
        ctx.fillRect(x, iy + 6, 18, 20);
        ctx.fillRect(x, iy + INTERSECTION_H - 26, 18, 20);
      }

      // Stop lines
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ROAD_X + 10, iy + INTERSECTION_H + 6, ROAD_W - 20, 6);

      // Cartoon traffic lights at corners
      drawTrafficLight(ROAD_X - 24, iy - 18);
      drawTrafficLight(ROAD_X + ROAD_W + 24, iy + INTERSECTION_H + 18);
    }
  }

  function drawTrafficLight(x, y) {
    // Post base
    ctx.fillStyle = "#343a40";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.5;
    roundRect(x - 8, y - 14, 16, 28, 6);
    ctx.fill();
    ctx.stroke();

    const greenOn = Math.floor(time * 0.6) % 2 === 0;
    ctx.fillStyle = greenOn ? "#ff6b6b" : "#ff3b30";
    ctx.beginPath();
    ctx.arc(x, y - 7, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = greenOn ? "#51cf66" : "#2f9e44";
    ctx.beginPath();
    ctx.arc(x, y + 7, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBuilding(b) {
    const x = b.side === "left" ? ROAD_X - SIDEWALK_W - 18 - b.w : ROAD_X + ROAD_W + SIDEWALK_W + 18;
    const y = b.y - b.h / 2;

    // Ground shadow
    ctx.fillStyle = "rgba(30, 36, 51, 0.18)";
    roundRect(x + 8, y + 8, b.w, b.h, 12);
    ctx.fill();

    // Main building body
    ctx.fillStyle = b.color;
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 3.5;
    roundRect(x, y, b.w, b.h, 12);
    ctx.fill();
    ctx.stroke();

    // Cartoon rooftop inset
    ctx.fillStyle = b.roof;
    roundRect(x + 12, y + 12, b.w - 24, b.h - 24, 8);
    ctx.fill();
    ctx.stroke();

    // Skylight / AC details
    ctx.fillStyle = "#e7f5ff";
    const step = (b.w - 36) / b.windows;
    for (let i = 0; i < b.windows; i++) {
      roundRect(x + 20 + i * step, y + b.h / 2 - 10, 14, 20, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawTree(t) {
    const x = t.side === "left" ? ROAD_X - SIDEWALK_W - 58 : ROAD_X + ROAD_W + SIDEWALK_W + 58;
    ctx.fillStyle = "rgba(30, 36, 51, 0.18)";
    ctx.beginPath();
    ctx.arc(x + 6, t.y + 6, t.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = t.shade;
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bright highlight leaf puff
    ctx.fillStyle = "#8ce99a";
    ctx.beginPath();
    ctx.arc(x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHydrant(h) {
    const x = h.side === "left" ? ROAD_X - SIDEWALK_W + 20 : ROAD_X + ROAD_W + SIDEWALK_W - 20;
    ctx.fillStyle = "#ff3b30";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, h.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd43b";
    ctx.beginPath();
    ctx.arc(x, h.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds() {
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -6, 22, 0, Math.PI * 2);
      ctx.arc(-24, 2, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTraffic() {
    for (const v of traffic) {
      if (v.kind === "cone") {
        // Cartoon road barrier + cones
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        roundRect(v.x - v.w / 2 + 4, v.y - v.h / 2 + 5, v.w, v.h, 6);
        ctx.fill();

        ctx.fillStyle = "#ff922b";
        ctx.strokeStyle = "#1e2433";
        ctx.lineWidth = 3;
        roundRect(v.x - v.w / 2, v.y - v.h / 2 + 6, v.w, 16, 5);
        ctx.fill();
        ctx.stroke();

        // White hazard stripe
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(v.x - 10, v.y - v.h / 2 + 8, 8, 12);
        ctx.fillRect(v.x + 6, v.y - v.h / 2 + 8, 8, 12);
      } else {
        drawCartoonCar(v);
      }
    }
  }

  function drawCartoonCar(v) {
    ctx.save();
    ctx.translate(v.x, v.y);

    // Drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
    roundRect(-v.w / 2 + 5, -v.h / 2 + 6, v.w, v.h, 12);
    ctx.fill();

    // Wheels
    ctx.fillStyle = "#1e2433";
    roundRect(-v.w / 2 - 4, -v.h / 2 + 12, 8, 18, 3);
    ctx.fill();
    roundRect(v.w / 2 - 4, -v.h / 2 + 12, 8, 18, 3);
    ctx.fill();
    roundRect(-v.w / 2 - 4, v.h / 2 - 30, 8, 18, 3);
    ctx.fill();
    roundRect(v.w / 2 - 4, v.h / 2 - 30, 8, 18, 3);
    ctx.fill();

    // Body
    ctx.fillStyle = v.body;
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 3;
    roundRect(-v.w / 2, -v.h / 2, v.w, v.h, 12);
    ctx.fill();
    ctx.stroke();

    // Roof
    ctx.fillStyle = v.roof;
    roundRect(-v.w / 2 + 7, -v.h / 2 + 16, v.w - 14, v.h - 36, 8);
    ctx.fill();
    ctx.stroke();

    // Windshield
    ctx.fillStyle = "#339af0";
    roundRect(-v.w / 2 + 9, -v.h / 2 + 10, v.w - 18, 13, 4);
    ctx.fill();
    ctx.stroke();

    // Taxi checker sign
    if (v.type === "taxi") {
      ctx.fillStyle = "#ffffff";
      roundRect(-10, -4, 20, 8, 3);
      ctx.fill();
      ctx.stroke();
    }

    // Taillights
    ctx.fillStyle = "#ff3b30";
    ctx.fillRect(-v.w / 2 + 6, v.h / 2 - 6, 10, 4);
    ctx.fillRect(v.w / 2 - 16, v.h / 2 - 6, 10, 4);

    ctx.restore();
  }

  function drawStarterGuide() {
    if (state !== "playing") return;
    const starter = fireTargets.find((f) => f.isStarter && !f.extinguished);
    if (!starter) return;

    // Animated chevron guide path from truck straight to first emergency
    ctx.save();
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const gx = player.x + (starter.x - player.x) * t;
      const gy = (player.y - player.h / 2) + (starter.y - (player.y - player.h / 2)) * t;
      const alpha = 0.35 + 0.45 * Math.sin(time * 8 - i * 1.2);
      ctx.strokeStyle = `rgba(255, 212, 59, ${Math.max(0.15, alpha)})`;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(gx - 10, gy + 6);
      ctx.lineTo(gx, gy - 5);
      ctx.lineTo(gx + 10, gy + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSwitchPad(x, y, label, done, phase) {
    ctx.save();
    ctx.translate(x, y);
    const pulse = 1 + Math.sin(phase) * 0.08;

    ctx.fillStyle = done ? "rgba(81, 207, 102, 0.32)" : "rgba(255, 212, 59, 0.35)";
    ctx.strokeStyle = done ? "#2f9e44" : "#f08c00";
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = done ? "#2f9e44" : "#ffd43b";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = done ? "#ffffff" : "#1e2433";
    ctx.font = "900 13px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(done ? "✓" : label, 0, 1);
    ctx.restore();
  }

  function drawSwitches() {
    for (const sw of switches) {
      // Connector line showing sequence 1 -> 2 -> Gate
      ctx.save();
      ctx.strokeStyle = sw.activated ? "rgba(81, 207, 102, 0.45)" : "rgba(255, 212, 59, 0.4)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(sw.x, sw.y);
      ctx.lineTo(sw.x2, sw.y2);
      ctx.lineTo(sw.gateX, sw.gateY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      drawSwitchPad(sw.x, sw.y, "1", sw.step1, sw.phase);
      drawSwitchPad(sw.x2, sw.y2, "2", sw.activated, sw.phase + 1);

      // Linked road barrier / gate ahead
      const gateW = LANE_W - 14;
      const slideOffset = sw.openProgress * (gateW * 0.9);
      ctx.save();
      ctx.translate(sw.gateX + slideOffset, sw.gateY);
      ctx.globalAlpha = 1 - sw.openProgress * 0.65;

      ctx.fillStyle = sw.activated ? "#51cf66" : "#ff6b6b";
      ctx.strokeStyle = "#1e2433";
      ctx.lineWidth = 3;
      roundRect(-gateW / 2, -10, gateW, 20, 6);
      ctx.fill();
      ctx.stroke();

      // Hazard stripes on closed gate
      if (!sw.activated) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-gateW / 2 + 10, -7, 10, 14);
        ctx.fillRect(gateW / 2 - 20, -7, 10, 14);
      }
      ctx.restore();
    }
  }

  function drawFireTargets() {
    for (const f of fireTargets) {
      ctx.save();
      ctx.translate(f.x, f.y);

      if (f.extinguished) {
        // Scorch mark & gentle water puddle after extinguishing
        ctx.fillStyle = "rgba(52, 58, 64, 0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(116, 192, 252, 0.45)";
        ctx.beginPath();
        ctx.ellipse(4, 2, 18, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rising cartoon smoke effect
        for (let s = 0; s < 3; s++) {
          const prog = ((f.phase * 0.18 + s * 0.33) % 1);
          const sx = Math.sin(f.phase * 0.6 + s * 2.1) * 10;
          const sy = -prog * 36;
          const sr = 8 + prog * 12;
          ctx.fillStyle = `rgba(222, 226, 230, ${(1 - prog) * 0.7})`;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }

        // Completed indicator badge
        ctx.fillStyle = "#2f9e44";
        ctx.strokeStyle = "#1e2433";
        ctx.lineWidth = 2.5;
        roundRect(-30, -54, 60, 20, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "900 10px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✓ OUT!", 0, -44);

        ctx.restore();
        continue;
      }

      const hpVal = typeof f.hp === "number" ? f.hp : 100;
      const intensity = Math.max(0.22, Math.min(1, hpVal / 100));
      const pulse = 1 + Math.sin(f.phase * 0.7) * 0.12 * intensity;

      // Clear pulsing target zone indicator on asphalt
      ctx.strokeStyle = `rgba(255, 59, 48, ${0.45 + 0.4 * intensity})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, f.r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = `rgba(255, 146, 43, ${0.12 + 0.16 * intensity})`;
      ctx.beginPath();
      ctx.arc(0, 0, f.r * pulse, 0, Math.PI * 2);
      ctx.fill();

      if (f.kind === "vehicle") {
        // Burning car silhouette underneath flames
        ctx.fillStyle = "#495057";
        ctx.strokeStyle = "#1e2433";
        ctx.lineWidth = 3;
        roundRect(-22, -34, 44, 68, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#212529";
        roundRect(-15, -18, 30, 32, 6);
        ctx.fill();
      } else {
        // Hazard fire zone center pad
        ctx.fillStyle = "#212529";
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated multi-layer flame sprite scaled by fire intensity
      ctx.save();
      ctx.translate(0, 8);
      ctx.scale(intensity, intensity);
      ctx.translate(0, -8);

      const flicker = Math.sin(f.phase * 1.4) * 5;
      const sway = Math.cos(f.phase) * 4;

      // Outer red-orange flame
      ctx.fillStyle = "#ff3b30";
      ctx.beginPath();
      ctx.moveTo(-18, 8);
      ctx.quadraticCurveTo(-20, -14, sway, -28 - flicker);
      ctx.quadraticCurveTo(20, -14, 18, 8);
      ctx.arc(0, 8, 18, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      // Inner bright yellow flame
      ctx.fillStyle = "#ffd43b";
      ctx.beginPath();
      ctx.moveTo(-10, 9);
      ctx.quadraticCurveTo(-11, -8, -sway * 0.5, -16 - flicker * 0.6);
      ctx.quadraticCurveTo(11, -8, 10, 9);
      ctx.arc(0, 9, 10, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Extinguishing progress bar (shown as soon as water hits the target)
      if (hpVal < 100) {
        const bw = 54;
        const bh = 8;
        ctx.fillStyle = "#1e2433";
        roundRect(-bw / 2, 26, bw, bh, 4);
        ctx.fill();
        ctx.fillStyle = "#4fc3f7";
        roundRect(-bw / 2 + 1.5, 27.5, Math.max(2, (bw - 3) * (hpVal / 100)), bh - 3, 3);
        ctx.fill();
      }

      // Floating overhead visual indicator badge
      const badgeY = -48 + Math.sin(f.phase * 0.8) * 3;
      ctx.fillStyle = "#ff3b30";
      ctx.strokeStyle = "#1e2433";
      ctx.lineWidth = 2.5;
      roundRect(-28, badgeY - 12, 56, 20, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 10px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FIRE!", 0, badgeY - 2);

      // Small downward pointer triangle
      ctx.fillStyle = "#ff3b30";
      ctx.beginPath();
      ctx.moveTo(-6, badgeY + 8);
      ctx.lineTo(6, badgeY + 8);
      ctx.lineTo(0, badgeY + 15);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  function drawPickups() {
    for (const p of pickups) {
      const bobY = Math.sin(p.bob) * 4;
      ctx.save();
      ctx.translate(p.x, p.y + bobY);

      // Soft halo
      ctx.fillStyle = p.kind === "water" ? "rgba(51,154,240,0.28)" : p.kind === "star" ? "rgba(255,212,59,0.35)" : "rgba(255,107,107,0.3)";
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Badge circle
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#1e2433";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const emoji = p.kind === "water" ? "💧" : p.kind === "star" ? "⭐" : "❤️";
      ctx.fillText(emoji, 0, 1);

      ctx.restore();
    }
  }

  function drawFireTruck() {
    // Blink slightly during post-crash invulnerability
    if (invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) return;

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt);

    const hw = player.w / 2;
    const hh = player.h / 2;

    // 1. Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    roundRect(-hw + 6, -hh + 8, player.w, player.h, 12);
    ctx.fill();

    // 2. Wheels (rubber tires + silver hubcaps)
    const wheelOffsets = [
      [-hw - 6, -hh + 15],
      [hw - 4, -hh + 15],
      [-hw - 6, hh - 33],
      [hw - 4, hh - 33],
    ];
    for (const [wx, wy] of wheelOffsets) {
      ctx.fillStyle = "#1e2433";
      roundRect(wx, wy, 10, 20, 4);
      ctx.fill();
      ctx.fillStyle = "#ced4da";
      ctx.fillRect(wx + 2, wy + 7, 6, 6);
    }

    // 3. Side mirrors
    ctx.fillStyle = "#1e2433";
    roundRect(-hw - 7, -hh + 8, 7, 5, 2);
    ctx.fill();
    roundRect(hw, -hh + 8, 7, 5, 2);
    ctx.fill();

    // 4. Chrome front bumper
    ctx.fillStyle = "#dee2e6";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.5;
    roundRect(-hw - 1, -hh - 4, player.w + 2, 10, 5);
    ctx.fill();
    ctx.stroke();

    // 5. Main red body
    ctx.fillStyle = "#ff3b30";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 3.5;
    roundRect(-hw, -hh, player.w, player.h, 11);
    ctx.fill();
    ctx.stroke();

    // 6. Yellow & white reflective side safety stripes
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(-hw + 2, -hh + 26, player.w - 4, 5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-hw + 2, -hh + 33, 5, player.h - 40);
    ctx.fillRect(hw - 7, -hh + 33, 5, player.h - 40);

    // 7. Front cab windshield with sky reflection
    ctx.fillStyle = "#4dabf7";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.5;
    roundRect(-hw + 7, -hh + 5, player.w - 14, 15, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.moveTo(-hw + 11, -hh + 7);
    ctx.lineTo(-hw + 22, -hh + 7);
    ctx.lineTo(-hw + 14, -hh + 18);
    ctx.lineTo(-hw + 9, -hh + 18);
    ctx.closePath();
    ctx.fill();

    // 8. Water tank (rear deck) with glossy highlight & cap
    ctx.fillStyle = "#74c0fc";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.5;
    roundRect(-hw + 8, -hh + 40, player.w - 16, 48, 8);
    ctx.fill();
    ctx.stroke();
    // Tank sheen
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    roundRect(-hw + 12, -hh + 44, 8, 40, 4);
    ctx.fill();
    // Tank valve cap
    ctx.fillStyle = "#ffd43b";
    ctx.beginPath();
    ctx.arc(0, hh - 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 9. Ladder mounted on top of the water tank
    ctx.fillStyle = "#f1f3f5";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2.2;
    roundRect(-11, -hh + 34, 22, 58, 4);
    ctx.fill();
    ctx.stroke();
    for (let ry = -hh + 42; ry <= hh - 16; ry += 9) {
      ctx.beginPath();
      ctx.moveTo(-9, ry);
      ctx.lineTo(9, ry);
      ctx.stroke();
    }

    // 10. Emergency lights (cab roof red/blue lightbar)
    const sirenFlash = Math.floor(time * (isBoosting ? 18 : 8)) % 2 === 0;
    const redGlow = sirenFlash ? 20 : 4;
    const blueGlow = sirenFlash ? 4 : 20;

    ctx.save();
    ctx.shadowColor = "#ff3b30";
    ctx.shadowBlur = redGlow;
    ctx.fillStyle = sirenFlash ? "#ff8787" : "#c92a2a";
    roundRect(-17, -hh + 22, 15, 9, 4);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "#29b6f6";
    ctx.shadowBlur = blueGlow;
    ctx.fillStyle = sirenFlash ? "#1864ab" : "#66d9e8";
    roundRect(2, -hh + 22, 15, 9, 4);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 2;
    roundRect(-17, -hh + 22, 15, 9, 4);
    ctx.stroke();
    roundRect(2, -hh + 22, 15, 9, 4);
    ctx.stroke();

    // 11. Front headlights
    ctx.fillStyle = "#fff3bf";
    ctx.fillRect(-hw + 7, -hh - 2, 10, 4);
    ctx.fillRect(hw - 17, -hh - 2, 10, 4);

    // 12. Rear taillights
    ctx.fillStyle = "#c92a2a";
    ctx.fillRect(-hw + 7, hh - 4, 9, 4);
    ctx.fillRect(hw - 16, hh - 4, 9, 4);

    ctx.restore();
  }

  function drawWaterStream() {
    // Subtle lock-on indicator when a fire target is in valid range & direction
    if (activeWaterTarget && !activeWaterTarget.extinguished && state === "playing") {
      ctx.save();
      ctx.strokeStyle = "rgba(51, 154, 240, 0.9)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(activeWaterTarget.x, activeWaterTarget.y, activeWaterTarget.r + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (!isSprayingWater || state !== "playing") return;

    const startX = player.x;
    const startY = player.y - player.h / 2 + 4;
    const endX = activeWaterTarget ? activeWaterTarget.x : player.x + Math.sin(time * 24) * 8;
    const endY = activeWaterTarget ? activeWaterTarget.y : Math.max(0, startY - WATER_RANGE * 0.65);

    const midX = (startX + endX) / 2 + Math.sin(time * 30) * 6;
    const midY = (startY + endY) / 2;

    ctx.save();
    ctx.lineCap = "round";

    // Outer blue water jet
    ctx.strokeStyle = "rgba(41, 182, 246, 0.85)";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    // Inner bright foam core
    ctx.strokeStyle = "rgba(231, 245, 255, 0.95)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    // Animated splash cap at stream endpoint
    const splashR = 10 + Math.sin(time * 36) * 4;
    ctx.fillStyle = "rgba(116, 192, 252, 0.7)";
    ctx.beginPath();
    ctx.arc(endX, endY, splashR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTutorialPrompt() {
    if (state !== "playing" || tutorialStep >= TUTORIAL_STEPS.length) return;
    const step = TUTORIAL_STEPS[tutorialStep];
    const alpha = tutorialStep === 4 ? Math.min(1, tutorialDoneTimer / 0.8) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = 340;
    const bh = 38;
    const bx = W / 2 - bw / 2;
    const by = 18;

    ctx.fillStyle = "rgba(255, 253, 245, 0.95)";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 3;
    roundRect(bx, by, bw, bh, 19);
    ctx.fill();
    ctx.stroke();

    // Accent dot showing current mechanic
    ctx.fillStyle = step.color;
    ctx.beginPath();
    ctx.arc(bx + 22, by + bh / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1e2433";
    ctx.font = "900 15px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(step.text, W / 2 + 8, by + bh / 2 + 1);
    ctx.restore();
  }

  function drawTargetMarkersAndProgress() {
    if (state !== "playing") return;

    // 1. Off-screen upcoming target markers along the top edge of the road
    for (const f of fireTargets) {
      if (f.extinguished || f.y >= 16) continue;
      ctx.save();
      const mx = Math.max(ROAD_X + 34, Math.min(ROAD_X + ROAD_W - 34, f.x));
      const my = 66 + Math.sin(time * 9 + f.phase) * 3;
      ctx.fillStyle = "#ff3b30";
      ctx.strokeStyle = "#1e2433";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx - 12, my - 10);
      ctx.lineTo(mx + 12, my - 10);
      ctx.lineTo(mx, my + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = "900 10px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🔥", mx, my - 4);
      ctx.restore();
    }

    // 2. Compact mission progress badge in top-left corner of canvas
    ctx.save();
    const px = 16;
    const py = 16;
    const pw = 148;
    const ph = 42;
    ctx.fillStyle = "rgba(255, 253, 245, 0.94)";
    ctx.strokeStyle = "#1e2433";
    ctx.lineWidth = 3;
    roundRect(px, py, pw, ph, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1e2433";
    ctx.font = "900 12px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`🔥 FIRES: ${firesExtinguished} / ${firesGoal}`, px + 12, py + 15);

    const barW = pw - 24;
    ctx.fillStyle = "#dee2e6";
    roundRect(px + 12, py + 26, barW, 9, 4.5);
    ctx.fill();

    const pct = Math.max(0, Math.min(1, firesExtinguished / firesGoal));
    ctx.fillStyle = "#ff6b6b";
    if (pct > 0) {
      roundRect(px + 12, py + 26, Math.max(8, barW * pct), 9, 4.5);
      ctx.fill();
    }

    // 3. Countdown timer badge in top-right corner of canvas
    const tw = 112;
    const th = 42;
    const tx = W - tw - 16;
    const ty = 16;
    const lowTime = missionTimeLeft <= 10;
    ctx.fillStyle = lowTime && Math.floor(time * 6) % 2 === 0 ? "#ffe3e3" : "rgba(255, 253, 245, 0.94)";
    ctx.strokeStyle = lowTime ? "#ff3b30" : "#1e2433";
    ctx.lineWidth = 3;
    roundRect(tx, ty, tw, th, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lowTime ? "#c92a2a" : "#1e2433";
    ctx.font = "900 17px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`⏱ ${Math.ceil(missionTimeLeft)}s`, tx + tw / 2, ty + th / 2 + 1);
    ctx.restore();
  }

  function drawPopups() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of popups) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = "900 22px 'Trebuchet MS', sans-serif";
      ctx.strokeStyle = "#1e2433";
      ctx.lineWidth = 5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const ox = (Math.random() - 0.5) * shakeMagnitude * 2;
      const oy = (Math.random() - 0.5) * shakeMagnitude * 2;
      ctx.translate(ox, oy);
    }

    drawEnvironment();
    drawSwitches();
    drawStarterGuide();
    drawFireTargets();
    drawPickups();
    drawTraffic();
    drawParticles();
    drawFireTruck();
    drawWaterStream();
    drawClouds();
    drawPopups();
    drawTargetMarkersAndProgress();
    drawTutorialPrompt();

    // Brief red flash feedback on obstacle collision
    if (hitFlashTimer > 0) {
      ctx.fillStyle = `rgba(255, 59, 48, ${Math.min(0.32, hitFlashTimer * 1.4)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ===== Event Listeners =====
  function setKey(e, isDown) {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") {
      keys.left = isDown;
      if (state === "playing") e.preventDefault();
    }
    if (code === "ArrowRight" || code === "KeyD") {
      keys.right = isDown;
      if (state === "playing") e.preventDefault();
    }
    if (code === "ArrowUp" || code === "KeyW") {
      keys.up = isDown;
      if (state === "playing") e.preventDefault();
    }
    if (code === "ArrowDown" || code === "KeyS") {
      keys.down = isDown;
      if (state === "playing") e.preventDefault();
    }
    if (code === "Space") {
      keys.boost = isDown;
      if (state === "playing") e.preventDefault();
    }
    if (isDown && (code === "KeyP" || code === "Escape")) {
      if (state === "playing" || state === "paused") togglePause();
    }
    if (isDown && code === "KeyM") {
      const muted = sfx.toggleMute();
      btnMute.textContent = muted ? "🔇" : "🔊";
    }
    if (isDown && state === "title") {
      if (code === "Digit1" || code === "Numpad1") {
        selectedStartLevel = 1;
        addPopup(W / 2, H - 60, "LEVEL 1 SELECTED", "#ffd43b");
      } else if (code === "Digit2" || code === "Numpad2") {
        selectedStartLevel = 2;
        addPopup(W / 2, H - 60, "LEVEL 2 SELECTED", "#ffd43b");
      } else if (code === "Enter" || code === "Space") {
        startGame();
      }
    }
  }

  window.addEventListener("keydown", (e) => setKey(e, true));
  window.addEventListener("keyup", (e) => setKey(e, false));

  btnStart.addEventListener("click", startGame);
  if (btnContinue) btnContinue.addEventListener("click", continueNextLevel);
  btnRestart.addEventListener("click", startGame);
  btnRestartFromPause.addEventListener("click", startGame);
  btnResume.addEventListener("click", togglePause);
  btnPause.addEventListener("click", togglePause);
  btnMute.addEventListener("click", () => {
    sfx.unlock();
    const muted = sfx.toggleMute();
    btnMute.textContent = muted ? "🔇" : "🔊";
  });

  function bindTouch(el, prop) {
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      sfx.unlock();
      keys[prop] = true;
    };
    const off = (e) => {
      e.preventDefault();
      keys[prop] = false;
    };
    el.addEventListener("touchstart", on, { passive: false });
    el.addEventListener("touchend", off, { passive: false });
    el.addEventListener("mousedown", on);
    el.addEventListener("mouseup", off);
    el.addEventListener("mouseleave", off);
  }

  bindTouch(touchLeft, "left");
  bindTouch(touchRight, "right");
  bindTouch(touchBoost, "boost");

  // Boot
  initCityProps();
  resetGame();
  requestAnimationFrame(loop);
})();
