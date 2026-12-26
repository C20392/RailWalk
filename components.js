const Components3D = {
  // 釋放群組內所有 3D 幾何體與材質，避免 iPad 記憶體累積
  disposeGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  },

  // 建立 3D 月台場景（地板、軌道、牆面、垃圾桶）
  buildPlatform(lineColorHex, hasTrash = true) {
    const group = new THREE.Group();

    // 月台地面
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.4, 6),
      new THREE.MeshStandardMaterial({ color: 0xc8d4df, roughness: 0.7 })
    );
    floor.position.set(0, -0.2, 2.5);
    group.add(floor);

    // 黃色警示線
    const yellowLine = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.02, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xf1c40f })
    );
    yellowLine.position.set(0, 0.01, -0.1);
    group.add(yellowLine);

    // 軌道溝槽底板
    const trackBed = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.3, 4),
      new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.9 })
    );
    trackBed.position.set(0, -1.2, -2.2);
    group.add(trackBed);

    // 後方車站牆面與路線色帶
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(26, 6, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xdce6f0, roughness: 0.6 })
    );
    backWall.position.set(0, 2.0, -4.2);
    group.add(backWall);

    const wallStripe = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.35, 0.34),
      new THREE.MeshStandardMaterial({ color: lineColorHex })
    );
    wallStripe.position.set(0, 2.2, -4.18);
    group.add(wallStripe);

    // 雙格垃圾桶
    if (hasTrash) {
      const binGroup = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 1.1, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x5d6d7e })
      );
      body.position.y = 0.55;
      binGroup.add(body);

      const recycleCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.22, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x1e8449 })
      );
      recycleCap.position.set(-0.22, 0.72, 0.26);
      binGroup.add(recycleCap);

      const trashCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.22, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x2874a6 })
      );
      trashCap.position.set(0.22, 0.72, 0.26);
      binGroup.add(trashCap);

      binGroup.position.set(3.2, 0, 1.2);
      group.add(binGroup);
    }

    return group;
  },

  // 建立 3D 列車外觀（含可滑動左右車門）
  buildTrain(lineColorHex) {
    const train = new THREE.Group();

    // 銀灰車身主體（留出中間車門空間）
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd9e0e7, metalness: 0.35, roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: lineColorHex });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x243342 });

    const leftBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 2.2), bodyMat);
    leftBody.position.set(-3.1, 1.3, 0);
    train.add(leftBody);

    const rightBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 2.2), bodyMat);
    rightBody.position.set(3.1, 1.3, 0);
    train.add(rightBody);

    // 車頂與路線色帶
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.35, 2.3), darkMat);
    roof.position.set(0, 2.85, 0);
    train.add(roof);

    const stripeLeft = new THREE.Mesh(new THREE.BoxGeometry(4.22, 0.32, 2.24), stripeMat);
    stripeLeft.position.set(-3.1, 0.75, 0);
    train.add(stripeLeft);

    const stripeRight = new THREE.Mesh(new THREE.BoxGeometry(4.22, 0.32, 2.24), stripeMat);
    stripeRight.position.set(3.1, 0.75, 0);
    train.add(stripeRight);

    // 車廂內部背板與淺藍座椅（開門時看得見）
    const innerBack = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.6, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xeef5fc })
    );
    innerBack.position.set(0, 1.25, -0.9);
    train.add(innerBack);

    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.5, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x5ec2e6 })
    );
    seat.position.set(0, 0.55, -0.55);
    train.add(seat);

    // 左右車窗
    const winMat = new THREE.MeshStandardMaterial({ color: 0x1d2d3a, metalness: 0.5 });
    const winL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 0.08), winMat);
    winL.position.set(-2.9, 1.75, 1.1);
    train.add(winL);

    const winR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 0.08), winMat);
    winR.position.set(2.9, 1.75, 1.1);
    train.add(winR);

    // 門框上方黃色警示帶
    const topTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf1c40f })
    );
    topTrim.position.set(0, 2.45, 1.1);
    train.add(topTrim);

    // 左右滑動車門
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xb8c4cf, metalness: 0.4 });
    const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.3, 0.08), doorMat);
    doorLeft.position.set(-0.5, 1.2, 1.08);
    train.add(doorLeft);

    const doorRight = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.3, 0.08), doorMat);
    doorRight.position.set(0.5, 1.2, 1.08);
    train.add(doorRight);

    train.userData = { doorLeft, doorRight };
    train.position.set(-16, -0.35, -1.9);
    return train;
  },

  // 建立 3D 車廂內部（行駛中第一人稱視角，對齊板南線淺藍／深藍座椅與扶手）
  buildCabinInterior(lineColorHex) {
    const cabin = new THREE.Group();

    // 淺色反光地板
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0xe5eaee, roughness: 0.25, metalness: 0.1 })
    );
    floor.position.set(0, 0, 0);
    cabin.add(floor);

    // 天花板與 LED 燈條
    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0xdbe3ea })
    );
    ceiling.position.set(0, 2.6, 0);
    cabin.add(ceiling);

    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.9, 0.9].forEach((x) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 13), lightStripMat);
      strip.position.set(x, 2.53, 0);
      cabin.add(strip);
    });

    // 左右側牆
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa });
    [-1.6, 1.6].forEach((x) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 14), wallMat);
      wall.position.set(x, 1.3, 0);
      cabin.add(wall);
    });

    // 淺藍一般座＋深藍博愛座
    const seatLight = new THREE.MeshStandardMaterial({ color: 0x5ec2e6 });
    const seatDark = new THREE.MeshStandardMaterial({ color: 0x1b3a6b });

    [-1.25, 1.25].forEach((x) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 5), seatLight);
      bench.position.set(x, 0.35, -1.5);
      cabin.add(bench);

      const priority = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 2.2), seatDark);
      priority.position.set(x, 0.35, -5.1);
      cabin.add(priority);
    });

    // 中央與兩側不鏽鋼扶手柱
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xc0c8d0, metalness: 0.85, roughness: 0.2 });
    [-0.85, 0.85].forEach((x) => {
      [-1, -4.5].forEach((z) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 12), poleMat);
        pole.position.set(x, 1.3, z);
        cabin.add(pole);
      });
    });

    // 隧道內流動的燈條（模擬窗外高速前進）
    const tunnelLights = new THREE.Group();
    const lampMat = new THREE.MeshBasicMaterial({ color: lineColorHex });
    for (let i = 0; i < 6; i++) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 1.6), lampMat);
      lamp.position.set(0, 1.5, -i * 2.6);
      tunnelLights.add(lamp);
    }
    cabin.add(tunnelLights);
    cabin.userData = { tunnelLights };

    return cabin;
  }
};
