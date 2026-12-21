import React, { useState, useEffect } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Grid from "@mui/material/Grid";
import CircularProgress from "@mui/material/CircularProgress";
import { FiCheck } from "react-icons/fi";
import { toast } from "react-toastify";
import feeService from "../../services/feeService";
import NepaliDateField from "../../commonComponents/NepaliDateField";

const inputStyles = {
    "& .MuiOutlinedInput-root": {
        bgcolor: "#ffffff",
        borderRadius: "10px",
    },
};

const months = [
    "Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
    "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"
];

const BulkFeeAssignmentModal = ({ open, onClose, onSuccess, classes, sections, filters }) => {
    const [loading, setLoading] = useState(false);
    const [feeStructures, setFeeStructures] = useState([]);
    
    const [formData, setFormData] = useState({
        feeStructureId: "",
        dueDate: "",
        feeMonth: "",
        remarks: "",
    });

    useEffect(() => {
        if (open && filters.academicYear) {
            fetchFeeStructures();
        }
    }, [open, filters.academicYear, filters.classId]);

    const fetchFeeStructures = async () => {
        try {
            const res = await feeService.getFeeStructures({ 
                academicYear: filters.academicYear,
                classId: filters.classId || undefined 
            });
            setFeeStructures(res.data.feeStructures || []);
        } catch (error) {
            console.error("Error fetching fees:", error);
        }
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async () => {
        if (!formData.feeStructureId || !formData.dueDate) {
            toast.error("Please select a fee structure and due date");
            return;
        }

        const selectedFee = feeStructures.find(f => f._id === formData.feeStructureId);
        if (selectedFee?.frequency === "Monthly" && !formData.feeMonth) {
            toast.error("Please select a month for Monthly fees");
            return;
        }

        setLoading(true);
        try {
            await feeService.bulkAssignFees({
                classId: filters.classId,
                sectionId: filters.sectionId,
                academicYear: filters.academicYear,
                ...formData
            });
            toast.success("Bulk assignment successful");
            onSuccess();
            handleClose();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to bulk assign fees");
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setFormData({ feeStructureId: "", dueDate: "", feeMonth: "", remarks: "" });
        onClose();
    };

    return (
        <CommonModal
            open={open}
            onClose={handleClose}
            title="Bulk Assign Fees to Class"
            maxWidth="sm"
            actions={
                <Box sx={{ display: "flex", gap: 1.5, justifyContent: "flex-end", width: "100%" }}>
                    <Button variant="outlined" onClick={handleClose} disabled={loading} sx={{ borderRadius: "10px" }}>Cancel</Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        disabled={loading}
                        sx={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", borderRadius: "10px" }}
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <FiCheck />}
                    >
                        {loading ? "Assigning..." : "Bulk Assign"}
                    </Button>
                </Box>
            }
        >
            <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid size={{ xs: 12 }}>
                    <TextField
                        fullWidth
                        select
                        label="Select Fee Structure *"
                        name="feeStructureId"
                        value={formData.feeStructureId}
                        onChange={handleChange}
                        sx={inputStyles}
                    >
                        {feeStructures.map(fee => (
                            <MenuItem key={fee._id} value={fee._id}>
                                {fee.name} - Rs. {fee.amount?.toLocaleString("en-IN")} ({fee.frequency}) {fee.classId ? "" : "[Global]"}
                            </MenuItem>
                        ))}
                    </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <NepaliDateField
                        fullWidth
                        required
                        size="medium"
                        label="Due Date (BS)"
                        name="dueDate"
                        value={formData.dueDate}
                        onChange={(value) => handleChange({ target: { name: "dueDate", value } })}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                        fullWidth
                        select
                        label="Fee Month (if Monthly)"
                        name="feeMonth"
                        value={formData.feeMonth}
                        onChange={handleChange}
                        sx={inputStyles}
                    >
                        <MenuItem value=""><em>None</em></MenuItem>
                        {months.map(m => (
                            <MenuItem key={m} value={m}>{m}</MenuItem>
                        ))}
                    </TextField>
                </Grid>
                <Grid size={{ xs: 12 }}>
                    <TextField
                        fullWidth
                        label="Remarks (Optional)"
                        name="remarks"
                        value={formData.remarks}
                        onChange={handleChange}
                        sx={inputStyles}
                    />
                </Grid>
            </Grid>
        </CommonModal>
    );
};

export default BulkFeeAssignmentModal;
