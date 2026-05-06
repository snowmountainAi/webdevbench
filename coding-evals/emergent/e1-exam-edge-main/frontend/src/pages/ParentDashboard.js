import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import API from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Leaderboard } from '../components/Leaderboard';
import { CheckCircle, XCircle, AlertTriangle } from 'lucide-react';

const fmt = (d) => { if(!d) return '-'; const dt=new Date(d); return `${String(dt.getDate()).padStart(2,'0')}/${String(dt.getMonth()+1).padStart(2,'0')}/${dt.getFullYear()}`; };

export default function ParentDashboard() {
    const { section } = useOutletContext();
    if (section === 'leaderboard') return <Leaderboard />;
    return <DashboardSection />;
}

function DashboardSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [announcements, setAnnouncements] = useState([]);

    useEffect(() => {
        API.get(`/dashboard/parent/${user.id}`).then(r => setData(r.data)).catch(() => {});
        API.get('/announcements').then(r => setAnnouncements(r.data.slice(0, 5))).catch(() => {});
    }, [user.id]);

    if (!data) return <div className="animate-pulse h-40 bg-slate-200 rounded-xl" />;

    return (
        <div data-testid="parent-dashboard">
            {data.children?.map(child => (
                <div key={child.child.id} className="mb-8">
                    <h3 className="text-xl font-bold mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
                        {child.child.name}
                        <Badge variant="outline" className="ml-3">{child.child.branch}</Badge>
                        <Badge variant="outline" className="ml-1">{child.child.batch}</Badge>
                    </h3>

                    {child.has_fee_due && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-4 flex items-center gap-2" data-testid="parent-fee-alert">
                            <AlertTriangle size={16} className="text-yellow-600" />
                            <span className="text-yellow-700 font-medium text-sm">{t('fee_due_notice')}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                        {/* Attendance */}
                        <Card>
                            <CardContent className="p-4">
                                <p className="text-sm text-slate-500 mb-2">{t('attendance_pct')}</p>
                                <p className="text-3xl font-bold mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    {child.attendance.percentage}%
                                </p>
                                <Progress value={child.attendance.percentage} className="h-2" />
                                <p className="text-xs text-slate-400 mt-1">
                                    {child.attendance.present_days}/{child.attendance.total_days} days
                                </p>
                            </CardContent>
                        </Card>

                        {/* Latest Score */}
                        <Card>
                            <CardContent className="p-4">
                                <p className="text-sm text-slate-500 mb-2">{t('recent_scores')}</p>
                                {child.latest_score ? (
                                    <div>
                                        <p className={`text-3xl font-bold mb-1 ${child.latest_score.percentage < 40 ? 'text-red-600' : 'text-green-700'}`} style={{ fontFamily: 'Outfit, sans-serif' }}>
                                            {child.latest_score.percentage}%
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            {child.latest_score.test_name} ({child.latest_score.subject})
                                        </p>
                                        <p className="text-xs text-slate-400">
                                            {child.latest_score.score}/{child.latest_score.total_marks}
                                        </p>
                                    </div>
                                ) : <p className="text-sm text-slate-400">{t('no_data')}</p>}
                            </CardContent>
                        </Card>

                        {/* Fee Status */}
                        <Card>
                            <CardContent className="p-4">
                                <p className="text-sm text-slate-500 mb-2">{t('fee_status')}</p>
                                {child.pending_fees?.length > 0 ? (
                                    <div className="space-y-1">
                                        {child.pending_fees.map(f => (
                                            <div key={f.id} className="flex justify-between text-sm">
                                                <span>₹{f.amount?.toLocaleString('en-IN')}</span>
                                                <Badge className={f.status === 'overdue' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}>
                                                    {f.status}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <CheckCircle size={18} className="text-green-600" />
                                        <span className="text-sm text-green-600 font-medium">All fees paid</span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Child's Test Scores */}
                    <ChildScores childId={child.child.id} />
                </div>
            ))}

            {/* Announcements */}
            {announcements.length > 0 && (
                <Card className="mt-6">
                    <CardHeader><CardTitle>{t('announcements')}</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {announcements.map(a => (
                            <div key={a.id} className="p-3 bg-slate-50 rounded-lg" data-testid={`parent-announcement-${a.id}`}>
                                <div className="flex justify-between mb-1">
                                    <p className="font-semibold text-sm">{a.title}</p>
                                    <span className="text-xs text-slate-400">{fmt(a.created_at)}</span>
                                </div>
                                <p className="text-sm text-slate-600">{a.message}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}

function ChildScores({ childId }) {
    const { t } = useLanguage();
    const [scores, setScores] = useState([]);
    useEffect(() => {
        API.get('/test-scores', { params: { student_id: childId } }).then(r => setScores(r.data)).catch(() => {});
    }, [childId]);

    if (!scores.length) return null;

    return (
        <Card>
            <CardHeader><CardTitle className="text-base">{t('test_scores')}</CardTitle></CardHeader>
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Test</TableHead>
                            <TableHead>{t('subject')}</TableHead>
                            <TableHead>{t('score')}</TableHead>
                            <TableHead>{t('percentage')}</TableHead>
                            <TableHead>{t('date')}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {scores.map(s => (
                            <TableRow key={s.id}>
                                <TableCell className="font-medium">{s.test_name}</TableCell>
                                <TableCell>{s.subject}</TableCell>
                                <TableCell>{s.score}/{s.total_marks}</TableCell>
                                <TableCell>
                                    <span className={s.percentage < 40 ? 'text-red-600 font-bold' : s.percentage >= 80 ? 'text-green-600 font-bold' : ''}>
                                        {s.percentage}%
                                    </span>
                                </TableCell>
                                <TableCell className="text-xs">{fmt(s.test_date)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
