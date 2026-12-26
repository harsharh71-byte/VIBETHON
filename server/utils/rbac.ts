import type { PermissionKey, RoleDefinition, UserRole } from '../../shared/types.ts';

export const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    role: 'admin',
    label: 'Administrator',
    description: 'Full access to billing, inventory, accounting, GST, settings, and user roles.',
    permissions: [
      'dashboard.view',
      'billing.create',
      'billing.view',
      'inventory.manage',
      'inventory.view',
      'customers.manage',
      'customers.view',
      'suppliers.manage',
      'purchases.manage',
      'payments.manage',
      'expenses.manage',
      'gst.view',
      'accounting.view',
      'accounting.manage',
      'rates.manage',
      'settings.manage',
      'users.manage',
      'reports.view',
      'ai.insights',
    ],
  },
  {
    role: 'manager',
    label: 'Store Manager',
    description: 'Manages daily showroom operations, billing, stock, purchases, and rates.',
    permissions: [
      'dashboard.view',
      'billing.create',
      'billing.view',
      'inventory.manage',
      'inventory.view',
      'customers.manage',
      'customers.view',
      'suppliers.manage',
      'purchases.manage',
      'payments.manage',
      'expenses.manage',
      'gst.view',
      'accounting.view',
      'rates.manage',
      'reports.view',
      'ai.insights',
    ],
  },
  {
    role: 'accountant',
    label: 'Accountant',
    description: 'Handles GST billing, receipts, expenses, journals, ledgers, and financial statements.',
    permissions: [
      'dashboard.view',
      'billing.create',
      'billing.view',
      'inventory.view',
      'customers.view',
      'suppliers.manage',
      'purchases.manage',
      'payments.manage',
      'expenses.manage',
      'gst.view',
      'accounting.view',
      'accounting.manage',
      'reports.view',
    ],
  },
  {
    role: 'staff',
    label: 'Showroom Staff',
    description: 'Restricted billing, customer lookup, and read-only catalogue access.',
    permissions: [
      'dashboard.view',
      'billing.create',
      'billing.view',
      'inventory.view',
      'customers.manage',
      'customers.view',
    ],
  },
  {
    role: 'customer',
    label: 'Customer',
    description: 'Browse available jewellery designs and view transparent estimates.',
    permissions: [],
  },
];

const ROLE_PERM_MAP = new Map<UserRole, Set<PermissionKey>>(
  ROLE_DEFINITIONS.map((def) => [def.role, new Set(def.permissions)])
);

export function getPermissionsForRole(role: UserRole): PermissionKey[] {
  return [...(ROLE_PERM_MAP.get(role) ?? [])];
}

export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  return ROLE_PERM_MAP.get(role)?.has(permission) ?? false;
}

export function isWorkspaceRole(role: UserRole): boolean {
  return role === 'admin' || role === 'manager' || role === 'accountant' || role === 'staff';
}
