'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Plus, Search, Package, AlertTriangle, Loader2 } from 'lucide-react'
import type { Part } from '@/lib/types'
import { canManageTickets } from '@/lib/types'

export default function InventoryPage() {
  const { currentOrg, currentMembership } = useAuth()
  const [parts, setParts] = useState<Part[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const supabase = createClient()

  // Form state
  const [sku, setSku] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [unitCost, setUnitCost] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [quantity, setQuantity] = useState('')
  const [reorderPoint, setReorderPoint] = useState('5')
  const [location, setLocation] = useState('')

  const canManage = canManageTickets(currentMembership?.role)

  useEffect(() => {
    if (!currentOrg) return

    const fetchParts = async () => {
      setIsLoading(true)

      let query = supabase
        .from('parts')
        .select('*')
        .eq('org_id', currentOrg.id)
        .order('name')

      if (searchQuery) {
        query = query.or(`name.ilike.%${searchQuery}%,sku.ilike.%${searchQuery}%,category.ilike.%${searchQuery}%`)
      }

      const { data } = await query
      setParts(data || [])
      setIsLoading(false)
    }

    fetchParts()
  }, [currentOrg, supabase, searchQuery])

  const resetForm = () => {
    setSku('')
    setName('')
    setDescription('')
    setCategory('')
    setUnitCost('')
    setUnitPrice('')
    setQuantity('')
    setReorderPoint('5')
    setLocation('')
  }

  const handleCreatePart = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentOrg) return
    setIsSaving(true)

    const { data, error } = await supabase
      .from('parts')
      .insert({
        org_id: currentOrg.id,
        sku,
        name,
        description: description || null,
        category: category || null,
        unit_cost: parseFloat(unitCost) || 0,
        unit_price: parseFloat(unitPrice) || 0,
        quantity_on_hand: parseInt(quantity) || 0,
        reorder_point: parseInt(reorderPoint) || 5,
        reorder_quantity: 10,
        location: location || null,
        is_active: true,
      })
      .select()
      .single()

    if (!error && data) {
      setParts([...parts, data].sort((a, b) => a.name.localeCompare(b.name)))
      resetForm()
      setIsDialogOpen(false)
    }
    setIsSaving(false)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const lowStockParts = parts.filter(p => p.quantity_on_hand <= p.reorder_point)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Parts Inventory</h1>
          <p className="text-muted-foreground">Manage parts and supplies</p>
        </div>
        {canManage && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Part
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add New Part</DialogTitle>
                <DialogDescription>Add a part to your inventory</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreatePart}>
                <div className="space-y-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="sku">SKU *</Label>
                      <Input
                        id="sku"
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder="PART-001"
                        required
                        disabled={isSaving}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="category">Category</Label>
                      <Input
                        id="category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="Filters, Motors, etc."
                        disabled={isSaving}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Part name"
                      required
                      disabled={isSaving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Part description"
                      disabled={isSaving}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="cost">Unit Cost *</Label>
                      <Input
                        id="cost"
                        type="number"
                        step="0.01"
                        min="0"
                        value={unitCost}
                        onChange={(e) => setUnitCost(e.target.value)}
                        placeholder="0.00"
                        required
                        disabled={isSaving}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="price">Unit Price *</Label>
                      <Input
                        id="price"
                        type="number"
                        step="0.01"
                        min="0"
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                        placeholder="0.00"
                        required
                        disabled={isSaving}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="quantity">Quantity</Label>
                      <Input
                        id="quantity"
                        type="number"
                        min="0"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="0"
                        disabled={isSaving}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reorder">Reorder Point</Label>
                      <Input
                        id="reorder"
                        type="number"
                        min="0"
                        value={reorderPoint}
                        onChange={(e) => setReorderPoint(e.target.value)}
                        placeholder="5"
                        disabled={isSaving}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="location">Storage Location</Label>
                    <Input
                      id="location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Warehouse A, Shelf 3"
                      disabled={isSaving}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isSaving}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      'Add Part'
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Low Stock Alert */}
      {lowStockParts.length > 0 && (
        <Card className="border-warning bg-warning/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-warning-foreground">
              <AlertTriangle className="h-5 w-5" />
              Low Stock Alert
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {lowStockParts.map((part) => (
                <Badge key={part.id} variant="outline" className="border-warning text-warning-foreground">
                  {part.name} ({part.quantity_on_hand} left)
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search parts by name, SKU, or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Parts Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isLoading ? 'Loading...' : `${parts.length} Part${parts.length !== 1 ? 's' : ''}`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : parts.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <p className="mt-4 text-muted-foreground">No parts in inventory</p>
              {canManage && (
                <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                  Add your first part
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">In Stock</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parts.map((part) => (
                    <TableRow key={part.id}>
                      <TableCell className="font-mono text-sm">{part.sku}</TableCell>
                      <TableCell className="font-medium">{part.name}</TableCell>
                      <TableCell>
                        {part.category || <span className="text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(part.unit_cost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(part.unit_price)}</TableCell>
                      <TableCell className="text-right">
                        <span className={part.quantity_on_hand <= part.reorder_point ? 'text-destructive font-medium' : ''}>
                          {part.quantity_on_hand}
                        </span>
                      </TableCell>
                      <TableCell>
                        {part.location || <span className="text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell>
                        {part.quantity_on_hand <= part.reorder_point ? (
                          <Badge variant="destructive">Low Stock</Badge>
                        ) : part.is_active ? (
                          <Badge variant="default">In Stock</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
