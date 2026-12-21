import React, { useEffect, useState } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { FiAlertTriangle, FiSlash } from "react-icons/fi";
import { toast } from "react-toastify";
import feeService from "../../services/feeService";
import { formatMoney } from "./feeConstants";

const MIN_REASON = 5;

/**
 * Cancels (reverses) a receipt. Nothing is deleted: the receipt is marked cancelled and
 * the fees it covered become payable again.
 */
const CancelReceiptModal = ({ open, onClose, receipt, onCancelled }) => {
    const [reason, setReason] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) setReason("");
    }, [open]);

    const trimmed = reason.trim();
    const valid = trimmed.length >= MIN_REASON;

    const handleConfirm = async () => {
        if (!valid || loading || !receipt) return;
        setLoading(true);
        try {
            const res = await feeService.cancelReceipt(receipt._id, trimmed);
            toast.success(res.data?.message || "Receipt cancelled");
            onCancelled?.();
            onClose();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to cancel receipt");
        } finally {
            setLoading(false);
        }
    };

    return (
        <CommonModal
            open={open}
            onClose={loading ? () => {} : onClose}
            title="Cancel Receipt"
            variant="danger"
            maxWidth="xs"
            actions={
                <Box sx={{ display: "flex", gap: 1.5, justifyContent: "flex-end", width: "100%" }}>
                    <Button variant="outlined" onClick={onClose} disabled={loading} sx={{ borderRadius: "10px", textTransform: "none" }}>
                        Keep Receipt
                    </Button>
                    <Button
                        id="confirm-cancel-receipt"
                        variant="contained"
                        onClick={handleConfirm}
                        disabled={!valid || loading}
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <FiSlash />}
                        sx={{
                            background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                            borderRadius: "10px",
                            textTransform: "none",
                        }}
                    >
                        {loading ? "Cancelling..." : "Cancel Receipt"}
                    </Button>
                </Box>
            }
        >
            <Box sx={{ p: 0.5 }}>
                <Box
                    sx={{
                        display: "flex", gap: 1.5, p: 1.5, mb: 2, borderRadius: "10px",
                        bgcolor: "#fef2f2", border: "1px solid #fecaca",
                    }}
                >
                    <FiAlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
                    <Typography variant="body2" sx={{ color: "#7f1d1d" }}>
                        Receipt <b>{receipt?.receiptNo}</b> of <b>{formatMoney(receipt?.totalAmount)}</b> will be marked
                        as cancelled and the fees it covered will become <b>unpaid again</b>. The receipt number is
                        never reused and the record stays for audit.
                    </Typography>
                </Box>
                <TextField
                    id="cancel-receipt-reason"
                    fullWidth
                    multiline
                    minRows={3}
                    autoFocus
                    label="Reason for cancellation *"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    error={reason.length > 0 && !valid}
                    helperText={
                        reason.length > 0 && !valid
                            ? `Please enter at least ${MIN_REASON} characters`
                            : "e.g. Wrong amount entered / Cheque bounced"
                    }
                    sx={{ "& .MuiOutlinedInput-root": { borderRadius: "10px" } }}
                />
            </Box>
        </CommonModal>
    );
};

export default CancelReceiptModal;
