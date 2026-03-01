"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import toast from "react-hot-toast";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    toast.success("Check your email to confirm your account!");
    router.push("/login");
  }

  async function handleGoogleSignup() {
    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });
    if (error) {
      toast.error(error.message);
      setGoogleLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fafbfc] text-slate-900 dark:text-slate-50 font-sans relative overflow-hidden">
      {/* Background glowing aura */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120vw] h-[80vh] bg-pink-400/20 blur-[140px] rounded-[100%] pointer-events-none -z-10" />

      <div className="w-full max-w-md relative z-10 px-4">
        <div className="text-center mb-10">
          <a
            href={process.env.NEXT_PUBLIC_LANDING_URL || "http://localhost:5173"}
            className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-600 dark:text-slate-300 transition-colors mb-6"
          >
            ← Back to Home
          </a>
          <Image
            src="/assets/eq_logo.jpeg"
            alt="Equator"
            width={64}
            height={64}
            className="mx-auto w-16 h-16 rounded-2xl object-cover shadow-lg shadow-pink-500/15 ring-2 ring-pink-500/20 hover:ring-pink-500/40 hover:shadow-pink-500/25 transition-all mb-6"
          />
          <h1 className="text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
            Create an <span className="italic">account</span>
          </h1>
          <p className="text-slate-500 font-medium">
            Join Equator and start building today.
          </p>
        </div>

        <div className="card-soft p-8 relative">
          <form onSubmit={handleSignup} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-slate-700 dark:text-slate-200 font-semibold ml-1">Full Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="rounded-full bg-slate-50 dark:bg-slate-900/50/50 border-slate-200 dark:border-slate-700 h-12 px-4 shadow-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus-visible:ring-pink-500"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-700 dark:text-slate-200 font-semibold ml-1">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="rounded-full bg-slate-50 dark:bg-slate-900/50/50 border-slate-200 dark:border-slate-700 h-12 px-4 shadow-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus-visible:ring-pink-500"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between ml-1 leading-none">
                <Label htmlFor="password" className="text-slate-700 dark:text-slate-200 font-semibold">Password</Label>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="rounded-full bg-slate-50 dark:bg-slate-900/50/50 border-slate-200 dark:border-slate-700 h-12 px-4 shadow-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus-visible:ring-pink-500"
              />
            </div>

            <Button
              type="submit"
              className="w-full rounded-full h-12 bg-pink-500 hover:bg-pink-600 shadow-md shadow-pink-500/20 font-semibold text-white tracking-wide transition-all active:scale-[0.98]"
              disabled={loading}
            >
              {loading ? "Creating account..." : (
                <>Create Account <ArrowRight className="w-4 h-4 ml-2" /></>
              )}
            </Button>
          </form>

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-100 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white dark:bg-slate-900 px-4 font-bold text-slate-400">Or</span>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full rounded-full h-12 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 font-semibold shadow-sm transition-all active:scale-[0.98]"
            onClick={handleGoogleSignup}
            disabled={googleLoading}
          >
            {googleLoading ? (
              <div className="w-5 h-5 mr-3 border-2 border-slate-300 border-t-pink-500 rounded-full animate-spin" />
            ) : (
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            {googleLoading ? "Redirecting..." : "Continue with Google"}
          </Button>

          <p className="mt-8 text-center text-sm font-medium text-slate-500">
            Already have an account?{" "}
            <Link href="/login" className="text-pink-500 hover:text-pink-600 font-bold border-b border-pink-500/30 hover:border-pink-500 transition-colors pb-0.5">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
