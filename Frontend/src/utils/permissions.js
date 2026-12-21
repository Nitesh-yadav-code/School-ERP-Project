/**
 * Common frontend RBAC utilities mirroring Backend/middleware/permissionMiddleware.js.
 * Driven directly by the logged-in user's `role` and `permissions` returned on login.
 */

export const isSuperAdminUser = (user) => user?.role === "SuperAdmin";

const getUserPermissions = (user) =>
  Array.isArray(user?.permissions) ? user.permissions : [];

/** Returns true if user is SuperAdmin or holds the given permission string. */
export const hasPermission = (user, permission) => {
  if (!user) return false;
  if (!permission) return true;
  if (isSuperAdminUser(user)) return true;
  return getUserPermissions(user).includes(permission);
};

/** Returns true if user is SuperAdmin or holds ALL permissions in the list. */
export const hasAllPermissions = (user, permissions = []) => {
  if (!user) return false;
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  if (isSuperAdminUser(user)) return true;
  const userPerms = getUserPermissions(user);
  return permissions.every((p) => userPerms.includes(p));
};

/** Returns true if user is SuperAdmin or holds ANY permission in the list. */
export const hasAnyPermission = (user, anyPermissions = []) => {
  if (!user) return false;
  if (!Array.isArray(anyPermissions) || anyPermissions.length === 0) return true;
  if (isSuperAdminUser(user)) return true;
  const userPerms = getUserPermissions(user);
  return anyPermissions.some((p) => userPerms.includes(p));
};

/**
 * Evaluates a declarative access rule object:
 * - `permission`: single permission string
 * - `permissions`: array where ALL are required
 * - `anyPermissions`: array where ANY one is sufficient
 * - `roles`: optional array of allowed roles
 *
 * Items with no permission/role restriction are allowed for any logged-in user.
 */
export const canAccessRule = (user, rule = {}) => {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;

  const { permission, permissions, anyPermissions, roles } = rule;

  if (Array.isArray(roles) && roles.length > 0 && !roles.includes(user.role)) {
    return false;
  }
  if (permission && !hasPermission(user, permission)) {
    return false;
  }
  if (Array.isArray(permissions) && permissions.length > 0 && !hasAllPermissions(user, permissions)) {
    return false;
  }
  if (
    Array.isArray(anyPermissions) &&
    anyPermissions.length > 0 &&
    !hasAnyPermission(user, anyPermissions)
  ) {
    return false;
  }

  return true;
};

/**
 * Filters any config array (sidebar menu items, tabs, table actions, toolbar buttons)
 * based on each item's `permission`, `permissions`, `anyPermissions`, or `roles`.
 */
export const filterByPermission = (items = [], user) =>
  items.filter((item) => canAccessRule(user, item));

