import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Button } from '../components/ui/button';
import { GraduationCap, Languages, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPw, setShowPw] = useState(false);
    const { login } = useAuth();
    const { t, toggleLang, lang } = useLanguage();
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const user = await login(email, password);
            toast.success(`${t('welcome')}, ${user.name}!`);
            navigate(`/${user.role}`);
        } catch {
            toast.error(t('error') + ': Invalid credentials');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex" data-testid="login-page">
            {/* Left - Form */}
            <div className="flex-1 flex items-center justify-center p-6 bg-white">
                <div className="w-full max-w-md">
                    <div className="flex items-center gap-3 mb-10">
                        <div className="w-12 h-12 rounded-xl bg-blue-900 flex items-center justify-center">
                            <GraduationCap className="text-white" size={24} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-blue-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                ExamEdge Academy
                            </h1>
                            <p className="text-xs text-slate-500">Kothrud | Hinjewadi | Wakad</p>
                        </div>
                    </div>

                    <Card className="border-0 shadow-none">
                        <CardHeader className="px-0">
                            <CardTitle className="text-2xl">{t('login')}</CardTitle>
                            <CardDescription>{t('login_subtitle')}</CardDescription>
                        </CardHeader>
                        <CardContent className="px-0">
                            <form onSubmit={handleLogin} className="space-y-5">
                                <div className="space-y-2">
                                    <Label htmlFor="email">{t('email')}</Label>
                                    <Input
                                        id="email"
                                        data-testid="login-email-input"
                                        type="email"
                                        placeholder="your@email.com"
                                        value={email}
                                        onChange={e => setEmail(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="password">{t('password')}</Label>
                                    <div className="relative">
                                        <Input
                                            id="password"
                                            data-testid="login-password-input"
                                            type={showPw ? 'text' : 'password'}
                                            placeholder="Enter password"
                                            value={password}
                                            onChange={e => setPassword(e.target.value)}
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                                            onClick={() => setShowPw(!showPw)}
                                        >
                                            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>
                                <Button
                                    data-testid="login-submit-btn"
                                    type="submit"
                                    className="w-full bg-blue-900 hover:bg-blue-950"
                                    disabled={loading}
                                >
                                    {loading ? 'Loading...' : t('login')}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <div className="mt-6 flex items-center justify-between">
                        <Button
                            data-testid="login-lang-toggle"
                            variant="ghost"
                            size="sm"
                            onClick={toggleLang}
                            className="text-xs gap-1.5"
                        >
                            <Languages size={14} />
                            {lang === 'en' ? 'हिंदी' : 'English'}
                        </Button>
                        <p className="text-xs text-slate-400">{t('powered_by')}</p>
                    </div>
                </div>
            </div>

            {/* Right - Hero */}
            <div
                className="hidden lg:flex flex-1 items-center justify-center relative"
                style={{
                    background: 'linear-gradient(135deg, #1e3a8a 0%, #0ea5e9 100%)',
                }}
            >
                <div className="text-center text-white px-12">
                    <GraduationCap size={64} className="mx-auto mb-6 opacity-90" />
                    <h2 className="text-4xl font-bold mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
                        Shape Your Future
                    </h2>
                    <p className="text-lg opacity-80 leading-relaxed max-w-md mx-auto">
                        Empowering JEE & NEET aspirants across Pune with structured learning and performance tracking.
                    </p>
                    <div className="mt-8 flex items-center justify-center gap-6 opacity-70">
                        <div className="text-center">
                            <p className="text-3xl font-bold">400+</p>
                            <p className="text-sm">Students</p>
                        </div>
                        <div className="w-px h-12 bg-white/30" />
                        <div className="text-center">
                            <p className="text-3xl font-bold">3</p>
                            <p className="text-sm">Branches</p>
                        </div>
                        <div className="w-px h-12 bg-white/30" />
                        <div className="text-center">
                            <p className="text-3xl font-bold">JEE</p>
                            <p className="text-sm">& NEET</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
