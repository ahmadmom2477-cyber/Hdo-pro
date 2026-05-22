import { useState, useRef } from "react";
import { useRoute, Link } from "wouter";
import {
  useGetEmployee, useUpdateEmployee, useListDocuments, useListCompanies,
  useCreateDocument, useDeleteDocument,
  getGetEmployeeQueryKey, getListDocumentsQueryKey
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
import { ArrowLeft, Pencil, Plus, Trash2, FileText, Upload, Paperclip, X, ExternalLink } from "lucide-react";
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

export default function EmployeeDetail() {
  const [, params] = useRoute("/employees/:id");
  const id = parseInt(params?.id ?? "0");
  const qc = useQueryClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: employee, isLoading } = useGetEmployee(id, { query: { enabled: !!id } } as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: documents } = useListDocuments({ employeeId: id }, { query: { enabled: !!id } } as any);
  const { data: companies } = useListCompanies();
  const updateEmployee = useUpdateEmployee();
  const createDocument = useCreateDocument();
  const deleteDocument = useDeleteDocument();

  const [showEdit, setShowEdit] = useState(false);
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [deleteDocId, setDeleteDocId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: "", lastName: "", position: "", nationality: "", phone: "", email: "", passportNumber: "", companyId: ""
  });
  const [docForm, setDocForm] = useState({ documentName: "", documentType: "passport", expiryDate: "", notes: "" });
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function openEdit() {
    setEditForm({
      firstName: employee?.firstName ?? "",
      lastName: employee?.lastName ?? "",
      position: employee?.position ?? "",
      nationality: employee?.nationality ?? "",
      phone: employee?.phone ?? "",
      email: employee?.email ?? "",
      passportNumber: employee?.passportNumber ?? "",
      companyId: String(employee?.companyId ?? ""),
    });
    setShowEdit(true);
  }

  function resetDocForm() {
    setDocForm({ documentName: "", documentType: "passport", expiryDate: "", notes: "" });
    setFileToUpload(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleUpdate() {
    await updateEmployee.mutateAsync({ id, data: { ...editForm, companyId: parseInt(editForm.companyId) || employee!.companyId } });
    qc.invalidateQueries({ queryKey: getGetEmployeeQueryKey(id) });
    setShowEdit(false);
  }

  async function handlePhotoUploaded(objectPath: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await updateEmployee.mutateAsync({ id, data: { photoUrl: objectPath } as any });
    qc.invalidateQueries({ queryKey: getGetEmployeeQueryKey(id) });
  }

  async function handleAddDoc() {
    if (!docForm.documentName || !docForm.expiryDate) return;
    setUploading(true);
    try {
      let fileUrl: string | undefined;
      if (fileToUpload) fileUrl = await uploadFile(fileToUpload);
      await createDocument.mutateAsync({
        data: {
          employeeId: id,
          documentName: docForm.documentName,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          documentType: docForm.documentType as any,
          expiryDate: docForm.expiryDate,
          notes: docForm.notes || undefined,
          fileUrl,
        }
      });
      qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({ employeeId: id }) });
      setShowAddDoc(false);
      resetDocForm();
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDoc() {
    if (deleteDocId == null) return;
    await deleteDocument.mutateAsync({ id: deleteDocId });
    qc.invalidateQueries({ queryKey: getListDocumentsQueryKey({ employeeId: id }) });
    setDeleteDocId(null);
  }

  if (isLoading) return <div className="p-8 text-muted-foreground">Loading...</div>;
  if (!employee) return <div className="p-8 text-muted-foreground">Employee not found.</div>;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/employees">
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
        </Link>
      </div>

      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <PhotoUploader
            currentUrl={(employee as any).photoUrl ?? null}
            onUploaded={handlePhotoUploaded}
            size="lg"
            shape="circle"
            placeholder={`${employee.firstName[0] ?? ""}${employee.lastName[0] ?? ""}`}
          />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{employee.firstName} {employee.lastName}</h1>
            <p className="text-muted-foreground mt-0.5">{employee.position}{employee.companyName ? ` — ${employee.companyName}` : ""}</p>
            <p className="text-xs text-muted-foreground mt-1">Click photo to update</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={openEdit} className="gap-2">
          <Pencil className="w-3.5 h-3.5" /> Edit
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Nationality", value: employee.nationality },
          { label: "Passport No.", value: employee.passportNumber },
          { label: "Email", value: employee.email },
          { label: "Phone", value: employee.phone },
        ].map(f => f.value && (
          <div key={f.label} className="bg-card border border-border rounded-lg p-3">
            <div className="text-xs text-muted-foreground mb-1">{f.label}</div>
            <div className="text-sm font-medium truncate">{f.value}</div>
          </div>
        ))}
      </div>

      {/* Documents */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" /> Documents ({documents?.length ?? 0})
          </h2>
          <Button size="sm" onClick={() => setShowAddDoc(true)} className="gap-2">
            <Plus className="w-3.5 h-3.5" /> Add Document
          </Button>
        </div>

        {(documents?.length ?? 0) === 0 ? (
          <div className="flex flex-col items-center py-12 text-muted-foreground gap-3 border border-dashed border-border rounded-xl">
            <FileText className="w-10 h-10 opacity-30" />
            <p className="text-sm">No documents for this employee.</p>
            <Button size="sm" variant="outline" onClick={() => setShowAddDoc(true)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add first document
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {documents?.map(doc => (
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
                  onClick={() => setDeleteDocId(doc.id)}
                  className="absolute top-1/2 -translate-y-1/2 right-3 p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Employee Dialog */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle>Edit Employee</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-1.5">
              <Label>First Name</Label>
              <Input value={editForm.firstName} onChange={e => setEditForm(f => ({ ...f, firstName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Last Name</Label>
              <Input value={editForm.lastName} onChange={e => setEditForm(f => ({ ...f, lastName: e.target.value }))} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Company</Label>
              <Select value={editForm.companyId} onValueChange={v => setEditForm(f => ({ ...f, companyId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {companies?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Position</Label>
              <Input value={editForm.position} onChange={e => setEditForm(f => ({ ...f, position: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Nationality</Label>
              <Input value={editForm.nationality} onChange={e => setEditForm(f => ({ ...f, nationality: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Passport No.</Label>
              <Input value={editForm.passportNumber} onChange={e => setEditForm(f => ({ ...f, passportNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={editForm.phone} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={updateEmployee.isPending}>
              {updateEmployee.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Document Dialog */}
      <Dialog open={showAddDoc} onOpenChange={o => { if (!o) { setShowAddDoc(false); resetDocForm(); } }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle>Add Document</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Document Name</Label>
              <Input value={docForm.documentName} onChange={e => setDocForm(f => ({ ...f, documentName: e.target.value }))} placeholder="e.g. UAE Work Permit" />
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

      <AlertDialog open={deleteDocId != null} onOpenChange={() => setDeleteDocId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Document</AlertDialogTitle>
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
