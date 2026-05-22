import { useState } from "react";
import { useListCompanies, useCreateCompany, useDeleteCompany } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListCompaniesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Link } from "wouter";
import { Plus, Trash2, Building2, Users, Wallet } from "lucide-react";

export default function Companies() {
  const qc = useQueryClient();
  const { data: companies, isLoading } = useListCompanies();
  const createCompany = useCreateCompany();
  const deleteCompany = useDeleteCompany();

  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function handleCreate() {
    if (!name.trim()) return;
    await createCompany.mutateAsync({ data: { name: name.trim(), description: description.trim() || undefined } });
    qc.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
    setShowCreate(false);
    setName("");
    setDescription("");
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteCompany.mutateAsync({ id: deleteTarget.id });
    qc.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Companies</h1>
          <p className="text-muted-foreground mt-1 text-sm">Manage client companies and their operations.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Add Company
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-36 rounded-lg bg-card animate-pulse" />)}
        </div>
      ) : companies?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
          <Building2 className="w-12 h-12 opacity-30" />
          <p className="text-sm">No companies yet. Add your first one.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {companies?.map((company) => {
            const walletBalance = (company as any).walletBalance ?? 0;
            const isPositive = walletBalance >= 0;
            return (
              <div key={company.id} className="relative">
                <Link href={`/companies/${company.id}`} className="block">
                  <Card className="hover:border-primary/60 transition-all cursor-pointer bg-card h-full pr-10">
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {company.logoUrl ? (
                          <img src={`/api/storage${company.logoUrl}`} alt="" className="w-6 h-6 rounded object-cover flex-shrink-0" />
                        ) : (
                          <Building2 className="w-4 h-4 text-primary flex-shrink-0" />
                        )}
                        <span className="truncate">{company.name}</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {company.description && (
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{company.description}</p>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Users className="w-3 h-3" />
                          <span>{company.employeeCount} {company.employeeCount === 1 ? "Employee" : "Employees"}</span>
                        </div>
                        <div className={`flex items-center gap-1 text-xs font-semibold ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
                          <Wallet className="w-3 h-3" />
                          <span>
                            {isPositive ? "+" : ""}AED {Math.abs(walletBalance).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
                <button
                  onClick={(e) => { e.preventDefault(); setDeleteTarget({ id: company.id, name: company.name }); }}
                  className="absolute top-3 right-3 p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors z-10"
                  title="Delete company"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>Add Company</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Company Name</Label>
              <Input placeholder="e.g. Al Faris Group" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Description <span className="text-muted-foreground">(optional)</span></Label>
              <Input placeholder="Brief description" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!name.trim() || createCompany.isPending}>
              {createCompany.isPending ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the company and all associated employees and documents. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteCompany.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
