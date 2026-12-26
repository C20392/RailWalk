window.RailWalkStation = (() => {
  function cleanDestText(targetName) {
    return String(targetName || "終點").replace(/^往\s*/, "").trim() || "終點";
  }

  function createTileTexture(baseHex, lineHex, repeatX = 12, repeatY = 72) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // 加入微弱石材雜訊，避免看起來像純色方格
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

  function createTactileTexture(repeatY = 90) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#8f9499";
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = "#5b6166";
    for (let y = 14; y < 128; y += 26) {
      for (let x = 14; x < 128; x += 26) {
        ctx.beginPath();
        ctx.arc(x, y, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, repeatY);
    return tex;
  }

  function createContactShadowTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, "rgba(15, 20, 26, 0.55)");
    grad.addColorStop(0.65, "rgba(15, 20, 26, 0.2)");
    grad.addColorStop(1, "rgba(15, 20, 26, 0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  function addContactShadow(group, x, z, width, depth) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.015, z);
    group.add(shadow);
  }

  function createStationBoardTexture(station, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = lineHex || "#007a53";
    ctx.fillRect(0, 0, 768, 160);

    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 752, 144);

    const code = station.code || "G11";
    const prefix = (code.match(/^[A-Z]+/) || ["G"])[0];
    const num = code.replace(/^[A-Z]+/, "") || "11";

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 22, 84, 116);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(prefix, 68, 64);
    ctx.font = "bold 46px sans-serif";
    ctx.fillText(num, 68, 120);

    ctx.textAlign = "left";
    ctx.font = "bold 58px sans-serif";
    ctx.fillText(station.name || "小南門", 132, 82);
    ctx.font = "600 24px sans-serif";
    ctx.fillText((station.enName || "XIAONANMEN").toUpperCase(), 134, 124);

    ctx.textAlign = "right";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("月台", 738, 76);
    ctx.font = "600 20px sans-serif";
    ctx.fillText("Platform", 738, 114);

    return new THREE.CanvasTexture(canvas);
  }

  function createCarBadgeTexture(carNum, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 180;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#12382b";
    ctx.fillRect(0, 0, 180, 128);
    ctx.fillStyle = lineHex || "#007a53";
    ctx.fillRect(0, 0, 180, 16);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("車廂", 16, 56);
    ctx.font = "16px sans-serif";
    ctx.fillText("Car", 16, 84);

    ctx.textAlign = "right";
    ctx.font = "bold 66px sans-serif";
    ctx.fillText(String(carNum), 164, 102);

    return new THREE.CanvasTexture(canvas);
  }

  function createWarningTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f2c328";
    ctx.fillRect(0, 0, 320, 128);
    ctx.strokeStyle = "#2b2b2b";
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, 310, 118);

    ctx.fillStyle = "#181818";
    ctx.textAlign = "center";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("小心月台間隙", 160, 56);
    ctx.font = "600 22px sans-serif";
    ctx.fillText("Mind the platform gap", 160, 96);

    return new THREE.CanvasTexture(canvas);
  }

  function createRouteMapTexture(station, targetName, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 280;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f7f8f7";
    ctx.fillRect(0, 0, 1280, 280);

    const activeHex = lineHex || "#007a53";
    ctx.fillStyle = activeHex;
    ctx.fillRect(0, 0, 1280, 26);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`G 松山新店線・往 ${cleanDestText(targetName)}`, 22, 19);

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

    const startX = 72;
    const endX = 1208;
    const lineY = 148;
    const gap = (endX - startX) / (stops.length - 1);

    ctx.strokeStyle = activeHex;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(startX, lineY);
    ctx.lineTo(endX, lineY);
    ctx.stroke();

    stops.forEach((st, idx) => {
      const x = startX + idx * gap;
      const isCurrent = st.name === station.name || st.code === station.code;

      ctx.fillStyle = isCurrent ? "#d9480f" : "#ffffff";
      ctx.strokeStyle = activeHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, lineY, isCurrent ? 13 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#1f2937";
      ctx.font = isCurrent ? "bold 17px sans-serif" : "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(st.code, x, lineY - 26);

      ctx.save();
      ctx.translate(x, lineY + 26);
      ctx.rotate(-0.42);
      ctx.textAlign = "right";
      ctx.fillText(st.name, 0, 0);
      ctx.restore();
    });

    return new THREE.CanvasTexture(canvas);
  }

  function createAdLightboxTexture(seed = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    const palettes = [
      ["#dcebf7", "#1e5b8a", "藝文導覽", "TAIPEI ART"],
      ["#e5f4ec", "#0f6b4a", "城市漫步", "RAILWALK G"]
    ];
    const [bg, accent, title, sub] = palettes[seed % palettes.length];

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(sub, 24, 29);

    ctx.fillStyle = accent;
    ctx.font = "bold 52px sans-serif";
    ctx.fillText(title, 28, 138);
    ctx.fillStyle = "#334155";
    ctx.font = "24px sans-serif";
    ctx.fillText("松山新店線・資訊看板", 28, 194);

    return new THREE.CanvasTexture(canvas);
  }

  function createPrioritySeatTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f2ebd4";
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = "#1f6fb2";
    ctx.lineWidth = 5;
    ctx.strokeRect(86, 18, 340, 92);

    ctx.fillStyle = "#1f6fb2";
    ctx.fillRect(86, 18, 340, 30);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("優先席 Priority Seats", 256, 39);

    ctx.fillStyle = "#1f6fb2";
    for (let i = 0; i < 4; i++) {
      const cx = 132 + i * 74;
      ctx.beginPath();
      ctx.arc(cx, 66, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 10, 77, 20, 22);
    }

    return new THREE.CanvasTexture(canvas);
  }

  function createScreenTexture(station, targetName, lineHex) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#0b1116";
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = lineHex || "#007a53";
    ctx.fillRect(0, 0, 512, 46);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(`${station.name || "小南門"} 資訊顯示器`, 256, 31);

    ctx.fillStyle = "#7dffb3";
    ctx.font = "bold 46px sans-serif";
    ctx.fillText(`往 ${cleanDestText(targetName)}`, 256, 134);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "22px sans-serif";
    ctx.fillText("請於導盲磚後方排隊候車", 256, 198);

    return new THREE.CanvasTexture(canvas);
  }

  function addFloorAndYellowLine(group, station) {
    const len = station.length || 140;
    const width = station.width || 12;

    const floorTex = createTileTexture(
      station.floorColor || "#dfd9ce",
      station.tileLineColor || "#aba396",
      12,
      Math.max(24, Math.round(len / 2.0))
    );
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.4, len),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 })
    );
    floor.position.set(0, -0.2, 0);
    group.add(floor);

    const tactileTex = createTactileTexture(Math.max(30, Math.round(len / 1.5)));
    const guideMat = new THREE.MeshBasicMaterial({ color: 0x3b6ea5 });
    [-width / 2 + 0.85, width / 2 - 0.85].forEach(x => {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.45, len - 3),
        new THREE.MeshBasicMaterial({ map: tactileTex })
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(x, 0.02, 0);
      group.add(strip);

      const lineOffset = x < 0 ? 1.55 : -1.55;
      const queueLine = new THREE.Mesh(new THREE.PlaneGeometry(0.08, len - 6), guideMat);
      queueLine.rotation.x = -Math.PI / 2;
      queueLine.position.set(x + lineOffset, 0.025, 0);
      group.add(queueLine);
    });
  }

  function addApgWithDetails(group, station, lineHex, targetName) {
    const len = station.length || 140;
    const width = station.width || 12;
    const activeHex = lineHex || "#007a53";

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc5ccd2, metalness: 0.48, roughness: 0.32 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x242a30, roughness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2c3b44,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
      roughness: 0.14
    });
    const wallTileTex = createTileTexture("#c8c1b6", "#8d867c", 6, Math.max(16, Math.round(len / 4.2)));
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTileTex, roughness: 0.78 });
    const trimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(activeHex) });

    const routeTex = createRouteMapTexture(station, targetName, activeHex);
    const warnTex = createWarningTexture();
    const carBadges = [1, 2, 3, 4].map(n => createCarBadgeTexture(n, activeHex));
    const adTexA = createAdLightboxTexture(0);
    const adTexB = createAdLightboxTexture(1);

    [-width / 2 + 0.18, width / 2 - 0.18].forEach((x, sideIdx) => {
      const isRight = sideIdx === 1;
      const rotY = isRight ? -Math.PI / 2 : Math.PI / 2;
      const faceX = x + (isRight ? -0.14 : 0.14);
      const backWallX = x + (isRight ? 1.55 : -1.55);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, len), wallMat);
      backWall.position.set(backWallX, 2.5, 0);
      group.add(backWall);

      for (let z = -len / 2 + 18; z <= len / 2 - 18; z += 34) {
        const ad = new THREE.Mesh(
          new THREE.PlaneGeometry(5.6, 1.75),
          new THREE.MeshBasicMaterial({ map: ((z + 1000) % 68 < 34) ? adTexA : adTexB })
        );
        ad.position.set(backWallX + (isRight ? -0.24 : 0.24), 2.75, z);
        ad.rotation.y = rotY;
        group.add(ad);
      }

      const mezzanineBand = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.45, len - 6), frameMat);
      mezzanineBand.position.set(x * 0.94, 4.95, 0);
      group.add(mezzanineBand);

      const mezzanineGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, len - 8), glassMat);
      mezzanineGlass.position.set(x * 0.94, 4.95, 0);
      group.add(mezzanineGlass);

      let carIdx = 0;
      for (let z = -len / 2 + 12; z <= len / 2 - 12; z += 14) {
        const baseRail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 12.8), frameMat);
        baseRail.position.set(x, 0.14, z);
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 12.8), trimMat);
        topTrim.position.set(x, 1.48, z);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 12.2), glassMat);
        glass.position.set(x, 0.86, z);
        group.add(baseRail, topTrim, glass);

        for (let pz = -5.4; pz <= 5.4; pz += 2.7) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.34, 0.16), darkTrimMat);
          post.position.set(x, 0.8, z + pz);
          group.add(post);
        }

        const warn = new THREE.Mesh(
          new THREE.PlaneGeometry(1.55, 0.44),
          new THREE.MeshBasicMaterial({ map: warnTex })
        );
        warn.position.set(faceX, 1.24, z - 4.3);
        warn.rotation.y = rotY;
        group.add(warn);

        const badgeTex = carBadges[carIdx % carBadges.length];
        carIdx += 1;
        const badge = new THREE.Mesh(
          new THREE.PlaneGeometry(0.84, 0.48),
          new THREE.MeshBasicMaterial({ map: badgeTex })
        );
        badge.position.set(faceX, 1.24, z + 4.3);
        badge.rotation.y = rotY;
        group.add(badge);

        const mapPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(2.65, 0.56),
          new THREE.MeshBasicMaterial({ map: routeTex })
        );
        mapPlane.position.set(faceX, 1.26, z);
        mapPlane.rotation.y = rotY;
        group.add(mapPlane);
      }
    });
  }

  function addBoardSeries(group, station, boardTex) {
    const len = station.length || 140;
    const width = station.width || 12;
    const boardGeo = new THREE.PlaneGeometry(4.6, 0.96);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });

    for (let z = -len / 2 + 18; z <= len / 2 - 18; z += 28) {
      const bR = new THREE.Mesh(boardGeo, boardMat);
      bR.position.set(width / 2 - 0.34, 4.02, z);
      bR.rotation.y = -Math.PI / 2;

      const bL = new THREE.Mesh(boardGeo, boardMat);
      bL.position.set(-width / 2 + 0.34, 4.02, z);
      bL.rotation.y = Math.PI / 2;

      group.add(bR, bL);
    }
  }

  function addPillars(group, station) {
    const len = station.length || 140;
    const height = station.height || 5.8;
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 0.25, roughness: 0.45 });

    for (let z = -len / 2 + 22; z <= len / 2 - 22; z += 28) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, height, 20), pillarMat);
      pillar.position.set(0, height / 2, z);
      group.add(pillar);
      addContactShadow(group, 0, z, 2.0, 2.0);
    }
  }

  function addCeilingAndLights(group, station) {
    const len = station.length || 140;
    const width = station.width || 12;
    const height = station.height || 5.9;

    const ceil = new THREE.Mesh(
      new THREE.BoxGeometry(width + 12, 0.35, len + 20),
      new THREE.MeshStandardMaterial({ color: 0x8d979f, roughness: 0.78 })
    );
    ceil.position.set(0, height, 0);
    group.add(ceil);

    const louverMat = new THREE.MeshStandardMaterial({ color: 0x626c74, metalness: 0.5, roughness: 0.4 });
    const centerLouver = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, len - 8), louverMat);
    centerLouver.position.set(0, height - 0.18, 0);
    group.add(centerLouver);

    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffdf7 });
    for (let z = -len / 2 + 10; z <= len / 2 - 10; z += 12) {
      [-3.5, 3.5].forEach(x => {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.85), lampMat);
        lamp.position.set(x, height - 0.22, z);
        group.add(lamp);
      });
    }
  }

  function createTrashBinDecalTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 448;
    const ctx = canvas.getContext("2d");

    // 不鏽鋼外框與門縫
    ctx.fillStyle = "#b8c0c7";
    ctx.fillRect(0, 0, 512, 448);
    ctx.fillStyle = "#4b5258";
    ctx.fillRect(250, 52, 12, 372);

    // 頂部不鏽鋼橫條與兩個內嵌投口（平貼，不凸出）
    ctx.fillStyle = "#cfd6dc";
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = "#1b2024";
    [136, 376].forEach((cx) => {
      ctx.beginPath();
      ctx.ellipse(cx, 28, 52, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 門板暗扣
    [128, 384].forEach((cx) => {
      ctx.fillStyle = "#8d969e";
      ctx.fillRect(cx - 26, 82, 52, 34);
      ctx.strokeStyle = "#5c646b";
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - 26, 82, 52, 34);
    });

    // 左側：一般垃圾 Trash（上白下桃紅）
    ctx.fillStyle = "#f4f6f8";
    ctx.fillRect(24, 146, 214, 108);
    ctx.fillStyle = "#c8256b";
    ctx.fillRect(24, 254, 214, 168);

    // 投垃圾小人
    ctx.fillStyle = "#c8256b";
    ctx.beginPath();
    ctx.arc(154, 168, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#c8256b";
    ctx.beginPath();
    ctx.moveTo(154, 180);
    ctx.lineTo(146, 206);
    ctx.lineTo(166, 222);
    ctx.moveTo(152, 190);
    ctx.lineTo(126, 202);
    ctx.stroke();
    ctx.strokeRect(96, 204, 34, 38);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("一般垃圾", 131, 298);
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("Trash", 131, 326);

    // 右側：資源回收 Recycling（上白下藍）
    ctx.fillStyle = "#f4f6f8";
    ctx.fillRect(274, 146, 214, 108);
    ctx.fillStyle = "#1c7ed6";
    ctx.fillRect(274, 254, 214, 168);

    // 回收箭頭框
    ctx.strokeStyle = "#1c7ed6";
    ctx.lineWidth = 8;
    ctx.strokeRect(348, 164, 66, 66);
    ctx.beginPath();
    ctx.moveTo(358, 174);
    ctx.lineTo(404, 220);
    ctx.moveTo(404, 174);
    ctx.lineTo(358, 220);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("資源回收", 381, 298);
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("Recycling", 381, 326);

    // 分類小圖示方塊
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.fillRect(44 + c * 62, 344 + r * 36, 44, 26);
        ctx.fillRect(294 + c * 62, 344 + r * 36, 44, 26);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function addTrashBin(group, z, rotY = 0) {
    const binGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xc5cdd4,
      metalness: 0.72,
      roughness: 0.28
    });

    // 微收窄梯形機身
    const shape = new THREE.Shape();
    shape.moveTo(-0.34, 0);
    shape.lineTo(0.34, 0);
    shape.lineTo(0.28, 1.02);
    shape.lineTo(-0.28, 1.02);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2
    });
    bodyGeo.translate(0, 0, -0.58);
    bodyGeo.rotateY(Math.PI / 2);

    const body = new THREE.Mesh(bodyGeo, steelMat);
    binGroup.add(body);

    const decalTex = createTrashBinDecalTexture();
    const frontDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.96),
      new THREE.MeshBasicMaterial({ map: decalTex, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    frontDecal.position.set(0, 0.52, 0.335);
    binGroup.add(frontDecal);

    const backDecal = frontDecal.clone();
    backDecal.rotation.y = Math.PI;
    backDecal.position.set(0, 0.52, -0.335);
    binGroup.add(backDecal);

    binGroup.position.set(0, 0, z);
    binGroup.rotation.y = rotY;
    group.add(binGroup);
    addContactShadow(group, 0, z, 1.9, 1.25);
  }

    return new THREE.CanvasTexture(canvas);
  }

  function addTrashBin(group, z, rotY = 0) {
    const binGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xc9d0d6,
      metalness: 0.72,
      roughness: 0.28
    });
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x161a1e });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.02, 0.62), steelMat);
    body.position.set(0, 0.51, 0);
    binGroup.add(body);

    [-0.28, 0.28].forEach(x => {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 18), holeMat);
      hole.position.set(x, 1.03, 0);
      binGroup.add(hole);
    });

    const decalTex = createTrashBinDecalTexture();
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.78),
      new THREE.MeshBasicMaterial({ map: decalTex })
    );
    decal.position.set(0, 0.46, 0.32);
    binGroup.add(decal);

    binGroup.position.set(0, 0, z);
    binGroup.rotation.y = rotY;
    group.add(binGroup);
    addContactShadow(group, 0, z, 1.9, 1.25);
  }

  function addCenterStair(group, z = -24) {
    const stairGroup = new THREE.Group();
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x6f757c, roughness: 0.75 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xc5cdd4, metalness: 0.55, roughness: 0.3 });

    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.26, 0.75), stepMat);
      step.position.set(0, 0.13 + t * 3.4, -i * 0.55);
      stairGroup.add(step);
    }

    [-1.72, 1.72].forEach(x => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 10.5), railMat);
      rail.position.set(x, 2.55, -3.6);
      rail.rotation.x = 0.42;
      stairGroup.add(rail);
    });

    stairGroup.position.set(0, 0, z);
    group.add(stairGroup);

    addTrashBin(group, z + 5.8, 0);
  }

  function addEscalator(group, station, cfg, boardTex) {
    const len = station.length || 140;
    const unit = new THREE.Group();
    const escLen = Math.min(cfg.length || 9.5, 10.5);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xc5cdd4, metalness: 0.52, roughness: 0.3 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x3b434b, roughness: 0.68 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.35 });

    [-1.05, 1.05].forEach(x => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, escLen), stepMat);
      slope.position.set(x, 1.25, 0);
      slope.rotation.x = -0.32;
      unit.add(slope);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, escLen), railMat);
      rail.position.set(x, 2.05, 0);
      rail.rotation.x = -0.32;
      unit.add(rail);
    });

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.35, escLen - 0.5), steelMat);
    sideWall.position.set(0, 1.18, 0);
    unit.add(sideWall);

    if (boardTex) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.72), new THREE.MeshBasicMaterial({ map: boardTex }));
      sign.position.set(0, 1.45, escLen / 2 - 0.15);
      unit.add(sign);
    }

    const safeZ = cfg.z ?? (-len / 2 + 16);
    unit.position.set(cfg.x || 0, 0, safeZ);
    group.add(unit);
    addContactShadow(group, cfg.x || 0, safeZ, 3.8, escLen + 1.4);
    addTrashBin(group, safeZ + escLen / 2 + 3.2);
  }

  function addScreen(group, station, cfg, targetName, lineHex) {
    const width = station.width || 12;
    const height = station.height || 5.9;
    const xSide = cfg.xSide >= 0 ? 1 : -1;
    const tex = createScreenTexture(station, targetName, lineHex);

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 0.96),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(xSide * (width / 2 - 1.5), height - 1.1, cfg.z || 0);
    mesh.rotation.y = xSide > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(mesh);
  }

  function addBench(group, cfg) {
    const benchLen = cfg.length || 3.8;
    const x = cfg.x ?? -1.8;
    const z = cfg.z ?? 0;
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0xefe3b8, roughness: 0.58 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd2, metalness: 0.45, roughness: 0.35 });
    const seatTex = createPrioritySeatTexture();

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, benchLen), cushionMat);
    seat.position.set(x, 0.44, z);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, benchLen), cushionMat);
    back.position.set(x - 0.48, 0.82, z);

    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(benchLen * 0.82, 0.46),
      new THREE.MeshBasicMaterial({ map: seatTex })
    );
    decal.position.set(x - 0.38, 0.84, z);
    decal.rotation.y = Math.PI / 2;

    [-benchLen * 0.38, benchLen * 0.38].forEach(lz => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.14), legMat);
      leg.position.set(x, 0.2, z + lz);
      group.add(leg);
    });

    group.add(seat, back, decal);
    addContactShadow(group, x, z, 1.9, benchLen + 0.7);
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
    addApgWithDetails(group, station, lineHex, targetName);
    addBoardSeries(group, station, boardTex);

    if (preset === "stacked_apg") {
      addPillars(group, station);
    }

    addCeilingAndLights(group, station);

    const escalators = station.escalators && station.escalators.length
      ? station.escalators
      : [{ x: 0, z: -18, length: 9.5 }];
    escalators.forEach(cfg => addEscalator(group, station, cfg, boardTex));

    (station.screens || []).forEach(cfg => addScreen(group, station, cfg, targetName, lineHex));

    const benches = station.benches && station.benches.length
      ? station.benches
      : [{ x: -1.6, z: 6, length: 3.8 }];
    benches.forEach(cfg => addBench(group, cfg));

    addTracks(group, station);
    return group;
  }

  return { buildStation };
})();
