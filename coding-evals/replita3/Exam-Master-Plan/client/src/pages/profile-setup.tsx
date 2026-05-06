import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import type { Branch, Batch } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { GraduationCap, Shield, BookOpen, Users, Globe } from "lucide-react";

const ADMIN_CODE = "EXAMEDGE2024";

const roleIcons: Record<string, typeof Shield> = {
  admin: Shield,
  teacher: BookOpen,
  student: GraduationCap,
  parent: Users,
};

export default function ProfileSetup() {
  const { t, language, setLanguage } = useLanguage();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const [role, setRole] = useState("");
  const [adminCode, setAdminCode] = useState("");
  const [branchId, setBranchId] = useState<string>("");
  const [selectedBatches, setSelectedBatches] = useState<number[]>([]);
  const [childEmail, setChildEmail] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>(language);
  const [adminCodeError, setAdminCodeError] = useState("");

  const { data: branches, isLoading: branchesLoading } = useQuery<Branch[]>({
    queryKey: ["/api/branches"],
  });

  const { data: batches, isLoading: batchesLoading } = useQuery<Batch[]>({
    queryKey: ["/api/batches", branchId],
    enabled: !!branchId,
  });

  useEffect(() => {
    setSelectedBatches([]);
  }, [branchId]);

  const createProfileMutation = useMutation({
    mutationFn: async (data: {
      role: string;
      branchId: number | null;
      language: string;
      adminCode?: string;
      batchIds?: number[];
      childEmail?: string;
    }) => {
      const res = await apiRequest("POST", "/api/profile", data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: t("profileSetup.profileCreated"),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      setLanguage(selectedLanguage as "en" | "hi");
      const target =
        role === "admin"
          ? "/admin"
          : role === "teacher"
            ? "/teacher"
            : role === "student"
              ? "/student"
              : "/parent";
      navigate(target);
    },
    onError: (error: Error) => {
      const message = error.message;
      if (message.includes("admin")) {
        setAdminCodeError(t("profileSetup.invalidAdminCode"));
      } else if (message.includes("child") || message.includes("student")) {
        toast({
          title: t("profileSetup.childNotFound"),
          variant: "destructive",
        });
      } else {
        toast({
          title: t("profileSetup.setupError"),
          variant: "destructive",
        });
      }
    },
  });

  const handleSubmit = () => {
    if (!role) return;

    if (role === "admin") {
      if (adminCode !== ADMIN_CODE) {
        setAdminCodeError(t("profileSetup.invalidAdminCode"));
        return;
      }
    }

    const data: {
      role: string;
      branchId: number | null;
      language: string;
      adminCode?: string;
      batchIds?: number[];
      childEmail?: string;
    } = {
      role,
      branchId: branchId ? parseInt(branchId) : null,
      language: selectedLanguage,
    };

    if (role === "admin") {
      data.adminCode = adminCode;
    }

    if (role === "student" && selectedBatches.length > 0) {
      data.batchIds = selectedBatches;
    }

    if (role === "parent" && childEmail) {
      data.childEmail = childEmail;
    }

    createProfileMutation.mutate(data);
  };

  const toggleBatch = (batchId: number) => {
    setSelectedBatches((prev) =>
      prev.includes(batchId)
        ? prev.filter((id) => id !== batchId)
        : [...prev, batchId]
    );
  };

  const isFormValid = () => {
    if (!role) return false;
    if (role === "admin" && !adminCode) return false;
    if ((role === "student" || role === "teacher") && !branchId) return false;
    if (role === "parent" && !childEmail) return false;
    return true;
  };

  const roles = ["admin", "teacher", "student", "parent"] as const;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <GraduationCap className="mx-auto h-10 w-10 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-profile-setup-title">
            {t("profileSetup.title")}
          </h1>
          <p className="text-muted-foreground text-sm" data-testid="text-profile-setup-subtitle">
            {t("profileSetup.subtitle")}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("profileSetup.selectRole")}</CardTitle>
            <CardDescription>{t("profileSetup.roleDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <RadioGroup
              value={role}
              onValueChange={(val) => {
                setRole(val);
                setAdminCodeError("");
              }}
              className="grid grid-cols-2 gap-3"
              data-testid="input-role-select"
            >
              {roles.map((r) => {
                const Icon = roleIcons[r];
                return (
                  <Label
                    key={r}
                    htmlFor={`role-${r}`}
                    className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer transition-colors ${
                      role === r
                        ? "border-primary bg-primary/5"
                        : "border-input"
                    }`}
                    data-testid={`label-role-${r}`}
                  >
                    <RadioGroupItem value={r} id={`role-${r}`} data-testid={`input-role-${r}`} />
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{t(`roles.${r}`)}</span>
                  </Label>
                );
              })}
            </RadioGroup>
          </CardContent>
        </Card>

        {role === "admin" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("profileSetup.adminCode")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Input
                type="password"
                placeholder={t("profileSetup.adminCodePlaceholder")}
                value={adminCode}
                onChange={(e) => {
                  setAdminCode(e.target.value);
                  setAdminCodeError("");
                }}
                data-testid="input-admin-code"
              />
              {adminCodeError && (
                <p className="text-sm text-destructive" data-testid="text-admin-code-error">
                  {adminCodeError}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {t("profileSetup.adminCodeHint")}
              </p>
            </CardContent>
          </Card>
        )}

        {(role === "student" || role === "teacher") && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("profileSetup.selectBranch")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {branchesLoading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger data-testid="input-branch-select">
                    <SelectValue placeholder={t("profileSetup.selectBranch")} />
                  </SelectTrigger>
                  <SelectContent>
                    {branches?.map((branch) => (
                      <SelectItem key={branch.id} value={String(branch.id)} data-testid={`option-branch-${branch.id}`}>
                        {branch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {role === "student" && branchId && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">{t("profileSetup.selectBatches")}</Label>
                  {batchesLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  ) : batches && batches.length > 0 ? (
                    <div className="space-y-2">
                      {batches.map((batch) => (
                        <Label
                          key={batch.id}
                          className="flex items-center gap-2 rounded-md border border-input p-3 cursor-pointer"
                          data-testid={`label-batch-${batch.id}`}
                        >
                          <Checkbox
                            checked={selectedBatches.includes(batch.id)}
                            onCheckedChange={() => toggleBatch(batch.id)}
                            data-testid={`input-batch-${batch.id}`}
                          />
                          <span className="text-sm">{batch.name}</span>
                          <span className="text-xs text-muted-foreground ml-auto">
                            {batch.examType}
                          </span>
                        </Label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {role === "parent" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("profileSetup.linkChild")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Input
                type="email"
                placeholder={t("profileSetup.childEmailPlaceholder")}
                value={childEmail}
                onChange={(e) => setChildEmail(e.target.value)}
                data-testid="input-child-email"
              />
              <p className="text-xs text-muted-foreground">
                {t("profileSetup.childEmailHint")}
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              {t("profileSetup.languagePreference")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RadioGroup
              value={selectedLanguage}
              onValueChange={setSelectedLanguage}
              className="flex gap-4 flex-wrap"
              data-testid="input-language-select"
            >
              <Label
                htmlFor="lang-en"
                className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer transition-colors ${
                  selectedLanguage === "en"
                    ? "border-primary bg-primary/5"
                    : "border-input"
                }`}
                data-testid="label-language-en"
              >
                <RadioGroupItem value="en" id="lang-en" data-testid="input-language-en" />
                <span className="text-sm font-medium">{t("common.english")}</span>
              </Label>
              <Label
                htmlFor="lang-hi"
                className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer transition-colors ${
                  selectedLanguage === "hi"
                    ? "border-primary bg-primary/5"
                    : "border-input"
                }`}
                data-testid="label-language-hi"
              >
                <RadioGroupItem value="hi" id="lang-hi" data-testid="input-language-hi" />
                <span className="text-sm font-medium">{t("common.hindi")}</span>
              </Label>
            </RadioGroup>
          </CardContent>
        </Card>

        <Button
          className="w-full"
          disabled={!isFormValid() || createProfileMutation.isPending}
          onClick={handleSubmit}
          data-testid="button-complete-setup"
        >
          {createProfileMutation.isPending
            ? t("profileSetup.settingUp")
            : t("profileSetup.completeSetup")}
        </Button>
      </div>
    </div>
  );
}
