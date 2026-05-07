import { useState, useEffect } from "react";
import {
  X,
  History,
  Loader2,
  GitCompare,
  ChevronRight,
  ArrowLeft,
  Plus,
  Minus,
  RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchVersions,
  fetchVersion,
  fetchVersionDiff,
  type ReportVersion,
  type VersionDiff,
} from "@/lib/reports-api";
import { toast } from "sonner";
import { format } from "date-fns";

interface VersionHistoryPanelProps {
  reportId: string;
  open: boolean;
  onClose: () => void;
  onSelectVersion: (contentJson: Record<string, any> | null) => void;
}

export default function VersionHistoryPanel({
  reportId,
  open,
  onClose,
  onSelectVersion,
}: VersionHistoryPanelProps) {
  const [versions, setVersions] = useState<ReportVersion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<ReportVersion | null>(null);
  const [diffData, setDiffData] = useState<VersionDiff | null>(null);
  const [isDiffLoading, setIsDiffLoading] = useState(false);
  const [view, setView] = useState<"list" | "diff">("list");

  useEffect(() => {
    if (open && reportId) {
      setIsLoading(true);
      fetchVersions(reportId)
        .then((v) => setVersions(v))
        .catch((err) => toast.error(err?.message ?? "Failed to load versions"))
        .finally(() => setIsLoading(false));
    }
  }, [open, reportId]);

  const handleViewVersion = async (version: ReportVersion) => {
    try {
      const full = await fetchVersion(reportId, version.id);
      onSelectVersion(full?.contentJson ?? version.contentJson);
      setSelectedVersion(version);
      toast.success(`Viewing version ${version.version}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to load version");
    }
  };

  const handleCompare = async (version: ReportVersion) => {
    setIsDiffLoading(true);
    setView("diff");
    setSelectedVersion(version);
    try {
      const diff = await fetchVersionDiff(reportId, version.id);
      setDiffData(diff);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to load diff");
      setDiffData(null);
    } finally {
      setIsDiffLoading(false);
    }
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <AnimatePresence>
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", bounce: 0.1, duration: 0.4 }}
          className="fixed right-0 top-0 z-50 h-full w-[420px] max-w-[90vw] bg-slate-900 border-l border-white/[0.06] shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              {view === "diff" && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setView("list");
                    setDiffData(null);
                  }}
                  className="h-7 w-7 text-slate-400 hover:text-slate-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              )}
              <History className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-200">
                {view === "diff" ? "Version Diff" : "Version History"}
              </h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 text-slate-400 hover:text-slate-200 hover:bg-white/5"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {view === "list" ? (
              /* Version List */
              isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-20 w-full bg-slate-800/50" />
                  ))}
                </div>
              ) : versions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <History className="h-10 w-10 text-slate-700 mb-3" />
                  <p className="text-sm text-slate-500">No version history yet</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Versions are created when the report is updated
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {versions.map((version, idx) => {
                    let dateStr = "";
                    try {
                      dateStr = format(
                        new Date(version.createdAt),
                        "MMM d, yyyy 'at' h:mm a"
                      );
                    } catch {
                      dateStr = "Unknown date";
                    }

                    return (
                      <motion.div
                        key={version.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className={cn(
                          "rounded-xl border bg-slate-800/30 p-4 transition-all hover:border-blue-500/20 hover:shadow-md",
                          selectedVersion?.id === version.id
                            ? "border-blue-500/30 bg-blue-500/5"
                            : "border-white/[0.06]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 border-blue-500/30 text-blue-400 bg-blue-500/10"
                              >
                                v{version.version}
                              </Badge>
                              {idx === 0 && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 border-emerald-500/30 text-emerald-400"
                                >
                                  Latest
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 mt-1.5">
                              {dateStr}
                            </p>
                            {version.changesSummary && (
                              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                {version.changesSummary}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 mt-3">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewVersion(version)}
                            className="text-xs h-7 border-slate-700 text-slate-300 hover:bg-slate-800 flex-1"
                          >
                            <ChevronRight className="h-3 w-3 mr-1" />
                            View
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCompare(version)}
                            className="text-xs h-7 border-slate-700 text-slate-300 hover:bg-slate-800 flex-1"
                          >
                            <GitCompare className="h-3 w-3 mr-1" />
                            Compare
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )
            ) : (
              /* Diff View */
              isDiffLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                </div>
              ) : !diffData ? (
                <div className="text-center py-16">
                  <p className="text-sm text-slate-500">No diff data available</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedVersion && (
                    <div className="rounded-lg bg-slate-800/30 px-3 py-2 border border-white/[0.06]">
                      <p className="text-xs text-slate-400">
                        Comparing{" "}
                        <span className="text-blue-400 font-medium">
                          v{selectedVersion.version}
                        </span>{" "}
                        with current version
                      </p>
                    </div>
                  )}

                  {/* Added Sections */}
                  {diffData.added?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Plus className="h-3.5 w-3.5 text-emerald-400" />
                        <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                          Added ({diffData.added.length})
                        </h4>
                      </div>
                      <div className="space-y-2">
                        {diffData.added.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3"
                          >
                            <p className="text-xs font-medium text-emerald-400">
                              {item.title ?? item.sectionKey}
                            </p>
                            {item.content && (
                              <pre className="text-xs text-emerald-300/70 mt-1 whitespace-pre-wrap break-words font-mono max-h-32 overflow-auto">
                                {typeof item.content === "string"
                                  ? item.content
                                  : JSON.stringify(item.content, null, 2)}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Removed Sections */}
                  {diffData.removed?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Minus className="h-3.5 w-3.5 text-red-400" />
                        <h4 className="text-xs font-semibold text-red-400 uppercase tracking-wider">
                          Removed ({diffData.removed.length})
                        </h4>
                      </div>
                      <div className="space-y-2">
                        {diffData.removed.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-red-500/20 bg-red-500/5 p-3"
                          >
                            <p className="text-xs font-medium text-red-400 line-through">
                              {item.title ?? item.sectionKey}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Modified Sections */}
                  {diffData.modified?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                        <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                          Modified ({diffData.modified.length})
                        </h4>
                      </div>
                      <div className="space-y-2">
                        {diffData.modified.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-2"
                          >
                            <p className="text-xs font-medium text-amber-400">
                              {item.title ?? item.sectionKey}
                            </p>
                            {item.before && (
                              <div className="rounded bg-red-500/10 p-2">
                                <p className="text-[10px] text-red-400 font-semibold mb-1">
                                  Before:
                                </p>
                                <pre className="text-xs text-red-300/70 whitespace-pre-wrap break-words font-mono max-h-24 overflow-auto">
                                  {typeof item.before === "string"
                                    ? item.before
                                    : JSON.stringify(item.before, null, 2)}
                                </pre>
                              </div>
                            )}
                            {item.after && (
                              <div className="rounded bg-emerald-500/10 p-2">
                                <p className="text-[10px] text-emerald-400 font-semibold mb-1">
                                  After:
                                </p>
                                <pre className="text-xs text-emerald-300/70 whitespace-pre-wrap break-words font-mono max-h-24 overflow-auto">
                                  {typeof item.after === "string"
                                    ? item.after
                                    : JSON.stringify(item.after, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* No changes */}
                  {(!diffData.added?.length &&
                    !diffData.removed?.length &&
                    !diffData.modified?.length) && (
                    <div className="text-center py-10">
                      <p className="text-sm text-slate-500">
                        No differences found
                      </p>
                    </div>
                  )}
                </div>
              )
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-white/[0.06]">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onSelectVersion(null);
                setSelectedVersion(null);
                setView("list");
              }}
              className="w-full border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            >
              Back to Current Version
            </Button>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
