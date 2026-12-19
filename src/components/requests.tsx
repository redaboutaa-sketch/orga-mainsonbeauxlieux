import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useActions } from "@/lib/actions";
import { REQUEST_STAGES, euro, requestStage } from "@/lib/rules";
import { useData } from "@/lib/store";
import type { MaterialRequest } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Décision d'un administrateur sur une demande de matériel. */
export function DecideRequest({ request, onClose }: { request: MaterialRequest; onClose: () => void }) {
  const act = useActions();
  const [qty, setQty] = useState(request.items.map((i) => i.qty));
  const [note, setNote] = useState("");
  const done = (ok: boolean) => ok && onClose();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">Décision sur la demande</DialogTitle>
          <DialogDescription>Réduisez une quantité pour accepter partiellement. Une seule validation suffit.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {request.items.map((it, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted px-3 py-2 text-sm">
              <span className="min-w-0"><span className="block truncate font-medium">{it.label}</span><span className="text-xs text-muted-foreground">Demandé : {it.qty} · {euro(it.unit_price)} l'unité</span></span>
              <label className="flex items-center gap-2 text-xs">Autorisé<input type="number" min={0} max={it.qty} className="field w-20" value={qty[i] ?? 0} onChange={(e) => setQty((q) => q.map((x, j) => (j === i ? Number(e.target.value) : x)))} /></label>
            </li>
          ))}
        </ul>
        <label className="grid gap-1 text-sm font-medium">Commentaire (obligatoire pour un refus ou une demande d'informations)<textarea rows={3} className="field" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <DialogFooter className="gap-2">
          <Button className="bg-st-red text-white hover:bg-st-red/90" onClick={() => done(act.decideRequest(request, "refusee", note, qty))}>Refuser</Button>
          <Button className="bg-st-orange text-white hover:bg-st-orange/90" onClick={() => done(act.decideRequest(request, "infos", note, qty))}>Demander des informations</Button>
          <Button className="bg-st-green text-white hover:bg-st-green/90" onClick={() => done(act.decideRequest(request, "acceptee", note, qty))}>Accepter</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Suivi d'une demande, de l'envoi à la mise à disposition. */
export function RequestTracker({ request }: { request: MaterialRequest }) {
  const { db } = useData();
  const { step, refused } = requestStage(request, db.orders);
  if (refused) return <p className="text-xs font-semibold text-st-red">Demande refusée</p>;
  return (
    <ol className="flex flex-wrap gap-x-1 gap-y-1.5 text-[0.7rem]" aria-label="Suivi de la demande">
      {REQUEST_STAGES.map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined} className={cn("rounded-full px-2 py-0.5", i < step || step === REQUEST_STAGES.length - 1 ? "bg-st-green/14 text-st-green" : i === step ? "bg-st-blue text-white font-semibold" : "bg-muted text-muted-foreground")}>
          {label}
        </li>
      ))}
    </ol>
  );
}
