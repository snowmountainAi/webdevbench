import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getInvoices, getInvoicePDF } from '../services/api';
import { formatIndianCurrency, formatDateIndian } from '../utils/helpers';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Download, FileText, Search } from 'lucide-react';
import { Input } from '../components/ui/input';

const InvoicesPage = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    fetchInvoices();
  }, [statusFilter]);

  const fetchInvoices = async () => {
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const response = await getInvoices(params);
      setInvoices(response.data);
    } catch (error) {
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async (invoiceId, invoiceNumber) => {
    setDownloading(invoiceId);
    try {
      const response = await getInvoicePDF(invoiceId);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${invoiceNumber}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success('Invoice downloaded');
    } catch (error) {
      toast.error('Failed to download invoice');
    } finally {
      setDownloading('');
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      draft: 'bg-slate-100 text-slate-700 border-slate-200',
      sent: 'bg-blue-50 text-blue-700 border-blue-200',
      paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
    return colors[status] || colors.draft;
  };

  const filteredInvoices = invoices.filter(
    (inv) =>
      inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.client_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="invoices-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-['Manrope'] text-slate-900">Invoices</h1>
          <p className="text-slate-500 mt-1">Manage and download invoices</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search invoices..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="invoice-search-input"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36" data-testid="invoice-status-filter">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Invoices Table */}
      <Card className="card-admin">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead>GST</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInvoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                    No invoices found
                  </TableCell>
                </TableRow>
              ) : (
                filteredInvoices.map((invoice) => (
                  <TableRow key={invoice.id} data-testid={`invoice-row-${invoice.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                          <FileText className="h-5 w-5 text-slate-600" />
                        </div>
                        <span className="font-mono font-medium">{invoice.invoice_number}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{invoice.client_name}</TableCell>
                    <TableCell className="currency">{formatIndianCurrency(invoice.subtotal)}</TableCell>
                    <TableCell className="currency text-blue-600">
                      {formatIndianCurrency(invoice.cgst + invoice.sgst)}
                    </TableCell>
                    <TableCell className="font-bold currency">{formatIndianCurrency(invoice.total)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`${getStatusColor(invoice.status)} status-label`}>
                        {invoice.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-500">{formatDateIndian(invoice.created_at)}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDownloadPDF(invoice.id, invoice.invoice_number)}
                        disabled={downloading === invoice.id}
                        data-testid={`download-invoice-${invoice.id}`}
                      >
                        {downloading === invoice.id ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-amber-500"></div>
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="card-metric">
          <CardContent className="pt-6">
            <div className="text-sm text-slate-500">Total Invoices</div>
            <div className="text-3xl font-bold font-['Manrope'] mt-1">{invoices.length}</div>
          </CardContent>
        </Card>
        <Card className="card-metric">
          <CardContent className="pt-6">
            <div className="text-sm text-slate-500">Total Revenue</div>
            <div className="text-3xl font-bold font-['Manrope'] mt-1 currency">
              {formatIndianCurrency(invoices.reduce((sum, inv) => sum + inv.total, 0))}
            </div>
          </CardContent>
        </Card>
        <Card className="card-metric">
          <CardContent className="pt-6">
            <div className="text-sm text-slate-500">Total GST Collected</div>
            <div className="text-3xl font-bold font-['Manrope'] mt-1 text-blue-600 currency">
              {formatIndianCurrency(invoices.reduce((sum, inv) => sum + inv.cgst + inv.sgst, 0))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default InvoicesPage;
