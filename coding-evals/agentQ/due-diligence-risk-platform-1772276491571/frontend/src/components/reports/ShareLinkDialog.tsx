import { useState, useEffect } from "react";
import {
  Link2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  Check,
  Shield,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  createShareLink,
  revokeShareLink,
  type ShareLink,
} from "@/lib/reports-api";
import { toast } from "sonner";
import { format } from "date-fns";

interface ShareLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reportId: string;
  existingLinks?: ShareLink[];
  onLinksChange?: () => void;
}

export default function ShareLinkDialog({
  open,
  onOpenChange,
  reportId,
  existingLinks = [],
  onLinksChange,
}: ShareLinkDialogProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ShareLink | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setPassword("");
      setGeneratedUrl(null);
      setCopied(false);
    }
  }, [open]);

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const link = await createShareLink(reportId, password || undefined);
      const shareUrl = `${window.location.origin}/reports/shared/${link.token}`;
      setGeneratedUrl(shareUrl);
      toast.success("Share link created successfully");
      onLinksChange?.();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to create share link");
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setIsRevoking(true);
    try {
      await revokeShareLink(reportId, revokeTarget.id);
      toast.success("Share link revoked");
      setRevokeTarget(null);
      onLinksChange?.();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to revoke link");
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-slate-900 border-white/[0.08] text-slate-100 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-slate-100 flex items-center gap-2">
              <Link2 className="h-5 w-5 text-blue-400" />
              Share Report
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Generate a secure link to share this report externally. Recipients
              won't need an account.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 mt-2">
            {/* Generate Link Form */}
            {!generatedUrl ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm text-slate-300">
                    Password Protection{" "}
                    <span className="text-slate-500">(optional)</span>
                  </Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Set a password for extra security"
                      className="bg-slate-800/50 border-white/[0.08] text-slate-200 placeholder:text-slate-600 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {password && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                      <Shield className="h-3 w-3" />
                      Recipients will need this password to view the report
                    </div>
                  )}
                </div>

                <Button
                  onClick={handleCreate}
                  disabled={isCreating}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4 mr-2" />
                      Generate Share Link
                    </>
                  )}
                </Button>
              </div>
            ) : (
              /* Generated URL Display */
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <p className="text-xs text-emerald-400 font-medium mb-2 flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5" />
                    Link Generated Successfully
                  </p>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={generatedUrl}
                      className="bg-slate-800/50 border-white/[0.06] text-slate-300 text-xs font-mono"
                    />
                    <Button
                      size="sm"
                      onClick={handleCopy}
                      className={cn(
                        "shrink-0 transition-all",
                        copied
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-blue-600 hover:bg-blue-700"
                      )}
                    >
                      {copied ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setGeneratedUrl(null)}
                  className="border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  Generate Another Link
                </Button>
              </div>
            )}

            {/* Existing Links */}
            {existingLinks.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  Active Share Links
                </h4>
                <div className="space-y-2">
                  {existingLinks.map((link) => {
                    let createdDate = "";
                    try {
                      createdDate = format(
                        new Date(link.createdAt),
                        "MMM d, yyyy"
                      );
                    } catch {
                      createdDate = "Unknown";
                    }

                    return (
                      <div
                        key={link.id}
                        className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-slate-800/30 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <ExternalLink className="h-4 w-4 text-slate-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs text-slate-300 font-mono truncate">
                              ...{link.token?.slice(-12) ?? ""}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] text-slate-500">
                                {createdDate}
                              </span>
                              {link.hasPassword && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] px-1 py-0 border-amber-500/30 text-amber-400"
                                >
                                  🔒 Protected
                                </Badge>
                              )}
                              <Badge
                                variant="outline"
                                className="text-[9px] px-1 py-0 border-slate-600 text-slate-400"
                              >
                                {link.accessCount ?? 0} views
                              </Badge>
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setRevokeTarget(link)}
                          className="text-slate-500 hover:text-red-400 hover:bg-red-500/10 h-8 w-8 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation */}
      <AlertDialog
        open={!!revokeTarget}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent className="bg-slate-900 border-slate-700/50 text-slate-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-100">
              Revoke Share Link
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              This will permanently disable this share link. Anyone with this
              link will no longer be able to access the report.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isRevoking}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              disabled={isRevoking}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isRevoking ? "Revoking..." : "Revoke Link"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
