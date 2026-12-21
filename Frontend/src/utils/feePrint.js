import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * PDF generation for fee receipts and student statements.
 * jsPDF's built-in fonts have no rupee glyph, so PDFs use "Rs.".
 */

const MODE_LABELS = {
    cash: "Cash", cheque: "Cheque", bank: "Bank Transfer", esewa: "eSewa", khalti: "Khalti",
    connectips: "ConnectIPS", upi: "UPI", card: "Card / POS", other: "Other",
};

const money = (n) =>
    `Rs. ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d) =>
    d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-";

const fmtDateTime = (d) =>
    d
        ? new Date(d).toLocaleString("en-GB", {
            day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
        })
        : "-";

/* ---------- amount in words (Indian / Nepali numbering) ---------- */
const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven",
    "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const twoDigits = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`);
const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const rest = n % 100;
    return `${h ? ONES[h] + " Hundred" : ""}${h && rest ? " " : ""}${rest ? twoDigits(rest) : ""}`;
};

export const amountInWords = (value) => {
    const amount = Math.round(Number(value || 0) * 100) / 100;
    let rupees = Math.floor(amount);
    const paisa = Math.round((amount - rupees) * 100);
    if (rupees === 0 && paisa === 0) return "Zero Rupees Only";

    const parts = [];
    const crore = Math.floor(rupees / 10000000); rupees %= 10000000;
    const lakh = Math.floor(rupees / 100000); rupees %= 100000;
    const thousand = Math.floor(rupees / 1000); rupees %= 1000;
    if (crore) parts.push(`${twoDigits(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rupees) parts.push(threeDigits(rupees));

    let words = `${parts.join(" ")} Rupees`.trim();
    if (paisa) words += ` and ${twoDigits(paisa)} Paisa`;
    return `${words} Only`;
};

/* ---------- shared drawing helpers ---------- */
const drawHeader = (doc, school, title, pageWidth) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(79, 70, 229);
    doc.text(school?.name || "School", pageWidth / 2, 14, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90);
    const sub = [school?.address, school?.phone && `Tel: ${school.phone}`, school?.email].filter(Boolean).join("  |  ");
    if (sub) doc.text(sub, pageWidth / 2, 19.5, { align: "center", maxWidth: pageWidth - 20 });

    doc.setDrawColor(79, 70, 229);
    doc.setLineWidth(0.6);
    doc.line(10, 23, pageWidth - 10, 23);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(30);
    doc.text(title, pageWidth / 2, 30, { align: "center" });
};

const labelValue = (doc, label, value, x, y) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(120);
    doc.text(label, x, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(30);
    doc.text(String(value ?? "-"), x, y + 4.5, { maxWidth: 60 });
};

const watermark = (doc, text, pageWidth, pageHeight) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(48);
    doc.setTextColor(250, 200, 200);
    doc.text(text, pageWidth / 2, pageHeight / 2, { align: "center", angle: 30 });
};

/* ---------- Receipt ---------- */
export const buildReceiptPdf = (receipt, school) => {
    const doc = new jsPDF({ unit: "mm", format: "a5" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const cancelled = receipt.status === "cancelled";

    if (cancelled) watermark(doc, "CANCELLED", pw, ph);
    drawHeader(doc, school, "FEE RECEIPT", pw);

    labelValue(doc, "Receipt No.", receipt.receiptNo, 12, 38);
    labelValue(doc, "Date", fmtDateTime(receipt.paymentDate), pw - 62, 38);

    labelValue(doc, "Student", receipt.studentName, 12, 50);
    labelValue(
        doc,
        "Class / Section / Roll",
        [receipt.className, receipt.sectionName && `(${receipt.sectionName})`, receipt.rollNumber && `Roll ${receipt.rollNumber}`]
            .filter(Boolean).join(" ") || "-",
        pw - 62, 50
    );
    labelValue(doc, "Guardian", receipt.guardianName, 12, 62);
    labelValue(doc, "Academic Year", receipt.academicYear, pw - 62, 62);

    autoTable(doc, {
        startY: 73,
        head: [["#", "Description", "Amount"]],
        body: (receipt.lines || []).map((l, i) => [
            i + 1,
            `${l.description}${l.feeMonth ? ` (${l.feeMonth})` : ""}`,
            money(l.amount),
        ]),
        foot: [["", "Total", money(receipt.totalAmount)]],
        theme: "grid",
        margin: { left: 10, right: 10 },
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 9 },
        bodyStyles: { fontSize: 9, textColor: 40 },
        footStyles: { fillColor: [238, 240, 255], textColor: [30, 30, 80], fontStyle: "bold", fontSize: 10 },
        columnStyles: { 0: { cellWidth: 10 }, 2: { halign: "right", cellWidth: 36 } },
        didParseCell: (d) => {
            if (d.section === "foot" && d.column.index === 2) d.cell.styles.halign = "right";
        },
    });

    let y = doc.lastAutoTable.finalY + 7;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(60);
    doc.text(`In words: ${amountInWords(receipt.totalAmount)}`, 12, y, { maxWidth: pw - 24 });

    y += 10;
    labelValue(doc, "Payment Mode", MODE_LABELS[receipt.paymentMode] || receipt.paymentMode, 12, y);
    if (receipt.referenceNo) labelValue(doc, "Reference No.", receipt.referenceNo, pw / 2 - 5, y);
    labelValue(doc, "Received From", receipt.payerName || receipt.guardianName || "-", pw - 62, y);

    if (receipt.remarks) {
        y += 12;
        labelValue(doc, "Remarks", receipt.remarks, 12, y);
    }

    if (cancelled) {
        y += 12;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(200, 40, 40);
        doc.text(
            `CANCELLED on ${fmtDateTime(receipt.cancelledAt)}${receipt.cancelledByName ? ` by ${receipt.cancelledByName}` : ""}: ${receipt.cancelReason || ""}`,
            12, y, { maxWidth: pw - 24 }
        );
    }

    // signatures
    const sy = ph - 22;
    doc.setDrawColor(150);
    doc.setLineWidth(0.3);
    doc.line(12, sy, 55, sy);
    doc.line(pw - 55, sy, pw - 12, sy);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`Collected by: ${receipt.collectedByName || "-"}`, 12, sy + 4);
    doc.text("Authorised Signature", pw - 55, sy + 4);
    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text("This is a computer generated receipt. Fees once paid are non-refundable unless stated otherwise.", pw / 2, ph - 8, { align: "center", maxWidth: pw - 20 });

    return doc;
};

/* ---------- Statement ---------- */
export const buildStatementPdf = (data) => {
    const { school, student, fees = [], receipts = [], totals = {}, generatedAt } = data;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();

    drawHeader(doc, school, "STUDENT FEE STATEMENT", pw);

    labelValue(doc, "Student", student.name, 12, 38);
    labelValue(doc, "Class / Section", [student.className, student.sectionName].filter(Boolean).join(" - ") || "-", 80, 38);
    labelValue(doc, "Roll No.", student.rollNumber || "-", 130, 38);
    labelValue(doc, "Guardian", student.guardianName || "-", 12, 50);
    labelValue(doc, "Academic Year", student.academicYear || "-", 80, 50);
    labelValue(doc, "Generated", fmtDateTime(generatedAt), 130, 50);

    autoTable(doc, {
        startY: 60,
        head: [["Fee", "Month", "Due Date", "Amount", "Paid", "Balance", "Status"]],
        body: fees.map((f) => [
            f.name,
            f.feeMonth || "-",
            fmtDate(f.dueDate),
            money(f.amount),
            money(f.paid),
            money(f.balance),
            f.status,
        ]),
        foot: [["Total", "", "", money(totals.totalFee), money(totals.totalPaid), money(totals.balance), ""]],
        theme: "grid",
        margin: { left: 10, right: 10 },
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8.5, textColor: 40 },
        footStyles: { fillColor: [238, 240, 255], textColor: [30, 30, 80], fontStyle: "bold", fontSize: 9 },
        columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
        didParseCell: (d) => {
            if (d.section === "body" && d.column.index === 6) {
                const s = d.cell.raw;
                d.cell.styles.textColor = s === "paid" ? [22, 163, 74] : s === "partial" ? [217, 119, 6] : [220, 38, 38];
            }
        },
    });

    let y = doc.lastAutoTable.finalY + 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30);
    doc.text(`Due now (already payable): ${money(totals.dueNow)}`, 12, y);

    if (receipts.length) {
        autoTable(doc, {
            startY: y + 5,
            head: [["Receipt No.", "Date", "Mode", "Reference", "Amount"]],
            body: receipts.map((r) => [
                r.receiptNo, fmtDateTime(r.paymentDate), MODE_LABELS[r.paymentMode] || r.paymentMode, r.referenceNo || "-", money(r.totalAmount),
            ]),
            theme: "striped",
            margin: { left: 10, right: 10 },
            headStyles: { fillColor: [100, 116, 139], textColor: 255, fontSize: 8.5 },
            bodyStyles: { fontSize: 8.5 },
            columnStyles: { 4: { halign: "right" } },
        });
    }

    return doc;
};

/* ---------- actions ---------- */
export const downloadReceiptPdf = (receipt, school) =>
    buildReceiptPdf(receipt, school).save(`${receipt.receiptNo}.pdf`);

export const printReceiptPdf = (receipt, school) => openForPrint(buildReceiptPdf(receipt, school));

export const downloadStatementPdf = (data) =>
    buildStatementPdf(data).save(`Statement-${(data.student.name || "student").replace(/\s+/g, "_")}.pdf`);

export const printStatementPdf = (data) => openForPrint(buildStatementPdf(data));

/** Opens the PDF in a new tab and triggers the browser print dialog. */
function openForPrint(doc) {
    doc.autoPrint();
    const url = doc.output("bloburl");
    const win = window.open(url, "_blank");
    if (!win) {
        // popup blocked: fall back to download
        doc.save("document.pdf");
    }
}
