/**
 * Role → permission map.
 *
 * This file is the single source of truth for "who may do what". The API enforces
 * these keys; the admin sidebar only *shows* what the signed-in user can actually do,
 * so the UI can never advertise an action the server would reject.
 */

export type RoleName = 'USER' | 'ADMIN' | 'MODERATOR';

export const PERMISSIONS = {
  PROJECT_MANAGE: 'project:manage',
  DONATION_REVIEW: 'donation:review',
  EXPENSE_MANAGE: 'expense:manage',
  HELP_REQUEST_REVIEW: 'helpRequest:review',
  BLOOD_DONOR_MANAGE: 'bloodDonor:manage',
  CONTENT_EDIT: 'content:edit',
  AUDIT_VIEW: 'audit:view',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

/** Bengali labels shown in the admin sidebar so the access list is readable. */
export const PERMISSION_LABELS: Record<Permission, string> = {
  'project:manage': 'কল্যাণমূলক প্রকল্প যোগ, সম্পাদনা ও মুছে ফেলা',
  'donation:review': 'দান যাচাই, অনুমোদন ও বাতিল করা',
  'expense:manage': 'খরচের হিসাব যোগ ও অনুমোদন করা',
  'helpRequest:review': 'সাহায্যের আবেদন যাচাই ও প্রকাশ করা',
  'bloodDonor:manage': 'রক্তদাতার তালিকা দেখা ও পরিচালনা করা',
  'content:edit': 'ওয়েবসাইটের লেখা সম্পাদনা করা',
  'audit:view': 'অডিট লগ (কাজের রেকর্ড) দেখা',
};

export const ROLE_LABELS_BN: Record<RoleName, string> = {
  ADMIN: 'সুপার অ্যাডমিন',
  MODERATOR: 'মডারেটর',
  USER: 'সাধারণ ব্যবহারকারী',
};

const MODERATOR_PERMISSIONS: Permission[] = [
  'donation:review',
  'expense:manage',
  'helpRequest:review',
  'bloodDonor:manage',
  'content:edit',
];

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  ADMIN: ALL_PERMISSIONS,
  MODERATOR: MODERATOR_PERMISSIONS,
  USER: [],
};

export function isRoleName(value: unknown): value is RoleName {
  return value === 'ADMIN' || value === 'MODERATOR' || value === 'USER';
}

/** Permissions granted to a role. Unknown roles get nothing. */
export function permissionsForRole(role: unknown): Permission[] {
  return isRoleName(role) ? ROLE_PERMISSIONS[role] : [];
}

export function hasPermission(role: unknown, permission: Permission): boolean {
  return permissionsForRole(role).includes(permission);
}

export function canAccessAdminPanel(role: unknown): boolean {
  return permissionsForRole(role).length > 0;
}
