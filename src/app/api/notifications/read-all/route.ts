import { db } from '@/server/db';
import { requireUser } from '@/server/require-user';
import { NextResponse } from 'next/server';

export async function POST() {
  try {
    const { user } = await requireUser();

    await db.notification.updateMany({
      where: {
        userId: user.id,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
