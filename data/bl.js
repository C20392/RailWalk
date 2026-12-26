window.STATIONS_BL = {
  BL10: {
    code: "BL10",
    name: "龍山寺",
    line: "BL",
    defaultDest: "頂埔",
    prev: "BL11",
    prevDest: "南港展覽館",
    next: null,
    hasTrash: true,
    transfers: []
  },
  BL11: {
    code: "BL11",
    name: "西門",
    line: "BL",
    defaultDest: "頂埔",
    prev: "BL12",
    prevDest: "南港展覽館",
    next: "BL10",
    nextDest: "頂埔",
    hasTrash: true,
    transfers: ["G12"]
  },
  BL12: {
    code: "BL12",
    name: "台北車站",
    line: "BL",
    defaultDest: "南港展覽館",
    prev: null,
    next: "BL11",
    nextDest: "頂埔",
    hasTrash: true,
    transfers: []
  }
};
