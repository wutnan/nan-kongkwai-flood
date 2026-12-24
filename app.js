const CENTER = [18.681, 100.756];
const ZOOM = 13;

const map = L.map("map").setView(CENTER, ZOOM);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap",
  maxZoom: 19
}).addTo(map);

// หมุดตำแหน่งสำคัญ
L.marker(CENTER).addTo(map)
  .bindPopup("<b>ตำบลกองควาย</b><br>แม่น้ำน่านไหลผ่านกลางตำบล");

L.marker([18.69, 100.76]).addTo(map)
  .bindPopup("สะพานกองควายประชาพัฒนา");

// ชั้นความลึกน้ำจากแบบจำลอง (จะเปิดเมื่อมีไฟล์ GeoJSON)
let floodLayer = null;

function loadFloodLayer() {
  // ถ้ามีไฟล์ flood.geojson ให้วางไว้ใน repo แล้วเปิดบรรทัดด้านล่าง
  /*
  fetch("flood.geojson")
    .then(r => r.json())
    .then(data => {
      if (floodLayer) map.removeLayer(floodLayer);
      floodLayer = L.geoJSON(data, {
        style: function(feature) {
          const d = feature.properties.depth || 0;
          return {
            fillColor: d > 2 ? "#08306b" : d > 1 ? "#2171b5" : d > 0.5 ? "#6baed6" : "#c6dbef",
            color: "#333",
            weight: 0.5,
            fillOpacity: 0.55
          };
        }
      }).addTo(map);
    })
    .catch(err => console.log("ยังไม่มีไฟล์ flood.geojson"));
  */
}

// ฟังก์ชันสถานะ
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

// เก็บค่าระดับน้ำก่อนหน้า เพื่อเช็คว่าขึ้นเร็วไหม
let prevN64 = null;
let prevN1 = null;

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
      const lat = st.tele_station_lat;
      const lon = st.tele_station_long;

      // N.64 - บ้านผาขวาง (เหนือเมือง)
      if (code === "N.64" || code.includes("N.64") || name.includes("ผาขวาง")) {
        n64 = d;
      }

      // N.1 - เมืองน่าน (ใกล้สะพานพัฒนาภาคเหนือ / สำนักงานป่าไม้)
      // กรองให้แม่นขึ้นด้วยพิกัดและชื่อ
      if (
        code === "N.1" ||
        code.includes("N.1") ||
        name.includes("ป่าไม้") ||
        name.includes("พัฒนาภาคเหนือ") ||
        (name.includes("น่าน") && lat > 18.75 && lat < 18.85 && lon > 100.75 && lon < 100.85)
      ) {
        n1 = d;
      }
    }

    // อัปเดต N.64
    if (n64) {
      const wl = parseFloat(n64.waterlevel_msl);
      document.getElementById("wl-n64").textContent = wl.toFixed(2) + " ม.รทก.";
      const el = document.getElementById("status-n64");
      el.textContent = getStatusText(n64.situation_level, n64.diff_wl_bank_text);
      el.className = "status " + getStatusClass(n64.situation_level, n64.diff_wl_bank_text);

      // แจ้งเตือนถ้าขึ้นเร็ว
      if (prevN64 !== null && wl - prevN64 > 0.3) {
        showAlert("ระดับน้ำ N.64 ขึ้นเร็ว! +" + (wl - prevN64).toFixed(2) + " ม.");
      }
      prevN64 = wl;
    } else {
      document.getElementById("wl-n64").textContent = "ไม่พบข้อมูล";
    }

    // อัปเดต N.1
    if (n1) {
      const wl = parseFloat(n1.waterlevel_msl);
      document.getElementById("wl-n1").textContent = wl.toFixed(2) + " ม.รทก.";
      const el = document.getElementById("status-n1");
      el.textContent = getStatusText(n1.situation_level, n1.diff_wl_bank_text);
      el.className = "status " + getStatusClass(n1.situation_level, n1.diff_wl_bank_text);

      if (prevN1 !== null && wl - prevN1 > 0.3) {
        showAlert("ระดับน้ำ N.1 ขึ้นเร็ว! +" + (wl - prevN1).toFixed(2) + " ม.");
      }
      prevN1 = wl;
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

// แสดงการแจ้งเตือนบนหน้าเว็บ
function showAlert(message) {
  const alertBox = document.getElementById("alert-box");
  if (alertBox) {
    alertBox.textContent = message;
    alertBox.style.display = "block";
    setTimeout(() => {
      alertBox.style.display = "none";
    }, 8000);
  }
}

// เริ่มทำงาน
loadData();
loadFloodLayer();
setInterval(loadData, 10 * 60 * 1000); // ทุก 10 นาที