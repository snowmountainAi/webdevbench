import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { auditAPI } from '../lib/api';
import { formatDateTime, getRoleDisplayName } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { ScrollArea } from '../components/ui/scroll-area';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { 
  FileText, Download, Search, Filter, Calendar as CalendarIcon,
  User, Clock, Activity, AlertCircle, ChevronDown
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function AuditTrailPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [filters, setFilters] = useState({
    start_date: null,
    end_date: null,
    user_id: '',
    action: ''
  });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchAuditTrail();
  }, []);

  const fetchAuditTrail = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.start_date) params.start_date = filters.start_date.toISOString();
      if (filters.end_date) params.end_date = filters.end_date.toISOString();
      if (filters.user_id) params.user_id = filters.user_id;
      if (filters.action) params.action = filters.action;
      
      const response = await auditAPI.list(params);
      setEntries(response.data);
    } catch (error) {
      toast.error('Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const params = {};
      if (filters.start_date) params.start_date = filters.start_date.toISOString();
      if (filters.end_date) params.end_date = filters.end_date.toISOString();
      
      const response = await auditAPI.export(params);
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `audit_trail_${format(new Date(), 'yyyy-MM-dd')}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      toast.success('Audit trail exported successfully');
    } catch (error) {
      toast.error('Failed to export audit trail');
    } finally {
      setExporting(false);
    }
  };

  const actionTypes = [
    { value: 'workspace_created', label: 'Workspace Created' },
    { value: 'workspace_updated', label: 'Workspace Updated' },
    { value: 'user_invited', label: 'User Invited' },
    { value: 'role_updated', label: 'Role Updated' },
    { value: 'case_created', label: 'Case Created' },
    { value: 'case_updated', label: 'Case Updated' },
    { value: 'document_uploaded', label: 'Document Uploaded' },
    { value: 'document_deleted', label: 'Document Deleted' },
    { value: 'entity_extraction', label: 'Entity Extraction' },
    { value: 'contradiction_detection', label: 'Contradiction Detection' },
    { value: 'risk_scoring', label: 'Risk Scoring' },
    { value: 'final_report_generated', label: 'Final Report Generated' },
    { value: 'monte_carlo_simulation', label: 'Monte Carlo Simulation' },
    { value: 'report_annotated', label: 'Report Annotated' },
    { value: 'report_status_changed', label: 'Report Status Changed' }
  ];

  const getActionIcon = (action) => {
    if (action.includes('document')) return FileText;
    if (action.includes('user') || action.includes('role')) return User;
    if (action.includes('report') || action.includes('scoring') || action.includes('extraction') || action.includes('detection')) return Activity;
    return Clock;
  };

  const getActionColor = (action) => {
    if (action.includes('delete')) return 'text-red-600 bg-red-50';
    if (action.includes('created') || action.includes('generated')) return 'text-emerald-600 bg-emerald-50';
    if (action.includes('updated') || action.includes('changed')) return 'text-blue-600 bg-blue-50';
    return 'text-slate-600 bg-slate-50';
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="heading-lg">Audit Trail</h1>
          <p className="text-slate-600 mt-1">Complete log of all workspace activities</p>
        </div>
        <Button 
          onClick={handleExport}
          variant="outline"
          className="flex items-center gap-2"
          disabled={exporting}
          data-testid="export-audit-btn"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </Button>
      </div>

      {/* Filters */}
      <Card className="card-base mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'justify-start text-left font-normal',
                      !filters.start_date && 'text-slate-500'
                    )}
                    data-testid="start-date-btn"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.start_date ? format(filters.start_date, 'PP') : 'Start Date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={filters.start_date}
                    onSelect={(date) => setFilters(prev => ({ ...prev, start_date: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'justify-start text-left font-normal',
                      !filters.end_date && 'text-slate-500'
                    )}
                    data-testid="end-date-btn"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.end_date ? format(filters.end_date, 'PP') : 'End Date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={filters.end_date}
                    onSelect={(date) => setFilters(prev => ({ ...prev, end_date: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <Select 
              value={filters.action} 
              onValueChange={(val) => setFilters(prev => ({ ...prev, action: val }))}
            >
              <SelectTrigger className="w-full md:w-52" data-testid="action-filter">
                <SelectValue placeholder="Filter by action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Actions</SelectItem>
                {actionTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button onClick={fetchAuditTrail} variant="outline" className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Apply Filters
            </Button>

            {(filters.start_date || filters.end_date || filters.action) && (
              <Button 
                variant="ghost" 
                onClick={() => {
                  setFilters({ start_date: null, end_date: null, user_id: '', action: '' });
                  fetchAuditTrail();
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Audit Entries */}
      <Card className="card-base">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {loading ? 'Loading...' : `${entries.length} entries`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-16 bg-slate-100 rounded animate-pulse"></div>
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center">
              <Activity className="h-12 w-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No audit entries found</p>
              <p className="text-sm text-slate-400 mt-1">Activity will appear here as users interact with the workspace</p>
            </div>
          ) : (
            <ScrollArea className="h-[600px]">
              <div className="space-y-2">
                {entries.map((entry) => {
                  const ActionIcon = getActionIcon(entry.action);
                  const colorClass = getActionColor(entry.action);
                  
                  return (
                    <div 
                      key={entry.audit_id}
                      className="audit-entry"
                      data-testid={`audit-${entry.audit_id}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${colorClass}`}>
                          <ActionIcon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-slate-900">
                              {entry.action.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                            </span>
                            {entry.credit_cost && (
                              <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                                -{entry.credit_cost} credits
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 mt-0.5">
                            by {entry.user_email}
                          </p>
                          {entry.details && Object.keys(entry.details).length > 0 && (
                            <p className="text-xs text-slate-500 mt-1 font-mono truncate">
                              {JSON.stringify(entry.details).substring(0, 100)}...
                            </p>
                          )}
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm text-slate-500">{formatDateTime(entry.timestamp)}</p>
                          {entry.ip_address && (
                            <p className="text-xs text-slate-400">{entry.ip_address}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Disclaimer */}
      <div className="mt-4 flex items-start gap-2 text-sm text-slate-500">
        <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
        <p>Audit trail entries are immutable and cannot be edited or deleted. All timestamps are in IST.</p>
      </div>
    </div>
  );
}
