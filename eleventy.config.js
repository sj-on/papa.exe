const fs = require("fs");
const crypto = require("crypto");

const LOCK = "positions.json"; // commit this file: it pins every note in place
const GAP = 290; // note is 240px, plus breathing room

function spot(key, attempt) {
  const h = crypto.createHash("sha256").update(`${key}:${attempt}`).digest();
  const spread = 2000 + attempt * 40; // the wall grows as it fills up
  return {
    x: Math.round((h.readUInt32BE(0) / 0xffffffff - 0.5) * spread),
    y: Math.round((h.readUInt32BE(4) / 0xffffffff - 0.5) * spread),
    r: (h[8] % 11) - 5,
  };
}

module.exports = (config) => {
  config.addPassthroughCopy({ "src/assets": "assets" });

  config.addCollection("notes", (api) => {
    const notes = api.getFilteredByGlob("src/notes/*.md");
    const lock = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, "utf8")) : {};
    const seen = new Set();

    notes.sort((a, b) => String(a.data.timestamp).localeCompare(String(b.data.timestamp)));

    for (const note of notes) {
      const ts = note.data.timestamp;
      if (typeof ts !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(ts))
        throw new Error(`${note.inputPath}: timestamp must be "YYYY-MM-DD HH:MM" in quotes`);
      if (seen.has(ts)) throw new Error(`${note.inputPath}: duplicate timestamp ${ts}`);
      seen.add(ts);

      if (!lock[ts]) {
        // first time on the wall: hash timestamp + content until there is a free space
        let i = 0, p;
        do p = spot(`${ts}\n${note.rawInput}`, i++);
        while (Object.values(lock).some((q) => Math.abs(q.x - p.x) < GAP && Math.abs(q.y - p.y) < GAP));
        lock[ts] = p;
      }
      note.data.pos = lock[ts];
    }

    fs.writeFileSync(LOCK, JSON.stringify(lock, null, 2) + "\n");
    return notes;
  });

  return { dir: { input: "src", output: "_site" } };
};
