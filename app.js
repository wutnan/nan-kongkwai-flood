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

let floodLayer = null;
let prevN64 = null;
let prevN1 = null;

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
  const mapStatus = {1:"ปกติ", 2:"เฝ้าระวัง", 3:"เตือนภัย", 4:"วิกฤต", 5:"ล้นตลิ่ง"};
  return mapStatus[level] || "ไม่ทราบ";
}

function showAlert(message) {
  const alertBox = document.getElementById("alert-box");
  if (alertBox) {
    alertBox.textContent = message;
    alertBox.style.display = "block";
    setTimeout(() => alertBox.style.display = "none", 10000);
  }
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

      // ===== N.64 บ้านผาขวาง (ต้นน้ำ) =====
      if (code === "N.64" || name.includes("ผาขวาง")) {
        n64 = d;
      }

      // ===== N.1 เมืองน่าน =====
      // กรองเข้ม: ต้องอยู่ในพื้นที่เมืองน่าน + ชื่อเกี่ยวข้อง
      const isInNanCity = lat > 18.76 && lat < 18.82 && lon > 100.76 && lon < 100.80;
      const nameMatch = name.includes("ป่าไม้") || 
                        name.includes("พัฒนาภาคเหนือ") || 
                        name.includes("สะพานพัฒนา") ||
                        name.includes("เมืองน่าน") ||
                        name.includes("ในเวียง");

      if ((code === "N.1" || code === "N1") && isInNanCity) {
        n1 = d;
      } else if (isInNanCity && nameMatch) {
        n1 = d;
      }
    }

    // แสดงผล N.64
    if (n64) {
      const wl = parseFloat(n64.waterlevel_msl);
      const stationName = n64.station?.tele_station_name?.th || "N.64";
      document.getElementById("wl-n64").textContent = wl.toFixed(2) + " ม.รทก.";
      document.getElementById("status-n64").textContent = getStatusText(n64.situation_level, n64.diff_wl_bank_text);
      document.getElementById("status-n64").className = "status " + getStatusClass(n64.situation_level, n64.diff_wl_bank_text);
      
      // แสดงชื่อสถานีจริงใน console เพื่อตรวจสอบ
      console.log("N.64 matched:", stationName, wl);

      if (prevN64 !== null && (wl - prevN64) > 0.25) {
        showAlert(`N.64 ขึ้นเร็ว! +${(wl - prevN64).toFixed(2)} ม. (${stationName})`);
      }
      prevN64 = wl;
    } else {
      document.getElementById("wl-n64").textContent = "ไม่พบข้อมูล";
    }

    // แสดงผล N.1
    if (n1) {
      const wl = parseFloat(n1.waterlevel_msl);
      const stationName = n1.station?.tele_station_name?.th || "N.1";
      document.getElementById("wl-n1").textContent = wl.toFixed(2) + " ม.รทก.";
      document.getElementById("status-n1").textContent = getStatusText(n1.situation_level, n1.diff_wl_bank_text);
      document.getElementById("status-n1").className = "status " + getStatusClass(n1.situation_level, n1.diff_wl_bank_text);
      
      console.log("N.1 matched:", stationName, wl);

      if (prevN1 !== null && (wl - prevN1) > 0.25) {
        showAlert(`N.1 ขึ้นเร็ว! +${(wl - prevN1).toFixed(2)} ม. (${stationName})`);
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

loadData();
setInterval(loadData, 10 * 60 * 1000);