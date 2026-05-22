import { useState } from "react";
import { useRoute, Link } from "wouter";
import {
  useGetInvoice, useUpdateInvoice, useListServices,
  getGetInvoiceQueryKey, getListInvoicesQueryKey
} from "@workspace/api-client-react";
import type { InvoiceItem } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Pencil, Building2, User, FileSpreadsheet, Plus, X, Download, Loader2, Printer } from "lucide-react";
import { InvoicePDF } from "@/components/invoice-pdf";

function statusBadge(status: string) {
  if (status === "paid") return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Paid</Badge>;
  if (status === "partial") return <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">Partial</Badge>;
  return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">Pending</Badge>;
}

function calcSubtotal(unitPrice: number, quantity: number, discount: number, surcharge: number): number {
  return Math.max(0, unitPrice * quantity - discount + surcharge);
}

export default function InvoiceDetail() {
  const [, params] = useRoute("/invoices/:id");
  const id = parseInt(params?.id ?? "0");
  const qc = useQueryClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: invoice, isLoading } = useGetInvoice(id, { query: { enabled: !!id } } as any);
  const { data: services } = useListServices();
  const updateInvoice = useUpdateInvoice();

  const [showPayment, setShowPayment] = useState(false);
  const [editPaid, setEditPaid] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [showItems, setShowItems] = useState(false);
  const [editItems, setEditItems] = useState<InvoiceItem[]>([]);
  const [newServiceId, setNewServiceId] = useState("");

  const [showPreview, setShowPreview] = useState(false);

  function openPayment() {
    setEditPaid(String(invoice?.paidAmount ?? 0));
    setEditStatus(invoice?.status ?? "pending");
    setEditNotes(invoice?.notes ?? "");
    setShowPayment(true);
  }

  function openItems() {
    setEditItems((invoice?.items as InvoiceItem[] ?? []).map(it => ({ ...it })));
    setShowItems(true);
  }

  async function handlePaymentUpdate() {
    const paid = parseFloat(editPaid) || 0;
    const total = invoice?.totalAmount ?? 0;
    let status = editStatus;
    if (!editStatus || editStatus === invoice?.status) {
      if (paid >= total) status = "paid";
      else if (paid > 0) status = "partial";
      else status = "pending";
    }
    await updateInvoice.mutateAsync({
      id,
      data: { paidAmount: paid, status: status as "pending" | "partial" | "paid", notes: editNotes || undefined }
    });
    qc.invalidateQueries({ queryKey: getGetInvoiceQueryKey(id) });
    qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
    setShowPayment(false);
  }

  function addServiceToEdit() {
    if (!newServiceId) return;
    const svc = services?.find(s => s.id === parseInt(newServiceId));
    if (!svc) return;
    const price = parseFloat(String(svc.price));
    const existing = editItems.find(it => it.serviceId === svc.id);
    if (existing) {
      setEditItems(prev => prev.map(it =>
        it.serviceId === svc.id
          ? { ...it, quantity: it.quantity + 1, subtotal: calcSubtotal(it.unitPrice, it.quantity + 1, it.discount ?? 0, it.surcharge ?? 0) }
          : it
      ));
    } else {
      setEditItems(prev => [...prev, {
        serviceId: svc.id,
        serviceName: svc.name,
        description: svc.description ?? undefined,
        quantity: 1,
        unitPrice: price,
        discount: 0,
        surcharge: 0,
        subtotal: price,
      }]);
    }
    setNewServiceId("");
  }

  function updateEditItem(idx: number, field: "unitPrice" | "quantity" | "discount" | "surcharge", val: string) {
    setEditItems(prev => prev.map((it, i) => {
      if (i !== idx) return it;
      const updated = { ...it, [field]: field === "quantity" ? Math.max(1, parseInt(val) || 1) : parseFloat(val) || 0 };
      return { ...updated, subtotal: calcSubtotal(updated.unitPrice, updated.quantity, updated.discount ?? 0, updated.surcharge ?? 0) };
    }));
  }

  async function handleItemsUpdate() {
    const newTotal = editItems.reduce((s, it) => s + it.subtotal, 0);
    const paid = invoice?.paidAmount ?? 0;
    let status: "pending" | "partial" | "paid" = "pending";
    if (paid >= newTotal) status = "paid";
    else if (paid > 0) status = "partial";
    await updateInvoice.mutateAsync({ id, data: { items: editItems, totalAmount: newTotal, status } });
    qc.invalidateQueries({ queryKey: getGetInvoiceQueryKey(id) });
    qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
    setShowItems(false);
  }

  if (isLoading) return <div className="p-8 text-muted-foreground">Loading…</div>;
  if (!invoice) return <div className="p-8 text-muted-foreground">Invoice not found.</div>;

  const paidPercent = Math.min(100, invoice.totalAmount > 0 ? (invoice.paidAmount / invoice.totalAmount) * 100 : 0);
  const invoiceItems = (invoice.items as InvoiceItem[] ?? []);
  const editItemsTotal = editItems.reduce((s, it) => s + it.subtotal, 0);

  const docProps = {
    invoiceNumber: invoice.invoiceNumber ?? "",
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    companyName: invoice.companyName,
    employeeName: invoice.employeeName,
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.paidAmount,
    items: invoiceItems,
    notes: invoice.notes,
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/invoices">
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
        </Link>
      </div>

      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <FileSpreadsheet className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-semibold">{invoice.invoiceNumber}</h1>
            {statusBadge(invoice.status)}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground mt-2 text-sm flex-wrap">
            {invoice.employeeId
              ? <><User className="w-4 h-4" /><span>{invoice.employeeName}</span></>
              : <><Building2 className="w-4 h-4" /><span>{invoice.companyName}</span></>
            }
            <span>·</span>
            <span>Issued {invoice.issueDate}</span>
            {invoice.dueDate && <><span>·</span><span>Due {invoice.dueDate}</span></>}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 flex-wrap items-center">
          {/* Preview button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPreview(true)}
            className="gap-1.5 border-primary/30 text-muted-foreground hover:text-foreground"
          >
            <Printer className="w-3.5 h-3.5" /> Preview
          </Button>

          {/* Direct server-side PDF download — works on all browsers & iOS */}
          <a
            href={`/api/invoices/${id}/pdf`}
            download={`${invoice.invoiceNumber ?? "invoice"}.pdf`}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-amber-500/50 text-amber-400 hover:bg-amber-500/10 text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> تنزيل PDF
          </a>

          <Button variant="outline" size="sm" onClick={openItems} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Edit Items
          </Button>
          <Button variant="outline" size="sm" onClick={openPayment} className="gap-1.5">
            <Pencil className="w-3.5 h-3.5" /> Payment
          </Button>
        </div>
      </div>

      {/* Amounts */}
      <div className="grid gap-4 grid-cols-3">
        <Card className="bg-card border-primary/20">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground mb-1">Total</div>
            <div className="text-xl font-bold text-primary">AED {invoice.totalAmount.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-emerald-500/20">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground mb-1">Paid</div>
            <div className="text-xl font-bold text-emerald-400">AED {invoice.paidAmount.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-red-500/20">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground mb-1">Outstanding</div>
            <div className="text-xl font-bold text-red-400">AED {(invoice.outstandingAmount ?? 0).toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Progress */}
      <Card className="bg-card">
        <CardContent className="p-4">
          <div className="flex justify-between text-xs text-muted-foreground mb-2">
            <span>Payment progress</span>
            <span>{paidPercent.toFixed(0)}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all duration-500 rounded-full" style={{ width: `${paidPercent}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* Line items */}
      {invoiceItems.length > 0 && (
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Services</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-0 divide-y divide-border">
              {invoiceItems.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-3 gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{item.serviceName}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      AED {item.unitPrice.toLocaleString()} × {item.quantity}
                      {(item.discount ?? 0) > 0 && <span className="text-red-400"> − AED {(item.discount ?? 0).toLocaleString()}</span>}
                      {(item.surcharge ?? 0) > 0 && <span className="text-emerald-400"> + AED {(item.surcharge ?? 0).toLocaleString()}</span>}
                    </div>
                  </div>
                  <div className="font-semibold text-sm flex-shrink-0">
                    AED {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              ))}
              <div className="flex justify-between pt-3">
                <span className="font-semibold text-sm">Total</span>
                <span className="font-bold text-primary">AED {invoice.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {invoice.notes && (
        <Card className="bg-card">
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Notes</CardTitle></CardHeader>
          <CardContent><p className="text-sm">{invoice.notes}</p></CardContent>
        </Card>
      )}

      {/* ── Invoice Preview Dialog ─────────────────────── */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent
          className="bg-white border-border max-h-[95vh] p-0 overflow-hidden"
          style={{ width: "860px", maxWidth: "95vw" }}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between bg-gray-100 border-b border-gray-200 px-4 py-2">
            <span className="text-sm font-semibold text-gray-700">Invoice Preview</span>
            <div className="flex items-center gap-2">
              {/* Direct server-side PDF download */}
              <a
                href={`/api/invoices/${id}/pdf`}
                download={`${invoice.invoiceNumber ?? "invoice"}.pdf`}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> تنزيل PDF
              </a>
              <Button variant="ghost" size="sm" onClick={() => setShowPreview(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <div className="overflow-auto" style={{ maxHeight: "calc(95vh - 48px)" }}>
            <InvoicePDF {...docProps} />
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Update Payment Dialog ──────────────────────── */}
      <Dialog open={showPayment} onOpenChange={setShowPayment}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle>Update Payment</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Amount Paid (AED)</Label>
              <Input type="number" min="0" step="0.01" max={String(invoice.totalAmount)} value={editPaid} onChange={e => setEditPaid(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={editStatus} onValueChange={setEditStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="partial">Partial</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={editNotes} onChange={e => setEditNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayment(false)}>Cancel</Button>
            <Button onClick={handlePaymentUpdate} disabled={updateInvoice.isPending}>
              {updateInvoice.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Items Dialog ──────────────────────────── */}
      <Dialog open={showItems} onOpenChange={o => { if (!o) { setShowItems(false); } }}>
        <DialogContent className="bg-card border-border max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Services</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Select value={newServiceId} onValueChange={setNewServiceId}>
                <SelectTrigger className="flex-1"><SelectValue placeholder="Add a service…" /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {services?.map(s => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name} — AED {parseFloat(String(s.price)).toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" onClick={addServiceToEdit} disabled={!newServiceId}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {editItems.length === 0 ? (
              <div className="text-xs text-muted-foreground text-center py-4 border border-dashed border-border rounded-lg">
                No services. Add one above.
              </div>
            ) : (
              <div className="space-y-2">
                {editItems.map((item, idx) => (
                  <div key={idx} className="bg-muted/30 border border-border rounded-lg p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{item.serviceName}</div>
                      </div>
                      <button onClick={() => setEditItems(p => p.filter((_, i) => i !== idx))} className="text-muted-foreground hover:text-destructive">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { label: "Unit Price", field: "unitPrice" as const },
                        { label: "Qty", field: "quantity" as const },
                        { label: "Discount (AED)", field: "discount" as const },
                        { label: "Extra (AED)", field: "surcharge" as const },
                      ].map(({ label, field }) => (
                        <div key={field} className="space-y-1">
                          <div className="text-xs text-muted-foreground">{label}</div>
                          <Input
                            type="number" min={field === "quantity" ? "1" : "0"} step={field === "quantity" ? "1" : "0.01"}
                            value={item[field]}
                            onChange={e => updateEditItem(idx, field, e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <span className="text-sm font-semibold text-primary">
                        AED {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-2 border-t border-border">
                  <span className="text-sm text-muted-foreground font-medium">New Total</span>
                  <span className="font-bold text-primary text-lg">
                    AED {editItemsTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowItems(false)}>Cancel</Button>
            <Button onClick={handleItemsUpdate} disabled={editItems.length === 0 || updateInvoice.isPending}>
              {updateInvoice.isPending ? "Saving…" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
