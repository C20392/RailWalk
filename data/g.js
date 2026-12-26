window.STATIONS_G = {
  G12: {
    code: "G12",
    name: "西門",
    line: "G",
    defaultDest: "松山",
    prev: null,
    next: "G13",
    nextDest: "松山",
    hasTrash: true,
    transfers: ["BL11"]
  },
  G13: {
    code: "G13",
    name: "北門",
    line: "G",
    defaultDest: "新店",
    prev: "G12",
    prevDest: "新店",
    next: null,
    hasTrash: true,
    transfers: []
  }
};
