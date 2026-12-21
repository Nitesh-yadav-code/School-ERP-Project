"use client";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Avatar from "@mui/material/Avatar";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CircularProgress from "@mui/material/CircularProgress";
import { styled } from "@mui/material/styles";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PaymentsIcon from "@mui/icons-material/Payments";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ClassIcon from "@mui/icons-material/Class";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import RefreshIcon from "@mui/icons-material/Refresh";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import PlaylistAddCheckIcon from "@mui/icons-material/PlaylistAddCheck";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import EventNoteIcon from "@mui/icons-material/EventNote";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import { toast } from "react-toastify";
import dashboardService from "../services/dashboardService";
import todoService from "../services/todoService";
import { UserContext } from "./UserContext";
import usePermissions from "../hooks/usePermissions";
import { formatDate, modeLabel } from "../features/Fees/feeConstants";
import { formatBsDate, formatNepalWeekday, NEPAL_TZ } from "../utils/nepaliDate";

// Styled Components
const StatCard = styled(Card)({
  background: "#ffffff",
  borderRadius: "12px",
  padding: "20px",
  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
  border: "1px solid #f3f4f6",
  height: "100%",
  width: "100%",
  transition: "all 0.25s ease",
  "&:hover": {
    boxShadow: "0 6px 16px rgba(0, 0, 0, 0.08)",
    transform: "translateY(-2px)",
  },
});

const WelcomeBanner = styled(Box)({
  background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
  borderRadius: "16px",
  padding: "24px",
  color: "#fff",
  marginBottom: "20px",
  boxShadow: "0 4px 20px rgba(79, 70, 229, 0.3)",
});

const ChartCard = styled(Card)({
  background: "#ffffff",
  borderRadius: "12px",
  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
  border: "1px solid #f3f4f6",
  height: "100%",
});

const ActivityCard = styled(Card)({
  background: "#ffffff",
  borderRadius: "12px",
  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
  border: "1px solid #f3f4f6",
  overflow: "hidden",
  height: "100%",
  width: "100%",
});

const IconWrapper = styled(Box)(({ bgcolor }) => ({
  width: 40,
  height: 40,
  borderRadius: "10px",
  background: bgcolor,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
}));

