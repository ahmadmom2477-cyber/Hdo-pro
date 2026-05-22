import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import type { InvoiceItem } from "@workspace/api-client-react";

const GOLD = "#c9a84c";
const DARK = "#1a1a1a";
const BG = "#f9f8f4";
const WHITE = "#ffffff";
const LIGHT = "#f4f3ee";

const origin = typeof window !== "undefined" ? window.location.origin : "";
const LOGO_SRC = `${origin}/hdo-logo.png`;
const STAMP_SRC = `${origin}/hdo-stamp-square.png`;

const s = StyleSheet.create({
  page: {
    backgroundColor: BG,
  },

  /* ── Header ─────────────────────────────────────── */
  header: {
    flexDirection: "row",
  },
  headerLeft: {
    flex: 1,
    backgroundColor: WHITE,
    padding: 24,
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    width: 64,
    height: 64,
  },
  brandDivider: {
    width: 3,
    height: 52,
    backgroundColor: GOLD,
    marginHorizontal: 12,
  },
  brandHdo: {
    fontSize: 26,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 3,
    color: DARK,
    lineHeight: 1,
  },
  brandSub: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 2,
    color: DARK,
    marginTop: 3,
  },
  brandTagline: {
    fontSize: 7,
    color: "#777",
    letterSpacing: 1,
    marginTop: 3,
  },
  headerRight: {
    width: 215,
    backgroundColor: DARK,
    borderLeftWidth: 4,
    borderLeftColor: GOLD,
    padding: 18,
  },
  taxLabel: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 3,
    color: GOLD,
    marginBottom: 12,
  },
  fieldLbl: {
    fontSize: 8,
    color: "#aaa",
    marginBottom: 2,
  },
  fieldVal: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: WHITE,
    borderBottomWidth: 1,
    borderBottomColor: "#444",
    paddingBottom: 6,
    marginBottom: 8,
  },
  fieldValLast: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: WHITE,
    paddingBottom: 4,
  },

  /* ── Gold bar ────────────────────────────────────── */
  goldBar: {
    height: 4,
    backgroundColor: GOLD,
  },

  /* ── Content ─────────────────────────────────────── */
  body: {
    padding: "14 26 0",
  },

  /* ── Bill to ─────────────────────────────────────── */
  billLbl: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 2,
    color: GOLD,
    marginBottom: 4,
  },
  billName: {
    fontSize: 17,
    fontFamily: "Helvetica-Bold",
    color: DARK,
    borderBottomWidth: 2,
    borderBottomColor: GOLD,
    paddingBottom: 5,
    marginBottom: 12,
  },

  /* ── Table ───────────────────────────────────────── */
  th: {
    padding: "9 5",
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1,
    backgroundColor: DARK,
    color: WHITE,
    textAlign: "center",
  },
  thGold: {
    padding: "9 5",
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1,
    backgroundColor: GOLD,
    color: DARK,
    textAlign: "center",
  },
  thDark: {
    padding: "9 5",
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1,
    backgroundColor: "#b8943e",
    color: DARK,
    textAlign: "center",
  },

  /* ── Totals block (right column) ─────────────────── */
  totRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: "9 12",
    borderBottomWidth: 1,
    borderBottomColor: "#e8e6df",
    backgroundColor: WHITE,
  },
  totRowPaid: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: "9 12",
    borderBottomWidth: 1,
    borderBottomColor: "#e8e6df",
    backgroundColor: LIGHT,
  },
  totRowBalance: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: "9 12",
    borderBottomWidth: 1,
    borderBottomColor: "#e8e6df",
    backgroundColor: "#fff9e6",
  },
  totFinal: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: "11 12",
    backgroundColor: GOLD,
  },
  totTxt: { fontSize: 11, color: DARK },
  totBold: { fontSize: 11, fontFamily: "Helvetica-Bold", color: DARK },
  totFinalTxt: { fontSize: 13, fontFamily: "Helvetica-Bold", color: DARK },

  /* ── Bottom section (terms + stamp) ─────────────── */
  bottomSection: {
    flexDirection: "row",
    padding: "16 26 0",
    marginTop: 4,
  },
  termsBlock: {
    flex: 1,
    marginRight: 16,
  },
  termsLbl: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 2,
    color: GOLD,
    marginBottom: 6,
  },
  termItem: {
    fontSize: 9,
    color: "#666",
    marginBottom: 4,
    lineHeight: 1.5,
  },
  stampBlock: {
    width: 100,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  stampImg: {
    width: 100,
    height: 100,
  },
  stampCaption: {
    fontSize: 7,
    color: "#aaa",
    letterSpacing: 1,
    marginTop: 3,
    textAlign: "center",
  },

  /* ── Bottom bar ──────────────────────────────────── */
  bottomBar: {
    height: 6,
    backgroundColor: GOLD,
    marginTop: 20,
  },
});

