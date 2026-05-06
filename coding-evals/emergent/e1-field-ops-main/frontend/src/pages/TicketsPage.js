import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { createTicket, getTickets, getClients, getUsers, assignTicket } from '../services/api';
import { PRIORITIES, TICKET_STATUSES, DEFAULT_SERVICE_TYPES, formatDateIndian, getPriorityClass, getStatusClass } from '../utils/helpers';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Plus, Loader2, Search, Filter, AlertTriangle, Eye } from 'lucide-react';

const TicketsPage = () => {
  const { hasRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tickets, setTickets] = useState([]);
  const [clients, setClients] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || '');
  const [slaFilter, setSlaFilter] = useState(searchParams.get('sla_breached') === 'true');
  
  const [formData, setFormData] = useState({
    client_id: '',
    service_type: '',
    priority: 'P3',
    description: '',
    scheduled_date: '',
    estimated_duration: 2,
    assigned_technician_id: '',
  });

  useEffect(() => {
    fetchData();
  }, [statusFilter, priorityFilter, slaFilter]);

  const fetchData = async () => {
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (slaFilter) params.sla_breached = 'true';

      const [ticketsRes, clientsRes, usersRes] = await Promise.all([
        getTickets(params),
        hasRole('org_admin', 'dispatcher', 'super_admin') ? getClients() : Promise.resolve({ data: [] }),
        hasRole('org_admin', 'dispatcher', 'super_admin') ? getUsers({ role: 'technician' }) : Promise.resolve({ data: [] }),
      ]);
      setTickets(ticketsRes.data);
      setClients(clientsRes.data);
      setTechnicians(usersRes.data);
    } catch (error) {
      toast.error('Failed to load tickets');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.description.length < 10) {
      toast.error('Description must be at least 10 characters');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        ...formData,
        estimated_duration: parseFloat(formData.estimated_duration),
        assigned_technician_id: formData.assigned_technician_id || null,
        scheduled_date: new Date(formData.scheduled_date).toISOString(),
      };
      await createTicket(payload);
      toast.success('Ticket created successfully!');
      setDialogOpen(false);
      setFormData({
        client_id: '',
        service_type: '',
        priority: 'P3',
        description: '',
        scheduled_date: '',
        estimated_duration: 2,
        assigned_technician_id: '',
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create ticket');
    } finally {
      setCreating(false);
    }
  };

  const filteredTickets = tickets.filter(
    (ticket) =>
      ticket.ticket_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="tickets-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Service Tickets</h1>
          <p className="text-slate-500 mt-1">Manage and track all service requests</p>
        </div>
        {hasRole('org_admin', 'dispatcher', 'super_admin') && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="btn-brand" data-testid="create-ticket-btn">
                <Plus className="h-5 w-5 mr-2" />
                New Ticket
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-['Manrope']">Create New Ticket</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="client_id">Client</Label>
                  <Select
                    value={formData.client_id}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, client_id: value }))}
                  >
                    <SelectTrigger data-testid="ticket-client-select">
                      <SelectValue placeholder="Select client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id}>
                          {client.company_name} - {client.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="service_type">Service Type</Label>
                    <Select
                      value={formData.service_type}
                      onValueChange={(value) => setFormData((prev) => ({ ...prev, service_type: value }))}
                    >
                      <SelectTrigger data-testid="ticket-service-select">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {DEFAULT_SERVICE_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="priority">Priority</Label>
                    <Select
                      value={formData.priority}
                      onValueChange={(value) => setFormData((prev) => ({ ...prev, priority: value }))}
                    >
                      <SelectTrigger data-testid="ticket-priority-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PRIORITIES.map((p) => (
                          <SelectItem key={p.value} value={p.value}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Describe the service request..."
                    rows={3}
                    required
                    data-testid="ticket-description-input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="scheduled_date">Scheduled Date & Time</Label>
                    <Input
                      id="scheduled_date"
                      name="scheduled_date"
                      type="datetime-local"
                      value={formData.scheduled_date}
                      onChange={handleChange}
                      required
                      data-testid="ticket-date-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="estimated_duration">Est. Duration (hrs)</Label>
                    <Input
                      id="estimated_duration"
                      name="estimated_duration"
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={formData.estimated_duration}
                      onChange={handleChange}
                      required
                      data-testid="ticket-duration-input"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assigned_technician_id">Assign Technician (Optional)</Label>
                  <Select
                    value={formData.assigned_technician_id}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, assigned_technician_id: value }))}
                  >
                    <SelectTrigger data-testid="ticket-technician-select">
                      <SelectValue placeholder="Assign later" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Assign later</SelectItem>
                      {technicians.map((tech) => (
                        <SelectItem key={tech.id} value={tech.id}>
                          {tech.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button type="submit" className="w-full btn-primary" disabled={creating} data-testid="ticket-submit-btn">
                  {creating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Create Ticket'
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search tickets..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="ticket-search-input"
          />
        </div>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40" data-testid="ticket-status-filter">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Statuses</SelectItem>
            {TICKET_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-36" data-testid="ticket-priority-filter">
            <SelectValue placeholder="All Priorities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Priorities</SelectItem>
            {PRIORITIES.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant={slaFilter ? 'destructive' : 'outline'}
          onClick={() => setSlaFilter(!slaFilter)}
          data-testid="ticket-sla-filter"
        >
          <AlertTriangle className="h-4 w-4 mr-2" />
          SLA Breached
        </Button>
      </div>

      {/* Tickets Table */}
      <Card className="card-admin">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Technician</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTickets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                    {searchTerm || statusFilter || priorityFilter ? 'No tickets found' : 'No tickets yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredTickets.map((ticket) => (
                  <TableRow
                    key={ticket.id}
                    className={ticket.sla_breached ? 'sla-breached' : ''}
                    data-testid={`ticket-row-${ticket.id}`}
                  >
                    <TableCell>
                      <div>
                        <div className="font-mono font-medium text-sm">{ticket.ticket_number}</div>
                        <div className="text-sm text-slate-500 truncate max-w-48">{ticket.service_type}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{ticket.client_name || '-'}</div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${getPriorityClass(ticket.priority)} border-0`}>
                        {ticket.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`${getStatusClass(ticket.status)} status-label`}>
                        {ticket.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-600">
                      {ticket.assigned_technician_name || (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </TableCell>
                    <TableCell className="text-slate-500">
                      {formatDateIndian(ticket.scheduled_date)}
                    </TableCell>
                    <TableCell>
                      <Link to={`/tickets/${ticket.id}`}>
                        <Button variant="ghost" size="icon" data-testid={`view-ticket-${ticket.id}`}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default TicketsPage;
