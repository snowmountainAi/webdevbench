import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getWeeklySchedule, getUsers } from '../services/api';
import { getWeekStart, getWeekDays, formatDateIndian, getPriorityClass, getStatusClass } from '../utils/helpers';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { ChevronLeft, ChevronRight, Calendar, User } from 'lucide-react';

const SchedulePage = () => {
  const [weekStart, setWeekStart] = useState(getWeekStart());
  const [schedule, setSchedule] = useState({});
  const [technicians, setTechnicians] = useState([]);
  const [selectedTech, setSelectedTech] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [weekStart, selectedTech]);

  const fetchData = async () => {
    try {
      const [scheduleRes, techRes] = await Promise.all([
        getWeeklySchedule(weekStart.toISOString(), selectedTech || undefined),
        getUsers({ role: 'technician' }),
      ]);
      setSchedule(scheduleRes.data.schedule || {});
      setTechnicians(techRes.data);
    } catch (error) {
      toast.error('Failed to load schedule');
    } finally {
      setLoading(false);
    }
  };

  const weekDays = getWeekDays(weekStart);

  const navigateWeek = (direction) => {
    const newWeekStart = new Date(weekStart);
    newWeekStart.setDate(newWeekStart.getDate() + direction * 7);
    setWeekStart(newWeekStart);
  };

  const getTicketsForDay = (techId, day) => {
    const techSchedule = schedule[techId];
    if (!techSchedule) return [];
    
    return techSchedule.tickets.filter((ticket) => {
      const ticketDate = new Date(ticket.scheduled_date).toDateString();
      return ticketDate === day.toDateString();
    });
  };

  const isToday = (date) => {
    return new Date().toDateString() === date.toDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="schedule-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Schedule</h1>
          <p className="text-slate-500 mt-1">Weekly view of all technician schedules</p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={selectedTech} onValueChange={setSelectedTech}>
            <SelectTrigger className="w-48" data-testid="tech-filter">
              <SelectValue placeholder="All Technicians" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Technicians</SelectItem>
              {technicians.map((tech) => (
                <SelectItem key={tech.id} value={tech.id}>
                  {tech.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Week Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => navigateWeek(-1)} data-testid="prev-week-btn">
          <ChevronLeft className="h-4 w-4 mr-2" />
          Previous Week
        </Button>
        <div className="text-lg font-semibold font-['Manrope']">
          {formatDateIndian(weekDays[0])} - {formatDateIndian(weekDays[6])}
        </div>
        <Button variant="outline" onClick={() => navigateWeek(1)} data-testid="next-week-btn">
          Next Week
          <ChevronRight className="h-4 w-4 ml-2" />
        </Button>
      </div>

      {/* Calendar Grid */}
      <Card className="card-admin overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <div className="min-w-[800px]">
              {/* Day Headers */}
              <div className="grid grid-cols-8 border-b">
                <div className="p-4 bg-slate-50 font-semibold text-slate-500">Technician</div>
                {weekDays.map((day, i) => (
                  <div
                    key={i}
                    className={`p-4 text-center border-l ${isToday(day) ? 'bg-amber-50' : 'bg-slate-50'}`}
                  >
                    <div className="text-xs text-slate-500 uppercase">
                      {day.toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                    <div className={`text-lg font-semibold ${isToday(day) ? 'text-amber-600' : ''}`}>
                      {day.getDate()}
                    </div>
                  </div>
                ))}
              </div>

              {/* Technician Rows */}
              {Object.keys(schedule).length === 0 ? (
                <div className="p-8 text-center text-slate-500">
                  No scheduled tickets for this week
                </div>
              ) : (
                Object.entries(schedule).map(([techId, techData]) => (
                  <div key={techId} className="grid grid-cols-8 border-b last:border-b-0">
                    <div className="p-4 bg-slate-50">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-black font-semibold text-sm">
                          {techData.technician_name.charAt(0)}
                        </div>
                        <span className="font-medium text-sm">{techData.technician_name}</span>
                      </div>
                    </div>
                    {weekDays.map((day, i) => {
                      const dayTickets = getTicketsForDay(techId, day);
                      return (
                        <div
                          key={i}
                          className={`p-2 border-l min-h-[100px] ${isToday(day) ? 'bg-amber-50/30' : ''}`}
                        >
                          <div className="space-y-1">
                            {dayTickets.map((ticket) => (
                              <Link
                                key={ticket.id}
                                to={`/tickets/${ticket.id}`}
                                className={`block p-2 rounded text-xs hover:shadow-md transition-shadow ${getPriorityClass(ticket.priority)} bg-opacity-90`}
                                data-testid={`schedule-ticket-${ticket.id}`}
                              >
                                <div className="font-mono font-medium">{ticket.ticket_number}</div>
                                <div className="truncate opacity-80">{ticket.service_type}</div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}

              {/* Unassigned Row */}
              {schedule['unassigned']?.tickets?.length > 0 && (
                <div className="grid grid-cols-8 border-b bg-red-50/30">
                  <div className="p-4 bg-red-50">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center text-white font-semibold text-sm">
                        ?
                      </div>
                      <span className="font-medium text-sm text-red-700">Unassigned</span>
                    </div>
                  </div>
                  {weekDays.map((day, i) => {
                    const dayTickets = getTicketsForDay('unassigned', day);
                    return (
                      <div key={i} className="p-2 border-l min-h-[100px]">
                        <div className="space-y-1">
                          {dayTickets.map((ticket) => (
                            <Link
                              key={ticket.id}
                              to={`/tickets/${ticket.id}`}
                              className={`block p-2 rounded text-xs hover:shadow-md transition-shadow border-2 border-red-300 bg-white`}
                            >
                              <div className="font-mono font-medium">{ticket.ticket_number}</div>
                              <Badge className={`${getPriorityClass(ticket.priority)} text-[10px]`}>
                                {ticket.priority}
                              </Badge>
                            </Link>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex items-center gap-6 text-sm">
        <span className="text-slate-500">Priority:</span>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-600"></div>
          <span>P1 Critical</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-amber-500"></div>
          <span>P2 High</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-blue-500"></div>
          <span>P3 Normal</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-slate-400"></div>
          <span>P4 Low</span>
        </div>
      </div>
    </div>
  );
};

export default SchedulePage;
