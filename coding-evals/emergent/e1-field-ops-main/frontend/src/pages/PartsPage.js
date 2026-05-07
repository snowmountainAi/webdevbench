import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getParts, createPart, updatePart, getPartsRequests, approvePartsRequest } from '../services/api';
import { formatIndianCurrency, formatDateIndian } from '../utils/helpers';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Plus, Loader2, Search, Package, AlertTriangle, Check } from 'lucide-react';

const PartsPage = () => {
  const [parts, setParts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    unit_cost: '',
    quantity: '',
    reorder_threshold: 10,
  });

  useEffect(() => {
    fetchData();
  }, [showLowStock]);

  const fetchData = async () => {
    try {
      const [partsRes, requestsRes] = await Promise.all([
        getParts({ low_stock: showLowStock || undefined }),
        getPartsRequests({ status: 'pending' }),
      ]);
      setParts(partsRes.data);
      setRequests(requestsRes.data);
    } catch (error) {
      toast.error('Failed to load parts');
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
    setCreating(true);
    try {
      await createPart({
        ...formData,
        unit_cost: parseFloat(formData.unit_cost),
        quantity: parseInt(formData.quantity),
        reorder_threshold: parseInt(formData.reorder_threshold),
      });
      toast.success('Part added successfully!');
      setDialogOpen(false);
      setFormData({ name: '', sku: '', unit_cost: '', quantity: '', reorder_threshold: 10 });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add part');
    } finally {
      setCreating(false);
    }
  };

  const handleApproveRequest = async (requestId) => {
    try {
      await approvePartsRequest(requestId);
      toast.success('Parts request approved');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to approve request');
    }
  };

  const filteredParts = parts.filter(
    (part) =>
      part.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      part.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="parts-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Parts Inventory</h1>
          <p className="text-slate-500 mt-1">Manage parts catalog and stock levels</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="btn-brand" data-testid="add-part-btn">
              <Plus className="h-5 w-5 mr-2" />
              Add Part
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-['Manrope']">Add New Part</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="name">Part Name</Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Compressor Unit"
                  required
                  data-testid="part-name-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sku">SKU</Label>
                <Input
                  id="sku"
                  name="sku"
                  value={formData.sku}
                  onChange={handleChange}
                  placeholder="CMP-001"
                  required
                  className="uppercase"
                  data-testid="part-sku-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="unit_cost">Unit Cost (₹)</Label>
                  <Input
                    id="unit_cost"
                    name="unit_cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.unit_cost}
                    onChange={handleChange}
                    required
                    data-testid="part-cost-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    name="quantity"
                    type="number"
                    min="0"
                    value={formData.quantity}
                    onChange={handleChange}
                    required
                    data-testid="part-quantity-input"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="reorder_threshold">Reorder Threshold</Label>
                <Input
                  id="reorder_threshold"
                  name="reorder_threshold"
                  type="number"
                  min="0"
                  value={formData.reorder_threshold}
                  onChange={handleChange}
                  data-testid="part-threshold-input"
                />
              </div>
              <Button type="submit" className="w-full btn-primary" disabled={creating} data-testid="part-submit-btn">
                {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Add Part
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="inventory">
        <TabsList>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="requests">
            Pending Requests
            {requests.length > 0 && (
              <Badge variant="destructive" className="ml-2">{requests.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="mt-6">
          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search parts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="part-search-input"
              />
            </div>
            <Button
              variant={showLowStock ? 'destructive' : 'outline'}
              onClick={() => setShowLowStock(!showLowStock)}
              data-testid="low-stock-filter"
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Low Stock Only
            </Button>
          </div>

          {/* Parts Table */}
          <Card className="card-admin">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Part</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Unit Cost</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Threshold</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                        No parts found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredParts.map((part) => (
                      <TableRow key={part.id} data-testid={`part-row-${part.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                              <Package className="h-5 w-5 text-slate-600" />
                            </div>
                            <div className="font-medium">{part.name}</div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{part.sku}</TableCell>
                        <TableCell className="currency">{formatIndianCurrency(part.unit_cost)}</TableCell>
                        <TableCell className="font-medium">{part.quantity}</TableCell>
                        <TableCell className="text-slate-500">{part.reorder_threshold}</TableCell>
                        <TableCell>
                          {part.quantity <= part.reorder_threshold ? (
                            <Badge variant="destructive">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Low Stock
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="requests" className="mt-6">
          <Card className="card-admin">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Part</TableHead>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                        No pending requests
                      </TableCell>
                    </TableRow>
                  ) : (
                    requests.map((req) => (
                      <TableRow key={req.id} data-testid={`request-row-${req.id}`}>
                        <TableCell className="font-medium">{req.part_name}</TableCell>
                        <TableCell className="font-mono text-sm">{req.ticket_id.slice(0, 8)}...</TableCell>
                        <TableCell>{req.quantity}</TableCell>
                        <TableCell className="text-slate-500">{formatDateIndian(req.created_at)}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            onClick={() => handleApproveRequest(req.id)}
                            className="btn-brand"
                            data-testid={`approve-request-${req.id}`}
                          >
                            <Check className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default PartsPage;
