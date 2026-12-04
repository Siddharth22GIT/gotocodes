"use client";

import { motion } from "framer-motion";
import { FileCheck2, Sparkles, ArrowUpRight, CheckCircle2 } from "lucide-react";

export default function GotoResumeSection() {
  return (
    <section id="gotoresume" className="py-16 sm:py-24 px-4 sm:px-6 md:px-8 relative overflow-hidden">
      <div
        className="glow-orb w-[460px] h-[320px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-5 pointer-events-none"
        style={{ background: "#FFFFFF" }}
      />

      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
          className="card-glow p-7 sm:p-10 md:p-12 rounded-2xl border border-white/10 relative overflow-hidden"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <div className="badge badge-violet" style={{ display: "inline-flex" }}>
                <Sparkles size={11} />
                ATS &amp; Resume Intelligence
              </div>

              <h2
                className="text-2xl sm:text-3xl md:text-4xl font-bold text-white leading-tight"
                style={{ fontFamily: "Space Grotesk" }}
              >
                Not sure if your Resume/CV will make it?
              </h2>

              <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--mist-dim)" }}>
                Check your ATS and get intelligent suggestions tailored to your target role — built to help you fix weak spots before recruiters or automated filters screen you out.
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-neutral-300 font-mono">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-white" />
                  Role-based ATS score
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-white" />
                  Actionable improvement tips
                </span>
              </div>
            </div>

            {/* Shimmer Brand Card / CTA */}
            <div className="flex-shrink-0 flex flex-col items-start md:items-end">
              <a
                href="https://gotoresume.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative inline-flex items-center gap-3 px-6 py-4 rounded-xl border border-white/20 hover:border-white/50 bg-white/[0.04] hover:bg-white/[0.08] transition-all duration-300 shadow-[0_0_30px_rgba(255,255,255,0.06)] hover:shadow-[0_0_40px_rgba(255,255,255,0.14)]"
              >
                <div className="w-10 h-10 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-white group-hover:scale-105 transition-transform">
                  <FileCheck2 size={20} />
                </div>
                <span
                  className="shimmer-text text-xl sm:text-2xl font-bold tracking-tight"
                  style={{ fontFamily: "Space Grotesk" }}
                >
                  GotoResume
                </span>
                <ArrowUpRight
                  size={18}
                  className="text-neutral-400 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all ml-1"
                />
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
