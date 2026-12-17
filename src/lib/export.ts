import { toast } from "sonner";

export type Cell = string | number;

/** Télécharge un classeur Excel construit dans le navigateur à partir des lignes affichées. */
export async function exportExcel(filename: string, sheet: string, rows: Cell[][]) {
  try {
    const { default: writeExcelFile } = await import("write-excel-file/browser");
    const data = rows.map((r, i) =>
      r.map((value) => (typeof value === "number" ? { value, type: Number } : { value, type: String, ...(i === 0 ? { fontWeight: "bold" as const } : {}) })),
    );
    const blob = await writeExcelFile([{ data, sheet }]).toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  } catch (e) {
    console.error(e);
    toast.error("L'export Excel a échoué.");
  }
}

/** Ouvre l'impression du navigateur, qui propose « Enregistrer au format PDF ». */
export function exportPdf() {
  window.print();
}
