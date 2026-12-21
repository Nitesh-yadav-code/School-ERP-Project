import React, { useState } from "react";
import CommonModal from "../../commonComponents/CommonModal";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import { styled } from "@mui/material/styles";
import {
    FiUser,
    FiDollarSign,
    FiEdit,
    FiTrash2,
    FiCalendar,
    FiCheck,
    FiX,
    FiPrinter,
} from "react-icons/fi";
import { toast } from "react-toastify";
import feeService from "../../services/feeService";
import NepaliDateField from "../../commonComponents/NepaliDateField";
import ConfirmModal from "../../commonComponents/ConfirmModal";
import CollectPaymentModal from "./CollectPaymentModal";
import ReceiptViewModal from "./ReceiptViewModal";
import { printStatementPdf } from "../../utils/feePrint";
import { formatDate as formatNepalDate } from "./feeConstants";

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

const FeeItemCard = styled(Box)(({ status }) => {
    const getStatusColor = () => {
        switch (status) {
            case "paid":
                return { bg: "#22c55e08", border: "#22c55e30" };
            case "partial":
                return { bg: "#f59e0b08", border: "#f59e0b30" };
            default:
                return { bg: "#ffffff", border: "#e5e7eb" };
        }
    };
    const colors = getStatusColor();
    return {
        backgroundColor: colors.bg,
        borderRadius: "10px",
        padding: "14px 16px",
        marginBottom: "10px",
        border: `1.5px solid ${colors.border}`,
        transition: "all 0.2s ease",
    };
});

const StatusChip = ({ status }) => {
    const getStyles = () => {
        switch (status) {
            case "paid":
                return { bgcolor: "#22c55e15", color: "#16a34a", border: "1px solid #22c55e30" };
            case "partial":
                return { bgcolor: "#f59e0b15", color: "#d97706", border: "1px solid #f59e0b30" };
            case "pending":
                return { bgcolor: "#ef444415", color: "#dc2626", border: "1px solid #ef444430" };
            default:
                return { bgcolor: "#6b728015", color: "#6b7280", border: "1px solid #6b728030" };
        }
    };

    return (
        <Chip
            label={status?.charAt(0).toUpperCase() + status?.slice(1)}
            size="small"
            sx={{ fontWeight: 500, height: 22, fontSize: "0.75rem", ...getStyles() }}
        />
    );
};

const SummaryBox = styled(Box)({
    background: "linear-gradient(135deg, #667eea08 0%, #764ba208 100%)",
    borderRadius: "12px",
    padding: "16px 20px",
    border: "1px solid #667eea20",
});

const SummaryItem = ({ label, value, color = "#374151", highlight = false }) => (
    <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5 }}>
        <Typography variant="body2" sx={{ color: "#6b7280" }}>
            {label}
        </Typography>
        <Typography
            variant="body2"
            sx={{
                fontWeight: highlight ? 700 : 600,
                color,
                fontSize: highlight ? "1.1rem" : "0.875rem",
            }}
        >
            {value}
        </Typography>
    </Box>
);

const inputStyles = {
    "& .MuiOutlinedInput-root": {
        bgcolor: "#ffffff",
        color: "#374151",
        borderRadius: "8px",
        "& fieldset": { borderColor: "rgba(0, 0, 0, 0.1)" },
        "&:hover fieldset": { borderColor: "#667eea" },
        "&.Mui-focused fieldset": { borderColor: "#667eea" },
    },
    "& .MuiInputLabel-root": { color: "#6b7280" },
};

