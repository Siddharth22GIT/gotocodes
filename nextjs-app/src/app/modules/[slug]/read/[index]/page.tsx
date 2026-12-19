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

export default function ModuleCapsuleReaderPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const indexParam = params?.index as string;
  const capsuleIdx = Number(indexParam);

  const { user, loading: authLoading } = useAuth();
  const [moduleData, setModuleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    api
      .get(`/modules/${slug}`)
      .then((res) => setModuleData(res.data || null))
      .catch(() => setModuleData(null))
      .finally(() => setLoading(false));
  }, [slug, user?.id, user?.tier]);

  const isGated = !authLoading && !user;
  const capsule =
    Number.isInteger(capsuleIdx) && capsuleIdx >= 0
      ? moduleData?.readingMaterials?.[capsuleIdx] || null
      : null;
  const isLocked = Boolean(moduleData?.locked || capsule?.locked);
  const embedUrl = capsule?.fileUrl ? toReadOnlyEmbedUrl(capsule.fileUrl) : "";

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
            href={`/modules/${slug}`}
            className="text-xs text-neutral-400 hover:text-white flex items-center gap-1.5 transition-colors flex-shrink-0"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">{moduleData?.title || "Module"}</span>
          </Link>
          <span className="text-white/20">/</span>
          <h1
            className="text-xs sm:text-sm font-bold text-white truncate"
            style={{ fontFamily: "Space Grotesk" }}
          >
            {capsule?.title || "Loading capsule..."}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {Number.isInteger(capsuleIdx) && capsuleIdx >= 0 && (
            <span className="hidden sm:inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300">
              Capsule #{capsuleIdx + 1}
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
            <p className="text-xs text-neutral-400 font-mono">Opening capsule...</p>
          </div>
        ) : !moduleData || !capsule ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <FileText size={36} className="text-neutral-500 mb-3 opacity-50" />
            <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "Space Grotesk" }}>
              Reading Capsule Not Found
            </h2>
            <p className="text-xs text-neutral-400 mb-5">
              This reading material may have been removed or is unavailable.
            </p>
            <Link href={`/modules/${slug}`}>
              <Button3D size="sm" variant="primary">
                Back to Module
              </Button3D>
            </Link>
          </div>
        ) : isLocked || !embedUrl || embedUrl === "#" ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 mb-4">
              <Lock size={22} />
            </div>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "Space Grotesk" }}>
              {moduleData.tier === "premium" ? "Premium" : "Basic"} Plan Required
            </h2>
            <p className="text-xs text-neutral-400 max-w-md mb-6">
              Upgrade your GotoCodes account to read this module&apos;s capsules in full-screen mode.
            </p>
            <Link href="/#pricing">
              <Button3D size="md" variant="primary">
                <Crown size={15} className="mr-1.5" />
                Upgrade to Unlock
              </Button3D>
            </Link>
          </div>
        ) : (
          <iframe
            src={embedUrl}
            title={capsule.title}
            className="absolute inset-0 w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
            referrerPolicy="no-referrer"
          />
        )}
      </main>
    </div>
  );
}
