import { useState } from "react";
import {
  useListServices, useCreateService, useUpdateService, useDeleteService,
  getListServicesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, LayoutList } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function Services() {
  const qc = useQueryClient();
  const { t } = useI18n();
  const { data: services, isLoading } = useListServices();
  const createService = useCreateService();
  const updateService = useUpdateService();
  const deleteService = useDeleteService();

  const [showCreate, setShowCreate] = useState(false);
  const [editingService, setEditingService] = useState<{ id: number; name: string; description: string; price: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({ name: "", description: "", price: "" });

  async function handleCreate() {
    if (!form.name || !form.price) return;
    await createService.mutateAsync({ data: { name: form.name, description: form.description || undefined, price: parseFloat(form.price) } });
    qc.invalidateQueries({ queryKey: getListServicesQueryKey() });
    setShowCreate(false);
    setForm({ name: "", description: "", price: "" });
  }

  async function handleUpdate() {
    if (!editingService) return;
    await updateService.mutateAsync({ id: editingService.id, data: { name: editingService.name, description: editingService.description || undefined, price: parseFloat(editingService.price) } });
    qc.invalidateQueries({ queryKey: getListServicesQueryKey() });
    setEditingService(null);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteService.mutateAsync({ id: deleteTarget.id });
    qc.invalidateQueries({ queryKey: getListServicesQueryKey() });
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">{t.services.title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">{t.services.subtitle}</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" /> {t.services.addService}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-lg bg-card animate-pulse" />)}</div>
      ) : services?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
          <LayoutList className="w-12 h-12 opacity-30" />
          <p className="text-sm">{t.services.noServices}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {services?.map((svc) => (
            <Card key={svc.id} className="bg-card hover:border-border/80 transition-all">
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{svc.name}</div>
                  {svc.description && <div className="text-xs text-muted-foreground mt-0.5 truncate">{svc.description}</div>}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-base font-semibold text-primary">AED {Number(svc.price).toLocaleString()}</div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setEditingService({ id: svc.id, name: svc.name, description: svc.description ?? "", price: String(svc.price) })}
                      className="p-2 rounded-md bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title={t.common.edit}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ id: svc.id, name: svc.name })}
                      className="p-2 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/25 transition-colors"
                      title={t.common.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle>{t.services.addService}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>{t.services.serviceName}</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Visa Processing" />
            </div>
            <div className="space-y-1.5">
              <Label>{t.services.description} <span className="text-muted-foreground">({t.common.optional})</span></Label>
              <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.services.price}</Label>
              <Input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} placeholder="500.00" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>{t.common.cancel}</Button>
            <Button onClick={handleCreate} disabled={!form.name || !form.price || createService.isPending}>
              {createService.isPending ? t.services.addingService : t.services.addService}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingService} onOpenChange={() => setEditingService(null)}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle>{t.services.editService}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>{t.services.serviceName}</Label>
              <Input value={editingService?.name ?? ""} onChange={(e) => setEditingService((s) => s ? ({ ...s, name: e.target.value }) : null)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.services.description}</Label>
              <Input value={editingService?.description ?? ""} onChange={(e) => setEditingService((s) => s ? ({ ...s, description: e.target.value }) : null)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.services.price}</Label>
              <Input type="number" value={editingService?.price ?? ""} onChange={(e) => setEditingService((s) => s ? ({ ...s, price: e.target.value }) : null)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingService(null)}>{t.common.cancel}</Button>
            <Button onClick={handleUpdate} disabled={updateService.isPending}>
              {updateService.isPending ? t.common.saving : t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.services.deleteService} "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>{t.services.deleteWarning}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteService.isPending ? t.common.saving : t.common.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
