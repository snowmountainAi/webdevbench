import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getMyDailySchedule, getTickets } from '../../services/api';
import { formatDateIndian, formatTime12Hour, getPriorityClass, getStatusClass, isToday } from '../../utils/helpers';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Ticket, Clock, MapPin, ChevronRight, Calendar } from 'lucide-react';

const TechnicianDashboard = () => {
  const [todayTickets, setTodayTickets] = useState([]);
  const [allTickets, setAllTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const [dailyRes, allRes] = await Promise.all([
        getMyDailySchedule(today),
        getTickets(),
      ]);
      setTodayTickets(dailyRes.data.tickets || []);
      setAllTickets(allRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const activeTickets = allTickets.filter(
    (t) => !['Completed', 'Invoiced', 'Closed'].includes(t.status)
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8" data-testid="tech-dashboard">
      {/* Today's Schedule Header */}
      <div className="pt-4">
        <h1 className="text-2xl font-bold font-['Manrope'] text-slate-900">Today's Schedule</h1>
        <p className="text-slate-500">{formatDateIndian(new Date())}</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="card-mobile">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                <Ticket className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <div className="text-2xl font-bold">{todayTickets.length}</div>
                <div className="text-xs text-slate-500">Today</div>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="card-mobile">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                <Clock className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <div className="text-2xl font-bold">{activeTickets.length}</div>
                <div className="text-xs text-slate-500">Active</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Tickets */}
      <div>
        <h2 className="text-lg font-semibold font-['Manrope'] mb-3 flex items-center gap-2">
          <Calendar className="h-5 w-5 text-amber-500" />
          Today's Jobs
        </h2>
        {todayTickets.length === 0 ? (
          <Card className="card-admin">
            <CardContent className="py-8 text-center text-slate-500">
              No jobs scheduled for today
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {todayTickets.map((ticket) => (
              <Link
                key={ticket.id}
                to={`/technician/tickets/${ticket.id}`}
                className="block"
                data-testid={`today-ticket-${ticket.id}`}
              >
                <Card className={`card-mobile hover:shadow-md transition-shadow ${ticket.sla_breached ? 'border-l-red-500' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono font-medium text-sm">{ticket.ticket_number}</span>
                      <Badge className={`${getPriorityClass(ticket.priority)} border-0`}>
                        {ticket.priority}
                      </Badge>
                    </div>
                    <div className="text-slate-700 font-medium mb-2">{ticket.service_type}</div>
                    <div className="flex items-center gap-4 text-sm text-slate-500">
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {formatTime12Hour(ticket.scheduled_date)}
                      </div>
                      {ticket.client_name && (
                        <div className="flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {ticket.client_name}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <Badge variant="outline" className={`${getStatusClass(ticket.status)} status-label`}>
                        {ticket.status}
                      </Badge>
                      <ChevronRight className="h-5 w-5 text-slate-400" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* All Active Tickets */}
      <div>
        <h2 className="text-lg font-semibold font-['Manrope'] mb-3 flex items-center gap-2">
          <Ticket className="h-5 w-5 text-blue-500" />
          All Active Tickets
        </h2>
        {activeTickets.length === 0 ? (
          <Card className="card-admin">
            <CardContent className="py-8 text-center text-slate-500">
              No active tickets
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {activeTickets.map((ticket) => (
              <Link
                key={ticket.id}
                to={`/technician/tickets/${ticket.id}`}
                className="block"
                data-testid={`active-ticket-${ticket.id}`}
              >
                <Card className={`card-mobile hover:shadow-md transition-shadow ${ticket.sla_breached ? 'border-l-red-500' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono font-medium text-sm">{ticket.ticket_number}</span>
                      <Badge className={`${getPriorityClass(ticket.priority)} border-0`}>
                        {ticket.priority}
                      </Badge>
                    </div>
                    <div className="text-slate-700 font-medium mb-1">{ticket.service_type}</div>
                    <div className="text-sm text-slate-500 mb-2">{ticket.client_name}</div>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={`${getStatusClass(ticket.status)} status-label`}>
                        {ticket.status}
                      </Badge>
                      <span className="text-xs text-slate-400">{formatDateIndian(ticket.scheduled_date)}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TechnicianDashboard;
