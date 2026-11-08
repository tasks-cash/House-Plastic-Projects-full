import bcrypt from "bcryptjs";
import { changePasswordSchema } from "@/lib/validations";
import { formatZodError } from "@/lib/validations";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { parseJsonBody, requireAuth } from "@/lib/api-handler";
import { audit } from "@/lib/audit";
import User from "@/models/User";

/**
 * Change the current user's password. Requires the current password.
 * Existing JWT cookies remain valid until expiry (stateless sessions);
 * changing the password invalidates nothing server-side by design in V1.
 */
export const POST = requireAuth(async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const user = await User.findById(session.userId).select("+passwordHash");
  if (!user) {
    return jsonError("Unauthorized", { status: 401 });
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    return jsonError("Current password is incorrect", { status: 400 });
  }

  user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await user.save();

  await audit({
    session,
    action: "password_change",
    entity: "user",
    entityId: session.userId,
    summary: "Password changed",
  });

  return jsonSuccess({ ok: true });
});