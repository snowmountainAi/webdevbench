import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface LeaderboardEntry {
  student_id: string;
  full_name: string;
  avg_percentage: number;
}

const Leaderboard = () => {
  const { t } = useLanguage();

  const { data: entries = [] } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      // Get all scores with test total_marks and student profiles
      const { data: scores } = await supabase
        .from("test_scores")
        .select("student_id, score, test_id");

      if (!scores?.length) return [];

      const { data: tests } = await supabase.from("tests").select("id, total_marks");
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name");

      const testMap = new Map(tests?.map((t) => [t.id, t.total_marks]) ?? []);
      const profileMap = new Map(profiles?.map((p) => [p.user_id, p.full_name]) ?? []);

      // Calculate average percentage per student
      const studentScores: Record<string, { total: number; count: number }> = {};
      for (const s of scores) {
        const totalMarks = testMap.get(s.test_id) ?? 100;
        const pct = (s.score / totalMarks) * 100;
        if (!studentScores[s.student_id]) studentScores[s.student_id] = { total: 0, count: 0 };
        studentScores[s.student_id].total += pct;
        studentScores[s.student_id].count += 1;
      }

      const entries: LeaderboardEntry[] = Object.entries(studentScores)
        .map(([sid, { total, count }]) => ({
          student_id: sid,
          full_name: profileMap.get(sid) ?? "Unknown",
          avg_percentage: Math.round(total / count),
        }))
        .sort((a, b) => b.avg_percentage - a.avg_percentage)
        .slice(0, 10);

      return entries;
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("leaderboard")}</h1>
      <Card>
        <CardContent className="pt-6">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No scores recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead className="text-right">Avg %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e, i) => (
                  <TableRow key={e.student_id}>
                    <TableCell className="font-medium">{i + 1}</TableCell>
                    <TableCell>{e.full_name}</TableCell>
                    <TableCell className="text-right font-bold">{e.avg_percentage}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Leaderboard;
