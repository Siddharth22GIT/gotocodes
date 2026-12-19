"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, BookOpen, PenTool, Plus, Lock, X, ArrowRight, Eye } from "lucide-react";
import GlowCard from "@/components/ui/GlowCard";
import Modal from "@/components/ui/Modal";
import AuthGateModal from "@/components/ui/AuthGateModal";
import { useAuth } from "@/context/AuthContext";

interface Resource {
  _id: string;
  title: string;
  description: string;
  bannerUrl?: string;
  coverImage?: string;
  category: string;
  resourceType: string;
  fileUrl: string;
  tier?: string;
  price?: number;
  isSellable?: boolean;
}

interface ResourceType {
  _id?: string;
  slug: string;
  name: string;
  icon: string;
  color: string;
}

interface ResourcesSectionProps {
  resources: Resource[];
  resourceTypes: ResourceType[];
  onOpenAddResource?: () => void;
  onOpenAddType?: () => void;
  onDeleteType?: (type: ResourceType) => void;
}

const TypeIcon = ({ icon, color, size = 16 }: { icon: string; color: string; size?: number }) => {
  const props = { size, style: { color } };
  if (icon === "book-open") return <BookOpen {...props} />;
  if (icon === "pen-tool") return <PenTool {...props} />;
  return <FileText {...props} />;
};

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

