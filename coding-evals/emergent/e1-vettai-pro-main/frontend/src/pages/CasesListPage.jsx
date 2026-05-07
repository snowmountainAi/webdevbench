import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { casesAPI } from '../lib/api';
import { formatDate, getPriorityDisplay, getCaseStatusDisplay, getDeadlineUrgency, getDaysUntilDeadline, hasPermission } from '../lib/utils';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { 
  Plus, Search, Filter, Briefcase, ChevronRight, 
  Calendar, FileText, Brain, AlertTriangle
} from 'lucide-react';

export default function CasesListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState([]);
  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    investigation_type: '',
    search: ''
  });

  useEffect(() => {
    fetchCases();
  }, [filters.status, filters.priority, filters.investigation_type]);

  const fetchCases = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.investigation_type) params.investigation_type = filters.investigation_type;
      if (filters.search) params.search = filters.search;
      
      const response = await casesAPI.list(params);
      setCases(response.data);
    } catch (error) {
      console.error('Failed to fetch cases:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchCases();
  };

  const canCreateCase = hasPermission(user?.role, ['firm_admin', 'lead_analyst', 'junior_analyst']);

  const filteredCases = cases.filter(c => {
    if (!filters.search) return true;
    const searchLower = filters.search.toLowerCase();
    return c.case_name.toLowerCase().includes(searchLower) || 
           c.target_entity_name.toLowerCase().includes(searchLower);
  });

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="heading-lg">Investigation Cases</h1>
          <p className="text-slate-600 mt-1">{cases.length} total cases</p>
        </div>
        {canCreateCase && (
          <Button 
            onClick={() => navigate('/cases/new')}
            className="btn-primary flex items-center gap-2"
            data-testid="create-case-btn"
          >
            <Plus className="h-4 w-4" />
            New Case
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-md p-4 mb-6">
        <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search cases..."
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="pl-10"
              data-testid="search-input"
            />
          </div>
          
          <Select 
            value={filters.status} 
            onValueChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
          >
            <SelectTrigger className="w-full md:w-40" data-testid="status-filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>

          <Select 
            value={filters.priority} 
            onValueChange={(val) => setFilters(prev => ({ ...prev, priority: val }))}
          >
            <SelectTrigger className="w-full md:w-40" data-testid="priority-filter">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Priority</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="standard">Standard</SelectItem>
            </SelectContent>
          </Select>

          <Select 
            value={filters.investigation_type} 
            onValueChange={(val) => setFilters(prev => ({ ...prev, investigation_type: val }))}
          >
            <SelectTrigger className="w-full md:w-48" data-testid="type-filter">
              <SelectValue placeholder="Investigation Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Types</SelectItem>
              <SelectItem value="pre_investment">Pre-Investment</SelectItem>
              <SelectItem value="vendor_onboarding">Vendor Onboarding</SelectItem>
              <SelectItem value="partner_due_diligence">Partner DD</SelectItem>
              <SelectItem value="regulatory_compliance">Regulatory</SelectItem>
            </SelectContent>
          </Select>

          <Button type="submit" variant="outline" className="flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Apply
          </Button>
        </form>
      </div>

      {/* Cases List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 bg-slate-100 rounded-md animate-pulse"></div>
          ))}
        </div>
      ) : filteredCases.length === 0 ? (
        <Card className="card-base">
          <CardContent className="py-16 text-center">
            <Briefcase className="h-16 w-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-600 mb-2">No cases found</h3>
            <p className="text-slate-500 max-w-md mx-auto">
              {filters.search || filters.status || filters.priority || filters.investigation_type
                ? 'Try adjusting your filters to find cases.'
                : 'Create your first investigation case to get started.'}
            </p>
            {canCreateCase && !filters.search && (
              <Button 
                onClick={() => navigate('/cases/new')}
                className="btn-primary mt-4"
                data-testid="empty-create-case-btn"
              >
                Create First Case
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredCases.map((caseItem) => (
            <CaseCard 
              key={caseItem.case_id} 
              caseData={caseItem} 
              onClick={() => navigate(`/cases/${caseItem.case_id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CaseCard({ caseData, onClick }) {
  const priority = getPriorityDisplay(caseData.priority);
  const status = getCaseStatusDisplay(caseData.status);
  const urgency = getDeadlineUrgency(caseData.deadline);
  const daysLeft = getDaysUntilDeadline(caseData.deadline);

  const getInvestigationTypeLabel = (type) => {
    const labels = {
      pre_investment: 'Pre-Investment',
      vendor_onboarding: 'Vendor Onboarding',
      partner_due_diligence: 'Partner DD',
      regulatory_compliance: 'Regulatory'
    };
    return labels[type] || type;
  };

  const getEntityTypeLabel = (type) => {
    const labels = {
      company: 'Company',
      individual: 'Individual',
      partnership_firm: 'Partnership'
    };
    return labels[type] || type;
  };

  return (
    <Card 
      className="card-base card-interactive"
      onClick={onClick}
      data-testid={`case-card-${caseData.case_id}`}
    >
      <CardContent className="p-0">
        <div className="flex flex-col md:flex-row md:items-center p-4 md:p-6 gap-4">
          {/* Left: Case Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${priority.bg} ${priority.color}`}>
                {priority.label}
              </span>
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${status.bg} ${status.color}`}>
                {status.label}
              </span>
              <span className="badge-neutral">
                {getInvestigationTypeLabel(caseData.investigation_type)}
              </span>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 truncate">{caseData.case_name}</h3>
            <p className="text-slate-600 text-sm">
              {caseData.target_entity_name} • {getEntityTypeLabel(caseData.entity_type)}
            </p>
          </div>

          {/* Middle: Stats */}
          <div className="flex items-center gap-6 text-sm text-slate-500">
            <div className="flex items-center gap-1.5">
              <FileText className="h-4 w-4" />
              <span>{caseData.document_count || 0} docs</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Brain className="h-4 w-4" />
              <span>{caseData.analysis_count || 0} analyses</span>
            </div>
          </div>

          {/* Right: Deadline & Arrow */}
          <div className="flex items-center gap-4">
            {caseData.deadline && (
              <div className="text-right">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span className={`text-sm font-medium ${
                    urgency === 'critical' || urgency === 'overdue' ? 'text-red-600' : 
                    urgency === 'warning' ? 'text-amber-600' : 'text-slate-600'
                  }`}>
                    {daysLeft < 0 ? 'Overdue' : daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{formatDate(caseData.deadline)}</p>
              </div>
            )}
            <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-slate-600 transition-colors" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
