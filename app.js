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

function show(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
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
      const lat = parseFloat(st.tele_station_lat) || 0;
      const lon = parseFloat(st.tele_station_long) || 0;

      if (code === "N.64" || name.includes("ผาขวาง")) {
        n64 = d;
      }

      if ((code === "N.1" || code === "N1" || name.includes("ป่าไม้") || name.includes("พัฒนาภาคเหนือ")) &&
          lat > 18.76 && lat < 18.83 && lon > 100.75 && lon < 100.81) {
        n1 = d;
      }
    }

    // N.64
    if (n64) {
      const level = parseFloat(n64.waterlevel_msl) || parseFloat(n64.waterlevel_m);
      const bank = parseFloat(n64.station?.min_bank) || parseFloat(n64.station?.left_bank) || 220.4;
      const diffCm = Math.round((bank - level) * 100);
      const statusText = diffCm > 0 ? `ต่ำกว่าตลิ่ง ${diffCm} ซม.` : `สูงกว่าตลิ่ง ${Math.abs(diffCm)} ซม.`;

      show("wl-n64", `
        <div style="font-size:1.4rem;font-weight:700;">ระดับ ${level.toFixed(2)} ม.</div>
        <div style="font-size:0.95rem;">ตลิ่ง ${bank.toFixed(2)} ม.</div>
        <div style="color:#b45309;">${statusText}</div>
      `);
      show("status-n64", `เวลา ${n64.waterlevel_datetime?.slice(11,16) || "-"} น.`);
    }

    // N.1
    if (n1) {
      const level = parseFloat(n1.waterlevel_msl) || parseFloat(n1.waterlevel_m);
      const bank = parseFloat(n1.station?.min_bank) || parseFloat(n1.station?.left_bank) || 199.2;
      const diffCm = Math.round((bank - level) * 100);
      const statusText = diffCm > 0 ? `ต่ำกว่าตลิ่ง ${diffCm} ซม.` : `สูงกว่าตลิ่ง ${Math.abs(diffCm)} ซม.`;

      show("wl-n1", `
        <div style="font-size:1.4rem;font-weight:700;">ระดับ ${level.toFixed(2)} ม.</div>
        <div style="font-size:0.95rem;">ตลิ่ง ${bank.toFixed(2)} ม.</div>
        <div style="color:#b45309;">${statusText}</div>
      `);
      show("status-n1", `เวลา ${n1.waterlevel_datetime?.slice(11,16) || "-"} น.`);
    }

    document.getElementById("last-update").textContent = new Date().toLocaleString("th-TH");

  } catch (err) {
    console.error(err);
  }
}

loadData();
setInterval(loadData, 10 * 60 * 1000);