"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, Lock, Crown, FileText } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AuthGateModal from "@/components/ui/AuthGateModal";
import Button3D from "@/components/ui/Button3D";
import api from "@/lib/api";

function toReadOnlyEmbedUrl(rawUrl: string): string {
  if (!rawUrl) return "";
  const url = rawUrl.trim();

  // Google Drive file link -> /preview (read-only embed)
  const driveFileMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveFileMatch?.[1]) {
    return `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`;
  }
  const driveOpenMatch = url.match(/drive\.google\.com\/open\?id=([^&]+)/i);
  if (driveOpenMatch?.[1]) {
    return `https://drive.google.com/file/d/${driveOpenMatch[1]}/preview`;
  }

  // Google Docs / Sheets / Slides -> /preview
  const gDocsMatch = url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([^/]+)/i);
  if (gDocsMatch?.[1] && gDocsMatch?.[2]) {
    return `https://docs.google.com/${gDocsMatch[1]}/d/${gDocsMatch[2]}/preview`;
  }

  // YouTube -> embed
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?/]+)/i);
  if (ytMatch?.[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }

  // Direct PDF -> hide toolbar/download controls
  if (/\.pdf(\?.*)?$/i.test(url)) {
    return url.includes("#") ? url : `${url}#toolbar=0&navpanes=0&scrollbar=1`;
  }

  return url;
}

export default function ResourceReaderPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const { user, loading: authLoading } = useAuth();

  const [resource, setResource] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get(`/resources/${id}`)
      .then((res) => setResource(res.data || null))
      .catch(() => setResource(null))
      .finally(() => setLoading(false));
  }, [id, user?.id, user?.tier]);

  const isGated = !authLoading && !user;
  const embedUrl = resource?.fileUrl ? toReadOnlyEmbedUrl(resource.fileUrl) : "";

  return (
    <div
      className="fixed inset-0 w-full h-dvh bg-[#050505] text-white flex flex-col overflow-hidden"
      onContextMenu={(e) => e.preventDefault()}
    >
      <AuthGateModal open={isGated} onClose={() => router.push("/")} />

      {/* Slim Full-Width Reader Top Bar */}
      <header className="h-12 px-3 sm:px-6 border-b border-white/10 bg-[#0A0A0A] flex items-center justify-between gap-3 flex-shrink-0 z-30">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            href="/#resources"
            className="text-xs text-neutral-400 hover:text-white flex items-center gap-1.5 transition-colors flex-shrink-0"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Resources</span>
          </Link>
          <span className="text-white/20">/</span>
          <h1
            className="text-xs sm:text-sm font-bold text-white truncate"
            style={{ fontFamily: "Space Grotesk" }}
          >
            {resource?.title || "Loading resource..."}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {resource?.category && (
            <span className="hidden sm:inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300">
              {resource.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-[10px] sm:text-[11px] font-mono text-neutral-200">
            <Eye size={12} /> Read-Only
          </span>
        </div>
      </header>

      {/* Full-Screen Reader Body */}
      <main className="flex-1 min-h-0 w-full relative bg-black">
        {loading || authLoading ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            <p className="text-xs text-neutral-400 font-mono">Opening reader...</p>
          </div>
        ) : !resource ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <FileText size={36} className="text-neutral-500 mb-3 opacity-50" />
            <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "Space Grotesk" }}>
              Resource Not Found
            </h2>
            <p className="text-xs text-neutral-400 mb-5">
              This resource may have been removed or is unavailable.
            </p>
            <Link href="/#resources">
              <Button3D size="sm" variant="primary">
                Back to Resources
              </Button3D>
            </Link>
          </div>
        ) : resource.locked || !embedUrl || embedUrl === "#" ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 mb-4">
              <Lock size={22} />
            </div>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "Space Grotesk" }}>
              {resource.tier === "premium" ? "Premium" : "Basic"} Plan Required
            </h2>
            <p className="text-xs text-neutral-400 max-w-md mb-6">
              Upgrade your GotoCodes account to read this resource in full-screen mode.
            </p>
            <Link href="/#pricing">
              <Button3D size="md" variant="primary">
                <Crown size={15} className="mr-1.5" />
                Upgrade to Unlock
              </Button3D>
            </Link>
          </div>
        ) : (
          <div className="relative w-full h-full">
            <iframe
              src={embedUrl}
              title={resource.title}
              width="100%"
              height="100%"
              className="block w-full h-full border-0"
              style={{ width: "100%", height: "100%" }}
              sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
              referrerPolicy="no-referrer"
            />
            {/* Opaque shield hiding & blocking Google Drive's top-right pop-out button */}
            <div
              className="absolute top-1 right-2 w-16 h-14 z-20 rounded-md bg-[#191919] cursor-default select-none"
              aria-hidden="true"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
}
