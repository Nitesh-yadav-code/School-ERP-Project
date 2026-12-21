import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify';
import CommonTable from '../../commonComponents/CommonTable';

import { FiEye, FiEdit, FiTrash2, FiFilter, FiUserPlus } from "react-icons/fi";
import { FaFilePdf, FaFileCsv, FaFileExcel } from "react-icons/fa";
import Heading from '../../commonComponents/Heading';
import LoadingComponent from '../../commonComponents/Loader';
import CreateUserModal from './CreateUserModal';
import CommonFilter from '../../commonComponents/CommonFilter';
import { exportData } from '../../utils/exportUtils';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import ConfirmModal from '../../commonComponents/ConfirmModal';
import ViewModal from '../../commonComponents/ViewModal';
import accountService from '../../services/accountServics';
import authService from '../../services/authService';
import usePermissions from '../../hooks/usePermissions';
import PermissionGate from '../../components/PermissionGate';

const columns = [
  { header: "Name", accessor: "name", sortable: true },
  { header: "Email", accessor: "email", sortable: true },
  { header: "Role", accessor: "role", sortable: true },
  {
    header: "Status",
    accessor: "isActive",
    sortable: true,
    render: (value) => (
      <span style={{ color: value === true ? "#22c55e" : "#ef4444" }}>
       { value === true ? "Active" : "InActive" }
      </span>
    ),
  },
];

const buttonArray = [
  { name: null, key: "excel", icon: <FaFileExcel /> },
  { name: null, key: "csv", icon: <FaFileCsv /> },
  { name: null, key: "pdf", icon: <FaFilePdf /> },
  { name: "Create User", key: "create_user", icon: <FiUserPlus />, anyPermissions: ["USER_CREATE", "USER_UPDATE"] },
  { name: "Filter", key: "filter", icon: <FiFilter /> },
];

