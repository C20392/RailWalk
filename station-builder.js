window.RailWalkStation = (() => {
  function createTileTexture(baseHex, lineHex, repeatX = 10, repeatY = 65) {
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
    tex.repeat.set(repeatX, repeatY);
    return tex;
  }

  function createStationBoardTexture(station, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 144);

    const code = station.code || "G11";
    const prefix = (code.match(/^[A-Z]+/) || ["G"])[0];
    const num = code.replace(/^[A-Z]+/, "") || "11";

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(24, 24, 78, 112);

    ctx.fillStyle = lineHex;
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(prefix, 63, 62);
    ctx.font = "bold 44px sans-serif";
    ctx.fillText(num, 63, 118);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.font = "bold 54px sans-serif";
    ctx.fillText(station.name || "", 122, 82);
    ctx.font = "600 24px sans-serif";
    ctx.fillText((station.enName || station.id || "").toUpperCase(), 124, 126);

    return new THREE.CanvasTexture(canvas);
  }

  function createScreenTexture(station, targetName, lineHex) {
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
    ctx.fillText(`${station.name || ""} 資訊顯示器`, 20, 36);

    ctx.fillStyle = "#8ce99a";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(`往 ${targetName || "終點"}`, 24, 118);

    ctx.fillStyle = "#dce8f2";
    ctx.font = "24px sans-serif";
    ctx.fillText("請於黃線後方候車・走入車廂即可搭車", 24, 178);

    return new THREE.CanvasTexture(canvas);
  }

  function addFloorAndYellowLine(group, station) {
    const len = station.length || 140;
    const width = station.width || 12;
    const floorTex = createTileTexture(
      station.floorColor || "#ebe6dc",
      station.tileLineColor || "#c9c2b6",
      10,
      Math.max(20, Math.round(len / 2.2))
    );

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.4, len),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 })
    );
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
    [-width / 2 + 0.7, width / 2 - 0.7].forEach(x => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, len - 2), yellowMat);
      strip.position.set(x, 0.02, 0);
      group.add(strip);
    });
  }

  function addApgAndWallBand(group, station) {
    const len = station.length || 140;
    const width = station.width || 12;
    const apgMat = new THREE.MeshStandardMaterial({ color: 0xa6b2bd, metalness: 0.45, roughness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xcfe6f2,
      transparent: true,
      opacity: 0.24,
      roughness: 0.15
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(station.wallColor || "#eadcc0"),
      roughness: 0.7
    });

    [-width / 2 + 0.18, width / 2 - 0.18].forEach(x => {
      const apgWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.32, len - 4), apgMat);
      apgWall.position.set(x, 0.66, 0);
      const apgGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, len - 6), glassMat);
      apgGlass.position.set(x, 1.12, 0);
      const wallBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, len - 4), wallMat);
      wallBand.position.set(x, 3.35, 0);
      group.add(apgWall, apgGlass, wallBand);
    });
  }

  function addBoardSeries(group, station, boardTex) {
    const len = station.length || 140;
    const width = station.width || 12;
    const boardGeo = new THREE.PlaneGeometry(3.2, 1.0);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });

    for (let z = -len / 2 + 18; z <= len / 2 - 18; z += 28) {
      const bR = new THREE.Mesh(boardGeo, boardMat);
      bR.position.set(width / 2 - 0.42, 3.35, z);
      bR.rotation.y = -Math.PI / 2;

      const bL = new THREE.Mesh(boardGeo, boardMat);
      bL.position.set(-width / 2 + 0.42, 3.35, z);
      bL.rotation.y = Math.PI / 2;

      group.add(bR, bL);
    }
  }

  function addPillars(group, station) {
    const len = station.length || 140;
    const height = station.height || 5.0;
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb9c2ca, metalness: 0.35, roughness: 0.55 });

    for (let z = -len / 2 + 20; z <= len / 2 - 20; z += 24) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, height, 0.75), pillarMat);
      pillar.position.set(0, height / 2, z);
      group.add(pillar);
    }
  }

  function addCeilingAndLights(group, station) {
    const len = station.length || 140;
    const width = station.width || 12;
    const height = station.height || 5.2;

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
  }

  function addEscalator(group, cfg, boardTex) {
    const unit = new THREE.Group();
    const escLen = cfg.length || 12;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb6c0c9, metalness: 0.65, roughness: 0.3 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x38414a, roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.4 });

    [-1.15, 1.15].forEach(x => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, escLen), stepMat);
      slope.position.set(x, 1.4, 0);
      slope.rotation.x = -0.34;
      unit.add(slope);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, escLen + 0.2), railMat);
      rail.position.set(x, 2.3, 0);
      rail.rotation.x = -0.34;
      unit.add(rail);
    });

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, escLen - 0.5), steelMat);
    sideWall.position.set(0, 1.25, 0);
    unit.add(sideWall);

    if (cfg.hasBoard && boardTex) {
      const signGeo = new THREE.PlaneGeometry(3.2, 1.0);
      const signMat = new THREE.MeshBasicMaterial({ map: boardTex });

      const signR = new THREE.Mesh(signGeo, signMat);
      signR.position.set(0.18, 1.45, 0);
      signR.rotation.y = Math.PI / 2;

      const signL = new THREE.Mesh(signGeo, signMat);
      signL.position.set(-0.18, 1.45, 0);
      signL.rotation.y = -Math.PI / 2;

      unit.add(signR, signL);
    }

    unit.position.set(cfg.x || 0, 0, cfg.z || 0);
    group.add(unit);
  }

  function addScreen(group, station, cfg, targetName, lineHex) {
    const width = station.width || 12;
    const xSide = cfg.xSide >= 0 ? 1 : -1;
    const tex = createScreenTexture(station, targetName, lineHex);

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.width || 4.2, cfg.height || 2.0),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(xSide * (width / 2 - 0.45), cfg.y || 2.35, cfg.z || 0);
    mesh.rotation.y = xSide > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(mesh);
  }

  function addBench(group, cfg) {
    const benchLen = cfg.length || 3.6;
    const x = cfg.x ?? -2.3;
    const z = cfg.z ?? 0;
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xe6d69c, roughness: 0.6 });

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.48, benchLen), benchMat);
    seat.position.set(x, 0.24, z);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, benchLen), benchMat);
    back.position.set(x - 0.48, 0.65, z);

    group.add(seat, back);
  }

  function addTracks(group, station) {
    const len = station.length || 140;
    const width = station.width || 12;
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x242c34, roughness: 0.95 });

    [-width / 2 - 2.7, width / 2 + 2.7].forEach(x => {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, len + 50), trackMat);
      bed.position.set(x, -1.15, 0);
      group.add(bed);
    });
  }

  function buildStation(opts) {
    const { station, lineHex, targetName } = opts;
    const group = new THREE.Group();
    const preset = station.preset || "apg_escalator";
    const boardTex = createStationBoardTexture(station, lineHex);

    addFloorAndYellowLine(group, station);
    addApgAndWallBand(group, station);
    addBoardSeries(group, station, boardTex);

    if (preset === "stacked_apg") {
      addPillars(group, station);
    }

    addCeilingAndLights(group, station);

    (station.escalators || []).forEach(cfg => addEscalator(group, cfg, boardTex));
    (station.screens || []).forEach(cfg => addScreen(group, station, cfg, targetName, lineHex));
    (station.benches || []).forEach(cfg => addBench(group, cfg));

    addTracks(group, station);
    return group;
  }

  return { buildStation };
})();