const FeeDetailsModal = ({ open, onClose, studentData = null, onSuccess }) => {
    const [editingId, setEditingId] = useState(null);
    const [editValues, setEditValues] = useState({});
    const [loading, setLoading] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedFee, setSelectedFee] = useState(null);
    const [selectedForPayment, setSelectedForPayment] = useState([]);
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [receiptIdToView, setReceiptIdToView] = useState(null);
    const [statementLoading, setStatementLoading] = useState(false);

    const fees = studentData?.fees || [];

    const handleEdit = (fee) => {
        setEditingId(fee._id);
        setEditValues({
            amount: fee.amount || 0,
            dueDate: fee.dueDate?.split("T")[0] || "",
        });
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setEditValues({});
    };

    const handleSaveEdit = async (feeId) => {
        setLoading(true);
        try {
            await feeService.updateFeeAssignment(feeId, {
                amount: Number(editValues.amount),
                dueDate: editValues.dueDate,
            });
            toast.success("Fee assignment updated successfully");
            setEditingId(null);
            setEditValues({});
            if (onSuccess) onSuccess();
        } catch (error) {
            console.error("Error updating fee:", error);
            toast.error(error.response?.data?.message || "Failed to update fee");
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteClick = (fee) => {
        setSelectedFee(fee);
        setDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!selectedFee) return;
        setLoading(true);
        try {
            await feeService.deleteFeeAssignment(selectedFee._id);
            toast.success("Fee assignment deleted successfully");
            setDeleteModalOpen(false);
            setSelectedFee(null);
            if (onSuccess) onSuccess();
        } catch (error) {
            console.error("Error deleting fee:", error);
            toast.error(error.response?.data?.message || "Failed to delete fee");
        } finally {
            setLoading(false);
        }
    };

    const handleTogglePaymentSelect = (feeId) => {
        setSelectedForPayment(prev => 
            prev.includes(feeId) ? prev.filter(id => id !== feeId) : [...prev, feeId]
        );
    };

    const handleSelectAll = () => {
        const unpaidFees = fees.filter(f => f.status !== "paid").map(f => f._id);
        if (selectedForPayment.length === unpaidFees.length) {
            setSelectedForPayment([]);
        } else {
            setSelectedForPayment(unpaidFees);
        }
    };

    const totalDue = fees.reduce((sum, f) => sum + (f.amount || 0), 0);
    const totalPaid = fees.reduce((sum, f) => sum + (f.paidAmount || 0), 0);
    const balance = totalDue - totalPaid;

    const formatDate = formatNepalDate;

    const handlePrintStatement = async () => {
        const enrollmentId = studentData?.enrollmentId || studentData?._id;
        if (!enrollmentId) {
            toast.error("Student enrollment ID not available");
            return;
        }
        setStatementLoading(true);
        try {
            const res = await feeService.getStatement(enrollmentId);
            printStatementPdf(res.data);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to generate statement");
        } finally {
            setStatementLoading(false);
        }
    };

    return (
        <>
            <CommonModal
                open={open}
                onClose={onClose}
                title="Fee Details"
                maxWidth="sm"
                actions={
                    <Box sx={{ display: "flex", gap: 1.5, width: "100%", justifyContent: "space-between", alignItems: "center" }}>
                        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                            {selectedForPayment.length > 0 && (
                                <Button
                                    variant="contained"
                                    onClick={() => setPaymentModalOpen(true)}
                                    sx={{
                                        background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                                        textTransform: "none",
                                        borderRadius: "10px",
                                        px: 3,
                                    }}
                                >
                                    Collect {selectedForPayment.length} Fee(s)
                                </Button>
                            )}
                            <Button
                                variant="outlined"
                                onClick={handlePrintStatement}
                                disabled={statementLoading}
                                startIcon={statementLoading ? <CircularProgress size={14} /> : <FiPrinter />}
                                sx={{ textTransform: "none", borderRadius: "10px" }}
                            >
                                Statement
                            </Button>
                        </Box>
                        <Button
                            variant="outlined"
                            onClick={onClose}
                            sx={{
                                color: "#374151",
                                borderColor: "#d1d5db",
                                textTransform: "none",
                                px: 3,
                                borderRadius: "10px",
                            }}
                        >
                            Close
                        </Button>
                    </Box>
                }
            >
                <Box sx={{ mt: 2 }}>
                    {/* Student Info */}
                    <SectionBox>
                        <SectionTitle>
                            <FiUser size={18} /> Student Information
                        </SectionTitle>
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                            <Box>
                                <Typography variant="caption" sx={{ color: "#6b7280" }}>
                                    Student Name
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 600, color: "#1f2937" }}>
                                    {studentData?.studentName || "-"}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" sx={{ color: "#6b7280" }}>
                                    Roll Number
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 600, color: "#1f2937" }}>
                                    {studentData?.rollNumber || "-"}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" sx={{ color: "#6b7280" }}>
                                    Overall Status
                                </Typography>
                                <Box sx={{ mt: 0.5 }}>
                                    <StatusChip status={studentData?.status} />
                                </Box>
                            </Box>
                        </Box>
                    </SectionBox>

                    {/* Assigned Fees List */}
                    <SectionBox>
                        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                            <SectionTitle sx={{ mb: 0 }}>
                                <FiDollarSign size={18} /> Assigned Fees ({fees.length})
                            </SectionTitle>
                            {fees.some(f => f.status !== "paid") && (
                                <Button size="small" onClick={handleSelectAll} sx={{ textTransform: "none" }}>
                                    {selectedForPayment.length === fees.filter(f => f.status !== "paid").length ? "Deselect All" : "Select All Unpaid"}
                                </Button>
                            )}
                        </Box>

                        {fees.length === 0 ? (
                            <Box sx={{ textAlign: "center", py: 4, color: "#6b7280" }}>
                                <FiDollarSign size={32} style={{ opacity: 0.5, marginBottom: 8 }} />
                                <Typography variant="body2">No fees assigned to this student.</Typography>
                            </Box>
                        ) : (
                            <Box sx={{ maxHeight: 320, overflowY: "auto", pr: 0.5 }}>
                                {fees.map((fee) => (
                                    <FeeItemCard key={fee._id} status={fee.status}>
                                        {editingId === fee._id ? (
                                            // Edit Mode
                                            <Box>
                                                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                                                    <Typography sx={{ fontWeight: 600, color: "#1f2937" }}>
                                                        {fee.displayName || fee.feeStructureId?.name || "Fee"}
                                                    </Typography>
                                                    <Box sx={{ display: "flex", gap: 0.5 }}>
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleSaveEdit(fee._id)}
                                                            disabled={loading}
                                                            sx={{ color: "#16a34a" }}
                                                        >
                                                            {loading ? (
                                                                <CircularProgress size={16} />
                                                            ) : (
                                                                <FiCheck size={16} />
                                                            )}
                                                        </IconButton>
                                                        <IconButton
                                                            size="small"
                                                            onClick={handleCancelEdit}
                                                            sx={{ color: "#dc2626" }}
                                                        >
                                                            <FiX size={16} />
                                                        </IconButton>
                                                    </Box>
                                                </Box>
                                                <Box sx={{ display: "flex", gap: 2 }}>
                                                    <TextField
                                                        label="Amount"
                                                        type="number"
                                                        size="small"
                                                        value={editValues.amount}
                                                        onChange={(e) =>
                                                            setEditValues((prev) => ({
                                                                ...prev,
                                                                amount: e.target.value,
                                                            }))
                                                        }
                                                        sx={{ ...inputStyles, flex: 1 }}
                                                    />
                                                    <NepaliDateField
                                                        label="Due Date (BS)"
                                                        size="small"
                                                        fullWidth={false}
                                                        value={editValues.dueDate}
                                                        onChange={(val) =>
                                                            setEditValues((prev) => ({
                                                                ...prev,
                                                                dueDate: val,
                                                            }))
                                                        }
                                                        sx={{ flex: 1, minWidth: 165 }}
                                                    />
                                                </Box>
                                            </Box>
                                        ) : (
                                            // View Mode
                                            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                    {fee.status !== "paid" && (
                                                        <Checkbox 
                                                            checked={selectedForPayment.includes(fee._id)}
                                                            onChange={() => handleTogglePaymentSelect(fee._id)}
                                                            sx={{ p: 0, color: "#cbd5e1", "&.Mui-checked": { color: "#10b981" } }}
                                                        />
                                                    )}
                                                    <Box>
                                                        <Typography sx={{ fontWeight: 600, color: "#1f2937", mb: 0.5 }}>
                                                            {fee.displayName || fee.feeStructureId?.name || "Fee"}
                                                            {fee.feeMonth && <Typography component="span" variant="caption" sx={{ ml: 1, color: "#6b7280" }}>({fee.feeMonth})</Typography>}
                                                        </Typography>
                                                        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
                                                            <Typography variant="caption" sx={{ color: "#6b7280", display: "flex", alignItems: "center", gap: 0.5 }}>
                                                                <FiCalendar size={12} />
                                                                Due: {formatDate(fee.dueDate)}
                                                            </Typography>
                                                            <StatusChip status={fee.status} />
                                                        </Box>
                                                    </Box>
                                                </Box>
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                    <Box sx={{ textAlign: "right" }}>
                                                        <Typography sx={{ fontWeight: 700, color: "#667eea", fontSize: "1rem" }}>
                                                            Rs. {(fee.amount ?? 0).toLocaleString("en-IN")}
                                                        </Typography>
                                                        {fee.paidAmount > 0 && fee.status !== 'paid' && (
                                                            <Typography variant="caption" sx={{ color: "#16a34a", display: "block", mt: -0.5 }}>
                                                                Paid: Rs. {(fee.paidAmount ?? 0).toLocaleString("en-IN")}
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                    {fee.status !== "paid" && (
                                                        <Box sx={{ display: "flex", gap: 0 }}>
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleEdit(fee)}
                                                                title="Edit"
                                                            >
                                                                <FiEdit size={14} style={{ color: "#3b82f6" }} />
                                                            </IconButton>
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleDeleteClick(fee)}
                                                                title="Delete"
                                                            >
                                                                <FiTrash2 size={14} style={{ color: "#ef4444" }} />
                                                            </IconButton>
                                                        </Box>
                                                    )}
                                                </Box>
                                            </Box>
                                        )}
                                    </FeeItemCard>
                                ))}
                            </Box>
                        )}
                    </SectionBox>

                    {/* Summary */}
                    {fees.length > 0 && (
                        <SummaryBox>
                            <SummaryItem label="Total Due" value={`Rs. ${totalDue.toLocaleString("en-IN")}`} />
                            <SummaryItem label="Total Paid" value={`Rs. ${totalPaid.toLocaleString("en-IN")}`} color="#16a34a" />
                            <Divider sx={{ my: 1 }} />
                            <SummaryItem
                                label="Balance"
                                value={`Rs. ${balance.toLocaleString("en-IN")}`}
                                color={balance > 0 ? "#dc2626" : "#16a34a"}
                                highlight
                            />
                        </SummaryBox>
                    )}
                </Box>
            </CommonModal>

            {/* Delete Confirmation */}
            <ConfirmModal
                open={deleteModalOpen}
                onClose={() => {
                    setDeleteModalOpen(false);
                    setSelectedFee(null);
                }}
                onConfirm={confirmDelete}
                action="Delete"
                title="Delete Fee Assignment"
                message={`Are you sure you want to delete this fee assignment?`}
            />

            <CollectPaymentModal
                open={paymentModalOpen}
                onClose={() => setPaymentModalOpen(false)}
                onSuccess={(receiptId) => {
                    setSelectedForPayment([]);
                    if (onSuccess) onSuccess();
                    if (receiptId) {
                        setReceiptIdToView(receiptId);
                    } else {
                        onClose();
                    }
                }}
                selectedFees={fees.filter(f => selectedForPayment.includes(f._id))}
            />

            <ReceiptViewModal
                open={Boolean(receiptIdToView)}
                receiptId={receiptIdToView}
                onClose={() => {
                    setReceiptIdToView(null);
                    onClose();
                }}
                onChanged={() => {
                    if (onSuccess) onSuccess();
                }}
            />
        </>
    );
};

export default FeeDetailsModal;
