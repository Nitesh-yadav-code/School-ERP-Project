import React, { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Alert from "@mui/material/Alert";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { FiCheckCircle, FiRefreshCw } from "react-icons/fi";
import { toast } from "react-toastify";
import LoadingComponent from "../../commonComponents/Loader";
import NepaliDateField from "../../commonComponents/NepaliDateField";
import feeService from "../../services/feeService";
import { formatDateTime, formatMoney, toDateInput } from "./feeConstants";

const DayClosingTab = () => {
    const [date, setDate] = useState(toDateInput());
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [me, setMe] = useState(null);
    const [cashiers, setCashiers] = useState([]);
    const [countedCash, setCountedCash] = useState("");
    const [note, setNote] = useState("");

    const loadDay = useCallback(async () => {
        setLoading(true);
        try {
            const res = await feeService.getDayClosing({ date });
            setMe(res.data?.me || null);
            setCashiers(res.data?.cashiers || []);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load day closing");
        } finally {
            setLoading(false);
        }
    }, [date]);

    useEffect(() => {
        loadDay();
    }, [loadDay]);

    const myRow = cashiers.find((c) => String(c.collectedBy) === String(me));
    const myExpected = myRow?.expectedCash || 0;
    const myAlreadyClosed = Boolean(myRow?.closing);
    const diff =
        countedCash === "" || Number.isNaN(Number(countedCash))
            ? null
            : Math.round((Number(countedCash) - myExpected) * 100) / 100;

    const handleCloseDay = async () => {
        if (countedCash === "" || Number(countedCash) < 0) {
            toast.error("Please enter a valid counted cash amount (0 or more).");
            return;
        }
        setSubmitting(true);
        try {
            await feeService.closeDay({
                date,
                countedCash: Number(countedCash),
                note: note.trim() || undefined,
            });
            toast.success(`Day ${date} closed successfully.`);
            setCountedCash("");
            setNote("");
            loadDay();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to close day");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Box>
            <LoadingComponent isLoading={loading} />

            <Paper sx={{ p: 2, mb: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid size={{ xs: 8, sm: 4, md: 3 }}>
                        <NepaliDateField
                            fullWidth
                            size="small"
                            label="Closing Date (BS)"
                            value={date}
                            onChange={(val) => { if (val) setDate(val); }}
                        />
                    </Grid>
                    <Grid size={{ xs: 4, sm: 3, md: 2 }}>
                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={loadDay}
                            startIcon={<FiRefreshCw />}
                            sx={{ textTransform: "none", borderRadius: "8px", height: 40 }}
                        >
                            Refresh
                        </Button>
                    </Grid>
                </Grid>
            </Paper>

            <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 7 }}>
                    <Paper sx={{ p: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
                            Cashier Summary — {date}
                        </Typography>
                        {cashiers.length === 0 ? (
                            <Typography variant="body2" sx={{ color: "#9ca3af", py: 4, textAlign: "center" }}>
                                No collections recorded for {date}.
                            </Typography>
                        ) : (
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 600 }}>Cashier</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Receipts</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Expected Cash</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Non-Cash</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {cashiers.map((c) => (
                                        <TableRow key={c.collectedBy}>
                                            <TableCell>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.name}</Typography>
                                                {c.closing && (
                                                    <Typography variant="caption" sx={{ color: "#6b7280", display: "block" }}>
                                                        Counted: {formatMoney(c.closing.countedCash)} (Diff: {formatMoney(c.closing.difference)})
                                                    </Typography>
                                                )}
                                            </TableCell>
                                            <TableCell align="right">{c.receiptCount}</TableCell>
                                            <TableCell align="right">{formatMoney(c.expectedCash)}</TableCell>
                                            <TableCell align="right">{formatMoney(c.nonCash)}</TableCell>
                                            <TableCell>
                                                {c.closing ? (
                                                    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                                                        <Chip size="small" label="Closed" sx={{ bgcolor: "#dcfce7", color: "#15803d", fontWeight: 600 }} />
                                                        {c.changedAfterClose && (
                                                            <Chip size="small" label="Changed after close" sx={{ bgcolor: "#fef3c7", color: "#b45309", fontWeight: 600 }} />
                                                        )}
                                                    </Box>
                                                ) : (
                                                    <Chip size="small" label="Open" sx={{ bgcolor: "#f3f4f6", color: "#4b5563", fontWeight: 600 }} />
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </Paper>
                </Grid>

                <Grid size={{ xs: 12, md: 5 }}>
                    <Paper sx={{ p: 2.5, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
                            Close Your Cash Drawer
                        </Typography>
                        {myAlreadyClosed ? (
                            <Alert severity={myRow.changedAfterClose ? "warning" : "success"}>
                                You closed {date} at {formatDateTime(myRow.closing.closedAt)}.
                                Expected: <b>{formatMoney(myRow.closing.expectedCash)}</b>, Counted:{" "}
                                <b>{formatMoney(myRow.closing.countedCash)}</b>, Difference:{" "}
                                <b>{formatMoney(myRow.closing.difference)}</b>.
                                {myRow.changedAfterClose && (
                                    <Box sx={{ mt: 0.5 }}>
                                        Warning: Receipts were added or cancelled after you closed the day. Current expected cash is{" "}
                                        <b>{formatMoney(myExpected)}</b>.
                                    </Box>
                                )}
                            </Alert>
                        ) : (
                            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                <Box sx={{ p: 1.5, borderRadius: "10px", bgcolor: "#f3f4f6" }}>
                                    <Typography variant="caption" sx={{ color: "#6b7280" }}>
                                        System Expected Cash (You)
                                    </Typography>
                                    <Typography variant="h5" sx={{ fontWeight: 700, color: "#1f2937" }}>
                                        {formatMoney(myExpected)}
                                    </Typography>
                                </Box>

                                <TextField
                                    fullWidth
                                    type="number"
                                    label="Actual Counted Cash (Rs.) *"
                                    value={countedCash}
                                    onChange={(e) => setCountedCash(e.target.value)}
                                    inputProps={{ min: 0, step: "0.01" }}
                                />

                                {diff !== null && (
                                    <Alert severity={diff === 0 ? "success" : diff < 0 ? "error" : "info"}>
                                        {diff === 0
                                            ? "Cash drawer matches exactly!"
                                            : diff < 0
                                                ? `Cash shortage of ${formatMoney(Math.abs(diff))}`
                                                : `Cash excess of ${formatMoney(diff)}`}
                                    </Alert>
                                )}

                                <TextField
                                    fullWidth
                                    label="Note / Remarks (Optional)"
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    multiline
                                    rows={2}
                                />

                                <Button
                                    fullWidth
                                    variant="contained"
                                    disabled={submitting}
                                    onClick={handleCloseDay}
                                    startIcon={<FiCheckCircle />}
                                    sx={{
                                        background: "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)",
                                        textTransform: "none",
                                        borderRadius: "10px",
                                        py: 1.2,
                                        fontWeight: 600,
                                    }}
                                >
                                    {submitting ? "Closing..." : `Close Day (${date})`}
                                </Button>
                            </Box>
                        )}
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
};

export default DayClosingTab;

