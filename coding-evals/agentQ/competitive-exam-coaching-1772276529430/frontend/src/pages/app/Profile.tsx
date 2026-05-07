// src/pages/app/Profile.tsx
//
// User profile page with view and edit functionality.

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useCurrentUser } from "@/auth";
import type { AppRole } from "@/auth";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { User as UserIcon, Mail, Phone, Building2, Calendar, Save, X } from "lucide-react";
import { toast } from "sonner";

const ROLE_GRADIENT: Record<string, string> = {
  superadmin: "from-red-500 to-rose-600",
  admin: "from-purple-500 to-violet-600",
  teacher: "from-blue-500 to-indigo-600",
  student: "from-emerald-500 to-teal-600",
  parent: "from-orange-500 to-amber-600",
};

const ROLE_BADGE_COLORS: Record<string, string> = {
  superadmin: "bg-red-500/15 text-red-600 border-red-500/30",
  admin: "bg-purple-500/15 text-purple-600 border-purple-500/30",
  teacher: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  student: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  parent: "bg-orange-500/15 text-orange-600 border-orange-500/30",
};

interface ProfileData {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  role: string;
  status: string;
  branchId: string | null;
  avatarUrl: string | null;
  createdAt: string | null;
  branch?: { id: string; name: string } | null;
}

function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
}

export function Profile() {
  const currentUser = useCurrentUser();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api<ProfileData>("/api/profile");
      setProfile(data);
      setFullName(data?.fullName ?? "");
      setPhone(data?.phone ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      const updated = await api<ProfileData>("/api/profile", undefined, {
        method: "PUT",
        body: JSON.stringify({ fullName, phone }),
      });
      setProfile(updated);
      setIsEditing(false);
      toast.success("Profile updated successfully");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update profile";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFullName(profile?.fullName ?? "");
    setPhone(profile?.phone ?? "");
    setIsEditing(false);
  };

  const role = (profile?.role ?? currentUser?.role ?? "student") as AppRole;
  const createdDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "N/A";

  return (
    <div className="space-y-6">
      {/* Page header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex items-center gap-3 mb-1">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <UserIcon className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">My Profile</h1>
        </div>
        <p className="text-muted-foreground text-sm ml-12">
          View and manage your personal information
        </p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Profile card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="lg:col-span-2"
        >
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-lg overflow-hidden">
            {/* Gradient header */}
            <div className={cn("h-24 bg-gradient-to-br relative", ROLE_GRADIENT[role] ?? ROLE_GRADIENT.student)}>
              <div className="absolute inset-0 bg-black/10" />
            </div>

            <div className="px-6 pb-6 -mt-10 relative">
              {loading ? (
                <div className="space-y-4 pt-14">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-4 w-32" />
                </div>
              ) : (
                <>
                  {/* Avatar */}
                  <div
                    className={cn(
                      "h-20 w-20 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-xl ring-4 ring-card bg-gradient-to-br",
                      ROLE_GRADIENT[role] ?? ROLE_GRADIENT.student,
                    )}
                  >
                    {getInitials(profile?.fullName)}
                  </div>

                  <div className="mt-4 space-y-3">
                    <div>
                      <h2 className="text-xl font-bold text-foreground">
                        {profile?.fullName ?? "No name set"}
                      </h2>
                      <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                        <Mail className="h-3.5 w-3.5" />
                        <span>{profile?.email ?? "N/A"}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge
                        variant="outline"
                        className={cn("capitalize text-xs font-medium", ROLE_BADGE_COLORS[role])}
                      >
                        {role}
                      </Badge>
                    </div>

                    <Separator />

                    <div className="space-y-2.5">
                      {profile?.phone && (
                        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                          <Phone className="h-4 w-4 shrink-0" />
                          <span>{profile.phone}</span>
                        </div>
                      )}
                      {profile?.branch?.name && (
                        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                          <Building2 className="h-4 w-4 shrink-0" />
                          <span>{profile.branch.name}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4 shrink-0" />
                        <span>Member since {createdDate}</span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right: Edit form */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="lg:col-span-3"
        >
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-lg p-6">
            <h3 className="text-lg font-semibold text-foreground mb-5">
              Edit Profile
            </h3>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                {error}
              </div>
            )}

            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-32" />
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">
                    Email
                  </Label>
                  <Input
                    id="email"
                    value={profile?.email ?? ""}
                    disabled
                    className="bg-muted/30"
                  />
                  <p className="text-xs text-muted-foreground">Email cannot be changed</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-medium">
                    Full Name
                  </Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (!isEditing) setIsEditing(true);
                    }}
                    placeholder="Enter your full name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium">
                    Phone Number
                  </Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (!isEditing) setIsEditing(true);
                    }}
                    placeholder="Enter your phone number"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={handleSave}
                    disabled={saving || !isEditing}
                    className="flex-1 rounded-xl"
                  >
                    {saving ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Saving...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Save className="h-4 w-4" />
                        Save Changes
                      </span>
                    )}
                  </Button>
                  {isEditing && (
                    <Button variant="outline" onClick={handleCancel} className="rounded-xl">
                      <X className="h-4 w-4 mr-1" />
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default Profile;
