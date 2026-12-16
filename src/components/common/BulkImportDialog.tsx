import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Download, FileUp, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Validation } from "@/lib/csv";
import { downloadCsv } from "@/lib/download";
import { readSheet } from "@/lib/read-sheet";
import { errorMessage } from "./ui-bits";

interface Props<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  noun: string;
  template: string;
  templateName: string;
  validate: (rows: string[][]) => Validation<T>;
  columns: { label: string; cell: (item: T) => string }[];
  onImport: (items: T[]) => Promise<number>;
}

export function BulkImportDialog<T>({ open, onOpenChange, title, noun, template, templateName, validate, columns, onImport }: Props<T>) {
  const [fileName, setFileName] = useState("");
  const [checked, setChecked] = useState<Validation<T> | null>(null);
  const importer = useMutation({
    mutationFn: onImport,
    onSuccess: (count) => {
      toast.success(`${count} ${noun} imported`);
      close(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function close(next: boolean) {
    if (!next) {
      setChecked(null);
      setFileName("");
    }
    onOpenChange(next);
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      setChecked(validate(await readSheet(file)));
      setFileName(file.name);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Upload a CSV or Excel (.xlsx) file, review the rows, then import the valid ones.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => downloadCsv(template, templateName)}>
            <Download /> Download sample template
          </Button>
          <Button asChild variant="secondary">
            <label className="cursor-pointer">
              <FileUp /> Choose file
              <input type="file" accept=".csv,.xlsx" className="sr-only" aria-label="Upload file" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </Button>
          {fileName ? <span className="truncate text-sm text-muted-foreground">{fileName}</span> : null}
        </div>

        {checked ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <p className="flex items-center gap-2 rounded-lg bg-success/12 px-3 py-2 text-sm font-semibold text-success">
                <CheckCircle2 className="size-4" /> {checked.valid.length} valid rows ready to import
              </p>
              <p className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
                <XCircle className="size-4" /> {checked.invalid.length} rows with problems
              </p>
            </div>
            {checked.invalid.length > 0 ? (
              <ul className="max-h-36 space-y-1 overflow-y-auto rounded-lg border p-3 text-sm">
                {checked.invalid.map((bad) => (
                  <li key={bad.row}><span className="font-semibold">Row {bad.row}:</span> {bad.reason}</li>
                ))}
              </ul>
            ) : null}
            {checked.valid.length > 0 ? (
              <div className="max-h-64 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>{columns.map((c) => <TableHead key={c.label}>{c.label}</TableHead>)}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {checked.valid.map((item, i) => (
                      <TableRow key={i}>{columns.map((c) => <TableCell key={c.label}>{c.cell(item)}</TableCell>)}</TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
          <Button disabled={!checked?.valid.length || importer.isPending} onClick={() => checked && importer.mutate(checked.valid)}>
            {importer.isPending ? <Loader2 className="animate-spin" /> : null}
            Import {checked?.valid.length ?? 0} {noun}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
