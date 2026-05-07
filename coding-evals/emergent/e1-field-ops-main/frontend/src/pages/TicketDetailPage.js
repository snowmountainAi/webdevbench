import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  getTicket,
  updateTicket,
  updateTicketStatus,
  assignTicket,
  getUsers,
  createTimeEntry,
  getTimeEntries,
  createFieldNote,
  getFieldNotes,
  createInvoice,
  uploadFile,
  getPartsRequests,
  approveTicketClosure,
} from '../services/api';
import {
  PRIORITIES,
  TICKET_STATUSES,
  ACTIVITY_TYPES,
  formatDateIndian,
  formatDateTimeIndian,
  formatDuration,
  formatIndianCurrency,
  getPriorityClass,
  getStatusClass,
} from '../utils/helpers';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import {
  ArrowLeft,
  Clock,
  User,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Loader2,
  Plus,
  FileText,
  Camera,
  Pencil,
  Package,
} from 'lucide-react';

const TicketDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [timeEntries, setTimeEntries] = useState([]);
  const [fieldNotes, setFieldNotes] = useState([]);
  const [partsRequests, setPartsRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  
  // Dialog states
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [timeDialogOpen, setTimeDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [signatureDialogOpen, setSignatureDialogOpen] = useState(false);
  
  // Form states
  const [selectedTechnician, setSelectedTechnician] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [timeEntry, setTimeEntry] = useState({
    start_time: '',
    end_time: '',
    activity_type: 'Repair',
    notes: '',
  });
  const [noteForm, setNoteForm] = useState({ note_text: '', photo_urls: [] });
  const [signatureFile, setSignatureFile] = useState(null);
  
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [ticketRes, techRes] = await Promise.all([
        getTicket(id),
        hasRole('org_admin', 'dispatcher', 'super_admin') ? getUsers({ role: 'technician' }) : Promise.resolve({ data: [] }),
      ]);
      setTicket(ticketRes.data);
      setTechnicians(techRes.data);

      // Fetch related data
      const [timeRes, notesRes, partsRes] = await Promise.all([
        getTimeEntries({ ticket_id: id }),
        getFieldNotes(id),
        getPartsRequests({ ticket_id: id }),
      ]);
      setTimeEntries(timeRes.data);
      setFieldNotes(notesRes.data);
      setPartsRequests(partsRes.data);
    } catch (error) {
      toast.error('Failed to load ticket');
      navigate('/tickets');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedTechnician) {
      toast.error('Please select a technician');
      return;
    }
    
    setUpdating(true);
    try {
      await assignTicket(id, selectedTechnician);
      toast.success('Technician assigned successfully');
      setAssignDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to assign technician');
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedStatus) {
      toast.error('Please select a status');
      return;
    }

    // Check signature for completion
    if (selectedStatus === 'Completed' && !ticket.signature_url && !signatureFile) {
      toast.error('Customer signature required to complete ticket');
      setSignatureDialogOpen(true);
      return;
    }

    setUpdating(true);
    try {
      let signatureUrl = ticket.signature_url;
      if (signatureFile) {
        const uploadRes = await uploadFile(signatureFile);
        signatureUrl = uploadRes.data.url;
      }

      await updateTicketStatus(id, {
        status: selectedStatus,
        signature_url: signatureUrl,
      });
      toast.success('Status updated successfully');
      setStatusDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const handleTimeEntrySubmit = async () => {
    setUpdating(true);
    try {
      await createTimeEntry({
        ticket_id: id,
        ...timeEntry,
        start_time: new Date(timeEntry.start_time).toISOString(),
        end_time: new Date(timeEntry.end_time).toISOString(),
      });
      toast.success('Time entry logged');
      setTimeDialogOpen(false);
      setTimeEntry({ start_time: '', end_time: '', activity_type: 'Repair', notes: '' });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to log time');
    } finally {
      setUpdating(false);
    }
  };

  const handleNoteSubmit = async () => {
    if (!noteForm.note_text) {
      toast.error('Please enter a note');
      return;
    }
    
    setUpdating(true);
    try {
      await createFieldNote({
        ticket_id: id,
        ...noteForm,
      });
      toast.success('Note added');
      setNoteDialogOpen(false);
      setNoteForm({ note_text: '', photo_urls: [] });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add note');
    } finally {
      setUpdating(false);
    }
  };

  const handleGenerateInvoice = async () => {
    setUpdating(true);
    try {
      await createInvoice({ ticket_id: id });
      toast.success('Invoice generated successfully');
      navigate('/invoices');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to generate invoice');
    } finally {
      setUpdating(false);
    }
  };

  const handleApproveClosure = async () => {
    setUpdating(true);
    try {
      await approveTicketClosure(id);
      toast.success('Closure approved');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to approve');
    } finally {
      setUpdating(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      const res = await uploadFile(file);
      setNoteForm((prev) => ({
        ...prev,
        photo_urls: [...prev.photo_urls, res.data.url],
      }));
      toast.success('Photo uploaded');
    } catch (error) {
      toast.error('Failed to upload photo');
    }
  };

  // Canvas signature handling
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const saveSignature = async () => {
    const canvas = canvasRef.current;
    canvas.toBlob(async (blob) => {
      const file = new File([blob], 'signature.png', { type: 'image/png' });
      setSignatureFile(file);
      setSignatureDialogOpen(false);
      toast.success('Signature captured');
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!ticket) return null;

  const getValidNextStatuses = () => {
    const transitions = {
      'Draft': ['Submitted'],
      'Submitted': ['Dispatched'],
      'Dispatched': ['En Route'],
      'En Route': ['On Site'],
      'On Site': ['Work in Progress'],
      'Work in Progress': ['Pending Parts', 'Completed'],
      'Pending Parts': ['Work in Progress'],
      'Completed': ['Invoiced'],
      'Invoiced': ['Closed'],
    };
    return transitions[ticket.status] || [];
  };

  return (
    <div className="space-y-6" data-testid="ticket-detail-page">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/tickets')} data-testid="back-btn">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold font-['Manrope'] ticket-id">{ticket.ticket_number}</h1>
            <Badge className={`${getPriorityClass(ticket.priority)} border-0`}>{ticket.priority}</Badge>
            <Badge variant="outline" className={`${getStatusClass(ticket.status)} status-label`}>
              {ticket.status}
            </Badge>
            {ticket.sla_breached && (
              <Badge variant="destructive" className="animate-pulse">
                <AlertTriangle className="h-3 w-3 mr-1" /> SLA BREACHED
              </Badge>
            )}
            {ticket.self_assigned && (
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                Self-Assigned
              </Badge>
            )}
          </div>
          <p className="text-slate-500 mt-1">{ticket.service_type}</p>
        </div>
      </div>

      {/* Action Buttons */}
      {hasRole('org_admin', 'dispatcher', 'super_admin') && (
        <div className="flex flex-wrap gap-3">
          {/* Assign Technician */}
          <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="assign-btn">
                <User className="h-4 w-4 mr-2" />
                {ticket.assigned_technician_name ? 'Reassign' : 'Assign'} Technician
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Assign Technician</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <Select value={selectedTechnician} onValueChange={setSelectedTechnician}>
                  <SelectTrigger data-testid="assign-technician-select">
                    <SelectValue placeholder="Select technician" />
                  </SelectTrigger>
                  <SelectContent>
                    {technicians.map((tech) => (
                      <SelectItem key={tech.id} value={tech.id}>
                        {tech.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={handleAssign} disabled={updating} className="w-full btn-primary">
                  {updating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Assign
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Update Status */}
          {getValidNextStatuses().length > 0 && (
            <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" data-testid="update-status-btn">
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Update Status
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Update Status</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                    <SelectTrigger data-testid="status-select">
                      <SelectValue placeholder="Select new status" />
                    </SelectTrigger>
                    <SelectContent>
                      {getValidNextStatuses().map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={handleStatusUpdate} disabled={updating} className="w-full btn-primary">
                    {updating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Update
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}

          {/* Generate Invoice */}
          {ticket.status === 'Completed' && (
            <Button onClick={handleGenerateInvoice} disabled={updating} className="btn-brand" data-testid="generate-invoice-btn">
              <FileText className="h-4 w-4 mr-2" />
              Generate Invoice
            </Button>
          )}

          {/* Approve Self-Assigned Closure */}
          {ticket.requires_admin_approval && hasRole('org_admin') && (
            <Button onClick={handleApproveClosure} disabled={updating} className="btn-brand" data-testid="approve-closure-btn">
              <CheckCircle className="h-4 w-4 mr-2" />
              Approve Closure
            </Button>
          )}
        </div>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Details */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="card-admin">
            <CardHeader>
              <CardTitle className="font-['Manrope']">Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-700 whitespace-pre-wrap">{ticket.description}</p>
            </CardContent>
          </Card>

          {/* Tabs for Time Entries, Notes, Parts */}
          <Card className="card-admin">
            <Tabs defaultValue="time">
              <CardHeader>
                <TabsList>
                  <TabsTrigger value="time">Time Entries</TabsTrigger>
                  <TabsTrigger value="notes">Field Notes</TabsTrigger>
                  <TabsTrigger value="parts">Parts</TabsTrigger>
                </TabsList>
              </CardHeader>
              <CardContent>
                <TabsContent value="time" className="mt-0">
                  <div className="space-y-4">
                    {hasRole('technician') && (
                      <Dialog open={timeDialogOpen} onOpenChange={setTimeDialogOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" data-testid="add-time-btn">
                            <Plus className="h-4 w-4 mr-2" /> Log Time
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Log Time Entry</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label>Start Time</Label>
                                <Input
                                  type="datetime-local"
                                  value={timeEntry.start_time}
                                  onChange={(e) => setTimeEntry((p) => ({ ...p, start_time: e.target.value }))}
                                  data-testid="time-start-input"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>End Time</Label>
                                <Input
                                  type="datetime-local"
                                  value={timeEntry.end_time}
                                  onChange={(e) => setTimeEntry((p) => ({ ...p, end_time: e.target.value }))}
                                  data-testid="time-end-input"
                                />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label>Activity Type</Label>
                              <Select
                                value={timeEntry.activity_type}
                                onValueChange={(v) => setTimeEntry((p) => ({ ...p, activity_type: v }))}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {ACTIVITY_TYPES.map((t) => (
                                    <SelectItem key={t.value} value={t.value}>
                                      {t.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>Notes</Label>
                              <Textarea
                                value={timeEntry.notes}
                                onChange={(e) => setTimeEntry((p) => ({ ...p, notes: e.target.value }))}
                                placeholder="Optional notes..."
                              />
                            </div>
                            <Button onClick={handleTimeEntrySubmit} disabled={updating} className="w-full btn-primary">
                              {updating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                              Log Time
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    )}
                    
                    {timeEntries.length === 0 ? (
                      <p className="text-slate-500 text-center py-4">No time entries yet</p>
                    ) : (
                      <div className="space-y-2">
                        {timeEntries.map((entry) => (
                          <div key={entry.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                            <div>
                              <div className="font-medium">{entry.activity_type}</div>
                              <div className="text-sm text-slate-500">{entry.notes || 'No notes'}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-medium">{formatDuration(entry.duration_hours)}</div>
                              <div className="text-sm text-slate-500">{formatDateTimeIndian(entry.start_time)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="notes" className="mt-0">
                  <div className="space-y-4">
                    {hasRole('technician') && (
                      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" data-testid="add-note-btn">
                            <Plus className="h-4 w-4 mr-2" /> Add Note
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add Field Note</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            <div className="space-y-2">
                              <Label>Note</Label>
                              <Textarea
                                value={noteForm.note_text}
                                onChange={(e) => setNoteForm((p) => ({ ...p, note_text: e.target.value }))}
                                placeholder="Enter your note..."
                                rows={4}
                                data-testid="note-text-input"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Photos (max 5)</Label>
                              <Input type="file" accept="image/*" onChange={handlePhotoUpload} data-testid="note-photo-input" />
                              {noteForm.photo_urls.length > 0 && (
                                <div className="flex gap-2 mt-2">
                                  {noteForm.photo_urls.map((url, i) => (
                                    <img key={i} src={`${process.env.REACT_APP_BACKEND_URL}${url}`} alt="" className="w-16 h-16 object-cover rounded" />
                                  ))}
                                </div>
                              )}
                            </div>
                            <Button onClick={handleNoteSubmit} disabled={updating} className="w-full btn-primary">
                              {updating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                              Add Note
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    )}
                    
                    {fieldNotes.length === 0 ? (
                      <p className="text-slate-500 text-center py-4">No field notes yet</p>
                    ) : (
                      <div className="space-y-3">
                        {fieldNotes.map((note) => (
                          <div key={note.id} className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-slate-700">{note.note_text}</p>
                            {note.photo_urls?.length > 0 && (
                              <div className="flex gap-2 mt-2">
                                {note.photo_urls.map((url, i) => (
                                  <img key={i} src={`${process.env.REACT_APP_BACKEND_URL}${url}`} alt="" className="w-20 h-20 object-cover rounded" />
                                ))}
                              </div>
                            )}
                            <div className="text-xs text-slate-500 mt-2">{formatDateTimeIndian(note.created_at)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="parts" className="mt-0">
                  {partsRequests.length === 0 ? (
                    <p className="text-slate-500 text-center py-4">No parts requested</p>
                  ) : (
                    <div className="space-y-2">
                      {partsRequests.map((req) => (
                        <div key={req.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                          <div>
                            <div className="font-medium">{req.part_name}</div>
                            <div className="text-sm text-slate-500">Qty: {req.quantity}</div>
                          </div>
                          <Badge variant={req.status === 'consumed' ? 'default' : 'secondary'}>
                            {req.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>
        </div>

        {/* Right Column - Summary */}
        <div className="space-y-6">
          <Card className="card-admin">
            <CardHeader>
              <CardTitle className="font-['Manrope']">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-slate-400" />
                <div>
                  <div className="text-sm text-slate-500">Client</div>
                  <div className="font-medium">{ticket.client_name}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-slate-400" />
                <div>
                  <div className="text-sm text-slate-500">Technician</div>
                  <div className="font-medium">{ticket.assigned_technician_name || 'Unassigned'}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-slate-400" />
                <div>
                  <div className="text-sm text-slate-500">Scheduled</div>
                  <div className="font-medium">{formatDateTimeIndian(ticket.scheduled_date)}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-slate-400" />
                <div>
                  <div className="text-sm text-slate-500">Est. Duration</div>
                  <div className="font-medium">{formatDuration(ticket.estimated_duration)}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-admin">
            <CardHeader>
              <CardTitle className="font-['Manrope']">Costs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Travel Time</span>
                <span className="font-medium">{formatDuration(ticket.total_travel_time)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">On-Site Time</span>
                <span className="font-medium">{formatDuration(ticket.total_onsite_time)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Billable Hours</span>
                <span className="font-medium">{formatDuration(ticket.billable_hours)}</span>
              </div>
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Labor Cost</span>
                  <span className="font-medium currency">{formatIndianCurrency(ticket.labor_cost)}</span>
                </div>
                <div className="flex justify-between mt-1">
                  <span className="text-slate-500">Parts Cost</span>
                  <span className="font-medium currency">{formatIndianCurrency(ticket.parts_cost)}</span>
                </div>
                <div className="flex justify-between mt-2 text-lg">
                  <span className="font-semibold">Total</span>
                  <span className="font-bold currency">{formatIndianCurrency(ticket.total_cost)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Signature */}
          {ticket.signature_url && (
            <Card className="card-admin">
              <CardHeader>
                <CardTitle className="font-['Manrope']">Customer Signature</CardTitle>
              </CardHeader>
              <CardContent>
                <img
                  src={`${process.env.REACT_APP_BACKEND_URL}${ticket.signature_url}`}
                  alt="Customer Signature"
                  className="w-full border rounded-lg bg-white"
                />
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Signature Dialog */}
      <Dialog open={signatureDialogOpen} onOpenChange={setSignatureDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Capture Customer Signature</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="border rounded-lg overflow-hidden">
              <canvas
                ref={canvasRef}
                width={400}
                height={200}
                className="w-full bg-white cursor-crosshair"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={clearSignature} className="flex-1">
                Clear
              </Button>
              <Button onClick={saveSignature} className="flex-1 btn-primary">
                Save Signature
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TicketDetailPage;
