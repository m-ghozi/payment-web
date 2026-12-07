/**
 * Konfigurasi PM2 untuk Sagara.
 *
 * Nilai environment dibaca langsung dari .env lalu dipaksakan ke proses aplikasi.
 * Ini mencegah variabel lama yang masih menempel di environment PM2 daemon
 * (mis. dari deployment sebelumnya) menimpa isi .env.
 */
const fs = require("node:fs");
const path = require("node:path");

function parseEnv(file) {
  const result = {};
  if (!fs.existsSync(file)) return result;
  for (const rawLine of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) result[key] = value;
  }
  return result;
}

const env = parseEnv(path.join(__dirname, ".env"));

module.exports = {
  apps: [
    {
      name: "sagara-api",
      script: "server/index.js",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      max_memory_restart: "350M",
      env: {
        ...env,
        NODE_ENV: env.NODE_ENV || "production",
      },
    },
  ],
};
