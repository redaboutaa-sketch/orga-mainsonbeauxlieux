import { FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportExcel, exportPdf, type Cell } from "@/lib/export";

export function ExportButtons({ filename, sheet, rows }: { filename: string; sheet: string; rows: () => Cell[][] }) {
  return (
    <>
      <Button variant="outline" onClick={() => void exportExcel(filename, sheet, rows())}>
        <FileSpreadsheet /> Exporter en Excel
      </Button>
      <Button variant="outline" onClick={exportPdf}>
        <Printer /> Imprimer ou enregistrer en PDF
      </Button>
    </>
  );
}
