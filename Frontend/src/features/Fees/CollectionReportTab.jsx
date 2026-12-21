import React, { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { FiRefreshCw } from "react-icons/fi";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from "recharts";
import { toast } from "react-toastify";
import LoadingComponent from "../../commonComponents/Loader";
import NepaliDateField from "../../commonComponents/NepaliDateField";
import feeService from "../../services/feeService";
import {
    DATE_PRESETS,
    NEPAL_TZ,
    formatMoney,
    modeLabel,
    presetRange,
    rangeBounds,
} from "./feeConstants";

const KpiCard = ({ label, value, sub, color = "#1f2937" }) => (
    <Paper sx={{ p: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none", height: "100%" }}>
        <Typography variant="caption" sx={{ color: "#6b7280" }}>{label}</Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, color, mt: 0.25 }}>{value}</Typography>
        {sub && <Typography variant="caption" sx={{ color: "#9ca3af" }}>{sub}</Typography>}
    </Paper>
);

const BreakdownTable = ({ title, rows, columns }) => (
    <Paper sx={{ p: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none", height: "100%" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1f2937", mb: 1.5 }}>
            {title}
        </Typography>
        {rows.length === 0 ? (
            <Typography variant="body2" sx={{ color: "#9ca3af", py: 3, textAlign: "center" }}>
                No collections in this period
            </Typography>
        ) : (
            <Table size="small">
                <TableHead>
                    <TableRow>
                        {columns.map((c) => (
                            <TableCell key={c.key} align={c.align || "left"} sx={{ fontWeight: 600, color: "#6b7280" }}>
                                {c.label}
                            </TableCell>
                        ))}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((r, i) => (
                        <TableRow key={i}>
                            {columns.map((c) => (
                                <TableCell key={c.key} align={c.align || "left"}>
                                    {c.render ? c.render(r[c.key], r) : r[c.key]}
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        )}
    </Paper>
);

const CollectionReportTab = () => {
    const initial = presetRange("month");
    const [preset, setPreset] = useState("month");
    const [fromDate, setFromDate] = useState(initial.from);
    const [toDate, setToDate] = useState(initial.to);
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState({
        summary: { totalCollected: 0, receiptCount: 0, cancelledAmount: 0, cancelledCount: 0, average: 0 },
        byMode: [],
        byCashier: [],
        byHead: [],
        daily: [],
    });

    const loadReport = useCallback(async () => {
        setLoading(true);
        try {
            const bounds = rangeBounds(fromDate, toDate);
            const res = await feeService.getCollectionReport({
                from: bounds.from,
                to: bounds.to,
                tz: NEPAL_TZ,
            });
            setReport({
                summary: res.data?.summary || {
                    totalCollected: 0,
                    receiptCount: 0,
                    cancelledAmount: 0,
                    cancelledCount: 0,
                    average: 0,
                },
                byMode: res.data?.byMode || [],
                byCashier: res.data?.byCashier || [],
                byHead: res.data?.byHead || [],
                daily: res.data?.daily || [],
            });
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load collection report");
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate]);

    useEffect(() => {
        loadReport();
    }, [loadReport]);

    const handlePresetChange = (key) => {
        setPreset(key);
        if (key !== "custom") {
            const r = presetRange(key);
            setFromDate(r.from);
            setToDate(r.to);
        }
    };

    const { summary } = report;

    return (
        <Box>
            <LoadingComponent isLoading={loading} />

            <Paper sx={{ p: 2, mb: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid size={{ xs: 12, sm: 3 }}>
                        <TextField
                            fullWidth
                            select
                            size="small"
                            label="Period (Nepal Time)"
                            value={preset}
                            onChange={(e) => handlePresetChange(e.target.value)}
                        >
                            {DATE_PRESETS.map((p) => (
                                <MenuItem key={p.key} value={p.key}>{p.label}</MenuItem>
                            ))}
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                        <NepaliDateField
                            fullWidth
                            size="small"
                            label="From (BS)"
                            value={fromDate}
                            onChange={(val) => { if (val) { setPreset("custom"); setFromDate(val); } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                        <NepaliDateField
                            fullWidth
                            size="small"
                            label="To (BS)"
                            value={toDate}
                            onChange={(val) => { if (val) { setPreset("custom"); setToDate(val); } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 3 }}>
                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={loadReport}
                            startIcon={<FiRefreshCw />}
                            sx={{ textTransform: "none", borderRadius: "8px", height: 40 }}
                        >
                            Refresh
                        </Button>
                    </Grid>
                </Grid>
            </Paper>

            <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid size={{ xs: 6, md: 3 }}>
                    <KpiCard label="Total Collected" value={formatMoney(summary.totalCollected)} color="#15803d" />
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                    <KpiCard label="Receipts Issued" value={summary.receiptCount} color="#4f46e5" />
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                    <KpiCard label="Average Receipt" value={formatMoney(summary.average)} color="#0284c7" />
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                    <KpiCard
                        label="Cancelled"
                        value={formatMoney(summary.cancelledAmount)}
                        sub={`${summary.cancelledCount} receipt(s)`}
                        color="#b91c1c"
                    />
                </Grid>
            </Grid>

            {report.daily.length > 0 && (
                <Paper sx={{ p: 2, mb: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1f2937", mb: 1.5 }}>
                        Daily Collection (NPT)
                    </Typography>
                    <Box sx={{ height: 240 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={report.daily}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#6b7280" }} />
                                <YAxis tick={{ fontSize: 11, fill: "#6b7280" }} tickFormatter={(v) => `Rs. ${v >= 1000 ? `${v / 1000}K` : v}`} width={70} />
                                <Tooltip formatter={(value) => [formatMoney(value), "Collected"]} />
                                <Bar dataKey="amount" fill="#6366f1" radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </Box>
                </Paper>
            )}

            <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                    <BreakdownTable
                        title="By Payment Mode"
                        rows={report.byMode}
                        columns={[
                            { key: "mode", label: "Mode", render: (v) => modeLabel(v) },
                            { key: "count", label: "Count", align: "right" },
                            { key: "amount", label: "Amount", align: "right", render: (v) => formatMoney(v) },
                        ]}
                    />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                    <BreakdownTable
                        title="By Cashier"
                        rows={report.byCashier}
                        columns={[
                            { key: "name", label: "Cashier" },
                            { key: "cash", label: "Cash", align: "right", render: (v) => formatMoney(v) },
                            { key: "amount", label: "Total", align: "right", render: (v) => formatMoney(v) },
                        ]}
                    />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                    <BreakdownTable
                        title="By Fee Head"
                        rows={report.byHead}
                        columns={[
                            { key: "head", label: "Fee Head" },
                            { key: "count", label: "Lines", align: "right" },
                            { key: "amount", label: "Amount", align: "right", render: (v) => formatMoney(v) },
                        ]}
                    />
                </Grid>
            </Grid>
        </Box>
    );
};

export default CollectionReportTab;

