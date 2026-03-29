import { useState, useMemo } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Trash2, Undo2 } from "lucide-react";
import { useItem, useUpdateItem } from "../queries/items";
import type { FieldInfo } from "../schemas";
import { cn } from "../utils/cn";

type ViewMode = "view" | "edit" | "diff";

export function ItemView() {
  const { accountUrl, vaultId, itemId } = useParams({ strict: false });
  const navigate = useNavigate();
  const decodedUrl = decodeURIComponent(accountUrl ?? "");

  const { data, isLoading, error } = useItem(
    decodedUrl || undefined,
    vaultId || undefined,
    itemId || undefined
  );
  const updateMutation = useUpdateItem();

  const [mode, setMode] = useState<ViewMode>("view");
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [deletedKeys, setDeletedKeys] = useState<Set<string>>(new Set());
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [saveError, setSaveError] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const originalFlatJson = useMemo(() => (data ? { ...data.flat_json } : {}), [data]);

  const diffChanges = useMemo(() => {
    const changes: { key: string; oldVal: string; newVal: string | null; type: "edit" | "delete" }[] = [];
    for (const key of Object.keys(originalFlatJson)) {
      if (deletedKeys.has(key)) {
        changes.push({ key, oldVal: originalFlatJson[key], newVal: null, type: "delete" });
      } else if (originalFlatJson[key] !== editValues[key]) {
        changes.push({ key, oldVal: originalFlatJson[key], newVal: editValues[key], type: "edit" });
      }
    }
    return changes;
  }, [originalFlatJson, editValues, deletedKeys]);

  const isLogin = data?.category === "LOGIN";

  const BUILTIN_PURPOSES = new Set(["USERNAME", "PASSWORD", "NOTES"]);

  const { builtinFields, groupedFields } = useMemo(() => {
    if (!data) return { builtinFields: [] as FieldInfo[], groupedFields: [] };

    const builtin: FieldInfo[] = [];
    const sectionMap = new Map<string, FieldInfo[]>();

    for (const field of data.fields) {
      if (isLogin && BUILTIN_PURPOSES.has(field.purpose)) {
        builtin.push(field);
        continue;
      }
      const sec = field.section || "";
      if (!sectionMap.has(sec)) sectionMap.set(sec, []);
      sectionMap.get(sec)!.push(field);
    }

    // Sort built-in fields in a stable order: username, password, notes
    const purposeOrder = ["USERNAME", "PASSWORD", "NOTES"];
    builtin.sort((a, b) => purposeOrder.indexOf(a.purpose) - purposeOrder.indexOf(b.purpose));

    const sortedSections = [...sectionMap.keys()].sort((a, b) => {
      if (a === "") return -1;
      if (b === "") return 1;
      return a.localeCompare(b);
    });
    const groups = sortedSections.map((sec) => ({
      section: sec,
      fields: sectionMap.get(sec)!.sort((a, b) => a.label.localeCompare(b.label)),
    }));

    return { builtinFields: builtin, groupedFields: groups };
  }, [data, isLogin]);

  if (isLoading) return <div className="content-loading"><span className="spinner" /> Loading item...</div>;
  if (error) return <div className="p-5 text-danger text-sm">{String(error)}</div>;
  if (!data) return null;

  function copyValue(text: string, fieldId: string) {
    navigator.clipboard.writeText(text);
    setCopied(fieldId);
    setTimeout(() => setCopied(null), 1500);
  }

  function copyAsJson() {
    navigator.clipboard.writeText(JSON.stringify(data!.flat_json, null, 2));
    setCopied("__json__");
    setTimeout(() => setCopied(null), 1500);
  }

  function copyAsEnv() {
    const lines = Object.entries(data!.flat_json).map(([key, value]) => {
      const envKey = key.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
      return `${envKey}=${value}`;
    });
    navigator.clipboard.writeText(lines.join("\n"));
    setCopied("__env__");
    setTimeout(() => setCopied(null), 1500);
  }

  function toggleReveal(fieldId: string) {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  }

  function startEdit() { setEditValues({ ...data!.flat_json }); setDeletedKeys(new Set()); setSaveError(""); setMode("edit"); }
  function cancelEdit() { setMode("view"); setEditValues({ ...data!.flat_json }); setDeletedKeys(new Set()); setSaveError(""); }
  function showDiff() {
    if (diffChanges.length === 0) { setSaveError("No changes to save."); return; }
    setSaveError(""); setMode("diff");
  }

  async function confirmSave() {
    setSaveError("");
    try {
      // Build edited JSON excluding deleted keys
      const finalEdited: Record<string, string> = {};
      for (const [key, val] of Object.entries(editValues)) {
        if (!deletedKeys.has(key)) finalEdited[key] = val;
      }
      await updateMutation.mutateAsync({
        account: decodedUrl, vaultId: vaultId!, itemId: itemId!,
        originalJson: JSON.stringify(originalFlatJson), editedJson: JSON.stringify(finalEdited),
      });
      setDeletedKeys(new Set());
      setMode("view");
    } catch (e) { setSaveError(String(e)); setMode("edit"); }
  }

  function deleteField(key: string) {
    setDeletedKeys((prev) => new Set(prev).add(key));
  }

  function undoDeleteField(key: string) {
    setDeletedKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  function getFlatKey(field: FieldInfo) { return field.section ? `${field.section}/${field.label}` : field.label; }
  function displayLabel(field: FieldInfo) { return field.label === "notesPlain" ? "notes" : field.label; }
  function fmtMonth(val: string) { return (!val || val.length !== 6) ? val : `${val.slice(4, 6)}/${val.slice(0, 4)}`; }
  function fmtCard(val: string) { return val ? val.replace(/(.{4})/g, "$1 ").trim() : val; }

  function renderFieldValue(field: FieldInfo): React.ReactNode {
    const isConcealed = field.concealed && !revealed.has(field.id);
    const val = field.value;
    if (field.field_type === "OTP") return <span className="font-mono text-accent font-semibold">{field.totp || "------"}</span>;
    if (field.purpose === "NOTES") return <pre className="text-sm text-body whitespace-pre-wrap font-mono leading-relaxed">{val}</pre>;
    if (field.field_type === "MONTH_YEAR") return <span className="font-mono text-sm text-bright">{fmtMonth(val)}</span>;
    if (field.field_type === "CREDIT_CARD_NUMBER") {
      if (isConcealed) return <span className="text-dim break-all">{"**** **** **** " + val.slice(-4)}</span>;
      return <span className="font-mono text-sm text-bright">{fmtCard(val)}</span>;
    }
    if (field.field_type === "URL" || (val && val.startsWith("http"))) return <span className="text-accent text-sm break-all">{val}</span>;
    if (isConcealed) return <span className="text-dim">{"********"}</span>;
    return <span className={cn("text-sm", (field.field_type !== "STRING" || field.purpose === "USERNAME" || field.purpose === "PASSWORD") && "font-mono", "text-bright")}>
      {val || <span className="text-dim">--</span>}
    </span>;
  }

  function renderEditField(field: FieldInfo) {
    const key = getFlatKey(field);
    const val = editValues[key] ?? "";
    const cls = "w-full px-3.5 py-2 text-sm rounded-xl text-bright glass-subtle focus:outline-none focus:ring-1 focus:ring-accent/40 transition-all duration-200";
    if (field.purpose === "NOTES") return <textarea className={cls} value={val} onChange={(e) => setEditValues((p) => ({ ...p, [key]: e.target.value }))} rows={6} />;
    return <input className={cls} type="text" value={val} onChange={(e) => setEditValues((p) => ({ ...p, [key]: e.target.value }))} />;
  }

  const btnGhost = "px-3.5 py-1.5 text-xs font-medium text-body glass-subtle rounded-xl cursor-pointer transition-all duration-200 hover:bg-white/8 hover:text-bright";
  const btnPrimary = "px-3.5 py-1.5 text-xs font-medium text-canvas bg-accent rounded-xl cursor-pointer transition-all duration-200 hover:bg-accent-bright disabled:opacity-50";

  return (
    <div className="flex-1 min-w-0 p-12 overflow-y-auto overflow-x-hidden">
      {/* Header */}
      <button
        className="flex items-center gap-1 text-sm text-dim hover:text-bright transition-all duration-200 mb-4"
        onClick={() => navigate({ to: "/accounts/$accountUrl/vaults/$vaultId", params: { accountUrl: accountUrl!, vaultId: vaultId! } })}
      >
        <ChevronLeft size={16} /> Back
      </button>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-bright">{data.title}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[11px] text-accent/50 uppercase tracking-wide bg-accent/5 px-2 py-0.5 rounded-full">{data.category.replace(/_/g, " ")}</span>
            {data.urls.map((url, i) => <span key={i} className="text-xs text-accent break-all">{url.href}</span>)}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {mode === "view" && (
            <>
              <button className={btnGhost} onClick={copyAsJson}>{copied === "__json__" ? "Copied!" : "Copy JSON"}</button>
              <button className={btnGhost} onClick={copyAsEnv}>{copied === "__env__" ? "Copied!" : "Copy Env"}</button>
              <button className={btnPrimary} onClick={startEdit}>Edit</button>
            </>
          )}
          {mode === "edit" && (
            <>
              <button className={btnGhost} onClick={cancelEdit}>Cancel</button>
              <button className={btnPrimary} onClick={showDiff}>Review changes</button>
            </>
          )}
        </div>
      </div>

      {saveError && <div className="mb-3 px-3.5 py-2.5 rounded-xl glass-subtle border border-danger/20 text-sm text-danger">{saveError}</div>}

      {mode === "diff" ? (
        <div>
          <h4 className="text-sm font-semibold text-bright mb-3">Review changes</h4>
          <div className="glass rounded-xl overflow-hidden">
            <table className="w-full text-sm border-collapse table-fixed">
              <thead>
                <tr className="border-b border-rule text-left text-xs text-dim uppercase tracking-wide">
                  <th className="px-4 py-2.5">Field</th><th className="px-4 py-2.5">Before</th><th className="px-4 py-2.5">After</th>
                </tr>
              </thead>
              <tbody>
                {diffChanges.map((c) => (
                  <tr key={c.key} className={cn("border-b border-rule", c.type === "delete" && "bg-danger/5")}>
                    <td className={cn("px-4 py-2.5 font-mono text-body break-all", c.type === "delete" && "text-danger")}>{c.key}</td>
                    <td className={cn("px-4 py-2.5 break-all", c.type === "delete" ? "text-danger/80 line-through" : "text-danger/80")}>{c.oldVal}</td>
                    <td className="px-4 py-2.5 break-all">
                      {c.type === "delete"
                        ? <span className="text-danger text-xs font-medium uppercase">Deleted</span>
                        : <span className="text-success">{c.newVal}</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <button className={btnGhost} onClick={() => setMode("edit")}>Back to editor</button>
            <button className={btnPrimary} onClick={confirmSave} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <><span className="spinner spinner-sm" /> Saving...</> : "Confirm & save"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {builtinFields.length > 0 && (
            <div>
              <div className="space-y-1">
                {builtinFields.map((field) => (
                  <div key={field.id} className="flex items-start gap-4 py-2">
                    <label className="w-40 shrink-0 text-xs text-dim pt-0.5 break-all">{displayLabel(field)}</label>
                    <div style={{ overflowWrap: "anywhere", wordBreak: "break-all" }} className="flex-1 min-w-0">
                      {mode === "edit" ? renderEditField(field) : renderFieldValue(field)}
                    </div>
                    {mode === "view" && field.value && (
                      <div className="flex items-center gap-1 shrink-0">
                        {field.concealed && (
                          <button className="text-[11px] text-dim hover:text-accent transition-colors duration-200" onClick={() => toggleReveal(field.id)}>
                            {revealed.has(field.id) ? "Hide" : "Reveal"}
                          </button>
                        )}
                        <button className="text-[11px] text-dim hover:text-accent transition-colors duration-200" onClick={() => copyValue(field.value, field.id)}>
                          {copied === field.id ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {groupedFields.length > 0 && <div className="mt-4 border-b border-rule" />}
            </div>
          )}

          {groupedFields.map(({ section, fields }) => (
            <div key={section || "__root__"}>
              {section && <div className="text-xs font-semibold uppercase tracking-widest text-accent/40 mb-2 pb-1 border-b border-rule">{section}</div>}
              <div className="space-y-1">
                {fields.map((field) => {
                  const flatKey = getFlatKey(field);
                  const isDeleted = deletedKeys.has(flatKey);

                  return (
                    <div key={field.id} className={cn("flex items-start gap-4 py-2", isDeleted && "opacity-40")}>
                      <label className={cn("w-40 shrink-0 text-xs text-dim pt-0.5 break-all", isDeleted && "line-through")}>
                        {displayLabel(field)}
                      </label>
                      <div style={{ overflowWrap: "anywhere", wordBreak: "break-all" }} className={cn("flex-1 min-w-0", isDeleted && "line-through")}>
                        {mode === "edit"
                          ? isDeleted
                            ? <span className="text-sm text-dim italic">Field will be deleted</span>
                            : renderEditField(field)
                          : renderFieldValue(field)
                        }
                      </div>
                      {mode === "edit" && (
                        <div className="shrink-0 pt-0.5">
                          {isDeleted ? (
                            <button
                              className="flex items-center gap-1 text-[11px] text-accent hover:text-accent-bright transition-colors duration-200 cursor-pointer"
                              onClick={() => undoDeleteField(flatKey)}
                            >
                              <Undo2 size={12} />
                              Undo
                            </button>
                          ) : (
                            <button
                              className="flex items-center gap-1 text-[11px] text-dim hover:text-danger transition-colors duration-200 cursor-pointer"
                              onClick={() => deleteField(flatKey)}
                            >
                              <Trash2 size={12} />
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                      {mode === "view" && field.value && (
                        <div className="flex items-center gap-1 shrink-0">
                          {field.concealed && (
                            <button className="text-[11px] text-dim hover:text-accent transition-colors duration-200" onClick={() => toggleReveal(field.id)}>
                              {revealed.has(field.id) ? "Hide" : "Reveal"}
                            </button>
                          )}
                          <button className="text-[11px] text-dim hover:text-accent transition-colors duration-200" onClick={() => copyValue(field.value, field.id)}>
                            {copied === field.id ? "Copied!" : "Copy"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
