import React, { useState } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import InputAdornment from "@mui/material/InputAdornment";
import { styled } from "@mui/material/styles";
import { FiBook, FiCalendar, FiFileText, FiCheck } from "react-icons/fi";
import { toast } from "react-toastify";
import classService from "../../services/classService";

const inputStyles = {
    "& .MuiOutlinedInput-root": {
        bgcolor: "#ffffff",
        color: "#374151",
        borderRadius: "10px",
        "& fieldset": { borderColor: "rgba(0, 0, 0, 0.1)" },
        "&:hover fieldset": { borderColor: "#667eea" },
        "&.Mui-focused fieldset": { borderColor: "#667eea" },
    },
    "& .MuiInputLabel-root": { color: "#6b7280" },
    "& .MuiInputAdornment-root": { color: "#9ca3af" },
};

const SectionBox = styled(Box)({
    backgroundColor: "#f9fafb",
    borderRadius: "12px",
    padding: "20px",
    marginBottom: "16px",
    border: "1px solid #e5e7eb",
});

const SectionTitle = styled(Typography)({
    color: "#374151",
    fontWeight: 600,
    fontSize: "0.95rem",
    marginBottom: "16px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
});

import { getAcademicYearOptions } from "../../utils/academicYear";
const ACADEMIC_YEARS = getAcademicYearOptions();

const AddClassModal = ({ open, onClose, onSuccess, editData }) => {
    const isEditMode = !!editData;
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        academicYear: "",
        notes: "",
    });
    const [errors, setErrors] = useState({});

    React.useEffect(() => {
        if (open && editData) {
            setFormData({
                name: editData.name || "",
                academicYear: editData.academicYear || "",
                notes: editData.notes || "",
            });
        } else if (open) {
            setFormData({ name: "", academicYear: "", notes: "" });
        }
    }, [open, editData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors(prev => ({ ...prev, [name]: "" }));
    };

    const validate = () => {
        const newErrors = {};
        if (!formData.name.trim()) newErrors.name = "Class name is required";
        if (!formData.academicYear.trim()) {
            newErrors.academicYear = "Academic year is required";
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;

        setLoading(true);
        try {
            if (isEditMode) {
                await classService.updateClass(editData._id, formData);
                toast.success("Class updated successfully");
            } else {
                await classService.createClass(formData);
                toast.success("Class created successfully");
            }
            setFormData({ name: "", academicYear: "", notes: "" });
            if (onSuccess) onSuccess();
            onClose();
        } catch (error) {
            console.error(isEditMode ? "Error updating class:" : "Error creating class:", error);
            toast.error(error.response?.data?.message || `Failed to ${isEditMode ? "update" : "create"} class`);
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setFormData({ name: "", academicYear: "", notes: "" });
        setErrors({});
        onClose();
    };

    return (
        <CommonModal
            open={open}
            onClose={handleClose}
            title={isEditMode ? "Edit Class" : "Add New Class"}
            maxWidth="sm"
            actions={
                <Box sx={{ display: "flex", gap: 1.5, width: "100%", justifyContent: "flex-end" }}>
                    <Button
                        variant="outlined"
                        onClick={handleClose}
                        disabled={loading}
                        sx={{
                            color: "#374151",
                            borderColor: "#d1d5db",
                            textTransform: "none",
                            px: 3,
                            borderRadius: "10px",
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        disabled={loading}
                        sx={{
                            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                            textTransform: "none",
                            px: 3,
                            borderRadius: "10px",
                            fontWeight: 600,
                        }}
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <FiCheck size={16} />}
                    >
                        {loading ? (isEditMode ? "Updating..." : "Creating...") : (isEditMode ? "Update Class" : "Create Class")}
                    </Button>
                </Box>
            }
        >
            <Box sx={{ mt: 2 }}>
                <SectionBox>
                    <SectionTitle>
                        <FiBook size={18} /> Class Details
                    </SectionTitle>
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                label="Class Name *"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                error={!!errors.name}
                                helperText={errors.name}
                                placeholder="e.g. Class 10"
                                sx={inputStyles}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <FiBook size={16} />
                                        </InputAdornment>
                                    ),
                                }}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                select
                                label="Academic Year *"
                                name="academicYear"
                                value={formData.academicYear}
                                onChange={handleChange}
                                error={!!errors.academicYear}
                                helperText={errors.academicYear}
                                sx={{ ...inputStyles, width: '100%', minWidth: 200 }}
                            >
                                <MenuItem value=""><em>Select Year</em></MenuItem>
                                {(formData.academicYear && !ACADEMIC_YEARS.includes(formData.academicYear)
                                    ? [formData.academicYear, ...ACADEMIC_YEARS]
                                    : ACADEMIC_YEARS
                                ).map(year => (
                                    <MenuItem key={year} value={year}>{year}</MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                label="Notes"
                                name="notes"
                                value={formData.notes}
                                onChange={handleChange}
                                placeholder="Optional notes about this class"
                                multiline
                                rows={2}
                                sx={inputStyles}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start" sx={{ alignSelf: "flex-start", mt: 1 }}>
                                            <FiFileText size={16} />
                                        </InputAdornment>
                                    ),
                                }}
                            />
                        </Grid>
                    </Grid>
                </SectionBox>
            </Box>
        </CommonModal>
    );
};

export default AddClassModal;
