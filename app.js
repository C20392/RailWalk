const App = {
  currentStationId: "BL11", // 預設西門站
  timers: [],
  isMoving: false,

  // 清除上一站所有 DOM 與計時器，避免手機/iPad 越搭越卡
  clearCurrentStation() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers = [];
    document.getElementById("station-container").innerHTML = "";
    document.getElementById("action-buttons").innerHTML = "";
  },

  getStationData(id) {
    return (window.STATIONS_BL && window.STATIONS_BL[id]) ||
           (window.STATIONS_G && window.STATIONS_G[id]) || null;
  },

  enterStation(stationId) {
    this.clearCurrentStation();
    const st = this.getStationData(stationId);
    if (!st) return;

    this.currentStationId = stationId;
    this.isMoving = false;

    const line = window.LINES[st.line];
    document.getElementById("line-badge").textContent = line.code;
    document.getElementById("line-badge").style.background = line.color;
    document.getElementById("station-title").textContent = `${st.code} ${st.name}`;

    const container = document.getElementById("station-container");
    container.innerHTML = `
      ${Components.createPIDS(`列車進站中：往 ${st.defaultDest}`)}
      <div class="train-track">
        ${Components.createTrainSVG(line.color, st.defaultDest)}
      </div>
      ${st.hasTrash ? Components.createTrashBinSVG() : ""}
    `;

    // 觸發進站動畫
    const t1 = setTimeout(() => {
      const train = document.getElementById("train-unit");
      if (train) train.classList.add("arrived");
    }, 120);

    // 停妥後開門並顯示按鈕
    const t2 = setTimeout(() => {
      const train = document.getElementById("train-unit");
      const pids = document.getElementById("pids-board");
      if (train) train.classList.add("doors-open");
      if (pids) pids.textContent = `停靠：${st.name}站（車門開啟）`;
      this.renderButtons(st);
    }, 2400);

    this.timers.push(t1, t2);
  },

  renderButtons(st) {
    const box = document.getElementById("action-buttons");
    box.innerHTML = "";

    if (st.next) {
      const nextSt = this.getStationData(st.next);
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = `搭車前往：${nextSt.name}`;
      btn.onclick = () => this.leaveStation(st.next);
      box.appendChild(btn);
    }

    if (st.prev) {
      const prevSt = this.getStationData(st.prev);
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = `搭車前往：${prevSt.name}`;
      btn.onclick = () => this.leaveStation(st.prev);
      box.appendChild(btn);
    }

    if (st.transfers && st.transfers.length > 0) {
      st.transfers.forEach((tid) => {
        const tSt = this.getStationData(tid);
        const tLine = window.LINES[tSt.line];
        const btn = document.createElement("button");
        btn.className = "btn btn-secondary";
        btn.style.background = tLine.color;
        btn.textContent = `轉乘 ${tLine.name}`;
        btn.onclick = () => this.enterStation(tid);
        box.appendChild(btn);
      });
    }
  },

  leaveStation(nextStationId) {
    if (this.isMoving) return;
    this.isMoving = true;

    const nextSt = this.getStationData(nextStationId);
    const line = window.LINES[nextSt.line];
    const train = document.getElementById("train-unit");
    const pids = document.getElementById("pids-board");

    document.getElementById("action-buttons").innerHTML = "";
    if (pids) pids.textContent = `車門關閉，列車即將開往 ${nextSt.name}`;
    if (train) train.classList.remove("doors-open");

    // 關門後駛離
    const t1 = setTimeout(() => {
      if (train) train.classList.add("departing");
    }, 900);

    // 駛離畫面後，立刻清空舊車站並顯示行駛中過渡層
    const t2 = setTimeout(() => {
      this.clearCurrentStation();
      const overlay = document.getElementById("transit-overlay");
      const bar = document.getElementById("transit-bar");
      const text = document.getElementById("transit-text");
      const fill = document.getElementById("transit-progress");

      bar.style.background = line.color;
      fill.style.background = line.color;
      fill.style.width = "0%";
      text.textContent = `前往 ${nextSt.name}站 ...`;
      overlay.classList.remove("hidden");

      setTimeout(() => { fill.style.width = "100%"; }, 50);

      const t3 = setTimeout(() => {
        overlay.classList.add("hidden");
        this.enterStation(nextStationId);
      }, 1700);
      this.timers.push(t3);
    }, 2500);

    this.timers.push(t1, t2);
  }
};

window.addEventListener("DOMContentLoaded", () => {
  App.enterStation("BL11");
});
