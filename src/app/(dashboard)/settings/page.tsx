"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Save, Sparkles, BotMessageSquare, Moon, Sun, Monitor, Key, Bell, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import type { Profile } from "@/types";
import { useModelPreference, GEMINI_MODELS } from "@/lib/hooks/useModelPreference";
import { useTheme } from "next-themes";

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Password change
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Delete account
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Notification preferences
  const [notifNewLead, setNotifNewLead] = useState(true);
  const [notifCampaignUpdates, setNotifCampaignUpdates] = useState(true);
  const [notifWeeklyReport, setNotifWeeklyReport] = useState(false);

  const supabase = createClient();
  const { model, setModel } = useModelPreference();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        if (data) {
          setProfile(data);
          setFullName(data.full_name || "");
        }
      }
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveProfile() {
    if (!profile) return;
    setSaving(true);

    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", profile.id);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Profile updated!");
      setProfile({ ...profile, full_name: fullName });
    }
    setSaving(false);
  }

  async function changePassword() {
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Password changed!");
      setShowPasswordDialog(false);
      setNewPassword("");
      setConfirmPassword("");
    }
    setChangingPassword(false);
  }

  async function deleteAccount() {
    if (deleteConfirmText !== "DELETE") {
      toast.error('Type "DELETE" to confirm');
      return;
    }

    setDeleting(true);
    try {
      // Delete all user data
      if (profile) {
        await Promise.all([
          supabase.from("leads").delete().eq("project_id", profile.id),
          supabase.from("ad_creatives").delete().eq("project_id", profile.id),
          supabase.from("landing_pages").delete().eq("project_id", profile.id),
          supabase.from("campaigns").delete().eq("project_id", profile.id),
          supabase.from("projects").delete().eq("user_id", profile.id),
          supabase.from("profiles").delete().eq("id", profile.id),
        ]);
      }

      await supabase.auth.signOut();
      toast.success("Account deleted. Goodbye!");
      window.location.href = "/";
    } catch {
      toast.error("Failed to delete account");
    }
    setDeleting(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your account</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Update your personal information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={profile?.email || ""} disabled className="bg-muted" />
          </div>
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div className="flex gap-2">
            <Button
              onClick={saveProfile}
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save Changes
            </Button>
            <Button variant="outline" onClick={() => setShowPasswordDialog(true)}>
              <Key className="w-4 h-4 mr-2" />
              Change Password
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Plan & Credits */}
      <Card>
        <CardHeader>
          <CardTitle>Plan & Credits</CardTitle>
          <CardDescription>Your current plan and usage</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Current Plan</p>
              <Badge className="mt-1" variant={profile?.plan === "pro" ? "default" : "secondary"}>
                {profile?.plan === "pro" ? "Pro" : "Free"}
              </Badge>
            </div>
            {profile?.plan !== "pro" && (
              <Button className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700">
                <Sparkles className="w-4 h-4 mr-2" />
                Upgrade to Pro
              </Button>
            )}
          </div>

          <Separator />

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium">Credits Remaining</p>
              <p className="text-2xl font-bold">{profile?.credits_remaining ?? 10}</p>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full"
                style={{
                  width: `${((profile?.credits_remaining ?? 10) / (profile?.plan === "pro" ? 100 : 10)) * 100}%`,
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {profile?.plan === "pro" ? "100" : "10"} credits per month &middot; Resets monthly
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-indigo-500" />
            Notifications
          </CardTitle>
          <CardDescription>Choose what notifications you receive</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">New Lead Alerts</p>
              <p className="text-xs text-muted-foreground">Get notified when a new lead is captured</p>
            </div>
            <button
              onClick={() => setNotifNewLead(!notifNewLead)}
              className={`w-11 h-6 rounded-full transition-colors relative ${notifNewLead ? "bg-indigo-500" : "bg-slate-200 dark:bg-slate-700"}`}
            >
              <div className={`w-5 h-5 rounded-full bg-white shadow-sm absolute top-0.5 transition-all ${notifNewLead ? "left-5.5" : "left-0.5"}`} />
            </button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Campaign Updates</p>
              <p className="text-xs text-muted-foreground">Status changes on your campaigns</p>
            </div>
            <button
              onClick={() => setNotifCampaignUpdates(!notifCampaignUpdates)}
              className={`w-11 h-6 rounded-full transition-colors relative ${notifCampaignUpdates ? "bg-indigo-500" : "bg-slate-200 dark:bg-slate-700"}`}
            >
              <div className={`w-5 h-5 rounded-full bg-white shadow-sm absolute top-0.5 transition-all ${notifCampaignUpdates ? "left-5.5" : "left-0.5"}`} />
            </button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Weekly Report</p>
              <p className="text-xs text-muted-foreground">Summary of your weekly performance</p>
            </div>
            <button
              onClick={() => setNotifWeeklyReport(!notifWeeklyReport)}
              className={`w-11 h-6 rounded-full transition-colors relative ${notifWeeklyReport ? "bg-indigo-500" : "bg-slate-200 dark:bg-slate-700"}`}
            >
              <div className={`w-5 h-5 rounded-full bg-white shadow-sm absolute top-0.5 transition-all ${notifWeeklyReport ? "left-5.5" : "left-0.5"}`} />
            </button>
          </div>
        </CardContent>
      </Card>

      {/* AI Model */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BotMessageSquare className="w-5 h-5 text-indigo-500" />
            AI Model
          </CardTitle>
          <CardDescription>
            Choose the Gemini model used for all AI features across the app
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Active Model</Label>
            <Select value={model} onValueChange={(v) => {
              setModel(v as typeof model);
              toast.success("Model updated!");
            }}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GEMINI_MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    <div className="flex flex-col">
                      <span className="font-medium">{m.label}</span>
                      <span className="text-xs text-muted-foreground">{m.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            This preference is saved in your browser. Faster models use fewer resources; advanced models produce richer outputs.
          </p>
        </CardContent>
      </Card>

      {/* Appearance */}
      {mounted && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sun className="w-5 h-5 text-indigo-500" />
              Appearance
            </CardTitle>
            <CardDescription>
              Customize the look and feel of your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Theme Preference</Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Button
                  variant="outline"
                  className={`flex items-center justify-start gap-3 h-12 ${theme === 'light' ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10' : ''}`}
                  onClick={() => setTheme('light')}
                >
                  <Sun className="w-4 h-4 text-slate-500" />
                  <span>Light</span>
                </Button>
                <Button
                  variant="outline"
                  className={`flex items-center justify-start gap-3 h-12 ${theme === 'dark' ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10' : ''}`}
                  onClick={() => setTheme('dark')}
                >
                  <Moon className="w-4 h-4 text-slate-500" />
                  <span>Dark</span>
                </Button>
                <Button
                  variant="outline"
                  className={`flex items-center justify-start gap-3 h-12 ${theme === 'system' ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10' : ''}`}
                  onClick={() => setTheme('system')}
                >
                  <Monitor className="w-4 h-4 text-slate-500" />
                  <span>System</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Danger Zone */}
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Permanently delete your account and all associated data. This action cannot be undone.
          </p>
          <Button variant="destructive" size="sm" onClick={() => setShowDeleteDialog(true)}>
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Account
          </Button>
        </CardContent>
      </Card>

      {/* Password Change Dialog */}
      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>Enter your new password below</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>New Password</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>
            <div className="space-y-2">
              <Label>Confirm Password</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowPasswordDialog(false)}>Cancel</Button>
              <Button onClick={changePassword} disabled={changingPassword} className="bg-indigo-600 hover:bg-indigo-700">
                {changingPassword ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Change Password
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Account Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Account</DialogTitle>
            <DialogDescription>
              This will permanently delete your account and all your data including projects, creatives, landing pages, campaigns, and leads. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Type &quot;DELETE&quot; to confirm</Label>
              <Input
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="border-destructive/50"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={deleteAccount}
                disabled={deleteConfirmText !== "DELETE" || deleting}
              >
                {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
                Permanently Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
