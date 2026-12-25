window.RailWalkCabin = (() => {
  function createLedTexture(targetName, lineHex) {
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

  function createTrain(opts) {
    const { lineColor, lineHex, targetName } = opts;
    const root = new THREE.Group();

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
    const width = 3.2;
    const height = 2.85;
    const doorHalfGap = 1.15;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len), floorMat);
    floor.position.set(0, 0.07, 0);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len), creamMat);
    ceil.position.set(0, height, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, len - 4), lampMat);
    lamp.position.set(0, height - 0.12, 0);
    root.add(floor, ceil, lamp);

    const centerRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len - 4, 8), metalMat);
    centerRail.rotation.x = Math.PI / 2;
    centerRail.position.set(0, 2.25, 0);
    root.add(centerRail);

    const segLen = (len - doorHalfGap * 2) / 2;
    [-1, 1].forEach(side => {
      const zCenter = side * (doorHalfGap + segLen / 2);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, height, segLen), creamMat);
      wall.position.set(-width / 2 + 0.06, height / 2, zCenter);
      root.add(wall);

      for (let wz = zCenter - segLen / 2 + 2.2; wz <= zCenter + segLen / 2 - 2.2; wz += 3.6) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 2.2), blackWindowMat);
        win.position.set(-width / 2 + 0.04, 1.65, wz);
        root.add(win);
      }

      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, segLen - 3.5), seatMat);
      seat.position.set(-width / 2 + 0.38, 0.35, zCenter);
      root.add(seat);

      const midSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, segLen - 4.2), seatMat);
      midSeat.position.set(0.75, 0.34, zCenter);
      root.add(midSeat);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, height - 0.2, 8), metalMat);
      pole.position.set(0, height / 2, zCenter);
      root.add(pole);

      const outerWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, segLen), steelMat);
      outerWall.position.set(width / 2 - 0.06, height / 2, zCenter);
      const outerBlue = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, segLen), blueBandMat);
      outerBlue.position.set(width / 2 - 0.06, 1.15, zCenter);
      const outerWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.8, segLen - 2), blackWindowMat);
      outerWin.position.set(width / 2 - 0.06, 1.85, zCenter);
      root.add(outerWall, outerBlue, outerWin);
    });

    const doorMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.5, roughness: 0.35 });
    const doorWinMat = new THREE.MeshBasicMaterial({ color: 0x0b0f14 });

    const doorLeft = new THREE.Group();
    const dlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.08), doorMat);
    dlMesh.position.set(width / 2 - 0.06, 1.2, -0.56);
    const dlWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.56), doorWinMat);
    dlWin.position.set(width / 2 - 0.06, 1.65, -0.56);
    doorLeft.add(dlMesh, dlWin);

    const doorRight = new THREE.Group();
    const drMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.08), doorMat);
    drMesh.position.set(width / 2 - 0.06, 1.2, 0.56);
    const drWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.56), doorWinMat);
    drWin.position.set(width / 2 - 0.06, 1.65, 0.56);
    doorRight.add(drMesh, drWin);
    root.add(doorLeft, doorRight);

    const ledTex = createLedTexture(targetName, lineHex);
    const ledPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.32), new THREE.MeshBasicMaterial({ map: ledTex }));
    ledPlane.position.set(-width / 2 + 0.14, 2.4, 0);
    ledPlane.rotation.y = Math.PI / 2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, len - 2), lineMat);
    stripe.position.set(-width / 2 + 0.12, 2.62, 0);
    root.add(ledPlane, stripe);

    [-1, 1].forEach(end => {
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.3), steelMat);
      endWall.position.set(0, height / 2, end * (len / 2));
      root.add(endWall);
    });

    return {
      mesh: root,
      setDoorOpen(amount) {
        doorLeft.position.z = -amount * 0.95;
        doorRight.position.z = amount * 0.95;
      }
    };
  }

  return { createTrain };
})();
