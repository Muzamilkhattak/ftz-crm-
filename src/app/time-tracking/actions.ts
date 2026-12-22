'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/server/db';
import { requireUser } from '@/server/require-user';
import { type Role } from '@/server/permissions';

export async function startTimeEntry(data: {
  taskId?: string;
  projectId?: string;
  clientId?: string;
  description?: string;
}) {
  const { user } = await requireUser();

  // Stop any active entries for this user
  const activeEntries = await db.timeEntry.findMany({
    where: {
      userId: user.id,
      endedAt: null,
    },
  });

  for (const entry of activeEntries) {
    const duration = Math.floor(
      (Date.now() - new Date(entry.startedAt).getTime()) / 1000
    );
    await db.timeEntry.update({
      where: { id: entry.id },
      data: {
        endedAt: new Date(),
        duration,
      },
    });
  }

  // Create new entry
  const entry = await db.timeEntry.create({
    data: {
      userId: user.id,
      taskId: data.taskId,
      projectId: data.projectId,
      clientId: data.clientId,
      description: data.description,
      startedAt: new Date(),
      billable: true,
    },
  });

  revalidatePath('/time-tracking');
  revalidatePath('/tasks/my-tasks');
  revalidatePath(`/tasks/${data.taskId}`);

  return { success: true, entryId: entry.id };
}

export async function stopTimeEntry(entryId: string) {
  const { user } = await requireUser();

  const entry = await db.timeEntry.findUnique({
    where: { id: entryId },
    select: { userId: true, startedAt: true, taskId: true },
  });

  if (!entry || entry.userId !== user.id) {
    throw new Error('Entry not found or unauthorized');
  }

  const duration = Math.floor(
    (Date.now() - new Date(entry.startedAt).getTime()) / 1000
  );

  await db.timeEntry.update({
    where: { id: entryId },
    data: {
      endedAt: new Date(),
      duration,
    },
  });

  revalidatePath('/time-tracking');
  revalidatePath('/tasks/my-tasks');
  if (entry.taskId) {
    revalidatePath(`/tasks/${entry.taskId}`);
  }

  return { success: true };
}

export async function getActiveTimeEntry() {
  const { user } = await requireUser();

  const entry = await db.timeEntry.findFirst({
    where: {
      userId: user.id,
      endedAt: null,
    },
    orderBy: { startedAt: 'desc' },
  });

  return entry;
}

export async function getTimeEntries(filters?: {
  taskId?: string;
  projectId?: string;
  clientId?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;

  const where: any = {};

  // Members only see their own entries
  if (role === 'member') {
    where.userId = user.id;
  }

  // Apply filters
  if (filters?.taskId) where.taskId = filters.taskId;
  if (filters?.projectId) where.projectId = filters.projectId;
  if (filters?.clientId) where.clientId = filters.clientId;
  
  if (filters?.startDate || filters?.endDate) {
    where.startedAt = {};
    if (filters.startDate) where.startedAt.gte = filters.startDate;
    if (filters.endDate) where.startedAt.lte = filters.endDate;
  }

  const entries = await db.timeEntry.findMany({
    where,
    include: {
      user: { select: { id: true, name: true } },
      task: { select: { id: true, title: true } },
      project: { select: { id: true, name: true } },
      client: { select: { id: true, company: true } },
    },
    orderBy: { startedAt: 'desc' },
    take: 100,
  });

  return entries;
}

export async function updateTimeEntry(
  entryId: string,
  data: {
    description?: string;
    billable?: boolean;
    hourlyRate?: number;
    startedAt?: Date;
    endedAt?: Date;
  }
) {
  const { user } = await requireUser();
  const role = user.role as Role;

  const entry = await db.timeEntry.findUnique({
    where: { id: entryId },
    select: { userId: true, startedAt: true },
  });

  if (!entry) {
    throw new Error('Entry not found');
  }

  // Members can only edit their own entries
  if (role === 'member' && entry.userId !== user.id) {
    throw new Error('Unauthorized');
  }

  const updateData: any = {};

  if (data.description !== undefined) updateData.description = data.description;
  if (data.billable !== undefined) updateData.billable = data.billable;
  if (data.hourlyRate !== undefined) updateData.hourlyRate = data.hourlyRate;
  if (data.startedAt) updateData.startedAt = data.startedAt;
  if (data.endedAt) updateData.endedAt = data.endedAt;

  // Recalculate duration if times changed
  if (data.startedAt || data.endedAt) {
    const start = data.startedAt || entry.startedAt;
    const end = data.endedAt || new Date();
    updateData.duration = Math.floor(
      (new Date(end).getTime() - new Date(start).getTime()) / 1000
    );
  }

  await db.timeEntry.update({
    where: { id: entryId },
    data: updateData,
  });

  revalidatePath('/time-tracking');

  return { success: true };
}

export async function deleteTimeEntry(entryId: string) {
  const { user } = await requireUser();
  const role = user.role as Role;

  const entry = await db.timeEntry.findUnique({
    where: { id: entryId },
    select: { userId: true },
  });

  if (!entry) {
    throw new Error('Entry not found');
  }

  // Members can only delete their own entries
  if (role === 'member' && entry.userId !== user.id) {
    throw new Error('Unauthorized');
  }

  await db.timeEntry.delete({
    where: { id: entryId },
  });

  revalidatePath('/time-tracking');

  return { success: true };
}

export async function getTimeSummary(filters?: {
  userId?: string;
  clientId?: string;
  projectId?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;

  const where: any = {};

  // Members only see their own data
  if (role === 'member') {
    where.userId = user.id;
  } else if (filters?.userId) {
    where.userId = filters.userId;
  }

  if (filters?.clientId) where.clientId = filters.clientId;
  if (filters?.projectId) where.projectId = filters.projectId;

  if (filters?.startDate || filters?.endDate) {
    where.startedAt = {};
    if (filters.startDate) where.startedAt.gte = filters.startDate;
    if (filters.endDate) where.startedAt.lte = filters.endDate;
  }

  const entries = await db.timeEntry.findMany({
    where: { ...where, endedAt: { not: null } },
    select: {
      duration: true,
      billable: true,
      hourlyRate: true,
    },
  });

  const totalSeconds = entries.reduce((sum, e) => sum + (e.duration || 0), 0);
  const billableSeconds = entries
    .filter(e => e.billable)
    .reduce((sum, e) => sum + (e.duration || 0), 0);

  const totalAmount = entries
    .filter(e => e.billable && e.hourlyRate)
    .reduce((sum, e) => {
      const hours = (e.duration || 0) / 3600;
      const rate = Number(e.hourlyRate) || 0;
      return sum + (hours * rate);
    }, 0);

  return {
    totalHours: totalSeconds / 3600,
    billableHours: billableSeconds / 3600,
    totalAmount,
    entryCount: entries.length,
  };
}
