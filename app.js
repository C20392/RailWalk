const App = {
  scene: null,
  camera: null,
  renderer: null,
  currentStationId: "BL11",
  platformGroup: null,
  trainGroup: null,
  cabinGroup: null,
  mode: "arriving", // arriving | open | departing | riding
  doorProgress: 0,
  rideTimer: 0,
  targetNextId: null,
  targetDestName: "",
  animId: null,
  clock: new THREE.Clock(),

  init() {
    const container = document.getElementById("viewport-3d");
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f2d3a);

    this.camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    // 基礎照明
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x8fa4b8, 1.15);
    this.scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(4, 10, 8);
    this.scene.add(dirLight);

    window.addEventListener("resize", () => this.onResize());
    this.enterStation("BL11");
    this.animate();
  },

  onResize() {
    const container = document.getElementById("viewport-3d");
    if (!container || !this.renderer) return;
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  },

  getStationData(id) {
    return (window.STATIONS_BL && window.STATIONS_BL[id]) ||
           (window.STATIONS_G && window.STATIONS_G[id]) || null;
  },

  // 徹底清空 3D 場景舊節點與按鈕，避免 iPad 越搭越慢
  clearSceneObjects() {
    [this.platformGroup, this.trainGroup, this.cabinGroup].forEach((g) => {
      if (g) {
        this.scene.remove(g);
        Components3D.disposeGroup(g);
      }
    });
    this.platformGroup = null;
    this.trainGroup = null;
    this.cabinGroup = null;
    document.getElementById("action-buttons").innerHTML = "";
  },

  enterStation(stationId) {
    this.clearSceneObjects();
    const st = this.getStationData(stationId);
    if (!st) return;

    this.currentStationId = stationId;
    const line = window.LINES[st.line];
    const lineHex = parseInt(line.color.replace("#", ""), 16);

    document.getElementById("line-badge").textContent = line.code;
    document.getElementById("line-badge").style.background = line.color;
    document.getElementById("station-title").textContent = `${st.code} ${st.name}`;
    document.getElementById("view-badge").textContent = "月台視角";
    document.getElementById("pids-overlay").textContent = `列車進站中：往 ${this.targetDestName || st.defaultDest}`;

    this.platformGroup = Components3D.buildPlatform(lineHex, st.hasTrash);
    this.trainGroup = Components3D.buildTrain(lineHex);
    this.scene.add(this.platformGroup);
    this.scene.add(this.trainGroup);

    // 月台攝影機位置（斜看月台與軌道）
    this.camera.position.set(3.4, 2.0, 5.2);
    this.camera.lookAt(-0.4, 1.1, -1.8);

    this.mode = "arriving";
    this.doorProgress = 0;
  },

  renderButtons(st) {
    const box = document.getElementById("action-buttons");
    box.innerHTML = "";

    if (st.next) {
      const nextSt = this.getStationData(st.next);
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = `搭車前往：${nextSt.name}`;
      btn.onclick = () => this.boardTrain(st.next, st.nextDest || st.defaultDest);
      box.appendChild(btn);
    }

    if (st.prev) {
      const prevSt = this.getStationData(st.prev);
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = `搭車前往：${prevSt.name}`;
      btn.onclick = () => this.boardTrain(st.prev, st.prevDest || st.defaultDest);
      box.appendChild(btn);
    }

    if (st.transfers && st.transfers.length > 0) {
      st.transfers.forEach((tid) => {
        const tSt = this.getStationData(tid);
        const tLine = window.LINES[tSt.line];
        const btn = document.createElement("button");
        btn.className = "btn btn-secondary";
        btn.style.background = tLine.color;
        btn.textContent = `轉乘 ${tLine.name}`;
        btn.onclick = () => {
          this.targetDestName = "";
          this.enterStation(tid);
        };
        box.appendChild(btn);
      });
    }
  },

  boardTrain(nextStationId, destName) {
    this.targetNextId = nextStationId;
    this.targetDestName = destName;
    document.getElementById("action-buttons").innerHTML = "";
    document.getElementById("pids-overlay").textContent = `車門關閉，前往 ${this.getStationData(nextStationId).name}`;
    this.mode = "departing";
  },

  startCabinRide() {
    this.clearSceneObjects();
    const nextSt = this.getStationData(this.targetNextId);
    const lineHex = parseInt(window.LINES[nextSt.line].color.replace("#", ""), 16);

    document.getElementById("view-badge").textContent = "車廂內視角";
    document.getElementById("pids-overlay").textContent = `行駛中：下一站 ${nextSt.name}（往 ${this.targetDestName}）`;

    this.cabinGroup = Components3D.buildCabinInterior(lineHex);
    this.scene.add(this.cabinGroup);

    // 切入車廂內第一人稱視角
    this.camera.position.set(0, 1.45, 2.8);
    this.camera.lookAt(0, 1.35, -5.0);

    this.rideTimer = 0;
    this.mode = "riding";
  },

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.mode === "arriving" && this.trainGroup) {
      this.trainGroup.position.x += (0 - this.trainGroup.position.x) * Math.min(dt * 3.0, 1);
      if (Math.abs(this.trainGroup.position.x) < 0.06) {
        this.trainGroup.position.x = 0;
        this.doorProgress = Math.min(this.doorProgress + dt * 1.4, 1);
        const offset = this.doorProgress * 0.92;
        this.trainGroup.userData.doorLeft.position.x = -0.5 - offset;
        this.trainGroup.userData.doorRight.position.x = 0.5 + offset;
        if (this.doorProgress >= 1) {
          this.mode = "open";
          const st = this.getStationData(this.currentStationId);
          document.getElementById("pids-overlay").textContent = `停靠：${st.name}站（車門開啟）`;
          this.renderButtons(st);
        }
      }
    } else if (this.mode === "departing" && this.trainGroup) {
      if (this.doorProgress > 0) {
        this.doorProgress = Math.max(this.doorProgress - dt * 1.8, 0);
        const offset = this.doorProgress * 0.92;
        this.trainGroup.userData.doorLeft.position.x = -0.5 - offset;
        this.trainGroup.userData.doorRight.position.x = 0.5 + offset;
      } else {
        this.trainGroup.position.x += dt * 10;
        if (this.trainGroup.position.x > 10) {
          this.startCabinRide();
        }
      }
    } else if (this.mode === "riding" && this.cabinGroup) {
      this.rideTimer += dt;
      const lights = this.cabinGroup.userData.tunnelLights;
      lights.children.forEach((lamp) => {
        lamp.position.z += dt * 14;
        if (lamp.position.z > 4) lamp.position.z -= 15.6;
      });
      if (this.rideTimer >= 3.2) {
        this.enterStation(this.targetNextId);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
};

window.addEventListener("DOMContentLoaded", () => {
  App.init();
});
