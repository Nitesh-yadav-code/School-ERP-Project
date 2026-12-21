import React from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import usePermissions from "../hooks/usePermissions";

/**
 * Route-level RBAC middleware component.
 * Checks the logged-in user's permissions before rendering a page route.
 */
const PermissionRoute = ({
  permission,
  permissions,
  anyPermissions,
  roles,
  children,
}) => {
  const { canAccess } = usePermissions();
  const navigate = useNavigate();

  const allowed = canAccess({ permission, permissions, anyPermissions, roles });

  if (allowed) return children;

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "60vh",
        p: 2,
      }}
    >
      <Paper
        sx={{
          maxWidth: 440,
          width: "100%",
          p: 4,
          textAlign: "center",
          borderRadius: 3,
          border: "1px solid #e5e7eb",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            bgcolor: "#fef2f2",
            color: "#dc2626",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            mx: "auto",
            mb: 2,
          }}
        >
          <LockOutlinedIcon fontSize="medium" />
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 700, color: "#1f2937", mb: 1 }}>
          Access Denied
        </Typography>
        <Typography variant="body2" sx={{ color: "#6b7280", mb: 3 }}>
          You do not have permission to view this page. Contact your school administrator if you believe this is a mistake.
        </Typography>
        <Button
          variant="contained"
          onClick={() => navigate("/dashboard")}
          sx={{
            background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
            textTransform: "none",
            borderRadius: "10px",
            px: 3,
          }}
        >
          Go to Dashboard
        </Button>
      </Paper>
    </Box>
  );
};

export default PermissionRoute;

