import React, { useCallback, useEffect, useState } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import CircularProgress from "@mui/material/CircularProgress";
import { FiPrinter, FiDownload, FiSlash } from "react-icons/fi";
import { toast } from "react-toastify";
import feeService from "../../services/feeService";
import { downloadReceiptPdf, printReceiptPdf, amountInWords } from "../../utils/feePrint";
import { formatMoney, formatDateTime, modeLabel } from "./feeConstants";
import CancelReceiptModal from "./CancelReceiptModal";
import PermissionGate from "../../components/PermissionGate";

const Field = ({ label, value }) => (
    <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" sx={{ color: "#6b7280", display: "block" }}>{label}</Typography>
        <Typography variant="body2" sx={{ fontWeight: 600, color: "#1f2937", wordBreak: "break-word" }}>
            {value || "-"}
        </Typography>
    </Box>
);

/**
 * Shows a single receipt. Pass `receiptId`; the receipt and school header are fetched so the
 * on-screen view, the printout and the PDF always show the saved (immutable) snapshot.
 */
const ReceiptViewModal = ({ open, onClose, receiptId, onChanged, allowCancel = true }) => {
    const [loading, setLoading] = useState(false);
    const [receipt, setReceipt] = useState(null);
    const [school, setSchool] = useState(null);
    const [cancelOpen, setCancelOpen] = useState(false);

    const load = useCallback(async () => {
        if (!receiptId) return;
        setLoading(true);
        try {
            const res = await feeService.getReceipt(receiptId);
            setReceipt(res.data.receipt);
            setSchool(res.data.school);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load receipt");
            onClose();
        } finally {
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [receiptId]);

    useEffect(() => {
        if (open && receiptId) load();
        if (!open) setReceipt(null);
    }, [open, receiptId, load]);

    const cancelled = receipt?.status === "cancelled";

    const safe = (fn) => () => {
        try {
            fn();
        } catch (e) {
            console.error(e);
            toast.error("Could not generate the receipt PDF");
        }
    };

    return (
        <>
            <CommonModal
                open={open}
                onClose={onClose}
                title={receipt ? `Receipt ${receipt.receiptNo}` : "Receipt"}
                maxWidth="sm"
                actions={
                    <Box sx={{ display: "flex", gap: 1, width: "100%", justifyContent: "space-between", flexWrap: "wrap" }}>
                        <Box>
                            {allowCancel && receipt && !cancelled && (
                                <PermissionGate anyPermissions={["FEE_RECEIPT_CANCEL", "FEE_ASSIGN_DELETE"]}>
                                    <Button
                                        id="open-cancel-receipt"
                                        onClick={() => setCancelOpen(true)}
                                        startIcon={<FiSlash />}
                                        sx={{ color: "#dc2626", textTransform: "none", borderRadius: "10px" }}
                                    >
                                        Cancel Receipt
                                    </Button>
                                </PermissionGate>
                            )}
                        </Box>
                        <Box sx={{ display: "flex", gap: 1 }}>
                            <Button
                                id="download-receipt-pdf"
                                variant="outlined"
                                disabled={!receipt}
                                onClick={safe(() => downloadReceiptPdf(receipt, school))}
                                startIcon={<FiDownload />}
                                sx={{ textTransform: "none", borderRadius: "10px" }}
                            >
                                PDF
                            </Button>
                            <Button
                                id="print-receipt"
                                variant="contained"
                                disabled={!receipt}
                                onClick={safe(() => printReceiptPdf(receipt, school))}
                                startIcon={<FiPrinter />}
                                sx={{
                                    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                    textTransform: "none",
                                    borderRadius: "10px",
                                }}
                            >
                                Print
                            </Button>
                        </Box>
                    </Box>
                }
            >
                {loading || !receipt ? (
                    <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                        <CircularProgress sx={{ color: "#667eea" }} />
                    </Box>
                ) : (
                    <Box
                        sx={{
                            position: "relative", overflow: "hidden", borderRadius: "14px",
                            border: "1px solid #e5e7eb", bgcolor: "#fff",
                        }}
                    >
                        {cancelled && (
                            <Box
                                sx={{
                                    position: "absolute", inset: 0, display: "flex", alignItems: "center",
                                    justifyContent: "center", pointerEvents: "none", zIndex: 1,
                                }}
                            >
                                <Typography
                                    sx={{
                                        fontSize: { xs: 44, sm: 64 }, fontWeight: 800, letterSpacing: 6,
                                        color: "rgba(220,38,38,0.13)", transform: "rotate(-24deg)", userSelect: "none",
                                    }}
                                >
                                    CANCELLED
                                </Typography>
                            </Box>
                        )}

                        {/* school header */}
                        <Box
                            sx={{
                                px: 3, py: 2, color: "#fff", textAlign: "center",
                                background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                            }}
                        >
                            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                                {school?.name || "School"}
                            </Typography>
                            {(school?.address || school?.phone) && (
                                <Typography variant="caption" sx={{ opacity: 0.9 }}>
                                    {[school.address, school.phone].filter(Boolean).join("  •  ")}
                                </Typography>
                            )}
                            <Typography variant="overline" sx={{ display: "block", letterSpacing: 3, mt: 0.5 }}>
                                Fee Receipt
                            </Typography>
                        </Box>

                        <Box sx={{ p: 3 }}>
                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(2, 1fr)" }, gap: 2 }}>
                                <Field label="Receipt No." value={receipt.receiptNo} />
                                <Field label="Date" value={formatDateTime(receipt.paymentDate)} />
                                <Field label="Student" value={receipt.studentName} />
                                <Field
                                    label="Class / Section / Roll"
                                    value={[
                                        receipt.className,
                                        receipt.sectionName && `(${receipt.sectionName})`,
                                        receipt.rollNumber && `Roll ${receipt.rollNumber}`,
                                    ].filter(Boolean).join(" ")}
                                />
                                <Field label="Guardian" value={receipt.guardianName} />
                                <Field label="Academic Year" value={receipt.academicYear} />
                            </Box>

                            <Box sx={{ mt: 2.5, border: "1px solid #e5e7eb", borderRadius: "10px", overflow: "hidden" }}>
                                <Box sx={{ display: "flex", bgcolor: "#f3f4f9", px: 2, py: 1 }}>
                                    <Typography variant="caption" sx={{ flex: 1, fontWeight: 700, color: "#4338ca" }}>DESCRIPTION</Typography>
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: "#4338ca" }}>AMOUNT</Typography>
                                </Box>
                                {(receipt.lines || []).map((l, i) => (
                                    <Box
                                        key={l.feeAssignmentId || i}
                                        sx={{ display: "flex", px: 2, py: 1, borderTop: "1px solid #f1f5f9" }}
                                    >
                                        <Typography variant="body2" sx={{ flex: 1, color: "#374151" }}>
                                            {l.description}
                                            {l.feeMonth && (
                                                <Typography component="span" variant="caption" sx={{ ml: 1, color: "#6b7280" }}>
                                                    ({l.feeMonth})
                                                </Typography>
                                            )}
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatMoney(l.amount)}</Typography>
                                    </Box>
                                ))}
                                <Box sx={{ display: "flex", px: 2, py: 1.25, bgcolor: "#eef0ff", borderTop: "1px solid #dfe3ff" }}>
                                    <Typography sx={{ flex: 1, fontWeight: 700, color: "#1e1b4b" }}>Total</Typography>
                                    <Typography sx={{ fontWeight: 800, color: "#4f46e5", fontSize: "1.1rem" }}>
                                        {formatMoney(receipt.totalAmount)}
                                    </Typography>
                                </Box>
                            </Box>

                            <Typography variant="caption" sx={{ display: "block", mt: 1, fontStyle: "italic", color: "#4b5563" }}>
                                In words: {amountInWords(receipt.totalAmount)}
                            </Typography>

                            <Divider sx={{ my: 2 }} />

                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" }, gap: 2 }}>
                                <Field label="Payment Mode" value={modeLabel(receipt.paymentMode)} />
                                {receipt.referenceNo && <Field label="Reference No." value={receipt.referenceNo} />}
                                <Field label="Received From" value={receipt.payerName || receipt.guardianName} />
                                <Field label="Collected By" value={receipt.collectedByName} />
                                {receipt.remarks && <Field label="Remarks" value={receipt.remarks} />}
                            </Box>

                            {cancelled && (
                                <Box sx={{ mt: 2.5, p: 1.5, borderRadius: "10px", bgcolor: "#fef2f2", border: "1px solid #fecaca" }}>
                                    <Typography variant="body2" sx={{ color: "#b91c1c", fontWeight: 700 }}>
                                        This receipt was cancelled
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: "#7f1d1d", display: "block" }}>
                                        {formatDateTime(receipt.cancelledAt)}
                                        {receipt.cancelledByName ? ` by ${receipt.cancelledByName}` : ""}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: "#7f1d1d" }}>
                                        Reason: {receipt.cancelReason || "-"}
                                    </Typography>
                                </Box>
                            )}
                        </Box>
                    </Box>
                )}
            </CommonModal>

            <CancelReceiptModal
                open={cancelOpen}
                onClose={() => setCancelOpen(false)}
                receipt={receipt}
                onCancelled={() => {
                    load();
                    onChanged?.();
                }}
            />
        </>
    );
};

export default ReceiptViewModal;
