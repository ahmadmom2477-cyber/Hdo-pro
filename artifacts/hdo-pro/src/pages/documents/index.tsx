import { useState, useRef } from "react";
import { Link, useSearch } from "wouter";
import {
  useListDocuments, useCreateDocument, useDeleteDocument,
  useListCompanies, useListEmployees, getListDocumentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Trash2, FileText, Upload, Paperclip, ExternalLink, X, Building2, User } from "lucide-react";

const DOC_TYPES = ["passport", "visa", "work_permit", "emirates_id", "labour_card", "medical", "insurance", "other"];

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
  const put = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!put.ok) throw new Error("Upload failed");
  return objectPath as string;
}

export default function Documents() {
  const qc = useQueryClient();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const filterCompanyId = params.get("companyId") ? parseInt(params.get("companyId")!) : undefined;
  const filterEmployeeId = params.get("employeeId") ? parseInt(params.get("employeeId")!) : undefined;

  const queryArgs =
    filterEmployeeId ? { employeeId: filterEmployeeId } :
    filterCompanyId ? { companyId: filterCompanyId } : undefined;

  const { data: documents, isLoading } = useListDocuments(queryArgs);
  const { data: companies } = useListCompanies();
  const { data: employees } = useListEmployees();
  const createDocument = useCreateDocument();
  const deleteDocument = useDeleteDocument();

  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [docOwner, setDocOwner] = useState<"employee" | "company">("employee");
  const [form, setForm] = useState({
    documentName: "", documentType: "passport", expiryDate: "",
    employeeId: "", companyId: "", notes: ""
  });
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function setField(k: keyof typeof form, v: string) {
    setForm(f => ({ ...f, [k]: v }));
  }

  function resetForm() {
    setForm({ documentName: "", documentType: "passport", expiryDate: "", employeeId: "", companyId: "", notes: "" });
    setFileToUpload(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const filtered = documents?.filter(d => filterStatus === "all" || d.status === filterStatus);

  async function handleCreate() {
    const valid = docOwner === "employee" ? !!form.employeeId : !!form.companyId;
    if (!form.documentName || !form.expiryDate || !valid) return;

    setUploading(true);
    try {
      let fileUrl: string | undefined;
      if (fileToUpload) fileUrl = await uploadFile(fileToUpload);

      await createDocument.mutateAsync({
        data: {
          employeeId: docOwner === "employee" ? parseInt(form.employeeId) : undefined,
          companyId: docOwner === "company" ? parseInt(form.companyId) : undefined,
          documentName: form.documentName,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          documentType: form.documentType as any,
          expiryDate: form.expiryDate,
          notes: form.notes || undefined,
          fileUrl,
        }
      });
      qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
      setShowCreate(false);
      resetForm();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteDocument.mutateAsync({ id: deleteTarget.id });
    qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
    setDeleteTarget(null);
  }

  const canCreate = docOwner === "employee" ? !!form.employeeId : !!form.companyId;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Documents</h1>
          <p className="text-muted-foreground mt-1 text-sm">Track compliance documents for companies and employees.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Add Document
        </Button>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap">
        {["all", "active", "expiring_soon", "expired"].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              filterStatus === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {s === "all" ? "All" : s === "expiring_soon" ? "Expiring Soon" : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}</div>
      ) : filtered?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
          <FileText className="w-12 h-12 opacity-30" />
          <p className="text-sm">No documents found.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered?.map(doc => (
            <div key={doc.id} className="relative">
              <Card className="bg-card hover:border-border/80 transition-all pr-14">
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5 flex-shrink-0">
                      {doc.employeeId
                        ? <User className="w-4 h-4 text-primary" />
                        : <Building2 className="w-4 h-4 text-primary" />
                      }
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{doc.documentName}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-1.5">
                        <span className="capitalize">{doc.documentType?.replace(/_/g, " ")}</span>
                        {doc.employeeName && (
                          <span>·&nbsp;
                            <Link href={`/employees/${doc.employeeId}`} className="hover:text-primary transition-colors">
                              {doc.employeeName}
                            </Link>
                          </span>
                        )}
                        {doc.companyName && <span>· {doc.companyName}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="text-xs text-muted-foreground text-right hidden sm:block">
                      <div>Expires</div>
                      <div className="font-medium text-foreground">{doc.expiryDate}</div>
                    </div>
                    {statusBadge(doc.status ?? "active")}
                    {doc.fileUrl && (
                      <a
                        href={`/api/storage${doc.fileUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="p-1.5 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        title="View file"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
              <button
                onClick={() => setDeleteTarget({ id: doc.id, name: doc.documentName })}
                className="absolute top-1/2 -translate-y-1/2 right-3 p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors z-10"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Document Dialog */}
      <Dialog open={showCreate} onOpenChange={o => { if (!o) { setShowCreate(false); resetForm(); } }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle>Add Document</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">

            {/* Owner type toggle */}
            <div className="space-y-1.5">
              <Label>Document For</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDocOwner("employee")}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    docOwner === "employee"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-border/80"
                  }`}
                >
                  <User className="w-4 h-4" /> Employee
                </button>
                <button
                  type="button"
                  onClick={() => setDocOwner("company")}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    docOwner === "company"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-border/80"
                  }`}
                >
                  <Building2 className="w-4 h-4" /> Company
                </button>
              </div>
            </div>

            {/* Owner selector */}
            {docOwner === "employee" ? (
              <div className="space-y-1.5">
                <Label>Employee</Label>
                <Select value={form.employeeId} onValueChange={v => setField("employeeId", v)}>
                  <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {employees?.map(e => (
                      <SelectItem key={e.id} value={String(e.id)}>
                        {e.firstName} {e.lastName} {e.companyName ? `(${e.companyName})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Company</Label>
                <Select value={form.companyId} onValueChange={v => setField("companyId", v)}>
                  <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {companies?.map(c => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Document Name</Label>
              <Input value={form.documentName} onChange={e => setField("documentName", e.target.value)} placeholder="e.g. Trade License" />
            </div>
            <div className="space-y-1.5">
              <Label>Document Type</Label>
              <Select value={form.documentType} onValueChange={v => setField("documentType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {DOC_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Expiry Date</Label>
              <Input type="date" value={form.expiryDate} onChange={e => setField("expiryDate", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes <span className="text-muted-foreground">(optional)</span></Label>
              <Input value={form.notes} onChange={e => setField("notes", e.target.value)} />
            </div>

            {/* File upload */}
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
            <Button variant="outline" onClick={() => { setShowCreate(false); resetForm(); }}>Cancel</Button>
            <Button
              onClick={handleCreate}
              disabled={!form.documentName || !form.expiryDate || !canCreate || uploading || createDocument.isPending}
            >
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

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete this document record. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteDocument.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
