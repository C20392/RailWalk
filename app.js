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
  let doorLeft = null;
  let doorRight = null;
  let doorOpenAmount = 0;

  let soundEnabled = true;
  let audioCtx = null;

  const EYE_Y = 1.7;
  const player = {
    pos: new THREE.Vector3(-1.5, EYE_Y, 16),
    yaw: 0,
    pitch: 0,
    speed: 6.8
  };

  // approaching | stopped | inside_riding
  let trainState = "approaching";
  let trainTimer = 0;
  let rideDuration = 5.5;
  let rideTargetId = null;
  let cabinBounds = null;

  const joy = { active: false, pointerId: null, dx: 0, dy: 0, maxR: 34 };
  const look = { active: false, pointerId: null, lastX: 0, lastY: 0 };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a4752);
  scene.fog = new THREE.Fog(0x3a4752, 34, 125);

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

  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x6b7a86, 1.3);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xfff7e6, 0.8);
  dirLight.position.set(10, 22, 12);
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

  function createScreenTexture(stationName, targetName, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#10202e";
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(`${stationName}  資訊顯示器`, 20, 36);

    ctx.fillStyle = "#8ce99a";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(`往 ${targetName || "終點"}`, 24, 118);

    ctx.fillStyle = "#dce8f2";
    ctx.font = "24px sans-serif";
    ctx.fillText("請於黃線後方候車・走入車廂即可搭車", 24, 178);

    return new THREE.CanvasTexture(canvas);
  }

  function createCabinLedTexture(targetName, lineHex) {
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
    ctx.fillText(`NEXT：${targetName || "下一站"}`, 122, 66);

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

  function buildWalkableTrain(lineColor, targetName) {
    const train = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdce3ea, metalness: 0.55, roughness: 0.3 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2eadb, roughness: 0.72 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.75 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x4cc3e6, roughness: 0.5 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, metalness: 0.7, roughness: 0.25 });
    const blackWindowMat = new THREE.MeshBasicMaterial({ color: 0x07090c });
    const blueBandMat = new THREE.MeshStandardMaterial({ color: 0x1c64b8, roughness: 0.45 });
    const lineMat = new THREE.MeshBasicMaterial({ color: lineColor });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });

    const len = 36;
    const width = 3.1;
    const height = 2.6;
    const doorZ = 0;
    const doorHalfGap = 1.15;

    // 車廂地板與天花板
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len), floorMat);
    floor.position.set(0, 0.07, 0);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len), creamMat);
    ceil.position.set(0, height, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, len - 4), lampMat);
    lamp.position.set(0, height - 0.1, 0);
    train.add(floor, ceil, lamp);

    // 內側牆段（在車門處留出開口，可從月台走入）
    const segLen = (len - doorHalfGap * 2) / 2;
    [-1, 1].forEach(side => {
      const zCenter = side * (doorHalfGap + segLen / 2);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, height, segLen), creamMat);
      wall.position.set(-width / 2 + 0.06, height / 2, zCenter);
      train.add(wall);

      // 黑色車窗（窗外全黑）
      for (let wz = zCenter - segLen / 2 + 2.2; wz <= zCenter + segLen / 2 - 2.2; wz += 3.6) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 2.2), blackWindowMat);
        win.position.set(-width / 2 + 0.04, 1.55, wz);
        train.add(win);
      }

      // 淺藍座椅
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, segLen - 3.5), seatMat);
      seat.position.set(-width / 2 + 0.38, 0.35, zCenter);
      train.add(seat);

      // 金屬扶手與吊環
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, height - 0.2, 8), metalMat);
      pole.position.set(0.35, height / 2, zCenter);
      train.add(pole);
    });

    // 外側車門側牆（除車門開口外，並加上黑色車窗）
    [-1, 1].forEach(side => {
      const zCenter = side * (doorHalfGap + segLen / 2);
      const outerWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, segLen), steelMat);
      outerWall.position.set(width / 2 - 0.06, height / 2, zCenter);
      const outerBlue = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, segLen), blueBandMat);
      outerBlue.position.set(width / 2 - 0.06, 1.05, zCenter);
      const outerWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.8, segLen - 2), blackWindowMat);
      outerWin.position.set(width / 2 - 0.06, 1.75, zCenter);
      train.add(outerWall, outerBlue, outerWin);
    });

    // 滑動車門扇（停靠時會向兩側開啟）
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.5, roughness: 0.35 });
    const doorWinMat = new THREE.MeshBasicMaterial({ color: 0x0b0f14 });
    doorLeft = new THREE.Group();
    const dlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 1.08), doorMat);
    dlMesh.position.set(width / 2 - 0.06, 1.15, -0.56);
    const dlWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.56), doorWinMat);
    dlWin.position.set(width / 2 - 0.06, 1.55, -0.56);
    doorLeft.add(dlMesh, dlWin);

    doorRight = new THREE.Group();
    const drMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 1.08), doorMat);
    drMesh.position.set(width / 2 - 0.06, 1.15, 0.56);
    const drWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.56), doorWinMat);
    drWin.position.set(width / 2 - 0.06, 1.55, 0.56);
    doorRight.add(drMesh, drWin);
    train.add(doorLeft, doorRight);

    // 車廂內部上方 LED 跑馬燈與綠線條
    const ledTex = createCabinLedTexture(targetName, lineHex);
    const ledPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.32), new THREE.MeshBasicMaterial({ map: ledTex }));
    ledPlane.position.set(-width / 2 + 0.14, 2.25, 0);
    ledPlane.rotation.y = Math.PI / 2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, len - 2), lineMat);
    stripe.position.set(-width / 2 + 0.12, 2.45, 0);
    train.add(ledPlane, stripe);

    // 前後端牆
    [-1, 1].forEach(end => {
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.3), steelMat);
      endWall.position.set(0, height / 2, end * (len / 2));
      train.add(endWall);
    });

    return train;
  }

  function buildEscalatorWithSign(zPos, boardTex) {
    const unit = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb6c0c9, metalness: 0.65, roughness: 0.3 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x38414a, roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.4 });

    [-1.15, 1.15].forEach(x => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 12), stepMat);
      slope.position.set(x, 1.4, 0);
      slope.rotation.x = -0.34;
      unit.add(slope);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 12.2), railMat);
      rail.position.set(x, 2.3, 0);
      rail.rotation.x = -0.34;
      unit.add(rail);
    });

    // 電扶梯側壁（附站名牌）
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 11.5), steelMat);
    sideWall.position.set(0, 1.25, 0);
    unit.add(sideWall);

    const signGeo = new THREE.PlaneGeometry(3.2, 1.0);
    const signMat = new THREE.MeshBasicMaterial({ map: boardTex });
    const signR = new THREE.Mesh(signGeo, signMat);
    signR.position.set(0.18, 1.45, 0);
    signR.rotation.y = Math.PI / 2;
    const signL = new THREE.Mesh(signGeo, signMat);
    signL.position.set(-0.18, 1.45, 0);
    signL.rotation.y = -Math.PI / 2;
    unit.add(signR, signL);

    unit.position.set(0, 0, zPos);
    return unit;
  }

  function buildStation(station) {
    disposeGroup(stationGroup);
    currentStation = station;
    cabinBounds = null;
    doorLeft = null;
    doorRight = null;
    doorOpenAmount = 0;

    const group = new THREE.Group();
    const len = station.length || 140;
    const width = station.width || 12;
    const height = station.height || 5.2;
    const lineHex = lineData.lineColor || "#008659";
    const lineColor = new THREE.Color(lineHex);
    const targetName = stationsById[station.nextStation || station.prevStation]?.name || "終點";

    // 月台地面
    const floorTex = createTileTexture("#ebe6dc", "#c9c2b6");
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.4, len),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 })
    );
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    // 黃色警戒線
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
    [-width / 2 + 0.7, width / 2 - 0.7].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, len - 2), yellowMat);
      strip.position.set(x, 0.02, 0);
      group.add(strip);
    });

    // 半高月台門 + 米黃飾板
    const apgMat = new THREE.MeshStandardMaterial({ color: 0xa6b2bd, metalness: 0.45, roughness: 0.4 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xeadcc0, roughness: 0.7 });
    [-width / 2 + 0.18, width / 2 - 0.18].forEach(x => {
      const apg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.32, len - 4), apgMat);
      apg.position.set(x, 0.66, 0);
      const cream = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, len - 4), creamMat);
      cream.position.set(x, 3.35, 0);
      group.add(apg, cream);
    });

    // 站名牌貼圖
    const codeNum = (station.code || "").replace(/^[A-Z]+/, "") || "11";
    const boardTex = createStationBoardTexture(station.name, station.id.toUpperCase(), codeNum, lineHex);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
    const boardGeo = new THREE.PlaneGeometry(3.2, 1.0);
    for (let z = -len / 2 + 18; z <= len / 2 - 18; z += 28) {
      const bR = new THREE.Mesh(boardGeo, boardMat);
      bR.position.set(width / 2 - 0.42, 3.35, z);
      bR.rotation.y = -Math.PI / 2;
      const bL = new THREE.Mesh(boardGeo, boardMat);
      bL.position.set(-width / 2 + 0.42, 3.35, z);
      bL.rotation.y = Math.PI / 2;
      group.add(bR, bL);
    }

    // 月台資訊螢幕（對齊參考圖）
    const screenTex = createScreenTexture(station.name, targetName, lineHex);
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.0),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenMesh.position.set(width / 2 - 0.45, 2.35, -14);
    screenMesh.rotation.y = -Math.PI / 2;
    group.add(screenMesh);

    // 月台長椅
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xe6d69c, roughness: 0.6 });
    [-22, 6].forEach(z => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.48, 3.6), benchMat);
      seat.position.set(-2.3, 0.24, z);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 3.6), benchMat);
      back.position.set(-2.78, 0.65, z);
      group.add(seat, back);
    });

    // 電扶梯（側邊有站名牌）
    group.add(buildEscalatorWithSign(-14, boardTex));

    // 天花板與燈排
    const ceil = new THREE.Mesh(
      new THREE.BoxGeometry(width + 12, 0.35, len + 20),
      new THREE.MeshStandardMaterial({ color: 0x6f7d8a, roughness: 0.85 })
    );
    ceil.position.set(0, height, 0);
    group.add(ceil);

    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
    for (let z = -len / 2 + 10; z <= len / 2 - 10; z += 12) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(width - 2, 0.12, 0.7), lampMat);
      lamp.position.set(0, height - 0.22, z);
      group.add(lamp);
    }

    // 軌道
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x242c34, roughness: 0.95 });
    [-width / 2 - 2.7, width / 2 + 2.7].forEach(x => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, len + 50), trackMat);
      bed.position.set(x, -1.15, 0);
      group.add(bed);
    });

    // 可走入的車廂
    const trainGroup = buildWalkableTrain(lineColor, targetName);
    trainGroup.position.set(width / 2 + 2.6, -1.05, -len * 0.75);
    group.add(trainGroup);

    stationGroup = group;
    trainMesh = trainGroup;
    scene.add(group);

    // 地面行走起點
    player.pos.set(-1.5, EYE_Y, 16);
    player.yaw = 0;
    player.pitch = 0;

    stationNameEl.textContent = `${station.name} ${station.code}`;
    lineDotEl.style.background = lineHex;
    trainState = "approaching";
    trainTimer = 0;
    rideTargetId = station.nextStation || station.prevStation || null;
    updateActionHint();
  }

  function updateActionHint() {
    if (!currentStation) return;
    if (trainState === "stopped" && rideTargetId) {
      const target = stationsById[rideTargetId];
      actionBtn.textContent = `車門已開・走入車廂前往 ${target ? target.name : rideTargetId}`;
      actionHint.classList.remove("hidden");
    } else if (trainState === "inside_riding") {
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

  // 提示按鈕僅作引導定位，不強制瞬移上車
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

        // 偵測玩家是否自己走進車廂
        const tx = trainMesh.position.x;
        const tz = trainMesh.position.z;
        if (player.pos.x > tx - 1.15 && Math.abs(player.pos.z - tz) < 1.1 && rideTargetId) {
          trainState = "inside_riding";
          trainTimer = 0;
          rideDuration = 5.5;
          cabinBounds = { minX: tx - 1.25, maxX: tx + 1.25, minZ: tz - 15.5, maxZ: tz + 15.5 };
          trainStatusEl.textContent = `已進入車廂・前往 ${stationsById[rideTargetId]?.name || ""}…`;
          updateActionHint();
        } else if (trainTimer > 45) {
          melodyPlayedForStop = false;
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
          melodyPlayedForStop = false;
          if (nextSt) buildStation(nextSt);
        }
      }

      if (doorLeft && doorRight) {
        doorLeft.position.z = -doorOpenAmount * 0.95;
        doorRight.position.z = doorOpenAmount * 0.95;
      }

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
      buildMenu();
      buildStation(data.stations[0]);
      requestAnimationFrame(animate);
    })
    .catch(err => {
      trainStatusEl.textContent = `載入失敗：${err.message}`;
    });
})();
