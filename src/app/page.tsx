import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  ImageIcon,
  Zap,
  Target,
  BarChart3,
  ArrowRight,
  Sparkles,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      {/* Navbar */}
      <nav className="border-b border-white/10 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold">Equator</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" className="text-white hover:text-white hover:bg-white/10">
                Log in
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-indigo-600 hover:bg-indigo-700">
                Get Started Free
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-sm text-indigo-300 mb-8">
          <Sparkles className="w-4 h-4" />
          AI-Powered Marketing Funnels
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight max-w-4xl mx-auto leading-tight">
          From Product Photos to{" "}
          <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Live Campaigns
          </span>{" "}
          in Minutes
        </h1>
        <p className="mt-6 text-lg md:text-xl text-slate-400 max-w-2xl mx-auto">
          Upload your product images, chat with AI, and get complete marketing
          funnels — landing pages, ad creatives, and lead capture — all
          on-brand and ready to deploy.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/signup">
            <Button
              size="lg"
              className="bg-indigo-600 hover:bg-indigo-700 text-lg px-8 py-6"
            >
              Start Free <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </Link>
          <p className="text-sm text-slate-500">No credit card required</p>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <h2 className="text-3xl md:text-4xl font-bold text-center mb-16">
          How It Works
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              icon: ImageIcon,
              title: "1. Upload Images",
              desc: "Upload your product or service photos. Our AI analyzes visual style, colors, and mood.",
            },
            {
              icon: Zap,
              title: "2. Chat with AI",
              desc: "Tell our AI about your business, audience, and goals. It builds your complete brand profile.",
            },
            {
              icon: Target,
              title: "3. Launch Campaigns",
              desc: "Get landing pages, ad creatives, and full funnels — ready to export and deploy.",
            },
          ].map((step) => (
            <div
              key={step.title}
              className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center"
            >
              <div className="mx-auto w-14 h-14 rounded-xl bg-indigo-500/20 flex items-center justify-center mb-6">
                <step.icon className="w-7 h-7 text-indigo-400" />
              </div>
              <h3 className="text-xl font-semibold mb-3">{step.title}</h3>
              <p className="text-slate-400">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <h2 className="text-3xl md:text-4xl font-bold text-center mb-16">
          Everything You Need
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: ImageIcon, title: "Landing Pages", desc: "AI-generated, conversion-optimized pages" },
            { icon: Sparkles, title: "Ad Creatives", desc: "Images and copy for Meta, TikTok, LinkedIn" },
            { icon: Target, title: "Campaign Manager", desc: "Plan, organize, and export ad campaigns" },
            { icon: BarChart3, title: "Lead CRM", desc: "Capture, track, and manage your leads" },
          ].map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-white/10 bg-white/5 p-6"
            >
              <feature.icon className="w-8 h-8 text-indigo-400 mb-4" />
              <h3 className="font-semibold mb-2">{feature.title}</h3>
              <p className="text-sm text-slate-400">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-4xl mx-auto px-6 py-24 text-center">
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 p-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Transform Your Marketing?
          </h2>
          <p className="text-lg text-slate-400 mb-8">
            Join thousands of businesses using AI to create high-converting campaigns.
          </p>
          <Link href="/signup">
            <Button
              size="lg"
              className="bg-indigo-600 hover:bg-indigo-700 text-lg px-8"
            >
              Get Started Free
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>Equator</span>
          </div>
          <p>&copy; {new Date().getFullYear()} Equator. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
