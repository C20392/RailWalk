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
    canvas.height = 640;
    const ctx = canvas.getContext("2d");

    // 不鏽鋼櫃面與上方橫條、中縫
    ctx.fillStyle = "#c6cdd3";
    ctx.fillRect(0, 0, 512, 640);
    ctx.fillStyle = "#8a939b";
    ctx.fillRect(18, 16, 476, 108);
    ctx.fillStyle = "#4d555c";
    ctx.fillRect(250, 124, 12, 496);

    // 兩扇門板與暗扣
    [130, 382].forEach((cx) => {
      ctx.fillStyle = "#cfd6dc";
      ctx.fillRect(cx - 104, 134, 208, 476);
      ctx.strokeStyle = "#6c757d";
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 104, 134, 208, 476);

      ctx.fillStyle = "#b8c0c7";
      ctx.fillRect(cx - 28, 162, 56, 42);
      ctx.strokeRect(cx - 28, 162, 56, 42);
    });

    // 左側：一般垃圾 Trash（上白下桃紅）
    ctx.fillStyle = "#f5f7f9";
    ctx.fillRect(34, 256, 192, 138);
    ctx.fillStyle = "#c92a6a";
    ctx.fillRect(34, 394, 192, 206);

    // 投垃圾小人
    ctx.fillStyle = "#c92a6a";
    ctx.beginPath();
    ctx.arc(154, 286, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c92a6a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(154, 300);
    ctx.lineTo(144, 334);
    ctx.lineTo(166, 356);
    ctx.moveTo(152, 314);
    ctx.lineTo(122, 330);
    ctx.stroke();
    ctx.strokeRect(86, 332, 38, 48);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 38px sans-serif";
    ctx.fillText("一般垃圾", 130, 444);
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("Trash", 130, 476);

    // 右側：資源回收 Recycling（上白下藍）
    ctx.fillStyle = "#f5f7f9";
    ctx.fillRect(286, 256, 192, 138);
    ctx.fillStyle = "#1971c2";
    ctx.fillRect(286, 394, 192, 206);

    // 四角回收標誌
    ctx.strokeStyle = "#1971c2";
    ctx.lineWidth = 9;
    ctx.strokeRect(348, 280, 68, 68);
    ctx.beginPath();
    ctx.moveTo(358, 290);
    ctx.lineTo(406, 338);
    ctx.moveTo(406, 290);
    ctx.lineTo(358, 338);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 38px sans-serif";
    ctx.fillText("資源回收", 382, 444);
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("Recycling", 382, 476);

    // 底部 2x3 小圖示格
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.fillRect(48 + c * 58, 496 + r * 44, 44, 30);
        ctx.fillRect(300 + c * 58, 496 + r * 44, 44, 30);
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
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x14181c });

    // 較高瘦、微收窄的立式梯形櫃身
    const shape = new THREE.Shape();
    shape.moveTo(-0.36, 0);
    shape.lineTo(0.36, 0);
    shape.lineTo(0.27, 1.24);
    shape.lineTo(-0.27, 1.24);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2
    });
    bodyGeo.translate(0, 0, -0.48);
    bodyGeo.rotateY(Math.PI / 2);
    binGroup.add(new THREE.Mesh(bodyGeo, steelMat));

    // 頂部兩個圓形投口（真正掉垃圾的位置）
    [-0.24, 0.24].forEach((x) => {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20), holeMat);
      hole.position.set(x, 1.255, 0);
      binGroup.add(hole);
    });

    // 側邊不鏽鋼管架
    [-0.53, 0.53].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 12), steelMat);
      rail.position.set(x, 0.36, 0);
      binGroup.add(rail);
    });

    const decalTex = createTrashBinDecalTexture();
    const frontDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.16),
      new THREE.MeshBasicMaterial({ map: decalTex, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    frontDecal.position.set(0, 0.63, 0.345);
    frontDecal.rotation.x = -0.07;
    binGroup.add(frontDecal);

    const backDecal = frontDecal.clone();
    backDecal.rotation.y = Math.PI;
    backDecal.rotation.x = 0.07;
    backDecal.position.set(0, 0.63, -0.345);
    binGroup.add(backDecal);

    binGroup.position.set(0, 0, z);
    binGroup.rotation.y = rotY;
    group.add(binGroup);
    addContactShadow(group, 0, z, 1.6, 1.15);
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
