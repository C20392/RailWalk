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

    ctx.strokeStyle = "rgba(255,255,255,0.65)";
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

  function createCarBadgeTexture(carNum, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#163b2d";
    ctx.fillRect(0, 0, 160, 128);
    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 160, 18);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("車廂 Car", 80, 48);
    ctx.font = "bold 56px sans-serif";
    ctx.fillText(String(carNum), 80, 106);

    return new THREE.CanvasTexture(canvas);
  }

  function createWarningTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f4c430";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#222222";
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 116);

    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("小心月台間隙", 128, 54);
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("Mind the gap", 128, 94);

    return new THREE.CanvasTexture(canvas);
  }

    function cleanDestText(targetName) {
    return String(targetName || "終點").replace(/^往\s*/, "").trim() || "終點";
  }

  function createRouteMapTexture(station, targetName, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 280;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f4f6f5";
    ctx.fillRect(0, 0, 1280, 280);

    // 頂部綠線包邊
    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 1280, 28);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`G 松山新店線・往 ${cleanDestText(targetName)}`, 24, 20);

    const stops = [
      { code: "G01", name: "新店" },
      { code: "G03", name: "七張" },
      { code: "G04", name: "大坪林" },
      { code: "G07", name: "公館" },
      { code: "G09", name: "古亭" },
      { code: "G10", name: "中正紀念堂" },
      { code: "G11", name: "小南門" },
      { code: "G12", name: "西門" },
      { code: "G13", name: "北門" },
      { code: "G14", name: "中山" },
      { code: "G19", name: "松山" }
    ];

    const startX = 64;
    const endX = 1216;
    const lineY = 148;
    const gap = (endX - startX) / (stops.length - 1);

    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(startX, lineY);
    ctx.lineTo(endX, lineY);
    ctx.stroke();

    stops.forEach((st, idx) => {
      const x = startX + idx * gap;
      const isCurrent = st.name === station.name || st.code === station.code;

      ctx.fillStyle = isCurrent ? "#d9480f" : "#ffffff";
      ctx.strokeStyle = lineHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, lineY, isCurrent ? 14 : 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#1f2937";
      ctx.font = isCurrent ? "bold 18px sans-serif" : "15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(st.code, x, lineY - 26);

      ctx.save();
      ctx.translate(x, lineY + 26);
      ctx.rotate(-0.45);
      ctx.textAlign = "right";
      ctx.fillText(st.name, 0, 0);
      ctx.restore();
    });

    return new THREE.CanvasTexture(canvas);
  }

  function createScreenTexture(station, targetName, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#090d12";
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = lineHex;
    ctx.fillRect(0, 0, 512, 46);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(`${station.name || ""} 資訊顯示器`, 256, 31);

    ctx.fillStyle = "#7dffb3";
    ctx.font = "bold 46px sans-serif";
    ctx.fillText(`往 ${cleanDestText(targetName)}`, 256, 134);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "22px sans-serif";
    ctx.fillText("請於黃線後方候車", 256, 198);

    return new THREE.CanvasTexture(canvas);
  }

  function addApgWithDetails(group, station, lineHex, targetName) {
    const len = station.length || 140;
    const width = station.width || 12;
    const apgMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.55, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x26323c,
      metalness: 0.35,
      transparent: true,
      opacity: 0.55,
      roughness: 0.18
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(station.wallColor || "#eadcc0"),
      roughness: 0.72
    });
    const trimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(lineHex) });

    const routeTex = createRouteMapTexture(station, targetName, lineHex);
    const warnTex = createWarningTexture();
    const carBadges = [1, 2, 3, 4].map(n => createCarBadgeTexture(n, lineHex));

    [-width / 2 + 0.18, width / 2 - 0.18].forEach((x, sideIdx) => {
      const isRight = sideIdx === 1;
      const rotY = isRight ? -Math.PI / 2 : Math.PI / 2;
      const faceX = x + (isRight ? -0.14 : 0.14);

      const wallBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, len - 4), wallMat);
      wallBand.position.set(x, 3.65, 0);
      group.add(wallBand);

      let carIdx = 0;
      for (let z = -len / 2 + 12; z <= len / 2 - 12; z += 14) {
        // 矮框＋深色玻璃門扇＋垂直分隔柱
        const baseRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 12.8), apgMat);
        baseRail.position.set(x, 0.12, z);
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 12.8), trimMat);
        topTrim.position.set(x, 1.38, z);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.16, 12.4), glassMat);
        glass.position.set(x, 0.8, z);
        group.add(baseRail, topTrim, glass);

        for (let pz = -5.4; pz <= 5.4; pz += 2.7) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.24, 0.14), apgMat);
          post.position.set(x, 0.76, z + pz);
          group.add(post);
        }

        // 黃色警示貼紙
        const warn = new THREE.Mesh(
          new THREE.PlaneGeometry(1.35, 0.42),
          new THREE.MeshBasicMaterial({ map: warnTex })
        );
        warn.position.set(faceX, 1.18, z - 4.7);
        warn.rotation.y = rotY;
        group.add(warn);

        // 縮小並對齊的車廂編號徽章
        const badgeTex = carBadges[carIdx % carBadges.length];
        carIdx += 1;
        const badge = new THREE.Mesh(
          new THREE.PlaneGeometry(0.72, 0.46),
          new THREE.MeshBasicMaterial({ map: badgeTex })
        );
        badge.position.set(faceX, 1.18, z + 4.7);
        badge.rotation.y = rotY;
        group.add(badge);

        // 橫幅路線圖面板（貼在門楣上方）
        if (carIdx % 2 === 1) {
          const mapPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(4.8, 0.96),
            new THREE.MeshBasicMaterial({ map: routeTex })
          );
          mapPlane.position.set(faceX, 1.56, z);
          mapPlane.rotation.y = rotY;
          group.add(mapPlane);
        }
      }
    });
  }

  function addBoardSeries(group, station, boardTex) {
    const len = station.length || 140;
    const width = station.width || 12;
    const boardGeo = new THREE.PlaneGeometry(3.2, 1.0);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });

    for (let z = -len / 2 + 18; z <= len / 2 - 18; z += 28) {
      const bR = new THREE.Mesh(boardGeo, boardMat);
      bR.position.set(width / 2 - 0.42, 3.65, z);
      bR.rotation.y = -Math.PI / 2;

      const bL = new THREE.Mesh(boardGeo, boardMat);
      bL.position.set(-width / 2 + 0.42, 3.65, z);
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

  function addEscalator(group, station, cfg, boardTex) {
    const len = station.length || 140;
    const unit = new THREE.Group();
    const escLen = Math.min(cfg.length || 8, 8.5);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb6c0c9, metalness: 0.65, roughness: 0.3 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x38414a, roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.4 });

    [-0.95, 0.95].forEach(x => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, escLen), stepMat);
      slope.position.set(x, 1.05, 0);
      slope.rotation.x = -0.26;
      unit.add(slope);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, escLen), railMat);
      rail.position.set(x, 1.75, 0);
      rail.rotation.x = -0.26;
      unit.add(rail);
    });

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.9, escLen - 0.6), steelMat);
    sideWall.position.set(0, 0.95, 0);
    unit.add(sideWall);

    if (cfg.hasBoard && boardTex) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.82), new THREE.MeshBasicMaterial({ map: boardTex }));
      sign.position.set(0, 2.25, 0);
      unit.add(sign);
    }

    const safeZ = cfg.z ?? (-len / 2 + 10);
    unit.position.set(cfg.x || 0, 0, safeZ);
    group.add(unit);
  }

  function addScreen(group, station, cfg, targetName, lineHex) {
    const width = station.width || 12;
    const height = station.height || 5.2;
    const xSide = cfg.xSide >= 0 ? 1 : -1;
    const tex = createScreenTexture(station, targetName, lineHex);

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.92),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(xSide * (width / 2 - 1.6), height - 0.95, cfg.z || 0);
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

  function buildStation(opts) {
    const { station, lineHex, targetName } = opts;
    const group = new THREE.Group();
    const preset = station.preset || "apg_escalator";
    const boardTex = createStationBoardTexture(station, lineHex);

    addFloorAndYellowLine(group, station);
    addApgWithDetails(group, station, lineHex, targetName);
    addBoardSeries(group, station, boardTex);

    if (preset === "stacked_apg") {
      addPillars(group, station);
    }

    addCeilingAndLights(group, station);

    (station.escalators || []).forEach(cfg => addEscalator(group, station, cfg, boardTex));
    (station.screens || []).forEach(cfg => addScreen(group, station, cfg, targetName, lineHex));
    (station.benches || []).forEach(cfg => addBench(group, cfg));

    addTracks(group, station);
    return group;
  }

  return { buildStation };
})();
