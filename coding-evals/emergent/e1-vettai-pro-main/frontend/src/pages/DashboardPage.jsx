import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dashboardAPI, casesAPI } from '../lib/api';
import { formatIndianCurrency, formatDate, getRiskLevel, getRiskColorClasses, getPriorityDisplay, getDeadlineUrgency, getDaysUntilDeadline } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import { 
  Briefcase, FileText, Brain, Coins, AlertTriangle, 
  ArrowRight, Calendar, TrendingUp, Clock, Plus
} from 'lucide-react';

const RISK_COLORS = {
  low: '#059669',
  medium: '#f59e0b',
  high: '#dc2626'
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const { workspace } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await dashboardAPI.getOverview();
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-slate-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[1,2,3,4].map(i => <div key={i} className="h-32 bg-slate-200 rounded"></div>)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-80 bg-slate-200 rounded"></div>
            <div className="h-80 bg-slate-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6 flex items-center gap-3">
            <AlertTriangle className="h-6 w-6 text-red-600" />
            <div>
              <p className="font-medium text-red-800">Error loading dashboard</p>
              <p className="text-sm text-red-600">{error}</p>
            </div>
            <Button onClick={fetchDashboardData} variant="outline" className="ml-auto">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const riskDistribution = data?.risk_distribution || { low: 0, medium: 0, high: 0 };
  const creditConsumption = data?.credit_consumption || [];
  const upcomingDeadlines = data?.upcoming_deadlines || [];

  const pieData = [
    { name: 'Low Risk', value: riskDistribution.low, color: RISK_COLORS.low },
    { name: 'Medium Risk', value: riskDistribution.medium, color: RISK_COLORS.medium },
    { name: 'High Risk', value: riskDistribution.high, color: RISK_COLORS.high }
  ].filter(d => d.value > 0);

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="heading-lg">Dashboard</h1>
          <p className="text-slate-600 mt-1">{workspace?.firm_name}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="credit-display">
            <Coins className="h-4 w-4 text-slate-600" />
            <span className="credit-count">{data?.workspace?.credits || 0}</span>
            <span className="text-sm text-slate-500">credits</span>
          </div>
          <Button 
            onClick={() => navigate('/cases/new')}
            className="btn-primary flex items-center gap-2"
            data-testid="new-case-btn"
          >
            <Plus className="h-4 w-4" />
            New Case
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
        <MetricCard
          title="Active Cases"
          value={metrics.active_cases || 0}
          subtitle={`${metrics.total_cases || 0} total`}
          icon={Briefcase}
          trend={null}
        />
        <MetricCard
          title="Documents"
          value={metrics.total_documents || 0}
          subtitle="uploaded"
          icon={FileText}
          trend={null}
        />
        <MetricCard
          title="Analyses Run"
          value={metrics.total_analyses || 0}
          subtitle="completed"
          icon={Brain}
          trend={null}
        />
        <MetricCard
          title="Credits Used"
          value={creditConsumption.reduce((sum, d) => sum + d.credits, 0)}
          subtitle="last 30 days"
          icon={TrendingUp}
          trend={null}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Risk Distribution */}
        <Card className="card-base">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart className="h-5 w-5 text-slate-500" />
              Risk Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <div className="h-64 flex items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2">
                  {pieData.map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                      <span className="text-sm text-slate-600">{item.name}: {item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center">
                <p className="text-slate-500">No risk analyses completed yet</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Credit Consumption */}
        <Card className="card-base">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Coins className="h-5 w-5 text-slate-500" />
              Credit Consumption (30 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {creditConsumption.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={creditConsumption}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fontSize: 12 }} 
                      tickFormatter={(val) => val.substring(5)}
                    />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line 
                      type="monotone" 
                      dataKey="credits" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center">
                <p className="text-slate-500">No credit usage data yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Deadlines */}
      <Card className="card-base">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-slate-500" />
              Upcoming Deadlines
            </span>
            <Button 
              variant="ghost" 
              className="text-sm"
              onClick={() => navigate('/cases')}
              data-testid="view-all-cases-btn"
            >
              View All <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {upcomingDeadlines.length > 0 ? (
            <div className="space-y-3">
              {upcomingDeadlines.slice(0, 5).map((caseItem) => {
                const urgency = getDeadlineUrgency(caseItem.deadline);
                const daysLeft = getDaysUntilDeadline(caseItem.deadline);
                const priority = getPriorityDisplay(caseItem.priority);
                
                return (
                  <div 
                    key={caseItem.case_id}
                    className="flex items-center justify-between p-3 rounded-md border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/cases/${caseItem.case_id}`)}
                    data-testid={`deadline-case-${caseItem.case_id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-8 rounded-full ${urgency === 'critical' ? 'bg-red-500' : urgency === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                      <div>
                        <p className="font-medium text-slate-900">{caseItem.case_name}</p>
                        <p className="text-sm text-slate-500">{caseItem.target_entity_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${priority.bg} ${priority.color}`}>
                        {priority.label}
                      </span>
                      <div className="text-right">
                        <p className={`text-sm font-medium ${urgency === 'critical' || urgency === 'overdue' ? 'text-red-600' : 'text-slate-600'}`}>
                          {daysLeft < 0 ? 'Overdue' : daysLeft === 0 ? 'Due Today' : `${daysLeft} days left`}
                        </p>
                        <p className="text-xs text-slate-400">{formatDate(caseItem.deadline)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center">
              <Clock className="h-12 w-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No upcoming deadlines</p>
              <Button 
                variant="link" 
                className="text-blue-600 mt-2"
                onClick={() => navigate('/cases/new')}
              >
                Create your first case
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({ title, value, subtitle, icon: Icon, trend }) {
  return (
    <Card className="card-metric group card-interactive">
      <div className="flex items-start justify-between">
        <div>
          <p className="label-text mb-1">{title}</p>
          <p className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>{value}</p>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>
        <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center group-hover:bg-slate-200 transition-colors">
          <Icon className="h-5 w-5 text-slate-600" />
        </div>
      </div>
      {trend && (
        <div className={`flex items-center gap-1 mt-3 text-sm ${trend > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
          <TrendingUp className={`h-4 w-4 ${trend < 0 ? 'rotate-180' : ''}`} />
          <span>{Math.abs(trend)}% vs last month</span>
        </div>
      )}
    </Card>
  );
}
