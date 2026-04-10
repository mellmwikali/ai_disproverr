/**
 * pages/landing.tsx
 * AI Disprover marketing landing page — rebuilt with Tailwind CSS.
 * No inline <style> blocks. No hydration errors.
 */

import React, { useEffect, useRef, useState } from "react";
import Head from "next/head";

// ── Types ─────────────────────────────────────────────────────────────────────

interface PricingTier {
  id: string;
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  highlighted: boolean;
  badge?: string;
}

// ── Data ──────────────────────────────────────────────────────────────────────

const STATS = [
  { value: "99.8%", label: "Text accuracy" },
  { value: "92.8%", label: "Image accuracy" },
  { value: "92.2%", label: "Video accuracy" },
  { value: "<2s",   label: "Avg. response" },
];

const FEATURES = [
  {
    icon: "T",
    title: "Text detection",
    desc: "Identify LLM-generated prose, essays, emails and code across GPT-4, Claude, Gemini and more.",
  },
  {
    icon: "◻",
    title: "Image analysis",
    desc: "Detect synthetic imagery from DALL-E, Midjourney, Stable Diffusion and emerging generators.",
  },
  {
    icon: "▷",
    title: "Video forensics",
    desc: "Frame-level analysis of Sora, Runway, Pika and deepfake footage using R3D-18 inference.",
  },
  {
    icon: "📄",
    title: "Document scanning",
    desc: "Upload PDFs, DOCX and TXT files for full-document AI authorship analysis.",
  },
  {
    icon: "⚡",
    title: "Browser extension",
    desc: "Right-click any content on any page. Results appear as an overlay — no tab switching.",
  },
  {
    icon: "📊",
    title: "Analytics dashboard",
    desc: "Track detection history, accuracy trends and scan volume across all content types.",
  },
];

const PRICING: PricingTier[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "forever",
    description: "For individuals exploring AI detection.",
    features: [
      "50 scans per month",
      "Text & image detection",
      "Browser extension",
      "Basic results",
      "Community support",
    ],
    cta: "Get started free",
    highlighted: false,
  },
  {
    id: "pro",
    name: "Pro",
    price: "$12",
    period: "per month",
    description: "For researchers, journalists and power users.",
    features: [
      "Unlimited scans",
      "Text, image & video detection",
      "Document upload (PDF, DOCX)",
      "Full confidence breakdown",
      "Analytics dashboard",
      "Priority processing",
      "Email support",
    ],
    cta: "Start Pro trial",
    highlighted: true,
    badge: "Most popular",
  },
  {
    id: "team",
    name: "Team",
    price: "$49",
    period: "per month",
    description: "For organisations that need scale and control.",
    features: [
      "Everything in Pro",
      "Up to 10 seats",
      "API access (10k req/mo)",
      "Custom model thresholds",
      "Audit log & reporting",
      "SSO / SAML",
      "Dedicated support",
    ],
    cta: "Contact sales",
    highlighted: false,
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Select content",
    desc: "Right-click on text, an image or a video on any webpage using the browser extension, or upload directly on the website.",
  },
  {
    step: "02",
    title: "Model inference",
    desc: "Our ensemble of fine-tuned models — NeuralBERT, VisionViT, TemporalCNN — run in parallel against the content.",
  },
  {
    step: "03",
    title: "Verdict returned",
    desc: "A confidence-weighted verdict is returned in under 2 seconds, with per-model attribution scores.",
  },
];

// ── Reveal hook ───────────────────────────────────────────────────────────────

function useReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add("opacity-100", "translate-y-0");
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function Landing() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useReveal();

  return (
    <>
      <Head>
        <title>AI Disprover — Detect AI-Generated Content</title>
        <meta
          name="description"
          content="Forensic-grade detection of AI-generated text, images and video. Built for researchers, journalists and enterprises."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </Head>


      <div className="bg-[#07070c] text-[#e8e8f4] font-sans antialiased overflow-x-hidden min-h-screen">

        {/* ── Nav ── */}
        <nav
          className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-12 h-16 transition-all duration-300 ${
            scrolled
              ? "bg-[#07070c]/92 backdrop-blur-md border-b border-white/[0.06]"
              : ""
          }`}
        >
          <a href="#" className="flex items-center gap-2.5 no-underline">
            <div className="w-8 h-8 bg-[#b8ff47]/[0.08] border border-[#b8ff47]/30 rounded-lg flex items-center justify-center font-mono text-[11px] font-medium text-[#b8ff47] tracking-wide">
              AI
            </div>
            <span className="font-syne text-[15px] font-semibold text-[#e8e8f4] tracking-tight">
              AI Disprover
            </span>
          </a>

          <ul className="hidden md:flex items-center gap-8 list-none">
            <li>
              <a href="#features" className="font-mono text-[12px] text-[#6a6a90] no-underline uppercase tracking-widest hover:text-[#e8e8f4] transition-colors">
                Features
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="font-mono text-[12px] text-[#6a6a90] no-underline uppercase tracking-widest hover:text-[#e8e8f4] transition-colors">
                How it works
              </a>
            </li>
            <li>
              <a href="#pricing" className="font-mono text-[12px] text-[#6a6a90] no-underline uppercase tracking-widest hover:text-[#e8e8f4] transition-colors">
                Pricing
              </a>
            </li>
            <li>
              <a
                href="/app"
                className="font-mono text-[12px] font-medium uppercase tracking-widest px-5 py-2 bg-[#b8ff47] text-[#07070c] rounded-md hover:bg-[#d4ff80] transition-colors no-underline"
              >
                Open app →
              </a>
            </li>
          </ul>
        </nav>

        {/* ── Hero ── */}
        <div className="relative min-h-screen flex flex-col justify-center pt-28 overflow-hidden">
          {/* Background grid */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
              backgroundSize: "60px 60px",
              maskImage: "radial-gradient(ellipse 80% 60% at 50% 40%, black 30%, transparent 100%)",
              WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 40%, black 30%, transparent 100%)",
            }}
          />
          {/* Glow */}
          <div
            className="absolute -top-48 left-1/2 -translate-x-1/2 w-[800px] h-[600px] pointer-events-none"
            style={{ background: "radial-gradient(ellipse, rgba(184,255,71,0.06) 0%, transparent 70%)" }}
          />

          <div className="max-w-[1200px] mx-auto px-12 w-full">
            {/* Eyebrow */}
            <p
              className="font-mono text-[11px] text-[#b8ff47] uppercase tracking-[0.18em] mb-7 flex items-center gap-2.5 opacity-0 translate-y-4"
              style={{ animation: "fadeUp 0.7s ease 0.2s forwards" }}
            >
              <span className="block w-7 h-px bg-[#b8ff47]" />
              Forensic AI detection engine
            </p>

            {/* Headline */}
            <h1
              className="font-syne font-extrabold leading-none tracking-tighter text-[#e8e8f4] mb-8 opacity-0 translate-y-4"
              style={{
                fontSize: "clamp(48px, 7vw, 88px)",
                animation: "fadeUp 0.7s ease 0.35s forwards",
              }}
            >
              Does this content
              <br />
              belong to a{" "}
              <em className="not-italic text-[#b8ff47]">machine?</em>
            </h1>

            {/* Subheading */}
            <p
              className="text-[18px] text-[#6a6a90] max-w-[520px] leading-[1.7] mb-12 opacity-0 translate-y-4"
              style={{ animation: "fadeUp 0.7s ease 0.5s forwards" }}
            >
              AI Disprover uses an ensemble of fine-tuned models to detect AI-generated
              text, images and video — in under 2 seconds, with source attribution.
            </p>

            {/* Actions */}
            <div
              className="flex flex-wrap items-center gap-4 opacity-0 translate-y-4"
              style={{ animation: "fadeUp 0.7s ease 0.65s forwards" }}
            >
              <a
                href="/app"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#b8ff47] text-[#07070c] font-mono text-[13px] font-medium uppercase tracking-widest rounded-lg hover:bg-[#d4ff80] hover:-translate-y-px transition-all no-underline"
              >
                Start detecting free →
              </a>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/10 text-[#9a9ab8] font-mono text-[13px] uppercase tracking-widest rounded-lg hover:border-[#b8ff47] hover:text-[#b8ff47] transition-all no-underline"
              >
                See how it works
              </a>
            </div>

            {/* Stats bar */}
            <div
              className="grid grid-cols-2 md:grid-cols-4 border border-white/[0.06] rounded-xl bg-[#0e0e18] mt-20 opacity-0 translate-y-4"
              style={{ animation: "fadeUp 0.7s ease 0.8s forwards" }}
            >
              {STATS.map((s, i) => (
                <div
                  key={i}
                  className={`px-10 py-8 ${i < STATS.length - 1 ? "border-r border-b md:border-b-0 border-white/[0.06]" : ""}`}
                >
                  <div className="font-syne text-4xl font-bold text-[#b8ff47] tracking-tight leading-none mb-1.5">
                    {s.value}
                  </div>
                  <div className="font-mono text-[11px] text-[#3a3a58] uppercase tracking-widest">
                    {s.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Features ── */}
        <section id="features" className="max-w-[1200px] mx-auto px-12 pt-20 pb-28">
          <SectionLabel>Capabilities</SectionLabel>
          <h2
            className="reveal opacity-0 translate-y-5 transition-all duration-500 delay-100 font-syne font-bold tracking-tight leading-tight mb-12"
            style={{ fontSize: "clamp(32px, 4vw, 48px)" }}
          >
            Every format.
            <br />
            One instrument.
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/[0.06] border border-white/[0.06] rounded-xl overflow-hidden">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className={`reveal opacity-0 translate-y-5 transition-all duration-500 bg-[#0e0e18] hover:bg-[#161624] p-10`}
                style={{ transitionDelay: `${(i % 3) * 0.1}s` }}
              >
                <div className="w-10 h-10 bg-[#b8ff47]/[0.06] border border-[#b8ff47]/20 rounded-lg flex items-center justify-center text-[16px] font-mono font-medium text-[#b8ff47] mb-5">
                  {f.icon}
                </div>
                <div className="font-syne text-[17px] font-semibold text-[#e8e8f4] tracking-tight mb-2.5">
                  {f.title}
                </div>
                <div className="text-[14px] text-[#6a6a90] leading-[1.65]">{f.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how-it-works" className="max-w-[1200px] mx-auto px-12 py-28">
          <SectionLabel>Process</SectionLabel>
          <h2
            className="reveal opacity-0 translate-y-5 transition-all duration-500 delay-100 font-syne font-bold tracking-tight leading-tight mb-16"
            style={{ fontSize: "clamp(32px, 4vw, 48px)" }}
          >
            From content
            <br />
            to verdict.
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative">
            {/* Connector line (desktop only) */}
            <div
              className="hidden md:block absolute top-[14px] h-px opacity-30"
              style={{
                left: "calc(16.66% + 20px)",
                right: "calc(16.66% + 20px)",
                background: "linear-gradient(90deg, #7acc20, #7acc20)",
              }}
            />
            {HOW_IT_WORKS.map((s, i) => (
              <div
                key={i}
                className="reveal opacity-0 translate-y-5 transition-all duration-500"
                style={{ transitionDelay: `${i * 0.1}s` }}
              >
                <div className="font-mono text-[11px] text-[#b8ff47] tracking-widest mb-4 flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#b8ff47] flex-shrink-0" />
                  {s.step}
                </div>
                <div className="font-syne text-[20px] font-semibold text-[#e8e8f4] tracking-tight mb-3">
                  {s.title}
                </div>
                <div className="text-[14px] text-[#6a6a90] leading-[1.7]">{s.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Pricing ── */}
        <section id="pricing" className="max-w-[1200px] mx-auto px-12 py-28">
          <SectionLabel>Pricing</SectionLabel>
          <h2
            className="reveal opacity-0 translate-y-5 transition-all duration-500 delay-100 font-syne font-bold tracking-tight leading-tight mb-3"
            style={{ fontSize: "clamp(32px, 4vw, 48px)" }}
          >
            Transparent.
            <br />
            No surprises.
          </h2>
          <p className="reveal opacity-0 translate-y-5 transition-all duration-500 delay-200 text-[16px] text-[#6a6a90] mb-16">
            Start free. Upgrade when you need more.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            {PRICING.map((tier, i) => (
              <div
                key={tier.id}
                className={`reveal opacity-0 translate-y-5 transition-all duration-500 relative rounded-2xl p-10 hover:-translate-y-1 ${
                  tier.highlighted
                    ? "border border-[#b8ff47]/40 bg-[#161624] hover:border-[#b8ff47]"
                    : "border border-white/[0.06] bg-[#0e0e18] hover:border-white/10"
                }`}
                style={{ transitionDelay: `${i * 0.1}s` }}
              >
                {tier.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#b8ff47] text-[#07070c] font-mono text-[10px] font-medium uppercase tracking-widest px-3.5 py-1 rounded-full whitespace-nowrap">
                    {tier.badge}
                  </div>
                )}
                <div className="font-mono text-[11px] text-[#6a6a90] uppercase tracking-[0.12em] mb-4">
                  {tier.name}
                </div>
                <div className="font-syne text-5xl font-extrabold text-[#e8e8f4] tracking-tight leading-none mb-1">
                  {tier.price}
                </div>
                <div className="font-mono text-[11px] text-[#3a3a58] uppercase tracking-widest mb-5">
                  {tier.period}
                </div>
                <div className="text-[13px] text-[#6a6a90] leading-[1.6] mb-8 pb-8 border-b border-white/[0.06]">
                  {tier.description}
                </div>
                <ul className="flex flex-col gap-3 mb-9 list-none">
                  {tier.features.map((f, j) => (
                    <li key={j} className="flex items-start gap-2.5 text-[13px] text-[#9a9ab8] leading-snug">
                      <span className="text-[#b8ff47] font-mono text-[12px] flex-shrink-0 mt-px">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  href={tier.id === "team" ? "mailto:sales@aidisprover.dev" : "/app"}
                  className={`block text-center px-6 py-3 rounded-lg font-mono text-[12px] font-medium uppercase tracking-widest no-underline transition-all ${
                    tier.highlighted
                      ? "bg-[#b8ff47] text-[#07070c] hover:bg-[#d4ff80]"
                      : "border border-white/10 text-[#9a9ab8] hover:border-[#b8ff47] hover:text-[#b8ff47]"
                  }`}
                >
                  {tier.cta}
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA ── */}
        <div className="relative text-center py-28 px-12 overflow-hidden">
          <div
            className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[600px] h-[400px] pointer-events-none"
            style={{ background: "radial-gradient(ellipse, rgba(184,255,71,0.08) 0%, transparent 70%)" }}
          />
          <div className="max-w-[640px] mx-auto relative">
            <h2
              className="reveal opacity-0 translate-y-5 transition-all duration-500 font-syne font-extrabold text-[#e8e8f4] tracking-tight leading-tight mb-5"
              style={{ fontSize: "clamp(36px, 5vw, 56px)" }}
            >
              Stop guessing.
              <br />
              Start knowing.
            </h2>
            <p className="reveal opacity-0 translate-y-5 transition-all duration-500 delay-100 text-[16px] text-[#6a6a90] leading-[1.7] mb-10">
              Join researchers, journalists and enterprises who trust AI Disprover to verify content authenticity at scale.
            </p>
            <div className="reveal opacity-0 translate-y-5 transition-all duration-500 delay-200 flex flex-wrap justify-center gap-4">
              <a
                href="/app"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#b8ff47] text-[#07070c] font-mono text-[13px] font-medium uppercase tracking-widest rounded-lg hover:bg-[#d4ff80] hover:-translate-y-px transition-all no-underline"
              >
                Get started free →
              </a>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/10 text-[#9a9ab8] font-mono text-[13px] uppercase tracking-widest rounded-lg hover:border-[#b8ff47] hover:text-[#b8ff47] transition-all no-underline"
              >
                View pricing
              </a>
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <footer className="border-t border-white/[0.06] px-12 py-12 flex flex-col md:flex-row items-center justify-between gap-6 max-w-[1200px] mx-auto">
          <div className="font-mono text-[11px] text-[#3a3a58] uppercase tracking-widest">
            © 2026 AI Disprover. All rights reserved.
          </div>
          <ul className="flex gap-8 list-none">
            {[
              { label: "Privacy", href: "#" },
              { label: "Terms", href: "#" },
              { label: "API docs", href: "#" },
              { label: "Contact", href: "mailto:hello@aidisprover.dev" },
            ].map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  className="font-mono text-[11px] text-[#3a3a58] no-underline uppercase tracking-widest hover:text-[#b8ff47] transition-colors"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </footer>
      </div>

    </>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="reveal opacity-0 translate-y-5 transition-all duration-500 font-mono text-[11px] text-[#b8ff47] uppercase tracking-[0.16em] mb-4 flex items-center gap-2">
      <span className="block w-5 h-px bg-[#b8ff47]" />
      {children}
    </p>
  );
}
