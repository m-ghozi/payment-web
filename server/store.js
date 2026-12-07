import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createEmptyData } from "./seed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "data");
const storePath = path.join(dataDir, "store.json");
const backupDir = path.join(dataDir, "backups");
const BACKUP_KEEP = 14;

let cache = null;
let lastBackupDay = null;

/**
 * Simpan snapshot harian store.json (maksimal BACKUP_KEEP hari) sehingga data
 * keuangan bisa dipulihkan bila file utama rusak atau terhapus.
 */
function backupStore() {
  try {
    const day = new Date().toISOString().slice(0, 10);
    if (lastBackupDay === day) return;
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    const target = path.join(backupDir, `store-${day}.json`);
    if (!fs.existsSync(target)) {
      fs.copyFileSync(storePath, target);
      try {
        fs.chmodSync(target, 0o600);
      } catch {
        // chmod tidak didukung di sebagian filesystem; abaikan.
      }
    }
    const files = fs
      .readdirSync(backupDir)
      .filter((name) => /^store-\d{4}-\d{2}-\d{2}\.json$/.test(name))
      .sort();
    for (const name of files.slice(0, Math.max(0, files.length - BACKUP_KEEP))) {
      fs.rmSync(path.join(backupDir, name), { force: true });
    }
    lastBackupDay = day;
  } catch (error) {
    console.error("[sagara] Gagal membuat backup store:", error.message);
  }
}

function initialData() {
  return createEmptyData();
}

function ensureStore() {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(dataDir, 0o700);
  } catch {
    // Abaikan filesystem yang tidak mendukung chmod.
  }
  if (!fs.existsSync(storePath)) {
    fs.writeFileSync(storePath, JSON.stringify(initialData(), null, 2), "utf8");
    try {
      fs.chmodSync(storePath, 0o600);
    } catch {
      // Abaikan.
    }
    console.log(`[sagara] Store kosong dibuat di ${storePath}`);
  }
}

export function getDb() {
  if (cache) return cache;
  ensureStore();
  try {
    cache = JSON.parse(fs.readFileSync(storePath, "utf8"));
  } catch (error) {
    // Jangan pernah menimpa store yang rusak dengan data kosong: berhenti dan
    // minta operator memulihkan dari backup.
    console.error("[sagara] Gagal membaca store:", error);
    throw new Error(
      `Store tidak dapat dibaca (${storePath}). Pulihkan dari backup sebelum menjalankan server.`,
    );
  }
  return cache;
}

export function saveDb(db = cache) {
  if (!db) return;
  cache = db;
  ensureStore();
  const tmp = `${storePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  try {
    fs.chmodSync(tmp, 0o600);
  } catch {
    // Abaikan.
  }
  fs.renameSync(tmp, storePath);
  backupStore();
}

/**
 * Migrasi data yang aman dijalankan saat startup.
 * - Invoice lama diberi `publicToken` acak agar link publik tidak bisa
 *   dienumerasi dari kode invoice yang berurutan.
 */
export function migrateDb() {
  const db = getDb();
  let changed = false;
  for (const invoice of db.invoices || []) {
    if (!invoice.publicToken) {
      invoice.publicToken = randomBytes(16).toString("hex");
      changed = true;
    }
  }
  if (changed) saveDb(db);
  return changed;
}

export function getUserById(id) {
  return getDb().users.find((user) => user.id === id) || null;
}

export function getAccount(userId) {
  return getDb().accounts.find((account) => account.userId === userId) || null;
}

export function getTransactionsFor(userId) {
  return getDb().transactions.filter((tx) => tx.userId === userId);
}

export function addNotification(userId, payload) {
  const db = getDb();
  const notification = {
    id: `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    read: false,
    createdAt: new Date().toISOString(),
    type: "info",
    href: "/app",
    ...payload,
  };
  db.notifications.unshift(notification);
  return notification;
}

export function addTransaction(userId, payload) {
  const db = getDb();
  const tx = {
    id: `trx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    status: "berhasil",
    method: "Saldo Sagara",
    category: "lainnya",
    direction: "out",
    reference: `SGR-${Math.floor(100000 + Math.random() * 899999)}`,
    createdAt: new Date().toISOString(),
    ...payload,
  };
  db.transactions.unshift(tx);
  return tx;
}
