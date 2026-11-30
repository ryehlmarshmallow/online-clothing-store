import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface SizeRow {
  size: string;
  [key: string]: string | number;
}

function parseChart(value: string | null): { unit: string; rows: SizeRow[] } {
  if (!value) return { unit: 'cm', rows: [] };
  try {
    const parsed = JSON.parse(value) as { unit?: string; rows?: SizeRow[] };
    return { unit: parsed.unit ?? 'cm', rows: Array.isArray(parsed.rows) ? parsed.rows : [] };
  } catch {
    return { unit: 'cm', rows: [] };
  }
}

export function SizeGuideModal({
  open,
  onOpenChange,
  chartJson,
  productName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chartJson: string | null;
  productName: string;
}) {
  const chart = parseChart(chartJson);
  const columns = chart.rows.length
    ? Object.keys(chart.rows[0]).filter((key) => key !== 'size')
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Size guide</DialogTitle>
          <DialogDescription>
            Measurements for {productName}. All values in {chart.unit}. Garment measurements, not body measurements.
          </DialogDescription>
        </DialogHeader>
        <div className="px-5 pb-5">
          {chart.rows.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Size</TableHead>
                  {columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {chart.rows.map((row) => (
                  <TableRow key={row.size}>
                    <TableCell className="font-medium text-zinc-900">{row.size}</TableCell>
                    {columns.map((column) => (
                      <TableCell key={column} className="tabular-nums">{row[column]}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-zinc-500">A detailed size chart is not available for this piece.</p>
          )}
          <div className="mt-5 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-xs leading-6 text-zinc-600">
            Between two sizes? Choose the larger size for a relaxed fit. Our fit model is 178 cm and wears size M.
            Virtual try-on is a visual preview, not a guaranteed fit.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
