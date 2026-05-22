import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { useGetInvoice } from "@workspace/api-client-react";
import type { InvoiceItem } from "@workspace/api-client-react";
import { InvoicePDF } from "@/components/invoice-pdf";

export default function InvoicePrint() {
  const [, params] = useRoute("/invoices/:id/print");
  const id = parseInt(params?.id ?? "0");
  const [printed, setPrinted] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: invoice, isLoading, isError } = useGetInvoice(id, {
    query: { enabled: !!id },
  } as any);

  // Auto-print once invoice loaded — wait for images
  useEffect(() => {
    if (!invoice || printed) return;
    const el = document.getElementById("invoice-print-area");
    if (!el) return;

    const imgs = Array.from(el.querySelectorAll("img")) as HTMLImageElement[];
    let done = 0;
    const total = imgs.length;

    function tryPrint() {
      setPrinted(true);
      window.print();
    }

    if (total === 0) {
      setTimeout(tryPrint, 400);
      return;
    }

    function onLoad() {
      done++;
      if (done >= total) setTimeout(tryPrint, 300);
    }

    imgs.forEach((img) => {
      if (img.complete) {
        onLoad();
      } else {
        img.addEventListener("load", onLoad, { once: true });
        img.addEventListener("error", onLoad, { once: true });
      }
    });
  }, [invoice, printed]);

  if (isLoading) {
    return (
      <div style={centered}>
        <div style={{ fontSize: "32px", marginBottom: "12px" }}>⏳</div>
        <div style={{ fontSize: "16px", color: "#555" }}>جاري تحميل الفاتورة...</div>
      </div>
    );
  }

  if (isError || !invoice) {
    return (
      <div style={centered}>
        <div style={{ fontSize: "32px", marginBottom: "12px" }}>❌</div>
        <div style={{ fontSize: "16px", color: "#c0392b", marginBottom: "16px" }}>
          تعذّر تحميل الفاتورة
        </div>
        <button onClick={() => window.location.reload()} style={btnStyle}>
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const invoiceItems = (invoice.items as InvoiceItem[]) ?? [];

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; padding: 0; }

        /* ── Screen only ── */
        @media screen {
          body { background: #6b6b6b; }
          #print-toolbar {
            position: fixed; top: 0; left: 0; right: 0; z-index: 9999;
            background: #1a1a1a;
            display: flex; align-items: center; justify-content: space-between;
            padding: 10px 16px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.4);
          }
          #invoice-wrapper {
            padding-top: 58px;
            display: flex; justify-content: center; min-height: 100vh;
          }
        }

        /* ── Print ── */
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          @page { margin: 0; size: A4 portrait; }
          #print-toolbar { display: none !important; }
          #invoice-wrapper { padding-top: 0 !important; }
        }
      `}</style>

      {/* Toolbar (screen only) */}
      <div id="print-toolbar">
        <span style={{ color: "#c9a84c", fontWeight: 700, fontFamily: "Arial, sans-serif", fontSize: "14px" }}>
          {invoice.invoiceNumber} — {invoice.companyName ?? invoice.employeeName}
        </span>
        <button onClick={() => window.print()} style={btnStyle}>
          🖨&nbsp; طباعة / Save as PDF
        </button>
      </div>

      {/* Invoice */}
      <div id="invoice-wrapper">
        <InvoicePDF
          invoiceNumber={invoice.invoiceNumber ?? ""}
          issueDate={invoice.issueDate}
          dueDate={invoice.dueDate}
          companyName={invoice.companyName}
          employeeName={invoice.employeeName}
          totalAmount={invoice.totalAmount}
          paidAmount={invoice.paidAmount}
          items={invoiceItems}
          notes={invoice.notes}
        />
      </div>
    </>
  );
}

const centered: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "100vh",
  fontFamily: "Arial, sans-serif",
  textAlign: "center",
  padding: "20px",
};

const btnStyle: React.CSSProperties = {
  background: "#c9a84c",
  color: "#1a1a1a",
  border: "none",
  padding: "10px 24px",
  borderRadius: "8px",
  fontWeight: 800,
  cursor: "pointer",
  fontSize: "14px",
  fontFamily: "Arial, sans-serif",
  letterSpacing: "0.5px",
};
