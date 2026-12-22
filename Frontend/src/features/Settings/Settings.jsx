import React, { useCallback, useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CircularProgress from "@mui/material/CircularProgress";
import { toast } from "react-toastify";
import usePermissions from "../../hooks/usePermissions";
import PermissionGate from "../../components/PermissionGate";
import accountService from "../../services/accountServics";
import academicYearService from "../../services/academicYearService";
import authService from "../../services/authService";
import NepaliDateField from "../../commonComponents/NepaliDateField";
import FileUploadField from "../../commonComponents/FileUploadField";
import fileService from "../../services/fileService";
import { formatDate } from "../Fees/feeConstants";

const BOARDS = ["NEB", "CBSE", "ICSE", "STATE", "IB", "OTHER"];

const SchoolProfileTab = () => {
  const { user, isSuperAdmin } = usePermissions();
  const canEdit = isSuperAdmin || user?.role === "Admin" || (user?.permissions || []).includes("ACCOUNT_UPDATE");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    registrationNumber: "",
    board: "NEB",
    phone: "",
    alternatePhone: "",
    email: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
    country: "Nepal",
    logoUrl: "",
  });
  const [hasAccount, setHasAccount] = useState(true);
  const [logoAsset, setLogoAsset] = useState(null);
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [res, statusRes, filesRes] = await Promise.all([
          accountService.getMyAccount(),
          fileService.getStatus().catch(() => ({ data: { configured: false } })),
          fileService.listFiles({ category: "school_logo" }).catch(() => ({ data: { files: [] } })),
        ]);
        setStorageReady(Boolean(statusRes.data?.configured));
        setLogoAsset(filesRes.data?.files?.[0] || null);
        const acc = res.data?.account;
        if (!acc) {
          setHasAccount(false);
          return;
        }
        setForm({
          name: acc.name || "",
          registrationNumber: acc.registrationNumber || "",
          board: acc.board || "NEB",
          phone: acc.contact?.phone || "",
          alternatePhone: acc.contact?.alternatePhone || "",
          email: acc.contact?.email || "",
          line1: acc.address?.line1 || "",
          line2: acc.address?.line2 || "",
          city: acc.address?.city || "",
          state: acc.address?.state || "",
          pincode: acc.address?.pincode || "",
          country: acc.address?.country || "Nepal",
          logoUrl: acc.branding?.logoUrl || "",
        });
      } catch (error) {
        toast.error(error.response?.data?.message || "Failed to load school profile");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("School name is required");
      return;
    }
    setSaving(true);
    try {
      await accountService.updateMyAccount({
        name: form.name.trim(),
        registrationNumber: form.registrationNumber.trim(),
        board: form.board,
        contact: {
          email: form.email.trim(),
          phone: form.phone.trim(),
          alternatePhone: form.alternatePhone.trim(),
        },
        address: {
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          country: form.country || "Nepal",
        },
        branding: { logoUrl: form.logoUrl.trim() },
      });
      toast.success("School profile updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update school profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ py: 6, textAlign: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!hasAccount) {
    return (
      <Paper sx={{ p: 3, borderRadius: 3, border: "1px solid #e5e7eb", boxShadow: "none" }}>
        <Typography variant="body2" sx={{ color: "#6b7280" }}>
          SuperAdmin accounts are not tied to a single school. Manage individual schools from the Users &gt; Accounts screen.
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper
      component="form"
      onSubmit={handleSave}
      sx={{ p: 3, borderRadius: 3, border: "1px solid #e5e7eb", boxShadow: "none", maxWidth: 820 }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
        School Profile
      </Typography>
      <Typography variant="body2" sx={{ color: "#6b7280", mb: 3 }}>
        Details printed on fee receipts and student statements (Timezone: Asia/Kathmandu, Currency: NPR / Rs.).
      </Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="School Name *"
            value={form.name}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            fullWidth
            label="Registration / PAN No."
            value={form.registrationNumber}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            fullWidth
            select
            label="Board"
            value={form.board}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, board: e.target.value })}
          >
            {BOARDS.map((b) => (
              <MenuItem key={b} value={b}>{b}</MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="Phone"
            value={form.phone}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="Alternate Phone"
            value={form.alternatePhone}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            type="email"
            label="Email"
            value={form.email}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Address Line 1 (Tole / Street)"
            value={form.line1}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, line1: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Ward / Municipality"
            value={form.line2}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, line2: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="City / District"
            value={form.city}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="Province"
            value={form.state}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth
            label="Country"
            value={form.country}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
            School Logo (stored privately in Neon Object Storage — JPG, PNG, WebP, max 2 MB)
          </Typography>
          <FileUploadField
            category="school_logo"
            entityType="Account"
            accept="image"
            buttonLabel={logoAsset ? "Replace Logo" : "Upload Logo"}
            currentFile={logoAsset}
            disabled={!canEdit || !storageReady}
            onUploaded={(file) => {
              setLogoAsset(file);
              setForm((prev) => ({ ...prev, logoUrl: "" }));
            }}
            onDeleted={() => setLogoAsset(null)}
          />
          {!storageReady && (
            <Typography variant="caption" sx={{ color: "#b45309", display: "block", mt: 0.75 }}>
              Add your Neon S3 keys to Backend/.env and restart the backend to enable file uploads.
            </Typography>
          )}
        </Grid>
        <Grid size={{ xs: 12 }}>
          <TextField
            fullWidth
            label="Or External Logo URL (Optional)"
            value={form.logoUrl}
            disabled={!canEdit}
            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
          />
        </Grid>
      </Grid>

      {canEdit && (
        <Box sx={{ mt: 3, display: "flex", justifyContent: "flex-end" }}>
          <Button
            type="submit"
            variant="contained"
            disabled={saving}
            sx={{
              background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
              textTransform: "none",
              borderRadius: "10px",
              px: 4,
            }}
          >
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </Box>
      )}
    </Paper>
  );
};

const AcademicYearsTab = () => {
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    startDate: "",
    endDate: "",
    isCurrent: true,
  });

  const loadYears = useCallback(async () => {
    setLoading(true);
    try {
      const res = await academicYearService.getAcademicYears();
      setYears(res.data?.academicYears || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load academic years");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadYears();
  }, [loadYears]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.startDate || !form.endDate) {
      toast.error("Name, start date, and end date are required");
      return;
    }
    setCreating(true);
    try {
      await academicYearService.createAcademicYear({
        ...form,
        name: form.name.trim(),
      });
      toast.success("Academic year created");
      setForm({ name: "", startDate: "", endDate: "", isCurrent: false });
      loadYears();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create academic year");
    } finally {
      setCreating(false);
    }
  };

  const handleCloseYear = async (id) => {
    try {
      await academicYearService.closeAcademicYear(id);
      toast.success("Academic year closed");
      loadYears();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to close academic year");
    }
  };

  return (
    <Grid container spacing={2}>
      <PermissionGate permission="ACADEMIC_YEAR_CREATE">
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper
            component="form"
            onSubmit={handleCreate}
            sx={{ p: 2.5, borderRadius: 3, border: "1px solid #e5e7eb", boxShadow: "none" }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
              Add Academic Year
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextField
                fullWidth
                size="small"
                label="Name (e.g. 2083) *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <NepaliDateField
                fullWidth
                required
                size="small"
                label="Start Date (BS)"
                value={form.startDate}
                onChange={(val) => setForm({ ...form, startDate: val })}
              />
              <NepaliDateField
                fullWidth
                required
                size="small"
                label="End Date (BS)"
                value={form.endDate}
                onChange={(val) => setForm({ ...form, endDate: val })}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={form.isCurrent}
                    onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })}
                  />
                }
                label="Set as current year"
              />
              <Button
                type="submit"
                variant="contained"
                disabled={creating}
                sx={{
                  background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
                  textTransform: "none",
                  borderRadius: "10px",
                }}
              >
                {creating ? "Creating..." : "Create Year"}
              </Button>
            </Box>
          </Paper>
        </Grid>
      </PermissionGate>

      <Grid size={{ xs: 12, md: 8 }}>
        <Paper sx={{ p: 2.5, borderRadius: 3, border: "1px solid #e5e7eb", boxShadow: "none" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
            Academic Years
          </Typography>
          {loading ? (
            <Box sx={{ py: 4, textAlign: "center" }}><CircularProgress size={28} /></Box>
          ) : years.length === 0 ? (
            <Typography variant="body2" sx={{ color: "#9ca3af", py: 3, textAlign: "center" }}>
              No academic years configured yet.
            </Typography>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Year</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Start</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>End</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {years.map((y) => (
                  <TableRow key={y._id}>
                    <TableCell sx={{ fontWeight: 600 }}>{y.name}</TableCell>
                    <TableCell>{formatDate(y.startDate)}</TableCell>
                    <TableCell>{formatDate(y.endDate)}</TableCell>
                    <TableCell>
                      <Box sx={{ display: "flex", gap: 0.5 }}>
                        <Chip
                          size="small"
                          label={y.status === "closed" ? "Closed" : "Active"}
                          sx={{
                            bgcolor: y.status === "closed" ? "#fee2e2" : "#dcfce7",
                            color: y.status === "closed" ? "#b91c1c" : "#15803d",
                            fontWeight: 600,
                          }}
                        />
                        {y.isCurrent && (
                          <Chip
                            size="small"
                            label="Current"
                            sx={{ bgcolor: "#e0e7ff", color: "#4338ca", fontWeight: 600 }}
                          />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell align="right">
                      {y.status !== "closed" && (
                        <PermissionGate permission="ACADEMIC_YEAR_CLOSE">
                          <Button
                            size="small"
                            color="error"
                            onClick={() => handleCloseYear(y._id)}
                            sx={{ textTransform: "none" }}
                          >
                            Close Year
                          </Button>
                        </PermissionGate>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Paper>
      </Grid>
    </Grid>
  );
};

const ChangePasswordTab = () => {
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.currentPassword || !form.newPassword) {
      toast.error("All fields are required");
      return;
    }
    if (form.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSaving(true);
    try {
      const res = await authService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.success(res.data?.message || "Password changed successfully");
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to change password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper
      component="form"
      onSubmit={handleSubmit}
      sx={{ p: 3, borderRadius: 3, border: "1px solid #e5e7eb", boxShadow: "none", maxWidth: 460 }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
        Change Password
      </Typography>
      <Typography variant="body2" sx={{ color: "#6b7280", mb: 2.5 }}>
        Use a strong password (minimum 6 characters).
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <TextField
          fullWidth
          type="password"
          label="Current Password *"
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        />
        <TextField
          fullWidth
          type="password"
          label="New Password *"
          value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
        />
        <TextField
          fullWidth
          type="password"
          label="Confirm New Password *"
          value={form.confirmPassword}
          onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={saving}
          sx={{
            background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
            textTransform: "none",
            borderRadius: "10px",
            py: 1.2,
          }}
        >
          {saving ? "Updating..." : "Update Password"}
        </Button>
      </Box>
    </Paper>
  );
};

const SETTINGS_TABS = [
  { key: "profile", label: "School Profile" },
  { key: "years", label: "Academic Years", permission: "ACADEMIC_YEAR_VIEW" },
  { key: "password", label: "Change Password" },
];

export default function Settings() {
  const { filter } = usePermissions();
  const visibleTabs = useMemo(() => filter(SETTINGS_TABS), [filter]);
  const [activeTab, setActiveTab] = useState(0);

  const safeIndex = activeTab < visibleTabs.length ? activeTab : 0;
  const currentKey = visibleTabs[safeIndex]?.key;

  return (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      <Typography variant="h5" sx={{ fontWeight: 700, color: "#1f2937", mb: 2 }}>
        Settings
      </Typography>
      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 3 }}>
        <Tabs value={safeIndex} onChange={(_, v) => setActiveTab(v)}>
          {visibleTabs.map((t) => (
            <Tab key={t.key} label={t.label} sx={{ textTransform: "none", fontWeight: 600 }} />
          ))}
        </Tabs>
      </Box>

      {currentKey === "profile" && <SchoolProfileTab />}
      {currentKey === "years" && <AcademicYearsTab />}
      {currentKey === "password" && <ChangePasswordTab />}
    </Box>
  );
}

