import React, { useEffect, useState } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { FiCheck } from "react-icons/fi";
import { toast } from "react-toastify";
import feeService from "../../services/feeService";
import { PAYMENT_MODES, formatMoney, newIdempotencyKey } from "./feeConstants";

const inputStyles = {
    "& .MuiOutlinedInput-root": {
        bgcolor: "#ffffff",
        borderRadius: "10px",
    },
};

const EMPTY_FORM = {
    paymentMode: "cash",
    referenceNo: "",
    payerName: "",
    remarks: "",
};

const CollectPaymentModal = ({ open, onClose, onSuccess, selectedFees }) => {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [idempotencyKey, setIdempotencyKey] = useState("");

    useEffect(() => {
        if (open) {
            setIdempotencyKey(newIdempotencyKey());
            setFormData(EMPTY_FORM);
        }
    }, [open]);

    const selectedMode = PAYMENT_MODES.find((m) => m.value === formData.paymentMode);
    const needsRef = Boolean(selectedMode?.needsRef);

    const totalDue = selectedFees.reduce((sum, f) => {
        return sum + ((f.amount || 0) - (f.paidAmount || 0));
    }, 0);

    const handleChange = (e) => {
        setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async () => {
        if (loading) return;
        if (needsRef && !formData.referenceNo.trim()) {
            toast.error(`${selectedMode?.refLabel || "Reference number"} is required`);
            return;
        }

        setLoading(true);
        try {
            const payments = selectedFees.map((f) => ({
                feeAssignmentId: f._id,
                amountPaid: Math.round(((f.amount || 0) - (f.paidAmount || 0)) * 100) / 100,
            }));

            const res = await feeService.bulkPay({
                payments,
                paymentMode: formData.paymentMode,
                referenceNo: formData.referenceNo.trim() || undefined,
                payerName: formData.payerName.trim() || undefined,
                remarks: formData.remarks.trim() || undefined,
                idempotencyKey: idempotencyKey || undefined,
            });

            const receipt = res.data?.receipt;
            toast.success(`Payment collected. Receipt ${res.data?.receiptNo || ""}`);
            onSuccess?.(receipt?._id || null);
            onClose();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to process payment");
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (loading) return;
        setFormData(EMPTY_FORM);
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
                    <Button variant="outlined" onClick={handleClose} disabled={loading} sx={{ borderRadius: "10px" }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        disabled={loading || selectedFees.length === 0}
                        sx={{ background: "linear-gradient(135deg, #10b981 0%, #059669 100%)", borderRadius: "10px" }}
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <FiCheck />}
                    >
                        {loading ? "Processing..." : `Pay ${formatMoney(totalDue)}`}
                    </Button>
                </Box>
            }
        >
            <Box sx={{ p: 1 }}>
                <Box
                    sx={{
                        mb: 3,
                        textAlign: "center",
                        bgcolor: "#10b98110",
                        py: 2,
                        borderRadius: "12px",
                        border: "1px solid #10b98130",
                    }}
                >
                    <Typography variant="body2" sx={{ color: "#059669", mb: 0.5 }}>
                        Consolidated Total
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, color: "#10b981" }}>
                        {formatMoney(totalDue)}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#6b7280" }}>
                        For {selectedFees.length} fee(s)
                    </Typography>
                </Box>

                <Grid container spacing={2}>
                    <Grid size={{ xs: 12 }}>
                        <TextField
                            fullWidth
                            select
                            label="Payment Mode *"
                            name="paymentMode"
                            value={formData.paymentMode}
                            onChange={handleChange}
                            sx={inputStyles}
                        >
                            {PAYMENT_MODES.map((m) => (
                                <MenuItem key={m.value} value={m.value}>
                                    {m.label}
                                </MenuItem>
                            ))}
                        </TextField>
                    </Grid>

                    {needsRef && (
                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                required
                                label={`${selectedMode?.refLabel || "Reference Number"} *`}
                                name="referenceNo"
                                value={formData.referenceNo}
                                onChange={handleChange}
                                sx={inputStyles}
                            />
                        </Grid>
                    )}

                    <Grid size={{ xs: 12 }}>
                        <TextField
                            fullWidth
                            label="Received From (Optional)"
                            name="payerName"
                            value={formData.payerName}
                            onChange={handleChange}
                            placeholder="Guardian or payer name"
                            sx={inputStyles}
                        />
                    </Grid>

                    <Grid size={{ xs: 12 }}>
                        <TextField
                            fullWidth
                            label="Remarks (Optional)"
                            name="remarks"
                            value={formData.remarks}
                            onChange={handleChange}
                            multiline
                            rows={2}
                            sx={inputStyles}
                        />
                    </Grid>

                    <Grid size={{ xs: 12 }}>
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
