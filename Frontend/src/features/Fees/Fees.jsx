import React, { useCallback, useMemo, useState } from 'react';
import { FiFilter, FiPlus } from "react-icons/fi";
import { FaFilePdf, FaFileCsv, FaFileExcel } from "react-icons/fa";
import Heading from '../../commonComponents/Heading';
import { exportData } from '../../utils/exportUtils';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Typography from '@mui/material/Typography';
import { styled } from '@mui/material/styles';
import usePermissions from '../../hooks/usePermissions';
import FeeStructureTab from './FeeStructure';
import FeeAssignments from './FeeAssignments';
import ReceiptsTab from './ReceiptsTab';
import DefaultersTab from './DefaultersTab';
import CollectionReportTab from './CollectionReportTab';
import DayClosingTab from './DayClosingTab';

// Styled Tabs
const StyledTabs = styled(Tabs)({
    marginBottom: '20px',
    '& .MuiTabs-indicator': {
        backgroundColor: '#667eea',
    },
});

const StyledTab = styled(Tab)({
    textTransform: 'none',
    fontWeight: 600,
    fontSize: '0.95rem',
    color: '#6b7280',
    '&.Mui-selected': {
        color: '#667eea',
    },
});

// Button arrays for Fee Structure tab (filtered by permissions)
const feeStructureButtonArray = [
    { name: null, key: "excel", icon: <FaFileExcel /> },
    { name: null, key: "csv", icon: <FaFileCsv /> },
    { name: null, key: "pdf", icon: <FaFilePdf /> },
    { name: "Add Fee", key: "create_fee", icon: <FiPlus />, permission: "FEE_STRUCTURE_CREATE" },
    { name: "Filter", key: "filter", icon: <FiFilter /> },
];

// Tab definitions filtered dynamically via usePermissions()
const FEE_TABS = [
    { key: "structure", label: "Fee Structure", permission: "FEE_STRUCTURE_VIEW" },
    { key: "assignments", label: "Fee Assignments", permission: "FEE_VIEW" },
    { key: "receipts", label: "Receipts", permission: "FEE_VIEW" },
    { key: "defaulters", label: "Defaulters", permission: "FEE_DEFAULTER_VIEW" },
    { key: "collections", label: "Collection Report", permission: "FEE_VIEW" },
    { key: "closing", label: "Day Closing", permission: "FEE_VIEW" },
];

// Fee Structure columns for export
const feeStructureColumns = [
    { header: "Fee Name", accessor: "name" },
    { header: "Class", accessor: "className" },
    { header: "Amount", accessor: "amount" },
    { header: "Academic Year", accessor: "academicYear" },
    { header: "Type", accessor: "isMandatory" },
];

const Fees = () => {
    const { filter } = usePermissions();
    const visibleTabs = useMemo(() => filter(FEE_TABS), [filter]);
    const visibleStructureButtons = useMemo(() => filter(feeStructureButtonArray), [filter]);

    const [activeTab, setActiveTab] = useState(0);
    const [searchTerm, setSearchTerm] = useState("");
    const [showFilter, setShowFilter] = useState(false);

    // Fee Structure Tab state (lifted from child)
    const [feeStructureData, setFeeStructureData] = useState([]);
    const [filteredFeeStructureData, setFilteredFeeStructureData] = useState([]);

    // Modal states
    const [createModalOpen, setCreateModalOpen] = useState(false);

    const safeIndex = activeTab < visibleTabs.length ? activeTab : 0;
    const currentTabKey = visibleTabs[safeIndex]?.key;

    const handleTabChange = (event, newValue) => {
        setActiveTab(newValue);
        setSearchTerm("");
    };

    const handleButtonAction = (action) => {
        if (currentTabKey === "structure") {
            switch (action) {
                case "create_fee":
                    setCreateModalOpen(true);
                    break;
                case "filter":
                    setShowFilter(true);
                    break;
                case "excel":
                    exportData('excel', filteredFeeStructureData, feeStructureColumns, 'fee_structure', 'Fee Structure Data');
                    break;
                case "pdf":
                    exportData('pdf', filteredFeeStructureData, feeStructureColumns, 'fee_structure', 'Fee Structure Data');
                    break;
                case "csv":
                    exportData('csv', filteredFeeStructureData, feeStructureColumns, 'fee_structure');
                    break;
                default:
                    break;
            }
        }
    };

    const handleSearch = useCallback((debouncedValue) => {
        if (currentTabKey === "structure") {
            if (debouncedValue) {
                const filtered = feeStructureData.filter(item =>
                    item.name?.toLowerCase().includes(debouncedValue.toLowerCase()) ||
                    item.className?.toLowerCase().includes(debouncedValue.toLowerCase())
                );
                setFilteredFeeStructureData(filtered);
            } else {
                setFilteredFeeStructureData(feeStructureData);
            }
        }
    }, [currentTabKey, feeStructureData]);

    const handleFeeStructureDataChange = (data) => {
        setFeeStructureData(data);
        setFilteredFeeStructureData(data);
    };

    if (visibleTabs.length === 0) {
        return (
            <Typography sx={{ p: 3, color: "#6b7280" }}>
                You do not have permission to view any Fee Management sections.
            </Typography>
        );
    }

    return (
        <>
            <Heading
                title={"Fee Management"}
                showSearch={currentTabKey === "structure"}
                buttonArray={currentTabKey === "structure" ? visibleStructureButtons : []}
                handleButtonAction={handleButtonAction}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                onSearch={handleSearch}
            />

            <StyledTabs
                value={safeIndex}
                onChange={handleTabChange}
                variant="scrollable"
                scrollButtons="auto"
            >
                {visibleTabs.map((t) => (
                    <StyledTab key={t.key} label={t.label} />
                ))}
            </StyledTabs>

            {currentTabKey === "structure" && (
                <FeeStructureTab
                    showFilter={showFilter}
                    onCloseFilter={() => setShowFilter(false)}
                    onDataChange={handleFeeStructureDataChange}
                    filteredData={filteredFeeStructureData}
                    setFilteredData={setFilteredFeeStructureData}
                    createModalOpen={createModalOpen}
                    setCreateModalOpen={setCreateModalOpen}
                />
            )}

            {currentTabKey === "assignments" && <FeeAssignments />}
            {currentTabKey === "receipts" && <ReceiptsTab />}
            {currentTabKey === "defaulters" && <DefaultersTab />}
            {currentTabKey === "collections" && <CollectionReportTab />}
            {currentTabKey === "closing" && <DayClosingTab />}
        </>
    );
};

export default Fees;
