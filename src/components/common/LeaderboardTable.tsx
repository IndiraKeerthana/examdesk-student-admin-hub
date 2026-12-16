import { Trophy } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { YEAR_SHORT, type LeaderRow } from "@/types";
import { EmptyState } from "./ui-bits";

export function LeaderboardTable({ rows, highlightId }: { rows: LeaderRow[]; highlightId?: string }) {
  if (rows.length === 0) return <EmptyState icon={Trophy} title="No results yet" text="Top performers appear once assessments are submitted." />;
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-14">Rank</TableHead>
            <TableHead>Student</TableHead>
            <TableHead>Academic year</TableHead>
            <TableHead>Department</TableHead>
            <TableHead className="text-right">Score</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={row.studentId} className={row.studentId === highlightId ? "bg-primary/5" : undefined}>
              <TableCell>
                <span className={cn("grid size-7 place-items-center rounded-full text-xs font-bold", i < 3 ? "bg-highlight text-highlight-foreground" : "bg-muted text-muted-foreground")}>
                  {i + 1}
                </span>
              </TableCell>
              <TableCell className="font-medium">
                {row.name}
                {row.studentId === highlightId ? <span className="ml-2 text-xs font-semibold text-primary">You</span> : null}
              </TableCell>
              <TableCell>{YEAR_SHORT[row.academicYear]}</TableCell>
              <TableCell>{row.department}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{row.score}%</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
