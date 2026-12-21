"use client";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Divider from "@mui/material/Divider";
import Fade from "@mui/material/Fade";
import DashboardIcon from "@mui/icons-material/Dashboard";
import PeopleIcon from "@mui/icons-material/People";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import PaymentsIcon from "@mui/icons-material/Payments";
import SchoolIcon from "@mui/icons-material/School";
import ClassIcon from "@mui/icons-material/Class";
import SettingsIcon from "@mui/icons-material/Settings";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useMemo } from "react";
import usePermissions from "../hooks/usePermissions";

// Each menu item declares the permission rule matching the backend routes.
// Filtered dynamically using the logged-in user's permissions from login response.
const menuItems = [
  { text: "Dashboard", icon: <DashboardIcon />, redirect: "/dashboard" },
  {
    text: "Users",
    icon: <PeopleIcon />,
    redirect: "/users",
    anyPermissions: ["USER_VIEW", "ACCOUNT_VIEW"],
  },
  {
    text: "Students",
    icon: <PeopleIcon />,
    redirect: "/students",
    permission: "STUDENT_VIEW",
  },
  {
    text: "Attendance",
    icon: <EventAvailableIcon />,
    redirect: "/attendance",
    permission: "ATTENDANCE_VIEW",
  },
  {
    text: "Fees",
    icon: <PaymentsIcon />,
    redirect: "/fees",
    anyPermissions: ["FEE_VIEW", "FEE_STRUCTURE_VIEW", "FEE_DEFAULTER_VIEW"],
  },
  {
    text: "Teachers",
    icon: <SchoolIcon />,
    redirect: "/teachers",
    permission: "TEACHER_VIEW",
  },
  {
    text: "Classes",
    icon: <ClassIcon />,
    redirect: "/classes",
    permission: "CLASS_VIEW",
  },
  {
    text: "Class & Subject",
    icon: <ClassIcon />,
    redirect: "/class-subject",
    anyPermissions: ["CLASS_SUBJECT_VIEW", "SUBJECT_VIEW"],
  },
  { text: "Settings", icon: <SettingsIcon />, redirect: "/settings" },
];

export default function Sidebar({
  open,
  setOpen,
  activeTab,
  setActiveTab,
  isMobile,
  mobileOpen,
  setMobileOpen,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { filter } = usePermissions();

  const visibleItems = useMemo(() => filter(menuItems), [filter]);
  const isExpanded = isMobile ? true : open;
  const drawerWidth = 260;

  // Sync activeTab with current URL path on mount and route changes
  useEffect(() => {
    const currentPath = location.pathname;
    const matchedItem = visibleItems.find((item) => currentPath.startsWith(item.redirect));
    if (matchedItem && matchedItem.text !== activeTab) {
      setActiveTab(matchedItem.text);
    }
  }, [location.pathname, visibleItems, activeTab, setActiveTab]);

  const handleNavigation = (item) => {
    setActiveTab(item.text);
    navigate(item.redirect);
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  const drawerContent = (
    <>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: isExpanded ? "space-between" : "center",
          p: 2,
          minHeight: 64,
        }}
      >
        <Fade in={isExpanded} timeout={200}>
          <Box sx={{ display: isExpanded ? "flex" : "none", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 20px rgba(99, 102, 241, 0.4)",
              }}
            >
              <SchoolIcon sx={{ color: "white", fontSize: 24 }} />
            </Box>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                color: "#ffffff",
                letterSpacing: "-0.02em",
              }}
            >
              EduFlow
            </Typography>
          </Box>
        </Fade>
        <IconButton
          onClick={() => (isMobile ? setMobileOpen(false) : setOpen(!open))}
          sx={{
            color: "rgba(255, 255, 255, 0.7)",
            "&:hover": {
              bgcolor: "rgba(255, 255, 255, 0.1)",
              color: "#ffffff",
            },
          }}
        >
          <ChevronLeftIcon
            sx={{
              transform: isExpanded ? "none" : "rotate(180deg)",
              transition: "transform 0.3s",
            }}
          />
        </IconButton>
      </Box>

      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.1)" }} />

      <List sx={{ px: 1.5, pt: 2 }}>
        {visibleItems.map((item) => (
          <ListItem key={item.text} disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton
              onClick={() => handleNavigation(item)}
              sx={{
                minHeight: 48,
                borderRadius: 2,
                px: 2,
                justifyContent: isExpanded ? "initial" : "center",
                bgcolor: activeTab === item.text ? "rgba(99, 102, 241, 0.25)" : "transparent",
                border:
                  activeTab === item.text
                    ? "1px solid rgba(99, 102, 241, 0.4)"
                    : "1px solid transparent",
                transition: "all 0.2s ease",
                "&:hover": {
                  bgcolor:
                    activeTab === item.text
                      ? "rgba(99, 102, 241, 0.3)"
                      : "rgba(255, 255, 255, 0.08)",
                  transform: "translateX(4px)",
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 0,
                  mr: isExpanded ? 2 : "auto",
                  justifyContent: "center",
                  color: "white",
                }}
              >
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.text}
                sx={{
                  opacity: isExpanded ? 1 : 0,
                  "& .MuiTypography-root": {
                    fontWeight: activeTab === item.text ? 600 : 400,
                    color: "white",
                    fontSize: "0.9rem",
                  },
                }}
              />
              {activeTab === item.text && isExpanded && (
                <Box
                  sx={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    bgcolor: "#818cf8",
                    boxShadow: "0 0 10px rgba(129, 140, 248, 0.6)",
                  }}
                />
              )}
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </>
  );

  if (isMobile) {
    return (
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
            bgcolor: "#083989ff",
            borderRight: "none",
          },
        }}
      >
        {drawerContent}
      </Drawer>
    );
  }

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: open ? drawerWidth : 80,
        flexShrink: 0,
        "& .MuiDrawer-paper": {
          width: open ? drawerWidth : 80,
          boxSizing: "border-box",
          bgcolor: "#083989ff",
          borderRight: "none",
          transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          overflowX: "hidden",
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
}
