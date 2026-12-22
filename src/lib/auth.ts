import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authConfig } from './auth.config';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/server/db';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsedCredentials = z
          .object({ email: z.string().email(), password: z.string().min(6) })
          .safeParse(credentials);

        if (parsedCredentials.success) {
          const { email, password } = parsedCredentials.data;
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
            }
          });
          
          if (!user) return null;
          
          // Check if user is banned
          if (user.banned) {
            if (user.banExpires && user.banExpires > new Date()) {
              throw new Error('Your account is temporarily suspended');
            }
            throw new Error('Your account has been banned');
          }
          
          if (!user.password) {
            throw new Error('Password not set. Contact administrator.');
          }
          
          const passwordsMatch = await bcrypt.compare(password, user.password);
          if (passwordsMatch) {
            // Return user without password
            const { password: _, ...userWithoutPassword } = user;
            return userWithoutPassword;
          }
        }

        console.log('Invalid credentials');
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
        token.id = user.id;
        token.role = (user as any).role;
        token.teamId = (user as any).teamId;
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
