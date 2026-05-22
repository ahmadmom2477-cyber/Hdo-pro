import { useState } from "react";
import { Link } from "wouter";
import {
  useListInvoices, useCreateInvoice, useDeleteInvoice,
  useListCompanies, useListEmployees, useListServices,
  getListInvoicesQueryKey
} from "@workspace/api-client-react";
import type { InvoiceItem } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Trash2, FileSpreadsheet, Building2, User, ChevronRight, X } from "lucide-react";

function statusBadge(status: string) {
  if (status === "paid") return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Paid</Badge>;
  if (status === "partial") return <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">Partial</Badge>;
  return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-xs">Pending</Badge>;
}

function calcSubtotal(unitPrice: number, quantity: number, discount: number, surcharge: number): number {
  return Math.max(0, unitPrice * quantity - discount + surcharge);
}

export default function Invoices() {
  const qc = useQueryClient();
  const { data: invoices, isLoading } = useListInvoices();
  const { data: companies } = useListCompanies();
  const { data: employees } = useListEmployees();
  const { data: services } = useListServices();
  const createInvoice = useCreateInvoice();
  const deleteInvoice = useDeleteInvoice();

  const [showCreate, setShowCreate] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [invoiceFor, setInvoiceFor] = useState<"company" | "employee">("company");

  const [form, setForm] = useState({
    companyId: "", employeeId: "",
    paidAmount: "0",
    issueDate: new Date().toISOString().split("T")[0],
    dueDate: "", notes: ""
  });

  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [newServiceId, setNewServiceId] = useState("");

  const filtered = invoices?.filter(i => filterStatus === "all" || i.status === filterStatus);
  const totalAmount = items.reduce((s, it) => s + it.subtotal, 0);

  function addServiceItem() {
    if (!newServiceId) return;
    const svc = services?.find(s => s.id === parseInt(newServiceId));
    if (!svc) return;
    const price = parseFloat(String(svc.price));
    const existing = items.find(it => it.serviceId === svc.id);
    if (existing) {
      setItems(prev => prev.map(it =>
        it.serviceId === svc.id
          ? { ...it, quantity: it.quantity + 1, subtotal: calcSubtotal(it.unitPrice, it.quantity + 1, it.discount ?? 0, it.surcharge ?? 0) }
          : it
      ));
    } else {
      setItems(prev => [...prev, {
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

  function updateItem(idx: number, field: "unitPrice" | "quantity" | "discount" | "surcharge", val: string) {
    setItems(prev => prev.map((it, i) => {
      if (i !== idx) return it;
      const updated = { ...it, [field]: field === "quantity" ? Math.max(1, parseInt(val) || 1) : parseFloat(val) || 0 };
      return { ...updated, subtotal: calcSubtotal(updated.unitPrice, updated.quantity, updated.discount ?? 0, updated.surcharge ?? 0) };
    }));
  }

  function resetForm() {
    setForm({ companyId: "", employeeId: "", paidAmount: "0", issueDate: new Date().toISOString().split("T")[0], dueDate: "", notes: "" });
    setItems([]);
    setNewServiceId("");
    setInvoiceFor("company");
  }

  async function handleCreate() {
    const valid = invoiceFor === "company" ? !!form.companyId : !!form.employeeId;
    if (!valid || !form.issueDate || items.length === 0) return;
    await createInvoice.mutateAsync({
      data: {
        companyId: invoiceFor === "company" ? parseInt(form.companyId) : undefined,
        employeeId: invoiceFor === "employee" ? parseInt(form.employeeId) : undefined,
        totalAmount,
        paidAmount: parseFloat(form.paidAmount) || 0,
        issueDate: form.issueDate,
        dueDate: form.dueDate || undefined,
        notes: form.notes || undefined,
        items,
      }
    });
    qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
    setShowCreate(false);
    resetForm();
  }

  async function handleDelete() {
    if (deleteId == null) return;
    await deleteInvoice.mutateAsync({ id: deleteId });
    qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
    setDeleteId(null);
  }

  const canCreate = (invoiceFor === "company" ? !!form.companyId : !!form.employeeId) && items.length > 0 && !!form.issueDate;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Invoices</h1>
          <p className="text-muted-foreground mt-1 text-sm">Track payments and outstanding balances.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> New Invoice
        </Button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {["all","pending","partial","paid"].map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              filterStatus === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}</div>
      ) : filtered?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
          <FileSpreadsheet className="w-12 h-12 opacity-30" />
          <p className="text-sm">No invoices yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered?.map(inv => (
            <div key={inv.id} className="relative group">
              <Link href={`/invoices/${inv.id}`} className="block">
                <Card className="bg-card hover:border-primary/40 transition-all cursor-pointer pr-14">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileSpreadsheet className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{inv.invoiceNumber}</span>
                          {statusBadge(inv.status)}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          {inv.employeeId
                            ? <><User className="w-3 h-3" /><span className="truncate max-w-[140px]">{inv.employeeName}</span></>
                            : <><Building2 className="w-3 h-3" /><span className="truncate max-w-[140px]">{inv.companyName}</span></>
                          }
                          <span>· {inv.issueDate}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right hidden sm:block">
                        <div className="font-semibold text-sm">AED {inv.totalAmount.toLocaleString()}</div>
                        {(inv.outstandingAmount ?? 0) > 0 && (
                          <div className="text-xs text-red-400">AED {(inv.outstandingAmount ?? 0).toLocaleString()} due</div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
              <button
                onClick={e => { e.preventDefault(); setDeleteId(inv.id); }}
                className="absolute top-1/2 -translate-y-1/2 right-3 p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors z-10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Create Invoice Dialog */}
      <Dialog open={showCreate} onOpenChange={o => { if (!o) { setShowCreate(false); resetForm(); } }}>
        <DialogContent className="bg-card border-border max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Invoice</DialogTitle></DialogHeader>
          <div className="space-y-5 py-2">

            {/* For toggle */}
            <div className="space-y-1.5">
              <Label>Invoice For</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["company","employee"] as const).map(t => (
                  <button key={t} type="button" onClick={() => setInvoiceFor(t)}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                      invoiceFor === t ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
                    }`}
                  >
                    {t === "company" ? <><Building2 className="w-4 h-4" /> Company</> : <><User className="w-4 h-4" /> Employee</>}
                  </button>
                ))}
              </div>
            </div>

            {invoiceFor === "company" ? (
              <div className="space-y-1.5">
                <Label>Company</Label>
                <Select value={form.companyId} onValueChange={v => setForm(f => ({ ...f, companyId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {companies?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Employee</Label>
                <Select value={form.employeeId} onValueChange={v => setForm(f => ({ ...f, employeeId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {employees?.map(e => (
                      <SelectItem key={e.id} value={String(e.id)}>
                        {e.firstName} {e.lastName}{e.companyName ? ` (${e.companyName})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Service items */}
            <div className="space-y-3">
              <Label>Services</Label>
              <div className="flex gap-2">
                <Select value={newServiceId} onValueChange={setNewServiceId}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Pick a service…" /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {services?.map(s => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name} — AED {parseFloat(String(s.price)).toLocaleString()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" onClick={addServiceItem} disabled={!newServiceId}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>

              {items.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-4 border border-dashed border-border rounded-lg">
                  Add at least one service to create an invoice
                </div>
              ) : (
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={idx} className="bg-muted/30 border border-border rounded-lg p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{item.serviceName}</div>
                          {item.description && <div className="text-xs text-muted-foreground">{item.description}</div>}
                        </div>
                        <button onClick={() => setItems(p => p.filter((_, i) => i !== idx))} className="text-muted-foreground hover:text-destructive flex-shrink-0 mt-0.5">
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
                              onChange={e => updateItem(idx, field, e.target.value)}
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
                    <span className="text-sm text-muted-foreground font-medium">Total</span>
                    <span className="font-bold text-primary text-lg">
                      AED {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Issue Date</Label>
                <Input type="date" value={form.issueDate} onChange={e => setForm(f => ({ ...f, issueDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Due Date <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Amount Paid (AED)</Label>
              <Input type="number" min="0" step="0.01" value={form.paidAmount} onChange={e => setForm(f => ({ ...f, paidAmount: e.target.value }))} placeholder="0.00" />
            </div>
            <div className="space-y-1.5">
              <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowCreate(false); resetForm(); }}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!canCreate || createInvoice.isPending}>
              {createInvoice.isPending ? "Creating…" : `Create — AED ${totalAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId != null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete this invoice. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteInvoice.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
