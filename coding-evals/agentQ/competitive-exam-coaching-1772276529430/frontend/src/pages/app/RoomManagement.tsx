// src/pages/app/RoomManagement.tsx
//
// Admin room management page with full CRUD operations.

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DoorOpen, Plus, Search, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Room {
  id: string;
  name: string;
  branchId: string;
  capacity: number;
  isActive: boolean;
  createdAt: string | null;
  branch?: {
    id: string;
    name: string;
  };
}

interface BranchRecord {
  id: string;
  name: string;
}

const STATUS_BADGE: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  inactive: "bg-gray-500/15 text-gray-500 border-gray-500/30",
};

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function RoomManagement() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");

  // Dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [editRoom, setEditRoom] = useState<Room | null>(null);
  const [deleteRoom, setDeleteRoom] = useState<Room | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formBranch, setFormBranch] = useState("none");
  const [formCapacity, setFormCapacity] = useState("");
  const [formSaving, setFormSaving] = useState(false);

  // ── Fetch rooms ──────────────────────────────────────────
  const fetchRooms = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api<{ data: Room[] }>("/api/rooms");
      setRooms(res?.data ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load rooms");
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Fetch branches ──────────────────────────────────────
  const fetchBranches = useCallback(async () => {
    try {
      const res = await api<{ data: BranchRecord[] }>("/api/branches");
      setBranches(res?.data ?? []);
    } catch {
      // silently fail
    }
  }, []);

  useEffect(() => {
    void fetchBranches();
  }, [fetchBranches]);

  useEffect(() => {
    void fetchRooms();
  }, [fetchRooms]);

  // ── Filtered rooms ──────────────────────────────────────
  const filtered = rooms.filter((r) => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase());
    const matchBranch = branchFilter === "all" || r.branchId === branchFilter;
    return matchSearch && matchBranch;
  });

  // ── Create room ──────────────────────────────────────────
  const handleCreate = async () => {
    if (!formName.trim()) {
      toast.error("Room name is required");
      return;
    }
    if (formBranch === "none") {
      toast.error("Branch is required");
      return;
    }
    try {
      setFormSaving(true);
      await api("/api/rooms", undefined, {
        method: "POST",
        body: JSON.stringify({
          name: formName.trim(),
          branch_id: formBranch,
          capacity: Number(formCapacity) || 30,
        }),
      });
      toast.success("Room created successfully");
      setCreateOpen(false);
      resetForm();
      void fetchRooms();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setFormSaving(false);
    }
  };

  // ── Edit room ──────────────────────────────────────────
  const handleEdit = async () => {
    if (!editRoom) return;
    if (!formName.trim()) {
      toast.error("Room name is required");
      return;
    }
    if (formBranch === "none") {
      toast.error("Branch is required");
      return;
    }
    try {
      setFormSaving(true);
      await api(`/api/rooms/${editRoom.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify({
          name: formName.trim(),
          branch_id: formBranch,
          capacity: Number(formCapacity) || 30,
        }),
      });
      toast.success("Room updated successfully");
      setEditRoom(null);
      resetForm();
      void fetchRooms();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update room");
    } finally {
      setFormSaving(false);
    }
  };

  // ── Delete room ──────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteRoom) return;
    try {
      setFormSaving(true);
      await api(`/api/rooms/${deleteRoom.id}`, undefined, { method: "DELETE" });
      toast.success("Room deleted");
      setDeleteRoom(null);
      void fetchRooms();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete room");
    } finally {
      setFormSaving(false);
    }
  };

  const resetForm = () => {
    setFormName("");
    setFormBranch("none");
    setFormCapacity("");
  };

  const openEdit = (r: Room) => {
    setFormName(r.name);
    setFormBranch(r.branchId ?? "none");
    setFormCapacity(String(r.capacity ?? ""));
    setEditRoom(r);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <DoorOpen className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Room Management</h1>
          </div>
          <p className="text-muted-foreground text-sm ml-12">Manage classroom rooms and capacity</p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setCreateOpen(true);
          }}
          className="rounded-xl shadow-md shadow-primary/20"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Add Room
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rooms..."
            className="pl-9 rounded-xl"
          />
        </div>
        {branches.length > 0 && (
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-[160px] rounded-xl">
              <SelectValue placeholder="All Branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden"
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Name</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead className="hidden sm:table-cell">Capacity</TableHead>
              <TableHead className="hidden md:table-cell">Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={`skel-${i}`}>
                    <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell className="hidden sm:table-cell"><Skeleton className="h-5 w-12" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))
              : filtered.length === 0
                ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                      {search || branchFilter !== "all" ? "No rooms match your filters" : "No rooms found. Add your first room!"}
                    </TableCell>
                  </TableRow>
                )
                : filtered.map((r) => {
                  const statusLabel = r.isActive === false ? "inactive" : "active";
                  return (
                  <TableRow key={r.id} className="group">
                    <TableCell className="font-medium text-sm">{r.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.branch?.name ?? "—"}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[10px]">
                        {r.capacity} seats
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline" className={cn("text-[10px] capitalize", STATUS_BADGE[statusLabel])}>
                        {statusLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)} title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => setDeleteRoom(r)} title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                })}
          </TableBody>
        </Table>
      </motion.div>

      {/* ═══ Create Room Dialog ═══ */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Room</DialogTitle>
            <DialogDescription>Create a new classroom or lab room.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="cr-name">Room Name *</Label>
              <Input id="cr-name" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Room 101, Lab A..." />
            </div>
            <div className="space-y-1.5">
              <Label>Branch *</Label>
              <Select value={formBranch} onValueChange={setFormBranch}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select branch</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-cap">Capacity</Label>
              <Input id="cr-cap" type="number" value={formCapacity} onChange={(e) => setFormCapacity(e.target.value)} placeholder="30" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleCreate()} disabled={formSaving}>
              {formSaving ? "Creating..." : "Create Room"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Room Dialog ═══ */}
      <Dialog open={!!editRoom} onOpenChange={(o) => { if (!o) { setEditRoom(null); resetForm(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Room</DialogTitle>
            <DialogDescription>Update details for {editRoom?.name ?? "this room"}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="er-name">Room Name *</Label>
              <Input id="er-name" value={formName} onChange={(e) => setFormName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Branch *</Label>
              <Select value={formBranch} onValueChange={setFormBranch}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select branch</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="er-cap">Capacity</Label>
              <Input id="er-cap" type="number" value={formCapacity} onChange={(e) => setFormCapacity(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditRoom(null); resetForm(); }}>Cancel</Button>
            <Button onClick={() => void handleEdit()} disabled={formSaving}>
              {formSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation ═══ */}
      <Dialog open={!!deleteRoom} onOpenChange={(o) => { if (!o) setDeleteRoom(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Room</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <span className="font-semibold">{deleteRoom?.name}</span>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteRoom(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={formSaving}>
              {formSaving ? "Deleting..." : "Delete Room"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default RoomManagement;
