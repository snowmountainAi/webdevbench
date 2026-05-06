import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getSLAConfigs, updateSLAConfig } from '../services/api';
import { PRIORITIES } from '../utils/helpers';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Loader2, Clock, Shield, Save } from 'lucide-react';

const SLAConfigPage = () => {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [editedConfigs, setEditedConfigs] = useState({});

  useEffect(() => {
    fetchConfigs();
  }, []);

  const fetchConfigs = async () => {
    try {
      const response = await getSLAConfigs();
      setConfigs(response.data);
      // Initialize edited state
      const edited = {};
      response.data.forEach((config) => {
        edited[config.priority] = {
          response_hours: config.response_hours,
          resolution_hours: config.resolution_hours,
        };
      });
      setEditedConfigs(edited);
    } catch (error) {
      toast.error('Failed to load SLA configurations');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (priority, field, value) => {
    setEditedConfigs((prev) => ({
      ...prev,
      [priority]: {
        ...prev[priority],
        [field]: parseInt(value) || 0,
      },
    }));
  };

  const handleSave = async (priority) => {
    setSaving(priority);
    try {
      await updateSLAConfig(priority, {
        priority,
        response_hours: editedConfigs[priority].response_hours,
        resolution_hours: editedConfigs[priority].resolution_hours,
      });
      toast.success(`SLA for ${priority} updated successfully`);
      fetchConfigs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update SLA config');
    } finally {
      setSaving('');
    }
  };

  const getPriorityColor = (priority) => {
    const colors = {
      P1: 'bg-red-600 text-white',
      P2: 'bg-amber-500 text-black',
      P3: 'bg-blue-500 text-white',
      P4: 'bg-slate-400 text-white',
    };
    return colors[priority] || 'bg-slate-500 text-white';
  };

  const getPriorityDescription = (priority) => {
    const descriptions = {
      P1: 'Critical issues requiring immediate attention. System down or major impact.',
      P2: 'High priority issues affecting business operations significantly.',
      P3: 'Normal priority issues with moderate impact on operations.',
      P4: 'Low priority issues with minimal or no immediate impact.',
    };
    return descriptions[priority] || '';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="sla-config-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">SLA Configuration</h1>
          <p className="text-slate-500 mt-1">Configure response and resolution times for each priority level</p>
        </div>
      </div>

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="flex items-start gap-4 pt-6">
          <Shield className="h-6 w-6 text-blue-600 mt-0.5" />
          <div>
            <h3 className="font-semibold text-blue-900">About SLA Rules</h3>
            <p className="text-sm text-blue-700 mt-1">
              SLA (Service Level Agreement) times determine when tickets are considered breached.
              The clock starts when a ticket is created and pauses when status is "Pending Parts".
              Breached tickets are highlighted in red and trigger email alerts to dispatchers and admins.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* SLA Config Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {configs.map((config) => (
          <Card key={config.priority} className="card-admin" data-testid={`sla-card-${config.priority}`}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <Badge className={`${getPriorityColor(config.priority)} px-3 py-1`}>
                  {PRIORITIES.find((p) => p.value === config.priority)?.label || config.priority}
                </Badge>
              </div>
              <CardDescription className="mt-2">
                {getPriorityDescription(config.priority)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`response-${config.priority}`} className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-slate-400" />
                    Response Time (hours)
                  </Label>
                  <Input
                    id={`response-${config.priority}`}
                    type="number"
                    min="1"
                    value={editedConfigs[config.priority]?.response_hours || ''}
                    onChange={(e) => handleChange(config.priority, 'response_hours', e.target.value)}
                    data-testid={`sla-response-${config.priority}`}
                  />
                  <p className="text-xs text-slate-500">
                    Time to first response/dispatch
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`resolution-${config.priority}`} className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-slate-400" />
                    Resolution Time (hours)
                  </Label>
                  <Input
                    id={`resolution-${config.priority}`}
                    type="number"
                    min="1"
                    value={editedConfigs[config.priority]?.resolution_hours || ''}
                    onChange={(e) => handleChange(config.priority, 'resolution_hours', e.target.value)}
                    data-testid={`sla-resolution-${config.priority}`}
                  />
                  <p className="text-xs text-slate-500">
                    Time to ticket completion
                  </p>
                </div>
              </div>
              <Button
                onClick={() => handleSave(config.priority)}
                disabled={saving === config.priority}
                className="w-full btn-primary"
                data-testid={`sla-save-${config.priority}`}
              >
                {saving === config.priority ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Changes
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Default SLA Summary */}
      <Card className="card-admin">
        <CardHeader>
          <CardTitle className="font-['Manrope']">Current SLA Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4">Priority</th>
                  <th className="text-left py-3 px-4">Response SLA</th>
                  <th className="text-left py-3 px-4">Resolution SLA</th>
                </tr>
              </thead>
              <tbody>
                {configs.map((config) => (
                  <tr key={config.priority} className="border-b last:border-b-0">
                    <td className="py-3 px-4">
                      <Badge className={`${getPriorityColor(config.priority)}`}>
                        {config.priority}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {config.response_hours} hour{config.response_hours !== 1 ? 's' : ''}
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {config.resolution_hours} hour{config.resolution_hours !== 1 ? 's' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SLAConfigPage;
