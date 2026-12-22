import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { compare } from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { db } from "@/db";
import { participants } from "@/db/schema";

const PARTICIPANT_COOKIE = "participant_session";
const PARTICIPANT_DAYS = 30;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
}

export async function startParticipantSession(participantId: string) {
  // The audience keeps participant and admin tokens from being interchangeable.
  const token = await new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(participantId)
    .setAudience("participant")
    .setExpirationTime(`${PARTICIPANT_DAYS}d`)
    .sign(secret());
  (await cookies()).set(PARTICIPANT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PARTICIPANT_DAYS * 86_400,
  });
}

/** Participant id from a valid cookie, or null. */
export async function getParticipantId() {
  const token = (await cookies()).get(PARTICIPANT_COOKIE)?.value;
  if (!token) return null;
  const key = secret();
  try {
    const { payload } = await jwtVerify(token, key, { audience: "participant", algorithms: ["HS256"] });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/** The logged-in participant's row; redirects to the login page if there is none. */
export const requireParticipant = cache(async () => {
  const id = await getParticipantId();
  const [participant] = id ? await db.select().from(participants).where(eq(participants.id, id)) : [];
  if (!participant) redirect("/");
  return participant;
});

export type Participant = Awaited<ReturnType<typeof requireParticipant>>;

// --- Admins ---

const ADMIN_COOKIE = "admin_session";
const ADMIN_HOURS = 12;
// Compared against when the username is unknown, so a wrong username takes as long as a wrong password.
const DUMMY_HASH = "$2b$12$" + "a".repeat(53);

function adminAccounts() {
  return [1, 2, 3].flatMap((i) => {
    const username = process.env[`ADMIN_${i}_USER`];
    const hashB64 = process.env[`ADMIN_${i}_HASH_B64`];
    return username && hashB64 ? [{ username, hash: Buffer.from(hashB64, "base64").toString() }] : [];
  });
}

/** The admin's username if the credentials match one of the configured admins. */
export async function checkAdminLogin(username: string, password: string) {
  const account = adminAccounts().find((a) => a.username === username);
  const matches = await compare(password, account?.hash ?? DUMMY_HASH);
  return account && matches ? account.username : null;
}

export async function startAdminSession(username: string) {
  const token = await new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(username)
    .setAudience("admin")
    .setExpirationTime(`${ADMIN_HOURS}h`)
    .sign(secret());
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_HOURS * 3600,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

/** Username from a valid admin cookie, or null. An admin removed from the env loses access. */
export async function getAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const key = secret();
  try {
    const { payload } = await jwtVerify(token, key, { audience: "admin", algorithms: ["HS256"] });
    return adminAccounts().some((a) => a.username === payload.sub) ? payload.sub! : null;
  } catch {
    return null;
  }
}

/** Call first in every admin page and admin server action. */
export const requireAdmin = cache(async () => {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
});
