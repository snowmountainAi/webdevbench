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
import { Textarea } from '../components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Leaderboard } from '../components/Leaderboard';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import { GraduationCap, Users as UsersIcon, Wallet, TrendingUp, Plus, Trash2, Download } from 'lucide-react';

const BRANCHES = ['Kothrud', 'Hinjewadi', 'Wakad'];
const BATCHES = ['JEE-2025', 'JEE-2026', 'NEET-2025', 'NEET-2026'];
const ROLES = ['student', 'teacher', 'parent'];
const COURSES = ['JEE', 'NEET'];

const fmt = (d) => {
    if (!d) return '-';
    const dt = new Date(d);
    return `${String(dt.getDate()).padStart(2,'0')}/${String(dt.getMonth()+1).padStart(2,'0')}/${dt.getFullYear()}`;
};

export default function AdminDashboard() {
    const { section } = useOutletContext();
    switch (section) {
        case 'users': return <UsersSection />;
        case 'fees': return <FeesSection />;
        case 'announcements': return <AnnouncementsSection />;
        case 'reports': return <ReportsSection />;
        case 'leaderboard': return <Leaderboard />;
        default: return <OverviewSection />;
    }
}

function OverviewSection() {
    const { t } = useLanguage();
    const [stats, setStats] = useState(null);
    useEffect(() => { API.get('/dashboard/admin').then(r => setStats(r.data)).catch(() => {}); }, []);
    if (!stats) return <div className="animate-pulse space-y-4"><div className="h-24 bg-slate-200 rounded-xl" /><div className="h-24 bg-slate-200 rounded-xl" /></div>;
    return (
        <div data-testid="admin-overview">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <StatCard icon={GraduationCap} label={t('total_students')} value={stats.total_students} color="blue" />
                <StatCard icon={UsersIcon} label={t('total_teachers')} value={stats.total_teachers} color="sky" />
                <StatCard icon={Wallet} label={t('fee_collected')} value={`₹${(stats.fee_collected||0).toLocaleString('en-IN')}`} color="green" />
                <StatCard icon={TrendingUp} label={t('fee_pending')} value={`₹${(stats.fee_pending||0).toLocaleString('en-IN')}`} color="orange" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <CardHeader><CardTitle>{t('branch_attendance')}</CardTitle></CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={stats.branch_stats}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="branch" fontSize={12} />
                                <YAxis domain={[0,100]} fontSize={12} />
                                <Tooltip />
                                <Bar dataKey="attendance_percentage" fill="#1e3a8a" radius={[6,6,0,0]} name="Attendance %" />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle>{t('upcoming_tests')}</CardTitle></CardHeader>
                    <CardContent>
                        {stats.upcoming_tests?.length ? (
                            <Table>
                                <TableHeader><TableRow><TableHead>{t('name')}</TableHead><TableHead>{t('subject')}</TableHead><TableHead>{t('batch')}</TableHead><TableHead>{t('date')}</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {stats.upcoming_tests.map(te => (
                                        <TableRow key={te.id}><TableCell className="font-medium">{te.name}</TableCell><TableCell>{te.subject}</TableCell><TableCell><Badge variant="outline">{te.batch}</Badge></TableCell><TableCell>{fmt(te.date)}</TableCell></TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : <p className="text-sm text-slate-500 py-4 text-center">{t('no_data')}</p>}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

function StatCard({ icon: Icon, label, value, color }) {
    const colors = { blue: 'bg-blue-50 text-blue-900', sky: 'bg-sky-50 text-sky-700', green: 'bg-green-50 text-green-700', orange: 'bg-orange-50 text-orange-700' };
    return (
        <div className="stat-card">
            <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${colors[color]}`}><Icon size={18} /></div>
            </div>
            <p className="text-2xl font-bold tracking-tight" style={{ fontFamily: 'Outfit, sans-serif' }}>{value}</p>
        </div>
    );
}

function UsersSection() {
    const { t } = useLanguage();
    const [users, setUsers] = useState([]);
    const [filterRole, setFilterRole] = useState('');
    const [filterBranch, setFilterBranch] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [form, setForm] = useState({ name:'', email:'', password:'student123', role:'student', branch:'', batch:'', course:'', phone:'', parent_email:'' });

    const load = useCallback(() => {
        const params = {};
        if (filterRole) params.role = filterRole;
        if (filterBranch) params.branch = filterBranch;
        API.get('/users', { params }).then(r => setUsers(r.data)).catch(() => {});
    }, [filterRole, filterBranch]);

    useEffect(() => { load(); }, [load]);

    const handleCreate = async (e) => {
        e.preventDefault();
        try {
            await API.post('/users', form);
            toast.success(t('success'));
            setDialogOpen(false);
            setForm({ name:'', email:'', password:'student123', role:'student', branch:'', batch:'', course:'', phone:'', parent_email:'' });
            load();
        } catch (err) {
            toast.error(err.response?.data?.detail || t('error'));
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this user?')) return;
        try { await API.delete(`/users/${id}`); toast.success(t('success')); load(); } catch { toast.error(t('error')); }
    };

    return (
        <div data-testid="admin-users">
            <div className="flex flex-wrap items-center gap-3 mb-6">
                <Select value={filterRole} onValueChange={setFilterRole}>
                    <SelectTrigger className="w-40" data-testid="filter-role"><SelectValue placeholder={t('select_role')} /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{t('all')}</SelectItem>
                        {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={filterBranch} onValueChange={setFilterBranch}>
                    <SelectTrigger className="w-40" data-testid="filter-branch"><SelectValue placeholder={t('select_branch')} /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{t('all')}</SelectItem>
                        {BRANCHES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                </Select>
                <div className="flex-1" />
                <Button data-testid="add-user-btn" onClick={() => setDialogOpen(true)} className="bg-blue-900 hover:bg-blue-950">
                    <Plus size={16} className="mr-1" /> {t('add_user')}
                </Button>
            </div>
            <Card>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('name')}</TableHead><TableHead>{t('email')}</TableHead><TableHead>{t('role')}</TableHead>
                                <TableHead>{t('branch')}</TableHead><TableHead>{t('batch')}</TableHead><TableHead>{t('status')}</TableHead><TableHead />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {users.map(u => (
                                <TableRow key={u.id} data-testid={`user-row-${u.id}`}>
                                    <TableCell className="font-medium">{u.name}</TableCell>
                                    <TableCell className="text-slate-500 text-xs">{u.email}</TableCell>
                                    <TableCell><Badge variant="outline" className="capitalize">{u.role}</Badge></TableCell>
                                    <TableCell>{u.branch || '-'}</TableCell>
                                    <TableCell>{u.batch || '-'}</TableCell>
                                    <TableCell>
                                        <Badge className={u.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}>{u.status}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Button variant="ghost" size="sm" onClick={() => handleDelete(u.id)} data-testid={`delete-user-${u.id}`}>
                                            <Trash2 size={14} className="text-red-500" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {users.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-slate-500 py-8">{t('no_data')}</TableCell></TableRow>}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader><DialogTitle>{t('add_user')}</DialogTitle></DialogHeader>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label>{t('name')}</Label><Input data-testid="new-user-name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
                            <div><Label>{t('email')}</Label><Input data-testid="new-user-email" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required /></div>
                            <div><Label>{t('password')}</Label><Input data-testid="new-user-password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required /></div>
                            <div><Label>{t('role')}</Label>
                                <Select value={form.role} onValueChange={v => setForm({...form, role: v})}><SelectTrigger data-testid="new-user-role"><SelectValue /></SelectTrigger>
                                    <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('branch')}</Label>
                                <Select value={form.branch} onValueChange={v => setForm({...form, branch: v})}><SelectTrigger data-testid="new-user-branch"><SelectValue placeholder={t('select_branch')} /></SelectTrigger>
                                    <SelectContent>{BRANCHES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('batch')}</Label>
                                <Select value={form.batch} onValueChange={v => setForm({...form, batch: v})}><SelectTrigger><SelectValue placeholder={t('select_batch')} /></SelectTrigger>
                                    <SelectContent>{BATCHES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('course')}</Label>
                                <Select value={form.course} onValueChange={v => setForm({...form, course: v})}><SelectTrigger><SelectValue placeholder="Course" /></SelectTrigger>
                                    <SelectContent>{COURSES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('phone')}</Label><Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} /></div>
                        </div>
                        {form.role === 'student' && (
                            <div><Label>{t('parent_email')}</Label><Input value={form.parent_email} onChange={e => setForm({...form, parent_email: e.target.value})} placeholder="parent@email.com" /></div>
                        )}
                        <div className="flex justify-end gap-3 pt-2">
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>{t('cancel')}</Button>
                            <Button type="submit" data-testid="submit-new-user" className="bg-blue-900 hover:bg-blue-950">{t('create')}</Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function FeesSection() {
    const { t } = useLanguage();
    const [fees, setFees] = useState([]);
    const [month, setMonth] = useState(String(new Date().getMonth() + 1));
    const [year, setYear] = useState(String(new Date().getFullYear()));
    const [branchFilter, setBranchFilter] = useState('');

    const load = useCallback(() => {
        const params = {};
        if (month) params.month = month;
        if (year) params.year = year;
        if (branchFilter && branchFilter !== 'all') params.branch = branchFilter;
        API.get('/fees', { params }).then(r => setFees(r.data)).catch(() => {});
    }, [month, year, branchFilter]);

    useEffect(() => { load(); }, [load]);

    const generateFees = async () => {
        try {
            const res = await API.post('/fees/generate', { month: parseInt(month), year: parseInt(year) });
            toast.success(`Generated ${res.data.generated} fee records`);
            load();
        } catch { toast.error(t('error')); }
    };

    const markPaid = async (feeId) => {
        try { await API.post('/fees/record-payment', { fee_id: feeId }); toast.success(t('success')); load(); } catch { toast.error(t('error')); }
    };

    const paidCount = fees.filter(f => f.status === 'paid').length;
    const pendCount = fees.filter(f => f.status !== 'paid').length;
    const collected = fees.filter(f => f.status === 'paid').reduce((s, f) => s + f.amount, 0);

    return (
        <div data-testid="admin-fees">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="stat-card"><p className="text-sm text-slate-500 mb-1">{t('paid')}</p><p className="text-xl font-bold text-green-700">{paidCount}</p></div>
                <div className="stat-card"><p className="text-sm text-slate-500 mb-1">{t('pending')}</p><p className="text-xl font-bold text-orange-600">{pendCount}</p></div>
                <div className="stat-card"><p className="text-sm text-slate-500 mb-1">{t('fee_collected')}</p><p className="text-xl font-bold text-blue-900">₹{collected.toLocaleString('en-IN')}</p></div>
            </div>
            <div className="flex flex-wrap items-center gap-3 mb-4">
                <Select value={month} onValueChange={setMonth}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>{Array.from({length:12},(_,i)=>i+1).map(m=><SelectItem key={m} value={String(m)}>{new Date(2024,m-1).toLocaleString('en',{month:'short'})}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={year} onValueChange={setYear}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>{[2024,2025,2026].map(y=><SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={branchFilter} onValueChange={setBranchFilter}><SelectTrigger className="w-36"><SelectValue placeholder={t('select_branch')} /></SelectTrigger>
                    <SelectContent><SelectItem value="all">{t('all')}</SelectItem>{BRANCHES.map(b=><SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
                <div className="flex-1" />
                <Button data-testid="generate-fees-btn" onClick={generateFees} className="bg-blue-900 hover:bg-blue-950">{t('generate_fees')}</Button>
            </div>
            <Card>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow><TableHead>{t('name')}</TableHead><TableHead>{t('branch')}</TableHead><TableHead>{t('course')}</TableHead><TableHead>Amount</TableHead><TableHead>{t('status')}</TableHead><TableHead /></TableRow>
                        </TableHeader>
                        <TableBody>
                            {fees.map(f => (
                                <TableRow key={f.id}>
                                    <TableCell className="font-medium">{f.student_name}</TableCell>
                                    <TableCell>{f.branch}</TableCell>
                                    <TableCell><Badge variant="outline">{f.course}</Badge></TableCell>
                                    <TableCell>₹{f.amount?.toLocaleString('en-IN')}</TableCell>
                                    <TableCell>
                                        <Badge className={f.status==='paid'?'bg-green-100 text-green-700':f.status==='overdue'?'bg-red-100 text-red-700':'bg-yellow-100 text-yellow-700'}>{f.status}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        {f.status !== 'paid' && <Button size="sm" variant="outline" data-testid={`mark-paid-${f.id}`} onClick={() => markPaid(f.id)}>{t('mark_paid')}</Button>}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {fees.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-8 text-slate-500">{t('no_data')}</TableCell></TableRow>}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

function AnnouncementsSection() {
    const { t } = useLanguage();
    const [list, setList] = useState([]);
    const [form, setForm] = useState({ title:'', message:'', target_branch:'all', target_batch:'all' });

    useEffect(() => { API.get('/announcements').then(r => setList(r.data)).catch(() => {}); }, []);

    const handlePost = async (e) => {
        e.preventDefault();
        try {
            await API.post('/announcements', form);
            toast.success(t('success'));
            setForm({ title:'', message:'', target_branch:'all', target_batch:'all' });
            API.get('/announcements').then(r => setList(r.data));
        } catch { toast.error(t('error')); }
    };

    return (
        <div data-testid="admin-announcements" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
                <CardHeader><CardTitle>{t('post_announcement')}</CardTitle></CardHeader>
                <CardContent>
                    <form onSubmit={handlePost} className="space-y-4">
                        <div><Label>{t('title')}</Label><Input data-testid="announcement-title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} required /></div>
                        <div><Label>{t('message')}</Label><Textarea data-testid="announcement-message" value={form.message} onChange={e => setForm({...form, message: e.target.value})} rows={4} required /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label>{t('target_branch')}</Label>
                                <Select value={form.target_branch} onValueChange={v => setForm({...form, target_branch: v})}><SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent><SelectItem value="all">{t('all')}</SelectItem>{BRANCHES.map(b=><SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div><Label>{t('target_batch')}</Label>
                                <Select value={form.target_batch} onValueChange={v => setForm({...form, target_batch: v})}><SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent><SelectItem value="all">{t('all')}</SelectItem>{BATCHES.map(b=><SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        </div>
                        <Button type="submit" data-testid="post-announcement-btn" className="w-full bg-blue-900 hover:bg-blue-950">{t('post_announcement')}</Button>
                    </form>
                </CardContent>
            </Card>
            <div className="space-y-3">
                {list.map(a => (
                    <Card key={a.id} data-testid={`announcement-${a.id}`}>
                        <CardContent className="p-4">
                            <div className="flex items-start justify-between mb-2">
                                <h3 className="font-semibold">{a.title}</h3>
                                <span className="text-xs text-slate-400">{fmt(a.created_at)}</span>
                            </div>
                            <p className="text-sm text-slate-600 mb-2">{a.message}</p>
                            <div className="flex gap-2">
                                <Badge variant="outline" className="text-xs">{a.target_branch}</Badge>
                                <Badge variant="outline" className="text-xs">{a.target_batch}</Badge>
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {list.length === 0 && <p className="text-center text-slate-500 py-8">{t('no_data')}</p>}
            </div>
        </div>
    );
}

function ReportsSection() {
    const { t } = useLanguage();
    const [month, setMonth] = useState(String(new Date().getMonth() + 1));
    const [year, setYear] = useState(String(new Date().getFullYear()));
    const [report, setReport] = useState(null);
    const [smsLog, setSmsLog] = useState([]);

    const loadReport = async () => {
        try {
            const r = await API.get('/fees/report', { params: { month, year } });
            setReport(r.data);
        } catch { toast.error(t('error')); }
    };

    useEffect(() => { API.get('/sms-log').then(r => setSmsLog(r.data)).catch(() => {}); }, []);

    const downloadCSV = () => {
        window.open(`${process.env.REACT_APP_BACKEND_URL}/api/fees/report/download?month=${month}&year=${year}`, '_blank');
    };

    return (
        <div data-testid="admin-reports" className="space-y-6">
            <Card>
                <CardHeader><CardTitle>{t('monthly_fee_report')}</CardTitle></CardHeader>
                <CardContent>
                    <div className="flex flex-wrap items-center gap-3 mb-4">
                        <Select value={month} onValueChange={setMonth}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                            <SelectContent>{Array.from({length:12},(_,i)=>i+1).map(m=><SelectItem key={m} value={String(m)}>{new Date(2024,m-1).toLocaleString('en',{month:'long'})}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={year} onValueChange={setYear}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                            <SelectContent>{[2024,2025,2026].map(y=><SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                        </Select>
                        <Button data-testid="view-report-btn" onClick={loadReport} className="bg-blue-900 hover:bg-blue-950">{t('view_report')}</Button>
                        <Button data-testid="download-csv-btn" variant="outline" onClick={downloadCSV}><Download size={14} className="mr-1" /> {t('download_csv')}</Button>
                    </div>
                    {report && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="p-3 bg-slate-50 rounded-lg"><p className="text-xs text-slate-500">{t('total_students')}</p><p className="text-lg font-bold">{report.total_students}</p></div>
                                <div className="p-3 bg-green-50 rounded-lg"><p className="text-xs text-slate-500">{t('paid')}</p><p className="text-lg font-bold text-green-700">{report.total_paid}</p></div>
                                <div className="p-3 bg-orange-50 rounded-lg"><p className="text-xs text-slate-500">{t('pending')}</p><p className="text-lg font-bold text-orange-600">{report.total_pending}</p></div>
                                <div className="p-3 bg-blue-50 rounded-lg"><p className="text-xs text-slate-500">{t('fee_collected')}</p><p className="text-lg font-bold text-blue-900">₹{report.total_collected?.toLocaleString('en-IN')}</p></div>
                            </div>
                            {report.branch_wise && Object.entries(report.branch_wise).map(([branch, d]) => (
                                <div key={branch} className="p-3 border rounded-lg">
                                    <p className="font-semibold mb-2">{branch}</p>
                                    <div className="grid grid-cols-4 gap-2 text-sm">
                                        <div><span className="text-slate-500">{t('total')}:</span> {d.total}</div>
                                        <div><span className="text-slate-500">{t('paid')}:</span> {d.paid}</div>
                                        <div><span className="text-slate-500">{t('pending')}:</span> {d.pending}</div>
                                        <div><span className="text-slate-500">Collected:</span> ₹{d.collected?.toLocaleString('en-IN')}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>{t('sms_log')}</CardTitle></CardHeader>
                <CardContent>
                    {smsLog.length ? (
                        <Table>
                            <TableHeader><TableRow><TableHead>To</TableHead><TableHead>{t('message')}</TableHead><TableHead>Type</TableHead><TableHead>{t('status')}</TableHead><TableHead>{t('date')}</TableHead></TableRow></TableHeader>
                            <TableBody>
                                {smsLog.map(s => (
                                    <TableRow key={s.id}><TableCell>{s.to_name}</TableCell><TableCell className="text-xs max-w-xs truncate">{s.message}</TableCell>
                                        <TableCell><Badge variant="outline">{s.type}</Badge></TableCell>
                                        <TableCell><Badge className="bg-yellow-100 text-yellow-700">{s.status}</Badge></TableCell>
                                        <TableCell className="text-xs">{fmt(s.created_at)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : <p className="text-center text-slate-500 py-4">{t('no_data')}</p>}
                </CardContent>
            </Card>
        </div>
    );
}
