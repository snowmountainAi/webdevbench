import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { submitServiceRequest, uploadFile } from '../../services/api';
import { DEFAULT_SERVICE_TYPES } from '../../utils/helpers';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { ArrowLeft, Loader2, Upload, X, LogOut } from 'lucide-react';

const ClientPortalNewRequest = () => {
  const navigate = useNavigate();
  const { client, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    service_type: '',
    description: '',
    preferred_date: '',
    urgency: 'normal',
    photo_urls: [],
  });
  const [uploading, setUploading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (formData.photo_urls.length >= 5) {
      toast.error('Maximum 5 photos allowed');
      return;
    }

    setUploading(true);
    try {
      const response = await uploadFile(file);
      setFormData((prev) => ({
        ...prev,
        photo_urls: [...prev.photo_urls, response.data.url],
      }));
      toast.success('Photo uploaded');
    } catch (error) {
      toast.error('Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (index) => {
    setFormData((prev) => ({
      ...prev,
      photo_urls: prev.photo_urls.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.service_type || !formData.description || !formData.preferred_date) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (formData.description.length < 10) {
      toast.error('Description must be at least 10 characters');
      return;
    }

    setLoading(true);
    try {
      await submitServiceRequest({
        ...formData,
        preferred_date: new Date(formData.preferred_date).toISOString(),
      });
      toast.success('Service request submitted successfully!');
      navigate('/client-portal');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to submit request');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/client-portal/login');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/client-portal">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xl font-['Manrope'] text-slate-900">FieldOps</span>
              <span className="text-xs bg-amber-500 text-black px-1.5 py-0.5 rounded font-semibold">Portal</span>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-8">
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl font-['Manrope']">New Service Request</CardTitle>
            <CardDescription>Fill out the form below to submit a service request</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="service_type">Service Type *</Label>
                <Select
                  value={formData.service_type}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, service_type: value }))}
                >
                  <SelectTrigger data-testid="service-type-select">
                    <SelectValue placeholder="Select service type" />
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
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Please describe the issue or service you need..."
                  rows={4}
                  data-testid="description-input"
                />
                <p className="text-xs text-slate-500">Minimum 10 characters</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="preferred_date">Preferred Date & Time *</Label>
                  <Input
                    id="preferred_date"
                    name="preferred_date"
                    type="datetime-local"
                    value={formData.preferred_date}
                    onChange={handleChange}
                    data-testid="date-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="urgency">Urgency Level</Label>
                  <Select
                    value={formData.urgency}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, urgency: value }))}
                  >
                    <SelectTrigger data-testid="urgency-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low - Can wait a few days</SelectItem>
                      <SelectItem value="normal">Normal - Within 24-48 hours</SelectItem>
                      <SelectItem value="high">High - Need service today</SelectItem>
                      <SelectItem value="critical">Critical - Emergency service needed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Photos (Optional)</Label>
                <p className="text-sm text-slate-500 mb-2">
                  Upload up to 5 photos to help us understand the issue better
                </p>
                
                {formData.photo_urls.length > 0 && (
                  <div className="flex flex-wrap gap-3 mb-3">
                    {formData.photo_urls.map((url, index) => (
                      <div key={index} className="relative">
                        <img
                          src={`${process.env.REACT_APP_BACKEND_URL}${url}`}
                          alt={`Upload ${index + 1}`}
                          className="w-24 h-24 object-cover rounded-lg border"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {formData.photo_urls.length < 5 && (
                  <div className="relative">
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      id="photo-upload"
                      disabled={uploading}
                    />
                    <label
                      htmlFor="photo-upload"
                      className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:border-amber-500 hover:bg-amber-50/50 transition-colors"
                    >
                      {uploading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
                      ) : (
                        <Upload className="h-5 w-5 text-slate-400" />
                      )}
                      <span className="text-sm text-slate-500">
                        {uploading ? 'Uploading...' : 'Click to upload a photo'}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <div className="flex gap-4 pt-4">
                <Link to="/client-portal" className="flex-1">
                  <Button type="button" variant="outline" className="w-full">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" className="flex-1 btn-brand" disabled={loading} data-testid="submit-request-btn">
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Request'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default ClientPortalNewRequest;