export default function ResourcesSection({
  resources,
  resourceTypes,
  onOpenAddResource,
  onOpenAddType,
  onDeleteType,
}: ResourcesSectionProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [gateOpen, setGateOpen] = useState(false);
  const [activeType, setActiveType] = useState("all");
  const [readingResource, setReadingResource] = useState<Resource | null>(null);

  const types = resourceTypes;
  const filtered = activeType === "all" ? resources : resources.filter((r) => r.resourceType === activeType);

  function handleOpenResource(resource: Resource & { locked?: boolean }) {
    if (!user) {
      setGateOpen(true);
      return;
    }
    if (resource.locked || !resource.fileUrl || resource.fileUrl === "#") {
      if (resource.locked) {
        router.push("/#pricing");
      }
      return;
    }
    setReadingResource(resource);
  }

  function handleDeleteTypeClick(e: React.MouseEvent, type: ResourceType) {
    e.stopPropagation();
    if (!onDeleteType) return;
    if (!confirm(`Delete the "${type.name}" resource type?`)) return;
    if (activeType === type.slug) {
      setActiveType("all");
    }
    onDeleteType(type);
  }

  const embedUrl = readingResource ? toReadOnlyEmbedUrl(readingResource.fileUrl) : "";

  return (
    <section id="resources" className="py-16 sm:py-24 px-4 sm:px-6 md:px-8 relative overflow-hidden">
      <div
        className="glow-orb w-[400px] h-[300px] top-20 right-0 opacity-5 pointer-events-none"
        style={{ background: "#FFFFFF" }}
      />

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-8 sm:mb-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6"
        >
          <div>
            <div className="badge badge-violet mb-4">
              <BookOpen size={11} />
              Resources
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-3 sm:mb-4" style={{ fontFamily: "Space Grotesk" }}>
              Everything you{" "}
              <span className="text-white">need.</span>
            </h2>
            <p className="text-sm sm:text-lg max-w-2xl" style={{ color: "var(--mist-dim)" }}>
              PDFs, eBooks, handwritten notes — segregated by category so you can read what you need right here in seconds.
            </p>
          </div>

          {onOpenAddResource && (
            <button
              onClick={onOpenAddResource}
              className="self-start md:self-auto px-4 py-2.5 rounded-md font-semibold text-sm bg-white text-black hover:bg-neutral-200 border border-white transition-all flex items-center gap-2 shadow-sm"
            >
              <Plus size={16} />
              Add Resource
            </button>
          )}
        </motion.div>

        {/* Type Selector Tabs */}
        <div className="flex flex-wrap items-center gap-2.5 mb-10">
          <button
            onClick={() => setActiveType("all")}
            className={`type-chip !rounded-md ${activeType === "all" ? "type-chip-active" : ""}`}
          >
            <span className="text-xs">✨</span>
            All Resources ({resources.length})
          </button>
          {types.map((type) => {
            const count = resources.filter((r) => r.resourceType === type.slug).length;
            return (
              <div
                key={type.slug}
                className={`type-chip !rounded-md group/chip flex items-center gap-1.5 ${
                  activeType === type.slug ? "type-chip-active" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveType(type.slug)}
                  className="flex items-center gap-2 text-left"
                >
                  <TypeIcon icon={type.icon} color={activeType === type.slug ? "#FFFFFF" : "#888888"} size={14} />
                  <span>
                    {type.name} {count > 0 && `(${count})`}
                  </span>
                </button>
                {onDeleteType && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteTypeClick(e, type)}
                    className="ml-1 p-0.5 rounded hover:bg-red-500/20 text-neutral-400 hover:text-red-400 transition-colors"
                    title={`Delete "${type.name}" type`}
                    aria-label={`Delete ${type.name} type`}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}

          {onOpenAddType && (
            <button
              onClick={onOpenAddType}
              className="px-3.5 py-2 rounded-md text-xs font-semibold border border-dashed border-white/20 hover:border-white text-white/70 hover:text-white transition-all flex items-center gap-1.5 bg-white/[0.03]"
              title="Add a new category / resource type"
            >
              <Plus size={13} />
              Add Type
            </button>
          )}
        </div>

        {/* Resource Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeType}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 w-full"
          >
            {filtered.map((resource, i) => {
              const isLocked = Boolean(user && (resource as any).locked);
              return (
                <motion.div
                  key={resource._id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.06 }}
                  className="w-full min-w-0 flex flex-col"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenResource(resource as any)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenResource(resource as any);
                      }
                    }}
                    className="w-full h-full text-left cursor-pointer focus:outline-none group"
                  >
                    <GlowCard noPadding className="w-full h-full min-w-0 flex flex-col overflow-hidden rounded-xl border border-white/10 group-hover:border-white/30 transition-all">
                      {/* Banner */}
                      <div className="relative h-40 w-full overflow-hidden bg-neutral-900 flex-shrink-0">
                        {resource.bannerUrl || resource.coverImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resource.bannerUrl || resource.coverImage}
                            alt={resource.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-neutral-900">
                            <TypeIcon
                              icon={types.find((t) => t.slug === resource.resourceType)?.icon || "file-text"}
                              color="#CCCCCC"
                              size={36}
                            />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[var(--ink-700)] to-transparent" />
                        <div className="absolute top-3 left-3 max-w-[65%]">
                          <span className="badge badge-violet text-[10px] truncate max-w-full">
                            <TypeIcon
                              icon={types.find((t) => t.slug === resource.resourceType)?.icon || "file-text"}
                              color="#FFFFFF"
                              size={9}
                            />
                            <span className="truncate">
                              {types.find((t) => t.slug === resource.resourceType)?.name || resource.resourceType}
                            </span>
                          </span>
                        </div>
                        {resource.tier && resource.tier !== "free" && (
                          <div className="absolute top-3 right-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border backdrop-blur-md ${
                                resource.tier === "premium"
                                  ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                                  : "bg-white/15 border-white/30 text-white"
                              }`}
                            >
                              {(resource as any).locked && <Lock size={10} />}
                              {resource.tier}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h3
                              className="font-bold leading-snug group-hover:text-white transition-colors line-clamp-2 min-w-0"
                              style={{ fontFamily: "Space Grotesk" }}
                            >
                              {resource.title}
                            </h3>
                          </div>
                          <p className="text-sm mb-4 line-clamp-2 min-w-0" style={{ color: "var(--mist-dim)" }}>
                            {resource.description || "Handpicked resource to boost your learning."}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 pt-3 border-t border-white/5 mt-auto">
                          <span
                            className="text-xs px-2 py-1 rounded truncate max-w-[140px]"
                            style={{
                              fontFamily: "JetBrains Mono",
                              background: "rgba(255,255,255,0.06)",
                              color: "var(--mist-dim)",
                            }}
                          >
                            {resource.category}
                          </span>
                          <span className="ml-auto px-3 py-1 rounded-md text-xs font-semibold bg-white/10 group-hover:bg-white text-white group-hover:!text-black border border-white/15 group-hover:border-white transition-all flex items-center gap-1.5 flex-shrink-0">
                            {isLocked ? (
                              <>
                                <Lock size={12} /> Unlock ({resource.tier})
                              </>
                            ) : (
                              <>
                                <Eye size={12} /> Read
                                <ArrowRight
                                  size={12}
                                  className="transition-transform group-hover:translate-x-0.5"
                                />
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </GlowCard>
                  </div>
                </motion.div>
              );
            })}

            {filtered.length === 0 && (
              <div className="col-span-full text-center py-16" style={{ color: "var(--mist-dim)" }}>
                <FileText size={36} className="mx-auto mb-4 opacity-30" />
                <p style={{ fontFamily: "JetBrains Mono" }}>
                  No {types.find((t) => t.slug === activeType)?.name || ""} resources yet
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Read-Only In-App Resource Viewer Modal */}
      <Modal
        open={Boolean(readingResource)}
        onClose={() => setReadingResource(null)}
        title={readingResource?.title || "Resource Reader"}
        size="xl"
      >
        {readingResource && (
          <div className="space-y-3" onContextMenu={(e) => e.preventDefault()}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 font-mono">
                <Eye size={12} /> Read-Only Mode
              </span>
              <span className="font-mono text-neutral-500">{readingResource.category}</span>
            </div>

            <div className="w-full h-[70vh] rounded-xl overflow-hidden border border-white/10 bg-black relative">
              <iframe
                src={embedUrl}
                title={readingResource.title}
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}
      </Modal>

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} />
    </section>
  );
}
