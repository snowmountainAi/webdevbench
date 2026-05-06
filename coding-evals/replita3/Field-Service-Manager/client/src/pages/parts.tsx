import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
} from "lucide-react";
import { type Part } from "@shared/schema";

function formatINR(amount: number): string {
  if (amount === 0) return "\u20B90";
  const parts = amount.toFixed(2).split(".");
  let intPart = parts[0];
  const lastThree = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  const formatted = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + (rest ? "," : "") + lastThree;
  return `\u20B9${formatted}`;
}

export default function PartsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { data: parts, isLoading } = useQuery<Part[]>({
    queryKey: ["/api/parts"],
  });

  const filtered = parts?.filter((p) =>
    !search ||
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-parts-title">Parts Inventory</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your parts catalog and stock levels</p>
        </div>
        {user?.role === "org_admin" && (
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-part">
                <Plus className="w-4 h-4 mr-2" />
                Add Part
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Part</DialogTitle>
              </DialogHeader>
              <CreatePartForm onSuccess={() => setShowCreate(false)} />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search parts by name or SKU..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="input-search-parts"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-md" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-40" />
            <h3 className="font-medium">No parts found</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {search ? "Try adjusting your search" : "Add parts to your inventory catalog"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Part Name</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Unit Cost</TableHead>
                  <TableHead className="text-right">In Stock</TableHead>
                  <TableHead className="text-right">Reorder At</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((part) => {
                  const isLow = part.quantityInStock <= part.reorderThreshold;
                  return (
                    <TableRow key={part.id} data-testid={`row-part-${part.id}`}>
                      <TableCell className="font-medium">{part.name}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{part.sku}</TableCell>
                      <TableCell className="text-right">{formatINR(parseFloat(part.unitCost))}</TableCell>
                      <TableCell className={`text-right font-medium ${isLow ? "text-destructive" : ""}`}>
                        {part.quantityInStock}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">{part.reorderThreshold}</TableCell>
                      <TableCell>
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive bg-destructive/10 px-2 py-0.5 rounded-sm">
                            <AlertTriangle className="w-3 h-3" /> Low Stock
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-chart-3 bg-chart-3/10 px-2 py-0.5 rounded-sm">
                            In Stock
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function CreatePartForm({ onSuccess }: { onSuccess: () => void }) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    unitCost: "",
    quantityInStock: "",
    reorderThreshold: "5",
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/parts", {
        ...data,
        quantityInStock: parseInt(data.quantityInStock) || 0,
        reorderThreshold: parseInt(data.reorderThreshold) || 5,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/parts"] });
      toast({ title: "Part added successfully" });
      onSuccess();
    },
    onError: (err: Error) => {
      toast({ title: "Failed to add part", description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.sku || !formData.unitCost) {
      toast({ title: "Please fill in required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Part Name *</Label>
        <Input
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="e.g. Compressor - 1.5 Ton"
          data-testid="input-part-name"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>SKU *</Label>
          <Input
            value={formData.sku}
            onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
            placeholder="e.g. COMP-15T"
            data-testid="input-part-sku"
          />
        </div>
        <div className="space-y-2">
          <Label>Unit Cost (INR) *</Label>
          <Input
            type="number"
            step="0.01"
            value={formData.unitCost}
            onChange={(e) => setFormData({ ...formData, unitCost: e.target.value })}
            placeholder="e.g. 8500"
            data-testid="input-part-cost"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Initial Stock</Label>
          <Input
            type="number"
            value={formData.quantityInStock}
            onChange={(e) => setFormData({ ...formData, quantityInStock: e.target.value })}
            placeholder="0"
            data-testid="input-part-stock"
          />
        </div>
        <div className="space-y-2">
          <Label>Reorder Threshold</Label>
          <Input
            type="number"
            value={formData.reorderThreshold}
            onChange={(e) => setFormData({ ...formData, reorderThreshold: e.target.value })}
            placeholder="5"
            data-testid="input-part-threshold"
          />
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="button-submit-part">
        {createMutation.isPending ? "Adding..." : "Add Part"}
      </Button>
    </form>
  );
}
