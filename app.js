// ศูนย์กลางตำบลกองควาย
const CENTER = [18.681, 100.756];
const ZOOM = 13;

// สร้างแผนที่
const map = L.map("map").setView(CENTER, ZOOM);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap",
  maxZoom: 19
}).addTo(map);

// หมุดสำคัญ
L.marker(CENTER).addTo(map)
  .bindPopup("<b>ตำบลกองควาย</b><br>แม่น้ำน่านไหลผ่านกลางตำบล");

L.marker([18.69, 100.76]).addTo(map)
  .bindPopup("สะพานกองควายประชาพัฒนา");

function getStatusClass(level, text) {
  if (text && text.includes("ล้นตลิ่ง")) return "overbank";
  if (level >= 5) return "overbank";
  if (level >= 4) return "critical";
  if (level >= 3) return "warning";
  if (level >= 2) return "watch";
  return "normal";
}

function getStatusText(level, text) {
  if (text && text.includes("ล้นตลิ่ง")) return "ล้นตลิ่ง";
  const mapStatus = {
    1: "ปกติ",
    2: "เฝ้าระวัง",
    3: "เตือนภัย",
    4: "วิกฤต",
    5: "ล้นตลิ่ง"
  };
  return mapStatus[level] || "ไม่ทราบ";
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
      const code = (st.tele_station_oldcode || "").toUpperCase();

      if (code.includes("N.64") || name.includes("ผาขวาง")) {
        n64 = d;
      }
      if (code.includes("N.1") || name.includes("ป่าไม้") || name.includes("พัฒนาภาคเหนือ") || name.includes("เมืองน่าน")) {
        n1 = d;
      }
    }

    if (n64) {
      document.getElementById("wl-n64").textContent = `${parseFloat(n64.waterlevel_msl).toFixed(2)} ม.รทก.`;
      const statusEl = document.getElementById("status-n64");
      statusEl.textContent = getStatusText(n64.situation_level, n64.diff_wl_bank_text);
      statusEl.className = "status " + getStatusClass(n64.situation_level, n64.diff_wl_bank_text);
    } else {
      document.getElementById("wl-n64").textContent = "ไม่พบข้อมูล";
    }

    if (n1) {
      document.getElementById("wl-n1").textContent = `${parseFloat(n1.waterlevel_msl).toFixed(2)} ม.รทก.`;
      const statusEl = document.getElementById("status-n1");
      statusEl.textContent = getStatusText(n1.situation_level, n1.diff_wl_bank_text);
      statusEl.className = "status " + getStatusClass(n1.situation_level, n1.diff_wl_bank_text);
    } else {
      document.getElementById("wl-n1").textContent = "ไม่พบข้อมูล";
    }

    document.getElementById("last-update").textContent = new Date().toLocaleString("th-TH");

  } catch (err) {
    console.error(err);
    document.getElementById("wl-n64").textContent = "เกิดข้อผิดพลาด";
    document.getElementById("wl-n1").textContent = "เกิดข้อผิดพลาด";
  }
}

loadData();
setInterval(loadData, 10 * 60 * 1000);