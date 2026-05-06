import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Shield, Lock, User } from "lucide-react";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function AuthPage() {
  const { login, loginPending, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  if (isAuthenticated) {
    setLocation("/");
    return null;
  }

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    await login(values);
  }

  return (
    <div className="min-h-screen flex bg-background">
      <div className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary">
                <Shield className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <CardTitle className="text-xl" data-testid="text-app-title">VettAI</CardTitle>
                <CardDescription>Due Diligence Platform</CardDescription>
              </div>
            </div>
            <CardDescription>
              Sign in to your workspace to access investigations and reports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            {...field}
                            placeholder="Enter your username"
                            className="pl-9"
                            data-testid="input-username"
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            {...field}
                            type="password"
                            placeholder="Enter your password"
                            className="pl-9"
                            data-testid="input-password"
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loginPending}
                  data-testid="button-login"
                >
                  {loginPending ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>

      <div className="hidden lg:flex flex-1 bg-primary items-center justify-center p-12">
        <div className="max-w-lg text-primary-foreground">
          <div className="flex items-center gap-3 mb-6 flex-wrap">
            <Shield className="w-10 h-10" />
            <h1 className="text-3xl font-bold" data-testid="text-hero-title">VettAI</h1>
          </div>
          <h2 className="text-2xl font-semibold mb-4" data-testid="text-hero-subtitle">
            AI-Powered Due Diligence & Risk Assessment
          </h2>
          <p className="text-primary-foreground/80 text-lg mb-8">
            Streamline your investment analysis with intelligent entity extraction,
            contradiction detection, multi-dimensional risk scoring, and automated
            report generation.
          </p>
          <div className="space-y-3">
            <FeatureItem text="Multi-document entity extraction & cross-referencing" />
            <FeatureItem text="Automated contradiction detection across sources" />
            <FeatureItem text="Multi-dimensional risk scoring with Monte Carlo simulation" />
            <FeatureItem text="Comprehensive audit trail for compliance" />
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="mt-1 w-1.5 h-1.5 rounded-full bg-primary-foreground/60 shrink-0" />
      <span className="text-primary-foreground/80 text-sm">{text}</span>
    </div>
  );
}
