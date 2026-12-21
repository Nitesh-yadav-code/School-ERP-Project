import React, { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import TablePagination from "@mui/material/TablePagination";
import { FiEye, FiRefreshCw } from "react-icons/fi";
import { toast } from "react-toastify";
import CommonTable from "../../commonComponents/CommonTable";
import LoadingComponent from "../../commonComponents/Loader";
import NepaliDateField from "../../commonComponents/NepaliDateField";
import feeService from "../../services/feeService";
import ReceiptViewModal from "./ReceiptViewModal";
import {
    DATE_PRESETS,
    PAYMENT_MODES,
    formatDateTime,
    formatMoney,
    modeLabel,
    presetRange,
    rangeBounds,
} from "./feeConstants";

const SummaryCard = ({ label, value, sub, color = "#1f2937" }) => (
    <Paper sx={{ p: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
        <Typography variant="caption" sx={{ color: "#6b7280" }}>{label}</Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, color, mt: 0.25 }}>{value}</Typography>
        {sub && <Typography variant="caption" sx={{ color: "#9ca3af" }}>{sub}</Typography>}
    </Paper>
);

const ReceiptsTab = () => {
    const initial = presetRange("today");
    const [preset, setPreset] = useState("today");
    const [fromDate, setFromDate] = useState(initial.from);
    const [toDate, setToDate] = useState(initial.to);
    const [status, setStatus] = useState("");
    const [paymentMode, setPaymentMode] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(25);

    const [loading, setLoading] = useState(false);
    const [receipts, setReceipts] = useState([]);
    const [total, setTotal] = useState(0);
    const [totals, setTotals] = useState({
        activeAmount: 0,
        activeCount: 0,
        cancelledAmount: 0,
        cancelledCount: 0,
    });
    const [viewReceiptId, setViewReceiptId] = useState(null);

    const loadReceipts = useCallback(async () => {
        setLoading(true);
        try {
            const bounds = rangeBounds(fromDate, toDate);
            const params = {
                from: bounds.from,
                to: bounds.to,
                page: page + 1,
                limit: rowsPerPage,
            };
            if (status) params.status = status;
            if (paymentMode) params.paymentMode = paymentMode;
            if (query.trim()) params.q = query.trim();

            const res = await feeService.getReceipts(params);
            setReceipts(res.data?.receipts || []);
            setTotal(res.data?.total || 0);
            if (res.data?.totals) setTotals(res.data.totals);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load receipts");
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate, status, paymentMode, query, page, rowsPerPage]);

    useEffect(() => {
        loadReceipts();
    }, [loadReceipts]);

    const handlePresetChange = (key) => {
        setPreset(key);
        setPage(0);
        if (key !== "custom") {
            const range = presetRange(key);
            setFromDate(range.from);
            setToDate(range.to);
        }
    };

    const columns = [
        { header: "Receipt No.", accessor: "receiptNo", sortable: true },
        {
            header: "Date (NPT)",
            accessor: "paymentDate",
            sortable: true,
            render: (value) => formatDateTime(value),
        },
        { header: "Student", accessor: "studentName", sortable: true },
        {
            header: "Class",
            accessor: "className",
            render: (value, row) => [value, row.sectionName].filter(Boolean).join(" - ") || "-",
        },
        {
            header: "Mode",
            accessor: "paymentMode",
            render: (value) => modeLabel(value),
        },
        {
            header: "Amount",
            accessor: "totalAmount",
            sortable: true,
            render: (value) => (
                <Typography sx={{ fontWeight: 600, color: "#1f2937" }}>{formatMoney(value)}</Typography>
            ),
        },
        {
            header: "Collected By",
            accessor: "collectedByName",
            render: (value) => value || "-",
        },
        {
            header: "Status",
            accessor: "status",
            render: (value) => (
                <Chip
                    size="small"
                    label={value === "cancelled" ? "Cancelled" : "Active"}
                    sx={{
                        fontWeight: 600,
                        bgcolor: value === "cancelled" ? "#fee2e2" : "#dcfce7",
                        color: value === "cancelled" ? "#b91c1c" : "#15803d",
                    }}
                />
            ),
        },
    ];

    const renderActions = (row) => (
        <IconButton size="small" onClick={() => setViewReceiptId(row._id)} title="View / Print Receipt">
            <FiEye fontSize="medium" style={{ color: "#4f46e5" }} />
        </IconButton>
    );

    return (
        <Box>
            <LoadingComponent isLoading={loading} />

            <Paper sx={{ p: 2, mb: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid size={{ xs: 12, sm: 6, md: 3, lg: 2 }}>
                        <TextField
                            fullWidth
                            select
                            size="small"
                            label="Period"
                            value={preset}
                            onChange={(e) => handlePresetChange(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                        >
                            {DATE_PRESETS.map((p) => (
                                <MenuItem key={p.key} value={p.key}>{p.label}</MenuItem>
                            ))}
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3, md: 3, lg: 2 }}>
                        <NepaliDateField
                            fullWidth
                            size="small"
                            label="From (BS)"
                            value={fromDate}
                            onChange={(val) => { if (val) { setPreset("custom"); setFromDate(val); setPage(0); } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3, md: 3, lg: 2 }}>
                        <NepaliDateField
                            fullWidth
                            size="small"
                            label="To (BS)"
                            value={toDate}
                            onChange={(val) => { if (val) { setPreset("custom"); setToDate(val); setPage(0); } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4, md: 3, lg: 2 }}>
                        <TextField
                            fullWidth
                            select
                            size="small"
                            label="Mode"
                            value={paymentMode}
                            onChange={(e) => { setPaymentMode(e.target.value); setPage(0); }}
                            InputLabelProps={{ shrink: true }}
                            SelectProps={{ displayEmpty: true }}
                        >
                            <MenuItem value="">All Modes</MenuItem>
                            {PAYMENT_MODES.map((m) => (
                                <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>
                            ))}
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4, md: 3, lg: 1.5 }}>
                        <TextField
                            fullWidth
                            select
                            size="small"
                            label="Status"
                            value={status}
                            onChange={(e) => { setStatus(e.target.value); setPage(0); }}
                            InputLabelProps={{ shrink: true }}
                            SelectProps={{ displayEmpty: true }}
                        >
                            <MenuItem value="">All</MenuItem>
                            <MenuItem value="active">Active</MenuItem>
                            <MenuItem value="cancelled">Cancelled</MenuItem>
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 8, sm: 4, md: 6, lg: 1.5 }}>
                        <TextField
                            fullWidth
                            size="small"
                            label="Search"
                            placeholder="Receipt / Student"
                            value={query}
                            onChange={(e) => { setQuery(e.target.value); setPage(0); }}
                        />
                    </Grid>
                    <Grid size={{ xs: 4, sm: 12, md: 3, lg: 1 }}>
                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={loadReceipts}
                            startIcon={<FiRefreshCw />}
                            sx={{ textTransform: "none", borderRadius: "8px", height: 40, minWidth: 84 }}
                        >
                            Load
                        </Button>
                    </Grid>
                </Grid>
            </Paper>

            <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid size={{ xs: 6, md: 3 }}>
                    <SummaryCard
                        label="Active Collection"
                        value={formatMoney(totals.activeAmount)}
                        sub={`${totals.activeCount} receipt(s)`}
                        color="#15803d"
                    />
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                    <SummaryCard
                        label="Cancelled Amount"
                        value={formatMoney(totals.cancelledAmount)}
                        sub={`${totals.cancelledCount} receipt(s)`}
                        color="#b91c1c"
                    />
                </Grid>
            </Grid>

            <CommonTable columns={columns} data={receipts} actions={renderActions} />

            <TablePagination
                component="div"
                count={total}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                rowsPerPageOptions={[10, 25, 50, 100]}
            />

            <ReceiptViewModal
                open={Boolean(viewReceiptId)}
                receiptId={viewReceiptId}
                onClose={() => setViewReceiptId(null)}
                onChanged={loadReceipts}
            />
        </Box>
    );
};

export default ReceiptsTab;

