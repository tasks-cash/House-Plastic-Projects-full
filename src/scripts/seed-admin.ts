/**
 * Seed default system users for development.
 * Run: pnpm seed
 *
 * Safe/idempotent behaviour:
 * - Creates accounts only when they do not exist yet.
 * - NEVER overwrites existing passwords or roles.
 * - Requires an explicitly configured SEED_PASSWORD.
 * - Refuses well-known default passwords outside development.
 */
import bcrypt from "bcryptjs";
import type { UserRole } from "../lib/constants";
import { connectDB } from "../lib/db";
import User from "../models/User";

const SEED_ACCOUNTS: {
  name: string;
  email: string;
  username: string;
  phone?: string;
  role: UserRole;
}[] = [
  {
    name: "Owner",
    email: "owner@tasks.cash",
    username: "owner",
    phone: "+213000000000",
    role: "owner",
  },
  {
    name: "Admin",
    email: "admin@tasks.cash",
    username: "admin",
    role: "admin",
  },
  {
    name: "Manager",
    email: "manager@tasks.cash",
    username: "manager",
    role: "manager",
  },
];

const WEAK_PASSWORDS = new Set(["1421998A", "password", "12345678", "changeme"]);

async function seed() {
  const isProduction = process.env.NODE_ENV === "production";
  const password = process.env.SEED_PASSWORD ?? process.env.ADMIN_PASSWORD;

  if (!password) {
    console.error(
      "SEED_PASSWORD is not set. Set it to a strong password before seeding."
    );
    process.exit(1);
  }

  if (isProduction && (password.length < 12 || WEAK_PASSWORDS.has(password))) {
    console.error(
      "Refusing to seed production with a weak or default password. " +
        "Use SEED_PASSWORD with at least 12 characters."
    );
    process.exit(1);
  }

  await connectDB();
  const passwordHash = await bcrypt.hash(password, 12);

  for (const account of SEED_ACCOUNTS) {
    const existing = await User.findOne({
      $or: [{ email: account.email }, { username: account.username }],
    });

    if (existing) {
      console.log(
        `Skipped ${account.role}: ${account.email} (already exists — password left unchanged)`
      );
      continue;
    }

    const created = await User.create({
      name: account.name,
      email: account.email,
      username: account.username,
      phone: account.phone,
      passwordHash,
      role: account.role,
      isActive: true,
    });

    console.log(`Created ${account.role}: ${account.email} (${created._id})`);
  }

  console.log("\nSeed complete (idempotent — existing accounts were not modified).");
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
