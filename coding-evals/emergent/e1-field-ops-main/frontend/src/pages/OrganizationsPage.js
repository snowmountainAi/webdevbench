import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { createOrganization, getOrganizations } from '../services/api';
import { validateGSTIN, validateOrgCode, INDUSTRY_TYPES, TIMEZONES, formatDateIndian } from '../utils/helpers';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Plus, Building2, Loader2, Search } from 'lucide-react';

const OrganizationsPage = () => {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    org_code: '',
    gstin: '',
    industry_type: '',
    address: '',
    billing_email: '',
    timezone: 'Asia/Kolkata',
    hourly_rate: 500,
  });

  useEffect(() => {
    fetchOrganizations();
  }, []);

  const fetchOrganizations = async () => {
    try {
      const response = await getOrganizations();
      setOrganizations(response.data);
    } catch (error) {
      toast.error('Failed to load organizations');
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

    // Validate org_code
    if (!validateOrgCode(formData.org_code)) {
      toast.error('Invalid org code. Must be 3-8 uppercase alphanumeric characters.');
      return;
    }

    // Validate GSTIN
    if (!validateGSTIN(formData.gstin)) {
      toast.error('Invalid GSTIN format. Example: 27AADCB2230M1ZT');
      return;
    }

    setCreating(true);
    try {
      await createOrganization({
        ...formData,
        org_code: formData.org_code.toUpperCase(),
        gstin: formData.gstin.toUpperCase(),
        hourly_rate: parseFloat(formData.hourly_rate),
      });
      toast.success('Organization created successfully!');
      setDialogOpen(false);
      setFormData({
        name: '',
        org_code: '',
        gstin: '',
        industry_type: '',
        address: '',
        billing_email: '',
        timezone: 'Asia/Kolkata',
        hourly_rate: 500,
      });
      fetchOrganizations();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create organization');
    } finally {
      setCreating(false);
    }
  };

  const filteredOrgs = organizations.filter(
    (org) =>
      org.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      org.org_code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="organizations-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Organizations</h1>
          <p className="text-slate-500 mt-1">Manage all tenant organizations</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="btn-brand" data-testid="create-org-btn">
              <Plus className="h-5 w-5 mr-2" />
              Add Organization
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-['Manrope']">Create New Organization</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Organization Name</Label>
                  <Input
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Acme Services"
                    required
                    data-testid="org-name-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="org_code">Org Code (3-8 chars)</Label>
                  <Input
                    id="org_code"
                    name="org_code"
                    value={formData.org_code}
                    onChange={handleChange}
                    placeholder="ACME"
                    maxLength={8}
                    required
                    className="uppercase"
                    data-testid="org-code-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="gstin">GSTIN</Label>
                <Input
                  id="gstin"
                  name="gstin"
                  value={formData.gstin}
                  onChange={handleChange}
                  placeholder="27AADCB2230M1ZT"
                  maxLength={15}
                  required
                  className="uppercase"
                  data-testid="org-gstin-input"
                />
                <p className="text-xs text-slate-500">15-character Indian GST number</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="industry_type">Industry Type</Label>
                <Select
                  value={formData.industry_type}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, industry_type: value }))}
                >
                  <SelectTrigger data-testid="org-industry-select">
                    <SelectValue placeholder="Select industry" />
                  </SelectTrigger>
                  <SelectContent>
                    {INDUSTRY_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Full business address"
                  required
                  data-testid="org-address-input"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="billing_email">Billing Email</Label>
                <Input
                  id="billing_email"
                  name="billing_email"
                  type="email"
                  value={formData.billing_email}
                  onChange={handleChange}
                  placeholder="billing@company.com"
                  required
                  data-testid="org-email-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select
                    value={formData.timezone}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, timezone: value }))}
                  >
                    <SelectTrigger data-testid="org-timezone-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="hourly_rate">Hourly Rate (₹)</Label>
                  <Input
                    id="hourly_rate"
                    name="hourly_rate"
                    type="number"
                    value={formData.hourly_rate}
                    onChange={handleChange}
                    min="0"
                    required
                    data-testid="org-rate-input"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full btn-primary" disabled={creating} data-testid="org-submit-btn">
                {creating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Organization'
                )}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search organizations..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
          data-testid="org-search-input"
        />
      </div>

      {/* Organizations Table */}
      <Card className="card-admin">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrgs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                    {searchTerm ? 'No organizations found' : 'No organizations yet. Create one to get started.'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrgs.map((org) => (
                  <TableRow key={org.id} data-testid={`org-row-${org.org_code}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-slate-600" />
                        </div>
                        <div>
                          <div className="font-medium">{org.name}</div>
                          <div className="text-sm text-slate-500">{org.billing_email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {org.org_code}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{org.gstin}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{org.industry_type}</Badge>
                    </TableCell>
                    <TableCell className="text-slate-500">{formatDateIndian(org.created_at)}</TableCell>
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

export default OrganizationsPage;
