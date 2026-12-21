import { useMemo, useState } from "react";
import { Box, Tabs, Tab, Typography } from "@mui/material";
import usePermissions from "../../hooks/usePermissions";
import AccountManagement from "./AccountManagement";
import UserManagement from "./UserManagement";

const USER_TABS = [
  { key: "accounts", label: "Accounts", permission: "ACCOUNT_VIEW" },
  { key: "users", label: "Users", permission: "USER_VIEW" },
];

export default function User() {
  const { filter } = usePermissions();
  const visibleTabs = useMemo(() => filter(USER_TABS), [filter]);
  const [activeTab, setActiveTab] = useState(0);

  const safeIndex = activeTab < visibleTabs.length ? activeTab : 0;
  const currentKey = visibleTabs[safeIndex]?.key;

  if (visibleTabs.length === 0) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography sx={{ color: "text.secondary" }}>
          You do not have permission to view Accounts or Users.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 3 }}>
        <Tabs
          value={safeIndex}
          onChange={(_, newValue) => setActiveTab(newValue)}
          textColor="primary"
          indicatorColor="primary"
        >
          {visibleTabs.map((t) => (
            <Tab key={t.key} label={t.label} sx={{ color: "text.secondary" }} />
          ))}
        </Tabs>
      </Box>

      <Box sx={{ mt: 2 }}>
        {currentKey === "accounts" && <AccountManagement />}
        {currentKey === "users" && <UserManagement />}
      </Box>
    </Box>
  );
}
