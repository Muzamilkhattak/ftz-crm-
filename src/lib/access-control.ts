// Simple role-based access control for Clerk auth
export type UserRole = 'ceo' | 'manager' | 'team_lead' | 'member';

export interface AuthUser {
  id: string;
  clerkId: string;
  name: string;
  email: string;
  role: UserRole;
  banned?: boolean;
  teamId?: string | null;
}

export function canAccessDashboard(user: AuthUser): boolean {
  return !user.banned;
}

export function canManageUsers(user: AuthUser): boolean {
  return (user.role === 'ceo' || user.role === 'manager') && !user.banned;
}

export function canManageTeams(user: AuthUser): boolean {
  return (user.role === 'ceo' || user.role === 'manager') && !user.banned;
}

export function canCreateTasks(user: AuthUser): boolean {
  return (user.role === 'ceo' || user.role === 'manager' || user.role === 'team_lead') && !user.banned;
}

export function canAssignTasks(user: AuthUser, targetTeamId?: string): boolean {
  if (user.banned) return false;
  
  if (user.role === 'ceo' || user.role === 'manager') {
    return true; // Can assign to any team
  }
  
  if (user.role === 'team_lead' && user.teamId === targetTeamId) {
    return true; // Can only assign to their own team
  }
  
  return false;
}

export function canReviewTasks(user: AuthUser, taskTeamId?: string): boolean {
  if (user.banned) return false;
  
  if (user.role === 'ceo' || user.role === 'manager') {
    return true; // Can review any task
  }
  
  if (user.role === 'team_lead' && user.teamId === taskTeamId) {
    return true; // Can review tasks in their team
  }
  
  return false;
}

export function canViewManagementData(user: AuthUser): boolean {
  return (user.role === 'ceo' || user.role === 'manager') && !user.banned;
}