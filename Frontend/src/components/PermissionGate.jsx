import React from "react";
import usePermissions from "../hooks/usePermissions";

/**
 * Declarative UI guard for buttons, tabs, sections, and actions.
 * Renders `children` only if the current user satisfies the permission rule.
 */
const PermissionGate = ({
  permission,
  permissions,
  anyPermissions,
  roles,
  fallback = null,
  children,
}) => {
  const { canAccess } = usePermissions();

  const allowed = canAccess({ permission, permissions, anyPermissions, roles });
  return allowed ? children : fallback;
};

export default PermissionGate;

