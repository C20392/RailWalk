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
    route: { ...DEFAULT_ROUTE },
    moveVec: { x: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    lookPointerId: null,
    lastLookX: 0,
    lastLookY: 0,
    joystickEl: null,
    knobEl: null,
    joystickPointerId: null,
    joystickCenter: { x: 0, y: 0 },
    keys: new Set()
  };

  function getContainer() {
    return document.getElementById(CONTAINER_ID) || document.body;
  }

  function injectJoystickStyles() {
    if (document.getElementById("railwalk-joystick-style")) return;
    const style = document.createElement("style");
    style.id = "railwalk-joystick-style";
    style.textContent = `
      #${CONTAINER_ID}, #${CONTAINER_ID} canvas {
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
      }
      .rw-joystick {
        position: fixed;
        left: 24px;
        bottom: 28px;
        width: 118px;
        height: 118px;
        border-radius: 999px;
        background: rgba(24, 34, 45, 0.36);
        border: 2px solid rgba(255, 255, 255, 0.45);
        backdrop-filter: blur(6px);
        z-index: 999;
        touch-action: none;
      }
      .rw-joystick-knob {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 48px;
        height: 48px;
        margin-left: -24px;
        margin-top: -24px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.85);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
        pointer-events: none;
        transform: translate(0px, 0px);
      }
    `;
    document.head.appendChild(style);
  }

  function syncAnglesFromCamera() {
    const dir = new THREE.Vector3();
    state.camera.getWorldDirection(dir);
    state.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.99, 0.99));
    state.yaw = Math.atan2(-dir.x, -dir.z);
  }

  function applyCameraLook() {
    const maxPitch = Math.PI * 0.42;
    state.pitch = THREE.MathUtils.clamp(state.pitch, -maxPitch, maxPitch);

    const euler = new THREE.Euler(state.pitch, state.yaw, 0, "YXZ");
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(euler);
    const target = state.camera.position.clone().add(forward);

    if (state.controls) {
      state.controls.target.copy(target);
      state.controls.update();
    } else {
      state.camera.lookAt(target);
    }
  }

  function createJoystick() {
    injectJoystickStyles();
    if (state.joystickEl) return;

    const base = document.createElement("div");
    base.className = "rw-joystick";
    base.setAttribute("aria-label", "移動操控桿");

    const knob = document.createElement("div");
    knob.className = "rw-joystick-knob";
    base.appendChild(knob);

    document.body.appendChild(base);
    state.joystickEl = base;
    state.knobEl = knob;

    const maxRadius = 36;

    const resetKnob = () => {
      state.joystickPointerId = null;
      state.moveVec.x = 0;
      state.moveVec.z = 0;
      knob.style.transform = "translate(0px, 0px)";
    };

    base.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = base.getBoundingClientRect();
      state.joystickPointerId = e.pointerId;
      state.joystickCenter.x = rect.left + rect.width / 2;
      state.joystickCenter.y = rect.top + rect.height / 2;
      base.setPointerCapture?.(e.pointerId);
    });

    base.addEventListener("pointermove", (e) => {
      if (e.pointerId !== state.joystickPointerId) return;
      e.preventDefault();
      e.stopPropagation();

      let dx = e.clientX - state.joystickCenter.x;
      let dy = e.clientY - state.joystickCenter.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      state.moveVec.x = dx / maxRadius;
      state.moveVec.z = dy / maxRadius;
    });

    base.addEventListener("pointerup", (e) => {
      if (e.pointerId === state.joystickPointerId) resetKnob();
    });
    base.addEventListener("pointercancel", (e) => {
      if (e.pointerId === state.joystickPointerId) resetKnob();
    });
  }

  function bindLookAndKeys(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (state.lookPointerId !== null) return;
      state.lookPointerId = e.pointerId;
      state.lastLookX = e.clientX;
      state.lastLookY = e.clientY;
    });

    window.addEventListener("pointermove", (e) => {
      if (e.pointerId !== state.lookPointerId) return;
      const dx = e.clientX - state.lastLookX;
      const dy = e.clientY - state.lastLookY;
      state.lastLookX = e.clientX;
      state.lastLookY = e.clientY;

      state.yaw -= dx * 0.0055;
      state.pitch -= dy * 0.0055;
      applyCameraLook();
    });

    const releaseLook = (e) => {
      if (e.pointerId === state.lookPointerId) {
        state.lookPointerId = null;
      }
    };
    window.addEventListener("pointerup", releaseLook);
    window.addEventListener("pointercancel", releaseLook);

    window.addEventListener("keydown", (e) => {
      state.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => {
      state.keys.delete(e.code);
    });
  }

  function updateMovement() {
    let inputX = state.moveVec.x;
    let inputZ = state.moveVec.z;

    if (state.keys.has("KeyW") || state.keys.has("ArrowUp")) inputZ -= 1;
    if (state.keys.has("KeyS") || state.keys.has("ArrowDown")) inputZ += 1;
    if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) inputX -= 1;
    if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) inputX += 1;

    if (Math.abs(inputX) < 0.04 && Math.abs(inputZ) < 0.04) return;

    const speed = 0.11;
    const forward = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

    const delta = new THREE.Vector3()
      .addScaledVector(right, inputX * speed)
      .addScaledVector(forward, -inputZ * speed);

    state.camera.position.add(delta);
    state.camera.position.x = THREE.MathUtils.clamp(state.camera.position.x, -2.5, 2.5);
    state.camera.position.z = THREE.MathUtils.clamp(state.camera.position.z, -14, 14);
    state.camera.position.y = 1.75;

    if (state.controls) {
      state.controls.target.add(delta);
      state.controls.update();
    } else {
      applyCameraLook();
    }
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

    const oldCanvas = container.querySelector("canvas");
    if (oldCanvas) oldCanvas.remove();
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
      controls.enablePan = false;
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
    syncAnglesFromCamera();
    bindLookAndKeys(renderer.domElement);
    createJoystick();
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
      syncAnglesFromCamera();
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
    updateMovement();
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
    if (state.joystickEl) {
      state.joystickEl.remove();
      state.joystickEl = null;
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
