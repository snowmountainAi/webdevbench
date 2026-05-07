import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router";
import {
  Search,
  Briefcase,
  FileText,
  Loader2,
  X,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { searchWorkspace, type SearchResult } from "@/lib/cases-api";

const PRIORITY_STYLES: Record<string, string> = {
  critical: "bg-red-500/15 text-red-400 border-red-500/30",
  high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

export default function GlobalSearch() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery("");
      setResults(null);
    }
  }, [isOpen]);

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchWorkspace(query.trim());
        setResults(data);
      } catch {
        setResults(null);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (type: "case" | "document", id: string, caseId?: string) => {
    setIsOpen(false);
    if (type === "case") {
      navigate(`/cases/${id}`);
    } else if (type === "document" && caseId) {
      navigate(`/cases/${caseId}`);
    }
  };

  const casesResults = results?.cases ?? [];
  const documentResults = results?.documents ?? [];
  const hasResults = casesResults.length > 0 || documentResults.length > 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100]">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={() => setIsOpen(false)}
      />

      {/* Dialog */}
      <div className="relative flex items-start justify-center pt-[15vh]">
        <div className="w-full max-w-xl mx-4 bg-slate-900 border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/50 animate-scale-in overflow-hidden">
          {/* Search Input */}
          <div className="flex items-center gap-3 px-4 h-14 border-b border-white/[0.06]">
            <Search className="h-5 w-5 text-slate-500 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search investigations, documents..."
              className="flex-1 bg-transparent text-lg text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="p-1 rounded-md hover:bg-white/5 text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex text-[10px] font-medium text-slate-600 border border-slate-700/50 rounded px-1.5 py-0.5 bg-slate-800/50">
              ESC
            </kbd>
          </div>

          {/* Results Area */}
          <div className="max-h-[50vh] overflow-y-auto">
            {!query.trim() ? (
              <div className="py-12 text-center">
                <Search className="h-8 w-8 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-600">
                  Type to search across all investigations and documents
                </p>
              </div>
            ) : isSearching ? (
              <div className="py-12 text-center">
                <Loader2 className="h-6 w-6 text-blue-400 mx-auto mb-3 animate-spin" />
                <p className="text-sm text-slate-500">Searching...</p>
              </div>
            ) : !hasResults ? (
              <div className="py-12 text-center">
                <Search className="h-8 w-8 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">
                  No results found for "<span className="text-slate-300">{query}</span>"
                </p>
              </div>
            ) : (
              <div className="py-2">
                {/* Cases Section */}
                {casesResults.length > 0 && (
                  <div>
                    <div className="px-4 py-2">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        Investigations ({casesResults.length})
                      </span>
                    </div>
                    {casesResults.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleSelect("case", c.id)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.04] transition-colors text-left group"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10">
                          <Briefcase className="h-4 w-4 text-blue-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-200 truncate group-hover:text-blue-400 transition-colors">
                            {c.caseName ?? "Untitled"}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {c.targetEntityName ?? ""}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn("text-[9px] px-1.5 py-0 border shrink-0", PRIORITY_STYLES[c.priority] ?? "")}
                        >
                          {c.priority}
                        </Badge>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Documents Section */}
                {documentResults.length > 0 && (
                  <div>
                    {casesResults.length > 0 && (
                      <div className="mx-4 my-1 h-px bg-white/[0.04]" />
                    )}
                    <div className="px-4 py-2">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        Documents ({documentResults.length})
                      </span>
                    </div>
                    {documentResults.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => handleSelect("document", d.id, d.caseId)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.04] transition-colors text-left group"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-500/10">
                          <FileText className="h-4 w-4 text-purple-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-200 truncate group-hover:text-purple-400 transition-colors">
                            {d.fileName ?? "Untitled"}
                          </p>
                          {d.snippet && (
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {d.snippet}
                            </p>
                          )}
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/[0.06] bg-slate-800/30">
            <div className="flex items-center gap-3 text-[10px] text-slate-600">
              <span className="flex items-center gap-1">
                <kbd className="border border-slate-700/50 rounded px-1 py-0.5 bg-slate-800/50">↵</kbd> select
              </span>
              <span className="flex items-center gap-1">
                <kbd className="border border-slate-700/50 rounded px-1 py-0.5 bg-slate-800/50">esc</kbd> close
              </span>
            </div>
            <span className="text-[10px] text-slate-600">VettAI Search</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function useGlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  return { isOpen, setIsOpen, open: () => setIsOpen(true) };
}
