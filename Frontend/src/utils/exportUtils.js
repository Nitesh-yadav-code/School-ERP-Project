import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatBsDate } from './nepaliDate';

/**
 * Neutralize spreadsheet formula injection (CSV/Excel cells starting with =, +, -, @).
 */
const sanitizeCell = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
};

/**
 * Export data to Excel file (.xlsx) using ExcelJS (replaces vulnerable xlsx package).
 * @param {Array} data - Array of objects to export
 * @param {Array} columns - Array of column definitions with header and accessor
 * @param {String} filename - Name of the file to download
 */
export const exportToExcel = async (data, columns, filename = 'data.xlsx') => {
  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sheet1');

    worksheet.columns = columns.map((col) => ({
      header: col.header,
      key: col.accessor,
      width: Math.max(String(col.header || '').length + 4, 15),
    }));

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE5E7EB' },
    };

    data.forEach((row) => {
      const record = {};
      columns.forEach((col) => {
        record[col.accessor] = sanitizeCell(row[col.accessor]);
      });
      worksheet.addRow(record);
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return { success: true, message: 'Excel file downloaded successfully' };
  } catch (error) {
    console.error('Error exporting to Excel:', error);
    return { success: false, message: 'Failed to export Excel file' };
  }
};

/**
 * Export data to CSV file
 * @param {Array} data - Array of objects to export
 * @param {Array} columns - Array of column definitions with header and accessor
 * @param {String} filename - Name of the file to download
 */
export const exportToCSV = (data, columns, filename = 'data.csv') => {
  try {
    const headers = columns.map((col) => col.header).join(',');

    const rows = data.map((row) =>
      columns
        .map((col) => {
          const safe = sanitizeCell(row[col.accessor]);
          const escaped = String(safe).replace(/"/g, '""');
          return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
        })
        .join(',')
    );

    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return { success: true, message: 'CSV file downloaded successfully' };
  } catch (error) {
    console.error('Error exporting to CSV:', error);
    return { success: false, message: 'Failed to export CSV file' };
  }
};

/**
 * Export data to PDF file
 * @param {Array} data - Array of objects to export
 * @param {Array} columns - Array of column definitions with header and accessor
 * @param {String} filename - Name of the file to download
 * @param {String} title - Title of the PDF document
 */
export const exportToPDF = (data, columns, filename = 'data.pdf', title = 'Data Export') => {
  try {
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.setTextColor(102, 126, 234);
    doc.text(title, 14, 15);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(
      `Generated on: ${formatBsDate(new Date(), 'medium')} (BS)`,
      14,
      22
    );

    const headers = columns.map((col) => col.header);
    const rows = data.map((row) =>
      columns.map((col) => {
        const value = row[col.accessor];
        return typeof value === 'object' && value !== null
          ? JSON.stringify(value)
          : String(value ?? '');
      })
    );

    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 28,
      theme: 'grid',
      headStyles: {
        fillColor: [102, 126, 234],
        textColor: [255, 255, 255],
        fontSize: 10,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [50, 50, 50],
      },
      alternateRowStyles: {
        fillColor: [245, 247, 250],
      },
      margin: { top: 28 },
    });

    doc.save(filename);

    return { success: true, message: 'PDF file downloaded successfully' };
  } catch (error) {
    console.error('Error exporting to PDF:', error);
    return { success: false, message: 'Failed to export PDF file' };
  }
};

/**
 * Export data in the specified format
 * @param {String} format - Export format: 'excel', 'csv', or 'pdf'
 * @param {Array} data - Array of objects to export
 * @param {Array} columns - Array of column definitions
 * @param {String} filename - Name of the file (without extension)
 * @param {String} title - Title for PDF (optional)
 */
export const exportData = (format, data, columns, filename = 'export', title = 'Data Export') => {
  switch (format) {
    case 'excel':
      return exportToExcel(data, columns, `${filename}.xlsx`);
    case 'csv':
      return exportToCSV(data, columns, `${filename}.csv`);
    case 'pdf':
      return exportToPDF(data, columns, `${filename}.pdf`, title);
    default:
      console.error('Invalid export format:', format);
      return { success: false, message: 'Invalid export format' };
  }
};
