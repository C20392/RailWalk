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
  let cabinGroup = null;
  let trainMesh = null;

  let soundEnabled = true;
  let audioCtx = null;

  const player = {
    pos: new THREE.Vector3(-1.8, 3.8, 22),
    yaw: 0,
    pitch: -0.22,
    speed: 7.5
  };

  // approaching | stopped | riding
  let trainState = "approaching";
  let trainTimer = 0;
  let rideDuration = 5.5;
  let rideTargetId = null;

  const joy = { active: false, pointerId: null, dx: 0, dy: 0, maxR: 34 };
  const look = { active: false, pointerId: null, lastX: 0, lastY: 0 };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x4b5c6b);
  scene.fog = new THREE.Fog(0x4b5c6b, 38, 135);

  const camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.1,
    200
  );
  camera.rotation.order = "YXZ";

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x7c8a96, 1.35);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xfff7e6, 0.85);
  dirLight.position.set(12, 24, 14);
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

  function createStationBoardTexture(name, enName, codeNum, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 144);

    // G + 站號徽章
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(24, 24, 78, 112);
    ctx.fillStyle = lineHex;
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("G", 63, 62);
    ctx.font = "bold 44px sans-serif";
    ctx.fillText(codeNum, 63, 118);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.font = "bold 54px sans-serif";
    ctx.fillText(name, 122, 82);
    ctx.font = "600 24px sans-serif";
    ctx.fillText(enName, 124, 126);

    return new THREE.CanvasTexture(canvas);
  }

  function createLedTexture(targetName, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#161b20";
    ctx.fillRect(0, 0, 1024, 128);

    ctx.fillStyle = lineHex;
    ctx.fillRect(24, 28, 72, 72);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 46px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("G", 60, 65);

    ctx.fillStyle = "#7dffb3";
    ctx.textAlign = "left";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText(`往 ${targetName}  NEXT`, 122, 66);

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

  function disposeGroup(grp) {
    if (!grp) return;
    grp.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
    scene.remove(grp);
  }

  function buildTrain(lineColor) {
    const trainGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdce3ea, metalness: 0.55, roughness: 0.3 });
    const darkFrontMat = new THREE.MeshStandardMaterial({ color: 0x1e2730, metalness: 0.3, roughness: 0.4 });
    const blueStripeMat = new THREE.MeshStandardMaterial({ color: 0x1c64b8, roughness: 0.45 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4a3 });
    const destMat = new THREE.MeshBasicMaterial({ color: lineColor });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.55, 52), steelMat);
    body.position.set(0, 1.4, 0);
    const blueBand = new THREE.Mesh(new THREE.BoxGeometry(2.81, 0.42, 52), blueStripeMat);
    blueBand.position.set(0, 1.15, 0);
    trainGroup.add(body, blueBand);

    for (let z = -22; z <= 22; z += 4.2) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.62, 1.9), winMat);
      win.position.set(0, 1.92, z);
      trainGroup.add(win);
    }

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

  function buildEscalatorUnit(zPos) {
    const unit = new THREE.Group();
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x3a434c, roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1e242a, metalness: 0.35, roughness: 0.4 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.5 });

    // 兩道斜向扶梯（不封死成黑箱）
    [-1.15, 1.15].forEach(x => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.32, 12.5), stepMat);
      slope.position.set(x, 1.45, 0);
      slope.rotation.x = -0.34;
      unit.add(slope);

      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 12.6), railMat);
      handrail.position.set(x, 2.35, 0);
      handrail.rotation.x = -0.34;
      unit.add(handrail);
    });

    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.4, 11.5), trimMat);
    sideTrim.position.set(0, 1.2, 0);
    unit.add(sideTrim);

    unit.position.set(0, 0, zPos);
    return unit;
  }

  function buildCabinInterior(targetName, lineHex) {
    disposeGroup(cabinGroup);
    const grp = new THREE.Group();

    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf0e7d5, roughness: 0.75 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.8 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, metalness: 0.7, roughness: 0.25 });
    const lineMat = new THREE.MeshBasicMaterial({ color: lineHex });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 16), floorMat);
    floor.position.set(0, 0, 0);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 16), creamMat);
    ceil.position.set(0, 2.65, 0);
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.65, 16), creamMat);
    wallL.position.set(-1.55, 1.32, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.65, 16), creamMat);
    wallR.position.set(1.55, 1.32, 0);
    grp.add(floor, ceil, wallL, wallR);

    // 燈槽與路線色帶
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 14), lightMat);
    lamp.position.set(0, 2.56, 0);
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 14), lineMat);
    stripeL.position.set(-1.48, 2.28, 0);
    const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 14), lineMat);
    stripeR.position.set(1.48, 2.28, 0);
    grp.add(lamp, stripeL, stripeR);

    // 上方 LED 跑馬燈
    const ledTex = createLedTexture(targetName, lineHex);
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
    const ledPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.34), ledMat);
    ledPlane.position.set(0, 2.25, -4.5);
    grp.add(ledPlane);

    // 金屬吊環與立柱扶手
    for (let z = -5; z <= 4; z += 3) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 10), metalMat);
      pole.position.set(0, 1.25, z);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16), metalMat);
      strap.position.set(0.42, 1.98, z);
      grp.add(pole, strap);
    }

    grp.position.set(0, 80, 0);
    cabinGroup = grp;
    scene.add(grp);
  }

  function buildStation(station) {
    disposeGroup(stationGroup);
    disposeGroup(cabinGroup);
    cabinGroup = null;
    currentStation = station;

    const group = new THREE.Group();
    const len = station.length || 140;
    const width = station.width || 12;
    const height = station.height || 5.6;
    const lineHex = lineData.lineColor || "#008659";
    const lineColor = new THREE.Color(lineHex);

    const floorTex = createTileTexture("#ebe6dc", "#c9c2b6");
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, len), floorMat);
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
    [-width / 2 + 0.7, width / 2 - 0.7].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, len - 2), yellowMat);
      strip.position.set(x, 0.02, 0);
      group.add(strip);
    });

    // 半高式月台門 + 米黃色飾板
    const apgFrameMat = new THREE.MeshStandardMaterial({ color: 0xa6b2bd, metalness: 0.45, roughness: 0.4 });
    const creamPanelMat = new THREE.MeshStandardMaterial({ color: 0xeadcc0, roughness: 0.7 });
    [-width / 2 + 0.18, width / 2 - 0.18].forEach(x => {
      const apgWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.32, len - 4), apgFrameMat);
      apgWall.position.set(x, 0.66, 0);
      const creamBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.8, len - 4), creamPanelMat);
      creamBand.position.set(x, 3.45, 0);
      group.add(apgWall, creamBand);
    });

    // 站名牌：沿月台牆面與扶梯兩側重複分佈
    const codeNum = (station.code || "").replace(/^[A-Z]+/, "") || "11";
    const boardTex = createStationBoardTexture(station.name, station.id.toUpperCase(), codeNum, lineHex);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
    const boardGeo = new THREE.PlaneGeometry(3.4, 1.05);

    for (let z = -len / 2 + 18; z <= len / 2 - 18; z += 26) {
      const bR = new THREE.Mesh(boardGeo, boardMat);
      bR.position.set(width / 2 - 0.42, 3.45, z);
      bR.rotation.y = -Math.PI / 2;

      const bL = new THREE.Mesh(boardGeo, boardMat);
      bL.position.set(-width / 2 + 0.42, 3.45, z);
      bL.rotation.y = Math.PI / 2;

      group.add(bR, bL);
    }

    // 挑高大堂天花板與燈排
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x7b8996, roughness: 0.85 });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(width + 12, 0.35, len + 20), ceilMat);
    ceil.position.set(0, height + 1.4, 0);
    group.add(ceil);

    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
    for (let z = -len / 2 + 10; z <= len / 2 - 10; z += 12) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(width - 2, 0.12, 0.7), lampMat);
      lamp.position.set(0, height + 1.15, z);
      group.add(lamp);
    }

    // 雙向電扶梯（取代黑箱）
    group.add(buildEscalatorUnit(-16));

    // 軌道與列車
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x2c353f, roughness: 0.95 });
    [-width / 2 - 2.7, width / 2 + 2.7].forEach(x => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, len + 50), trackMat);
      bed.position.set(x, -1.15, 0);
      group.add(bed);
    });

    const trainGroup = buildTrain(lineColor);
    trainGroup.position.set(width / 2 + 2.7, -1.05, -len * 0.75);
    group.add(trainGroup);

    stationGroup = group;
    trainMesh = trainGroup;
    scene.add(group);

    // 起始視角：大堂俯瞰月台方向
    player.pos.set(-1.8, 3.8, 22);
    player.yaw = 0;
    player.pitch = -0.22;

    stationNameEl.textContent = `${station.name} ${station.code}`;
    lineDotEl.style.background = lineHex;
    trainState = "approaching";
    trainTimer = 0;
    updateActionHint();
  }

  function updateActionHint() {
    if (!currentStation) return;
    const targetId = currentStation.nextStation || currentStation.prevStation;

    if (trainState === "stopped" && targetId) {
      const target = stationsById[targetId];
      actionBtn.textContent = `搭車前往 ${target ? target.name : targetId}`;
      rideTargetId = targetId;
      actionHint.classList.remove("hidden");
    } else if (trainState === "riding") {
      const target = stationsById[rideTargetId];
      actionBtn.textContent = `車廂行駛前往 ${target ? target.name : ""}…`;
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
    const target = stationsById[rideTargetId];
    trainState = "riding";
    trainTimer = 0;
    rideDuration = 5.5;
    buildCabinInterior(target ? target.name : rideTargetId, lineData.lineColor || "#008659");
    player.pos.set(0, 81.65, 2.5);
    player.yaw = 0;
    player.pitch = 0;
    trainStatusEl.textContent = `車廂行駛前往 ${target ? target.name : ""}…`;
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
        // 車廂內微幅晃動感
        player.pos.x = Math.sin(now * 0.009) * 0.06;
        player.pos.y = 81.65 + Math.cos(now * 0.014) * 0.025;
        if (trainTimer >= rideDuration) {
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
        player.pos.y = Math.max(1.7, Math.min(4.2, player.pos.y));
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
