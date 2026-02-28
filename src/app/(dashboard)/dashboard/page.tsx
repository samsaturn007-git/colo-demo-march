import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  FolderOpen,
  FileText,
  Sparkles,
  Megaphone,
  Users,
  Plus,
  ArrowRight,
} from "lucide-react";

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Welcome to Equator. Start by creating a new project.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Projects</CardTitle>
            <FolderOpen className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">Active projects</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Landing Pages</CardTitle>
            <FileText className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">Pages created</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Ad Creatives</CardTitle>
            <Sparkles className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">Creatives generated</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Leads</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">Total leads captured</p>
          </CardContent>
        </Card>
      </div>

      {/* Get Started */}
      <Card>
        <CardHeader>
          <CardTitle>Get Started</CardTitle>
          <CardDescription>
            Create your first project by uploading product images and chatting with AI
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Link href="/projects/new" className="block">
              <div className="rounded-lg border-2 border-dashed border-indigo-200 dark:border-indigo-800 p-6 text-center hover:bg-indigo-50 dark:hover:bg-indigo-950 transition-colors cursor-pointer">
                <Plus className="w-10 h-10 mx-auto text-indigo-500 mb-3" />
                <h3 className="font-semibold">New Project</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload images & build brand
                </p>
              </div>
            </Link>
            <Link href="/creatives" className="block">
              <div className="rounded-lg border p-6 text-center hover:bg-accent transition-colors cursor-pointer">
                <Sparkles className="w-10 h-10 mx-auto text-purple-500 mb-3" />
                <h3 className="font-semibold">Generate Creatives</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  AI-powered ad images & copy
                </p>
              </div>
            </Link>
            <Link href="/campaigns" className="block">
              <div className="rounded-lg border p-6 text-center hover:bg-accent transition-colors cursor-pointer">
                <Megaphone className="w-10 h-10 mx-auto text-orange-500 mb-3" />
                <h3 className="font-semibold">Create Campaign</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Plan & export ad campaigns
                </p>
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity placeholder */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Recent Activity</CardTitle>
            <Button variant="ghost" size="sm">
              View all <ArrowRight className="ml-1 w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <p>No activity yet. Create your first project to get started!</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
