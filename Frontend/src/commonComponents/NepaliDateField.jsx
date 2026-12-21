import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import { FiCalendar, FiX } from "react-icons/fi";
import { NepaliDatePicker } from "nepali-datepicker-reactjs";
import "nepali-datepicker-reactjs/dist/index.css";
import { adToBs, bsToAd } from "../utils/nepaliDate";

/**
 * Reusable MUI-styled Nepali (Bikram Sambat) date picker.
 * - External contract matches <input type="date">: accepts and emits AD "YYYY-MM-DD" strings
 *   so backend APIs and MongoDB Date fields stay 100% standard AD with zero risk.
 * - Internally displays and lets users pick Nepali BS dates (Baisakh..Chaitra, e.g. "2083-09-06").
 */
const NepaliDateField = ({
  label,
  name,
  value = "",
  onChange,
  size = "small",
  fullWidth = true,
  disabled = false,
  required = false,
  error = false,
  helperText = "",
  clearable = false,
  placeholder = "YYYY-MM-DD (BS)",
  sx = {},
}) => {
  const bsValue = adToBs(value);
  const height = size === "small" ? 40 : 56;

  const emitChange = (adDateStr) => {
    if (!onChange) return;
    // Pass both string convenience and synthetic event-like target for drop-in compatibility
    onChange(adDateStr, name);
  };

  const handleBsSelect = (selectedBs) => {
    if (!selectedBs) {
      emitChange("");
      return;
    }
    const ad = bsToAd(selectedBs);
    if (ad) {
      emitChange(ad);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    emitChange("");
  };

  const displayLabel = label
    ? required && !String(label).includes("*")
      ? `${label} *`
      : label
    : null;

  return (
    <Box
      className={`erp-bs-date-field ${error ? "is-error" : ""} ${disabled ? "is-disabled" : ""}`}
      sx={{
        position: "relative",
        width: fullWidth ? "100%" : "auto",
        minWidth: fullWidth ? undefined : 165,
        ...sx,
      }}
    >
      {displayLabel && (
        <Typography
          component="label"
          sx={{
            position: "absolute",
            top: -8,
            left: 10,
            px: 0.5,
            fontSize: "0.72rem",
            lineHeight: 1.2,
            fontWeight: 500,
            color: error ? "#d32f2f" : "#6b7280",
            bgcolor: "#ffffff",
            zIndex: 2,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {displayLabel}
        </Typography>
      )}

      <Box
        sx={{
          position: "relative",
          height,
          display: "flex",
          alignItems: "center",
          bgcolor: disabled ? "#f3f4f6" : "#ffffff",
          borderRadius: "8px",
          border: `1px solid ${error ? "#d32f2f" : "rgba(0, 0, 0, 0.23)"}`,
          transition: "border-color 0.15s ease, box-shadow 0.15s ease",
          "&:hover": disabled
            ? {}
            : {
                borderColor: error ? "#d32f2f" : "#6366f1",
              },
          "&:focus-within": disabled
            ? {}
            : {
                borderColor: error ? "#d32f2f" : "#6366f1",
                boxShadow: error
                  ? "0 0 0 1px #d32f2f"
                  : "0 0 0 1px #6366f1",
              },
          "& .nepali-date-picker": {
            width: "100%",
            height: "100%",
          },
          "& .nepali-date-picker input.erp-bs-date-input": {
            width: "100%",
            height: "100%",
            border: "none",
            outline: "none",
            background: "transparent",
            paddingLeft: "14px",
            paddingRight: clearable && bsValue && !disabled ? "58px" : "36px",
            fontSize: "0.875rem",
            fontFamily: "inherit",
            color: disabled ? "#9ca3af" : "#1f2937",
            cursor: disabled ? "not-allowed" : "pointer",
            pointerEvents: disabled ? "none" : "auto",
            borderRadius: "8px",
          },
          "& .nepali-date-picker input.erp-bs-date-input::placeholder": {
            color: "#9ca3af",
          },
        }}
      >
        <NepaliDatePicker
          key={bsValue || "empty"}
          inputClassName="erp-bs-date-input"
          className="erp-bs-picker-wrap"
          value={bsValue}
          onChange={handleBsSelect}
          options={{
            calenderLocale: "en",
            valueLocale: "en",
            closeOnSelect: true,
          }}
        />

        {!bsValue && (
          <Typography
            sx={{
              position: "absolute",
              left: 14,
              fontSize: "0.85rem",
              color: "#9ca3af",
              pointerEvents: "none",
            }}
          >
            {placeholder}
          </Typography>
        )}

        <Box
          sx={{
            position: "absolute",
            right: 8,
            display: "flex",
            alignItems: "center",
            gap: 0.25,
            pointerEvents: "none",
          }}
        >
          {clearable && bsValue && !disabled && (
            <IconButton
              size="small"
              onClick={handleClear}
              aria-label="Clear date"
              sx={{ p: 0.35, color: "#9ca3af", pointerEvents: "auto", "&:hover": { color: "#ef4444" } }}
            >
              <FiX size={14} />
            </IconButton>
          )}
          <FiCalendar size={16} color={error ? "#d32f2f" : "#6b7280"} />
        </Box>
      </Box>

      {helperText && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            mt: 0.5,
            ml: 1.5,
            color: error ? "#d32f2f" : "#6b7280",
            fontSize: "0.75rem",
          }}
        >
          {helperText}
        </Typography>
      )}
    </Box>
  );
};

export default NepaliDateField;

