import React, { useState, useContext, Suspense, lazy } from "react";
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Box,
  useMediaQuery,
  Fade,
  CircularProgress,
} from "@mui/material";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { UserContext, UserProvider } from "./components/UserContext";
import PermissionRoute from "./components/PermissionRoute";
import Sidebar from "./components/sidebar";
import LoginPage from "./components/login-page";
import TopNav from "./components/top-nav";

// Route-level code splitting for faster initial load
const DashboardContent = lazy(() => import("./components/dashboard-content"));
const Teachers = lazy(() => import("./features/Teachers/Teachers"));
const Students = lazy(() => import("./features/Students/Students"));
const Attendance = lazy(() => import("./features/Attendance/Attendance"));
const Classes = lazy(() => import("./features/Classes/Classes"));
const Fees = lazy(() => import("./features/Fees/Fees"));
const User = lazy(() => import("./features/AccountManagement/User"));
const ClassSubject = lazy(() => import("./features/ClassSubjects/ClassSubject"));
const Settings = lazy(() => import("./features/Settings/Settings"));

const RouteFallback = () => (
  <Box
    sx={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      minHeight: "50vh",
    }}
  >
    <CircularProgress />
  </Box>
);


// Create light theme as (smokey white)
const lightTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#6366f1",
      light: "#818cf8",
      dark: "#4f46e5",
    },
    secondary: {
      main: "#22d3ee",
    },
    background: {
      default: "#f8f9fa",
      paper: "#ffffff",
    },
    text: {
      primary: "#1f2937",
      secondary: "#6b7280",
    },
    divider: "rgba(0, 0, 0, 0.08)",
  },
  typography: {
    fontFamily: "'Inter', 'Roboto', 'Helvetica', 'Arial', sans-serif",
    h4: {
      fontWeight: 600,
    },
    h6: {
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          border: "1px solid rgba(0, 0, 0, 0.08)",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 500,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            backgroundColor: "#ffffff",
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: "rgba(99, 102, 241, 0.5)",
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: "#6366f1",
            },
          },
        },
      },
    },
  },
});

// Separate component that uses UserContext (inside UserProvider)
function AppContent() {
  const isMobile = useMediaQuery("(max-width:900px)");
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("Dashboard");

  const { isLoggedIn, loading } = useContext(UserContext);

  const handleDrawerToggle = () => {
    if (isMobile) {
      setMobileOpen(!mobileOpen);
    } else {
      setSidebarOpen(!sidebarOpen);
    }
  };

  // Show loading spinner while checking auth
  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          bgcolor: "background.default",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Routes>
      {/* Public route - Login */}
      <Route
        path="/"
        element={
          isLoggedIn ? <Navigate to="/dashboard" replace /> : <LoginPage />
        }
      />

      {/* Protected routes with layout */}
      {isLoggedIn && (
        <Route
          path="/*"
          element={
            <Fade in timeout={500}>
              <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
                <Sidebar
                  open={sidebarOpen}
                  setOpen={setSidebarOpen}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  isMobile={isMobile}
                  mobileOpen={mobileOpen}
                  setMobileOpen={setMobileOpen}
                />
                <Box sx={{ flexGrow: 1, display: "flex", flexDirection: "column", width: "100%", overflow: "hidden" }}>
                  <TopNav
                    sidebarOpen={sidebarOpen}
                    setSidebarOpen={handleDrawerToggle}
                    isMobile={isMobile}
                  />
                  <Box component="main" sx={{ flexGrow: 1, p: { xs: 1.5, sm: 2, md: 2 }, mt: "64px", width: "100%" }}>
                    <Suspense fallback={<RouteFallback />}>
                      <Routes>
                        <Route path="/dashboard" element={<DashboardContent />} />
                        <Route
                          path="/users"
                          element={
                            <PermissionRoute anyPermissions={["USER_VIEW", "ACCOUNT_VIEW"]}>
                              <User />
                            </PermissionRoute>
                          }
                        />
                        <Route
                          path="/teachers"
                          element={
                            <PermissionRoute permission="TEACHER_VIEW">
                              <Teachers />
                            </PermissionRoute>
                          }
                        />
                        <Route
                          path="/students"
                          element={
                            <PermissionRoute permission="STUDENT_VIEW">
                              <Students />
                            </PermissionRoute>
                          }
                        />
                        <Route
                          path="/attendance"
                          element={
                            <PermissionRoute permission="ATTENDANCE_VIEW">
                              <Attendance />
                            </PermissionRoute>
                          }
                        />
                        <Route
                          path="/classes"
                          element={
                            <PermissionRoute permission="CLASS_VIEW">
                              <Classes />
                            </PermissionRoute>
                          }
                        />
                        <Route
                          path="/class-subject"
                          element={
                            <PermissionRoute anyPermissions={["CLASS_SUBJECT_VIEW", "SUBJECT_VIEW"]}>
                              <ClassSubject />
                            </PermissionRoute>
                          }
                        />
                        <Route
                          path="/fees"
                          element={
                            <PermissionRoute anyPermissions={["FEE_VIEW", "FEE_STRUCTURE_VIEW", "FEE_DEFAULTER_VIEW"]}>
                              <Fees />
                            </PermissionRoute>
                          }
                        />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="*" element={<Navigate to="/dashboard" replace />} />
                      </Routes>
                    </Suspense>
                  </Box>
                </Box>
              </Box>
            </Fade>
          }
        />
      )}

      {/* Redirect unauthenticated users to login */}
      {!isLoggedIn && <Route path="*" element={<Navigate to="/" replace />} />}
    </Routes>
  );
}

// Main App component - wraps everything with providers
function App() {
  return (
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <UserProvider>
        <BrowserRouter>
          <AppContent />
          <ToastContainer position="top-right" autoClose={3000} style={{ zIndex: 999999 }} />
        </BrowserRouter>
      </UserProvider>
    </ThemeProvider>
  );
}

export default App;
