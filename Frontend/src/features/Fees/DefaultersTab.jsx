import React, { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import { FiDownload, FiPrinter, FiRefreshCw } from "react-icons/fi";
import { toast } from "react-toastify";
import CommonTable from "../../commonComponents/CommonTable";
import LoadingComponent from "../../commonComponents/Loader";
import classService from "../../services/classService";
import sectionService from "../../services/sectionService";
import feeService from "../../services/feeService";
import { exportData } from "../../utils/exportUtils";
import { printStatementPdf } from "../../utils/feePrint";
import { formatDate, formatMoney } from "./feeConstants";

const DefaultersTab = () => {
    const [classes, setClasses] = useState([]);
    const [sections, setSections] = useState([]);
    const [classId, setClassId] = useState("");
    const [sectionId, setSectionId] = useState("");
    const [loading, setLoading] = useState(false);
    const [defaulters, setDefaulters] = useState([]);

    useEffect(() => {
        classService.getClasses()
            .then((res) => setClasses(res.data?.classes || []))
            .catch(() => {});
    }, []);

    useEffect(() => {
        setSectionId("");
        if (!classId) {
            setSections([]);
            return;
        }
        sectionService.getSectionsByClass(classId)
            .then((res) => setSections(res.data?.sections || []))
            .catch(() => setSections([]));
    }, [classId]);

    const loadDefaulters = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (classId) params.classId = classId;
            if (sectionId) params.sectionId = sectionId;
            const res = await feeService.getDefaulters(params);
            setDefaulters(res.data?.defaulters || []);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load defaulters");
        } finally {
            setLoading(false);
        }
    }, [classId, sectionId]);

    useEffect(() => {
        loadDefaulters();
    }, [loadDefaulters]);

    const totalOverdue = defaulters.reduce((sum, d) => sum + (d.dueAmount || 0), 0);

    const handlePrintStatement = async (row) => {
        try {
            const res = await feeService.getStatement(row._id);
            printStatementPdf(res.data);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to generate statement");
        }
    };

    const exportColumns = [
        { header: "Student Name", accessor: "name" },
        { header: "Class", accessor: "className" },
        { header: "Section", accessor: "sectionName" },
        { header: "Guardian Phone", accessor: "guardianPhone" },
        { header: "Total Fee", accessor: "totalFee" },
        { header: "Paid", accessor: "totalPaid" },
        { header: "Due Amount", accessor: "dueAmount" },
        { header: "Overdue Items", accessor: "overdueItems" },
    ];

    const columns = [
        { header: "Student", accessor: "name", sortable: true },
        {
            header: "Class / Section",
            accessor: "className",
            render: (value, row) => [value, row.sectionName].filter(Boolean).join(" - ") || "-",
        },
        { header: "Guardian Phone", accessor: "guardianPhone", render: (v) => v || "-" },
        {
            header: "Overdue Items",
            accessor: "overdueItems",
            sortable: true,
        },
        {
            header: "Oldest Due",
            accessor: "oldestDueDate",
            render: (v) => formatDate(v),
        },
        {
            header: "Total Billed",
            accessor: "totalFee",
            render: (v) => formatMoney(v),
        },
        {
            header: "Paid",
            accessor: "totalPaid",
            render: (v) => <Typography sx={{ color: "#15803d", fontWeight: 500 }}>{formatMoney(v)}</Typography>,
        },
        {
            header: "Due Now",
            accessor: "dueAmount",
            sortable: true,
            render: (v) => <Typography sx={{ color: "#dc2626", fontWeight: 700 }}>{formatMoney(v)}</Typography>,
        },
    ];

    const renderActions = (row) => (
        <IconButton size="small" onClick={() => handlePrintStatement(row)} title="Print Fee Statement">
            <FiPrinter style={{ color: "#4f46e5" }} />
        </IconButton>
    );

    return (
        <Box>
            <LoadingComponent isLoading={loading} />

            <Paper sx={{ p: 2, mb: 2, borderRadius: "12px", border: "1px solid #e5e7eb", boxShadow: "none" }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                        <TextField
                            fullWidth
                            select
                            size="small"
                            label="Class"
                            value={classId}
                            onChange={(e) => setClassId(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            SelectProps={{ displayEmpty: true }}
                        >
                            <MenuItem value="">All Classes (School-wide)</MenuItem>
                            {classes.map((c) => (
                                <MenuItem key={c._id} value={c._id}>{c.name}</MenuItem>
                            ))}
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                        <TextField
                            fullWidth
                            select
                            size="small"
                            label="Section"
                            value={sectionId}
                            disabled={!classId}
                            onChange={(e) => setSectionId(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            SelectProps={{ displayEmpty: true }}
                        >
                            <MenuItem value="">All Sections</MenuItem>
                            {sections.map((s) => (
                                <MenuItem key={s._id} value={s._id}>{s.name}</MenuItem>
                            ))}
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 2, md: 2 }}>
                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={loadDefaulters}
                            startIcon={<FiRefreshCw />}
                            sx={{ textTransform: "none", borderRadius: "8px", height: 40 }}
                        >
                            Refresh
                        </Button>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 2, md: 2 }}>
                        <Button
                            fullWidth
                            variant="contained"
                            disabled={defaulters.length === 0}
                            onClick={() => exportData("excel", defaulters, exportColumns, "fee_defaulters", "Fee Defaulters Report")}
                            startIcon={<FiDownload />}
                            sx={{ textTransform: "none", borderRadius: "8px", height: 40, bgcolor: "#10b981" }}
                        >
                            Export
                        </Button>
                    </Grid>
                    <Grid size={{ xs: 12, md: 2 }} sx={{ textAlign: { md: "right" } }}>
                        <Typography variant="caption" sx={{ color: "#6b7280", display: "block" }}>
                            {defaulters.length} student(s) overdue
                        </Typography>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#dc2626" }}>
                            {formatMoney(totalOverdue)}
                        </Typography>
                    </Grid>
                </Grid>
            </Paper>

            <CommonTable columns={columns} data={defaulters} actions={renderActions} />
        </Box>
    );
};

export default DefaultersTab;

