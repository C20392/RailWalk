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
    wallMat: null,
    endCapMat: null
  };

  const XIMEN_GAME_CONFIG = {
    id: "G12",
    name: "西門",
    lineColor: "#008659",
    tileBase: "#d8dee4",
    tileLine: "#9aa5b1",
    doorCount: 6,
    doorSpacing: 4.4,
    platformWidth: 11.6,
    ceilingHeight: 4.2,
    cameraPos: [0, 1.85, 11.5],
    cameraTarget: [0, 1.65, 0]
  };

  function cleanDestText(targetName) {
    return String(targetName || "終點").replace(/^往\s*/, "").trim() || "終點";
  }

  function createTileTexture(baseHex = "#d8dee4", lineHex = "#9aa5b1", repeatX = 10, repeatY = 36) {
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

    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const alpha = Math.random() * 0.04;
      ctx.fillStyle = Math.random() > 0.5
        ? `rgba(255,255,255,${alpha})`
        : `rgba(40,45,50,${alpha})`;
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 2;
    const step = 64;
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

    ctx.fillStyle = "#f2f5f8";
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = lineColor;
    ctx.fillRect(0, 0, 512, 28);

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
      SHARED.doorGeo = new THREE.BoxGeometry(2.8, 2.4, 0.18);
      SHARED.glassGeo = new THREE.BoxGeometry(2.2, 1.65, 0.2);
      SHARED.doorFrameMat = new THREE.MeshStandardMaterial({
        color: 0x8f9ba8,
        metalness: 0.4,
        roughness: 0.45
      });
      SHARED.doorGlassMat = new THREE.MeshStandardMaterial({
        color: 0x465b6e,
        metalness: 0.15,
        roughness: 0.2,
        transparent: true,
        opacity: 0.55
      });
      SHARED.stripeMat = new THREE.MeshBasicMaterial({ color: 0xf2b705 });
      SHARED.ceilingMat = new THREE.MeshStandardMaterial({
        color: 0xd0d8e0,
        roughness: 0.8,
        metalness: 0.0
      });
      SHARED.wallMat = new THREE.MeshStandardMaterial({
        color: 0xe3e8ee,
        roughness: 0.85,
        metalness: 0.0
      });
      SHARED.endCapMat = new THREE.MeshBasicMaterial({ color: 0x26303a });
    }
    return SHARED;
  }

  function addSharedTrashBin(group, x, z, rotY = -Math.PI / 2) {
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
    const totalLength = spanLength + 9.6;
    const startZ = -spanLength / 2;

    const shared = getSharedAssets();

    const tileTex = createTileTexture(
      cfg.tileBase,
      cfg.tileLine,
      8,
      Math.max(18, Math.round(totalLength * 1.1))
    );
    const floorMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.72,
      metalness: 0.05
    });
    floorMat.userData.sharedTexture = true;

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.platformWidth, 0.3, totalLength),
      floorMat
    );
    floor.position.set(0, -0.15, 0);
    group.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.platformWidth, 0.25, totalLength),
      shared.ceilingMat
    );
    ceiling.position.set(0, cfg.ceilingHeight, 0);
    ceiling.userData.sharedMaterial = true;
    group.add(ceiling);

    // 左側靠牆（與月台門對稱拉寬）
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, cfg.ceilingHeight, totalLength),
      shared.wallMat
    );
    leftWall.position.set(-cfg.platformWidth / 2 + 0.15, cfg.ceilingHeight / 2, 0);
    leftWall.userData.sharedMaterial = true;
    group.add(leftWall);

    // 黃色警戒線與月台門靠右側
    const doorX = cfg.platformWidth / 2 - 0.55;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.03, totalLength),
      shared.stripeMat
    );
    stripe.position.set(doorX - 0.75, 0.015, 0);
    stripe.userData.sharedMaterial = true;
    group.add(stripe);

    for (let i = 0; i < cfg.doorCount; i++) {
      const z = startZ + i * cfg.doorSpacing;
      const doorGroup = new THREE.Group();

      const frame = new THREE.Mesh(shared.doorGeo, shared.doorFrameMat);
      frame.position.set(0, 1.2, 0);
      frame.userData.sharedGeometry = true;
      frame.userData.sharedMaterial = true;
      doorGroup.add(frame);

      const glass = new THREE.Mesh(shared.glassGeo, shared.doorGlassMat);
      glass.position.set(0, 1.38, 0);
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
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), signMat);
    signMesh.position.set(doorX - 0.12, 3.05, 0);
    signMesh.rotation.y = -Math.PI / 2;
    group.add(signMesh);

    // 垃圾桶改放到門縫交界處附近、貼近警戒線外側（不再孤立在走道中間）
    const binZ = startZ + cfg.doorSpacing * 2.5;
    addSharedTrashBin(group, doorX - 0.32, binZ, -Math.PI / 2);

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
