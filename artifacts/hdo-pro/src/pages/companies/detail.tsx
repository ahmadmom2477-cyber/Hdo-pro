import { useState, useRef } from "react";
import { useRoute, Link } from "wouter";
import {
  useGetCompany, useUpdateCompany, useListEmployees, useListDocuments,
  useCreateDocument, useDeleteDocument,
  useListWalletTransactions, useDepositToWallet,
  getGetCompanyQueryKey, getListDocumentsQueryKey, getListWalletTransactionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ArrowLeft, Pencil, Users, FileText, Plus, Trash2, ExternalLink, Upload, Paperclip, X, Wallet, ArrowDownCircle, ArrowUpCircle, TrendingUp } from "lucide-react";
import { PhotoUploader } from "@/components/photo-uploader";

const DOC_TYPES = ["passport","visa","work_permit","emirates_id","labour_card","medical","insurance","other"];

function statusBadge(status: string) {
  if (status === "expired") return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">Expired</Badge>;
  if (status === "expiring_soon") return <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">Expiring Soon</Badge>;
  return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Active</Badge>;
}

async function uploadFile(file: File): Promise<string> {
  const res = await fetch("/api/storage/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "application/octet-stream" }),
  });
  if (!res.ok) throw new Error("Failed to get upload URL");
  const { uploadURL, objectPath } = await res.json();
  await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
  return objectPath as string;
}

