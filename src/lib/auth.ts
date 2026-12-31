import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authConfig } from './auth.config';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/server/db';
import {
  LOGIN_ACCOUNT_LIMIT,
  LOGIN_IP_LIMIT,
  LOGIN_WINDOW_MS,
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  recordRateLimitHit,
} from './rate-limit';

class RateLimitSigninError extends CredentialsSignin {
  code = 'rate_limited';
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  trustHost: true,
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  providers: [
    Credentials({
      async authorize(credentials, request) {
        const ip = getClientIp(request);
        const ipKey = `login:ip:${ip}`;

        // Enforce per-IP limit (protects against credential stuffing across all roles/accounts)
        const ipCheck = checkRateLimit(ipKey, LOGIN_IP_LIMIT, LOGIN_WINDOW_MS);
        if (!ipCheck.allowed) {
          throw new RateLimitSigninError();
        }

        const parsedCredentials = z
          .object({ email: z.string().email(), password: z.string().min(6) })
          .safeParse(credentials);

        if (parsedCredentials.success) {
          const email = parsedCredentials.data.email.trim().toLowerCase();
          const { password } = parsedCredentials.data;
          const accountKey = `login:account:${ip}:${email}`;

          // Enforce per-account+IP limit (5 failed attempts / 15 min)
          const accountCheck = checkRateLimit(
            accountKey,
            LOGIN_ACCOUNT_LIMIT,
            LOGIN_WINDOW_MS,
          );
          if (!accountCheck.allowed) {
            throw new RateLimitSigninError();
          }

          const user = await db.user.findUnique({
            where: { email },
            select: {
              id: true,
              name: true,
              email: true,
              password: true,
              role: true,
              image: true,
              banned: true,
              banExpires: true,
              jobTitle: true,
              teamId: true,
            },
          });

          if (!user) {
            recordRateLimitHit(ipKey, LOGIN_IP_LIMIT, LOGIN_WINDOW_MS);
            recordRateLimitHit(accountKey, LOGIN_ACCOUNT_LIMIT, LOGIN_WINDOW_MS);
            return null;
          }

          // Check if user is banned
          if (user.banned) {
            recordRateLimitHit(ipKey, LOGIN_IP_LIMIT, LOGIN_WINDOW_MS);
            if (user.banExpires && user.banExpires > new Date()) {
              throw new Error('Your account is temporarily suspended');
            }
            throw new Error('Your account has been banned');
          }

          if (!user.password) {
            recordRateLimitHit(ipKey, LOGIN_IP_LIMIT, LOGIN_WINDOW_MS);
            throw new Error('Password not set. Contact administrator.');
          }

          const passwordsMatch = await bcrypt.compare(password, user.password);
          if (passwordsMatch) {
            // Reset failed attempt counter on successful sign-in
            clearRateLimit(accountKey);
            return {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              image: user.image,
              banned: user.banned,
              banExpires: user.banExpires,
              jobTitle: user.jobTitle,
              teamId: user.teamId,
            };
          }

          recordRateLimitHit(ipKey, LOGIN_IP_LIMIT, LOGIN_WINDOW_MS);
          recordRateLimitHit(accountKey, LOGIN_ACCOUNT_LIMIT, LOGIN_WINDOW_MS);
        } else {
          recordRateLimitHit(ipKey, LOGIN_IP_LIMIT, LOGIN_WINDOW_MS);
        }

        return null;
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as typeof user & { role?: string; teamId?: string | null };
        token.id = user.id;
        token.role = u.role;
        token.teamId = u.teamId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const u = session.user as typeof session.user & {
          role?: string;
          teamId?: string | null;
        };
        u.id = token.id as string;
        u.role = token.role as string;
        u.teamId = token.teamId as string | null;
      }
      return session;
    },
  },
});
