"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import ShootingStars from "@/components/ui/ShootingStars";
import SiteHeader from "@/components/layout/SiteHeader";
import Footer from "@/components/layout/Footer";
import HeroSection from "@/components/sections/HeroSection";
import ModulesSection from "@/components/sections/ModulesSection";
import ResourcesSection from "@/components/sections/ResourcesSection";
import ShortVideosSection from "@/components/sections/ShortVideosSection";
import GotoResumeSection from "@/components/sections/GotoResumeSection";
import PricingSection from "@/components/sections/PricingSection";
import AboutSection from "@/components/sections/AboutSection";

import ModuleAddModal from "@/components/admin/ModuleAddModal";
import ResourceAddModal from "@/components/admin/ResourceAddModal";
import ResourceTypeModal from "@/components/admin/ResourceTypeModal";
import ShortVideoAddModal from "@/components/admin/ShortVideoAddModal";
import AnnouncementModal from "@/components/admin/AnnouncementModal";
import AdminQuickBar from "@/components/admin/AdminQuickBar";
import api from "@/lib/api";

export default function Home() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [modules, setModules] = useState<any[]>([]);
  const [resourceTypes, setResourceTypes] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [shortVideos, setShortVideos] = useState<any[]>([]);
  const [loadingModules, setLoadingModules] = useState(true);
  const [loadingResources, setLoadingResources] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [settings, setSettings] = useState({
    basicPriceINR: 149,
    premiumPriceINR: 349,
    aboutText: "5+ years in CSE lived the hard way so yours doesn't have to be.",
  });

  // Admin Modals State
  const [isAddModuleOpen, setIsAddModuleOpen] = useState(false);
  const [isAddResourceOpen, setIsAddResourceOpen] = useState(false);
  const [isAddTypeOpen, setIsAddTypeOpen] = useState(false);
  const [isAddVideoOpen, setIsAddVideoOpen] = useState(false);
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);

  const fetchContent = () => {
    api
      .get("/modules")
      .then((res) => {
        if (Array.isArray(res.data)) setModules(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingModules(false));

    api
      .get("/resource-types")
      .then((res) => {
        if (Array.isArray(res.data)) setResourceTypes(res.data);
      })
      .catch(() => {});

    api
      .get("/resources")
      .then((res) => {
        if (Array.isArray(res.data)) setResources(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingResources(false));

    api
      .get("/shortvideos")
      .then((res) => {
        if (Array.isArray(res.data)) setShortVideos(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingVideos(false));

    api
      .get("/settings")
      .then((res) => {
        if (res.data) setSettings(res.data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchContent();
  }, [user?.id, user?.tier]);

  const handleAddModule = (newModule: any) => {
    setModules((prev) => [newModule, ...prev]);
  };

  const handleAddResource = (newResource: any) => {
    setResources((prev) => [newResource, ...prev]);
  };

  const handleAddResourceType = (newType: any) => {
    setResourceTypes((prev) => [...prev, newType]);
  };

  const handleDeleteResourceType = async (type: any) => {
    if (type?._id) {
      try {
        await api.delete(`/admin/resource-types/${type._id}`);
      } catch (err) {}
    }
    setResourceTypes((prev) => prev.filter((t) => (type?._id ? t._id !== type._id : t.slug !== type.slug)));
  };

  const handleAddVideo = (newVideo: any) => {
    setShortVideos((prev) => [newVideo, ...prev]);
  };

  return (
    <div className="min-h-screen bg-[var(--ink-900)] text-[var(--mist)] selection:bg-white/20 selection:text-white relative">
      {/* Background shooting stars canvas */}
      <ShootingStars />

      {/* Unified Header: Announcement Bar + Navigation */}
      <SiteHeader />

      {/* Main Content */}
      <main className="relative z-10">
        <HeroSection />

        <ModulesSection
          modules={modules}
          loading={loadingModules}
          onOpenAdd={isAdmin ? () => setIsAddModuleOpen(true) : undefined}
        />

        <ResourcesSection
          resources={resources}
          resourceTypes={resourceTypes}
          loading={loadingResources}
          onOpenAddResource={isAdmin ? () => setIsAddResourceOpen(true) : undefined}
          onOpenAddType={isAdmin ? () => setIsAddTypeOpen(true) : undefined}
          onDeleteType={isAdmin ? handleDeleteResourceType : undefined}
        />

        <ShortVideosSection
          videos={shortVideos}
          loading={loadingVideos}
          onOpenAddVideo={isAdmin ? () => setIsAddVideoOpen(true) : undefined}
        />

        <GotoResumeSection />

        <PricingSection settings={settings} onPaymentSuccess={fetchContent} />

        <AboutSection settings={settings} />
      </main>

      {/* Footer */}
      <Footer />

      {/* Admin Floating Quick Studio Bar — only visible to admins */}
      {isAdmin && (
        <AdminQuickBar
          onOpenAddModule={() => setIsAddModuleOpen(true)}
          onOpenAddResource={() => setIsAddResourceOpen(true)}
          onOpenAddType={() => setIsAddTypeOpen(true)}
          onOpenAddVideo={() => setIsAddVideoOpen(true)}
          onOpenAnnouncement={() => setIsAnnouncementOpen(true)}
        />
      )}

      {/* Admin Modals */}
      <ModuleAddModal
        open={isAddModuleOpen}
        onClose={() => setIsAddModuleOpen(false)}
        onAdded={handleAddModule}
      />

      <ResourceAddModal
        open={isAddResourceOpen}
        onClose={() => setIsAddResourceOpen(false)}
        onAdded={handleAddResource}
        resourceTypes={resourceTypes}
        onOpenAddTypeModal={() => {
          setIsAddResourceOpen(false);
          setIsAddTypeOpen(true);
        }}
      />

      <ResourceTypeModal
        open={isAddTypeOpen}
        onClose={() => setIsAddTypeOpen(false)}
        onAdded={handleAddResourceType}
      />

      <ShortVideoAddModal
        open={isAddVideoOpen}
        onClose={() => setIsAddVideoOpen(false)}
        onAdded={handleAddVideo}
      />

      <AnnouncementModal
        open={isAnnouncementOpen}
        onClose={() => setIsAnnouncementOpen(false)}
        onAdded={() => {}}
      />
    </div>
  );
}
