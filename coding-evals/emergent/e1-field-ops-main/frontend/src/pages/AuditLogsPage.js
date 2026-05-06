import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getAuditLogs } from '../services/api';
import { formatDateTimeIndian } from '../utils/helpers';
import { Card, CardContent } from '../components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Input } from '../components/ui/input';
import { Search, History, User, FileText, Ticket, Package, Building2 } from 'lucide-react';

const AuditLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchLogs();
  }, [entityFilter, actionFilter]);

  const fetchLogs = async () => {
    try {
      const params = {};
      if (entityFilter) params.entity_type = entityFilter;
      if (actionFilter) params.action = actionFilter;
      const response = await getAuditLogs(params);
      setLogs(response.data);
    } catch (error) {
      toast.error('Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  const getActionColor = (action) => {
    const colors = {
      CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      UPDATE: 'bg-blue-50 text-blue-700 border-blue-200',
      DELETE: 'bg-red-50 text-red-700 border-red-200',
      STATUS_CHANGE: 'bg-amber-50 text-amber-700 border-amber-200',
      ASSIGN: 'bg-purple-50 text-purple-700 border-purple-200',
      APPROVE: 'bg-green-50 text-green-700 border-green-200',
      APPROVAL_REQUIRED: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      APPROVAL_GRANTED: 'bg-green-50 text-green-700 border-green-200',
    };
    return colors[action] || 'bg-slate-50 text-slate-700 border-slate-200';
  };

  const getEntityIcon = (entityType) => {
    const icons = {
      ticket: Ticket,
      user: User,
      organization: Building2,
      client: User,
      part: Package,
      invoice: FileText,
      time_entry: History,
      field_note: FileText,
      parts_request: Package,
      sla_config: History,
    };
    const Icon = icons[entityType] || FileText;
    return <Icon className="h-4 w-4" />;
  };

  const filteredLogs = logs.filter(
    (log) =>
      log.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity_id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="audit-logs-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Audit Logs</h1>
          <p className="text-slate-500 mt-1">Track all system changes and user actions</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by user or entity..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="audit-search-input"
          />
        </div>
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="w-40" data-testid="audit-entity-filter">
            <SelectValue placeholder="All Entities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Entities</SelectItem>
            <SelectItem value="ticket">Tickets</SelectItem>
            <SelectItem value="user">Users</SelectItem>
            <SelectItem value="client">Clients</SelectItem>
            <SelectItem value="organization">Organizations</SelectItem>
            <SelectItem value="part">Parts</SelectItem>
            <SelectItem value="invoice">Invoices</SelectItem>
          </SelectContent>
        </Select>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-40" data-testid="audit-action-filter">
            <SelectValue placeholder="All Actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Actions</SelectItem>
            <SelectItem value="CREATE">Create</SelectItem>
            <SelectItem value="UPDATE">Update</SelectItem>
            <SelectItem value="DELETE">Delete</SelectItem>
            <SelectItem value="STATUS_CHANGE">Status Change</SelectItem>
            <SelectItem value="ASSIGN">Assign</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Logs Table */}
      <Card className="card-admin">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Changes</TableHead>
                <TableHead>IP Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                filteredLogs.map((log) => (
                  <TableRow key={log.id} data-testid={`audit-row-${log.id}`}>
                    <TableCell className="text-slate-500 text-sm whitespace-nowrap">
                      {formatDateTimeIndian(log.timestamp)}
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium text-sm">{log.user_name}</div>
                        <div className="text-xs text-slate-500">{log.user_email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`${getActionColor(log.action)} status-label`}>
                        {log.action.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getEntityIcon(log.entity_type)}
                        <span className="capitalize text-sm">{log.entity_type}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-xs truncate text-sm text-slate-600">
                        {Object.entries(log.changes || {}).map(([key, value]) => (
                          <span key={key} className="mr-2">
                            <span className="text-slate-400">{key}:</span>{' '}
                            <span className="font-medium">{String(value).slice(0, 20)}</span>
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-500">
                      {log.ip_address}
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

export default AuditLogsPage;
