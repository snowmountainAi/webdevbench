import { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import API from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Checkbox } from '../components/ui/checkbox';
import { Textarea } from '../components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Leaderboard } from '../components/Leaderboard';
import { toast } from 'sonner';
import { GraduationCap, ClipboardList, FileText, CheckCircle } from 'lucide-react';

const BATCHES = ['JEE-2025', 'JEE-2026', 'NEET-2025', 'NEET-2026'];
const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const fmt = (d) => { if(!d) return '-'; const dt=new Date(d); return `${String(dt.getDate()).padStart(2,'0')}/${String(dt.getMonth()+1).padStart(2,'0')}/${dt.getFullYear()}`; };

export default function TeacherDashboard() {
    const { section } = useOutletContext();
    switch(section) {
        case 'attendance': return <AttendanceSection />;
        case 'assignments': return <AssignmentsSection />;
        case 'scores': return <ScoresSection />;
        case 'leaderboard': return <Leaderboard />;
        default: return <DashboardSection />;
    }
}

function DashboardSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [data, setData] = useState(null);
    useEffect(() => { API.get('/dashboard/teacher').then(r => setData(r.data)).catch(() => {}); }, []);
    if (!data) return <div className="animate-pulse h-40 bg-slate-200 rounded-xl" />;
    return (
        <div data-testid="teacher-dashboard">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="stat-card">
                    <p className="text-sm text-slate-500 mb-1">{t('branch')}</p>
                    <p className="text-xl font-bold text-blue-900">{data.branch}</p>
                </div>
                <div className="stat-card">
                    <p className="text-sm text-slate-500 mb-1">{t('total_students')}</p>
                    <p className="text-xl font-bold">{data.total_students}</p>
                </div>
                <div className="stat-card">
                    <p className="text-sm text-slate-500 mb-1">{t('attendance')} Today</p>
                    <p className="text-xl font-bold">{data.today_attendance_count} marked</p>
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <CardHeader><CardTitle>{t('upcoming_tests')}</CardTitle></CardHeader>
                    <CardContent>
                        {data.recent_tests?.length ? (
                            <div className="space-y-2">
                                {data.recent_tests.map(te => (
                                    <div key={te.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                        <div><p className="font-medium text-sm">{te.name}</p><p className="text-xs text-slate-500">{te.subject} - {te.batch}</p></div>
                                        <Badge variant="outline">{fmt(te.date)}</Badge>
                                    </div>
                                ))}
                            </div>
                        ) : <p className="text-sm text-slate-500 text-center py-4">{t('no_data')}</p>}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle>{t('assignments')}</CardTitle></CardHeader>
                    <CardContent>
                        {data.recent_assignments?.length ? (
                            <div className="space-y-2">
                                {data.recent_assignments.map(a => (
                                    <div key={a.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                        <div><p className="font-medium text-sm">{a.title}</p><p className="text-xs text-slate-500">{a.subject} - {a.batch}</p></div>
                                        <Badge variant="outline">{fmt(a.created_at)}</Badge>
                                    </div>
                                ))}
                            </div>
                        ) : <p className="text-sm text-slate-500 text-center py-4">{t('no_data')}</p>}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

function AttendanceSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [batch, setBatch] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [students, setStudents] = useState([]);
    const [attendance, setAttendance] = useState({});
    const [saving, setSaving] = useState(false);

    const loadStudents = useCallback(() => {
        if (!batch) return;
        API.get('/users', { params: { role: 'student', branch: user.branch, batch } })
            .then(r => {
                setStudents(r.data);
                const init = {};
                r.data.forEach(s => { init[s.id] = 'present'; });
                setAttendance(init);
            }).catch(() => {});
        // Load existing attendance for this date
        if (date) {
            API.get('/attendance', { params: { batch, branch: user.branch, date } })
                .then(r => {
                    if (r.data.length) {
                        const existing = {};
                        r.data.forEach(a => { existing[a.student_id] = a.status; });
                        setAttendance(prev => ({ ...prev, ...existing }));
                    }
                }).catch(() => {});
        }
    }, [batch, date, user.branch]);

    useEffect(() => { loadStudents(); }, [loadStudents]);

    const toggleAttendance = (sid) => {
        setAttendance(prev => ({ ...prev, [sid]: prev[sid] === 'present' ? 'absent' : 'present' }));
    };

    const saveAttendance = async () => {
        setSaving(true);
        try {
            const records = Object.entries(attendance).map(([student_id, status]) => ({ student_id, status }));
            await API.post('/attendance/mark', { date, batch, branch: user.branch, records });
            toast.success(t('success'));
        } catch { toast.error(t('error')); }
        setSaving(false);
    };

    return (
        <div data-testid="teacher-attendance">
            <div className="flex flex-wrap items-center gap-3 mb-6">
                <Select value={batch} onValueChange={setBatch}>
                    <SelectTrigger className="w-40" data-testid="att-batch-select"><SelectValue placeholder={t('select_batch')} /></SelectTrigger>
                    <SelectContent>{BATCHES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
                <Input type="date" data-testid="att-date-input" className="w-44" value={date} onChange={e => setDate(e.target.value)} />
                <div className="flex-1" />
                <Button data-testid="save-attendance-btn" onClick={saveAttendance} disabled={!batch || saving || !students.length} className="bg-blue-900 hover:bg-blue-950">
                    <CheckCircle size={16} className="mr-1" /> {t('mark_attendance')}
                </Button>
            </div>
            {batch && students.length > 0 ? (
                <Card>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow><TableHead>{t('name')}</TableHead><TableHead>{t('email')}</TableHead><TableHead className="text-center">{t('present')}</TableHead></TableRow>
                            </TableHeader>
                            <TableBody>
                                {students.map(s => (
                                    <TableRow key={s.id} data-testid={`att-row-${s.id}`} className={attendance[s.id] === 'absent' ? 'bg-red-50' : ''}>
                                        <TableCell className="font-medium">{s.name}</TableCell>
                                        <TableCell className="text-xs text-slate-500">{s.email}</TableCell>
                                        <TableCell className="text-center">
                                            <Checkbox
                                                data-testid={`att-check-${s.id}`}
                                                checked={attendance[s.id] === 'present'}
                                                onCheckedChange={() => toggleAttendance(s.id)}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            ) : batch ? <p className="text-center text-slate-500 py-8">{t('no_data')}</p> : <p className="text-center text-slate-400 py-12">Select a batch to mark attendance</p>}
        </div>
    );
}

function AssignmentsSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [assignments, setAssignments] = useState([]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [form, setForm] = useState({ title:'', description:'', subject:'', batch:'', due_date:'' });
    const [file, setFile] = useState(null);
    const [subsDialog, setSubsDialog] = useState(null);
    const [subs, setSubs] = useState([]);

    const load = () => { API.get('/assignments').then(r => setAssignments(r.data)).catch(() => {}); };
    useEffect(() => { load(); }, []);

    const handleCreate = async (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('title', form.title); fd.append('description', form.description);
        fd.append('subject', form.subject); fd.append('batch', form.batch);
        fd.append('branch', user.branch); fd.append('due_date', form.due_date);
        if (file) fd.append('file', file);
        try {
            await API.post('/assignments', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            toast.success(t('success'));
            setDialogOpen(false); setForm({ title:'', description:'', subject:'', batch:'', due_date:'' }); setFile(null); load();
        } catch { toast.error(t('error')); }
    };

    const viewSubs = async (aId) => {
        setSubsDialog(aId);
        API.get(`/assignments/${aId}/submissions`).then(r => setSubs(r.data)).catch(() => {});
    };

    return (
        <div data-testid="teacher-assignments">
            <div className="flex items-center justify-between mb-6">
                <h3 className="page-header mb-0">{t('assignments')}</h3>
                <Button data-testid="upload-assignment-btn" onClick={() => setDialogOpen(true)} className="bg-blue-900 hover:bg-blue-950">{t('upload_assignment')}</Button>
            </div>
            <div className="space-y-3">
                {assignments.map(a => (
                    <Card key={a.id} data-testid={`assignment-${a.id}`}>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="font-semibold">{a.title}</p>
                                <p className="text-xs text-slate-500">{a.subject} | {a.batch} | {a.branch} | Due: {fmt(a.due_date)}</p>
                                {a.description && <p className="text-sm text-slate-600 mt-1">{a.description}</p>}
                            </div>
                            <div className="flex items-center gap-3">
                                {a.file_name && <Badge variant="outline" className="text-xs">{a.file_name}</Badge>}
                                <Button size="sm" variant="outline" onClick={() => viewSubs(a.id)}>{t('submission_count')}: {a.submission_count}</Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {assignments.length === 0 && <p className="text-center text-slate-500 py-8">{t('no_data')}</p>}
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{t('upload_assignment')}</DialogTitle></DialogHeader>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div><Label>{t('title')}</Label><Input data-testid="assign-title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} required /></div>
                        <div><Label>{t('description')}</Label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={3} /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label>{t('subject')}</Label>
                                <Select value={form.subject} onValueChange={v => setForm({...form, subject: v})}><SelectTrigger><SelectValue placeholder={t('select_subject')} /></SelectTrigger>
                                    <SelectContent>{SUBJECTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('batch')}</Label>
                                <Select value={form.batch} onValueChange={v => setForm({...form, batch: v})}><SelectTrigger><SelectValue placeholder={t('select_batch')} /></SelectTrigger>
                                    <SelectContent>{BATCHES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div><Label>{t('due_date')}</Label><Input type="date" value={form.due_date} onChange={e => setForm({...form, due_date: e.target.value})} /></div>
                        <div><Label>{t('file')} (PDF/Image)</Label><Input data-testid="assign-file" type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files[0])} /></div>
                        <Button type="submit" data-testid="submit-assignment" className="w-full bg-blue-900 hover:bg-blue-950">{t('create')}</Button>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={!!subsDialog} onOpenChange={() => setSubsDialog(null)}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{t('submission_count')}</DialogTitle></DialogHeader>
                    {subs.length ? (
                        <Table>
                            <TableHeader><TableRow><TableHead>{t('name')}</TableHead><TableHead>{t('file')}</TableHead><TableHead>{t('date')}</TableHead></TableRow></TableHeader>
                            <TableBody>
                                {subs.map(s => (
                                    <TableRow key={s.id}>
                                        <TableCell>{s.student_name}</TableCell>
                                        <TableCell><a href={`${process.env.REACT_APP_BACKEND_URL}/api/files/${s.file_path}`} target="_blank" rel="noreferrer" className="text-blue-600 underline text-sm">{s.file_name}</a></TableCell>
                                        <TableCell className="text-xs">{fmt(s.submitted_at)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : <p className="text-center text-slate-500 py-4">{t('no_data')}</p>}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function ScoresSection() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [tests, setTests] = useState([]);
    const [selectedTest, setSelectedTest] = useState(null);
    const [students, setStudents] = useState([]);
    const [scores, setScores] = useState({});
    const [createOpen, setCreateOpen] = useState(false);
    const [testForm, setTestForm] = useState({ name:'', subject:'', batch:'', total_marks:'100', date:'' });

    useEffect(() => { API.get('/tests').then(r => setTests(r.data)).catch(() => {}); }, []);

    const selectTest = async (test) => {
        setSelectedTest(test);
        const stuRes = await API.get('/users', { params: { role: 'student', branch: user.branch, batch: test.batch } });
        setStudents(stuRes.data);
        const scRes = await API.get('/test-scores', { params: { test_id: test.id } });
        const init = {};
        stuRes.data.forEach(s => { init[s.id] = ''; });
        scRes.data.forEach(sc => { init[sc.student_id] = String(sc.score); });
        setScores(init);
    };

    const saveScores = async () => {
        const entries = Object.entries(scores).filter(([, v]) => v !== '').map(([student_id, score]) => ({ student_id, score: parseInt(score) }));
        try {
            await API.post('/test-scores', { test_id: selectedTest.id, scores: entries });
            toast.success(t('success'));
        } catch { toast.error(t('error')); }
    };

    const createTest = async (e) => {
        e.preventDefault();
        try {
            await API.post('/tests', { ...testForm, branch: user.branch, total_marks: parseInt(testForm.total_marks) });
            toast.success(t('success'));
            setCreateOpen(false); setTestForm({ name:'', subject:'', batch:'', total_marks:'100', date:'' });
            API.get('/tests').then(r => setTests(r.data));
        } catch { toast.error(t('error')); }
    };

    return (
        <div data-testid="teacher-scores">
            <div className="flex items-center justify-between mb-6">
                <h3 className="page-header mb-0">{t('test_scores')}</h3>
                <Button data-testid="create-test-btn" onClick={() => setCreateOpen(true)} className="bg-blue-900 hover:bg-blue-950">{t('create_test')}</Button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="space-y-2">
                    {tests.map(te => (
                        <button key={te.id} data-testid={`test-item-${te.id}`}
                            onClick={() => selectTest(te)}
                            className={`w-full text-left p-3 rounded-lg border transition-colors ${selectedTest?.id === te.id ? 'border-blue-900 bg-blue-50' : 'hover:bg-slate-50'}`}>
                            <p className="font-medium text-sm">{te.name}</p>
                            <p className="text-xs text-slate-500">{te.subject} | {te.batch} | {fmt(te.date)}</p>
                        </button>
                    ))}
                    {tests.length === 0 && <p className="text-center text-slate-500 py-4">{t('no_data')}</p>}
                </div>
                <div className="lg:col-span-2">
                    {selectedTest ? (
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span>{selectedTest.name} ({selectedTest.subject})</span>
                                    <Button data-testid="save-scores-btn" onClick={saveScores} className="bg-blue-900 hover:bg-blue-950" size="sm">{t('save')}</Button>
                                </CardTitle>
                                <p className="text-sm text-slate-500">{t('total_marks')}: {selectedTest.total_marks}</p>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader><TableRow><TableHead>{t('name')}</TableHead><TableHead className="w-32">{t('score')}</TableHead><TableHead>{t('percentage')}</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {students.map(s => {
                                            const sc = scores[s.id] || '';
                                            const pct = sc ? Math.round(parseInt(sc) / selectedTest.total_marks * 100) : null;
                                            return (
                                                <TableRow key={s.id}>
                                                    <TableCell className="font-medium">{s.name}</TableCell>
                                                    <TableCell>
                                                        <Input data-testid={`score-input-${s.id}`} type="number" min="0" max={selectedTest.total_marks}
                                                            value={sc} onChange={e => setScores(prev => ({ ...prev, [s.id]: e.target.value }))}
                                                            className="w-24" placeholder="0" />
                                                    </TableCell>
                                                    <TableCell>{pct !== null ? <span className={pct < 40 ? 'score-low' : 'score-high'}>{pct}%</span> : '-'}</TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    ) : <p className="text-center text-slate-400 py-12">Select a test to enter scores</p>}
                </div>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{t('create_test')}</DialogTitle></DialogHeader>
                    <form onSubmit={createTest} className="space-y-4">
                        <div><Label>{t('name')}</Label><Input data-testid="test-name" value={testForm.name} onChange={e => setTestForm({...testForm, name: e.target.value})} required /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label>{t('subject')}</Label>
                                <Select value={testForm.subject} onValueChange={v => setTestForm({...testForm, subject: v})}><SelectTrigger><SelectValue placeholder={t('select_subject')} /></SelectTrigger>
                                    <SelectContent>{SUBJECTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('batch')}</Label>
                                <Select value={testForm.batch} onValueChange={v => setTestForm({...testForm, batch: v})}><SelectTrigger><SelectValue placeholder={t('select_batch')} /></SelectTrigger>
                                    <SelectContent>{BATCHES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label>{t('total_marks')}</Label><Input type="number" value={testForm.total_marks} onChange={e => setTestForm({...testForm, total_marks: e.target.value})} required /></div>
                            <div><Label>{t('date')}</Label><Input type="date" value={testForm.date} onChange={e => setTestForm({...testForm, date: e.target.value})} required /></div>
                        </div>
                        <Button type="submit" data-testid="submit-test" className="w-full bg-blue-900 hover:bg-blue-950">{t('create')}</Button>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
