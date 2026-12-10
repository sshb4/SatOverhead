const SATS = [
  { name: "ISS", catnr: 25544 },
  { name: "NOAA 15", catnr: 25338 },
  { name: "NOAA 18", catnr: 28654 },
  { name: "NOAA 19", catnr: 33591 },
  { name: "Tiangong", catnr: 48274 },
];

export default async function handler(req, res) {
  try {
    const results = await Promise.all(
      SATS.map(async (s) => {
        const r = await fetch(
          `https://celestrak.org/NORAD/elements/gp.php?CATNR=${s.catnr}&FORMAT=tle`
        );
        const text = await r.text();
        const lines = text.trim().split("\n").map((l) => l.trim());
        return { name: s.name, catnr: s.catnr, line1: lines[1], line2: lines[2] };
      })
    );
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=3600");
    res.status(200).json(results);
  } catch (e) {
    res.status(500).json({ error: "failed to fetch TLE data" });
  }
}
