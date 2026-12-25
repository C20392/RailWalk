(() => {
  const DATA_URL = "g.json";
  const container = document.getElementById("canvas-container");
  const stationNameEl = document.getElementById("station-name");
  const lineDotEl = document.getElementById("line-dot");
  const trainStatusEl = document.getElementById("train-status");
  const menuBtn = document.getElementById("menu-btn");
  const closeMenuBtn = document.getElementById("close-menu-btn");
  const sideMenu = document.getElementById("side-menu");
  const soundBtn = document.getElementById("sound-btn");
  const actionHint = document.getElementById("action-hint");
  const actionBtn = document.getElementById("action-btn");

  const joystickZone = document.getElementById("joystick-zone");
  const joystickStick = document.getElementById("joystick-stick");

  let lineData = null;
  let stationsById = {};
  let currentStation = null;
  let stationGroup = null;
  let trainMesh = null;

  let soundEnabled = true;
  let audioCtx = null;

  const player = {
    pos: new THREE.Vector3(-1.4, 1.7, 16),
    yaw: 0,
    pitch: 0,
    speed: 6.5
  };

  let trainState = "approaching";
  let trainTimer = 0;
  let rideTargetId = null;

  const joy = { active: false, pointerId: null, dx: 0, dy: 0, maxR: 34 };
  const look = { active: false, pointerId: null, lastX: 0, lastY: 0 };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x28333d);
  scene.fog = new THREE.Fog(0x28333d, 28, 115);

  const camera = new THREE.PerspectiveCamera(
    68,
    window.innerWidth / window.innerHeight,
    0.1,
    180
  );
  camera.rotation.order = "YXZ";

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x4b5863, 1.15);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xfff8eb, 0.75);
  dirLight.position.set(10, 20, 12);
  scene.add(dirLight);

  function createTileTexture(baseHex, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 65);
    return tex;
  }

  function createStationBoardTexture(name, sub, codeNum, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 140;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 512, 140);

    // 圓角代號徽章
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(24, 24, 76, 92);
    ctx.fillStyle = lineHex;
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("G", 62, 56);
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(codeNum, 62, 98);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.font = "bold 46px sans-serif";
    ctx.fillText(name, 120, 74);
    ctx.font = "600 22px sans-serif";
    ctx.fillText(sub, 122, 112);

    return new THREE.CanvasTexture(canvas);
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playArrivalMelody(melodyId) {
    const ctx = ensureAudio();
    if (!ctx) return;

    const notes = melodyId === "taipei_g"
      ? [
          { f: 659.25, t: 0.0, d: 0.16 },
          { f: 783.99, t: 0.18, d: 0.16 },
          { f: 987.77, t: 0.36, d: 0.22 },
          { f: 880.0, t: 0.62, d: 0.16 },
          { f: 783.99, t: 0.80, d: 0.32 }
        ]
      : [
          { f: 523.25, t: 0.0, d: 0.18 },
          { f: 659.25, t: 0.2, d: 0.18 },
          { f: 783.99, t: 0.4, d: 0.3 }
        ];

    const now = ctx.currentTime;
    notes.forEach(n => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.11, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  function clearCurrentStation() {
    if (!stationGroup) return;
    stationGroup.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
    scene.remove(stationGroup);
    stationGroup = null;
    trainMesh = null;
  }

  function buildTrain(lineColor) {
    const trainGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, metalness: 0.55, roughness: 0.3 });
    const darkFrontMat = new THREE.MeshStandardMaterial({ color: 0x1e2730, metalness: 0.3, roughness: 0.4 });
    const blueStripeMat = new THREE.MeshStandardMaterial({ color: 0x1c64b8, roughness: 0.45 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4a3 });
    const destMat = new THREE.MeshBasicMaterial({ color: lineColor });

    // 車身與藍色腰帶
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.55, 52), steelMat);
    body.position.set(0, 1.4, 0);
    const blueBand = new THREE.Mesh(new THREE.BoxGeometry(2.81, 0.42, 52), blueStripeMat);
    blueBand.position.set(0, 1.15, 0);
    trainGroup.add(body, blueBand);

    // 車窗帶
    for (let z = -22; z <= 22; z += 4.2) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.62, 1.9), winMat);
      win.position.set(0, 1.92, z);
      trainGroup.add(win);
    }

    // 車頭（朝 +Z 進站方向）
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.68, 2.45, 1.4), darkFrontMat);
    nose.position.set(0, 1.38, 26.5);
    const destSign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 0.1), destMat);
    destSign.position.set(0, 2.28, 27.22);
    const lampL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.1), lampMat);
    lampL.position.set(-0.92, 0.9, 27.22);
    const lampR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.1), lampMat);
    lampR.position.set(0.92, 0.9, 27.22);
    trainGroup.add(nose, destSign, lampL, lampR);

    return trainGroup;
  }

  function buildStation(station) {
    clearCurrentStation();
    currentStation = station;

    const group = new THREE.Group();
    const len = station.length || 140;
    const width = station.width || 12;
    const height = station.height || 4.8;
    const lineHex = lineData.lineColor || "#008659";
    const lineColor = new THREE.Color(lineHex);

    // 淺色磁磚月台
    const floorTex = createTileTexture("#e6e2d8", "#c4beb2");
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, len), floorMat);
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    // 黃色警戒線
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
    [-width / 2 + 0.7, width / 2 - 0.7].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, len - 2), yellowMat);
      strip.position.set(x, 0.02, 0);
      group.add(strip);
    });

    // 半高式月台門 (APG) 與米黃色飾板牆帶
    const apgFrameMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.45, roughness: 0.4 });
    const apgGlassMat = new THREE.MeshStandardMaterial({
      color: 0xcfe6f2,
      transparent: true,
      opacity: 0.26,
      roughness: 0.15
    });
    const creamPanelMat = new THREE.MeshStandardMaterial({ color: 0xe6d8b5, roughness: 0.7 });

    [-width / 2 + 0.18, width / 2 - 0.18].forEach(x => {
      const apgWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.35, len - 4), apgFrameMat);
      apgWall.position.set(x, 0.68, 0);
      const apgGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, len - 6), apgGlassMat);
      apgGlass.position.set(x, 1.15, 0);
      const creamBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, len - 4), creamPanelMat);
      creamBand.position.set(x, 3.05, 0);
      group.add(apgWall, apgGlass, creamBand);
    });

    // 站名牌（對齊參考圖綠底樣式）
    const codeNum = (station.code || "").replace(/^[A-Z]+/, "") || "11";
    const boardTex = createStationBoardTexture(station.name, station.id.toUpperCase(), codeNum, lineHex);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
    const boardGeo = new THREE.PlaneGeometry(5.6, 1.45);
    const boardR = new THREE.Mesh(boardGeo, boardMat);
    boardR.position.set(width / 2 - 0.42, 3.05, 4);
    boardR.rotation.y = -Math.PI / 2;
    group.add(boardR);

    // 天花板與燈排
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x5c6873, roughness: 0.85 });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(width + 12, 0.35, len + 20), ceilMat);
    ceil.position.set(0, height + 0.6, 0);
    group.add(ceil);

    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
    for (let z = -len / 2 + 10; z <= len / 2 - 10; z += 12) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(width - 2, 0.12, 0.7), lampMat);
      lamp.position.set(0, height + 0.35, z);
      group.add(lamp);
    }

    // 月台中央電扶梯／樓梯井（對齊小南門站平面與剖面圖）
    const stairBodyMat = new THREE.MeshStandardMaterial({ color: 0x454f59, roughness: 0.7 });
    const handrailMat = new THREE.MeshStandardMaterial({ color: 0x1f262d, roughness: 0.4 });
    const escalator = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 13), stairBodyMat);
    escalator.position.set(0, 1.25, -14);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 13.2), handrailMat);
    railL.position.set(-1.65, 2.55, -14);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 13.2), handrailMat);
    railR.position.set(1.65, 2.55, -14);
    group.add(escalator, railL, railR);

    // 兩側軌道
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x262f38, roughness: 0.95 });
    [-width / 2 - 2.7, width / 2 + 2.7].forEach(x => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, len + 50), trackMat);
      bed.position.set(x, -1.15, 0);
      group.add(bed);
    });

    // 列車模型
    const trainGroup = buildTrain(lineColor);
    trainGroup.position.set(width / 2 + 2.7, -1.05, -len * 0.75);
    group.add(trainGroup);

    stationGroup = group;
    trainMesh = trainGroup;
    scene.add(group);

    player.pos.set(-1.4, 1.7, 16);
    player.yaw = 0;
    player.pitch = 0;

    stationNameEl.textContent = `${station.name} ${station.code}`;
    lineDotEl.style.background = lineHex;
    trainState = "approaching";
    trainTimer = 0;
    updateActionHint();
  }

  function updateActionHint() {
    if (!currentStation) return;
    const nextId = currentStation.nextStation;
    const prevId = currentStation.prevStation;

    if (trainState === "stopped" && (nextId || prevId)) {
      const targetId = nextId || prevId;
      const target = stationsById[targetId];
      actionBtn.textContent = `搭車前往 ${target ? target.name : targetId}`;
      rideTargetId = targetId;
      actionHint.classList.remove("hidden");
    } else if (trainState === "riding") {
      const target = stationsById[rideTargetId];
      actionBtn.textContent = `行駛前往 ${target ? target.name : ""}…`;
      actionHint.classList.remove("hidden");
    } else {
      actionHint.classList.add("hidden");
    }
  }

  function buildMenu() {
    const existing = sideMenu.querySelectorAll(".menu-item");
    existing.forEach(el => el.remove());

    const section = sideMenu.querySelector(".menu-section");
    const label = section.querySelector(".menu-label");
    label.textContent = `${lineData.lineName} (${lineData.lineCode})`;

    lineData.stations.forEach(st => {
      const btn = document.createElement("button");
      btn.className = "menu-item";
      btn.textContent = `${st.name} (${st.code})`;
      btn.addEventListener("click", () => {
        sideMenu.classList.add("hidden");
        buildStation(st);
      });
      section.appendChild(btn);
    });
  }

  menuBtn.addEventListener("click", () => sideMenu.classList.remove("hidden"));
  closeMenuBtn.addEventListener("click", () => sideMenu.classList.add("hidden"));

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) ensureAudio();
  });

  actionBtn.addEventListener("click", () => {
    if (trainState !== "stopped" || !rideTargetId) return;
    trainState = "riding";
    trainTimer = 0;
    trainStatusEl.textContent = `行駛前往 ${stationsById[rideTargetId]?.name || ""}…`;
    updateActionHint();
  });

  joystickZone.addEventListener("pointerdown", e => {
    e.preventDefault();
    ensureAudio();
    joy.active = true;
    joy.pointerId = e.pointerId;
    joystickZone.setPointerCapture(e.pointerId);
    updateJoystick(e);
  });

  joystickZone.addEventListener("pointermove", e => {
    if (!joy.active || e.pointerId !== joy.pointerId) return;
    updateJoystick(e);
  });

  const resetJoystick = () => {
    joy.active = false;
    joy.pointerId = null;
    joy.dx = 0;
    joy.dy = 0;
    joystickStick.style.transform = "translate(0px, 0px)";
  };
  joystickZone.addEventListener("pointerup", resetJoystick);
  joystickZone.addEventListener("pointercancel", resetJoystick);

  function updateJoystick(e) {
    const rect = joystickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > joy.maxR) {
      dx = (dx / dist) * joy.maxR;
      dy = (dy / dist) * joy.maxR;
    }
    joy.dx = dx / joy.maxR;
    joy.dy = dy / joy.maxR;
    joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  renderer.domElement.addEventListener("pointerdown", e => {
    if (e.target !== renderer.domElement) return;
    ensureAudio();
    look.active = true;
    look.pointerId = e.pointerId;
    look.lastX = e.clientX;
    look.lastY = e.clientY;
  });

  renderer.domElement.addEventListener("pointermove", e => {
    if (!look.active || e.pointerId !== look.pointerId) return;
    const dx = e.clientX - look.lastX;
    const dy = e.clientY - look.lastY;
    look.lastX = e.clientX;
    look.lastY = e.clientY;
    player.yaw -= dx * 0.0055;
    player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - dy * 0.0055));
  });

  const endLook = () => {
    look.active = false;
    look.pointerId = null;
  };
  renderer.domElement.addEventListener("pointerup", endLook);
  renderer.domElement.addEventListener("pointercancel", endLook);

  let prevTime = performance.now();
  let melodyPlayedForStop = false;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (currentStation && trainMesh) {
      const len = currentStation.length || 140;
      const halfW = (currentStation.width || 12) / 2 - 1.1;
      const halfL = len / 2 - 2;

      if (trainState === "approaching") {
        trainMesh.position.z += dt * 32;
        trainStatusEl.textContent = "列車進站中…";
        if (trainMesh.position.z >= -24 && !melodyPlayedForStop) {
          melodyPlayedForStop = true;
          playArrivalMelody(lineData.arrivalMelody);
        }
        if (trainMesh.position.z >= 0) {
          trainMesh.position.z = 0;
          trainState = "stopped";
          trainStatusEl.textContent = "列車已停靠";
          updateActionHint();
        }
      } else if (trainState === "stopped") {
        trainTimer += dt;
        if (trainTimer > 28) {
          melodyPlayedForStop = false;
          trainMesh.position.z = -len * 0.75;
          trainState = "approaching";
          trainTimer = 0;
          updateActionHint();
        }
      } else if (trainState === "riding") {
        trainTimer += dt;
        const duration = Math.max(4, (currentStation.travelTimeSec || 18) * 0.35);
        player.pos.lerp(new THREE.Vector3((currentStation.width || 12) / 2 + 2.7, 1.7, 0), dt * 2.5);
        if (trainTimer >= duration) {
          const nextSt = stationsById[rideTargetId];
          rideTargetId = null;
          melodyPlayedForStop = false;
          if (nextSt) buildStation(nextSt);
        }
      }

      if (trainState !== "riding" && (Math.abs(joy.dx) > 0.04 || Math.abs(joy.dy) > 0.04)) {
        const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
        const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
        player.pos.addScaledVector(forward, -joy.dy * player.speed * dt);
        player.pos.addScaledVector(right, joy.dx * player.speed * dt);
        player.pos.x = Math.max(-halfW, Math.min(halfW, player.pos.x));
        player.pos.z = Math.max(-halfL, Math.min(halfL, player.pos.z));
      }

      camera.position.copy(player.pos);
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
    }

    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  fetch(DATA_URL)
    .then(res => {
      if (!res.ok) throw new Error("無法載入 g.json");
      return res.json();
    })
    .then(data => {
      lineData = data;
      stationsById = Object.fromEntries(data.stations.map(s => [s.id, s]));
      buildMenu();
      buildStation(data.stations[0]);
      requestAnimationFrame(animate);
    })
    .catch(err => {
      trainStatusEl.textContent = `載入失敗：${err.message}`;
    });
})();
