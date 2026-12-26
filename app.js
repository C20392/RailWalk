(() => {
  "use strict";

  const CONTAINER_ID = "app";
  const DEFAULT_ROUTE = {
    stationId: "G12",
    name: "西門",
    lineColor: "#008659",
    destination: "松山"
  };

  const state = {
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    stationGroup: null,
    cabinGroup: null,
    rafId: null,
    disposed: false,
    route: { ...DEFAULT_ROUTE }
  };

  function getContainer() {
    return document.getElementById(CONTAINER_ID) || document.body;
  }

  function initRenderer(container) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc9d3de);

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 120);
    const cfg = window.RailWalkStation?.config;
    camera.position.set(...(cfg?.cameraPos || [0, 1.75, 7.2]));

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xf7fafc, 0x7c8a99, 1.15);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(4, 8, 6);
    scene.add(dir);

    let controls = null;
    if (typeof THREE.OrbitControls === "function") {
      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.target.set(...(cfg?.cameraTarget || [0, 1.35, 0]));
      controls.update();
    } else {
      camera.lookAt(...(cfg?.cameraTarget || [0, 1.35, 0]));
    }

    state.scene = scene;
    state.camera = camera;
    state.renderer = renderer;
    state.controls = controls;
  }

  async function loadRouteConfig() {
    try {
      const res = await fetch("./g.json", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const first = Array.isArray(data?.routes) ? data.routes[0] : data;
      if (!first) return;
      state.route = {
        ...DEFAULT_ROUTE,
        name: first.stationName || first.name || DEFAULT_ROUTE.name,
        lineColor: first.lineColor || DEFAULT_ROUTE.lineColor,
        destination: first.destination || DEFAULT_ROUTE.destination
      };
    } catch (_) {
      // 保留預設西門站（G12）遊戲設定
    }
  }

  function rebuildStation(override = {}) {
    if (!state.scene || !window.RailWalkStation) return;

    if (state.stationGroup) {
      window.RailWalkStation.disposeStation(state.scene, state.stationGroup);
      state.stationGroup = null;
    }

    state.route = { ...state.route, ...override };
    state.stationGroup = window.RailWalkStation.buildStation(state.route);
    state.scene.add(state.stationGroup);

    const cfg = state.stationGroup.userData?.config || window.RailWalkStation.config;
    if (cfg) {
      state.camera.position.set(...cfg.cameraPos);
      if (state.controls) {
        state.controls.target.set(...cfg.cameraTarget);
        state.controls.update();
      } else {
        state.camera.lookAt(...cfg.cameraTarget);
      }
    }
  }

  function attachCabinIfAvailable() {
    if (!state.scene || !window.RailWalkCabin?.buildCabin) return;
    if (state.cabinGroup) {
      state.scene.remove(state.cabinGroup);
    }
    state.cabinGroup = window.RailWalkCabin.buildCabin();
    if (state.cabinGroup) {
      state.scene.add(state.cabinGroup);
    }
  }

  function handleResize() {
    if (state.disposed || !state.renderer || !state.camera) return;
    const container = getContainer();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    state.camera.aspect = width / height;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(width, height);
  }

  function loop() {
    if (state.disposed) return;
    state.rafId = requestAnimationFrame(loop);
    if (state.controls) state.controls.update();
    state.renderer.render(state.scene, state.camera);
  }

  function destroy() {
    state.disposed = true;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    window.removeEventListener("resize", handleResize);
    if (state.stationGroup && window.RailWalkStation) {
      window.RailWalkStation.disposeStation(state.scene, state.stationGroup);
    }
    if (state.controls) state.controls.dispose();
    if (state.renderer) {
      state.renderer.dispose();
      state.renderer.domElement?.remove();
    }
  }

  async function boot() {
    const container = getContainer();
    initRenderer(container);
    await loadRouteConfig();
    rebuildStation();
    attachCabinIfAvailable();

    window.addEventListener("resize", handleResize);
    loop();
  }

  window.RailWalkApp = {
    rebuildStation,
    destroy,
    getState: () => ({ ...state.route })
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
