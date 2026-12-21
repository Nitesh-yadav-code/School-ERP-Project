import { useContext, useMemo } from "react";
import { UserContext } from "../components/UserContext";
import {
  canAccessRule,
  filterByPermission,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  isSuperAdminUser,
} from "../utils/permissions";

/**
 * Hook providing permission checks derived from the logged-in user in UserContext.
 * Mirrors backend permissionMiddleware / anyPermissionMiddleware behavior.
 */
export const usePermissions = () => {
  const { user } = useContext(UserContext);

  return useMemo(
    () => ({
      user,
      isSuperAdmin: isSuperAdminUser(user),
      permissions: Array.isArray(user?.permissions) ? user.permissions : [],
      can: (permission) => hasPermission(user, permission),
      canAll: (permissions) => hasAllPermissions(user, permissions),
      canAny: (anyPermissions) => hasAnyPermission(user, anyPermissions),
      canAccess: (rule) => canAccessRule(user, rule),
      filter: (items) => filterByPermission(items, user),
    }),
    [user]
  );
};

export default usePermissions;

