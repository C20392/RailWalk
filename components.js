const Components = {
  // 依路線色產生可開關門的板南線/松山新店線風格列車 SVG
  createTrainSVG(lineColor = "#0070bd", destText = "亞東醫院") {
    return `
      <div class="train-unit" id="train-unit">
        <svg viewBox="0 0 460 150" width="100%" xmlns="http://www.w3.org/2000/svg">
          <!-- 車體主外殼（銀灰不鏽鋼） -->
          <rect x="4" y="10" width="452" height="130" rx="18" fill="#d9e0e7" stroke="#5a6b7c" stroke-width="3"/>
          <!-- 車頂深色帶 -->
          <path d="M22 10 H438 Q456 10 456 26 H4 Q4 10 22 10 Z" fill="#2c3e50"/>
          <!-- 路線波浪色帶（板南線藍 / 松山新店線綠） -->
          <rect x="4" y="96" width="452" height="18" fill="${lineColor}"/>
          <rect x="4" y="114" width="452" height="6" fill="#1e3f66" opacity="0.35"/>

          <!-- 目的地 LED -->
          <rect x="26" y="28" width="96" height="22" rx="4" fill="#111820"/>
          <text x="74" y="44" fill="#ffb74d" font-size="12" font-weight="bold" text-anchor="middle">${destText}</text>

          <!-- 左右車窗 -->
          <rect x="24" y="58" width="96" height="32" rx="6" fill="#2b3f54"/>
          <rect x="340" y="58" width="96" height="32" rx="6" fill="#2b3f54"/>

          <!-- 車門開口背景（開門時露出淺藍座椅） -->
          <rect x="160" y="34" width="140" height="104" fill="#1f2d3a"/>
          <rect x="172" y="96" width="116" height="30" rx="4" fill="#5ec2e6"/>

          <!-- 門框上方黃色警示條 -->
          <rect x="156" y="28" width="148" height="6" fill="#f1c40f"/>

          <!-- 左滑門 -->
          <g class="door-left">
            <rect x="160" y="34" width="69" height="104" fill="#c3ccd6" stroke="#4f5f70" stroke-width="2"/>
            <rect x="174" y="46" width="40" height="40" rx="6" fill="#2b3f54"/>
          </g>
          <!-- 右滑門 -->
          <g class="door-right">
            <rect x="231" y="34" width="69" height="104" fill="#c3ccd6" stroke="#4f5f70" stroke-width="2"/>
            <rect x="246" y="46" width="40" height="40" rx="6" fill="#2b3f54"/>
          </g>

          <!-- 底部邊條 -->
          <rect x="20" y="136" width="420" height="8" rx="4" fill="#3b4956"/>
        </svg>
      </div>
    `;
  },

  createTrashBinSVG() {
    return `
      <div class="prop-trash">
        <svg viewBox="0 0 80 110" width="100%" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="18" width="68" height="86" rx="8" fill="#5d6d7e" stroke="#2c3e50" stroke-width="3"/>
          <rect x="6" y="18" width="68" height="14" rx="4" fill="#34495e"/>
          <!-- 左：資源回收 / 右：一般垃圾 -->
          <rect x="14" y="40" width="22" height="18" rx="3" fill="#1e8449"/>
          <rect x="44" y="40" width="22" height="18" rx="3" fill="#2874a6"/>
          <text x="25" y="74" fill="#fff" font-size="9" text-anchor="middle">回收</text>
          <text x="55" y="74" fill="#fff" font-size="9" text-anchor="middle">垃圾</text>
        </svg>
      </div>
    `;
  },

  createPIDS(text) {
    return `<div id="pids-board" class="pids-board">${text}</div>`;
  }
};
