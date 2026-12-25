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

  // 聲音狀態（Web Audio API）
  let soundEnabled = true;
  let audioCtx = null;

  // 玩家位置與視角
  const player = {
    pos: new THREE.Vector3(0, 1.7, 0),
    yaw: 0,
    pitch: 0,
    speed: 6.5
  };

  // 列車狀態：approaching | stopped | riding
  let trainState = "approaching";
  let trainTimer = 0;
  let rideTargetId = null;

  // 搖桿與滑動轉視角
  const joy = { active: false, pointerId: null, dx: 0, dy: 0, maxR: 34 };
  const look = { active: false, pointerId: null, lastX: 0, lastY: 0 };

  // Three.js 初始化
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcddae6);
  scene.fog = new THREE.Fog(0xcddae6, 26, 105);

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

  // 光源
  const hemiLight = new THREE.HemisphereLight(0xf8fbff, 0x7c8f9e, 1.15);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
  dirLight.position.set(10, 22, 12);
  scene.add(dirLight);

  // 動態產生磁磚貼圖（免外部圖檔）
  function createTileTexture(baseHex, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 64) {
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
    tex.repeat.set(6, 40);
    return tex;
  }

  // 動態產生站名牌貼圖
  function createSignTexture(title, code, bgHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 26);
    ctx.fillRect(0, 108, 512, 20);
    ctx.fillStyle = bgHex;
    ctx.fillRect(24, 42, 84, 52);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(code, 66, 68);
    ctx.fillStyle = "#1f2d3d";
    ctx.font = "bold 46px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(title, 128, 70);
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

  function buildStation(station) {
    clearCurrentStation();
    currentStation = station;

    const group = new THREE.Group();
    const len = station.length || 140;
    const width = station.width || 12;
    const height = station.height || 4.6;
    const lineHex = lineData.lineColor || "#008659";
    const lineColor = new THREE.Color(lineHex);

    // 月台磁磚地面
    const floorTex = createTileTexture(station.floorColor || "#cfd6dc", "#b5c0ca");
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, len), floorMat);
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    // 黃色警戒線（兩側）
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
    [-width / 2 + 0.75, width / 2 - 0.75].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, len - 2), lineMat);
      strip.position.set(x, 0.02, 0);
      group.add(strip);
    });

    // 月台門 (PSD) - 玻璃與金屬門框
    const psdFrameMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, metalness: 0.3, roughness: 0.4 });
    const psdGlassMat = new THREE.MeshStandardMaterial({
      color: 0xaad4ec,
      transparent: true,
      opacity: 0.32,
      roughness: 0.15
    });
    const psdStripeMat = new THREE.MeshBasicMaterial({ color: lineColor });

    [-width / 2 + 0.15, width / 2 - 0.15].forEach(x => {
      // 上方導軌色帶
      const header = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, len - 2), psdFrameMat);
      header.position.set(x, 2.25, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, len - 2), psdStripeMat);
      stripe.position.set(x, 2.18, 0);
      group.add(header, stripe);

      // 連續玻璃與立柱
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, len - 4), psdGlassMat);
      glass.position.set(x, 1.05, 0);
      group.add(glass);

      for (let z = -len / 2 + 6; z <= len / 2 - 6; z += 8) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.3, 0.18), psdFrameMat);
        post.position.set(x, 1.15, z);
        group.add(post);
      }
    });

    // 外側軌道牆面（隧道感）
    const outerWallMat = new THREE.MeshStandardMaterial({ color: 0x2c3640, roughness: 0.9 });
    [-width / 2 - 5.2, width / 2 + 5.2].forEach(x => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, height + 2, len + 20), outerWallMat);
      wall.position.set(x, height / 2 - 0.5, 0);
      group.add(wall);
    });

    // 天花板與格柵樑柱
    const ceilMat = new THREE.MeshStandardMaterial({ color: station.wallColor || "#e9efe8", roughness: 0.85 });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(width + 11, 0.3, len + 20), ceilMat);
    ceil.position.set(0, height, 0);
    group.add(ceil);

    const beamMat = new THREE.MeshStandardMaterial({ color: 0xbec8d1, roughness: 0.7 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let z = -len / 2 + 8; z <= len / 2 - 8; z += 12) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 10, 0.28, 0.45), beamMat);
      beam.position.set(0, height - 0.22, z);
      group.add(beam);

      const lampL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 4.2), lightMat);
      lampL.position.set(-width / 4, height - 0.18, z);
      const lampR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 4.2), lightMat);
      lampR.position.set(width / 4, height - 0.18, z);
      group.add(lampL, lampR);
    }

    // 月台柱子＋站名牌
    const pillarMat = new THREE.MeshStandardMaterial({ color: station.pillarColor || lineColor, roughness: 0.45 });
    const signTex = createSignTexture(station.name, station.code, lineHex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signGeo = new THREE.PlaneGeometry(2.6, 0.65);

    for (let z = -len / 2 + 16; z <= len / 2 - 16; z += 24) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, height, 0.95), pillarMat);
      pillar.position.set(0, height / 2, z);
      group.add(pillar);

      // 柱面兩側懸掛站名牌
      const signFront = new THREE.Mesh(signGeo, signMat);
      signFront.position.set(0, 2.7, z + 0.5);
      const signBack = new THREE.Mesh(signGeo, signMat);
      signBack.position.set(0, 2.7, z - 0.5);
      signBack.rotation.y = Math.PI;
      group.add(signFront, signBack);
    }

    // 樓梯／電扶梯井（增加西門／小南門站體層次感）
    const stairRailMat = new THREE.MeshStandardMaterial({ color: 0x7b8d9e, metalness: 0.4, roughness: 0.35 });
    const stairBox = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 8.5), stairRailMat);
    stairBox.position.set(0, 0.52, -6);
    group.add(stairBox);

    // 兩側軌道
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x2f3b46, roughness: 0.95 });
    [-width / 2 - 2.6, width / 2 + 2.6].forEach(x => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, len + 40), trackMat);
      bed.position.set(x, -1.1, 0);
      group.add(bed);
    });

    // 列車模型（停靠在右側軌道月台門外）
    const trainGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, metalness: 0.25, roughness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: lineColor, roughness: 0.4 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0x283747 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.75, 48), bodyMat);
    body.position.set(0, 1.45, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.34, 48), stripeMat);
    stripe.position.set(0, 2.25, 0);
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.72, 44), winMat);
    winStrip.position.set(0, 1.55, 0);
    trainGroup.add(body, stripe, winStrip);
    trainGroup.position.set(width / 2 + 2.6, -1.0, -len);
    group.add(trainGroup);

    stationGroup = group;
    trainMesh = trainGroup;
    scene.add(group);

    // 重置玩家位置
    player.pos.set(-1.8, 1.7, 14);
    player.yaw = 0;
    player.pitch = 0;

    // 更新 UI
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

  // UI 事件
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

  // 虛擬搖桿（左下角）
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

  // 單指滑動轉視角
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

  // 主迴圈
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
        trainMesh.position.z += dt * 36;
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
          trainMesh.position.z = -len;
          trainState = "approaching";
          trainTimer = 0;
          updateActionHint();
        }
      } else if (trainState === "riding") {
        trainTimer += dt;
        const duration = Math.max(4, (currentStation.travelTimeSec || 18) * 0.35);
        player.pos.lerp(new THREE.Vector3((currentStation.width || 12) / 2 + 2.6, 1.7, 0), dt * 2.5);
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

  // 載入資料並啟動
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
