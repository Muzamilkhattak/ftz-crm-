import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { db } from './db';

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned?: boolean | null;
  jobTitle?: string | null;
  teamId?: string | null;
  image?: string | null;
};

export type AccessDecision =
  | { action: "allow" }
  | { action: "redirect"; to: "/login" };

export function resolveUserAccess(
  user: SessionUser | null | undefined,
): AccessDecision {
  if (!user || user.banned) {
    return { action: "redirect", to: "/login" };
  }

  return { action: "allow" };
}

export async function requireUser() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      image: true,
      banned: true,
      banReason: true,
      banExpires: true,
      jobTitle: true,
      teamId: true,
    },
  });

  if (!user) {
    redirect('/login');
  }

  if (user.banned) {
    const message = user.banExpires && user.banExpires > new Date()
      ? `Your account has been suspended until ${user.banExpires.toLocaleString()}. Reason: ${user.banReason || 'No reason provided'}`
      : `Your account has been suspended. Reason: ${user.banReason || 'No reason provided'}`;
    throw new Error(message);
  }

  return { user: user as SessionUser };
}