export interface InvoiceDocumentProps {
  invoiceNumber: string;
  issueDate: string;
  dueDate?: string | null;
  companyName?: string | null;
  employeeName?: string | null;
  totalAmount: number;
  paidAmount: number;
  items: InvoiceItem[];
  notes?: string | null;
}

export function InvoiceDocument({
  invoiceNumber,
  issueDate,
  dueDate,
  companyName,
  employeeName,
  totalAmount,
  paidAmount,
  items,
  notes,
}: InvoiceDocumentProps) {
  const billTo = companyName ?? employeeName ?? "—";
  const balance = Math.max(0, totalAmount - paidAmount);
  const isPaid = paidAmount >= totalAmount;

  return (
    <Document title={invoiceNumber} author="HDO PRO SERVICES" creator="HDO PRO SERVICES">
      <Page size="A4" style={s.page}>

        {/* ── HEADER ─────────────────────────────────── */}
        <View style={s.header}>
          <View style={s.headerLeft}>
            <Image src={LOGO_SRC} style={s.logo} />
            <View style={s.brandDivider} />
            <View>
              <Text style={s.brandHdo}>HDO</Text>
              <Text style={s.brandSub}>PRO SERVICES</Text>
              <Text style={s.brandTagline}>GOVERNMENT TRANSACTIONS</Text>
              <Text style={s.brandTagline}>&amp; PRO SOLUTIONS</Text>
            </View>
          </View>
          <View style={s.headerRight}>
            <Text style={s.taxLabel}>TAX INVOICE</Text>
            <Text style={s.fieldLbl}>Invoice No.</Text>
            <Text style={s.fieldVal}>{invoiceNumber}</Text>
            <Text style={s.fieldLbl}>Date</Text>
            {dueDate ? (
              <Text style={s.fieldVal}>{issueDate}</Text>
            ) : (
              <Text style={s.fieldValLast}>{issueDate}</Text>
            )}
            {dueDate ? (
              <>
                <Text style={s.fieldLbl}>Due Date</Text>
                <Text style={s.fieldValLast}>{dueDate}</Text>
              </>
            ) : null}
          </View>
        </View>

        {/* Gold bar */}
        <View style={s.goldBar} />

        {/* ── BODY ───────────────────────────────────── */}
        <View style={s.body}>

          {/* Bill To */}
          <Text style={s.billLbl}>BILL TO:</Text>
          <Text style={s.billName}>{billTo}</Text>

          {/* Table header */}
          <View style={{ flexDirection: "row" }}>
            <View style={{ width: 28 }}><Text style={s.th}>#</Text></View>
            <View style={{ flex: 1 }}><Text style={[s.th, { textAlign: "left" }]}>DESCRIPTION</Text></View>
            <View style={{ width: 36 }}><Text style={s.th}>QTY</Text></View>
            <View style={{ width: 88 }}><Text style={s.thGold}>{"UNIT PRICE\n(AED)"}</Text></View>
            <View style={{ width: 88 }}><Text style={s.thDark}>{"AMOUNT\n(AED)"}</Text></View>
          </View>

          {/* Item rows */}
          {items.map((item, idx) => {
            const bg = idx % 2 === 0 ? WHITE : LIGHT;
            return (
              <View
                key={idx}
                style={{
                  flexDirection: "row",
                  borderBottomWidth: 1,
                  borderBottomColor: "#e8e6df",
                  backgroundColor: bg,
                }}
              >
                <View style={{ width: 28, padding: "9 4" }}>
                  <Text style={{ fontSize: 10, textAlign: "center", color: DARK }}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1, padding: "9 5" }}>
                  <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: DARK }}>
                    {item.serviceName}
                  </Text>
                  {(item.discount ?? 0) > 0 ? (
                    <Text style={{ fontSize: 9, color: "#c0392b", marginTop: 2 }}>
                      {"Discount: \u2212AED " + (item.discount ?? 0).toFixed(2)}
                    </Text>
                  ) : null}
                  {(item.surcharge ?? 0) > 0 ? (
                    <Text style={{ fontSize: 9, color: "#27ae60", marginTop: 2 }}>
                      {"Extra: +AED " + (item.surcharge ?? 0).toFixed(2)}
                    </Text>
                  ) : null}
                </View>
                <View style={{ width: 36, padding: "9 4" }}>
                  <Text style={{ fontSize: 10, textAlign: "center", color: DARK }}>{item.quantity}</Text>
                </View>
                <View style={{ width: 88, padding: "9 5" }}>
                  <Text style={{ fontSize: 10, textAlign: "right", color: DARK }}>
                    {item.unitPrice.toFixed(2)}
                  </Text>
                </View>
                <View style={{ width: 88, padding: "9 5" }}>
                  <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", textAlign: "right", color: DARK }}>
                    {item.subtotal.toFixed(2)}
                  </Text>
                </View>
              </View>
            );
          })}

          {/* ── TOTALS + STAMP ROW ──────────────────── */}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 12 }}>
            {/* Totals */}
            <View style={{ width: 240 }}>
              <View style={s.totRow}>
                <Text style={s.totBold}>SUBTOTAL</Text>
                <Text style={s.totTxt}>{"AED " + totalAmount.toFixed(2)}</Text>
              </View>
              {paidAmount > 0 && !isPaid ? (
                <View style={s.totRowPaid}>
                  <Text style={[s.totBold, { color: "#27ae60" }]}>PAID</Text>
                  <Text style={[s.totTxt, { color: "#27ae60" }]}>{"AED " + paidAmount.toFixed(2)}</Text>
                </View>
              ) : null}
              {paidAmount > 0 && !isPaid ? (
                <View style={s.totRowBalance}>
                  <Text style={[s.totBold, { color: "#856404" }]}>BALANCE DUE</Text>
                  <Text style={[s.totBold, { color: "#856404" }]}>{"AED " + balance.toFixed(2)}</Text>
                </View>
              ) : null}
              <View style={s.totFinal}>
                <Text style={s.totFinalTxt}>TOTAL (AED)</Text>
                <Text style={s.totFinalTxt}>{totalAmount.toFixed(2)}</Text>
              </View>

              {/* ── STAMP — directly below TOTAL ── */}
              <View style={s.stampBlock}>
                <Image src={STAMP_SRC} style={s.stampImg} />
                <Text style={s.stampCaption}>AUTHORIZED STAMP</Text>
              </View>
            </View>
          </View>

          {/* Notes */}
          {notes ? (
            <View
              style={{
                marginTop: 12,
                borderLeftWidth: 3,
                borderLeftColor: GOLD,
                padding: "8 12",
                backgroundColor: WHITE,
              }}
            >
              <Text style={s.billLbl}>NOTES</Text>
              <Text style={{ fontSize: 10, color: "#555" }}>{notes}</Text>
            </View>
          ) : null}
        </View>

        {/* ── BOTTOM: Terms ──────────────────────────── */}
        <View style={s.bottomSection}>
          <View style={s.termsBlock}>
            <Text style={s.termsLbl}>TERMS &amp; CONDITIONS</Text>
            <Text style={s.termItem}>
              {"• Payment is due within 7 days from the invoice date."}
            </Text>
            <Text style={s.termItem}>
              {"• All government fees are non-refundable."}
            </Text>
            <Text style={s.termItem}>
              {"• This invoice is computer generated and does not require a signature."}
            </Text>
          </View>
        </View>

        {/* Bottom bar */}
        <View style={s.bottomBar} />

      </Page>
    </Document>
  );
}
