"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Menu, X, Zap, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/context/AuthContext";
import Button3D from "@/components/ui/Button3D";
import ProfileModal, { getPersona } from "@/components/ui/ProfileModal";

const NAV_LINKS = [
  { label: "Modules", href: "/#modules" },
  { label: "Resources", href: "/#resources" },
  { label: "Videos", href: "/#videos" },
  { label: "Pricing", href: "/#pricing" },
  { label: "About", href: "/#about" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const handleLogout = () => {
    logout();
    router.push("/");
    setOpen(false);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "navbar-blur shadow-lg" : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between">
        {/* Brand Wordmark */}
        <Link
          href="/"
          className="flex items-center group flex-shrink-0"
        >
          <span className="font-bold text-xl tracking-tight text-white group-hover:text-neutral-300 transition-colors" style={{ fontFamily: "Space Grotesk" }}>
            gotocodes
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[var(--mist-dim)] hover:text-[var(--mist)] hover:bg-white/5 transition-all duration-200"
              style={{ fontFamily: "JetBrains Mono" }}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Desktop Auth */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <div className="relative">
              {(() => {
                const persona = getPersona(user);
                const isAdmin = user.role === "admin" || user.email === "admin@gotocodes.dev";
                return (
                  <button
                    type="button"
                    onClick={() => setProfileOpen((p) => !p)}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-full hover:bg-white/10 border border-white/10 hover:border-white/30 transition-all text-sm group"
                    title="Open Profile"
                  >
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs transition-transform group-hover:scale-110"
                      style={{
                        border: `1.5px solid ${persona.border}`,
                        boxShadow: persona.glow,
                        background: persona.bgGradient,
                      }}
                    >
                      <span>{persona.icon}</span>
                    </div>
                    <span className="text-white font-medium text-xs flex items-center gap-1" style={{ fontFamily: "Space Grotesk" }}>
                      {user.name.split(" ")[0]}
                      {isAdmin && <span className="text-[10px] text-amber-400 font-bold">👑</span>}
                    </span>
                    <ChevronDown
                      size={12}
                      className={`text-neutral-400 transition-transform duration-200 ${profileOpen ? "rotate-180 text-white" : ""}`}
                    />
                  </button>
                );
              })()}

              <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
            </div>
          ) : (
            <>
              <Link href="/login">
                <span className="text-sm text-[var(--mist-dim)] hover:text-[var(--mist)] transition-colors px-3 py-2"
                  style={{ fontFamily: "JetBrains Mono" }}>
                  Log in
                </span>
              </Link>
              <Link href="/register">
                <Button3D size="sm">
                  <Zap size={14} />
                  Join now
                </Button3D>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2 text-[var(--mist-dim)] hover:text-[var(--mist)] transition-colors"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          <AnimatePresence mode="wait">
            <motion.div key={open ? "close" : "open"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
              {open ? <X size={22} /> : <Menu size={22} />}
            </motion.div>
          </AnimatePresence>
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="md:hidden navbar-blur border-t border-white/5"
          >
            <div className="max-w-7xl mx-auto px-5 py-4 flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="px-4 py-3 rounded-lg text-sm text-[var(--mist-dim)] hover:text-[var(--mist)] hover:bg-white/5 transition-all"
                  style={{ fontFamily: "JetBrains Mono" }}
                >
                  {link.label}
                </a>
              ))}
              <div className="flex gap-3 pt-3 border-t border-white/5 mt-2">
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setProfileOpen(true);
                      }}
                      className="flex-1"
                    >
                      <Button3D size="sm" variant="ghost" className="w-full">
                        {user.role === "admin" ? "👑 Admin Profile" : "👤 My Profile"}
                      </Button3D>
                    </button>
                    <Button3D size="sm" variant="ghost" onClick={handleLogout}>Log out</Button3D>
                  </>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setOpen(false)}>
                      <Button3D size="sm" variant="ghost">Log in</Button3D>
                    </Link>
                    <Link href="/register" onClick={() => setOpen(false)}>
                      <Button3D size="sm">Join now</Button3D>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Profile Popup */}
      <div className="md:hidden">
        <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} isMobile={true} />
      </div>
    </header>
  );
}
