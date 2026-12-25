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
  scene.background = new THREE.Color(0xdbe8f4);
  scene.fog = new THREE.Fog(0xdbe8f4, 24, 95);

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
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x8ea3b8, 1.15);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.7);
  dirLight.position.set(12, 20, 10);
  scene.add(dirLight);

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

    // 簡化合成旋律（可用於各線辨識，不依賴外部音檔）
    const notes = melodyId === "taipei_g"
      ? [
          { f: 659.25, t: 0.0, d: 0.16 }, // E5
          { f: 783.99, t: 0.18, d: 0.16 }, // G5
          { f: 987.77, t: 0.36, d: 0.22 }, // B5
          { f: 880.0, t: 0.62, d: 0.16 }, // A5
          { f: 783.99, t: 0.80, d: 0.32 }  // G5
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
    const height = station.height || 4.2;
    const lineColor = new THREE.Color(lineData.lineColor || "#008659");

    // 月台地面
    const floorMat = new THREE.MeshStandardMaterial({ color: station.floorColor || "#d7dce0", roughness: 0.8 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, len), floorMat);
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    // 黃色警戒線（兩側）
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
    [-width / 2 + 0.7, width / 2 - 0.7].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, len - 4), lineMat);
      strip.position.set(x, 0.02, 0);
      group.add(strip);
    });

    // 天花板與燈帶
    const ceilMat = new THREE.MeshStandardMaterial({ color: station.wallColor || "#e9efe8", roughness: 0.9 });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(width + 8, 0.3, len + 16), ceilMat);
    ceil.position.set(0, height, 0);
    group.add(ceil);

    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let z = -len / 2 + 10; z <= len / 2 - 10; z += 16) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 4.5), lightMat);
      lamp.position.set(0, height - 0.18, z);
      group.add(lamp);
    }

    // 月台柱子
    const pillarMat = new THREE.MeshStandardMaterial({ color: station.pillarColor || lineColor, roughness: 0.5 });
    for (let z = -len / 2 + 14; z <= len / 2 - 14; z += 22) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, height, 0.8), pillarMat);
      pillar.position.set(0, height / 2, z);
      group.add(pillar);
    }

    // 兩側軌道
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.9 });
    [-width / 2 - 2.6, width / 2 + 2.6].forEach(x => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, len + 40), trackMat);
      bed.position.set(x, -1.1, 0);
      group.add(bed);
    });

    // 列車模型（停靠在右側軌道）
    const trainGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.25, roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: lineColor, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.7, 46), bodyMat);
    body.position.set(0, 1.45, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.35, 46), stripeMat);
    stripe.position.set(0, 2.25, 0);
    trainGroup.add(body, stripe);
    trainGroup.position.set(width / 2 + 2.6, -1.0, -len);
    group.add(trainGroup);

    stationGroup = group;
    trainMesh = trainGroup;
    scene.add(group);

    // 重置玩家位置
    player.pos.set(-1.5, 1.7, 12);
    player.yaw = 0;
    player.pitch = 0;

    // 更新 UI
    stationNameEl.textContent = `${station.name} ${station.code}`;
    lineDotEl.style.background = lineData.lineColor || "#008659";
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
