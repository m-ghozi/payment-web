import bcrypt from "bcryptjs";
import { config } from "./config.js";
import { getDb, saveDb } from "./store.js";
import { nowIso, uid } from "./utils.js";

/**
 * Opsi B: satu merchant (Sagara). Dashboard hanya untuk staf, sehingga
 * registrasi publik dihapus. Akun pertama dibuat dari environment:
 * OWNER_EMAIL, OWNER_PASSWORD, OWNER_NAME, OWNER_COMPANY.
 */
export async function ensureOwnerAccount() {
  const db = getDb();
  if (db.users.length > 0) return;

  const { email, password, name, company } = config.owner;
  if (!email || !password) {
    const message =
      "[sagara] Store kosong. Set OWNER_EMAIL dan OWNER_PASSWORD untuk membuat akun dashboard.";
    if (config.isProduction) throw new Error(message);
    console.warn(message);
    return;
  }
  if (password.length < 8) {
    throw new Error("[sagara] OWNER_PASSWORD minimal 8 karakter.");
  }

  const user = {
    id: uid("usr"),
    name,
    email,
    phone: "",
    company,
    role: "owner",
    avatarColor: "#c9f26b",
    passwordHash: await bcrypt.hash(password, 10),
    createdAt: nowIso(),
    settings: {
      emailReceipts: true,
      weeklySummary: true,
      productUpdates: false,
      language: "id",
      timezone: "Asia/Jakarta",
    },
  };
  db.users.push(user);
  db.accounts.push({
    userId: user.id,
    balance: 0,
    pending: 0,
    target: 0,
    targetLabel: "Target penerimaan",
  });
  saveDb(db);
  console.log(`[sagara] Akun owner dibuat: ${email}`);
}
