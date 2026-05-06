import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { workspaceAPI } from '../lib/api';
import { getRoleDisplayName, validateSebiNumber } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Slider } from '../components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from '../components/ui/dialog';
import { toast } from 'sonner';
import { 
  Building2, Users, Settings2, Shield, Coins,
  UserPlus, Edit2, Save, AlertCircle, Loader2
} from 'lucide-react';

export default function SettingsPage() {
  const { user, workspace, refreshWorkspace } = useAuth();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  
  // Workspace form
  const [workspaceForm, setWorkspaceForm] = useState({
    firm_name: '',
    primary_contact: '',
    compliance_officer_email: '',
    logo_url: ''
  });
  
  // Risk weights
  const [riskWeights, setRiskWeights] = useState({
    financial: 30,
    regulatory: 25,
    reputation: 20,
    operational: 25
  });

  // Invite form
  const [inviteForm, setInviteForm] = useState({ email: '', role: '' });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (workspace) {
      setWorkspaceForm({
        firm_name: workspace.firm_name || '',
        primary_contact: workspace.primary_contact || '',
        compliance_officer_email: workspace.compliance_officer_email || '',
        logo_url: workspace.logo_url || ''
      });
      if (workspace.risk_weights) {
        setRiskWeights({
          financial: Math.round((workspace.risk_weights.financial || 0.3) * 100),
          regulatory: Math.round((workspace.risk_weights.regulatory || 0.25) * 100),
          reputation: Math.round((workspace.risk_weights.reputation || 0.2) * 100),
          operational: Math.round((workspace.risk_weights.operational || 0.25) * 100)
        });
      }
    }
    fetchUsers();
  }, [workspace]);

  const fetchUsers = async () => {
    try {
      setLoadingUsers(true);
      const response = await workspaceAPI.getUsers();
      setUsers(response.data);
    } catch (error) {
      // User might not have permission
      console.error('Failed to fetch users:', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleWorkspaceUpdate = async () => {
    setLoading(true);
    try {
      await workspaceAPI.update(workspaceForm);
      await refreshWorkspace();
      toast.success('Workspace settings updated');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update settings');
    } finally {
      setLoading(false);
    }
  };

  const handleRiskWeightsUpdate = async () => {
    // Validate weights sum to 100
    const total = riskWeights.financial + riskWeights.regulatory + riskWeights.reputation + riskWeights.operational;
    if (total !== 100) {
      toast.error(`Weights must sum to 100%. Current total: ${total}%`);
      return;
    }

    setLoading(true);
    try {
      await workspaceAPI.update({
        risk_weights: {
          financial: riskWeights.financial / 100,
          regulatory: riskWeights.regulatory / 100,
          reputation: riskWeights.reputation / 100,
          operational: riskWeights.operational / 100
        }
      });
      await refreshWorkspace();
      toast.success('Risk weights updated');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update risk weights');
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async () => {
    if (!inviteForm.email || !inviteForm.role) {
      toast.error('Email and role are required');
      return;
    }

    setInviting(true);
    try {
      await workspaceAPI.inviteUser(inviteForm.email, inviteForm.role);
      toast.success(`Invitation sent to ${inviteForm.email}`);
      setInviteForm({ email: '', role: '' });
      setInviteOpen(false);
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await workspaceAPI.updateUserRole(userId, newRole);
      toast.success('Role updated successfully');
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update role');
    }
  };

  const isFirmAdmin = user?.role === 'firm_admin';
  const weightsTotal = riskWeights.financial + riskWeights.regulatory + riskWeights.reputation + riskWeights.operational;

  const roles = [
    { value: 'firm_admin', label: 'Firm Admin', description: 'Full access to workspace settings, users, and audit logs' },
    { value: 'lead_analyst', label: 'Lead Analyst', description: 'Create cases, run all analyses, approve reports' },
    { value: 'junior_analyst', label: 'Junior Analyst', description: 'Create cases, run analyses, cannot approve reports' },
    { value: 'compliance_officer', label: 'Compliance Officer', description: 'Read-only access to reports and audit trails' },
    { value: 'viewer', label: 'Viewer', description: 'View shared reports only' }
  ];

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h1 className="heading-lg">Settings</h1>
        <p className="text-slate-600 mt-1">Manage your workspace configuration</p>
      </div>

      <Tabs defaultValue="workspace" className="space-y-6">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="workspace" data-testid="tab-workspace">
            <Building2 className="h-4 w-4 mr-2" />
            Workspace
          </TabsTrigger>
          <TabsTrigger value="users" data-testid="tab-users">
            <Users className="h-4 w-4 mr-2" />
            Users
          </TabsTrigger>
          <TabsTrigger value="risk" data-testid="tab-risk-config">
            <Settings2 className="h-4 w-4 mr-2" />
            Risk Config
          </TabsTrigger>
        </TabsList>

        {/* Workspace Tab */}
        <TabsContent value="workspace">
          <Card className="card-base">
            <CardHeader>
              <CardTitle>Workspace Details</CardTitle>
              <CardDescription>Update your firm's information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Firm Name</Label>
                  <Input
                    value={workspaceForm.firm_name}
                    onChange={(e) => setWorkspaceForm(prev => ({ ...prev, firm_name: e.target.value }))}
                    disabled={!isFirmAdmin}
                    data-testid="firm-name-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>SEBI Registration</Label>
                  <Input
                    value={workspace?.sebi_registration_number || ''}
                    disabled
                    className="bg-slate-50"
                  />
                  <p className="text-xs text-slate-500">Cannot be changed after registration</p>
                </div>
                <div className="space-y-2">
                  <Label>Primary Contact</Label>
                  <Input
                    value={workspaceForm.primary_contact}
                    onChange={(e) => setWorkspaceForm(prev => ({ ...prev, primary_contact: e.target.value }))}
                    disabled={!isFirmAdmin}
                    data-testid="primary-contact-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Compliance Officer Email</Label>
                  <Input
                    type="email"
                    value={workspaceForm.compliance_officer_email}
                    onChange={(e) => setWorkspaceForm(prev => ({ ...prev, compliance_officer_email: e.target.value }))}
                    disabled={!isFirmAdmin}
                    data-testid="compliance-email-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Logo URL (Optional)</Label>
                <Input
                  value={workspaceForm.logo_url}
                  onChange={(e) => setWorkspaceForm(prev => ({ ...prev, logo_url: e.target.value }))}
                  placeholder="https://example.com/logo.png"
                  disabled={!isFirmAdmin}
                  data-testid="logo-url-input"
                />
              </div>

              {/* Credits Display */}
              <div className="mt-6 p-4 bg-slate-50 rounded-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Coins className="h-5 w-5 text-amber-500" />
                    <span className="font-medium">Credit Balance</span>
                  </div>
                  <span className="text-2xl font-bold text-slate-900">{workspace?.credits || 0}</span>
                </div>
              </div>

              {isFirmAdmin && (
                <div className="flex justify-end pt-4">
                  <Button 
                    onClick={handleWorkspaceUpdate}
                    className="btn-primary flex items-center gap-2"
                    disabled={loading}
                    data-testid="save-workspace-btn"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save Changes
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users">
          <Card className="card-base">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>Manage workspace users and their roles</CardDescription>
              </div>
              {isFirmAdmin && (
                <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                  <DialogTrigger asChild>
                    <Button className="btn-primary flex items-center gap-2" data-testid="invite-user-btn">
                      <UserPlus className="h-4 w-4" />
                      Invite User
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Invite Team Member</DialogTitle>
                      <DialogDescription>
                        Send an invitation to join your workspace
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Email Address</Label>
                        <Input
                          type="email"
                          placeholder="colleague@firm.com"
                          value={inviteForm.email}
                          onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.target.value }))}
                          data-testid="invite-email-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Role</Label>
                        <Select 
                          value={inviteForm.role} 
                          onValueChange={(val) => setInviteForm(prev => ({ ...prev, role: val }))}
                        >
                          <SelectTrigger data-testid="invite-role-select">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            {roles.map(role => (
                              <SelectItem key={role.value} value={role.value}>
                                <div>
                                  <span className="font-medium">{role.label}</span>
                                  <p className="text-xs text-slate-500">{role.description}</p>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                      <Button 
                        onClick={handleInvite} 
                        disabled={inviting}
                        data-testid="send-invite-btn"
                      >
                        {inviting ? 'Sending...' : 'Send Invitation'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </CardHeader>
            <CardContent>
              {loadingUsers ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-16 bg-slate-100 rounded animate-pulse"></div>
                  ))}
                </div>
              ) : users.length === 0 ? (
                <div className="py-8 text-center">
                  <Users className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500">No team members yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {users.map((member) => (
                    <div 
                      key={member.user_id}
                      className="flex items-center justify-between p-4 border border-slate-200 rounded-md"
                      data-testid={`user-${member.user_id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                          {member.picture ? (
                            <img src={member.picture} alt="" className="w-10 h-10 rounded-full" />
                          ) : (
                            <span className="text-slate-600 font-medium">
                              {member.name?.charAt(0) || member.email?.charAt(0)}
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{member.name || member.email}</p>
                          <p className="text-sm text-slate-500">{member.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isFirmAdmin && member.user_id !== user?.user_id ? (
                          <Select 
                            value={member.role} 
                            onValueChange={(val) => handleRoleChange(member.user_id, val)}
                          >
                            <SelectTrigger className="w-40">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {roles.map(role => (
                                <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-sm bg-slate-100 px-3 py-1.5 rounded">
                            {getRoleDisplayName(member.role)}
                            {member.user_id === user?.user_id && ' (You)'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Risk Config Tab */}
        <TabsContent value="risk">
          <Card className="card-base">
            <CardHeader>
              <CardTitle>Risk Score Weights</CardTitle>
              <CardDescription>
                Configure how the composite risk score is calculated. Weights must sum to 100%.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <RiskWeightSlider
                  label="Financial Risk"
                  value={riskWeights.financial}
                  onChange={(val) => setRiskWeights(prev => ({ ...prev, financial: val }))}
                  disabled={!isFirmAdmin}
                />
                <RiskWeightSlider
                  label="Regulatory Risk"
                  value={riskWeights.regulatory}
                  onChange={(val) => setRiskWeights(prev => ({ ...prev, regulatory: val }))}
                  disabled={!isFirmAdmin}
                />
                <RiskWeightSlider
                  label="Reputation Risk"
                  value={riskWeights.reputation}
                  onChange={(val) => setRiskWeights(prev => ({ ...prev, reputation: val }))}
                  disabled={!isFirmAdmin}
                />
                <RiskWeightSlider
                  label="Operational Risk"
                  value={riskWeights.operational}
                  onChange={(val) => setRiskWeights(prev => ({ ...prev, operational: val }))}
                  disabled={!isFirmAdmin}
                />
              </div>

              <div className={`p-4 rounded-md ${weightsTotal === 100 ? 'bg-emerald-50' : 'bg-amber-50'}`}>
                <div className="flex items-center justify-between">
                  <span className={`font-medium ${weightsTotal === 100 ? 'text-emerald-800' : 'text-amber-800'}`}>
                    Total Weight
                  </span>
                  <span className={`text-2xl font-bold ${weightsTotal === 100 ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {weightsTotal}%
                  </span>
                </div>
                {weightsTotal !== 100 && (
                  <p className="text-sm text-amber-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    Adjust weights to sum to exactly 100%
                  </p>
                )}
              </div>

              {isFirmAdmin && (
                <div className="flex justify-end pt-4">
                  <Button 
                    onClick={handleRiskWeightsUpdate}
                    className="btn-primary flex items-center gap-2"
                    disabled={loading || weightsTotal !== 100}
                    data-testid="save-risk-weights-btn"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save Risk Weights
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RiskWeightSlider({ label, value, onChange, disabled }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-sm font-mono font-medium">{value}%</span>
      </div>
      <Slider
        value={[value]}
        onValueChange={([val]) => onChange(val)}
        max={100}
        step={5}
        disabled={disabled}
        className="w-full"
      />
    </div>
  );
}
