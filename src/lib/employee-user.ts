import bcrypt from "bcryptjs";
import type { EmployeeRole } from "@/lib/constants";
import User from "@/models/User";
import type { Types } from "mongoose";

const EMPLOYEE_ROLE_TO_USER_ROLE: Record<
  EmployeeRole,
  "owner" | "admin" | "manager" | "worker" | "accountant" | "viewer"
> = {
  owner: "owner",
  manager: "manager",
  worker: "worker",
  accountant: "accountant",
  viewer: "viewer",
};

export async function syncEmployeeUser(params: {
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  password?: string;
  employeeRole: EmployeeRole;
  existingUserId?: Types.ObjectId | string | null;
}): Promise<Types.ObjectId | undefined> {
  const email = params.email?.trim() || undefined;
  const username = params.username?.trim() || undefined;
  const phone = params.phone?.trim() || undefined;

  if (!email && !username && !phone) {
    return params.existingUserId
      ? typeof params.existingUserId === "string"
        ? (params.existingUserId as unknown as Types.ObjectId)
        : params.existingUserId
      : undefined;
  }

  const userRole = EMPLOYEE_ROLE_TO_USER_ROLE[params.employeeRole] ?? "worker";

  if (params.existingUserId) {
    const user = await User.findById(params.existingUserId).select("+passwordHash");
    if (user) {
      user.name = params.name;
      if (email !== undefined) user.email = email;
      if (username !== undefined) user.username = username;
      if (phone !== undefined) user.phone = phone;
      if (params.password) {
        user.passwordHash = await bcrypt.hash(params.password, 12);
      }
      user.role = userRole;
      await user.save();
      return user._id;
    }
  }

  // Link to an EXISTING application account matched by email/username/phone
  // (e.g. the person already logs in but had no employee profile yet). The
  // account's identity fields are preserved — only missing identifiers are
  // filled and the password changes when one is explicitly provided.
  const or: Record<string, string>[] = [];
  if (email) or.push({ email });
  if (username) or.push({ username });
  if (phone) or.push({ phone });
  if (or.length > 0) {
    const existing = await User.findOne({ $or: or }).select("+passwordHash");
    if (existing) {
      if (!existing.email && email) existing.email = email;
      if (!existing.username && username) existing.username = username;
      if (!existing.phone && phone) existing.phone = phone;
      if (params.password) {
        existing.passwordHash = await bcrypt.hash(params.password, 12);
      }
      existing.role = userRole;
      await existing.save();
      return existing._id;
    }
  }

  if (!params.password) {
    // No account exists and no password given — the employee stays account-less
    // (explicit account-activation workflow required later).
    return undefined;
  }

  const passwordHash = await bcrypt.hash(params.password, 12);
  const user = await User.create({
    name: params.name,
    email,
    username,
    phone,
    passwordHash,
    role: userRole,
    isActive: true,
  });

  return user._id;
}
