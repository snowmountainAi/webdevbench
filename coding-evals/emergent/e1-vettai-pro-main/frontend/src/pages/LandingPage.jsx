import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { 
  Shield, 
  FileSearch, 
  BarChart3, 
  Brain,
  CheckCircle2,
  ArrowRight,
  Lock,
  Zap,
  Users
} from 'lucide-react';

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated, hasWorkspace } = useAuth();

  const handleGetStarted = () => {
    if (isAuthenticated) {
      if (hasWorkspace) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } else {
      // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
      const redirectUrl = window.location.origin + '/dashboard';
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    }
  };

  const features = [
    {
      icon: FileSearch,
      title: 'AI Document Analysis',
      description: 'Extract entities, financial data, and regulatory references from documents automatically with confidence scoring.'
    },
    {
      icon: BarChart3,
      title: 'Multi-Dimensional Risk Scoring',
      description: 'Financial, regulatory, reputation, and operational risk assessment with auditable reasoning chains.'
    },
    {
      icon: Brain,
      title: 'Monte Carlo Simulation',
      description: 'Probabilistic scenario modeling with 1,000 paths to understand risk distribution and stress points.'
    },
    {
      icon: Shield,
      title: 'Contradiction Detection',
      description: 'Cross-document analysis to identify conflicting data, date inconsistencies, and missing information.'
    }
  ];

  const benefits = [
    'SEBI-compliant audit trails',
    'Indian financial terminology (Lakhs/Crores)',
    'Role-based access control',
    'Version-controlled reports',
    'Credit-based usage tracking',
    'PDF export with firm branding'
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <Shield className="h-8 w-8 text-slate-900" />
              <span className="text-xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>VettAI</span>
            </div>
            <Button 
              onClick={handleGetStarted}
              className="btn-primary"
              data-testid="header-get-started-btn"
            >
              {isAuthenticated ? 'Go to Dashboard' : 'Get Started'}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="landing-hero pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 bg-slate-100 rounded-full px-4 py-2 mb-6">
                <Lock className="h-4 w-4 text-slate-600" />
                <span className="text-sm font-medium text-slate-600">Enterprise-grade security</span>
              </div>
              <h1 className="heading-xl mb-6 text-slate-900">
                AI-Powered Due Diligence for Indian Investment Firms
              </h1>
              <p className="text-lg text-slate-600 mb-8 leading-relaxed">
                VettAI helps investment analysts and compliance officers evaluate companies, 
                partnerships, and individuals with multi-stage AI analysis, risk scoring, 
                and structured due diligence reports.
              </p>
              <div className="flex flex-wrap gap-4">
                <Button 
                  onClick={handleGetStarted}
                  className="btn-primary flex items-center gap-2"
                  data-testid="hero-get-started-btn"
                >
                  Start Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button 
                  variant="outline"
                  className="btn-secondary"
                  data-testid="learn-more-btn"
                >
                  Learn More
                </Button>
              </div>
              <div className="mt-8 flex items-center gap-6 text-sm text-slate-500">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>1000 free credits</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>No credit card required</span>
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="relative rounded-lg overflow-hidden shadow-2xl border border-slate-200">
                <img 
                  src="https://images.pexels.com/photos/8386440/pexels-photo-8386440.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
                  alt="VettAI Dashboard"
                  className="w-full h-auto"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/20 to-transparent"></div>
              </div>
              {/* Floating stats card */}
              <div className="absolute -bottom-6 -left-6 bg-white rounded-lg shadow-lg p-4 border border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <BarChart3 className="h-6 w-6 text-emerald-600" />
                  </div>
                  <div>
                    <div className="text-sm text-slate-500">Risk Score</div>
                    <div className="text-xl font-bold text-slate-900">3.2 / 10</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="heading-lg mb-4">Comprehensive Due Diligence Pipeline</h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              From document ingestion to final reports, VettAI automates the entire 
              due diligence workflow with AI-powered analysis at every stage.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <div key={index} className="feature-card">
                <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="h-6 w-6 text-slate-700" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-slate-600 text-sm">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="heading-lg mb-6">Built for High-Stakes Decisions</h2>
              <p className="text-lg text-slate-600 mb-8">
                Every AI output includes confidence scores, evidence chains, and clear disclaimers. 
                Because in financial due diligence, accuracy isn't optional—it's essential.
              </p>
              <div className="space-y-4">
                {benefits.map((benefit, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    </div>
                    <span className="text-slate-700">{benefit}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-slate-900 rounded-lg p-8 text-white">
              <div className="flex items-center gap-2 mb-6">
                <Zap className="h-5 w-5 text-amber-400" />
                <span className="text-sm font-medium text-slate-300">AI Trust & Safety</span>
              </div>
              <div className="space-y-6">
                <div className="border-l-2 border-amber-400 pl-4">
                  <p className="text-lg font-medium mb-2">High Risk Detection</p>
                  <p className="text-sm text-slate-400">
                    Automatic banner alert when any risk dimension scores ≥ 8
                  </p>
                </div>
                <div className="border-l-2 border-blue-400 pl-4">
                  <p className="text-lg font-medium mb-2">No Fabrication</p>
                  <p className="text-sm text-slate-400">
                    AI explicitly states when data is not available in documents
                  </p>
                </div>
                <div className="border-l-2 border-emerald-400 pl-4">
                  <p className="text-lg font-medium mb-2">Hedged Recommendations</p>
                  <p className="text-sm text-slate-400">
                    All recommendations framed as assessments, never definitive advice
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-900">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4" style={{ fontFamily: 'Chivo' }}>
            Ready to Transform Your Due Diligence Process?
          </h2>
          <p className="text-lg text-slate-300 mb-8">
            Join investment firms across India who trust VettAI for their risk assessment needs.
          </p>
          <Button 
            onClick={handleGetStarted}
            className="bg-white text-slate-900 hover:bg-slate-100 px-8 py-3 rounded-sm font-medium text-lg"
            data-testid="cta-get-started-btn"
          >
            Get Started Today
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Shield className="h-6 w-6 text-slate-700" />
              <span className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>VettAI</span>
            </div>
            <p className="text-sm text-slate-500">
              © 2026 VettAI. Built for Indian Investment Firms.
            </p>
            <div className="flex items-center gap-4 text-sm text-slate-500">
              <a href="#" className="hover:text-slate-900">Privacy</a>
              <a href="#" className="hover:text-slate-900">Terms</a>
              <a href="#" className="hover:text-slate-900">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
