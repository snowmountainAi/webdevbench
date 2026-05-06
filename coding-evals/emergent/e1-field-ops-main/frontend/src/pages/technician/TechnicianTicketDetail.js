import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  getTicket,
  updateTicketStatus,
  createTimeEntry,
  getTimeEntries,
  createFieldNote,
  getFieldNotes,
  createPartsRequest,
  getParts,
  uploadFile,
} from '../../services/api';
import {
  ACTIVITY_TYPES,
  formatDateTimeIndian,
  formatDuration,
  getPriorityClass,
  getStatusClass,
} from '../../utils/helpers';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Textarea } from '../../components/ui/textarea';
import { Badge } from '../../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Phone,
  FileText,
  Camera,
  Package,
  Plus,
  Loader2,
  CheckCircle,
  Pencil,
  Play,
  Pause,
  Square,
} from 'lucide-react';

const TechnicianTicketDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState(null);
  const [timeEntries, setTimeEntries] = useState([]);
  const [fieldNotes, setFieldNotes] = useState([]);
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  
  // Dialog states
  const [timeDialogOpen, setTimeDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [partsDialogOpen, setPartsDialogOpen] = useState(false);
  const [signatureDialogOpen, setSignatureDialogOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  
  // Form states
  const [timeEntry, setTimeEntry] = useState({
    start_time: '',
    end_time: '',
    activity_type: 'Repair',
    notes: '',
  });
  const [noteForm, setNoteForm] = useState({ note_text: '', photo_urls: [] });
  const [partsForm, setPartsForm] = useState({ part_id: '', quantity: 1 });
  const [selectedStatus, setSelectedStatus] = useState('');
  const [signatureFile, setSignatureFile] = useState(null);
  
  // Timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerStart, setTimerStart] = useState(null);
  const [timerActivity, setTimerActivity] = useState('Repair');
  
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [ticketRes, timeRes, notesRes, partsRes] = await Promise.all([
        getTicket(id),
        getTimeEntries({ ticket_id: id }),
        getFieldNotes(id),
        getParts(),
      ]);
      setTicket(ticketRes.data);
      setTimeEntries(timeRes.data);
      setFieldNotes(notesRes.data);
      setParts(partsRes.data);
    } catch (error) {
      toast.error('Failed to load ticket');
      navigate('/technician');
    } finally {
      setLoading(false);
    }
  };

  const handleStartTimer = () => {
    setTimerStart(new Date());
    setTimerRunning(true);
    toast.success(`Timer started for ${timerActivity}`);
  };

  const handleStopTimer = async () => {
    if (!timerStart) return;
    
    const endTime = new Date();
    setUpdating(true);
    try {
      await createTimeEntry({
        ticket_id: id,
        start_time: timerStart.toISOString(),
        end_time: endTime.toISOString(),
        activity_type: timerActivity,
        notes: '',
      });
      toast.success('Time logged successfully');
      setTimerRunning(false);
      setTimerStart(null);
      fetchData();
    } catch (error) {
      toast.error('Failed to log time');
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

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (noteForm.photo_urls.length >= 5) {
      toast.error('Maximum 5 photos');
      return;
    }
    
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

  const handlePartsRequest = async () => {
    if (!partsForm.part_id || partsForm.quantity < 1) {
      toast.error('Please select a part and quantity');
      return;
    }
    
    setUpdating(true);
    try {
      await createPartsRequest({
        ticket_id: id,
        part_id: partsForm.part_id,
        quantity: parseInt(partsForm.quantity),
      });
      toast.success('Parts requested');
      setPartsDialogOpen(false);
      setPartsForm({ part_id: '', quantity: 1 });
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to request parts');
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
      toast.error('Customer signature required');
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
      toast.success('Status updated');
      setStatusDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  // Canvas signature handling
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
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

  const getValidNextStatuses = () => {
    if (!ticket) return [];
    const transitions = {
      'Dispatched': ['En Route'],
      'En Route': ['On Site'],
      'On Site': ['Work in Progress'],
      'Work in Progress': ['Pending Parts', 'Completed'],
      'Pending Parts': ['Work in Progress'],
    };
    return transitions[ticket.status] || [];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!ticket) return null;

  return (
    <div className="space-y-4 pb-8" data-testid="tech-ticket-detail">
      {/* Header */}
      <div className="pt-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/technician')} data-testid="back-btn">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold">{ticket.ticket_number}</span>
            <Badge className={`${getPriorityClass(ticket.priority)} border-0`}>{ticket.priority}</Badge>
          </div>
          <Badge variant="outline" className={`${getStatusClass(ticket.status)} status-label mt-1`}>
            {ticket.status}
          </Badge>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        {/* Timer */}
        <Card className="card-admin">
          <CardContent className="p-3">
            {!timerRunning ? (
              <div className="space-y-2">
                <Select value={timerActivity} onValueChange={setTimerActivity}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACTIVITY_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={handleStartTimer} className="w-full btn-brand h-9" data-testid="start-timer-btn">
                  <Play className="h-4 w-4 mr-1" /> Start
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-center">
                  <div className="text-xs text-slate-500">{timerActivity}</div>
                  <div className="text-lg font-bold text-amber-600">Running...</div>
                </div>
                <Button onClick={handleStopTimer} disabled={updating} variant="destructive" className="w-full h-9" data-testid="stop-timer-btn">
                  <Square className="h-4 w-4 mr-1" /> Stop
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Update */}
        {getValidNextStatuses().length > 0 && (
          <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
            <DialogTrigger asChild>
              <Card className="card-admin cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="p-3 flex flex-col items-center justify-center h-full">
                  <CheckCircle className="h-8 w-8 text-emerald-500 mb-1" />
                  <span className="text-sm font-medium">Update Status</span>
                </CardContent>
              </Card>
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
                      <SelectItem key={status} value={status}>{status}</SelectItem>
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
      </div>

      {/* Client Info */}
      <Card className="card-admin">
        <CardContent className="p-4">
          <h3 className="font-semibold mb-2">{ticket.client_name}</h3>
          {ticket.client_address && (
            <div className="flex items-start gap-2 text-sm text-slate-600">
              <MapPin className="h-4 w-4 mt-0.5 text-slate-400" />
              <span>{ticket.client_address}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Service Details */}
      <Card className="card-admin">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Service Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-medium text-lg mb-2">{ticket.service_type}</div>
          <p className="text-sm text-slate-600">{ticket.description}</p>
          <div className="flex items-center gap-4 mt-3 text-sm text-slate-500">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {formatDuration(ticket.estimated_duration)} est.
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-3">
        <Dialog open={timeDialogOpen} onOpenChange={setTimeDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex-col h-auto py-3" data-testid="log-time-btn">
              <Clock className="h-5 w-5 mb-1" />
              <span className="text-xs">Log Time</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Log Time Entry</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input
                  type="datetime-local"
                  value={timeEntry.start_time}
                  onChange={(e) => setTimeEntry((p) => ({ ...p, start_time: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input
                  type="datetime-local"
                  value={timeEntry.end_time}
                  onChange={(e) => setTimeEntry((p) => ({ ...p, end_time: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Activity</Label>
                <Select value={timeEntry.activity_type} onValueChange={(v) => setTimeEntry((p) => ({ ...p, activity_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACTIVITY_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleTimeEntrySubmit} disabled={updating} className="w-full btn-primary">
                {updating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Save
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex-col h-auto py-3" data-testid="add-note-btn">
              <FileText className="h-5 w-5 mb-1" />
              <span className="text-xs">Add Note</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Field Note</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <Textarea
                value={noteForm.note_text}
                onChange={(e) => setNoteForm((p) => ({ ...p, note_text: e.target.value }))}
                placeholder="Enter note..."
                rows={4}
              />
              <div>
                <Input type="file" accept="image/*" onChange={handlePhotoUpload} />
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
                Save
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={partsDialogOpen} onOpenChange={setPartsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex-col h-auto py-3" data-testid="request-parts-btn">
              <Package className="h-5 w-5 mb-1" />
              <span className="text-xs">Parts</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request Parts</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <Select value={partsForm.part_id} onValueChange={(v) => setPartsForm((p) => ({ ...p, part_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select part" /></SelectTrigger>
                <SelectContent>
                  {parts.map((part) => (
                    <SelectItem key={part.id} value={part.id}>{part.name} ({part.sku})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                min="1"
                value={partsForm.quantity}
                onChange={(e) => setPartsForm((p) => ({ ...p, quantity: e.target.value }))}
                placeholder="Quantity"
              />
              <Button onClick={handlePartsRequest} disabled={updating} className="w-full btn-primary">
                {updating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Request
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Signature Capture */}
      {ticket.status === 'Work in Progress' && !ticket.signature_url && (
        <Dialog open={signatureDialogOpen} onOpenChange={setSignatureDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full btn-brand" data-testid="capture-signature-btn">
              <Pencil className="h-4 w-4 mr-2" />
              Capture Customer Signature
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Customer Signature</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="border rounded-lg overflow-hidden touch-none">
                <canvas
                  ref={canvasRef}
                  width={300}
                  height={150}
                  className="w-full bg-white"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={clearSignature} className="flex-1">Clear</Button>
                <Button onClick={saveSignature} className="flex-1 btn-primary">Save</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Time Entries */}
      <Card className="card-admin">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Time Logged</CardTitle>
        </CardHeader>
        <CardContent>
          {timeEntries.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-2">No time logged yet</p>
          ) : (
            <div className="space-y-2">
              {timeEntries.slice(0, 3).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between p-2 bg-slate-50 rounded">
                  <div>
                    <div className="font-medium text-sm">{entry.activity_type}</div>
                    <div className="text-xs text-slate-500">{formatDateTimeIndian(entry.start_time)}</div>
                  </div>
                  <div className="font-bold text-amber-600">{formatDuration(entry.duration_hours)}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Field Notes */}
      <Card className="card-admin">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Field Notes</CardTitle>
        </CardHeader>
        <CardContent>
          {fieldNotes.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-2">No notes yet</p>
          ) : (
            <div className="space-y-2">
              {fieldNotes.slice(0, 3).map((note) => (
                <div key={note.id} className="p-2 bg-slate-50 rounded">
                  <p className="text-sm">{note.note_text}</p>
                  {note.photo_urls?.length > 0 && (
                    <div className="flex gap-1 mt-2">
                      {note.photo_urls.map((url, i) => (
                        <img key={i} src={`${process.env.REACT_APP_BACKEND_URL}${url}`} alt="" className="w-12 h-12 object-cover rounded" />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TechnicianTicketDetail;
