import type { InvoiceItem } from "@workspace/api-client-react";

interface InvoicePDFProps {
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

const GOLD = "#c9a84c";
const DARK = "#1a1a1a";

export function InvoicePDF({
  invoiceNumber,
  issueDate,
  dueDate,
  companyName,
  employeeName,
  totalAmount,
  paidAmount,
  items,
  notes,
}: InvoicePDFProps) {
  const billTo = companyName ?? employeeName ?? "—";
  const balance = Math.max(0, totalAmount - paidAmount);
  const isPaid = paidAmount >= totalAmount;

  return (
    <div
      id="invoice-print-area"
      style={{
        fontFamily: "Arial, Helvetica, sans-serif",
        background: "#f9f8f4",
        width: "794px",
        minWidth: "794px",
        minHeight: "1100px",
        boxSizing: "border-box",
        color: DARK,
        position: "relative",
      }}
    >
      {/* ─── HEADER ─────────────────────────────────── */}
      <table style={{ width: "794px", borderCollapse: "collapse", tableLayout: "fixed" }}>
        <tbody>
          <tr>
            {/* Left: Logo + brand */}
            <td
              style={{
                width: "440px",
                background: "#ffffff",
                padding: "28px 20px 24px 28px",
                verticalAlign: "middle",
              }}
            >
              <table style={{ borderCollapse: "collapse" }}>
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: "middle", paddingRight: "14px" }}>
                      <img
                        src="/hdo-logo.png"
                        alt="HDO"
                        width="78"
                        height="78"
                        style={{ display: "block", objectFit: "contain" }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    </td>
                    <td
                      style={{
                        verticalAlign: "middle",
                        borderLeft: `3px solid ${GOLD}`,
                        paddingLeft: "14px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "30px",
                          fontWeight: 900,
                          letterSpacing: "3px",
                          color: DARK,
                          lineHeight: "1",
                        }}
                      >
                        HDO
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          letterSpacing: "3px",
                          color: DARK,
                          marginTop: "3px",
                        }}
                      >
                        PRO SERVICES
                      </div>
                      <div
                        style={{
                          fontSize: "8px",
                          letterSpacing: "1px",
                          color: "#777",
                          marginTop: "5px",
                        }}
                      >
                        GOVERNMENT TRANSACTIONS
                      </div>
                      <div style={{ fontSize: "8px", letterSpacing: "1px", color: "#777" }}>
                        &amp; PRO SOLUTIONS
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>

            {/* Right: TAX INVOICE */}
            <td
              style={{
                width: "354px",
                background: DARK,
                borderLeft: `5px solid ${GOLD}`,
                padding: "24px 28px",
                verticalAlign: "top",
              }}
            >
              <div
                style={{
                  fontSize: "19px",
                  fontWeight: 900,
                  letterSpacing: "3px",
                  color: GOLD,
                  marginBottom: "14px",
                }}
              >
                TAX INVOICE
              </div>

              <div style={{ fontSize: "9px", color: "#aaa", marginBottom: "2px" }}>
                Invoice No.
              </div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 800,
                  color: "#fff",
                  borderBottom: "1px solid #444",
                  paddingBottom: "8px",
                  marginBottom: "10px",
                }}
              >
                {invoiceNumber}
              </div>

              <div style={{ fontSize: "9px", color: "#aaa", marginBottom: "2px" }}>Date</div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "#fff",
                  borderBottom: "1px solid #444",
                  paddingBottom: "8px",
                  marginBottom: dueDate ? "10px" : "0",
                }}
              >
                {issueDate}
              </div>

              {dueDate && (
                <>
                  <div style={{ fontSize: "9px", color: "#aaa", marginBottom: "2px" }}>
                    Due Date
                  </div>
                  <div
                    style={{
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#fff",
                      borderBottom: "1px solid #444",
                      paddingBottom: "8px",
                    }}
                  >
                    {dueDate}
                  </div>
                </>
              )}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Gold divider */}
      <div
        style={{ height: "4px", background: `linear-gradient(to right, ${GOLD}, ${DARK})` }}
      />

      {/* ─── BILL TO ─────────────────────────────────── */}
      <div style={{ padding: "20px 28px 16px" }}>
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing: "2px",
            color: GOLD,
            marginBottom: "6px",
          }}
        >
          BILL TO:
        </div>
        <div
          style={{
            fontSize: "18px",
            fontWeight: 700,
            borderBottom: `2px solid ${GOLD}`,
            paddingBottom: "8px",
            display: "inline-block",
            minWidth: "200px",
          }}
        >
          {billTo}
        </div>
      </div>

      {/* ─── ITEMS TABLE ──────────────────────────────── */}
      <div style={{ padding: "0 28px 20px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "36px" }} />
            <col />
            <col style={{ width: "52px" }} />
            <col style={{ width: "112px" }} />
            <col style={{ width: "112px" }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thStyle()}>#</th>
              <th style={{ ...thStyle(), textAlign: "left" }}>DESCRIPTION</th>
              <th style={thStyle()}>QTY</th>
              <th style={{ ...thStyle(), background: GOLD, color: DARK }}>
                UNIT PRICE
                <br />
                (AED)
              </th>
              <th style={{ ...thStyle(), background: "#b8943e", color: DARK }}>
                AMOUNT
                <br />
                (AED)
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr
                key={idx}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f4f3ee",
                  borderBottom: "1px solid #e8e6df",
                }}
              >
                <td style={tdStyle("center")}>{idx + 1}</td>
                <td style={tdStyle("left")}>
                  <div style={{ fontWeight: 500 }}>{item.serviceName}</div>
                  {(item.discount ?? 0) > 0 && (
                    <div style={{ fontSize: "11px", color: "#c0392b", marginTop: "2px" }}>
                      Discount: −AED{" "}
                      {(item.discount ?? 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })}
                    </div>
                  )}
                  {(item.surcharge ?? 0) > 0 && (
                    <div style={{ fontSize: "11px", color: "#27ae60", marginTop: "2px" }}>
                      Extra: +AED{" "}
                      {(item.surcharge ?? 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })}
                    </div>
                  )}
                </td>
                <td style={tdStyle("center")}>{item.quantity}</td>
                <td style={tdStyle("right")}>
                  {item.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td style={{ ...tdStyle("right"), fontWeight: 600 }}>
                  {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
            {/* Empty rows */}
            {Array.from({ length: Math.max(0, 4 - items.length) }).map((_, i) => (
              <tr
                key={`e${i}`}
                style={{
                  background: (items.length + i) % 2 === 0 ? "#ffffff" : "#f4f3ee",
                  borderBottom: "1px solid #e8e6df",
                }}
              >
                <td style={{ padding: "13px" }}>&nbsp;</td>
                <td />
                <td />
                <td />
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ─── TOTALS + PAYMENT INFO ───────────────────── */}
      <div
        style={{
          padding: "0 28px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "20px",
        }}
      >
        {/* Payment info */}
        <div style={{ flex: 1 }}>
          <div
            style={{
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "2px",
              color: GOLD,
              marginBottom: "8px",
            }}
          >
            PAYMENT INFORMATION
          </div>
          <div style={{ fontSize: "12px", color: "#555", lineHeight: "1.8" }}>
            Bank transfer or cash accepted
          </div>
        </div>

        {/* Totals */}
        <div style={{ minWidth: "260px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "9px 14px",
              background: "#fff",
              borderBottom: "1px solid #e8e6df",
              fontSize: "12px",
            }}
          >
            <span style={{ fontWeight: 600 }}>SUBTOTAL</span>
            <span>AED {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          {paidAmount > 0 && !isPaid && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "9px 14px",
                background: "#f4f3ee",
                borderBottom: "1px solid #e8e6df",
                fontSize: "12px",
                color: "#27ae60",
              }}
            >
              <span style={{ fontWeight: 600 }}>PAID</span>
              <span>AED {paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {paidAmount > 0 && !isPaid && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "9px 14px",
                background: "#fff9e6",
                borderBottom: "1px solid #e8e6df",
                fontSize: "12px",
                color: "#856404",
                fontWeight: 700,
              }}
            >
              <span>BALANCE DUE</span>
              <span>AED {balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "12px 14px",
              background: GOLD,
              fontSize: "14px",
              fontWeight: 900,
              color: DARK,
            }}
          >
            <span>TOTAL (AED)</span>
            <span>{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
      </div>

      {/* Notes */}
      {notes && (
        <div style={{ padding: "0 28px 16px" }}>
          <div
            style={{
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "2px",
              color: GOLD,
              marginBottom: "6px",
            }}
          >
            NOTES
          </div>
          <div
            style={{
              fontSize: "12px",
              color: "#555",
              background: "#fff",
              padding: "10px 14px",
              borderLeft: `3px solid ${GOLD}`,
            }}
          >
            {notes}
          </div>
        </div>
      )}

      {/* ─── FOOTER: Terms + Stamp ───────────────────── */}
      <div
        style={{
          padding: "16px 28px 32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        {/* Terms */}
        <div style={{ flex: 1 }}>
          <div
            style={{
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "2px",
              color: GOLD,
              marginBottom: "8px",
            }}
          >
            TERMS &amp; CONDITIONS
          </div>
          <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "10.5px", color: "#666", lineHeight: "2" }}>
            <li>Payment is due within 7 days from the invoice date.</li>
            <li>All government fees are non-refundable.</li>
            <li>This invoice is computer generated and does not require a signature.</li>
          </ul>
        </div>

        {/* Official Stamp */}
        <div
          style={{ marginLeft: "24px", flexShrink: 0, textAlign: "center" }}
        >
          <div
            style={{
              width: "100px",
              height: "100px",
              borderRadius: "50%",
              border: `3px solid ${GOLD}`,
              outline: `1px solid ${GOLD}`,
              outlineOffset: "4px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "9px",
              fontWeight: 800,
              color: GOLD,
              letterSpacing: "0.5px",
              textAlign: "center",
              lineHeight: "1.6",
              background: "rgba(201,168,76,0.06)",
              margin: "6px auto",
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 900 }}>HDO</div>
            <div>PRO SERVICES</div>
            <div
              style={{
                fontSize: "7px",
                marginTop: "2px",
                color: "#b8943e",
                letterSpacing: "1px",
              }}
            >
              ✦ OFFICIAL ✦
            </div>
          </div>
          <div style={{ fontSize: "8px", color: "#aaa", marginTop: "4px", letterSpacing: "1px" }}>
            AUTHORIZED STAMP
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div
        style={{
          height: "6px",
          background: `linear-gradient(to right, ${GOLD}, ${DARK})`,
        }}
      />
    </div>
  );
}

// ── helpers ──────────────────────────────────────────────
function thStyle(): React.CSSProperties {
  return {
    padding: "11px 8px",
    textAlign: "center",
    fontSize: "10px",
    letterSpacing: "1px",
    fontWeight: 800,
    background: DARK,
    color: "#fff",
  };
}

function tdStyle(align: "left" | "center" | "right" = "left"): React.CSSProperties {
  return {
    padding: "11px 8px",
    fontSize: "12px",
    textAlign: align,
    verticalAlign: "middle",
  };
}