const formatNPRShort = (amount) => {
  const val = Number(amount || 0);
  if (val >= 10000000) return `Rs. ${(val / 10000000).toFixed(2)}Cr`;
  if (val >= 100000) return `Rs. ${(val / 100000).toFixed(2)}L`;
  if (val >= 10000) return `Rs. ${(val / 1000).toFixed(1)}K`;
  return `Rs. ${val.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

const QUICK_ACTIONS = [
  { label: "Students", path: "/students", icon: <PersonAddIcon fontSize="small" />, color: "#6366f1", permission: "STUDENT_VIEW" },
  { label: "Mark Attendance", path: "/attendance", icon: <EventNoteIcon fontSize="small" />, color: "#10b981", permission: "ATTENDANCE_VIEW" },
  { label: "Collect Fees", path: "/fees", icon: <ReceiptLongIcon fontSize="small" />, color: "#3b82f6", anyPermissions: ["FEE_VIEW", "FEE_STRUCTURE_VIEW", "FEE_DEFAULTER_VIEW"] },
  { label: "Classes & Sections", path: "/classes", icon: <ClassIcon fontSize="small" />, color: "#f97316", permission: "CLASS_VIEW" },
];

const EMPTY_STATS = {
  totalStudents: 0,
  totalStudentsMaster: 0,
  totalTeachers: 0,
  totalClasses: 0,
  totalSections: 0,
  todayAttendanceRate: 0,
  totalMarkedToday: 0,
  presentToday: 0,
  absentToday: 0,
  leaveToday: 0,
  todayCollection: 0,
  todayReceiptCount: 0,
  monthlyFeesCollected: 0,
  totalFeesCollected: 0,
  totalBilled: 0,
  totalPendingFees: 0,
  overdueFees: 0,
  defaulterCount: 0,
  recentPayments: [],
  absenteesToday: [],
  weeklyAttendance: [],
  weeklyRevenue: [],
  monthlyCollectionTrend: [],
  classBreakdown: [],
  pendingTasks: [],
};

const bannerSelectSx = {
  minWidth: 130,
  "& .MuiOutlinedInput-root": {
    borderRadius: "8px",
    bgcolor: "rgba(255,255,255,0.2)",
    backdropFilter: "blur(10px)",
    color: "#fff",
    fontSize: "0.875rem",
    fontWeight: 500,
    "& fieldset": { borderColor: "rgba(255,255,255,0.3)" },
    "&:hover fieldset": { borderColor: "rgba(255,255,255,0.5)" },
    "&.Mui-focused fieldset": { borderColor: "#fff" },
  },
  "& .MuiSvgIcon-root": { color: "#fff" },
};

export default function DashboardContent() {
  const { user } = useContext(UserContext);
  const { filter, isSuperAdmin } = usePermissions();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [academicYear, setAcademicYear] = useState("");
  const [yearOptions, setYearOptions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [access, setAccess] = useState({
    students: true,
    teachers: true,
    classes: true,
    attendance: true,
    fees: true,
  });
  const [stats, setStats] = useState(EMPTY_STATS);
  const [newTask, setNewTask] = useState("");
  const [taskBusy, setTaskBusy] = useState(false);

  const visibleQuickActions = useMemo(() => filter(QUICK_ACTIONS), [filter]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboardStats = useCallback(async (yearOverride, accountOverride) => {
    setLoading(true);
    try {
      const targetYear = yearOverride !== undefined ? yearOverride : academicYear;
      const targetAccount = accountOverride !== undefined ? accountOverride : selectedAccountId;
      const res = await dashboardService.getDashboardStats(
        targetYear || undefined,
        targetAccount || undefined
      );
      const payload = res?.data;
      if (Array.isArray(payload?.availableAcademicYears)) {
        setYearOptions(payload.availableAcademicYears);
      }
      if (payload?.academicYear && !targetYear) {
        setAcademicYear(payload.academicYear);
      }
      if (Array.isArray(payload?.accounts)) {
        setAccounts(payload.accounts);
      }
      if (payload?.selectedAccountId && !targetAccount) {
        setSelectedAccountId(payload.selectedAccountId);
      }
      if (payload?.access) {
        setAccess(payload.access);
      }
      setStats({ ...EMPTY_STATS, ...(payload?.stats || {}) });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, [academicYear, selectedAccountId]);

  useEffect(() => {
    fetchDashboardStats("", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleYearChange = (newYear) => {
    setAcademicYear(newYear);
    fetchDashboardStats(newYear, selectedAccountId);
  };

  const handleAccountChange = (newAccountId) => {
    setSelectedAccountId(newAccountId);
    setAcademicYear("");
    fetchDashboardStats("", newAccountId);
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    const title = newTask.trim();
    if (!title || taskBusy) return;
    setTaskBusy(true);
    try {
      const res = await todoService.addTodo({ title });
      const created = res?.data?.todoData;
      if (created) {
        setStats((prev) => ({
          ...prev,
          pendingTasks: [created, ...(prev.pendingTasks || [])],
        }));
      }
      setNewTask("");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to add task");
    } finally {
      setTaskBusy(false);
    }
  };

  const handleCompleteTask = async (task) => {
    try {
      await todoService.updateTodo(task._id, { isCompleted: true });
      setStats((prev) => ({
        ...prev,
        pendingTasks: (prev.pendingTasks || []).filter((t) => t._id !== task._id),
      }));
    } catch {
      toast.error("Failed to update task");
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await todoService.deleteTodo(taskId);
      setStats((prev) => ({
        ...prev,
        pendingTasks: (prev.pendingTasks || []).filter((t) => t._id !== taskId),
      }));
    } catch {
      toast.error("Failed to delete task");
    }
  };

  const getGreeting = () => {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: NEPAL_TZ,
      hour: "numeric",
      hour12: false,
    }).format(currentTime);
    const hour = Number(hourStr);
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  };

  const getStudentName = (payment) => {
    const student = payment?.feeAssignmentId?.studentEnrollmentId?.studentId;
    if (student) {
      return `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Unknown Student";
    }
    return "Student (Removed)";
  };

  const getStudentClass = (payment) => {
    const enrollment = payment?.feeAssignmentId?.studentEnrollmentId;
    if (!enrollment) return "-";
    const cls = enrollment?.classId?.name ? `Class ${enrollment.classId.name}` : "";
    const sec = enrollment?.sectionId?.name ? `(${enrollment.sectionId.name})` : "";
    return [cls, sec].filter(Boolean).join(" ") || "-";
  };

  const getAbsenteeName = (record) => {
    const student = record?.studentEnrollmentId?.studentId;
    if (student) {
      return `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Unknown Student";
    }
    return "Unknown Student";
  };

  const getAbsenteeClass = (record) => {
    const enrollment = record?.studentEnrollmentId;
    const cls = enrollment?.classId?.name ? `Class ${enrollment.classId.name}` : "";
    const sec = enrollment?.sectionId?.name ? `(${enrollment.sectionId.name})` : "";
    return [cls, sec].filter(Boolean).join(" ") || "-";
  };

  const weeklyAvgAttendance = useMemo(() => {
    const activeDays = (stats.weeklyAttendance || []).filter((d) => d.marked > 0);
    if (activeDays.length === 0) return 0;
    const sum = activeDays.reduce((acc, d) => acc + d.rate, 0);
    return Number((sum / activeDays.length).toFixed(1));
  }, [stats.weeklyAttendance]);

  const weeklyRevenueTotal = useMemo(
    () => (stats.weeklyRevenue || []).reduce((acc, d) => acc + (d.amount || 0), 0),
    [stats.weeklyRevenue]
  );

  // Build real KPI cards filtered by user permissions
  const kpiCards = [
    {
      show: true,
      icon: <PeopleIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#6366f1",
      title: "Enrolled Students",
      value: (stats.totalStudents || 0).toLocaleString("en-IN"),
      subtitle:
        stats.totalStudentsMaster > stats.totalStudents
          ? `${stats.totalStudentsMaster} total registered`
          : `Active in ${academicYear || "session"}`,
      color: "#6366f1",
    },
    {
      show: true,
      icon: <SchoolIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#8b5cf6",
      title: "Teaching Staff",
      value: (stats.totalTeachers || 0).toLocaleString("en-IN"),
      subtitle: "Active teachers",
      color: "#8b5cf6",
    },
    {
      show: access.attendance,
      icon: <CheckCircleIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#10b981",
      title: "Attendance Rate",
      value: stats.totalMarkedToday > 0 ? `${stats.todayAttendanceRate.toFixed(1)}%` : "—",
      subtitle:
        stats.totalMarkedToday > 0
          ? `${stats.presentToday} present of ${stats.totalMarkedToday} marked`
          : "Not marked yet today",
      color: "#10b981",
    },
    {
      show: access.fees,
      icon: <PaymentsIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#3b82f6",
      title: "Today's Collection",
      value: formatNPRShort(stats.todayCollection),
      subtitle: `${stats.todayReceiptCount || 0} payment(s) today`,
      color: "#3b82f6",
    },
    {
      show: true,
      icon: <ClassIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#f97316",
      title: "Active Classes",
      value: (stats.totalClasses || 0).toLocaleString("en-IN"),
      subtitle: `${stats.totalSections || 0} section(s) in ${academicYear || "session"}`,
      color: "#f97316",
    },
    {
      show: access.attendance,
      icon: <PersonOffIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#ef4444",
      title: "Absent Today",
      value: (stats.absentToday || 0).toLocaleString("en-IN"),
      subtitle: `${stats.leaveToday || 0} on leave today`,
      color: "#ef4444",
    },
    {
      show: access.fees,
      icon: <AccountBalanceWalletIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#0ea5e9",
      title: "Collected (This Month)",
      value: formatNPRShort(stats.monthlyFeesCollected),
      subtitle: `${formatNPRShort(stats.totalFeesCollected)} total collected`,
      color: "#0ea5e9",
    },
    {
      show: access.fees,
      icon: <PendingActionsIcon sx={{ color: "#fff", fontSize: 20 }} />,
      iconBg: "#f59e0b",
      title: "Pending Fees",
      value: formatNPRShort(stats.totalPendingFees),
      subtitle:
        stats.overdueFees > 0
          ? `${formatNPRShort(stats.overdueFees)} overdue • ${stats.defaulterCount} student(s)`
          : "No overdue dues",
      color: "#f59e0b",
    },
  ].filter((c) => c.show);

  return (
    <Box sx={{ bgcolor: "#f9fafb", width: "100%", pb: 3 }}>
      {/* Header / Welcome Banner */}
      <WelcomeBanner>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
          <Box>
            <Typography sx={{ color: "rgba(255,255,255,0.85)", fontSize: "0.75rem", fontWeight: 500, mb: 0.5 }}>
              {formatNepalWeekday(currentTime)}, {formatBsDate(currentTime, "medium")} BS
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5, fontSize: { xs: "1.5rem", md: "1.875rem" } }}>
              {getGreeting()}, {user?.name || "User"}!
            </Typography>
            <Typography sx={{ color: "rgba(255,255,255,0.85)", fontSize: "0.875rem" }}>
              Live overview for session <strong>{academicYear || "..."}</strong>
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
            {isSuperAdmin && accounts.length > 0 && (
              <TextField
                select
                size="small"
                value={selectedAccountId}
                onChange={(e) => handleAccountChange(e.target.value)}
                sx={{ ...bannerSelectSx, minWidth: 180 }}
              >
                {accounts.map((acc) => (
                  <MenuItem key={acc._id} value={String(acc._id)}>
                    {acc.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              select
              size="small"
              value={academicYear}
              onChange={(e) => handleYearChange(e.target.value)}
              disabled={yearOptions.length === 0}
              sx={bannerSelectSx}
            >
              {yearOptions.map((y) => (
                <MenuItem key={y} value={y}>
                  {y}
                </MenuItem>
              ))}
            </TextField>
            <IconButton
              onClick={() => fetchDashboardStats()}
              disabled={loading}
              title="Refresh dashboard"
              sx={{
                bgcolor: "rgba(255,255,255,0.2)",
                backdropFilter: "blur(10px)",
                border: "1px solid rgba(255,255,255,0.3)",
                color: "#fff",
                "&:hover": { bgcolor: "rgba(255,255,255,0.3)" },
              }}
            >
              <RefreshIcon
                sx={{
                  fontSize: 20,
                  animation: loading ? "spin 1s linear infinite" : "none",
                  "@keyframes spin": {
                    "0%": { transform: "rotate(0deg)" },
                    "100%": { transform: "rotate(360deg)" },
                  },
                }}
              />
            </IconButton>
          </Box>
        </Box>

        {visibleQuickActions.length > 0 && (
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2.5 }}>
            {visibleQuickActions.map((a) => (
              <Button
                key={a.path}
                size="small"
                startIcon={a.icon}
                onClick={() => navigate(a.path)}
                sx={{
                  bgcolor: "rgba(255,255,255,0.18)",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.25)",
                  borderRadius: "8px",
                  px: 1.5,
                  textTransform: "none",
                  fontWeight: 500,
                  "&:hover": { bgcolor: "rgba(255,255,255,0.3)" },
                }}
              >
                {a.label}
              </Button>
            ))}
          </Box>
        )}
      </WelcomeBanner>

      {/* KPI Grid */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(225px, 1fr))",
          gap: 2,
          mb: 2,
        }}
      >
        {kpiCards.map((stat) => (
          <StatCard key={stat.title}>
            <IconWrapper bgcolor={stat.iconBg} sx={{ mb: 1.5 }}>
              {stat.icon}
            </IconWrapper>
            <Typography sx={{ fontSize: "0.85rem", fontWeight: 500, color: "#6b7280", mb: 0.5 }}>
              {stat.title}
            </Typography>
            <Typography sx={{ fontSize: "1.5rem", fontWeight: 700, color: stat.color, mb: 0.25 }}>
              {loading && stats.totalStudents === 0 ? (
                <CircularProgress size={20} sx={{ color: stat.color }} />
              ) : (
                stat.value
              )}
            </Typography>
            <Typography sx={{ fontSize: "0.75rem", color: "#9ca3af" }}>
              {stat.subtitle}
            </Typography>
          </StatCard>
        ))}
      </Box>

      {/* Real Charts Section */}
      {(access.attendance || access.fees) && (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          {access.attendance && (
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
                    <Box>
                      <Typography sx={{ fontSize: "1rem", fontWeight: 700, color: "#111827" }}>
                        Weekly Attendance
                      </Typography>
                      <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                        Last 7 days rate (%) • Nepal Time
                      </Typography>
                    </Box>
                    <Chip
                      label={`${weeklyAvgAttendance}% Avg`}
                      size="small"
                      sx={{ bgcolor: "#f0fdf4", color: "#15803d", fontWeight: 600, fontSize: "0.75rem" }}
                    />
                  </Box>
                  <Box sx={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.weeklyAttendance}>
                        <defs>
                          <linearGradient id="attendanceGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="day" stroke="#9ca3af" style={{ fontSize: "12px" }} />
                        <YAxis domain={[0, 100]} stroke="#9ca3af" style={{ fontSize: "12px" }} unit="%" />
                        <Tooltip
                          formatter={(value, _name, item) => [
                            `${value}% (${item?.payload?.present || 0}/${item?.payload?.marked || 0})`,
                            "Present",
                          ]}
                          labelFormatter={(label, payload) => payload?.[0]?.payload?.date || label}
                          contentStyle={{
                            borderRadius: "8px",
                            border: "1px solid #e5e7eb",
                            fontSize: "12px",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="rate"
                          stroke="#10B981"
                          strokeWidth={2}
                          fill="url(#attendanceGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </ChartCard>
            </Grid>
          )}

          {access.fees && (
            <Grid size={{ xs: 12, md: 6 }}>
              <ChartCard>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
                    <Box>
                      <Typography sx={{ fontSize: "1rem", fontWeight: 700, color: "#111827" }}>
                        Weekly Collection
                      </Typography>
                      <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                        Last 7 days payments (Rs.) • Nepal Time
                      </Typography>
                    </Box>
                    <Chip
                      label={formatNPRShort(weeklyRevenueTotal)}
                      size="small"
                      sx={{ bgcolor: "#eff6ff", color: "#1d4ed8", fontWeight: 600, fontSize: "0.75rem" }}
                    />
                  </Box>
                  <Box sx={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.weeklyRevenue}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="day" stroke="#9ca3af" style={{ fontSize: "12px" }} />
                        <YAxis
                          stroke="#9ca3af"
                          style={{ fontSize: "11px" }}
                          tickFormatter={(v) => (v >= 1000 ? `${v / 1000}K` : `${v}`)}
                          width={48}
                        />
                        <Tooltip
                          formatter={(value) => [
                            `Rs. ${Number(value || 0).toLocaleString("en-IN")}`,
                            "Collected",
                          ]}
                          labelFormatter={(label, payload) => payload?.[0]?.payload?.date || label}
                          contentStyle={{
                            borderRadius: "8px",
                            border: "1px solid #e5e7eb",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="amount" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </ChartCard>
            </Grid>
          )}

          {access.fees && stats.monthlyCollectionTrend?.length > 0 && (
            <Grid size={{ xs: 12 }}>
              <ChartCard>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
                    <Box>
                      <Typography sx={{ fontSize: "1rem", fontWeight: 700, color: "#111827" }}>
                        Monthly Fee Collection (Last 6 Months)
                      </Typography>
                      <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                        Total billed: {formatNPRShort(stats.totalBilled)} • Total collected:{" "}
                        {formatNPRShort(stats.totalFeesCollected)} • Pending:{" "}
                        {formatNPRShort(stats.totalPendingFees)}
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      endIcon={<ArrowForwardIcon sx={{ fontSize: 14 }} />}
                      onClick={() => navigate("/fees")}
                      sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                      Fee Reports
                    </Button>
                  </Box>
                  <Box sx={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.monthlyCollectionTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="month" stroke="#9ca3af" style={{ fontSize: "12px" }} />
                        <YAxis
                          stroke="#9ca3af"
                          style={{ fontSize: "11px" }}
                          tickFormatter={(v) => `Rs. ${v >= 1000 ? `${v / 1000}K` : v}`}
                          width={70}
                        />
                        <Tooltip
                          formatter={(value) => [
                            `Rs. ${Number(value || 0).toLocaleString("en-IN")}`,
                            "Collected",
                          ]}
                          contentStyle={{
                            borderRadius: "8px",
                            border: "1px solid #e5e7eb",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="collected" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </ChartCard>
            </Grid>
          )}
        </Grid>
      )}

      {/* Activity & Overview Grid */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: 2,
        }}
      >
        {/* Recent Payments */}
        {access.fees && (
          <ActivityCard>
            <Box
              sx={{
                p: 2,
                borderBottom: "1px solid #f3f4f6",
                background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <IconWrapper bgcolor="#10b981">
                  <PaymentsIcon sx={{ color: "#fff", fontSize: 18 }} />
                </IconWrapper>
                <Box>
                  <Typography sx={{ fontSize: "0.9rem", fontWeight: 700, color: "#111827" }}>
                    Recent Payments
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                    Latest fee collections
                  </Typography>
                </Box>
              </Box>
              <Button size="small" onClick={() => navigate("/fees")} sx={{ textTransform: "none", fontSize: "0.75rem" }}>
                View All
              </Button>
            </Box>
            <Box sx={{ maxHeight: 320, overflowY: "auto" }}>
              {stats.recentPayments?.length > 0 ? (
                stats.recentPayments.map((payment, index) => (
                  <Box
                    key={payment?._id || index}
                    sx={{
                      p: 1.5,
                      borderBottom: "1px solid #f3f4f6",
                      "&:hover": { bgcolor: "#f9fafb" },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.4 }}>
                      <Typography sx={{ fontSize: "0.875rem", fontWeight: 600, color: "#111827" }}>
                        {getStudentName(payment)}
                      </Typography>
                      <Typography sx={{ fontSize: "0.875rem", fontWeight: 700, color: "#10b981" }}>
                        Rs. {Number(payment?.amountPaid ?? 0).toLocaleString("en-IN")}
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
                      <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                        {getStudentClass(payment)} • {modeLabel(payment?.paymentMode)}
                      </Typography>
                      <Typography sx={{ fontSize: "0.75rem", color: "#9ca3af", whiteSpace: "nowrap" }}>
                        {formatDate(payment?.paymentDate)}
                      </Typography>
                    </Box>
                  </Box>
                ))
              ) : (
                <Box sx={{ p: 4, textAlign: "center" }}>
                  <PaymentsIcon sx={{ fontSize: 40, color: "#d1d5db", mb: 1 }} />
                  <Typography sx={{ fontSize: "0.875rem", color: "#6b7280" }}>
                    No payments recorded yet
                  </Typography>
                </Box>
              )}
            </Box>
          </ActivityCard>
        )}

        {/* Today's Absentees */}
        {access.attendance && (
          <ActivityCard>
            <Box
              sx={{
                p: 2,
                borderBottom: "1px solid #f3f4f6",
                background: "linear-gradient(135deg, #fef2f2 0%, #fecaca 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <IconWrapper bgcolor="#ef4444">
                  <PersonOffIcon sx={{ color: "#fff", fontSize: 18 }} />
                </IconWrapper>
                <Box>
                  <Typography sx={{ fontSize: "0.9rem", fontWeight: 700, color: "#111827" }}>
                    Today's Absentees
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                    {stats.totalMarkedToday > 0
                      ? `${stats.absentToday} absent • ${stats.presentToday} present`
                      : "Attendance not marked yet"}
                  </Typography>
                </Box>
              </Box>
              <Button size="small" onClick={() => navigate("/attendance")} sx={{ textTransform: "none", fontSize: "0.75rem" }}>
                Attendance
              </Button>
            </Box>
            <Box sx={{ maxHeight: 320, overflowY: "auto" }}>
              {stats.absenteesToday?.length > 0 ? (
                stats.absenteesToday.map((student, index) => (
                  <Box
                    key={student?._id || index}
                    sx={{
                      p: 1.5,
                      borderBottom: "1px solid #f3f4f6",
                      "&:hover": { bgcolor: "#f9fafb" },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                      <Avatar
                        sx={{
                          width: 34,
                          height: 34,
                          bgcolor: "#fee2e2",
                          color: "#ef4444",
                          fontSize: 13,
                          fontWeight: 700,
                        }}
                      >
                        {getAbsenteeName(student).charAt(0).toUpperCase()}
                      </Avatar>
                      <Box>
                        <Typography sx={{ fontSize: "0.875rem", fontWeight: 600, color: "#111827" }}>
                          {getAbsenteeName(student)}
                        </Typography>
                        <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                          {getAbsenteeClass(student)}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                ))
              ) : stats.totalMarkedToday === 0 ? (
                <Box sx={{ p: 4, textAlign: "center" }}>
                  <HourglassEmptyIcon sx={{ fontSize: 40, color: "#9ca3af", mb: 1 }} />
                  <Typography sx={{ fontSize: "0.875rem", fontWeight: 600, color: "#374151" }}>
                    Attendance Not Marked Yet
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                    Mark today's attendance to see absentees here
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ p: 4, textAlign: "center" }}>
                  <CheckCircleIcon sx={{ fontSize: 40, color: "#10b981", mb: 1 }} />
                  <Typography sx={{ fontSize: "0.875rem", fontWeight: 600, color: "#111827" }}>
                    No Absentees Today!
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                    All {stats.totalMarkedToday} marked student(s) are present/on leave
                  </Typography>
                </Box>
              )}
            </Box>
          </ActivityCard>
        )}

        {/* Class Overview (real DB data) */}
        <ActivityCard>
          <Box
            sx={{
              p: 2,
              borderBottom: "1px solid #f3f4f6",
              background: "linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <IconWrapper bgcolor="#6366f1">
                <ClassIcon sx={{ color: "#fff", fontSize: 18 }} />
              </IconWrapper>
              <Box>
                <Typography sx={{ fontSize: "0.9rem", fontWeight: 700, color: "#111827" }}>
                  Class Overview
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                  Session {academicYear || "-"}
                </Typography>
              </Box>
            </Box>
          </Box>
          <Box sx={{ maxHeight: 320, overflowY: "auto" }}>
            {stats.classBreakdown?.length > 0 ? (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600, fontSize: "0.75rem" }}>Class</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem" }}>Sec.</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem" }}>Students</TableCell>
                    {access.attendance && (
                      <TableCell align="right" sx={{ fontWeight: 600, fontSize: "0.75rem" }}>Present</TableCell>
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.classBreakdown.map((cls) => (
                    <TableRow key={cls._id}>
                      <TableCell sx={{ fontWeight: 600 }}>Class {cls.name}</TableCell>
                      <TableCell align="right">{cls.sectionCount}</TableCell>
                      <TableCell align="right">{cls.studentCount}</TableCell>
                      {access.attendance && (
                        <TableCell align="right">
                          {cls.markedToday > 0 ? `${cls.presentToday}/${cls.markedToday}` : "—"}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Box sx={{ p: 4, textAlign: "center" }}>
                <ClassIcon sx={{ fontSize: 38, color: "#d1d5db", mb: 1 }} />
                <Typography sx={{ fontSize: "0.875rem", color: "#6b7280" }}>
                  No classes found for {academicYear || "this session"}
                </Typography>
              </Box>
            )}
          </Box>
        </ActivityCard>

        {/* My Tasks (real Todo backend) */}
        <ActivityCard>
          <Box
            sx={{
              p: 2,
              borderBottom: "1px solid #f3f4f6",
              background: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <IconWrapper bgcolor="#f59e0b">
                <PlaylistAddCheckIcon sx={{ color: "#fff", fontSize: 18 }} />
              </IconWrapper>
              <Box>
                <Typography sx={{ fontSize: "0.9rem", fontWeight: 700, color: "#111827" }}>
                  My Pending Tasks
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                  {stats.pendingTasks?.length || 0} open reminder(s)
                </Typography>
              </Box>
            </Box>
          </Box>
          <Box component="form" onSubmit={handleAddTask} sx={{ display: "flex", gap: 1, p: 1.5, borderBottom: "1px solid #f3f4f6" }}>
            <TextField
              size="small"
              fullWidth
              placeholder="Add a quick reminder..."
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <IconButton
              type="submit"
              disabled={!newTask.trim() || taskBusy}
              sx={{ bgcolor: "#6366f1", color: "#fff", borderRadius: "8px", "&:hover": { bgcolor: "#4f46e5" } }}
            >
              <AddIcon fontSize="small" />
            </IconButton>
          </Box>
          <Box sx={{ maxHeight: 245, overflowY: "auto" }}>
            {stats.pendingTasks?.length > 0 ? (
              stats.pendingTasks.map((task) => (
                <Box
                  key={task._id}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    px: 1,
                    py: 0.75,
                    borderBottom: "1px solid #f3f4f6",
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
                    <Checkbox size="small" checked={false} onChange={() => handleCompleteTask(task)} />
                    <Typography variant="body2" noWrap sx={{ color: "#374151" }}>
                      {task.title}
                    </Typography>
                  </Box>
                  <IconButton size="small" onClick={() => handleDeleteTask(task._id)} title="Delete task">
                    <DeleteOutlineIcon fontSize="small" sx={{ color: "#9ca3af" }} />
                  </IconButton>
                </Box>
              ))
            ) : (
              <Box sx={{ p: 3, textAlign: "center" }}>
                <Typography sx={{ fontSize: "0.85rem", color: "#6b7280" }}>
                  No pending tasks — add one above!
                </Typography>
              </Box>
            )}
          </Box>
        </ActivityCard>
      </Box>
    </Box>
  );
}
