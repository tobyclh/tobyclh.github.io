(() => {
  const start = document.querySelector(".kamon-start");
  const game = document.querySelector(".kamon-game");
  const work = document.querySelector(".toby-work");
  if (!start || !game || !work) return;

  const hero = game.closest(".toby-hero");
  const field = game.querySelector(".kamon-field");
  const sprites = game.querySelector(".kamon-sprites");
  const hud = game.querySelector(".kamon-hud");
  const help = game.querySelector(".kamon-help");
  const result = game.querySelector(".kamon-result");
  const resultIcon = result.querySelector(".kamon-result-icon");
  const resultText = result.querySelector(".kamon-result-text");
  const scoreLabel = game.querySelector("[data-score]");
  const timeLabel = game.querySelector("[data-time]");
  const retry = game.querySelector("[data-retry]");
  const copy = [...hero.querySelectorAll(".toby-hero-copy, .toby-bio-copy")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const crest = start.querySelector("img");
  const obstacleTypes = [
    { name: "potato", width: 34, height: 23 },
    { name: "tomato", width: 29, height: 30 },
    { name: "asparagus", width: 13, height: 45 },
  ];
  const barbecueTiers = [
    { max: 5, icon: "🐖" },
    { max: 15, icon: "🐄" },
    { max: 30, icon: "🦞" },
    { max: Infinity, icon: "🐑" },
  ];
  const size = 52;
  const slopeSpeed = 320;
  const cameraSpeed = 480;
  const introPace = 2;
  const descentDurationScale = 2;
  const meanSlope = 0.1;
  const initialRollRate = 0.1;
  const rollExponent = 2.6;
  const finalRollRate = initialRollRate + (1 - initialRollRate) * rollExponent;
  const spinRate = 5.5;
  const jumpHeight = 96;
  // The crest's outer ring occupies about 97% of its SVG viewBox.
  const ringRadius = size * 0.484;
  const playerX = (width) => Math.min(190, width * 0.26);
  let run;
  let frame;

  function sizeSprite(element, width, height) {
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
  }

  function draw(element, x, y, width, height, angle, scale = 1) {
    element.style.transform = `translate3d(${x - width / 2}px, ${y - height / 2}px, 0) rotate(${angle}rad) scale(${scale})`;
  }

  function placePlayer(x, lift, angle = run.angle) {
    draw(run.player, x, run.ground - ringRadius - lift, size, size, angle);
  }

  function newRound(elapsed = 0) {
    for (const obstacle of run.obstacles) obstacle.element.remove();
    Object.assign(run, {
      phase: "running",
      elapsed,
      score: 0,
      nextObstacle: elapsed + 0.12,
      sequence: 0,
      jumpAge: null,
      lastFrame: null,
      obstacles: [],
    });
    scoreLabel.textContent = "0";
    timeLabel.textContent = elapsed.toFixed(1);
    result.hidden = true;
    hud.hidden = false;
    help.hidden = false;
    field.focus({ preventScroll: true });
    placePlayer(run.x, 0);
  }

  function startGame() {
    if (run) return;
    const bounds = hero.getBoundingClientRect();
    const mark = crest.getBoundingClientRect();
    const x = playerX(bounds.width);
    const originX = mark.left - bounds.left + mark.width / 2;
    const originY = mark.top - bounds.top + mark.height / 2;
    const ground = work.getBoundingClientRect().top - bounds.top;
    const gentleIntro = reducedMotion.matches;
    const landingX = gentleIntro ? x : Math.min(bounds.width - size / 2 - 12, Math.max(originX + 32, bounds.width * 0.9));
    const dropDistance = ground - ringRadius - originY;
    const slopeLength = Math.max(0, dropDistance) / meanSlope;
    const player = crest.cloneNode();
    player.className = "kamon-player";
    player.alt = "";
    sizeSprite(player, size, size);
    sprites.append(player);
    run = {
      phase: "intro",
      player,
      width: bounds.width,
      height: bounds.height,
      ground,
      x,
      originX,
      originY,
      dropDistance,
      slopeLength,
      originSize: mark.width,
      introAge: 0,
      gentleIntro,
      landingX,
      rolloutDuration: introPace * descentDurationScale * Math.max(0.6, (Math.abs(landingX - originX) * finalRollRate) / slopeSpeed),
      cameraDuration: gentleIntro ? 0 : introPace * Math.max(0.24, Math.abs(x - landingX) / cameraSpeed),
      copyDistance: Math.max(0, ...copy.map((element) => element.getBoundingClientRect().right)) + 16,
      angle: 0,
      obstacles: [],
      lastFrame: null,
      scrollY: window.scrollY,
    };
    hero.classList.add("kamon-playing");
    game.hidden = false;
    field.focus({ preventScroll: true });
    draw(player, run.originX, run.originY, size, size, 0, mark.width / size);
    frame = requestAnimationFrame(tick);
  }

  function updateCopy(progress) {
    for (const element of copy) {
      element.inert = true;
      if (progress === 1) {
        element.style.visibility = "hidden";
        element.style.removeProperty("transform");
      } else {
        element.style.transform = `translate3d(-${progress * run.copyDistance}px, 0, 0)`;
      }
    }
  }

  function revealTrack() {
    const bottom = work.getBoundingClientRect().top;
    if (bottom > innerHeight - 54) window.scrollBy({ top: bottom - innerHeight + 54, behavior: "instant" });
  }

  function slopeDrop(progress) {
    // Round both ends of the slope, with a long, shallow middle.
    const entry = 0.22;
    const exit = 0.14;
    const grade = 1 / (1 - (entry + exit) / 2);
    if (progress < entry) return (grade * progress ** 2) / (2 * entry);
    if (progress > 1 - exit) return 1 - (grade * (1 - progress) ** 2) / (2 * exit);
    return grade * (progress - entry / 2);
  }

  function followCrest(elapsed, duration, landingX, touchdownSpeed) {
    if (duration === 0 || elapsed >= duration) return run.x;
    // Carry the touchdown velocity into a short coast, then let the camera catch up.
    const clearance = Math.max(0, run.width - size / 2 - landingX);
    const coast = Math.min(0.14, duration / 3, (2 * clearance) / Math.max(1, touchdownSpeed));
    if (elapsed < coast) return landingX + touchdownSpeed * elapsed * (1 - elapsed / (2 * coast));
    const peak = landingX + (touchdownSpeed * coast) / 2;
    const t = (elapsed - coast) / (duration - coast);
    return peak + (run.x - peak) * t * t * (3 - 2 * t);
  }

  function animateIntro(dt) {
    run.introAge += dt;
    const { landingX, rolloutDuration, cameraDuration, originX, slopeLength } = run;
    const approach = Math.min(1, run.introAge / rolloutDuration);
    // Accelerate along the slope and reach the normal spin rate at touchdown.
    const progress = initialRollRate * approach + (1 - initialRollRate) * approach ** rollExponent;
    const landingAngle = (rolloutDuration * spinRate) / finalRollRate;
    run.angle = progress * landingAngle;
    const elapsed = Math.max(0, run.introAge - rolloutDuration);
    const cameraDone = elapsed >= cameraDuration;
    const worldSpeed = (slopeLength * finalRollRate) / rolloutDuration;
    const worldX = slopeLength * progress + Math.min(elapsed, cameraDuration) * worldSpeed;
    const screenTravel = landingX - originX;
    const touchdownSpeed = (screenTravel * finalRollRate) / rolloutDuration;
    // The camera absorbs the extra distance of the shallow world-space slope.
    const viewportTravel = screenTravel * progress;
    const cameraOffset = worldX - viewportTravel;
    const followX = approach < 1 ? landingX : followCrest(elapsed, cameraDuration, landingX, touchdownSpeed);
    if (!run.copyExited) {
      const finalOffset = slopeLength + cameraDuration * worldSpeed - (run.x - originX);
      const offset = cameraOffset + (landingX - followX);
      const pan = run.gentleIntro || cameraDone ? 1 : Math.max(0, Math.min(1, offset / Math.max(1, finalOffset)));
      updateCopy(pan);
      run.copyExited = pan === 1;
    }
    if (approach < 1) {
      const crestSize = run.originSize + (size - run.originSize) * progress;
      const x = originX + worldX - cameraOffset;
      const y = run.originY + run.dropDistance * slopeDrop(slopeLength > 0 ? worldX / slopeLength : progress);
      draw(run.player, x, y, size, size, run.angle, crestSize / size);
      return;
    }
    if (!run.landed) {
      run.landed = true;
      revealTrack();
      hud.hidden = false;
      scoreLabel.textContent = "0";
    }
    run.angle = landingAngle + elapsed * spinRate;
    timeLabel.textContent = elapsed.toFixed(1);
    placePlayer(followX, 0);
    if (cameraDone) {
      const lastFrame = run.lastFrame;
      newRound(elapsed);
      run.lastFrame = lastFrame;
    }
  }

  function spawnObstacle() {
    const index = run.sequence < obstacleTypes.length ? run.sequence : Math.floor(Math.random() * obstacleTypes.length);
    const type = obstacleTypes[index];
    const element = document.createElement("div");
    element.className = `kamon-obstacle kamon-${type.name}`;
    sizeSprite(element, type.width, type.height);
    sprites.append(element);
    run.sequence += 1;
    const obstacle = { ...type, element, x: run.width + 45, age: 0, distance: 0, scored: false };
    if (type.name === "asparagus") {
      const groundCenter = run.ground - ringRadius;
      const targetY = groundCenter - (Math.random() < 0.5 ? 0 : jumpHeight);
      const entryY = targetY - 32 - Math.random() * Math.min(130, Math.max(0, targetY - 56));
      obstacle.flight = { targetY, slope: (targetY - entryY) / (run.width - run.x) };
    }
    run.obstacles.push(obstacle);
  }

  function advanceObstacle(obstacle, dt, lift, speed) {
    obstacle.age += dt;
    obstacle.distance += speed * dt;
    obstacle.x -= speed * dt;
    let angle = -obstacle.distance / 14;
    if (obstacle.flight) angle = -Math.PI / 2 - Math.atan(obstacle.flight.slope);
    const halfWidth = (Math.abs(Math.cos(angle)) * obstacle.width + Math.abs(Math.sin(angle)) * obstacle.height) / 2;
    const halfHeight = (Math.abs(Math.sin(angle)) * obstacle.width + Math.abs(Math.cos(angle)) * obstacle.height) / 2;
    const verticalRadius = Math.hypot((Math.sin(angle) * obstacle.width) / 2, (Math.cos(angle) * obstacle.height) / 2);
    let y = run.ground - verticalRadius;
    if (obstacle.name === "tomato") {
      const hop = (obstacle.age / 1.15) % 1;
      y -= 2 * size * 4 * hop * (1 - hop);
    }
    if (obstacle.flight) y = obstacle.flight.targetY - (obstacle.x - run.x) * obstacle.flight.slope;
    obstacle.render = { y, angle };
    const dx = Math.max(0, Math.abs(run.x - obstacle.x) - halfWidth + 3);
    const dy = Math.max(0, Math.abs(run.ground - ringRadius - lift - y) - halfHeight + 3);
    if (dx ** 2 + dy ** 2 < (ringRadius - 4) ** 2) {
      run.phase = "ended";
      help.hidden = true;
      result.hidden = false;
      const tier = barbecueTiers.find(({ max }) => run.score <= max);
      resultIcon.textContent = tier.icon;
      resultText.textContent = `Score ${run.score} · ${run.elapsed.toFixed(1)}s`;
      retry.focus({ preventScroll: true });
      return;
    }
    if (!obstacle.scored && obstacle.x + halfWidth < run.x - ringRadius) {
      obstacle.scored = true;
      scoreLabel.textContent = String(++run.score);
    }
    if (obstacle.x + halfWidth < 0) {
      obstacle.element.remove();
    }
  }

  function advanceObstacles(dt, lift) {
    const difficulty = Math.min(1, run.elapsed / 65);
    const speed = Math.min(310 + 210 * difficulty, (run.width - run.x) / (0.82 - 0.16 * difficulty));
    if (run.elapsed >= run.nextObstacle) {
      spawnObstacle();
      run.nextObstacle = run.elapsed + 1.22 - 0.39 * difficulty;
    }
    for (const obstacle of run.obstacles) {
      advanceObstacle(obstacle, dt, lift, speed);
      if (run.phase === "ended") break;
    }
    run.obstacles = run.obstacles.filter((obstacle) => obstacle.element.isConnected);
  }

  function stepRound(dt) {
    run.elapsed += dt;
    let lift = 0;
    if (run.jumpAge !== null) {
      run.jumpAge += dt;
      const progress = run.jumpAge / 0.7;
      if (progress >= 1) run.jumpAge = null;
      else lift = jumpHeight * 4 * progress * (1 - progress);
    }
    run.lift = lift;
    run.angle += dt * spinRate;
    advanceObstacles(dt, lift);
  }

  function tick(now) {
    if (!run || document.hidden) return;
    const frameTime = run.lastFrame === null ? 0 : (now - run.lastFrame) / 1000;
    run.lastFrame = now;
    if (run.phase === "intro") {
      animateIntro(frameTime);
    } else if (run.phase === "running") {
      // Substep collisions after dropped frames, and paint only once per frame.
      let remaining = Math.min(frameTime, 0.25);
      while (remaining > 0 && run.phase === "running") {
        const dt = Math.min(remaining, 1 / 60);
        stepRound(dt);
        remaining -= dt;
      }
      const time = run.elapsed.toFixed(1);
      if (timeLabel.textContent !== time) timeLabel.textContent = time;
      placePlayer(run.x, run.lift ?? 0);
      for (const obstacle of run.obstacles) {
        if (obstacle.render) draw(obstacle.element, obstacle.x, obstacle.render.y, obstacle.width, obstacle.height, obstacle.render.angle);
      }
    }
    if (run.phase !== "ended") frame = requestAnimationFrame(tick);
  }

  function jump() {
    if (run?.phase === "running" && run.jumpAge === null) run.jumpAge = 0;
  }

  function exitGame() {
    if (!run) return;
    cancelAnimationFrame(frame);
    const { scrollY } = run;
    run = null;
    sprites.replaceChildren();
    game.hidden = hud.hidden = help.hidden = result.hidden = true;
    hero.classList.remove("kamon-playing");
    for (const element of copy) {
      element.inert = false;
      element.style.removeProperty("transform");
      element.style.removeProperty("visibility");
    }
    window.scrollTo({ top: scrollY, behavior: "instant" });
    start.focus({ preventScroll: true });
  }

  start.disabled = false;
  start.addEventListener("click", startGame);
  game.querySelector(".kamon-quit").addEventListener("click", exitGame);
  game.querySelector("[data-exit]").addEventListener("click", exitGame);
  function retryGame() {
    if (run?.phase !== "ended") return;
    newRound();
    frame = requestAnimationFrame(tick);
  }
  retry.addEventListener("click", retryGame);
  field.addEventListener("click", jump);
  document.addEventListener("keydown", (event) => {
    if (!run) return;
    if (event.key === "Escape") {
      event.preventDefault();
      exitGame();
    } else if (run.phase === "ended" && event.key.toLowerCase() === "r" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) retryGame();
    } else if (event.target === field && (event.code === "Space" || event.key === "ArrowUp")) {
      event.preventDefault();
      if (!event.repeat) jump();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!run || run.phase === "ended") return;
    cancelAnimationFrame(frame);
    run.lastFrame = null;
    if (!document.hidden) frame = requestAnimationFrame(tick);
  });
  new ResizeObserver(() => {
    if (!run) return;
    const bounds = hero.getBoundingClientRect();
    if (Math.abs(bounds.width - run.width) > 1 || Math.abs(bounds.height - run.height) > 1) exitGame();
  }).observe(hero);
})();
