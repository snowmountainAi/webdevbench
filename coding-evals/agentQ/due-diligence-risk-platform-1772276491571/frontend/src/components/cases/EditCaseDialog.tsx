import { useState, useEffect } from "react";
import { Loader2, Building2, User as UserIcon, Handshake, Shield, Landmark } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { updateCase, type Case } from "@/lib/cases-api";

interface EditCaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  caseData: Case | null;
}

const ENTITY_TYPE_OPTIONS = [
  { value: "company", label: "Company", icon: Building2 },
  { value: "individual", label: "Individual", icon: UserIcon },
  { value: "partnership", label: "Partnership", icon: Handshake },
  { value: "trust", label: "Trust", icon: Shield },
  { value: "government_entity", label: "Government Entity", icon: Landmark },
];

const INVESTIGATION_TYPE_OPTIONS = [
  { value: "pre_investment", label: "Pre-Investment DD" },
  { value: "post_investment", label: "Post-Investment Review" },
  { value: "annual_review", label: "Annual Review" },
  { value: "incident_triggered", label: "Incident Triggered" },
  { value: "regulatory_compliance", label: "Regulatory Compliance" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  { value: "medium", label: "Medium", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  { value: "high", label: "High", color: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
  { value: "critical", label: "Critical", color: "bg-red-500/20 text-red-400 border-red-500/30" },
];

export default function EditCaseDialog({ open, onOpenChange, onSuccess, caseData }: EditCaseDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [caseName, setCaseName] = useState("");
  const [targetEntity, setTargetEntity] = useState("");
  const [entityType, setEntityType] = useState("company");
  const [investigationType, setInvestigationType] = useState("pre_investment");
  const [priority, setPriority] = useState("medium");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (caseData) {
      setCaseName(caseData.caseName ?? "");
      setTargetEntity(caseData.targetEntityName ?? "");
      setEntityType(caseData.entityType ?? "company");
      setInvestigationType(caseData.investigationType ?? "pre_investment");
      setPriority(caseData.priority ?? "medium");
      setDeadline(caseData.deadline ? caseData.deadline.split("T")[0] : "");
      setNotes(caseData.notes ?? "");
      setErrors({});
    }
  }, [caseData]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!caseName.trim() || caseName.trim().length < 3) {
      newErrors.caseName = "Case name is required (min 3 characters)";
    }
    if (!targetEntity.trim()) {
      newErrors.targetEntity = "Target entity name is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate() || !caseData) return;
    setIsLoading(true);
    try {
      await updateCase(caseData.id, {
        case_name: caseName.trim(),
        target_entity_name: targetEntity.trim(),
        entity_type: entityType,
        investigation_type: investigationType,
        priority,
        deadline: deadline || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success("Investigation updated successfully");
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      const message = err instanceof Error ? err.message : "Failed to update investigation";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const today = new Date().toISOString().split("T")[0];

  return (
    <Dialog open={open} onOpenChange={(val) => { if (!isLoading) onOpenChange(val); }}>
      <DialogContent className="max-w-2xl bg-slate-900 border-slate-700/50 text-slate-100 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-slate-100">Edit Investigation</DialogTitle>
          <DialogDescription className="text-slate-400">
            Update the investigation case details
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Section 1: Case Information */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="h-px flex-1 bg-slate-700/50" />
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Case Information</span>
              <div className="h-px flex-1 bg-slate-700/50" />
            </div>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label className="text-sm text-slate-300">Case Name *</Label>
                  <span className="text-[10px] text-slate-500">{caseName.length}/100</span>
                </div>
                <Input
                  value={caseName}
                  onChange={(e) => { setCaseName(e.target.value); if (errors.caseName) setErrors((p) => ({ ...p, caseName: "" })); }}
                  placeholder="e.g., Acme Corp Pre-Investment Due Diligence"
                  maxLength={100}
                  className="bg-slate-800/50 border-slate-700 text-slate-100 placeholder:text-slate-600 focus:border-blue-500/50"
                />
                {errors.caseName && <p className="text-xs text-red-400 mt-1">{errors.caseName}</p>}
              </div>
              <div>
                <Label className="text-sm text-slate-300 mb-1.5 block">Target Entity Name *</Label>
                <Input
                  value={targetEntity}
                  onChange={(e) => { setTargetEntity(e.target.value); if (errors.targetEntity) setErrors((p) => ({ ...p, targetEntity: "" })); }}
                  placeholder="e.g., Acme Corporation Pvt. Ltd."
                  className="bg-slate-800/50 border-slate-700 text-slate-100 placeholder:text-slate-600 focus:border-blue-500/50"
                />
                {errors.targetEntity && <p className="text-xs text-red-400 mt-1">{errors.targetEntity}</p>}
              </div>
            </div>
          </div>

          {/* Section 2: Classification */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="h-px flex-1 bg-slate-700/50" />
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Classification</span>
              <div className="h-px flex-1 bg-slate-700/50" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-slate-300 mb-1.5 block">Entity Type</Label>
                <Select value={entityType} onValueChange={setEntityType}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {ENTITY_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-slate-200 focus:bg-slate-700 focus:text-slate-100">
                        <div className="flex items-center gap-2">
                          <opt.icon className="h-3.5 w-3.5 text-slate-400" />
                          {opt.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm text-slate-300 mb-1.5 block">Investigation Type</Label>
                <Select value={investigationType} onValueChange={setInvestigationType}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {INVESTIGATION_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-slate-200 focus:bg-slate-700 focus:text-slate-100">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Section 3: Priority & Timeline */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="h-px flex-1 bg-slate-700/50" />
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Priority & Timeline</span>
              <div className="h-px flex-1 bg-slate-700/50" />
            </div>
            <div className="space-y-4">
              <div>
                <Label className="text-sm text-slate-300 mb-2 block">Priority</Label>
                <div className="flex gap-2">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPriority(opt.value)}
                      className={cn(
                        "flex-1 py-2 px-3 rounded-xl text-sm font-medium border transition-all duration-200",
                        priority === opt.value
                          ? opt.color
                          : "bg-slate-800/30 text-slate-500 border-slate-700/50 hover:bg-slate-800/50 hover:text-slate-400"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label className="text-sm text-slate-300 mb-1.5 block">Deadline (Optional)</Label>
                <Input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  min={today}
                  className="bg-slate-800/50 border-slate-700 text-slate-100 [color-scheme:dark]"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Notes */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="h-px flex-1 bg-slate-700/50" />
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Additional Notes</span>
              <div className="h-px flex-1 bg-slate-700/50" />
            </div>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Add any relevant context, background information, or specific areas of focus for this investigation..."
              className="bg-slate-800/50 border-slate-700 text-slate-100 placeholder:text-slate-600 focus:border-blue-500/50 resize-none"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading} className="border-slate-700 text-slate-300 hover:bg-slate-800">
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 text-white">
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
