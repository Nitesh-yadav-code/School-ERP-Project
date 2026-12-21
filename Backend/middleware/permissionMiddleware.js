export const permissionMiddleware = (allowedPermissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (req.user.role === "SuperAdmin") {
      return next();
    }
    const userPermissions = req.user.permissions || [];

    const allowed = allowedPermissions.every((p) =>
      userPermissions.includes(p)
    );

    if (!allowed) {
      return res.status(403).json({ success: false, message: "Permission denied" });
    }

    next();
  };
};

export const anyPermissionMiddleware = (allowedPermissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (req.user.role === "SuperAdmin") {
      return next();
    }
    const userPermissions = req.user.permissions || [];

    const allowed = allowedPermissions.some((p) =>
      userPermissions.includes(p)
    );

    if (!allowed) {
      return res.status(403).json({ success: false, message: "Permission denied" });
    }

    next();
  };
};
