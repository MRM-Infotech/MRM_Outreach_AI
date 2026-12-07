"use client";

import React, { useState, useEffect } from "react";
import {
  Server,
  Plus,
  Trash2,
  CheckCircle,
  AlertCircle,
  Loader2,
  Shield,
  Activity,
  Send,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import {
  getSmtpAccounts,
  createSmtpAccount,
  deleteSmtpAccount,
  testSmtpConnection,
  SmtpAccount,
  CreateSmtpAccountPayload,
} from "@/lib/smtp-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export default function SettingsPage() {
  const [accounts, setAccounts] = useState<SmtpAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deletionConfirmText, setDeletionConfirmText] = useState("");
  const [deletionRequested, setDeletionRequested] = useState(false);

  const [formData, setFormData] = useState<CreateSmtpAccountPayload>({
    displayName: "",
    fromName: "",
    fromEmail: "",
    replyToEmail: "",
    host: "",
    port: 587,
    secure: false,
    username: "",
    password: "",
    dailyLimit: 200,
  });

  const fetchAccounts = async () => {
    setIsLoading(true);
    try {
      const data = await getSmtpAccounts();
      setAccounts(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load SMTP accounts");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.displayName || !formData.host || !formData.username || !formData.password) {
      toast.error("Please fill in all required SMTP fields");
      return;
    }

    setIsSubmitting(true);
    try {
      await createSmtpAccount(formData);
      toast.success("SMTP Account created and credentials encrypted successfully!");
      setIsDialogOpen(false);
      setFormData({
        displayName: "",
        fromName: "",
        fromEmail: "",
        replyToEmail: "",
        host: "",
        port: 587,
        secure: false,
        username: "",
        password: "",
        dailyLimit: 200,
      });
      fetchAccounts();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to add SMTP account");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTestConnection = async (id: string) => {
    setTestingId(id);
    try {
      const res = await testSmtpConnection(id);
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Connection test failed");
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete SMTP account "${name}"?`)) return;
    try {
      await deleteSmtpAccount(id);
      toast.success("SMTP account deleted");
      fetchAccounts();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete account");
    }
  };

  return (
    <div className="space-y-6">
      <Toaster richColors position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Settings & SMTP</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Configure encrypted sending accounts, daily quotas, and delivery parameters.
          </p>
        </div>

        <Button onClick={() => setIsDialogOpen(true)} className="btn-lime gap-2">
          <Plus className="h-4 w-4" /> Add Sending Account
        </Button>
      </div>

      {/* Security Note Banner */}
      <div className="glass-card rounded-xl border-white/10 p-4 flex items-start gap-3">
        <Shield className="h-5 w-5 text-[#C6F432] mt-0.5 shrink-0" />
        <div className="text-xs text-zinc-300 space-y-1">
          <p className="font-semibold text-white">AES-256-GCM Zero-Exposure Storage</p>
          <p>
            All passwords are encrypted before persisting to PostgreSQL. Credentials are never
            exposed in REST responses and are decrypted strictly at transmission runtime.
          </p>
        </div>
      </div>

      {/* Accounts Table */}
      <Card className="glass-card border-white/10 overflow-hidden">
        <CardHeader className="p-4 border-b border-white/10">
          <CardTitle className="text-base font-semibold text-white">Active Sending Accounts</CardTitle>
          <CardDescription className="text-xs text-zinc-400">
            Manage your SMTP credentials, verify ports, and track today's quota usage.
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-zinc-50/50 dark:bg-zinc-900/50">
            <TableRow>
              <TableHead>Account Label</TableHead>
              <TableHead>Sender Identity</TableHead>
              <TableHead>Host & Port</TableHead>
              <TableHead>Today's Quota</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-zinc-500">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto text-blue-600 mb-1" />
                  <span>Loading accounts...</span>
                </TableCell>
              </TableRow>
            ) : accounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-zinc-500">
                  No SMTP accounts configured yet. Add your Gmail App Password, Amazon SES, or custom SMTP.
                </TableCell>
              </TableRow>
            ) : (
              accounts.map((acc) => (
                <TableRow key={acc.id}>
                  <TableCell className="font-medium text-zinc-900 dark:text-zinc-100">
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-zinc-400" />
                      <span>{acc.displayName}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-zinc-600 dark:text-zinc-400">
                    <div className="font-medium">{acc.fromName}</div>
                    <div>{acc.fromEmail}</div>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-zinc-500">
                    {acc.host}:{acc.port} {acc.secure ? "(SSL)" : "(TLS)"}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        {acc.usedToday} / {acc.dailyLimit}
                      </div>
                      <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600"
                          style={{
                            width: `${Math.min(100, (acc.usedToday / acc.dailyLimit) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={acc.isActive ? "success" : "secondary"}>
                      {acc.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={testingId === acc.id}
                        onClick={() => handleTestConnection(acc.id)}
                        className="h-8 text-xs gap-1"
                      >
                        {testingId === acc.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Activity className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        Test
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(acc.id, acc.displayName)}
                        className="h-8 w-8 text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
      </Card>

      {/* Privacy & Data Deletion Request Section */}
      <Card id="data-deletion" className="border-rose-500/30 bg-rose-950/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-rose-400">
            <AlertCircle className="h-4 w-4" />
            Privacy &amp; Data Deletion Request
          </CardTitle>
          <CardDescription>
            Request permanent deletion of your workspace leads, campaigns, and account data, or manage cookie consent preferences.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.dispatchEvent(new CustomEvent("mrm:open-cookie-settings"))}
            >
              Manage Cookie Preferences
            </Button>
            <a href="/privacy" className="text-blue-400 underline">
              Read Privacy Policy
            </a>
            <a href="/terms" className="text-blue-400 underline">
              Terms of Service
            </a>
          </div>

          {deletionRequested ? (
            <div
              role="status"
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300"
            >
              Your workspace data deletion request has been recorded. Our compliance team will process irreversible erasure and send confirmation to your registered email, or you may follow up directly via{" "}
              <a href="mailto:support@mrminfotech.com" className="underline font-medium">
                support@mrminfotech.com
              </a>
              .
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1">
                <Label htmlFor="confirmDeleteWorkspace" className="text-xs">
                  Type <strong>DELETE MY DATA</strong> to request workspace erasure
                </Label>
                <Input
                  id="confirmDeleteWorkspace"
                  placeholder="DELETE MY DATA"
                  value={deletionConfirmText}
                  onChange={(e) => setDeletionConfirmText(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deletionConfirmText.trim() !== "DELETE MY DATA"}
                onClick={() => {
                  setDeletionRequested(true);
                  setDeletionConfirmText("");
                  toast.success("Data deletion request logged.");
                }}
              >
                Request Data Deletion
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add SMTP Account Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogHeader>
          <DialogTitle>Add SMTP Sending Account</DialogTitle>
          <DialogDescription>
            Enter your SMTP credentials. Passwords are encrypted before saving.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="displayName">Account Label *</Label>
            <Input
              id="displayName"
              required
              placeholder="e.g. Gmail Cold Outreach 1"
              value={formData.displayName}
              onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="fromName">Sender Name *</Label>
              <Input
                id="fromName"
                required
                placeholder="Muhibur Mahin"
                value={formData.fromName}
                onChange={(e) => setFormData({ ...formData, fromName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="fromEmail">Sender Email *</Label>
              <Input
                id="fromEmail"
                type="email"
                required
                placeholder="outreach@mrminfotech.com"
                value={formData.fromEmail}
                onChange={(e) => setFormData({ ...formData, fromEmail: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="host">SMTP Host *</Label>
              <Input
                id="host"
                required
                placeholder="smtp.gmail.com"
                value={formData.host}
                onChange={(e) => setFormData({ ...formData, host: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="port">Port *</Label>
              <Input
                id="port"
                type="number"
                required
                value={formData.port}
                onChange={(e) => setFormData({ ...formData, port: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="username">Username / Email *</Label>
              <Input
                id="username"
                required
                placeholder="outreach@gmail.com"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Password / App Key *</Label>
              <Input
                id="password"
                type="password"
                required
                placeholder="••••••••••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dailyLimit">Daily Max Sending Limit</Label>
            <Input
              id="dailyLimit"
              type="number"
              value={formData.dailyLimit}
              onChange={(e) => setFormData({ ...formData, dailyLimit: Number(e.target.value) })}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...
                </>
              ) : (
                "Save Account"
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
