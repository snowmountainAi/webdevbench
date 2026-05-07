import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getMyServiceRequests } from '../../services/api';
import { formatDateIndian, getPriorityClass, getStatusClass } from '../../utils/helpers';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Plus, Ticket, Clock, CheckCircle, LogOut, Eye } from 'lucide-react';

const ClientPortalDashboard = () => {
  const { client, logout } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await getMyServiceRequests();
      setRequests(response.data);
    } catch (error) {
      toast.error('Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/client-portal/login');
  };

  const openRequests = requests.filter((r) => !['Completed', 'Invoiced', 'Closed'].includes(r.status));
  const completedRequests = requests.filter((r) => ['Completed', 'Invoiced', 'Closed'].includes(r.status));

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-xl font-['Manrope'] text-slate-900">FieldOps</span>
            <span className="text-xs bg-amber-500 text-black px-1.5 py-0.5 rounded font-semibold">Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">{client?.name}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="client-logout-btn">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">
              Welcome, {client?.name}
            </h1>
            <p className="text-slate-500 mt-1">{client?.company_name}</p>
          </div>
          <Link to="/client-portal/new-request">
            <Button className="btn-brand" data-testid="new-request-btn">
              <Plus className="h-5 w-5 mr-2" />
              New Service Request
            </Button>
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="card-metric" data-testid="stat-total">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Total Requests</CardTitle>
              <Ticket className="h-5 w-5 text-slate-400" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-['Manrope']">{requests.length}</div>
            </CardContent>
          </Card>

          <Card className="card-metric" data-testid="stat-open">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">In Progress</CardTitle>
              <Clock className="h-5 w-5 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-['Manrope'] text-amber-600">{openRequests.length}</div>
            </CardContent>
          </Card>

          <Card className="card-metric" data-testid="stat-completed">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Completed</CardTitle>
              <CheckCircle className="h-5 w-5 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-['Manrope'] text-emerald-600">{completedRequests.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Active Requests */}
        <Card className="card-admin mb-8" data-testid="active-requests">
          <CardHeader>
            <CardTitle className="font-['Manrope']">Active Requests</CardTitle>
          </CardHeader>
          <CardContent>
            {openRequests.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                <p>No active requests</p>
                <Link to="/client-portal/new-request" className="text-amber-600 hover:text-amber-700 mt-2 inline-block">
                  Submit a new request →
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {openRequests.map((request) => (
                  <Link
                    key={request.id}
                    to={`/client-portal/requests/${request.id}`}
                    className="block p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                    data-testid={`request-card-${request.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-medium text-sm">{request.ticket_number}</span>
                        <Badge className={`${getPriorityClass(request.priority)} border-0`}>
                          {request.priority}
                        </Badge>
                      </div>
                      <Badge variant="outline" className={`${getStatusClass(request.status)} status-label`}>
                        {request.status}
                      </Badge>
                    </div>
                    <p className="text-slate-600 mt-2 text-sm">{request.service_type}</p>
                    <p className="text-slate-400 text-xs mt-1">Scheduled: {formatDateIndian(request.scheduled_date)}</p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Completed Requests */}
        {completedRequests.length > 0 && (
          <Card className="card-admin" data-testid="completed-requests">
            <CardHeader>
              <CardTitle className="font-['Manrope']">Completed Requests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {completedRequests.slice(0, 5).map((request) => (
                  <Link
                    key={request.id}
                    to={`/client-portal/requests/${request.id}`}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-emerald-500" />
                      <div>
                        <span className="font-mono font-medium text-sm">{request.ticket_number}</span>
                        <p className="text-sm text-slate-500">{request.service_type}</p>
                      </div>
                    </div>
                    <Eye className="h-4 w-4 text-slate-400" />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
};

export default ClientPortalDashboard;
