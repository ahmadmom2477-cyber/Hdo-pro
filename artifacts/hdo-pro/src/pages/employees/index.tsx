import { useState } from "react";
import { Link, useSearch } from "wouter";
import {
  useListEmployees, useCreateEmployee, useDeleteEmployee, useListCompanies,
  getListEmployeesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Trash2, Users, Building2 } from "lucide-react";

export default function Employees() {
  const qc = useQueryClient();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const filterCompanyId = params.get("companyId") ? parseInt(params.get("companyId")!) : undefined;

  const { data: employees, isLoading } = useListEmployees(filterCompanyId ? { companyId: filterCompanyId } : undefined);
  const { data: companies } = useListCompanies();
  const createEmployee = useCreateEmployee();
  const deleteEmployee = useDeleteEmployee();

  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", companyId: "", position: "", nationality: "", email: "", phone: "", passportNumber: "" });

  function setField(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleCreate() {
    if (!form.firstName.trim() || !form.lastName.trim() || !form.companyId) return;
    await createEmployee.mutateAsync({
      data: {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        companyId: parseInt(form.companyId),
        position: form.position || undefined,
        nationality: form.nationality || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
        passportNumber: form.passportNumber || undefined,
      }
    });
    qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
    setShowCreate(false);
    setForm({ firstName: "", lastName: "", companyId: "", position: "", nationality: "", email: "", phone: "", passportNumber: "" });
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteEmployee.mutateAsync({ id: deleteTarget.id });
    qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Employees</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {filterCompanyId && companies
              ? `Showing employees from ${companies.find((c) => c.id === filterCompanyId)?.name ?? "selected company"}`
              : "All employees across companies."}
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Add Employee
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}</div>
      ) : employees?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
          <Users className="w-12 h-12 opacity-30" />
          <p className="text-sm">No employees yet. Add your first one.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {employees?.map((emp) => (
            <div key={emp.id} className="relative">
              <Link href={`/employees/${emp.id}`} className="block pr-14">
                <Card className="hover:border-primary/50 transition-all cursor-pointer bg-card">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-semibold overflow-hidden flex-shrink-0">
                      {(emp as any).photoUrl ? (
                        <img src={`/api/storage${(emp as any).photoUrl}`} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <>{emp.firstName[0]}{emp.lastName[0]}</>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{emp.firstName} {emp.lastName}</div>
                      <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                        {emp.position && <span>{emp.position}</span>}
                        {emp.companyName && (
                          <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{emp.companyName}</span>
                        )}
                        {emp.nationality && <span className="hidden md:inline">{emp.nationality}</span>}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
              <button
                onClick={(e) => { e.preventDefault(); setDeleteTarget({ id: emp.id, name: `${emp.firstName} ${emp.lastName}` }); }}
                className="absolute top-1/2 -translate-y-1/2 right-3 p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors z-10"
                title="Delete employee"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader><DialogTitle>Add Employee</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-1.5">
              <Label>First Name</Label>
              <Input value={form.firstName} onChange={(e) => setField("firstName", e.target.value)} placeholder="First" />
            </div>
            <div className="space-y-1.5">
              <Label>Last Name</Label>
              <Input value={form.lastName} onChange={(e) => setField("lastName", e.target.value)} placeholder="Last" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Company</Label>
              <Select value={form.companyId} onValueChange={(v) => setField("companyId", v)}>
                <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {companies?.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Position</Label>
              <Input value={form.position} onChange={(e) => setField("position", e.target.value)} placeholder="e.g. Driver" />
            </div>
            <div className="space-y-1.5">
              <Label>Nationality</Label>
              <Input value={form.nationality} onChange={(e) => setField("nationality", e.target.value)} placeholder="e.g. Indian" />
            </div>
            <div className="space-y-1.5">
              <Label>Passport No.</Label>
              <Input value={form.passportNumber} onChange={(e) => setField("passportNumber", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setField("phone", e.target.value)} placeholder="+971..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!form.firstName || !form.lastName || !form.companyId || createEmployee.isPending}>
              {createEmployee.isPending ? "Adding..." : "Add Employee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the employee and all their documents. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteEmployee.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
