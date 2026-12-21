import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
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
