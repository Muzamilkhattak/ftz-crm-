import { NextRequest, NextResponse } from 'next/server';
import { handlers } from '@/lib/auth';
import {
  LOGIN_IP_LIMIT,
  LOGIN_WINDOW_MS,
  checkRateLimit,
  formatRetryAfter,
  getClientIp,
} from '@/lib/rate-limit';

export const GET = handlers.GET;

export async function POST(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isLoginEndpoint =
    pathname.endsWith('/callback/credentials') || pathname.endsWith('/signin');

  if (isLoginEndpoint) {
    const ip = getClientIp(request);
    const status = checkRateLimit(
      `login:ip:${ip}`,
      LOGIN_IP_LIMIT,
      LOGIN_WINDOW_MS,
    );

    if (!status.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please wait ${formatRetryAfter(status.retryAfterSeconds)} before trying again.`,
          code: 'rate_limited',
          retryAfter: status.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(status.retryAfterSeconds),
            'X-RateLimit-Limit': String(status.limit),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(status.resetAt / 1000)),
          },
        },
      );
    }
  }

  return handlers.POST(request);
}
