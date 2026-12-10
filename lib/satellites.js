// Shared satellite math + info for the tracker.
// Used in the browser (pages/index.js) and on the server (pages/api/notify.js).

import * as satellite from "satellite.js";

// St. George, UT
export const OBSERVER = {
  latitude: satellite.degreesToRadians(37.0965),
  longitude: satellite.degreesToRadians(-113.5683),
  height: 0.8, // km
};

export const SATS = [
  { name: "ISS", catnr: 25544 },
  { name: "NOAA 15", catnr: 25338 },
  { name: "NOAA 18", catnr: 28654 },
  { name: "NOAA 19", catnr: 33591 },
  { name: "Tiangong", catnr: 48274 },
];

// Static facts about each satellite — origin, purpose and size don't change.
export const SAT_INFO = {
  ISS: {
    fullName: "International Space Station",
    origin: "Built by NASA, Roscosmos, ESA, JAXA & CSA",
    purpose: "Orbiting research lab — science in microgravity",
    size: "109 m across, ~420 tonnes",
    launched: "1998",
  },
  "NOAA 15": {
    fullName: "NOAA 15",
    origin: "NOAA (US), built by Lockheed Martin",
    purpose: "Weather forecasting + search & rescue relay",
    size: "~4.2 m long, 1,471 kg",
    launched: "1998",
  },
  "NOAA 18": {
    fullName: "NOAA 18",
    origin: "NOAA (US), built by Lockheed Martin",
    purpose: "Weather + climate monitoring",
    size: "~4.2 m long, 1,419 kg",
    launched: "2005",
  },
  "NOAA 19": {
    fullName: "NOAA 19",
    origin: "NOAA (US), built by Lockheed Martin",
    purpose: "Weather + climate monitoring — last of the POES series",
    size: "~4.2 m long, 1,427 kg",
    launched: "2009",
  },
  Tiangong: {
    fullName: "Tiangong space station",
    origin: "China National Space Administration (CNSA)",
    purpose: "China's space station — research lab in orbit",
    size: "~55 m across, ~100 tonnes",
    launched: "2021",
  },
};

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

// 0° = north, 90° = east, 180° = south, 270° = west.
export function compass(deg) {
  const d = ((deg % 360) + 360) % 360;
  return COMPASS[Math.round(d / 45) % 8];
}

export function fmtDir(deg) {
  return `${compass(deg)} ${Math.round(deg)}°`;
}

function speedKmh(velocity) {
  if (!velocity) return null;
  const v = Math.sqrt(velocity.x ** 2 + velocity.y ** 2 + velocity.z ** 2); // km/s
  return v * 3600;
}

function altitudeKm(position) {
  if (!position) return null;
  const r = Math.sqrt(position.x ** 2 + position.y ** 2 + position.z ** 2);
  return r - 6371; // km above sea level
}

// Passes above 10° elevation in the next `hours` hours.
// Each pass records rise / peak / set directions, a sky-track for the
// visualization, and live speed + altitude at its highest point.
export function computePasses(satrec, startDate, hours = 24, observer = OBSERVER) {
  const passes = [];
  const stepMs = 30 * 1000;
  const end = startDate.getTime() + hours * 3600 * 1000;
  let current = null;

  for (let t = startDate.getTime(); t <= end; t += stepMs) {
    const date = new Date(t);
    const pv = satellite.propagate(satrec, date);
    if (!pv || !pv.position) continue;
    const gmst = satellite.gstime(date);
    const ecf = satellite.eciToEcf(pv.position, gmst);
    const look = satellite.ecfToLookAngles(observer, ecf);
    const el = satellite.radiansToDegrees(look.elevation);
    const az = satellite.radiansToDegrees(look.azimuth); // 0–360, 0 = north

    if (el > 10) {
      if (!current) {
        current = {
          start: date,
          startAz: az,
          maxEl: el,
          maxElTime: date,
          maxAz: az,
          speedKmh: speedKmh(pv.velocity),
          altKm: altitudeKm(pv.position),
          track: [{ az, el }],
        };
      } else {
        current.track.push({ az, el });
        if (el > current.maxEl) {
          current.maxEl = el;
          current.maxElTime = date;
          current.maxAz = az;
          current.speedKmh = speedKmh(pv.velocity);
          current.altKm = altitudeKm(pv.position);
        }
      }
    } else if (current) {
      current.end = new Date(t - stepMs);
      current.endAz = az;
      passes.push(current);
      current = null;
    }
  }
  if (current) {
    current.end = new Date(end);
    current.endAz = current.track[current.track.length - 1].az;
    passes.push(current);
  }
  return passes;
}

// One-line text alert for a pass, e.g. for Twilio.
export function alertText(p) {
  const formatTime = (date) => date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const start = formatTime(p.start);
  const end = formatTime(p.end);
  return `${p.name} visible over St. George ${start}–${end} — look ${compass(p.startAz)} to ${compass(p.endAz)}.`;
}
