import React, { useState } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { FiCheck, FiDollarSign } from "react-icons/fi";
import { toast } from "react-toastify";
import feeService from "../../services/feeService";

const inputStyles = {
    "& .MuiOutlinedInput-root": {
        bgcolor: "#ffffff",
        borderRadius: "10px",
    },
};

const CollectPaymentModal = ({ open, onClose, onSuccess, selectedFees }) => {
    const [loading, setLoading] = useState(false);
    
    const [formData, setFormData] = useState({
        paymentMode: "cash",
    });

    const totalDue = selectedFees.reduce((sum, f) => {
        return sum + ((f.amount || 0) - (f.paidAmount || 0));
    }, 0);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async () => {
        if (loading) return; // guard against double-click / double-submit
        setLoading(true);
        try {
            const payments = selectedFees.map(f => ({
                feeAssignmentId: f._id,
                amountPaid: Math.round(((f.amount || 0) - (f.paidAmount || 0)) * 100) / 100
            }));

            const res = await feeService.bulkPay({
                payments,
                paymentMode: formData.paymentMode,
            });
            
            toast.success(`Payment collected. Receipt ${res.data?.receiptNo || ""}`);
            onSuccess();
            onClose();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to process payment");
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setFormData({ paymentMode: "cash" });
        onClose();
    };

    return (
        <CommonModal
            open={open}
            onClose={handleClose}
            title="Collect Fee Payment"
            maxWidth="xs"
            actions={
                <Box sx={{ display: "flex", gap: 1.5, justifyContent: "flex-end", width: "100%" }}>
                    <Button variant="outlined" onClick={handleClose} disabled={loading} sx={{ borderRadius: "10px" }}>Cancel</Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        disabled={loading}
                        sx={{ background: "linear-gradient(135deg, #10b981 0%, #059669 100%)", borderRadius: "10px" }}
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <FiCheck />}
                    >
                        {loading ? "Processing..." : `Pay ₹${totalDue.toLocaleString()}`}
                    </Button>
                </Box>
            }
        >
            <Box sx={{ p: 1 }}>
                <Box sx={{ mb: 3, textAlign: "center", bgcolor: "#10b98110", py: 2, borderRadius: "12px", border: "1px solid #10b98130" }}>
                    <Typography variant="body2" sx={{ color: "#059669", mb: 0.5 }}>Consolidated Total</Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, color: "#10b981" }}>₹{totalDue.toLocaleString()}</Typography>
                    <Typography variant="caption" sx={{ color: "#6b7280" }}>For {selectedFees.length} fee(s)</Typography>
                </Box>

                <Grid container spacing={2}>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            select
                            label="Payment Mode *"
                            name="paymentMode"
                            value={formData.paymentMode}
                            onChange={handleChange}
                            sx={inputStyles}
                        >
                            <MenuItem value="cash">Cash</MenuItem>
                            <MenuItem value="upi">UPI</MenuItem>
                            <MenuItem value="card">Card / POS</MenuItem>
                            <MenuItem value="bank">Bank Transfer</MenuItem>
                        </TextField>
                    </Grid>
                    <Grid item xs={12}>
                        <Typography variant="caption" sx={{ color: "#6b7280" }}>
                            A sequential receipt number is generated automatically on payment.
                        </Typography>
                    </Grid>
                </Grid>
            </Box>
        </CommonModal>
    );
};

export default CollectPaymentModal;
