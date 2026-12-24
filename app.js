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
  const name = st.tele_station_name?.th || "ไม่ทราบชื่อ";
  
  // ระดับน้ำ (ใช้ gauge height ถ้ามี ไม่งั้นใช้ msl)
  let level = parseFloat(d.waterlevel_m);
  if (isNaN(level)) level = parseFloat(d.waterlevel_msl);

  // ระดับตลิ่ง
  const bank = parseFloat(st.min_bank) || parseFloat(st.left_bank) || parseFloat(st.right_bank) || null;

  // คำนวณต่ำกว่า/สูงกว่าตลิ่ง (ซม.)
  let bankText = "";
  if (bank !== null && !isNaN(level)) {
    const diffCm = Math.round((bank - level) * 100);
    if (diffCm > 0) {
      bankText = `ต่ำกว่าตลิ่ง ${diffCm} ซม.`;
    } else if (diffCm < 0) {
      bankText = `สูงกว่าตลิ่ง ${Math.abs(diffCm)} ซม.`;
    } else {
      bankText = "ระดับตลิ่งพอดี";
    }
  }

  // เทียบกับค่าก่อนหน้า
  let changeText = "";
  if (prev !== null && !isNaN(level)) {
    const changeCm = Math.round((level - prev) * 100);
    if (changeCm > 0) changeText = `เทียบก่อนหน้า +${changeCm} ซม.`;
    else if (changeCm < 0) changeText = `เทียบก่อนหน้า ${changeCm} ซม.`;
    else changeText = `เทียบก่อนหน้า +0 ซม.`;
  }

  // เวลา
  const time = d.waterlevel_datetime ? d.waterlevel_datetime.slice(11, 16) + " น." : "";

  return {
    name,
    level: isNaN(level) ? "-" : level.toFixed(2),
    bank: bank !== null ? bank.toFixed(2) : "-",
    bankText,
    changeText,
    time,
    rawLevel: level
  };
}

function renderStation(idPrefix, info) {
  if (!info) {
    document.getElementById(`wl-${idPrefix}`).innerHTML = "ไม่พบข้อมูล";
    document.getElementById(`status-${idPrefix}`).textContent = "-";
    return;
  }

  document.getElementById(`wl-${idPrefix}`).innerHTML = `
    <div style="font-size:1.5rem;font-weight:700;">ระดับ ${info.level} ม.</div>
    <div style="font-size:0.95rem;margin-top:4px;">ตลิ่ง ${info.bank} ม.</div>
    <div style="font-size:0.9rem;color:#b45309;margin-top:2px;">${info.bankText}</div>
  `;

  document.getElementById(`status-${idPrefix}`).innerHTML = `
    <div>${info.changeText}</div>
    <div style="font-size:0.85rem;margin-top:2px;">เวลา ${info.time}</div>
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

      // N.64
      if (code === "N.64" || name.includes("ผาขวาง")) {
        n64 = d;
      }

      // N.1 - เน้นชื่อ "ป่าไม้" หรือ "พัฒนาภาคเหนือ"
      if (
        (code === "N.1" || code === "N1") ||
        name.includes("ป่าไม้") ||
        name.includes("พัฒนาภาคเหนือ") ||
        name.includes("สะพานพัฒนา")
      ) {
        // กรองเฉพาะพื้นที่เมืองน่าน
        if (lat > 18.76 && lat < 18.83 && lon > 100.75 && lon < 100.81) {
          n1 = d;
        }
      }
    }

    // จัดรูปแบบและแสดงผล
    const info64 = formatStation(n64, prevData.n64);
    const info1 = formatStation(n1, prevData.n1);

    renderStation("n64", info64);
    renderStation("n1", info1);

    // เก็บค่าไว้เทียบรอบหน้า
    if (info64) prevData.n64 = info64.rawLevel;
    if (info1) prevData.n1 = info1.rawLevel;

    document.getElementById("last-update").textContent = new Date().toLocaleString("th-TH");

    // แจ้งเตือนถ้าใกล้ตลิ่ง
    if (info64 && info64.bankText.includes("สูงกว่าตลิ่ง")) {
      showAlert("น้ำ N.64 สูงกว่าตลิ่งแล้ว!");
    }
    if (info1 && info1.bankText.includes("สูงกว่าตลิ่ง")) {
      showAlert("น้ำ N.1 สูงกว่าตลิ่งแล้ว!");
    }

  } catch (err) {
    console.error(err);
    document.getElementById("wl-n64").textContent = "เกิดข้อผิดพลาด";
    document.getElementById("wl-n1").textContent = "เกิดข้อผิดพลาด";
  }
}

function showAlert(msg) {
  const box = document.getElementById("alert-box");
  if (box) {
    box.textContent = msg;
    box.style.display = "block";
    setTimeout(() => box.style.display = "none", 12000);
  }
}

loadData();
setInterval(loadData, 10 * 60 * 1000);