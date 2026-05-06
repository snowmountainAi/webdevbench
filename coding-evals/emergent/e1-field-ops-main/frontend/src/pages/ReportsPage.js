import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getDashboardStats, getTicketStatusBreakdown, getRatings } from '../services/api';
import { formatIndianCurrency } from '../utils/helpers';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Star, TrendingUp, Ticket, IndianRupee, Users, AlertTriangle } from 'lucide-react';

const ReportsPage = () => {
  const [stats, setStats] = useState(null);
  const [statusBreakdown, setStatusBreakdown] = useState([]);
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, breakdownRes, ratingsRes] = await Promise.all([
        getDashboardStats(),
        getTicketStatusBreakdown(),
        getRatings(),
      ]);
      setStats(statsRes.data);
      setStatusBreakdown(breakdownRes.data);
      setRatings(ratingsRes.data);
    } catch (error) {
      toast.error('Failed to load reports');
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

  const getRatingDistribution = () => {
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    ratings.forEach((r) => {
      distribution[r.rating]++;
    });
    return Object.entries(distribution).map(([rating, count]) => ({
      rating: `${rating} Star`,
      count,
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="reports-page">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Reports & Analytics</h1>
        <p className="text-slate-500 mt-1">Overview of your field operations performance</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="card-metric" data-testid="kpi-tickets">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Tickets</CardTitle>
            <Ticket className="h-5 w-5 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-['Manrope']">{stats?.total_tickets || 0}</div>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="outline" className="bg-blue-50 text-blue-700">
                {stats?.open_tickets || 0} Open
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="card-metric" data-testid="kpi-revenue">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Revenue</CardTitle>
            <IndianRupee className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-['Manrope'] currency">
              {stats?.total_revenue_formatted || '₹0.00'}
            </div>
            <div className="text-sm text-emerald-600 flex items-center gap-1 mt-2">
              <TrendingUp className="h-4 w-4" />
              From all invoices
            </div>
          </CardContent>
        </Card>

        <Card className="card-metric" data-testid="kpi-rating">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Customer Rating</CardTitle>
            <Star className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-['Manrope'] text-amber-600">
              {stats?.average_rating || 0}
              <span className="text-lg text-slate-400">/5</span>
            </div>
            <div className="text-sm text-slate-500 mt-2">
              From {ratings.length} reviews
            </div>
          </CardContent>
        </Card>

        <Card className={`card-metric ${stats?.breached_tickets > 0 ? 'border-l-4 border-l-red-500' : ''}`} data-testid="kpi-sla">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">SLA Compliance</CardTitle>
            <AlertTriangle className={`h-5 w-5 ${stats?.breached_tickets > 0 ? 'text-red-500' : 'text-emerald-500'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold font-['Manrope'] ${stats?.breached_tickets > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {stats?.total_tickets > 0
                ? Math.round(((stats.total_tickets - stats.breached_tickets) / stats.total_tickets) * 100)
                : 100}%
            </div>
            <div className="text-sm text-slate-500 mt-2">
              {stats?.breached_tickets || 0} breached tickets
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ticket Status Distribution */}
        <Card className="card-admin" data-testid="chart-status">
          <CardHeader>
            <CardTitle className="font-['Manrope']">Ticket Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="status"
                    label={({ status, count }) => `${status}: ${count}`}
                    labelLine={false}
                  >
                    {statusBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Rating Distribution */}
        <Card className="card-admin" data-testid="chart-ratings">
          <CardHeader>
            <CardTitle className="font-['Manrope']">Customer Rating Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={getRatingDistribution()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="rating" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Ratings */}
      <Card className="card-admin" data-testid="recent-ratings">
        <CardHeader>
          <CardTitle className="font-['Manrope']">Recent Customer Feedback</CardTitle>
        </CardHeader>
        <CardContent>
          {ratings.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No ratings yet</p>
          ) : (
            <div className="space-y-4">
              {ratings.slice(0, 5).map((rating) => (
                <div key={rating.id} className="flex items-start gap-4 p-4 bg-slate-50 rounded-lg">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-5 w-5 ${star <= rating.rating ? 'text-amber-500 fill-amber-500' : 'text-slate-300'}`}
                      />
                    ))}
                  </div>
                  <div className="flex-1">
                    <p className="text-slate-700">{rating.comment || 'No comment provided'}</p>
                    <p className="text-sm text-slate-500 mt-1">Ticket: {rating.ticket_id.slice(0, 8)}...</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ReportsPage;
