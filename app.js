(() => {
  const DATA_URL = "g.json";
  const EYE_Y = 1.62;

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
  let currentDirection = "xindian";
  let stationGroup = null;
  let trainCabin = null;
  let trainMesh = null;

  let soundEnabled = true;
  let audioCtx = null;

  const player = {
    pos: new THREE.Vector3(-1.5, EYE_Y, 16),
    yaw: 0,
    pitch: 0,
    speed: 6.8
  };

  let trainState = "approaching";
  let trainTimer = 0;
  let rideDuration = 5.5;
  let rideTargetId = null;
  let cabinBounds = null;
  let doorOpenAmount = 0;
  let melodyPlayedForStop = false;

  const joy = { active: false, pointerId: null, dx: 0, dy: 0, maxR: 34 };
  const look = { active: false, pointerId: null, lastX: 0, lastY: 0 };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a4752);
  scene.fog = new THREE.Fog(0x3a4752, 34, 125);

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.rotation.order = "YXZ";

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const envCanvas = document.createElement("canvas");
envCanvas.width = 512;
envCanvas.height = 256;
const envCtx = envCanvas.getContext("2d");

const envGrad = envCtx.createLinearGradient(0, 0, 0, 256);
envGrad.addColorStop(0.0, "#eef6ff");
envGrad.addColorStop(0.32, "#ffffff");
envGrad.addColorStop(0.5, "#6b737b");
envGrad.addColorStop(0.72, "#d8d2c7");
envGrad.addColorStop(1.0, "#3b4248");
envCtx.fillStyle = envGrad;
envCtx.fillRect(0, 0, 512, 256);

// 模擬天花板橫向燈槽反光條
envCtx.fillStyle = "rgba(255, 255, 255, 0.9)";
for (let x = 24; x < 512; x += 64) {
  envCtx.fillRect(x, 28, 28, 34);
}

const envTex = new THREE.CanvasTexture(envCanvas);
envTex.mapping = THREE.EquirectangularReflectionMapping;
envTex.colorSpace = THREE.SRGBColorSpace;
scene.environment = envTex;
scene.environmentIntensity = 1.15;
  
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x6b7a86, 1.3));
  const dirLight = new THREE.DirectionalLight(0xfff7e6, 0.8);
  dirLight.position.set(10, 22, 12);
  scene.add(dirLight);

  function resolveDirection(station) {
    const dirs = station.directions || {};
    const cfg = dirs[currentDirection] || dirs.xindian || dirs.songshan || null;
    const targetId = cfg && Object.prototype.hasOwnProperty.call(cfg, "nextStation")
      ? cfg.nextStation
      : (station.nextStation || station.prevStation || null);
    return { cfg, targetId };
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

  function updateActionHint() {
    if (!currentStation) return;
    const target = stationsById[rideTargetId];
    if (trainState === "stopped" && rideTargetId) {
      actionBtn.textContent = `車門已開・走入車廂前往 ${target ? target.name : rideTargetId}`;
      actionHint.classList.remove("hidden");
    } else if (trainState === "inside_riding") {
      actionBtn.textContent = `行駛前往 ${target ? target.name : ""}…`;
      actionHint.classList.remove("hidden");
    } else {
      actionHint.classList.add("hidden");
    }
  }

  function buildStation(station) {
    if (!window.RailWalkStation || !window.RailWalkCabin) {
      throw new Error("缺少 station-builder.js 或 train-cabin.js");
    }
    disposeGroup(stationGroup);
    currentStation = station;
    cabinBounds = null;
    doorOpenAmount = 0;
    melodyPlayedForStop = false;

    const lineHex = lineData.lineColor || "#008659";
    const { cfg: dirCfg, targetId } = resolveDirection(station);
    const targetName = stationsById[targetId]?.name || dirCfg?.label || "終點";

    const group = window.RailWalkStation.buildStation({ station, lineHex, targetName });
    const width = station.width || 12;
    const len = station.length || 140;
    const cabin = window.RailWalkCabin.createTrain({
      lineColor: new THREE.Color(lineHex),
      lineHex,
      targetName
    });
    cabin.mesh.position.set(width / 2 + 1.9, -1.05, -len * 0.75);
    group.add(cabin.mesh);

    stationGroup = group;
    trainCabin = cabin;
    trainMesh = cabin.mesh;
    scene.add(group);

    const sp = station.spawn || {};
    player.pos.set(sp.x ?? -1.5, EYE_Y, sp.z ?? 16);
    player.yaw = sp.yaw ?? 0;
    player.pitch = sp.pitch ?? 0;

    stationNameEl.textContent = `${station.name} ${station.code}`;
    lineDotEl.style.background = lineHex;
    trainState = "approaching";
    trainTimer = 0;
    rideTargetId = targetId;
    trainStatusEl.textContent = "列車進站中…";
    updateActionHint();
  }

  function bindMenuItems() {
    const items = sideMenu.querySelectorAll(".menu-item");
    if (items.length > 0) {
      items.forEach(btn => {
        const id = btn.dataset.station;
        const st = stationsById[id];
        if (!st) return;
        btn.textContent = `${st.name} (${st.code})`;
        btn.addEventListener("click", () => {
          sideMenu.classList.add("hidden");
          buildStation(st);
        });
      });
      return;
    }
    const section = sideMenu.querySelector(".menu-section");
    if (!section) return;
    lineData.stations.forEach(st => {
      const btn = document.createElement("button");
      btn.className = "menu-item";
      btn.dataset.station = st.id;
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
    if (trainState !== "stopped" || !trainMesh) return;
    const targetX = trainMesh.position.x - 0.6;
    const targetZ = trainMesh.position.z;
    player.yaw = Math.atan2(-(targetX - player.pos.x), -(targetZ - player.pos.z));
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

  function clampEscalators(pos, station) {
    const list = station.escalators || [];
    for (const esc of list) {
      const ez = esc.z ?? 0;
      const ex = esc.x ?? 0;
      const halfLen = (Math.min(esc.length || 8, 8.5) / 2) + 1.4;
      const halfW = 2.0;
      if (Math.abs(pos.x - ex) < halfW && Math.abs(pos.z - ez) < halfLen) {
        pos.z = pos.z < ez ? ez - halfLen : ez + halfLen;
      }
    }
  }

  let prevTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (currentStation && trainMesh && trainCabin) {
      const len = currentStation.length || 140;
      const halfW = (currentStation.width || 12) / 2 - 1.1;
      const halfL = len / 2 - 2;

      if (trainState === "approaching") {
        doorOpenAmount = Math.max(0, doorOpenAmount - dt * 2);
        trainMesh.position.z += dt * 32;
        trainStatusEl.textContent = "列車進站中…";
        if (trainMesh.position.z >= -24 && !melodyPlayedForStop) {
          melodyPlayedForStop = true;
          playArrivalMelody(lineData.arrivalMelody);
        }
        if (trainMesh.position.z >= 0) {
          trainMesh.position.z = 0;
          trainState = "stopped";
          trainTimer = 0;
          trainStatusEl.textContent = "列車已停靠（可走入車廂）";
          updateActionHint();
        }
      } else if (trainState === "stopped") {
        doorOpenAmount = Math.min(1, doorOpenAmount + dt * 1.8);
        trainTimer += dt;

        const tx = trainMesh.position.x;
        const tz = trainMesh.position.z;
        if (player.pos.x > tx - 1.15 && Math.abs(player.pos.z - tz) < 1.1 && rideTargetId) {
          trainState = "inside_riding";
          trainTimer = 0;
          rideDuration = Math.min(8, Math.max(4, (currentStation.travelTimeSec || 16) * 0.35));
          cabinBounds = { minX: tx - 1.25, maxX: tx + 1.25, minZ: tz - 15.5, maxZ: tz + 15.5 };
          trainStatusEl.textContent = `已進入車廂・前往 ${stationsById[rideTargetId]?.name || ""}…`;
          updateActionHint();
        } else if (trainTimer > 45) {
          trainMesh.position.z = -len * 0.75;
          trainState = "approaching";
          trainTimer = 0;
          updateActionHint();
        }
      } else if (trainState === "inside_riding") {
        doorOpenAmount = Math.max(0, doorOpenAmount - dt * 2.5);
        trainTimer += dt;
        const sway = Math.sin(now * 0.01) * 0.025;
        player.pos.x = Math.max(cabinBounds.minX, Math.min(cabinBounds.maxX, player.pos.x + sway));
        player.pos.y = EYE_Y + Math.cos(now * 0.015) * 0.02;
        if (trainTimer >= rideDuration) {
          const nextSt = stationsById[rideTargetId];
          rideTargetId = null;
          if (nextSt) buildStation(nextSt);
        }
      }

      trainCabin.setDoorOpen(doorOpenAmount);

      if (Math.abs(joy.dx) > 0.04 || Math.abs(joy.dy) > 0.04) {
        const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
        const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
        player.pos.addScaledVector(forward, -joy.dy * player.speed * dt);
        player.pos.addScaledVector(right, joy.dx * player.speed * dt);

        if (trainState === "inside_riding" && cabinBounds) {
          player.pos.x = Math.max(cabinBounds.minX, Math.min(cabinBounds.maxX, player.pos.x));
          player.pos.z = Math.max(cabinBounds.minZ, Math.min(cabinBounds.maxZ, player.pos.z));
        } else {
          const canEnterDoor = trainState === "stopped" && Math.abs(player.pos.z - trainMesh.position.z) < 1.1;
          const maxX = canEnterDoor ? trainMesh.position.x + 1.0 : halfW;
          player.pos.x = Math.max(-halfW, Math.min(maxX, player.pos.x));
          player.pos.z = Math.max(-halfL, Math.min(halfL, player.pos.z));
          clampEscalators(player.pos, currentStation);
        }
        player.pos.y = EYE_Y;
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
      bindMenuItems();
      buildStation(data.stations[0]);
      requestAnimationFrame(animate);
    })
        .catch(err => {
      console.error(err);
      trainStatusEl.textContent = `載入失敗：${err.name} - ${err.message}`;
    });
})();
