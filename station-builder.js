window.RailWalkStation = (() => {
  "use strict";

  const SHARED = {
    trashBinTex: null,
    trashBinPromise: null,
    tileTexCache: new Map(),
    signTexCache: new Map(),
    doorGeo: null,
    glassGeo: null,
    doorFrameMat: null,
    doorGlassMat: null,
    stripeMat: null,
    ceilingMat: null,
    endCapMat: null
  };

  const XIMEN_GAME_CONFIG = {
    id: "G12",
    name: "西門",
    lineColor: "#008659",
    tileBase: "#d6dce2",
    tileLine: "#aeb8c2",
    doorCount: 6,
    doorSpacing: 3.1,
    platformWidth: 6.6,
    ceilingHeight: 3.3,
    binOffsetZFactor: 1.5,
    cameraPos: [0, 1.75, 7.2],
    cameraTarget: [0, 1.35, 0]
  };

  function cleanDestText(targetName) {
    return String(targetName || "終點").replace(/^往\s*/, "").trim() || "終點";
  }

  function createTileTexture(baseHex = "#d6dce2", lineHex = "#aeb8c2", repeatX = 12, repeatY = 72) {
    const key = `${baseHex}_${lineHex}_${repeatX}_${repeatY}`;
    if (SHARED.tileTexCache.has(key)) {
      return SHARED.tileTexCache.get(key);
    }

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const alpha = Math.random() * 0.045;
      ctx.fillStyle = Math.random() > 0.5
        ? `rgba(255,255,255,${alpha})`
        : `rgba(40,35,30,${alpha})`;
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 2;
    const step = 32;
    for (let p = 0; p <= 256; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;

    SHARED.tileTexCache.set(key, tex);
    return tex;
  }

  function getSharedTrashBinTexture(onLoad) {
    if (SHARED.trashBinTex) {
      if (onLoad) onLoad(SHARED.trashBinTex);
      return SHARED.trashBinTex;
    }

    if (!SHARED.trashBinPromise) {
      const loader = new THREE.TextureLoader();
      SHARED.trashBinPromise = new Promise((resolve, reject) => {
        loader.load(
          "./assets/trash-bin.webp",
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            SHARED.trashBinTex = tex;
            resolve(tex);
          },
          undefined,
          reject
        );
      });
    }

    SHARED.trashBinPromise.then((tex) => {
      if (onLoad) onLoad(tex);
    }).catch(() => {});
    return null;
  }

  function getSignTexture(stationId, stationName, lineColor, destText) {
    const cleanDest = cleanDestText(destText);
    const key = `${stationId}_${stationName}_${lineColor}_${cleanDest}`;
    if (SHARED.signTexCache.has(key)) {
      return SHARED.signTexCache.get(key);
    }

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#eef2f6";
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = lineColor;
    ctx.fillRect(0, 0, 512, 26);

    ctx.fillStyle = "#18222d";
    ctx.font = "bold 42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${stationId} ${stationName}`, 256, 68);

    ctx.fillStyle = "#4d5d6d";
    ctx.font = "22px sans-serif";
    ctx.fillText(`往 ${cleanDest}`, 256, 105);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    SHARED.signTexCache.set(key, tex);
    return tex;
  }

  function getSharedAssets() {
    if (!SHARED.doorGeo) {
      SHARED.doorGeo = new THREE.BoxGeometry(2.4, 2.2, 0.14);
      SHARED.glassGeo = new THREE.BoxGeometry(1.9, 1.55, 0.16);
      SHARED.doorFrameMat = new THREE.MeshStandardMaterial({
        color: 0x9aa5b1,
        metalness: 0.45,
        roughness: 0.4
      });
      SHARED.doorGlassMat = new THREE.MeshStandardMaterial({
        color: 0x3b4d5e,
        metalness: 0.15,
        roughness: 0.2,
        transparent: true,
        opacity: 0.55
      });
      SHARED.stripeMat = new THREE.MeshBasicMaterial({ color: 0xf2b705 });
      SHARED.ceilingMat = new THREE.MeshStandardMaterial({
        color: 0xc5cdd6,
        roughness: 0.85,
        metalness: 0.0
      });
      SHARED.endCapMat = new THREE.MeshBasicMaterial({ color: 0x202830 });
    }
    return SHARED;
  }

  function addSharedTrashBin(group, x, z, rotY = Math.PI / 2) {
    const binGroup = new THREE.Group();

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xc8d0d7,
      metalness: 0.65,
      roughness: 0.32
    });
    const decalMat = new THREE.MeshBasicMaterial({
      color: 0xd5dce2,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.16, 0.56), steelMat);
    body.position.set(0, 0.58, 0);
    binGroup.add(body);

    const frontDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.02), decalMat);
    frontDecal.position.set(0, 0.56, 0.285);
    binGroup.add(frontDecal);

    const backDecal = frontDecal.clone();
    backDecal.rotation.y = Math.PI;
    backDecal.position.set(0, 0.56, -0.285);
    binGroup.add(backDecal);

    getSharedTrashBinTexture((tex) => {
      decalMat.map = tex;
      decalMat.color.setHex(0xffffff);
      decalMat.needsUpdate = true;
    });

    binGroup.position.set(x, 0, z);
    binGroup.rotation.y = rotY;
    group.add(binGroup);
  }

  function buildStation(stationData = {}) {
    const cfg = {
      ...XIMEN_GAME_CONFIG,
      id: "G12",
      name: stationData.name || XIMEN_GAME_CONFIG.name,
      lineColor: stationData.lineColor || XIMEN_GAME_CONFIG.lineColor
    };

    const group = new THREE.Group();
    group.name = "station_G12_game";

    const spanLength = (cfg.doorCount - 1) * cfg.doorSpacing;
    const totalLength = spanLength + 5.2;
    const startZ = -spanLength / 2;

    const shared = getSharedAssets();

    const tileTex = createTileTexture(
      cfg.tileBase,
      cfg.tileLine,
      6,
      Math.max(12, Math.round(totalLength * 1.4))
    );
    const floorMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.72,
      metalness: 0.05
    });
    floorMat.userData.sharedTexture = true;

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.platformWidth, 0.25, totalLength),
      floorMat
    );
    floor.position.set(0, -0.125, 0);
    group.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.platformWidth, 0.2, totalLength),
      shared.ceilingMat
    );
    ceiling.position.set(0, cfg.ceilingHeight, 0);
    ceiling.userData.sharedMaterial = true;
    group.add(ceiling);

    const doorX = cfg.platformWidth / 2 - 0.35;

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.03, totalLength),
      shared.stripeMat
    );
    stripe.position.set(doorX - 0.52, 0.015, 0);
    stripe.userData.sharedMaterial = true;
    group.add(stripe);

    for (let i = 0; i < cfg.doorCount; i++) {
      const z = startZ + i * cfg.doorSpacing;
      const doorGroup = new THREE.Group();

      const frame = new THREE.Mesh(shared.doorGeo, shared.doorFrameMat);
      frame.position.set(0, 1.1, 0);
      frame.userData.sharedGeometry = true;
      frame.userData.sharedMaterial = true;
      doorGroup.add(frame);

      const glass = new THREE.Mesh(shared.glassGeo, shared.doorGlassMat);
      glass.position.set(0, 1.25, 0);
      glass.userData.sharedGeometry = true;
      glass.userData.sharedMaterial = true;
      doorGroup.add(glass);

      doorGroup.position.set(doorX, 0, z);
      doorGroup.rotation.y = -Math.PI / 2;
      group.add(doorGroup);
    }

    const signTex = getSignTexture(cfg.id, cfg.name, cfg.lineColor, stationData.destination);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    signMat.userData.sharedTexture = true;
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), signMat);
    signMesh.position.set(doorX - 0.08, 2.55, 0);
    signMesh.rotation.y = -Math.PI / 2;
    group.add(signMesh);

    const binZ = startZ + cfg.doorSpacing * cfg.binOffsetZFactor;
    addSharedTrashBin(group, 1.45, binZ, Math.PI / 2);

    [-1, 1].forEach((dir) => {
      const cap = new THREE.Mesh(
        new THREE.PlaneGeometry(cfg.platformWidth, cfg.ceilingHeight),
        shared.endCapMat
      );
      cap.position.set(0, cfg.ceilingHeight / 2, dir * (totalLength / 2 - 0.05));
      cap.userData.sharedMaterial = true;
      if (dir > 0) cap.rotation.y = Math.PI;
      group.add(cap);
    });

    group.userData.config = cfg;
    return group;
  }

  function disposeStation(scene, stationGroup) {
    if (!stationGroup) return;
    if (scene) scene.remove(stationGroup);

    const disposedGeos = new Set();
    const disposedMats = new Set();

    stationGroup.traverse((obj) => {
      if (!obj.isMesh) return;

      if (obj.geometry && !obj.userData.sharedGeometry && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }

      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (obj.userData.sharedMaterial || disposedMats.has(m)) return;
          if (m.map && !m.userData.sharedTexture && m.map !== SHARED.trashBinTex) {
            m.map.dispose();
          }
          m.dispose();
          disposedMats.add(m);
        });
      }
    });
  }

  return {
    config: XIMEN_GAME_CONFIG,
    cleanDestText,
    createTileTexture,
    buildStation,
    disposeStation
  };
})();