const UserManagement = () => {
  const { filter } = usePermissions();
  const visibleButtons = useMemo(() => filter(buttonArray), [filter]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [filteredData, setFilteredData] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  
  // Fixed: Separate state for users and accounts
  const [userData, setUserData] = useState([]);  // Stores users
  const [accounts, setAccounts] = useState([]);   // Stores accounts for dropdown

  const handleActionClick = (action, rowData) => {
    console.log(rowData, "rowData");
    if (action === "edit") {
      setEditUser(rowData);
      setCreateUserModalOpen(true);
    } else if (action === "delete") {
      setDeleteModalOpen(true);
      setSelectedUser(rowData);
    } else if (action === "view") {
      setViewModalOpen(true);
      setSelectedUser(rowData);
    }
  };

  const confirmDelete = async () => {
    if (!selectedUser?._id) return;
    setIsLoading(true);
    try {
      await authService.updateUser(selectedUser._id, { isActive: false });
      toast.success(`"${selectedUser.name}" has been deactivated.`);
      await getUsers();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to deactivate user");
    } finally {
      setIsLoading(false);
      setDeleteModalOpen(false);
      setSelectedUser(null);
    }
  };

  const getActionIcons = (rowData, index) => (
    <Box sx={{ display: "flex", gap: 1 }}>
      <IconButton
        size="small"
        onClick={() => handleActionClick("view", rowData, index)}
        title="View User Details"
      >
        <FiEye fontSize="medium" style={{ color: "#22c55e" }} />
      </IconButton>
      <PermissionGate permission="USER_UPDATE">
        <IconButton
          size="small"
          onClick={() => handleActionClick("edit", rowData, index)}
          title="Edit User"
        >
          <FiEdit fontSize="medium" style={{ color: "#3b82f6" }} />
        </IconButton>
        {rowData.isActive && (
          <IconButton
            size="small"
            onClick={() => handleActionClick("delete", rowData, index)}
            title="Deactivate User"
          >
            <FiTrash2 fontSize="medium" style={{ color: "#ef4444" }} />
          </IconButton>
        )}
      </PermissionGate>
    </Box>
  );

  const handleButtonAction = (action) => {
    switch (action) {
      case "create_user":
        setEditUser(null);
        setCreateUserModalOpen(true);
        break;
      case "filter":
        setShowFilter(true);
        break;
      case "excel":
        exportData('excel', filteredData, columns, 'user_management', 'User Management Data');
        break;
      case "pdf":
        exportData('pdf', filteredData, columns, 'user_management', 'User Management Data');
        break;
      case "csv":
        exportData('csv', filteredData, columns, 'user_management');
        break;
      default:
        break;
    }
  };


  const handleCreateUser = async (formData) => {
    setIsLoading(true);
    try {
      if (editUser) {
        await authService.updateUser(editUser._id, formData);
        toast.success("User updated successfully!");
      } else {
        await authService.createUser(formData);
        toast.success("User created successfully!");
      }
      await getUsers();
      setCreateUserModalOpen(false);
      setEditUser(null);
    } catch (error) {
      toast.error(error.response?.data?.message || "Server error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = useCallback((debouncedValue) => {
    if (debouncedValue) {
      const filtered = userData.filter(item =>
        item.name?.toLowerCase().includes(debouncedValue.toLowerCase()) ||
        item.email?.toLowerCase().includes(debouncedValue.toLowerCase()) ||
        item.role?.toLowerCase().includes(debouncedValue.toLowerCase())
      );
      setFilteredData(filtered);
    } else {
      setFilteredData(userData);
    }
  }, [userData]);

  const viewSections = [
    {
      title: 'Basic Information',
      fields: [
        { key: 'name', label: 'User Name' },
        { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' },
        { key: 'isActive', label: 'Status', type: 'boolean' },
        { key: 'createdAt', label: 'Joining Date', type: 'date' },
      ]
    },
    {
      title: 'Account Assignment',
      fields: [
        { key: 'accountId.name', label: 'Account Name' },
        { key: 'accountId.code', label: 'Account Code' },
      ]
    },
    {
      title: 'Permissions',
      fields: [
        { key: 'permissions', label: 'Permissions', type: 'array', fullWidth: true },
      ]
    },
  ];

  // Fixed: Fetch users
  const getUsers = async () => {
    setIsLoading(true);
    try {
      const res = await authService.getUsers();
      console.log("Users API Response:", res);
      
      if (res.data?.users && res.data.users.length > 0) {
        setUserData(res.data.users);
        setFilteredData(res.data.users);
      } else {
        setUserData([]);
        setFilteredData([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch users");
    } finally {
      setIsLoading(false);
    }
  };

  // Fixed: Fetch accounts for the dropdown in CreateUserModal
  const getAccounts = async () => {
    try {
      const res = await accountService.getAccounts();
      console.log("Accounts API Response:", res);
      
      if (res.data.accountData && res.data.accountData.length > 0) {
        setAccounts(res.data.accountData);
      } else {
        setAccounts([]);
      }
    } catch (error) {
      console.log("Error fetching accounts:", error);
    }
  };

  useEffect(() => {
    getUsers();     // Fetch users for the table
    getAccounts();  // Fetch accounts for the dropdown
  }, []);

  return (
    <>
      <LoadingComponent isLoading={isLoading} />
      <Heading
        title={"User Management"}
        showSearch={true}
        buttonArray={visibleButtons}
        handleButtonAction={handleButtonAction}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        onSearch={handleSearch}
      />

      {showFilter && (
        <CommonFilter
          show={showFilter}
          onClose={() => setShowFilter(false)}
          data={userData}
          filterFields={[
            { key: "role", label: "Role" },
            { key: "isActive", label: "Status" },
          ]}
          onFilter={(filtered) => setFilteredData(filtered)}
        />
      )}

      <CommonTable
        columns={columns}
        data={filteredData}
        actions={getActionIcons}
      />

      <CreateUserModal
        open={createUserModalOpen}
        onClose={() => {
          setCreateUserModalOpen(false);
          setEditUser(null);
        }}
        onSubmit={handleCreateUser}
        editData={editUser}
        accounts={accounts}  // Pass accounts list for dropdown
      />

      <ConfirmModal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        action={"Deactivate"}
        title="Confirm Deactivation"
        message={`Are you sure you want to deactivate "${selectedUser?.name}"? They will no longer be able to log in.`}
      />

      <ViewModal
        open={viewModalOpen}
        onClose={() => {
          setViewModalOpen(false);
          setSelectedUser(null);
        }}
        data={selectedUser}
        title="User Details"
        sections={viewSections}
      />
    </>
  );
};

export default UserManagement;