import { useState, useEffect, useCallback } from "react";
import { api } from "@/api";
import { useTranslation } from "@/i18n";
import { toast } from "sonner";
import {
  ClipboardList,
  Calendar,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface AdminTestItem {
  id: number;
  name: string;
  subject: string;
  testDate: string;
  batchName: string;
  branchName: string;
  teacherName: string;
  totalMarks: number;
  scoresEntered: number;
  totalStudents: number;
  isActive: boolean;
  createdAt: string;
}

interface AdminTestsResponse {
  data: AdminTestItem[];
  total: number;
  page: number;
  limit: number;
}

interface UpcomingTest {
  id: number;
  name: string;
  subject: string;
  testDate: string;
  batchName: string;
  branchName: string;
  teacherName: string;
  totalMarks: number;
}

interface BranchItem {
  id: number;
  name: string;
}

interface BatchItem {
  id: number;
  name: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "admin-tests-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes atFadeInUp {
      from { opacity: 0; transform: translateY(24px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .at-fadeInUp { animation: atFadeInUp 0.5s ease forwards; opacity: 0; }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDDMMYYYY(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB");
}

const SUBJECT_COLORS: Record<string, string> = {
  Mathematics: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  Physics: "bg-violet-500/10 text-violet-600 border-violet-500/20",
  Chemistry: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  Biology: "bg-green-500/10 text-green-600 border-green-500/20",
  English: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Hindi: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  History: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  Geography: "bg-teal-500/10 text-teal-600 border-teal-500/20",
  Computer: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
};

function getSubjectBadgeClass(subject: string): string {
  return SUBJECT_COLORS[subject] ?? "bg-primary/10 text-primary border-primary/20";
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function AdminTests() {
  const { t } = useTranslation();

  // Filters
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [filterBranch, setFilterBranch] = useState("");
  const [filterBatch, setFilterBatch] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  // All tests
  const [tests, setTests] = useState<AdminTestItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [testsLoading, setTestsLoading] = useState(false);
  const limit = 15;

  // Upcoming
  const [upcoming, setUpcoming] = useState<UpcomingTest[]>([]);
  const [upcomingLoading, setUpcomingLoading] = useState(false);

  useEffect(() => { ensureAnimationStyles(); }, []);

  // Fetch branches + batches for filters
  useEffect(() => {
    let cancelled = false;
    async function loadFilters() {
      try {
        const [branchData, batchData] = await Promise.all([
          api<BranchItem[] | { data: BranchItem[] }>("/admin/branches").catch(() => []),
          api<BatchItem[] | { data: BatchItem[] }>("/admin/batches").catch(() => []),
        ]);
        if (cancelled) return;
        const brArr = Array.isArray(branchData) ? branchData : (branchData as { data: BranchItem[] })?.data ?? [];
        const baArr = Array.isArray(batchData) ? batchData : (batchData as { data: BatchItem[] })?.data ?? [];
        setBranches(brArr);
        setBatches(baArr);
      } catch {
        // silently fail
      }
    }
    void loadFilters();
    return () => { cancelled = true; };
  }, []);

  // Fetch all tests
  const fetchTests = useCallback(async () => {
    setTestsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (filterBranch) params.set("branch_id", filterBranch);
      if (filterBatch) params.set("batch_id", filterBatch);
      if (filterSubject) params.set("subject", filterSubject);
      if (filterDateFrom) params.set("date_from", filterDateFrom);
      if (filterDateTo) params.set("date_to", filterDateTo);

      const res = await api<AdminTestsResponse>(`/admin/tests?${params.toString()}`);
      setTests(res?.data ?? []);
      setTotal(res?.total ?? 0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch tests";
      toast.error(msg);
      setTests([]);
    } finally {
      setTestsLoading(false);
    }
  }, [page, filterBranch, filterBatch, filterSubject, filterDateFrom, filterDateTo]);

  useEffect(() => { void fetchTests(); }, [fetchTests]);

  // Fetch upcoming
  const fetchUpcoming = useCallback(async () => {
    setUpcomingLoading(true);
    try {
      const data = await api<UpcomingTest[]>("/admin/tests/schedule");
      setUpcoming(data ?? []);
    } catch {
      setUpcoming([]);
    } finally {
      setUpcomingLoading(false);
    }
  }, []);

  useEffect(() => { void fetchUpcoming(); }, [fetchUpcoming]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="at-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 shadow-lg shadow-indigo-500/25">
            <ClipboardList className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              {t("tests.testManagement")}
            </h1>
            <p className="text-sm text-muted-foreground">Overview of all tests across branches</p>
          </div>
        </div>
      </div>

      {/* ═══════ TABS ═══════ */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList className="rounded-xl">
          <TabsTrigger value="all" className="rounded-lg">{t("tests.allTests")}</TabsTrigger>
          <TabsTrigger value="upcoming" className="rounded-lg">{t("tests.upcomingTests")}</TabsTrigger>
        </TabsList>

        {/* ──── ALL TESTS TAB ──── */}
        <TabsContent value="all" className="space-y-4">
          {/* Filters */}
          <div className="at-fadeInUp" style={{ animationDelay: "80ms" }}>
            <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
              <CardContent className="pt-5 pb-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("tests.branch")}</label>
                    <Select value={filterBranch || "all"} onValueChange={(v) => setFilterBranch(v === "all" ? "" : v)}>
                      <SelectTrigger className="rounded-xl"><SelectValue placeholder={t("tests.allBranches")} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t("tests.allBranches")}</SelectItem>
                        {branches.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("tests.batch")}</label>
                    <Select value={filterBatch || "all"} onValueChange={(v) => setFilterBatch(v === "all" ? "" : v)}>
                      <SelectTrigger className="rounded-xl"><SelectValue placeholder={t("tests.allBatches")} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t("tests.allBatches")}</SelectItem>
                        {batches.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("tests.subject")}</label>
                    <Input value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} placeholder="Subject" className="rounded-xl" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("tests.dateFrom")}</label>
                    <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="rounded-xl" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("tests.dateTo")}</label>
                    <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="rounded-xl" />
                  </div>
                  <Button onClick={() => { setPage(1); void fetchTests(); }} className="rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 text-white">
                    <Search className="mr-2 h-4 w-4" />
                    {t("tests.applyFilters")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Table */}
          <div className="at-fadeInUp" style={{ animationDelay: "160ms" }}>
            <Card className="border-border/50 bg-card/80 backdrop-blur-xl overflow-hidden">
              <CardContent className="p-0">
                {testsLoading ? (
                  <div className="p-6 space-y-3">
                    {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
                  </div>
                ) : tests.length === 0 ? (
                  <div className="py-20 text-center">
                    <ClipboardList className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">{t("tests.noTests")}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead className="text-xs font-semibold">{t("tests.testName")}</TableHead>
                          <TableHead className="text-xs font-semibold">{t("tests.teacher")}</TableHead>
                          <TableHead className="text-xs font-semibold">{t("tests.batch")}</TableHead>
                          <TableHead className="text-xs font-semibold">{t("tests.branch")}</TableHead>
                          <TableHead className="text-xs font-semibold">{t("tests.subject")}</TableHead>
                          <TableHead className="text-xs font-semibold">{t("tests.testDate")}</TableHead>
                          <TableHead className="text-xs font-semibold text-center">{t("tests.scoresEntered")}</TableHead>
                          <TableHead className="text-xs font-semibold text-center">{t("common.status")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tests.map((test, i) => (
                          <TableRow key={test.id} className={`transition-colors hover:bg-muted/40 ${i % 2 === 0 ? "" : "bg-muted/15"}`}>
                            <TableCell className="font-semibold text-sm">{test.name}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{test.teacherName ?? "—"}</TableCell>
                            <TableCell className="text-sm">{test.batchName ?? "—"}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{test.branchName ?? "—"}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`rounded-full text-[10px] font-semibold ${getSubjectBadgeClass(test.subject)}`}>
                                {test.subject}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{formatDateDDMMYYYY(test.testDate)}</TableCell>
                            <TableCell className="text-center text-sm font-semibold">
                              {test.scoresEntered ?? 0}/{test.totalStudents ?? 0}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant={test.isActive ? "default" : "secondary"} className="text-[10px] rounded-full">
                                {test.isActive ? t("common.active") : t("common.inactive")}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Pagination */}
          {total > limit && (
            <div className="flex items-center justify-center gap-4 pt-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-xl">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium text-muted-foreground">
                {t("tests.page")} {page} {t("tests.of")} {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-xl">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </TabsContent>

        {/* ──── UPCOMING TESTS TAB ──── */}
        <TabsContent value="upcoming" className="space-y-4">
          {upcomingLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}
            </div>
          ) : upcoming.length === 0 ? (
            <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
              <CardContent className="py-20">
                <div className="flex flex-col items-center gap-4 text-center">
                  <Calendar className="h-12 w-12 text-muted-foreground/30" />
                  <p className="text-lg font-semibold">{t("tests.noUpcoming")}</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcoming.map((test, idx) => (
                <div key={test.id} className="at-fadeInUp" style={{ animationDelay: `${idx * 80}ms` }}>
                  <Card className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-primary/20">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-indigo-500/5 via-transparent to-transparent rounded-bl-full" />
                    <CardContent className="relative pt-5 pb-5 space-y-3">
                      <h3 className="text-base font-bold text-foreground">{test.name}</h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(test.subject)}`}>
                          {test.subject}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{test.totalMarks} marks</span>
                      </div>
                      <div className="space-y-1 text-xs text-muted-foreground">
                        <p><span className="font-medium text-foreground">{t("tests.testDate")}:</span> {formatDateDDMMYYYY(test.testDate)}</p>
                        <p><span className="font-medium text-foreground">{t("tests.batch")}:</span> {test.batchName}</p>
                        <p><span className="font-medium text-foreground">{t("tests.branch")}:</span> {test.branchName}</p>
                        <p><span className="font-medium text-foreground">{t("tests.teacher")}:</span> {test.teacherName}</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
