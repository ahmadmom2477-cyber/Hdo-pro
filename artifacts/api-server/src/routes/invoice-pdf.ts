import { Router } from "express";
import PDFDocument from "pdfkit";
import { db, invoicesTable, companiesTable, employeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import * as path from "path";
import * as fs from "fs";

const router = Router();

interface InvoiceItem {
  serviceId?: number;
  serviceName: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  surcharge?: number;
  subtotal: number;
}

// Resolve public asset path from various CWD contexts
function resolveAsset(filename: string): string | null {
  const candidates = [
    path.join(process.cwd(), "artifacts", "hdo-pro", "public", filename),
    path.join(process.cwd(), "..", "hdo-pro", "public", filename),
    path.join(process.cwd(), "public", filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const GOLD  = "#c9a84c";
const GOLD2 = "#b8943e";
const DARK  = "#1a1a1a";
const WHITE = "#ffffff";
const LIGHT = "#f4f3ee";
const BG    = "#f9f8f4";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M      = 28;            // side margin
const CW     = PAGE_W - M * 2; // content width

router.get("/invoices/:id/pdf", async (req, res) => {
  const id = parseInt(req.params.id ?? "");
  if (isNaN(id)) return void res.status(400).json({ error: "Invalid ID" });

  const rows = await db
    .select({
      inv:        invoicesTable,
      companyName: companiesTable.name,
      empFirst:   employeesTable.firstName,
      empLast:    employeesTable.lastName,
    })
    .from(invoicesTable)
    .leftJoin(companiesTable, eq(invoicesTable.companyId, companiesTable.id))
    .leftJoin(employeesTable, eq(invoicesTable.employeeId, employeesTable.id))
    .where(eq(invoicesTable.id, id))
    .limit(1);

  if (!rows.length) return void res.status(404).json({ error: "Invoice not found" });

  const row   = rows[0]!;
  const inv   = row.inv;
  const total = parseFloat(inv.totalAmount);
  const paid  = parseFloat(String(inv.paidAmount));
  const bal   = Math.max(0, total - paid);
  const isPaid = paid >= total;
  const billTo = row.companyName ?? (row.empFirst && row.empLast ? `${row.empFirst} ${row.empLast}` : "—");
  const items  = (inv.items as unknown as InvoiceItem[]) ?? [];
  const invNum = inv.invoiceNumber ?? "INV-0000000";

  const logoPath  = resolveAsset("hdo-logo.png");
  const stampPath = resolveAsset("hdo-stamp-square.png");

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${invNum}.pdf"`,
  );

  // Build PDF
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  doc.pipe(res);

  // ── HEADER ──────────────────────────────────────
  const HEADER_H = 108;
  const LEFT_W   = 358;
  const RIGHT_W  = PAGE_W - LEFT_W;

  // Left panel (white)
  doc.rect(0, 0, LEFT_W, HEADER_H).fill(WHITE);

  // Logo
  if (logoPath) {
    try { doc.image(logoPath, 18, 16, { width: 68, height: 68 }); } catch { /* skip */ }
  }

  // Vertical gold divider
  doc.rect(96, 20, 3, 52).fill(GOLD);

  // Brand text
  doc.fillColor(DARK).font("Helvetica-Bold").fontSize(24)
     .text("HDO", 108, 22, { lineBreak: false });
  doc.fontSize(9).text("PRO SERVICES", 108, 50, { lineBreak: false, characterSpacing: 2 });
  doc.fillColor("#777").font("Helvetica").fontSize(7)
     .text("GOVERNMENT TRANSACTIONS", 108, 63, { lineBreak: false });
  doc.text("& PRO SOLUTIONS", 108, 73, { lineBreak: false });

  // Right panel (dark)
  doc.rect(LEFT_W, 0, RIGHT_W, HEADER_H).fill(DARK);
  doc.rect(LEFT_W, 0, 4, HEADER_H).fill(GOLD); // left gold stripe

  const rx = LEFT_W + 14;
  doc.fillColor(GOLD).font("Helvetica-Bold").fontSize(15)
     .text("TAX INVOICE", rx, 14, { lineBreak: false, characterSpacing: 2 });

  doc.fillColor("#aaa").font("Helvetica").fontSize(8).text("Invoice No.", rx, 38);
  doc.fillColor(WHITE).font("Helvetica-Bold").fontSize(12)
     .text(invNum, rx, 48, { lineBreak: false });
  doc.moveTo(rx, 64).lineTo(PAGE_W - 14, 64).strokeColor("#444").lineWidth(0.5).stroke();

  doc.fillColor("#aaa").font("Helvetica").fontSize(8).text("Date", rx, 68);
  doc.fillColor(WHITE).font("Helvetica-Bold").fontSize(12)
     .text(inv.issueDate, rx, 78, { lineBreak: false });

  if (inv.dueDate) {
    // If due date exists, compress and show both
  }

  // ── GOLD BAR ─────────────────────────────────────
  doc.rect(0, HEADER_H, PAGE_W, 4).fill(GOLD);

  let y = HEADER_H + 4 + 16;

  // ── BILL TO ──────────────────────────────────────
  doc.fillColor(GOLD).font("Helvetica-Bold").fontSize(9)
     .text("BILL TO:", M, y, { characterSpacing: 2 });
  y += 13;
  doc.fillColor(DARK).font("Helvetica-Bold").fontSize(16)
     .text(billTo, M, y, { lineBreak: false });
  y += 20;
  doc.moveTo(M, y).lineTo(M + 180, y).strokeColor(GOLD).lineWidth(2).stroke();
  y += 13;

  // ── ITEMS TABLE ──────────────────────────────────
  const COL = {
    num:  28,
    qty:  36,
    unit: 88,
    amt:  88,
    get desc() { return CW - this.num - this.qty - this.unit - this.amt; },
  };
  const TH_H = 24;

  // Header row
  let cx = M;
  doc.rect(cx, y, COL.num, TH_H).fill(DARK);
  doc.rect(cx + COL.num, y, COL.desc, TH_H).fill(DARK);
  doc.rect(cx + COL.num + COL.desc, y, COL.qty, TH_H).fill(DARK);
  doc.rect(cx + COL.num + COL.desc + COL.qty, y, COL.unit, TH_H).fill(GOLD);
  doc.rect(cx + COL.num + COL.desc + COL.qty + COL.unit, y, COL.amt, TH_H).fill(GOLD2);

  const thY = y + 8;
  doc.fillColor(WHITE).font("Helvetica-Bold").fontSize(8);
  doc.text("#", cx, thY, { width: COL.num, align: "center" });
  doc.text("DESCRIPTION", cx + COL.num + 5, thY, { width: COL.desc });
  doc.text("QTY", cx + COL.num + COL.desc, thY, { width: COL.qty, align: "center" });
  doc.fillColor(DARK).text("UNIT PRICE\n(AED)", cx + COL.num + COL.desc + COL.qty + 4, y + 4, { width: COL.unit - 8, align: "center" });
  doc.text("AMOUNT\n(AED)", cx + COL.num + COL.desc + COL.qty + COL.unit + 4, y + 4, { width: COL.amt - 8, align: "center" });

  y += TH_H;

  // Item rows
  for (let i = 0; i < items.length; i++) {
    const item   = items[i]!;
    const hasSub = (item.discount ?? 0) > 0 || (item.surcharge ?? 0) > 0;
    const rowH   = hasSub ? 38 : 26;
    const bg     = i % 2 === 0 ? WHITE : LIGHT;

    doc.rect(M, y, CW, rowH).fill(bg);
    doc.moveTo(M, y + rowH).lineTo(M + CW, y + rowH).strokeColor("#e8e6df").lineWidth(0.5).stroke();

    const ry = y + (hasSub ? 6 : 8);
    doc.fillColor(DARK).font("Helvetica").fontSize(10);
    doc.text(String(i + 1), M, ry, { width: COL.num, align: "center" });
    doc.font("Helvetica-Bold").text(item.serviceName, M + COL.num + 5, ry, { width: COL.desc - 10 });

    if ((item.discount ?? 0) > 0) {
      doc.fillColor("#c0392b").font("Helvetica").fontSize(8)
         .text(`Discount: −AED ${(item.discount ?? 0).toFixed(2)}`, M + COL.num + 5, y + 20, { width: COL.desc - 10 });
    }
    if ((item.surcharge ?? 0) > 0) {
      doc.fillColor("#27ae60").font("Helvetica").fontSize(8)
         .text(`Extra: +AED ${(item.surcharge ?? 0).toFixed(2)}`, M + COL.num + 5, y + 20, { width: COL.desc - 10 });
    }

    doc.fillColor(DARK).font("Helvetica").fontSize(10);
    const descEnd = M + COL.num + COL.desc;
    doc.text(String(item.quantity), descEnd, ry, { width: COL.qty, align: "center" });
    doc.text(item.unitPrice.toFixed(2), descEnd + COL.qty + 4, ry, { width: COL.unit - 8, align: "right" });
    doc.font("Helvetica-Bold")
       .text(item.subtotal.toFixed(2), descEnd + COL.qty + COL.unit + 4, ry, { width: COL.amt - 8, align: "right" });

    y += rowH;
  }

  y += 14;

  // ── TOTALS + STAMP ───────────────────────────────
  const TOT_W = 240;
  const totX  = PAGE_W - M - TOT_W;

  // Subtotal
  doc.rect(totX, y, TOT_W, 24).fill(WHITE);
  doc.moveTo(totX, y + 24).lineTo(totX + TOT_W, y + 24).strokeColor("#e8e6df").lineWidth(0.5).stroke();
  doc.fillColor(DARK).font("Helvetica-Bold").fontSize(11).text("SUBTOTAL", totX + 12, y + 7, { width: 110 });
  doc.font("Helvetica").text(`AED ${total.toFixed(2)}`, totX + 12, y + 7, { width: TOT_W - 24, align: "right" });
  y += 24;

  if (paid > 0 && !isPaid) {
    doc.rect(totX, y, TOT_W, 24).fill(LIGHT);
    doc.moveTo(totX, y + 24).lineTo(totX + TOT_W, y + 24).strokeColor("#e8e6df").lineWidth(0.5).stroke();
    doc.fillColor("#27ae60").font("Helvetica-Bold").fontSize(11).text("PAID", totX + 12, y + 7, { width: 110 });
    doc.font("Helvetica").text(`AED ${paid.toFixed(2)}`, totX + 12, y + 7, { width: TOT_W - 24, align: "right" });
    y += 24;

    doc.rect(totX, y, TOT_W, 24).fill("#fff9e6");
    doc.moveTo(totX, y + 24).lineTo(totX + TOT_W, y + 24).strokeColor("#e8e6df").lineWidth(0.5).stroke();
    doc.fillColor("#856404").font("Helvetica-Bold").fontSize(11).text("BALANCE DUE", totX + 12, y + 7, { width: 110 });
    doc.text(`AED ${bal.toFixed(2)}`, totX + 12, y + 7, { width: TOT_W - 24, align: "right" });
    y += 24;
  }

  // Total (gold)
  doc.rect(totX, y, TOT_W, 30).fill(GOLD);
  doc.fillColor(DARK).font("Helvetica-Bold").fontSize(13)
     .text("TOTAL (AED)", totX + 12, y + 9, { width: 120 });
  doc.text(total.toFixed(2), totX + 12, y + 9, { width: TOT_W - 24, align: "right" });
  y += 30;

  // Stamp — directly below TOTAL, centered in totals column
  if (stampPath) {
    const stampSize = 88;
    const stampX    = totX + (TOT_W - stampSize) / 2;
    try {
      doc.image(stampPath, stampX, y + 6, { width: stampSize, height: stampSize });
    } catch { /* skip if image fails */ }
  }

  // ── TERMS ────────────────────────────────────────
  const termsY = PAGE_H - 80;
  doc.fillColor(GOLD).font("Helvetica-Bold").fontSize(9).text("TERMS & CONDITIONS", M, termsY, { characterSpacing: 2 });
  doc.fillColor("#666").font("Helvetica").fontSize(8)
     .text("• Payment is due within 7 days from the invoice date.", M, termsY + 13)
     .text("• All government fees are non-refundable.", M, termsY + 24)
     .text("• This invoice is computer generated and does not require a signature.", M, termsY + 35);

  // ── BOTTOM GOLD BAR ──────────────────────────────
  doc.rect(0, PAGE_H - 6, PAGE_W, 6).fill(GOLD);

  doc.end();
});

export default router;
