import { useState } from "react";
import { Upload, Download, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { Button } from "./ui/Button";
import { Modal } from "./ui/Modal";
import { FormField } from "./ui/FormField";
import { useToast } from "./ui/Toast";
import { formatPrice } from "../../../utils/price";
import {
  parseCsv, validateCsvRows, generateErrorReportCsv, downloadTemplate,
  REQUIRED_COLUMNS, OPTIONAL_COLUMNS,
} from "../utils/csvHelpers";
import { importCustomersCsv } from "../api/adminService";

const STATUS_TONE = {
  created: "text-emerald-700 bg-emerald-50",
  updated: "text-blue-700 bg-blue-50",
  skipped: "text-zinc-700 bg-zinc-50",
  failed: "text-zs-danger bg-red-50",
};

const STATUS_LABEL = { created: "New", updated: "Update", skipped: "Skipped", failed: "Failed" };

const formatDateShort = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString() : "—";
};

export const ImportCustomersCsvModal = ({ open, onClose, onImported }) => {
  const { push } = useToast();
  const [step, setStep] = useState("upload"); // upload | preview | result
  const [file, setFile] = useState(null);
  const [clearBlanks, setClearBlanks] = useState(false);
  const [loading, setLoading] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [resultError, setResultError] = useState(null);

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0] || null;
    setFile(selected);
    setParseError(null);
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setParseError("Please upload a .csv file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (loaded) => {
      try {
        const { header, rows: rawRows } = parseCsv(loaded.target.result);
        const { fileError, results } = validateCsvRows({ header, rows: rawRows });
        if (fileError) {
          setParseError(fileError);
          setRows([]);
          return;
        }
        setRows(results);
      } catch (error) {
        setParseError(error.message || "Couldn't read this CSV file.");
        setRows([]);
      }
    };
    reader.onerror = () => setParseError("Couldn't read this CSV file.");
    reader.readAsText(selected);
  };

  const invalidRows = rows.filter((r) => !r.valid);
  const validCount = rows.length - invalidRows.length;

  const requestPreview = async () => {
    if (!file) return;
    if (invalidRows.length) {
      setParseError(`Fix ${invalidRows.length} row${invalidRows.length === 1 ? "" : "s"} with errors before previewing.`);
      return;
    }
    setLoading(true);
    setParseError(null);
    try {
      const data = await importCustomersCsv(file, { clearBlanks, confirm: false });
      setPreview(data);
      setStep("preview");
    } catch (error) {
      setParseError(error.response?.data?.message || error.message || "Preview failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const requestImport = async () => {
    if (!file) return;
    setLoading(true);
    setResultError(null);
    try {
      const data = await importCustomersCsv(file, { clearBlanks, confirm: true });
      setResult(data);
      setStep("result");
      if (data.auditLogId) {
        push(`Import complete: ${data.summary.created} new, ${data.summary.updated} updated, ${data.summary.skipped} skipped, ${data.summary.failed} failed.`, "success");
      }
      onImported?.();
    } catch (error) {
      setResultError(error.response?.data?.message || error.message || "Import failed.");
      setStep("upload");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title="Import Customers CSV" size="xl" footer={
      <>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </>
    }>
      {step === "upload" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-zs-beigeLine bg-zs-beige/30 p-5">
            <div className="flex items-start gap-3">
              <Info size={18} className="mt-0.5 text-zs-charcoal/50" />
              <div className="text-sm text-zs-charcoal/70 leading-relaxed">
                Bulk-import customer orders from a CSV file. Each row creates or updates one customer order;
                customers are matched by email (phone as a fallback) so you never create duplicates.
                <br />
                <span className="block mt-2 text-xs text-zs-charcoal/50">
                  Download the template first for the exact column names. Required columns:{" "}
                  <b>{REQUIRED_COLUMNS.join(", ")}.</b> Everything else is optional.
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-zs-beigeLine bg-white p-5">
              <div className="flex items-center gap-2 mb-3">
                <Upload size={17} className="text-zs-charcoal/50" />
                <h3 className="text-sm font-semibold text-zs-charcoal">Choose CSV file</h3>
              </div>
              <FormField label="CSV file" htmlFor="import-csv-file" error={parseError}>
                <input
                  id="import-csv-file"
                  type="file"
                  accept=".csv"
                  className="block w-full text-sm text-zs-charcoal/70 file:mr-3 file:rounded-xl file:border-zs-beigeLine file:bg-white file:px-4 file:py-2 file:cursor-pointer hover:file:bg-zs-beige/50"
                  onChange={handleFileChange}
                />
                {file && (
                  <p className="mt-2 text-xs text-zs-charcoal/50">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>
                )}
              </FormField>
              <p className="mt-3 text-xs text-zs-charcoal/45">
                <Button type="button" variant="ghost" icon={Download} className="text-xs px-2 py-1.5 underline" onClick={downloadTemplate} size="sm">
                  Download CSV template
                </Button>
              </p>
            </div>

            <div className="rounded-2xl border border-zs-beigeLine bg-white p-5 flex flex-col justify-between">
              <div>
                <FormField label="" htmlFor="import-clear-blanks">
                  <input
                    id="import-clear-blanks"
                    type="checkbox"
                    className="rounded border-zs-beigeLine bg-white text-zs-gold focus:ring-0"
                    checked={clearBlanks}
                    onChange={(e) => setClearBlanks(e.target.checked)}
                  />
                  <span className="ml-2 text-sm text-zs-charcoal">Clear blank fields</span>
                  <p className="mt-1 text-xs text-zs-charcoal/50">
                    When off, blank optional fields keep existing values. When on, blank fields are cleared.
                  </p>
                </FormField>
              </div>
              <div className="mt-4 flex items-end gap-3">
                <Button
                  variant="gold"
                  icon={Upload}
                  loading={loading}
                  disabled={loading || !file || invalidRows.length > 0}
                  onClick={requestPreview}
                >
                  Validate &amp; preview
                </Button>
                {invalidRows.length > 0 && (
                  <span className="text-xs text-zs-danger whitespace-nowrap">{invalidRows.length} row{invalidRows.length === 1 ? "" : "s"} need fixing</span>
                )}
              </div>
            </div>
          </div>

          {rows.length > 0 && (
            <div className="rounded-2xl border border-zs-beigeLine bg-white p-5">
              <h3 className="text-sm font-semibold text-zs-charcoal mb-3">File check ({rows.length} row{rows.length === 1 ? "" : "s"})</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[700px]">
                  <thead>
                    <tr className="border-b border-zs-beigeLine">
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Row</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Customer</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Errors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 50).map((row) => (
                      <tr key={row.row} className="border-b border-zs-beigeLine/50 last:border-0">
                        <td className="px-4 py-3 text-xs font-mono text-zs-charcoal/60">#{row.row}</td>
                        <td className="px-4 py-3 text-xs text-zs-charcoal">{row.customer_name}</td>
                        <td className="px-4 py-3 text-xs">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium ${row.valid ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                            {row.valid ? "Valid" : "Invalid"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-zs-charcoal/60">{row.errors.join(" ") || "—"}</td>
                      </tr>
                    ))}
                    {rows.length > 50 && (
                      <tr><td colSpan={4} className="px-4 py-3 text-xs text-zs-charcoal/45 text-center">Showing first 50 rows — all rows are validated on import.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {validCount === rows.length && <p className="mt-3 text-xs text-emerald-700">All rows passed the client-side check. The server re-validates and matches existing records during preview.</p>}
            </div>
          )}
        </div>
      )}

      {step === "preview" && preview && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-zs-beigeLine bg-white p-5">
            <h3 className="text-sm font-semibold text-zs-charcoal mb-2">Preview — {preview.summary.total} row{preview.summary.total === 1 ? "" : "s"} to import</h3>
            <div className="grid gap-2 sm:grid-cols-4 text-xs mb-1">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3"><div className="text-emerald-700 font-bold">{preview.summary.created}</div><div className="text-[10px] text-emerald-600/70">New orders</div></div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3"><div className="text-blue-700 font-bold">{preview.summary.updated}</div><div className="text-[10px] text-blue-600/70">Updated orders</div></div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"><div className="text-zinc-700 font-bold">{preview.summary.skipped}</div><div className="text-[10px] text-zinc-600/70">Skipped (duplicate)</div></div>
              <div className="rounded-xl border border-red-200 bg-red-50 p-3"><div className="text-red-700 font-bold">{preview.summary.failed}</div><div className="text-[10px] text-red-600/70">Will fail</div></div>
            </div>
          </div>

          <div className="rounded-2xl border border-zs-beigeLine bg-white p-5 overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="border-b border-zs-beigeLine">
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Row</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Customer</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Date</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Total</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Action</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Matched existing</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Errors</th>
                </tr>
              </thead>
              <tbody>
                {preview.results.map((r) => {
                  const tone = STATUS_TONE[r.status] || "text-zs-charcoal/50";
                  return (
                    <tr key={r.row} className="border-b border-zs-beigeLine/50 last:border-0">
                      <td className="px-4 py-3 text-xs font-mono text-zs-charcoal/60">#{r.row}</td>
                      <td className="px-4 py-3 text-xs text-zs-charcoal">{r.customer_name}</td>
                      <td className="px-4 py-3 text-xs text-zs-charcoal">{r.customer_email}</td>
                      <td className="px-4 py-3 text-xs text-zs-charcoal/60">{formatDateShort(r.order_date)}</td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-zs-charcoal">{formatPrice(r.total || 0)}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium ${tone}`}>
                          {STATUS_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-zs-charcoal/60">
                        {r.orderExists ? "Order exists → will be updated" : r.customer?.matchBy === "email" ? "New order for existing customer (email)" : r.customer?.matchBy === "phone" ? "New order for existing customer (phone)" : "New customer + order"}
                      </td>
                      <td className="px-4 py-3 text-xs text-zs-charcoal/60">{r.errors.length ? r.errors.join(" ") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {preview.summary.failed > 0 && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-700">Some rows have errors and will not be imported. Fix the CSV and re-upload, or proceed to import the valid rows only.</p>
            </div>
          )}

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <FormField>
              <input
                type="checkbox"
                className="rounded border-zs-beigeLine bg-white text-zs-gold focus:ring-0"
                checked={clearBlanks}
                onChange={(e) => setClearBlanks(e.target.checked)}
              />
              <span className="ml-2 text-sm text-zs-charcoal">Clear blank fields</span>
              <p className="mt-1 text-xs text-zs-charcoal/50">Blank optional fields clear existing values when checked.</p>
            </FormField>
            <div className="flex items-end gap-3">
              <Button variant="ghost" onClick={() => { setClearBlanks(false); setStep("upload"); setPreview(null); }} >Change file</Button>
              <Button variant="gold" loading={loading} onClick={requestImport} disabled={loading || preview.summary.failed === preview.summary.total}>
                Confirm import
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === "result" && result && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-zs-beigeLine bg-white p-5">
            <div className="flex items-center gap-3 mb-3">
              <CheckCircle2 size={20} className="text-emerald-700" />
              <h3 className="text-sm font-semibold text-zs-charcoal">Import complete</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="text-emerald-700 font-bold zs-display">{result.summary.created}</div><div className="text-[10px] text-emerald-600/70">Created</div></div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><div className="text-blue-700 font-bold zs-display">{result.summary.updated}</div><div className="text-[10px] text-blue-600/70">Updated</div></div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4"><div className="text-zinc-700 font-bold zs-display">{result.summary.skipped}</div><div className="text-[10px] text-zinc-600/70">Skipped</div></div>
              <div className="rounded-xl border border-red-200 bg-red-50 p-4"><div className="text-red-700 font-bold zs-display">{result.summary.failed}</div><div className="text-[10px] text-red-600/70">Failed</div></div>
            </div>
            {result.auditLogId && (
              <p className="mt-3 text-xs text-zs-charcoal/50">Recorded in the import audit log (import #{result.auditLogId}).</p>
            )}
          </div>

          {result.results.length > 0 && (
            <div className="rounded-2xl border border-zs-beigeLine bg-white p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-zs-charcoal mb-3">Row-by-row result</h3>
              <table className="w-full text-sm min-w-[860px]">
                <thead>
                  <tr className="border-b border-zs-beigeLine">
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Row</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Customer</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Email</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Date</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Total</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Result</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-zs-charcoal/50">Errors</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((r) => {
                    const tone = STATUS_TONE[r.status] || "text-zs-charcoal/50";
                    return (
                      <tr key={r.row} className="border-b border-zs-beigeLine/50 last:border-0">
                        <td className="px-4 py-3 text-xs font-mono text-zs-charcoal/60">#{r.row}</td>
                        <td className="px-4 py-3 text-xs text-zs-charcoal">{r.customer_name}</td>
                        <td className="px-4 py-3 text-xs text-zs-charcoal">{r.customer_email}</td>
                        <td className="px-4 py-3 text-xs text-zs-charcoal/60">{formatDateShort(r.order_date)}</td>
                        <td className="px-4 py-3 text-right text-xs tabular-nums text-zs-charcoal">{formatPrice(r.total || 0)}</td>
                        <td className="px-4 py-3 text-xs">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium ${tone}`}>
                            {STATUS_LABEL[r.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-zs-charcoal/60">{r.errors.length ? r.errors.join(" ") : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {result.summary.failed > 0 && (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-4">
              <div className="flex items-start gap-3 mb-3">
                <AlertCircle size={17} className="mt-0.5 text-zs-danger" />
                <p className="text-sm text-zs-charcoal/70">
                  {result.summary.failed} row{result.summary.failed === 1 ? "" : "s"} failed. Download the error report, fix the CSV, and import again —
                  existing orders are updated rather than duplicated, so re-importing is safe.
                </p>
              </div>
              <Button variant="ghost" icon={Download} onClick={() => generateErrorReportCsv(result.results)} disabled={loading}>
                Download error report
              </Button>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button variant="gold" loading={loading} onClick={onClose} disabled={loading}>
              Done
            </Button>
          </div>
        </div>
      )}

      {resultError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{resultError}</p>
        </div>
      )}
    </Modal>
  );
};
