import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { workspaceAPI } from '../lib/api';
import { validateSebiNumber } from '../lib/utils';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { toast } from 'sonner';
import { Shield, Building2, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { user, refreshWorkspace } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    firm_name: '',
    sebi_registration_number: '',
    primary_contact: '',
    compliance_officer_email: ''
  });
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Clear error on change
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.firm_name.trim()) {
      newErrors.firm_name = 'Firm name is required';
    }

    if (!formData.sebi_registration_number.trim()) {
      newErrors.sebi_registration_number = 'SEBI registration number is required';
    } else if (!validateSebiNumber(formData.sebi_registration_number)) {
      newErrors.sebi_registration_number = 'Invalid format. Must be INZ followed by 9 digits (e.g., INZ123456789)';
    }

    if (!formData.primary_contact.trim()) {
      newErrors.primary_contact = 'Primary contact is required';
    }

    if (!formData.compliance_officer_email.trim()) {
      newErrors.compliance_officer_email = 'Compliance officer email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.compliance_officer_email)) {
      newErrors.compliance_officer_email = 'Invalid email format';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    try {
      await workspaceAPI.create(formData);
      await refreshWorkspace();
      toast.success('Workspace created successfully!');
      navigate('/dashboard');
    } catch (error) {
      const message = error.response?.data?.detail || 'Failed to create workspace';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <Shield className="h-10 w-10 text-slate-900" />
          <span className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>VettAI</span>
        </div>

        <Card className="border-slate-200">
          <CardHeader className="text-center">
            <div className="mx-auto w-14 h-14 bg-slate-100 rounded-lg flex items-center justify-center mb-4">
              <Building2 className="h-7 w-7 text-slate-700" />
            </div>
            <CardTitle className="text-2xl" style={{ fontFamily: 'Chivo' }}>Set Up Your Workspace</CardTitle>
            <CardDescription>
              Welcome, {user?.name}! Create your firm's workspace to get started.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="firm_name">Firm Name</Label>
                <Input
                  id="firm_name"
                  name="firm_name"
                  placeholder="ABC Capital Advisors Pvt Ltd"
                  value={formData.firm_name}
                  onChange={handleChange}
                  className={errors.firm_name ? 'border-red-500' : ''}
                  data-testid="firm-name-input"
                />
                {errors.firm_name && (
                  <p className="text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.firm_name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="sebi_registration_number">SEBI Registration Number</Label>
                <Input
                  id="sebi_registration_number"
                  name="sebi_registration_number"
                  placeholder="INZ123456789"
                  value={formData.sebi_registration_number}
                  onChange={handleChange}
                  className={errors.sebi_registration_number ? 'border-red-500' : ''}
                  data-testid="sebi-input"
                />
                {errors.sebi_registration_number ? (
                  <p className="text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.sebi_registration_number}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Format: INZ followed by 9 digits
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="primary_contact">Primary Contact Name</Label>
                <Input
                  id="primary_contact"
                  name="primary_contact"
                  placeholder="Rajesh Sharma"
                  value={formData.primary_contact}
                  onChange={handleChange}
                  className={errors.primary_contact ? 'border-red-500' : ''}
                  data-testid="primary-contact-input"
                />
                {errors.primary_contact && (
                  <p className="text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.primary_contact}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="compliance_officer_email">Compliance Officer Email</Label>
                <Input
                  id="compliance_officer_email"
                  name="compliance_officer_email"
                  type="email"
                  placeholder="compliance@abccapital.com"
                  value={formData.compliance_officer_email}
                  onChange={handleChange}
                  className={errors.compliance_officer_email ? 'border-red-500' : ''}
                  data-testid="compliance-email-input"
                />
                {errors.compliance_officer_email && (
                  <p className="text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.compliance_officer_email}
                  </p>
                )}
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 mt-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-emerald-800">1,000 Free Credits Included</p>
                    <p className="text-xs text-emerald-600 mt-1">
                      Start analyzing documents immediately. Each analysis deducts credits based on complexity.
                    </p>
                  </div>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full btn-primary mt-6"
                disabled={loading}
                data-testid="create-workspace-btn"
              >
                {loading ? 'Creating Workspace...' : 'Create Workspace'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-slate-500 mt-6">
          By creating a workspace, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  );
}
