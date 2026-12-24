const CENTER = [18.681, 100.756];
const ZOOM = 13;

const map = L.map("map").setView(CENTER, ZOOM);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap",
  maxZoom: 19
}).addTo(map);

L.marker(CENTER).addTo(map)
  .bindPopup("<b>ตำบลกองควาย</b><br>แม่น้ำน่านไหลผ่านกลางตำบล");

L.marker([18.69, 100.76]).addTo(map)
  .bindPopup("สะพานกองควายประชาพัฒนา");

let prevData = {
  n64: null,
  n1: null
};

function formatStation(d, prev) {
  if (!d) return null;

  const st = d.station || {};
  let level = parseFloat(d.waterlevel_m);
  if (isNaN(level)) level = parseFloat(d.waterlevel_msl);

  const bank = parseFloat(st.min_bank) || parseFloat(st.left_bank) || parseFloat(st.right_bank) || null;

  let bankText = "";
  if (bank !== null && !isNaN(level)) {
    const diffCm = Math.round((bank - level) * 100);
    if (diffCm > 0) bankText = `ต่ำกว่าตลิ่ง ${diffCm} ซม.`;
    else if (diffCm < 0) bankText = `สูงกว่าตลิ่ง ${Math.abs(diffCm)} ซม.`;
    else bankText = "ระดับตลิ่งพอดี";
  }

  let changeText = "";
  if (prev !== null && !isNaN(level)) {
    const changeCm = Math.round((level - prev) * 100);
    if (changeCm > 0) changeText = `เทียบก่อนหน้า +${changeCm} ซม.`;
    else if (changeCm < 0) changeText = `เทียบก่อนหน้า ${changeCm} ซม.`;
    else changeText = `เทียบก่อนหน้า +0 ซม.`;
  }

  const time = d.waterlevel_datetime ? d.waterlevel_datetime.slice(11, 16) + " น." : "";

  return {
    level: isNaN(level) ? null : level,
    bank: bank,
    bankText,
    changeText,
    time,
    rawLevel: level
  };
}

function renderCard(id, title, info, isEstimate = false) {
  const wlEl = document.getElementById(`wl-${id}`);
  const statusEl = document.getElementById(`status-${id}`);

  if (!info || info.level === null) {
    wlEl.innerHTML = "ไม่พบข้อมูล";
    statusEl.textContent = "-";
    return;
  }

  const levelText = info.level.toFixed(2);
  const bankText = info.bank ? info.bank.toFixed(2) : "-";

  wlEl.innerHTML = `
    <div style="font-size:1.45rem;font-weight:700;">ระดับ ${levelText} ม.</div>
    <div style="font-size:0.95rem;margin-top:3px;">ตลิ่ง ${bankText} ม.</div>
    <div style="font-size:0.9rem;color:#b45309;margin-top:2px;">${info.bankText}</div>
  `;

  let extra = "";
  if (isEstimate) {
    extra = `<div style="font-size:0.82rem;color:#64748b;margin-top:4px;">ประมาณการจาก N.1 ลบ 1 ม.</div>`;
  }

  statusEl.innerHTML = `
    <div>${info.changeText || ""}</div>
    <div style="font-size:0.85rem;margin-top:2px;">เวลา ${info.time}</div>
    ${extra}
  `;
}

async function loadData() {
  try {
    const res = await fetch("https://api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_load");
    const json = await res.json();
    const data = json.waterlevel_data?.data || [];

    let n64 = null;
    let n1 = null;

    for (const d of data) {
      const st = d.station || {};
      const name = (st.tele_station_name?.th || "").toLowerCase();
      const code = (st.tele_station_oldcode || "").toUpperCase().trim();
      const lat = parseFloat(st.tele_station_lat);
      const lon = parseFloat(st.tele_station_long);

      if (code === "N.64" || name.includes("ผาขวาง")) {
        n64 = d;
      }

      if (
        code === "N.1" || code === "N1" ||
        name.includes("ป่าไม้") ||
        name.includes("พัฒนาภาคเหนือ") ||
        name.includes("สะพานพัฒนา")
      ) {
        if (lat > 18.76 && lat < 18.83 && lon > 100.75 && lon < 100.81) {
          n1 = d;
        }
      }
    }

    const info64 = formatStation(n64, prevData.n64);
    const info1 = formatStation(n1, prevData.n1);

    // คำนวณที่สะพานกองควาย = N.1 ลบ 1 เมตร
    let infoBridge = null;
    if (info1 && info1.level !== null) {
      const bridgeLevel = info1.level - 1.0;
      infoBridge = {
        level: bridgeLevel,
        bank: info1.bank ? info1.bank - 1.0 : null,   // สมมติตลิ่งต่ำกว่า N.1 ประมาณ 1 ม. เช่นกัน
        bankText: "",
        changeText: info1.changeText,
        time: info1.time,
        rawLevel: bridgeLevel
      };

      // คำนวณต่ำกว่าตลิ่งของสะพาน
      if (infoBridge.bank !== null) {
        const diffCm = Math.round((infoBridge.bank - bridgeLevel) * 100);
        if (diffCm > 0) infoBridge.bankText = `ต่ำกว่าตลิ่งประมาณ ${diffCm} ซม.`;
        else if (diffCm < 0) infoBridge.bankText = `สูงกว่าตลิ่งประมาณ ${Math.abs(diffCm)} ซม.`;
        else infoBridge.bankText = "ใกล้ระดับตลิ่ง";
      }
    }

    renderCard("n64", "N.64", info64);
    renderCard("n1", "N.1", info1);
    renderCard("bridge", "สะพานกองควาย", infoBridge, true);

    if (info64) prevData.n64 = info64.rawLevel;
    if (info1) prevData.n1 = info1.rawLevel;

    document.getElementById("last-update").textContent = new Date().toLocaleString("th-TH");

  } catch (err) {
    console.error(err);
  }
}

loadData();
setInterval(loadData, 10 * 60 * 1000);