import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { casesAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { 
  ArrowLeft, Briefcase, Building2, User, Users, 
  CalendarIcon, AlertCircle, CheckCircle2
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function CreateCasePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    case_name: '',
    target_entity_name: '',
    entity_type: '',
    investigation_type: '',
    priority: 'standard',
    deadline: null,
    notes: ''
  });
  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.case_name.trim()) {
      newErrors.case_name = 'Case name is required';
    }
    if (!formData.target_entity_name.trim()) {
      newErrors.target_entity_name = 'Target entity name is required';
    }
    if (!formData.entity_type) {
      newErrors.entity_type = 'Entity type is required';
    }
    if (!formData.investigation_type) {
      newErrors.investigation_type = 'Investigation type is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    try {
      const payload = {
        ...formData,
        deadline: formData.deadline ? formData.deadline.toISOString() : null
      };
      
      const response = await casesAPI.create(payload);
      toast.success('Case created successfully!');
      navigate(`/cases/${response.data.case_id}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create case');
    } finally {
      setLoading(false);
    }
  };

  const entityTypes = [
    { value: 'company', label: 'Company', icon: Building2 },
    { value: 'individual', label: 'Individual', icon: User },
    { value: 'partnership_firm', label: 'Partnership Firm', icon: Users }
  ];

  const investigationTypes = [
    { value: 'pre_investment', label: 'Pre-Investment Due Diligence', description: 'Evaluate before equity/debt investment' },
    { value: 'vendor_onboarding', label: 'Vendor Onboarding', description: 'Assess new vendor relationships' },
    { value: 'partner_due_diligence', label: 'Partner Due Diligence', description: 'Evaluate potential business partners' },
    { value: 'regulatory_compliance', label: 'Regulatory Compliance', description: 'Compliance and regulatory review' }
  ];

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      {/* Back Button */}
      <Button 
        variant="ghost" 
        className="mb-6 -ml-2"
        onClick={() => navigate('/cases')}
        data-testid="back-btn"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Cases
      </Button>

      <Card className="card-base">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center">
              <Briefcase className="h-6 w-6 text-slate-700" />
            </div>
            <div>
              <CardTitle>Create Investigation Case</CardTitle>
              <CardDescription>Set up a new due diligence investigation</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Case Name */}
            <div className="space-y-2">
              <Label htmlFor="case_name">Case Name *</Label>
              <Input
                id="case_name"
                placeholder="e.g., Series B Investment in TechCorp Pvt Ltd"
                value={formData.case_name}
                onChange={(e) => handleChange('case_name', e.target.value)}
                className={errors.case_name ? 'border-red-500' : ''}
                data-testid="case-name-input"
              />
              {errors.case_name && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.case_name}
                </p>
              )}
            </div>

            {/* Target Entity */}
            <div className="space-y-2">
              <Label htmlFor="target_entity_name">Target Entity Name *</Label>
              <Input
                id="target_entity_name"
                placeholder="e.g., TechCorp Pvt Ltd"
                value={formData.target_entity_name}
                onChange={(e) => handleChange('target_entity_name', e.target.value)}
                className={errors.target_entity_name ? 'border-red-500' : ''}
                data-testid="entity-name-input"
              />
              {errors.target_entity_name && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.target_entity_name}
                </p>
              )}
            </div>

            {/* Entity Type */}
            <div className="space-y-2">
              <Label>Entity Type *</Label>
              <div className="grid grid-cols-3 gap-3">
                {entityTypes.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => handleChange('entity_type', type.value)}
                    className={cn(
                      'p-4 border rounded-md text-center transition-all',
                      formData.entity_type === type.value
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 hover:border-slate-300'
                    )}
                    data-testid={`entity-type-${type.value}`}
                  >
                    <type.icon className="h-6 w-6 mx-auto mb-2" />
                    <span className="text-sm font-medium">{type.label}</span>
                  </button>
                ))}
              </div>
              {errors.entity_type && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.entity_type}
                </p>
              )}
            </div>

            {/* Investigation Type */}
            <div className="space-y-2">
              <Label>Investigation Type *</Label>
              <Select 
                value={formData.investigation_type} 
                onValueChange={(val) => handleChange('investigation_type', val)}
              >
                <SelectTrigger className={errors.investigation_type ? 'border-red-500' : ''} data-testid="investigation-type-select">
                  <SelectValue placeholder="Select investigation type" />
                </SelectTrigger>
                <SelectContent>
                  {investigationTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div>
                        <span className="font-medium">{type.label}</span>
                        <p className="text-xs text-slate-500">{type.description}</p>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.investigation_type && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.investigation_type}
                </p>
              )}
            </div>

            {/* Priority & Deadline Row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select 
                  value={formData.priority} 
                  onValueChange={(val) => handleChange('priority', val)}
                >
                  <SelectTrigger data-testid="priority-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Standard</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Deadline (Optional)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left font-normal',
                        !formData.deadline && 'text-slate-500'
                      )}
                      data-testid="deadline-btn"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.deadline ? format(formData.deadline, 'PPP') : 'Pick a date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.deadline}
                      onSelect={(date) => handleChange('deadline', date)}
                      disabled={(date) => date < new Date()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Add any relevant notes or context for this investigation..."
                value={formData.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
                rows={4}
                data-testid="notes-textarea"
              />
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p className="font-medium mb-1">What happens next?</p>
                  <ul className="list-disc list-inside text-blue-700 space-y-1">
                    <li>Upload relevant documents (PDF, DOCX, images)</li>
                    <li>Run AI analysis on each document (3 credits each)</li>
                    <li>Detect contradictions across documents (5 credits)</li>
                    <li>Generate risk scores (8 credits)</li>
                    <li>Create final due diligence report (20 credits)</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Submit */}
            <div className="flex justify-end gap-3 pt-4">
              <Button 
                type="button" 
                variant="outline"
                onClick={() => navigate('/cases')}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="btn-primary"
                disabled={loading}
                data-testid="create-case-submit"
              >
                {loading ? 'Creating...' : 'Create Case'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
