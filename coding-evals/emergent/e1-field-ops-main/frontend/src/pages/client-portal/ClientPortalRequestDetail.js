import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getTicket, getRequestTimeline, submitRating } from '../../services/api';
import { formatDateTimeIndian, getPriorityClass, getStatusClass } from '../../utils/helpers';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Textarea } from '../../components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { ArrowLeft, Clock, CheckCircle, Star, Loader2, LogOut } from 'lucide-react';

const ClientPortalRequestDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { client, logout } = useAuth();
  const [request, setRequest] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [hasRated, setHasRated] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [requestRes, timelineRes] = await Promise.all([
        getTicket(id),
        getRequestTimeline(id),
      ]);
      setRequest(requestRes.data);
      setTimeline(timelineRes.data.timeline || []);
    } catch (error) {
      toast.error('Failed to load request details');
      navigate('/client-portal');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRating = async () => {
    if (rating === 0) {
      toast.error('Please select a rating');
      return;
    }

    setSubmittingRating(true);
    try {
      await submitRating({
        ticket_id: id,
        rating,
        comment: comment || null,
      });
      toast.success('Thank you for your feedback!');
      setRatingDialogOpen(false);
      setHasRated(true);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to submit rating');
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/client-portal/login');
  };

  const isCompleted = request && ['Completed', 'Invoiced', 'Closed'].includes(request.status);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!request) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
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
      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Request Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold font-['Manrope'] ticket-id">{request.ticket_number}</h1>
              <Badge className={`${getPriorityClass(request.priority)} border-0`}>
                {request.priority}
              </Badge>
            </div>
            <p className="text-slate-500 mt-1">{request.service_type}</p>
          </div>
          <Badge variant="outline" className={`${getStatusClass(request.status)} status-label text-base px-4 py-2`}>
            {request.status}
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Details */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="card-admin">
              <CardHeader>
                <CardTitle className="font-['Manrope']">Request Details</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-700 whitespace-pre-wrap">{request.description}</p>
              </CardContent>
            </Card>

            {/* Timeline */}
            <Card className="card-admin" data-testid="timeline-card">
              <CardHeader>
                <CardTitle className="font-['Manrope']">Status Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                {timeline.length === 0 ? (
                  <p className="text-slate-500 text-center py-4">No updates yet</p>
                ) : (
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-slate-200"></div>
                    <div className="space-y-6">
                      {timeline.map((event, index) => (
                        <div key={index} className="relative pl-10">
                          <div className={`absolute left-2 w-5 h-5 rounded-full flex items-center justify-center ${
                            event.action === 'CREATE' ? 'bg-blue-500' :
                            event.action === 'STATUS_CHANGE' ? 'bg-amber-500' :
                            event.action === 'ASSIGN' ? 'bg-purple-500' : 'bg-slate-400'
                          }`}>
                            {event.action === 'STATUS_CHANGE' ? (
                              <Clock className="h-3 w-3 text-white" />
                            ) : (
                              <CheckCircle className="h-3 w-3 text-white" />
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-sm">
                              {event.action === 'CREATE' && 'Request Submitted'}
                              {event.action === 'STATUS_CHANGE' && `Status: ${event.from_status} → ${event.to_status}`}
                              {event.action === 'ASSIGN' && 'Technician Assigned'}
                              {event.description && event.description}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              {formatDateTimeIndian(event.timestamp)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Info & Actions */}
          <div className="space-y-6">
            <Card className="card-admin">
              <CardHeader>
                <CardTitle className="font-['Manrope']">Schedule</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="text-sm text-slate-500">Scheduled Date</div>
                  <div className="font-medium">{formatDateTimeIndian(request.scheduled_date)}</div>
                </div>
                <div>
                  <div className="text-sm text-slate-500">Estimated Duration</div>
                  <div className="font-medium">{request.estimated_duration} hours</div>
                </div>
                {request.assigned_technician_name && (
                  <div>
                    <div className="text-sm text-slate-500">Assigned Technician</div>
                    <div className="font-medium">{request.assigned_technician_name}</div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Rating Section */}
            {isCompleted && !hasRated && (
              <Card className="card-admin border-amber-200 bg-amber-50" data-testid="rating-card">
                <CardHeader>
                  <CardTitle className="font-['Manrope'] text-amber-900">Rate This Service</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-amber-700 mb-4">
                    Help us improve by sharing your feedback
                  </p>
                  <Dialog open={ratingDialogOpen} onOpenChange={setRatingDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="w-full btn-brand" data-testid="open-rating-btn">
                        <Star className="h-4 w-4 mr-2" />
                        Rate Now
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle className="font-['Manrope']">Rate Your Service</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-6 mt-4">
                        <div className="flex justify-center gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              className="p-1 hover:scale-110 transition-transform"
                              data-testid={`star-${star}`}
                            >
                              <Star
                                className={`h-10 w-10 ${
                                  star <= rating
                                    ? 'text-amber-500 fill-amber-500'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Comments (Optional)</label>
                          <Textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Tell us about your experience..."
                            rows={3}
                            data-testid="rating-comment"
                          />
                        </div>
                        <Button
                          onClick={handleSubmitRating}
                          disabled={submittingRating || rating === 0}
                          className="w-full btn-brand"
                          data-testid="submit-rating-btn"
                        >
                          {submittingRating ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : null}
                          Submit Rating
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
            )}

            {hasRated && (
              <Card className="card-admin border-emerald-200 bg-emerald-50">
                <CardContent className="pt-6 text-center">
                  <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                  <p className="font-medium text-emerald-700">Thank you for your feedback!</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ClientPortalRequestDetail;
