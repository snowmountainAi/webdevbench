import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getDashboardStats, getTicketStatusBreakdown } from '../services/api';
import { formatIndianCurrency } from '../utils/helpers';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Ticket,
  AlertTriangle,
  CheckCircle,
  IndianRupee,
  Package,
  Users,
  Star,
  Clock,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const Dashboard = () => {
  const { user, hasRole, isSuperAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [statusBreakdown, setStatusBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, breakdownRes] = await Promise.all([
        getDashboardStats(),
        hasRole('org_admin', 'dispatcher', 'super_admin') ? getTicketStatusBreakdown() : Promise.resolve({ data: [] }),
      ]);
      setStats(statsRes.data);
      setStatusBreakdown(breakdownRes.data);
    } catch (error) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const STATUS_COLORS = {
    'Draft': '#94a3b8',
    'Submitted': '#3b82f6',
    'Dispatched': '#06b6d4',
    'En Route': '#8b5cf6',
    'On Site': '#f59e0b',
    'Work in Progress': '#f97316',
    'Pending Parts': '#eab308',
    'Completed': '#10b981',
    'Invoiced': '#22c55e',
    'Closed': '#64748b',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="dashboard">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="text-slate-500 mt-1">
            Here's what's happening with your field operations today.
          </p>
        </div>
        {hasRole('org_admin', 'dispatcher', 'super_admin') && (
          <Link
            to="/tickets"
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-black font-semibold rounded-lg hover:bg-amber-600 transition-colors"
            data-testid="create-ticket-link"
          >
            <Ticket className="h-5 w-5" />
            View All Tickets
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="card-metric" data-testid="stat-total-tickets">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Tickets</CardTitle>
            <Ticket className="h-5 w-5 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-['Manrope']">{stats?.total_tickets || 0}</div>
            <p className="text-xs text-slate-500 mt-1">All time</p>
          </CardContent>
        </Card>

        <Card className="card-metric" data-testid="stat-open-tickets">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Open Tickets</CardTitle>
            <Clock className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-['Manrope'] text-blue-600">{stats?.open_tickets || 0}</div>
            <p className="text-xs text-slate-500 mt-1">Awaiting completion</p>
          </CardContent>
        </Card>

        <Card className={`card-metric ${stats?.breached_tickets > 0 ? 'border-l-4 border-l-red-500' : ''}`} data-testid="stat-breached-tickets">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">SLA Breached</CardTitle>
            <AlertTriangle className={`h-5 w-5 ${stats?.breached_tickets > 0 ? 'text-red-500' : 'text-slate-400'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold font-['Manrope'] ${stats?.breached_tickets > 0 ? 'text-red-600' : ''}`}>
              {stats?.breached_tickets || 0}
            </div>
            <p className="text-xs text-slate-500 mt-1">Requires attention</p>
          </CardContent>
        </Card>

        <Card className="card-metric" data-testid="stat-completed-today">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Completed Today</CardTitle>
            <CheckCircle className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-['Manrope'] text-emerald-600">{stats?.completed_today || 0}</div>
            <p className="text-xs text-slate-500 mt-1">Great progress!</p>
          </CardContent>
        </Card>
      </div>

      {/* Second Row Stats */}
      {hasRole('org_admin', 'super_admin') && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="card-metric" data-testid="stat-revenue">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Total Revenue</CardTitle>
              <IndianRupee className="h-5 w-5 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-['Manrope'] currency">
                {stats?.total_revenue_formatted || '₹0.00'}
              </div>
              <p className="text-xs text-slate-500 mt-1">All invoices</p>
            </CardContent>
          </Card>

          <Card className={`card-metric ${stats?.low_stock_parts > 0 ? 'border-l-4 border-l-amber-500' : ''}`} data-testid="stat-low-stock">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Low Stock Parts</CardTitle>
              <Package className={`h-5 w-5 ${stats?.low_stock_parts > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-3xl font-bold font-['Manrope'] ${stats?.low_stock_parts > 0 ? 'text-amber-600' : ''}`}>
                {stats?.low_stock_parts || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Below threshold</p>
            </CardContent>
          </Card>

          <Card className="card-metric" data-testid="stat-technicians">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Technicians</CardTitle>
              <Users className="h-5 w-5 text-slate-400" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-['Manrope']">{stats?.technician_count || 0}</div>
              <p className="text-xs text-slate-500 mt-1">Active field staff</p>
            </CardContent>
          </Card>

          <Card className="card-metric" data-testid="stat-rating">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Avg Rating</CardTitle>
              <Star className="h-5 w-5 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-['Manrope'] text-amber-600">
                {stats?.average_rating || 0}
                <span className="text-lg text-slate-400">/5</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Client satisfaction</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts Row */}
      {hasRole('org_admin', 'dispatcher', 'super_admin') && statusBreakdown.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="card-admin" data-testid="ticket-status-chart">
            <CardHeader>
              <CardTitle className="font-['Manrope']">Ticket Status Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="count"
                      nameKey="status"
                    >
                      {statusBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || '#94a3b8'} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [value, name]}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }}
                    />
                    <Legend
                      layout="vertical"
                      align="right"
                      verticalAlign="middle"
                      iconType="circle"
                      iconSize={8}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="card-admin" data-testid="quick-actions">
            <CardHeader>
              <CardTitle className="font-['Manrope']">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                to="/tickets?status=Submitted"
                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                    <Ticket className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-medium">New Tickets</div>
                    <div className="text-sm text-slate-500">Pending dispatch</div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400" />
              </Link>

              <Link
                to="/tickets?sla_breached=true"
                className="flex items-center justify-between p-3 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <div className="font-medium text-red-700">SLA Breaches</div>
                    <div className="text-sm text-red-500">Needs immediate action</div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-red-400" />
              </Link>

              <Link
                to="/schedule"
                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <div className="font-medium">Schedule View</div>
                    <div className="text-sm text-slate-500">Weekly calendar</div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400" />
              </Link>

              <Link
                to="/parts?low_stock=true"
                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
                    <Package className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <div className="font-medium">Inventory Alerts</div>
                    <div className="text-sm text-slate-500">Low stock items</div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400" />
              </Link>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
