import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import API from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Textarea } from '../components/ui/textarea';
import { Progress } from '../components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Leaderboard } from '../components/Leaderboard';
import { toast } from 'sonner';
import { ClipboardList, BarChart3, CheckCircle, XCircle, MessageCircle, Upload } from 'lucide-react';

const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const fmt = (d) => { if(!d) return '-'; const dt=new Date(d); return `${String(dt.getDate()).padStart(2,'0')}/${String(dt.getMonth()+1).padStart(2,'0')}/${dt.getFullYear()}`; };

export default function StudentDashboard() {
    const { section } = useOutletContext();
    switch(section) {
        case 'attendance': return <AttendanceSection />;
        case 'assignments': return <AssignmentsSection />;
        case 'scores': return <ScoresSection />;
        case 'doubts': return <DoubtsSection />;
        case 'leaderboard': return <Leaderboard />;
        default: return <DashboardSection />;
    }
}

function DashboardSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [announcements, setAnnouncements] = useState([]);

    useEffect(() => {
        API.get(`/dashboard/student/${user.id}`).then(r => setData(r.data)).catch(() => {});
        API.get('/announcements').then(r => setAnnouncements(r.data.slice(0, 3))).catch(() => {});
    }, [user.id]);

    if (!data) return <div className="animate-pulse h-40 bg-slate-200 rounded-xl" />;
    return (
        <div data-testid="student-dashboard">
            {data.has_fee_due && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6 flex items-center gap-2" data-testid="student-fee-alert">
                    <span className="text-yellow-700 font-medium">{t('fee_due_notice')}</span>
                </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="stat-card">
                    <p className="text-sm text-slate-500 mb-2">{t('attendance_pct')}</p>
                    <p className="text-3xl font-bold mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>{data.attendance.percentage}%</p>
                    <Progress value={data.attendance.percentage} className="h-2" />
                    <p className="text-xs text-slate-400 mt-1">{data.attendance.present_days}/{data.attendance.total_days} days</p>
                </div>
                <div className="stat-card">
                    <p className="text-sm text-slate-500 mb-2">{t('recent_scores')}</p>
                    {data.recent_scores?.length ? (
                        <div className="space-y-1">
                            {data.recent_scores.slice(0, 3).map(s => (
                                <div key={s.id} className="flex justify-between text-sm">
                                    <span className="text-slate-600">{s.subject || s.test_name}</span>
                                    <span className={s.percentage < 40 ? 'score-low' : 'score-high'}>{s.percentage}%</span>
                                </div>
                            ))}
                        </div>
                    ) : <p className="text-sm text-slate-400">{t('no_data')}</p>}
                </div>
                <div className="stat-card">
                    <p className="text-sm text-slate-500 mb-2">{t('fee_status')}</p>
                    {data.pending_fees?.length ? (
                        <div className="space-y-1">
                            {data.pending_fees.slice(0, 3).map(f => (
                                <div key={f.id} className="flex justify-between text-sm">
                                    <span>₹{f.amount?.toLocaleString('en-IN')}</span>
                                    <Badge className={f.status === 'overdue' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}>{f.status}</Badge>
                                </div>
                            ))}
                        </div>
                    ) : <p className="text-sm text-green-600 font-medium">All fees paid</p>}
                </div>
            </div>
            {announcements.length > 0 && (
                <Card className="mb-6">
                    <CardHeader><CardTitle>{t('announcements')}</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {announcements.map(a => (
                            <div key={a.id} className="p-3 bg-slate-50 rounded-lg">
                                <div className="flex justify-between mb-1"><p className="font-semibold text-sm">{a.title}</p><span className="text-xs text-slate-400">{fmt(a.created_at)}</span></div>
                                <p className="text-sm text-slate-600">{a.message}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}

function AttendanceSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [records, setRecords] = useState([]);
    const [summary, setSummary] = useState(null);

    useEffect(() => {
        API.get('/attendance', { params: { student_id: user.id } }).then(r => setRecords(r.data)).catch(() => {});
        API.get(`/attendance/summary/${user.id}`).then(r => setSummary(r.data)).catch(() => {});
    }, [user.id]);

    return (
        <div data-testid="student-attendance">
            {summary && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div className="stat-card"><p className="text-sm text-slate-500">{t('total')} Days</p><p className="text-2xl font-bold">{summary.total_days}</p></div>
                    <div className="stat-card"><p className="text-sm text-slate-500">{t('present')}</p><p className="text-2xl font-bold text-green-700">{summary.present_days}</p></div>
                    <div className="stat-card"><p className="text-sm text-slate-500">{t('percentage')}</p><p className="text-2xl font-bold text-blue-900">{summary.percentage}%</p><Progress value={summary.percentage} className="h-2 mt-2" /></div>
                </div>
            )}
            <Card>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader><TableRow><TableHead>{t('date')}</TableHead><TableHead>{t('status')}</TableHead></TableRow></TableHeader>
                        <TableBody>
                            {records.map(r => (
                                <TableRow key={r.id}>
                                    <TableCell>{fmt(r.date)}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            {r.status === 'present' ? <CheckCircle size={16} className="text-green-600" /> : <XCircle size={16} className="text-red-500" />}
                                            <Badge className={r.status === 'present' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>{t(r.status)}</Badge>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {records.length === 0 && <TableRow><TableCell colSpan={2} className="text-center py-8 text-slate-500">{t('no_data')}</TableCell></TableRow>}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

function AssignmentsSection() {
    const { t } = useLanguage();
    const [assignments, setAssignments] = useState([]);
    const [uploading, setUploading] = useState(null);

    useEffect(() => { API.get('/assignments').then(r => setAssignments(r.data)).catch(() => {}); }, []);

    const handleSubmit = async (assignmentId, file) => {
        if (!file) return;
        setUploading(assignmentId);
        const fd = new FormData();
        fd.append('file', file);
        try {
            await API.post(`/assignments/${assignmentId}/submit`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            toast.success(t('success'));
        } catch { toast.error(t('error')); }
        setUploading(null);
    };

    return (
        <div data-testid="student-assignments">
            <div className="space-y-3">
                {assignments.map(a => (
                    <Card key={a.id} data-testid={`assignment-card-${a.id}`}>
                        <CardContent className="p-4">
                            <div className="flex items-start justify-between mb-2">
                                <div><p className="font-semibold">{a.title}</p><p className="text-xs text-slate-500">{a.subject} | Due: {fmt(a.due_date)} | By: {a.teacher_name}</p></div>
                                {a.file_name && (
                                    <a href={`${process.env.REACT_APP_BACKEND_URL}/api/files/${a.file_path}`} target="_blank" rel="noreferrer">
                                        <Button size="sm" variant="outline">{t('download')}</Button>
                                    </a>
                                )}
                            </div>
                            {a.description && <p className="text-sm text-slate-600 mb-3">{a.description}</p>}
                            <div className="flex items-center gap-2">
                                <Input type="file" accept=".pdf,.png,.jpg,.jpeg" className="flex-1" data-testid={`submit-file-${a.id}`}
                                    onChange={e => handleSubmit(a.id, e.target.files[0])} disabled={uploading === a.id} />
                                {uploading === a.id && <span className="text-xs text-slate-500">Uploading...</span>}
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {assignments.length === 0 && <p className="text-center text-slate-500 py-8">{t('no_data')}</p>}
            </div>
        </div>
    );
}

function ScoresSection() {
    const { t } = useLanguage();
    const [scores, setScores] = useState([]);
    useEffect(() => { API.get('/test-scores').then(r => setScores(r.data)).catch(() => {}); }, []);

    return (
        <div data-testid="student-scores">
            <Card>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow><TableHead>Test</TableHead><TableHead>{t('subject')}</TableHead><TableHead>{t('score')}</TableHead><TableHead>{t('total_marks')}</TableHead><TableHead>{t('percentage')}</TableHead><TableHead>{t('date')}</TableHead></TableRow>
                        </TableHeader>
                        <TableBody>
                            {scores.map(s => (
                                <TableRow key={s.id} data-testid={`score-row-${s.id}`}>
                                    <TableCell className="font-medium">{s.test_name}</TableCell>
                                    <TableCell>{s.subject}</TableCell>
                                    <TableCell>{s.score}</TableCell>
                                    <TableCell>{s.total_marks}</TableCell>
                                    <TableCell><span className={s.percentage < 40 ? 'score-low' : 'score-high'}>{s.percentage}%</span></TableCell>
                                    <TableCell className="text-xs">{fmt(s.test_date)}</TableCell>
                                </TableRow>
                            ))}
                            {scores.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-8 text-slate-500">{t('no_data')}</TableCell></TableRow>}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

function DoubtsSection() {
    const { t } = useLanguage();
    const [doubts, setDoubts] = useState([]);
    const [subject, setSubject] = useState('');
    const [question, setQuestion] = useState('');

    const load = () => { API.get('/doubts').then(r => setDoubts(r.data)).catch(() => {}); };
    useEffect(() => { load(); }, []);

    const askDoubt = async (e) => {
        e.preventDefault();
        if (!subject || !question) return;
        try {
            await API.post('/doubts', { subject, question });
            toast.success(t('success'));
            setQuestion(''); load();
        } catch { toast.error(t('error')); }
    };

    return (
        <div data-testid="student-doubts">
            <Card className="mb-6">
                <CardHeader><CardTitle>{t('ask_doubt')}</CardTitle></CardHeader>
                <CardContent>
                    <form onSubmit={askDoubt} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                            <Select value={subject} onValueChange={setSubject}>
                                <SelectTrigger data-testid="doubt-subject"><SelectValue placeholder={t('select_subject')} /></SelectTrigger>
                                <SelectContent>{SUBJECTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                            </Select>
                            <div className="sm:col-span-2">
                                <Input data-testid="doubt-question" placeholder={t('question')} value={question} onChange={e => setQuestion(e.target.value)} />
                            </div>
                            <Button type="submit" data-testid="submit-doubt" className="bg-blue-900 hover:bg-blue-950">{t('submit')}</Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
            <div className="space-y-3">
                {doubts.map(d => (
                    <Card key={d.id} data-testid={`doubt-${d.id}`}>
                        <CardContent className="p-4">
                            <div className="flex items-start gap-3 mb-3">
                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                                    <MessageCircle size={14} className="text-blue-900" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Badge variant="outline" className="text-xs">{d.subject}</Badge>
                                        <span className="text-xs text-slate-400">by {d.student_name} | {fmt(d.created_at)}</span>
                                    </div>
                                    <p className="text-sm font-medium">{d.question}</p>
                                </div>
                            </div>
                            {d.answers?.length > 0 ? (
                                <div className="ml-11 space-y-2">
                                    {d.answers.map(a => (
                                        <div key={a.id} className="p-3 bg-green-50 rounded-lg border border-green-100">
                                            <p className="text-sm">{a.answer}</p>
                                            <p className="text-xs text-green-700 mt-1">- {a.teacher_name} | {fmt(a.created_at)}</p>
                                        </div>
                                    ))}
                                </div>
                            ) : <p className="ml-11 text-xs text-slate-400">{t('no_answers')}</p>}
                        </CardContent>
                    </Card>
                ))}
                {doubts.length === 0 && <p className="text-center text-slate-500 py-8">{t('no_data')}</p>}
            </div>
        </div>
    );
}