export default function CompanyDetail() {
  const [, params] = useRoute("/companies/:id");
  const id = parseInt(params?.id ?? "0");
  const qc = useQueryClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: company, isLoading } = useGetCompany(id, { query: { enabled: !!id } } as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: employees } = useListEmployees({ companyId: id }, { query: { enabled: !!id } } as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: documents } = useListDocuments({ companyId: id }, { query: { enabled: !!id } } as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: walletTxns } = useListWalletTransactions(id, { query: { enabled: !!id } } as any);

  const updateCompany = useUpdateCompany();
  const createDocument = useCreateDocument();
  const deleteDocument = useDeleteDocument();
  const depositToWallet = useDepositToWallet();

  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const [showAddDoc, setShowAddDoc] = useState(false);
  const [docForm, setDocForm] = useState({ documentName: "", documentType: "other", expiryDate: "", notes: "" });
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<{ id: number; name: string } | null>(null);

  const [showDeposit, setShowDeposit] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositNote, setDepositNote] = useState("");

  function openEdit() {
    setEditName(company?.name ?? "");
    setEditDescription(company?.description ?? "");
    setShowEdit(true);
  }

  function resetDocForm() {
    setDocForm({ documentName: "", documentType: "other", expiryDate: "", notes: "" });
    setFileToUpload(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleUpdate() {
    await updateCompany.mutateAsync({ id, data: { name: editName, description: editDescription || undefined } });
    qc.invalidateQueries({ queryKey: getGetCompanyQueryKey(id) });
    setShowEdit(false);
  }

  async function handleLogoUploaded(objectPath: string) {
    await updateCompany.mutateAsync({ id, data: { logoUrl: objectPath } });
    qc.invalidateQueries({ queryKey: getGetCompanyQueryKey(id) });
  }

  async function handleAddDoc() {
    if (!docForm.documentName || !docForm.expiryDate) return;
    setUploading(true);
    try {
      let fileUrl: string | undefined;
      if (fileToUpload) fileUrl = await uploadFile(fileToUpload);
      await createDocument.mutateAsync({
        data: {
          companyId: id,
          documentName: docForm.documentName,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          documentType: docForm.documentType as any,
          expiryDate: docForm.expiryDate,
          notes: docForm.notes || undefined,
          fileUrl,
        }
      });
      qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({ companyId: id }) });
      setShowAddDoc(false);
      resetDocForm();
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDoc() {
    if (!deleteDocTarget) return;
    await deleteDocument.mutateAsync({ id: deleteDocTarget.id });
    qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({ companyId: id }) });
    setDeleteDocTarget(null);
  }

  async function handleDeposit() {
    const amount = parseFloat(depositAmount);
    if (!amount || amount <= 0) return;
    await depositToWallet.mutateAsync({ id, data: { amount, description: depositNote || undefined } });
    qc.invalidateQueries({ queryKey: getGetCompanyQueryKey(id) });
    qc.invalidateQueries({ queryKey: getListWalletTransactionsQueryKey(id) });
    setShowDeposit(false);
    setDepositAmount("");
    setDepositNote("");
  }

  if (isLoading) return <div className="p-8 text-muted-foreground">Loading...</div>;
  if (!company) return <div className="p-8 text-muted-foreground">Company not found.</div>;

  const companyDocs = documents?.filter(d => d.companyId === id && !d.employeeId) ?? [];
  const employeeDocs = documents?.filter(d => !!d.employeeId) ?? [];
  const walletBalance = (company as any).walletBalance ?? 0;
  const isPositive = walletBalance >= 0;

  const totalDeposits = walletTxns?.filter(t => t.type === "deposit").reduce((s, t) => s + t.amount, 0) ?? 0;
  const totalDeductions = walletTxns?.filter(t => t.type === "deduction").reduce((s, t) => s + t.amount, 0) ?? 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/companies">
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
        </Link>
      </div>

      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-5">
          <PhotoUploader
            currentUrl={company.logoUrl ?? null}
            onUploaded={handleLogoUploaded}
            size="lg"
            shape="square"
            placeholder={company.name[0] ?? "C"}
          />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{company.name}</h1>
            {company.description && <p className="text-muted-foreground mt-1">{company.description}</p>}
            <p className="text-xs text-muted-foreground mt-1">Click logo to update</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={openEdit} className="gap-2">
          <Pencil className="w-3.5 h-3.5" /> Edit
        </Button>
      </div>

      {/* Wallet Balance Card */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Card className={`bg-card border-2 ${isPositive ? "border-emerald-500/40" : "border-red-500/40"} col-span-1`}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Wallet className={`w-4 h-4 ${isPositive ? "text-emerald-400" : "text-red-400"}`} />
                <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Wallet Balance</span>
              </div>
              <Button size="sm" variant="outline" onClick={() => setShowDeposit(true)} className="gap-1.5 h-7 text-xs">
                <Plus className="w-3 h-3" /> Deposit
              </Button>
            </div>
            <div className={`text-2xl font-bold ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
              {isPositive ? "+" : ""}AED {Math.abs(walletBalance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            {!isPositive && <div className="text-xs text-red-400 mt-1">⚠ Outstanding balance</div>}
            {isPositive && walletBalance > 0 && <div className="text-xs text-emerald-400 mt-1">Available credit</div>}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ArrowDownCircle className="w-4 h-4 text-emerald-400" />
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Total Deposits</span>
            </div>
            <div className="text-xl font-bold text-emerald-400">
              AED {totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ArrowUpCircle className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Total Deductions</span>
            </div>
            <div className="text-xl font-bold text-amber-400">
              AED {totalDeductions.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transaction History */}
      {(walletTxns?.length ?? 0) > 0 && (
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" /> Transaction History ({walletTxns?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-0 divide-y divide-border max-h-64 overflow-y-auto">
              {walletTxns?.map(txn => (
                <div key={txn.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                      txn.type === "deposit" ? "bg-emerald-500/15" : "bg-amber-500/15"
                    }`}>
                      {txn.type === "deposit"
                        ? <ArrowDownCircle className="w-3.5 h-3.5 text-emerald-400" />
                        : <ArrowUpCircle className="w-3.5 h-3.5 text-amber-400" />
                      }
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{txn.description ?? (txn.type === "deposit" ? "Deposit" : "Deduction")}</div>
                      <div className="text-xs text-muted-foreground">{new Date(txn.createdAt).toLocaleDateString("en-AE", { day: "2-digit", month: "short", year: "numeric" })}</div>
                    </div>
                  </div>
                  <div className={`font-semibold text-sm flex-shrink-0 ${txn.type === "deposit" ? "text-emerald-400" : "text-amber-400"}`}>
                    {txn.type === "deposit" ? "+" : "−"}AED {txn.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Employees */}
      <Card className="bg-card">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" /> Employees ({employees?.length ?? 0})
          </CardTitle>
          <Link href={`/employees?companyId=${id}`}>
            <Button variant="ghost" size="sm" className="text-xs text-primary hover:text-primary/80">View All</Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {employees?.slice(0, 5).map(emp => (
              <Link key={emp.id} href={`/employees/${emp.id}`}>
                <div className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-semibold flex-shrink-0 overflow-hidden">
                    {(emp as any).photoUrl ? (
                      <img src={`/api/storage${(emp as any).photoUrl}`} alt="" className="w-full h-full object-cover" />
                    ) : (
                      `${emp.firstName[0]}${emp.lastName[0]}`
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium">{emp.firstName} {emp.lastName}</div>
                    {emp.position && <div className="text-xs text-muted-foreground">{emp.position}</div>}
                  </div>
                </div>
              </Link>
            ))}
            {(employees?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">No employees yet.</p>}
          </div>
        </CardContent>
      </Card>

      {/* Company-level Documents */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" /> Company Documents ({companyDocs.length})
          </h2>
          <Button size="sm" onClick={() => setShowAddDoc(true)} className="gap-2">
            <Plus className="w-3.5 h-3.5" /> Add Document
          </Button>
        </div>
        {companyDocs.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-muted-foreground gap-3 border border-dashed border-border rounded-xl">
            <FileText className="w-8 h-8 opacity-30" />
            <p className="text-sm">No company documents yet.</p>
            <Button size="sm" variant="outline" onClick={() => setShowAddDoc(true)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add first document
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {companyDocs.map(doc => (
              <div key={doc.id} className="relative">
                <div className="flex items-center justify-between p-4 bg-card border border-border rounded-lg pr-14">
                  <div className="min-w-0">
                    <div className="font-medium text-sm">{doc.documentName}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {doc.documentType?.replace(/_/g, " ")} · Expires {doc.expiryDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {statusBadge(doc.status ?? "active")}
                    {doc.fileUrl && (
                      <a
                        href={`/api/storage${doc.fileUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        title="View file"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setDeleteDocTarget({ id: doc.id, name: doc.documentName })}
                  className="absolute top-1/2 -translate-y-1/2 right-3 p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Employee Documents */}
      {employeeDocs.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FileText className="w-5 h-5 text-muted-foreground" /> Employee Documents ({employeeDocs.length})
            </h2>
            <Link href={`/documents?companyId=${id}`}>
              <Button variant="ghost" size="sm" className="text-xs text-primary hover:text-primary/80">View All</Button>
            </Link>
          </div>
          <div className="space-y-2">
            {employeeDocs.slice(0, 5).map(doc => (
              <div key={doc.id} className="flex items-center justify-between p-3 bg-card border border-border rounded-lg">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{doc.documentName}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {doc.employeeName} · {doc.documentType?.replace(/_/g, " ")} · Expires {doc.expiryDate}
                  </div>
                </div>
                {statusBadge(doc.status ?? "active")}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deposit Dialog */}
      <Dialog open={showDeposit} onOpenChange={setShowDeposit}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Wallet className="w-4 h-4 text-emerald-400" /> Add Deposit</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Amount (AED)</Label>
              <Input
                type="number" min="0.01" step="0.01"
                placeholder="0.00"
                value={depositAmount}
                onChange={e => setDepositAmount(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label>Note <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                placeholder="e.g. Cash deposit — May 2026"
                value={depositNote}
                onChange={e => setDepositNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeposit(false)}>Cancel</Button>
            <Button
              onClick={handleDeposit}
              disabled={!depositAmount || parseFloat(depositAmount) <= 0 || depositToWallet.isPending}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {depositToWallet.isPending ? "Processing…" : "Confirm Deposit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Company Dialog */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle>Edit Company</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Company Name</Label>
              <Input value={editName} onChange={e => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={editDescription} onChange={e => setEditDescription(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={updateCompany.isPending}>
              {updateCompany.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Document Dialog */}
      <Dialog open={showAddDoc} onOpenChange={o => { if (!o) { setShowAddDoc(false); resetDocForm(); } }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle>Add Company Document</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Document Name</Label>
              <Input value={docForm.documentName} onChange={e => setDocForm(f => ({ ...f, documentName: e.target.value }))} placeholder="e.g. Trade License" />
            </div>
            <div className="space-y-1.5">
              <Label>Document Type</Label>
              <Select value={docForm.documentType} onValueChange={v => setDocForm(f => ({ ...f, documentType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {DOC_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Expiry Date</Label>
              <Input type="date" value={docForm.expiryDate} onChange={e => setDocForm(f => ({ ...f, expiryDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes <span className="text-muted-foreground">(optional)</span></Label>
              <Input value={docForm.notes} onChange={e => setDocForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Attach File <span className="text-muted-foreground">(PDF or Word)</span></Label>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={e => { const f = e.target.files?.[0]; if (f) setFileToUpload(f); }}
                className="hidden"
              />
              {fileToUpload ? (
                <div className="flex items-center gap-2 p-3 rounded-lg border border-primary/30 bg-primary/5">
                  <Paperclip className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="text-sm flex-1 truncate">{fileToUpload.name}</span>
                  <button type="button" onClick={() => { setFileToUpload(null); if (fileRef.current) fileRef.current.value = ""; }}>
                    <X className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 p-3 rounded-lg border border-dashed border-border hover:border-primary/50 hover:bg-primary/5 text-sm text-muted-foreground hover:text-foreground transition-all"
                >
                  <Upload className="w-4 h-4" /> Click to attach PDF or Word file
                </button>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddDoc(false); resetDocForm(); }}>Cancel</Button>
            <Button onClick={handleAddDoc} disabled={!docForm.documentName || !docForm.expiryDate || uploading || createDocument.isPending}>
              {uploading ? (
                <span className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Uploading...
                </span>
              ) : createDocument.isPending ? "Saving..." : "Add Document"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteDocTarget} onOpenChange={() => setDeleteDocTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteDocTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete this document. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteDoc} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteDocument.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
