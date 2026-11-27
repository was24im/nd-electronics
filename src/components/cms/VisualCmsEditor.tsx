"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  GripVertical,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ExternalLink,
  Save,
  History,
  Upload,
  CheckCircle2,
  Pencil,
  Copy,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";

interface CmsSection {
  id: string;
  pageId: string;
  type: string;
  title: string;
  subtitle: string | null;
  sortOrder: number;
  isVisible: boolean;
  isDraft: boolean;
  content: Record<string, unknown>;
  styles: Record<string, unknown>;
}

interface CmsRevision {
  id: string;
  version: number;
  label: string | null;
  createdAt: string;
  createdBy?: { name: string } | null;
}

interface CmsPage {
  id: string;
  title: string;
  slug: string;
  isSystem: boolean;
  status: string;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImage: string | null;
  canonicalUrl: string | null;
  includeInSitemap: boolean;
  sections: CmsSection[];
  revisions: CmsRevision[];
}

interface BlogPostItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  coverImage: string | null;
  categoryId: string | null;
  status: string;
  publishedAt: string | null;
  scheduledFor: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  category?: { id: string; name: string } | null;
}

interface MediaItem {
  id: string;
  title: string;
  url: string;
  fileType: string;
  folder: string;
  createdAt: string;
}

interface TestimonialItem {
  id: string;
  customerName: string;
  roleOrCompany: string | null;
  rating: number;
  content: string;
  isVisible: boolean;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  isVisible: boolean;
}

function SortableSectionRow({
  section,
  selected,
  onSelect,
  onToggleVisibility,
  onDelete,
}: {
  section: CmsSection;
  selected: boolean;
  onSelect: () => void;
  onToggleVisibility: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: section.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`flex items-center justify-between gap-2 rounded-xl border p-3 cursor-pointer transition-colors ${
        selected
          ? "border-blue-600 bg-blue-50/70"
          : "border-slate-200 bg-white hover:bg-slate-50"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="cursor-grab text-slate-400 hover:text-slate-700 p-1"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px]">
              {section.type}
            </Badge>
            {!section.isVisible && (
              <Badge variant="secondary" className="text-[10px]">
                Hidden
              </Badge>
            )}
          </div>
          <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
            {section.title}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
        <Button
          size="icon"
          variant="ghost"
          onClick={onToggleVisibility}
          title={section.isVisible ? "Hide section" : "Show section"}
        >
          {section.isVisible ? (
            <Eye className="h-4 w-4 text-slate-600" />
          ) : (
            <EyeOff className="h-4 w-4 text-slate-400" />
          )}
        </Button>
        <Button size="icon" variant="ghost" onClick={onDelete} title="Delete section">
          <Trash2 className="h-4 w-4 text-red-500" />
        </Button>
      </div>
    </div>
  );
}

const SECTION_TYPES = [
  "HERO",
  "ABOUT",
  "PRODUCTS",
  "SERVICES",
  "WHY_CHOOSE_US",
  "TESTIMONIALS",
  "BLOG_PREVIEW",
  "FAQ",
  "TEAM",
  "ACHIEVEMENTS",
  "CONTACT_CTA",
  "CUSTOM_HTML",
];

export function VisualCmsEditor({
  initialPages,
  initialPosts,
  initialCategories,
  initialMedia,
  initialTestimonials,
  initialFaqs,
  initialSettings,
}: {
  initialPages: CmsPage[];
  initialPosts: BlogPostItem[];
  initialCategories: Array<{ id: string; name: string }>;
  initialMedia: MediaItem[];
  initialTestimonials: TestimonialItem[];
  initialFaqs: FaqItem[];
  initialSettings: Record<string, unknown>;
}) {
  const [pages, setPages] = useState<CmsPage[]>(initialPages);
  const [selectedPageId, setSelectedPageId] = useState<string>(initialPages[0]?.id || "");
  const selectedPage = pages.find((p) => p.id === selectedPageId) || pages[0];
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    selectedPage?.sections[0]?.id || ""
  );

  const selectedSection = selectedPage?.sections.find(
    (s) => s.id === selectedSectionId
  );

  // Page creation modal
  const [newPageOpen, setNewPageOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");

  // Section creation modal
  const [newSecOpen, setNewSecOpen] = useState(false);
  const [newSecType, setNewSecType] = useState("BANNER");
  const [newSecTitle, setNewSecTitle] = useState("");
  const [newSecSubtitle, setNewSecSubtitle] = useState("");

  // Section editor draft state
  const [secTitle, setSecTitle] = useState(selectedSection?.title || "");
  const [secSubtitle, setSecSubtitle] = useState(selectedSection?.subtitle || "");
  const [secBg, setSecBg] = useState(
    String(selectedSection?.styles?.bgColor || "#ffffff")
  );
  const [secText, setSecText] = useState(
    String(selectedSection?.styles?.textColor || "#0f172a")
  );
  const [secAccent, setSecAccent] = useState(
    String(selectedSection?.styles?.accentColor || "#2563eb")
  );
  const [secContentJson, setSecContentJson] = useState(
    JSON.stringify(selectedSection?.content || {}, null, 2)
  );
  const [secPrimaryCtaText, setSecPrimaryCtaText] = useState(
    String(selectedSection?.content?.primaryCtaText || "")
  );
  const [secPrimaryCtaUrl, setSecPrimaryCtaUrl] = useState(
    String(selectedSection?.content?.primaryCtaUrl || "")
  );
  const [secImageUrl, setSecImageUrl] = useState(
    String(selectedSection?.content?.imageUrl || "")
  );

  // SEO state
  const [metaTitle, setMetaTitle] = useState(selectedPage?.metaTitle || "");
  const [metaDesc, setMetaDesc] = useState(selectedPage?.metaDescription || "");
  const [ogImage, setOgImage] = useState(selectedPage?.ogImage || "");
  const [canonicalUrl, setCanonicalUrl] = useState(selectedPage?.canonicalUrl || "");
  const [includeSitemap, setIncludeSitemap] = useState(
    selectedPage?.includeInSitemap ?? true
  );

  // Blogs
  const [posts, setPosts] = useState<BlogPostItem[]>(initialPosts);
  const [categories] = useState(initialCategories);
  const [blogModalOpen, setBlogModalOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [blogTitle, setBlogTitle] = useState("");
  const [blogExcerpt, setBlogExcerpt] = useState("");
  const [blogContent, setBlogContent] = useState("");
  const [blogCover, setBlogCover] = useState("");
  const [blogCatId, setBlogCatId] = useState("");
  const [blogStatus, setBlogStatus] = useState("PUBLISHED");
  const [blogSchedule, setBlogSchedule] = useState("");

  // Media
  const [media, setMedia] = useState<MediaItem[]>(initialMedia);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Testimonials & FAQs
  const [testimonials, setTestimonials] =
    useState<TestimonialItem[]>(initialTestimonials);
  const [faqs, setFaqs] = useState<FaqItem[]>(initialFaqs);
  const [tName, setTName] = useState("");
  const [tRole, setTRole] = useState("");
  const [tContent, setTContent] = useState("");
  const [fQuestion, setFQuestion] = useState("");
  const [fAnswer, setFAnswer] = useState("");

  // Branding
  const [branding, setBranding] = useState({
    companyName: String(initialSettings.companyName || "ND Electronics"),
    tagline: String(initialSettings.tagline || ""),
    logoUrl: String(initialSettings.logoUrl || ""),
    faviconUrl: String(initialSettings.faviconUrl || ""),
    primaryColor: String(initialSettings.primaryColor || "#0f172a"),
    accentColor: String(initialSettings.accentColor || "#2563eb"),
    phone: String(initialSettings.phone || ""),
    email: String(initialSettings.email || ""),
    whatsappNumber: String(initialSettings.whatsappNumber || ""),
    headerConfig: JSON.stringify(initialSettings.headerConfig || {}, null, 2),
    footerConfig: JSON.stringify(initialSettings.footerConfig || {}, null, 2),
    socialLinks: JSON.stringify(initialSettings.socialLinks || {}, null, 2),
  });

  const sensors = useSensors(useSensor(PointerSensor));

  function syncSectionForm(sec: CmsSection) {
    setSelectedSectionId(sec.id);
    setSecTitle(sec.title);
    setSecSubtitle(sec.subtitle || "");
    setSecBg(String(sec.styles?.bgColor || "#ffffff"));
    setSecText(String(sec.styles?.textColor || "#0f172a"));
    setSecAccent(String(sec.styles?.accentColor || "#2563eb"));
    setSecPrimaryCtaText(String(sec.content?.primaryCtaText || ""));
    setSecPrimaryCtaUrl(String(sec.content?.primaryCtaUrl || ""));
    setSecImageUrl(String(sec.content?.imageUrl || ""));
    setSecContentJson(JSON.stringify(sec.content || {}, null, 2));
  }

  function selectPage(page: CmsPage) {
    setSelectedPageId(page.id);
    setMetaTitle(page.metaTitle || "");
    setMetaDesc(page.metaDescription || "");
    setOgImage(page.ogImage || "");
    setCanonicalUrl(page.canonicalUrl || "");
    setIncludeSitemap(page.includeInSitemap);
    if (page.sections[0]) {
      syncSectionForm(page.sections[0]);
    } else {
      setSelectedSectionId("");
    }
  }

  async function refreshPages() {
    const res = await fetch("/api/cms/pages");
    if (res.ok) {
      const data = await res.json();
      setPages(data.pages);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    if (!selectedPage) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = selectedPage.sections.findIndex((s) => s.id === active.id);
    const newIndex = selectedPage.sections.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(selectedPage.sections, oldIndex, newIndex);
    setPages((prev) =>
      prev.map((p) => (p.id === selectedPage.id ? { ...p, sections: reordered } : p))
    );

    const res = await fetch("/api/cms/sections/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: reordered.map((s) => s.id) }),
    });
    if (res.ok) {
      toast.success("Section order saved");
    } else {
      toast.error("Failed to save section order");
    }
  }

  async function handleSaveSection() {
    if (!selectedSection) return;
    let parsedContent: Record<string, unknown> = {};
    try {
      parsedContent = JSON.parse(secContentJson || "{}");
    } catch {
      toast.error("Invalid JSON in Advanced Content block");
      return;
    }

    if (secPrimaryCtaText) parsedContent.primaryCtaText = secPrimaryCtaText;
    if (secPrimaryCtaUrl) parsedContent.primaryCtaUrl = secPrimaryCtaUrl;
    if (secImageUrl) parsedContent.imageUrl = secImageUrl;

    const res = await fetch("/api/cms/sections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedSection.id,
        title: secTitle,
        subtitle: secSubtitle,
        styles: { bgColor: secBg, textColor: secText, accentColor: secAccent },
        content: parsedContent,
      }),
    });

    if (res.ok) {
      const { section } = await res.json();
      setPages((prev) =>
        prev.map((p) =>
          p.id === selectedPage.id
            ? {
                ...p,
                sections: p.sections.map((s) => (s.id === section.id ? section : s)),
              }
            : p
        )
      );
      toast.success("Section saved! Changes live on preview/website.");
    } else {
      toast.error("Failed to save section");
    }
  }

  async function toggleSectionVisibility(sec: CmsSection) {
    const res = await fetch("/api/cms/sections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sec.id, isVisible: !sec.isVisible }),
    });
    if (res.ok) {
      setPages((prev) =>
        prev.map((p) =>
          p.id === selectedPage.id
            ? {
                ...p,
                sections: p.sections.map((s) =>
                  s.id === sec.id ? { ...s, isVisible: !sec.isVisible } : s
                ),
              }
            : p
        )
      );
      toast.success(sec.isVisible ? "Section hidden" : "Section enabled");
    }
  }

  async function deleteSection(id: string) {
    const res = await fetch(`/api/cms/sections?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setPages((prev) =>
        prev.map((p) =>
          p.id === selectedPage.id
            ? { ...p, sections: p.sections.filter((s) => s.id !== id) }
            : p
        )
      );
      toast.success("Section removed");
    }
  }

  async function handleAddSection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPage) return;
    const res = await fetch("/api/cms/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pageId: selectedPage.id,
        type: newSecType,
        title: newSecTitle,
        subtitle: newSecSubtitle,
      }),
    });
    if (res.ok) {
      const { section } = await res.json();
      setPages((prev) =>
        prev.map((p) =>
          p.id === selectedPage.id
            ? { ...p, sections: [...p.sections, section] }
            : p
        )
      );
      syncSectionForm(section);
      setNewSecOpen(false);
      setNewSecTitle("");
      setNewSecSubtitle("");
      toast.success("Section added");
    }
  }

  async function handleCreatePage(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/cms/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newPageTitle, slug: newPageSlug }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not create page");
      return;
    }
    setPages((prev) => [...prev, data.page]);
    selectPage(data.page);
    setNewPageOpen(false);
    setNewPageTitle("");
    setNewPageSlug("");
    toast.success(`Created custom page /p/${data.page.slug}`);
  }

  async function handlePublishOrSeo(nextStatus?: string) {
    if (!selectedPage) return;
    const res = await fetch(`/api/cms/pages/${selectedPage.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus || selectedPage.status,
        metaTitle,
        metaDescription: metaDesc,
        ogImage,
        canonicalUrl,
        includeInSitemap: includeSitemap,
        saveRevision: true,
      }),
    });
    if (res.ok) {
      await refreshPages();
      toast.success(
        nextStatus === "PUBLISHED"
          ? "Page published & revision snapshot saved!"
          : "Page settings & SEO updated!"
      );
    } else {
      const d = await res.json();
      toast.error(d.error || "Update failed");
    }
  }

  async function handleRestoreRevision(revId: string) {
    if (!selectedPage) return;
    const res = await fetch(`/api/cms/pages/${selectedPage.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreRevisionId: revId }),
    });
    if (res.ok) {
      await refreshPages();
      toast.success("Restored page to selected revision");
    }
  }

  function getPreviewUrl(page: CmsPage) {
    if (page.slug === "home") return "/?preview=1";
    if (["about", "contact", "blog"].includes(page.slug)) {
      return `/${page.slug}?preview=1`;
    }
    return `/p/${page.slug}?preview=1`;
  }

  // Blog handlers
  function openBlogModal(post?: BlogPostItem) {
    if (post) {
      setEditingPostId(post.id);
      setBlogTitle(post.title);
      setBlogExcerpt(post.excerpt || "");
      setBlogContent(post.content);
      setBlogCover(post.coverImage || "");
      setBlogCatId(post.categoryId || "");
      setBlogStatus(post.status);
      setBlogSchedule(
        post.scheduledFor ? post.scheduledFor.slice(0, 16) : ""
      );
    } else {
      setEditingPostId(null);
      setBlogTitle("");
      setBlogExcerpt("");
      setBlogContent("");
      setBlogCover("");
      setBlogCatId(categories[0]?.id || "");
      setBlogStatus("PUBLISHED");
      setBlogSchedule("");
    }
    setBlogModalOpen(true);
  }

  async function saveBlog(e: React.FormEvent) {
    e.preventDefault();
    const method = editingPostId ? "PATCH" : "POST";
    const res = await fetch("/api/cms/blogs", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingPostId,
        title: blogTitle,
        excerpt: blogExcerpt,
        content: blogContent,
        coverImage: blogCover,
        categoryId: blogCatId || null,
        status: blogStatus,
        scheduledFor: blogSchedule || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to save blog post");
      return;
    }
    if (editingPostId) {
      setPosts((prev) => prev.map((p) => (p.id === data.post.id ? data.post : p)));
    } else {
      setPosts((prev) => [data.post, ...prev]);
    }
    setBlogModalOpen(false);
    toast.success("Blog post saved");
  }

  async function deleteBlog(id: string) {
    const res = await fetch(`/api/cms/blogs?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== id));
      toast.success("Blog post deleted");
    }
  }

  async function uploadMedia(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "cms");
      const res = await fetch("/api/cms/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Upload failed");
      } else {
        setMedia((prev) => [data.asset, ...prev]);
        toast.success("Media uploaded to library");
      }
    } finally {
      setUploadingMedia(false);
      e.target.value = "";
    }
  }

  async function deleteMedia(id: string) {
    const res = await fetch(`/api/cms/media?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMedia((prev) => prev.filter((m) => m.id !== id));
      toast.success("Media asset deleted");
    }
  }

  async function addTestimonial(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/cms/extras", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "testimonial",
        customerName: tName,
        roleOrCompany: tRole,
        content: tContent,
        rating: 5,
      }),
    });
    if (res.ok) {
      const { item } = await res.json();
      setTestimonials((prev) => [...prev, item]);
      setTName("");
      setTRole("");
      setTContent("");
      toast.success("Testimonial added");
    }
  }

  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/cms/extras", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "faq",
        question: fQuestion,
        answer: fAnswer,
      }),
    });
    if (res.ok) {
      const { item } = await res.json();
      setFaqs((prev) => [...prev, item]);
      setFQuestion("");
      setFAnswer("");
      toast.success("FAQ added");
    }
  }

  async function saveBranding(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/cms/extras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "branding",
          ...branding,
          headerConfig: JSON.parse(branding.headerConfig || "{}"),
          footerConfig: JSON.parse(branding.footerConfig || "{}"),
          socialLinks: JSON.parse(branding.socialLinks || "{}"),
        }),
      });
      if (res.ok) toast.success("Global branding & navigation updated!");
      else toast.error("Failed to save branding");
    } catch {
      toast.error("Invalid JSON in header, footer, or social links config");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Visual Website CMS Studio
          </h1>
          <p className="text-sm text-slate-500">
            Drag-and-drop section builder, live preview, blogs, media library, and SEO controls.
          </p>
        </div>
        {selectedPage && (
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <a href={getPreviewUrl(selectedPage)} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" /> Preview Page
              </a>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                handlePublishOrSeo(
                  selectedPage.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"
                )
              }
            >
              {selectedPage.status === "PUBLISHED" ? "Move to Draft" : "Publish Page"}
            </Button>
            <Button onClick={() => handlePublishOrSeo("PUBLISHED")}>
              <CheckCircle2 className="h-4 w-4" /> Publish & Snapshot
            </Button>
          </div>
        )}
      </div>

      <Tabs defaultValue="builder">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="builder">Visual Page Builder</TabsTrigger>
          <TabsTrigger value="blogs">Blog Manager ({posts.length})</TabsTrigger>
          <TabsTrigger value="media">Media Library ({media.length})</TabsTrigger>
          <TabsTrigger value="extras">Testimonials & FAQs</TabsTrigger>
          <TabsTrigger value="branding">Global Site & Branding</TabsTrigger>
        </TabsList>

        {/* TAB 1: VISUAL PAGE BUILDER */}
        <TabsContent value="builder" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPage(p)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    selectedPage?.id === p.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {p.title}{" "}
                  <span className="ml-1 text-[10px] opacity-75">({p.status})</span>
                </button>
              ))}
            </div>
            <Button size="sm" variant="outline" onClick={() => setNewPageOpen(true)}>
              <Plus className="h-4 w-4" /> New Custom Page
            </Button>
          </div>

          {selectedPage && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left: Draggable Section List */}
              <div className="lg:col-span-5 space-y-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <div>
                      <CardTitle className="text-base">
                        Page Sections ({selectedPage.sections.length})
                      </CardTitle>
                      <CardDescription>
                        Drag rows to reorder sections on /{selectedPage.slug}
                      </CardDescription>
                    </div>
                    <Button size="sm" onClick={() => setNewSecOpen(true)}>
                      <Plus className="h-4 w-4" /> Add Section
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={selectedPage.sections.map((s) => s.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        {selectedPage.sections.map((sec) => (
                          <SortableSectionRow
                            key={sec.id}
                            section={sec}
                            selected={selectedSection?.id === sec.id}
                            onSelect={() => syncSectionForm(sec)}
                            onToggleVisibility={() => toggleSectionVisibility(sec)}
                            onDelete={() => deleteSection(sec.id)}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                  </CardContent>
                </Card>

                {/* SEO & Revisions Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">SEO & Version History</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-1">
                      <Label>Meta Title</Label>
                      <Input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>Meta Description</Label>
                      <Textarea
                        rows={2}
                        value={metaDesc}
                        onChange={(e) => setMetaDesc(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>OG Image URL</Label>
                        <Input value={ogImage} onChange={(e) => setOgImage(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Canonical URL</Label>
                        <Input
                          value={canonicalUrl}
                          onChange={(e) => setCanonicalUrl(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <Label>Include in Sitemap.xml</Label>
                      <Switch checked={includeSitemap} onCheckedChange={setIncludeSitemap} />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => handlePublishOrSeo()}
                    >
                      <Save className="h-4 w-4" /> Save SEO Metadata
                    </Button>

                    {selectedPage.revisions?.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <History className="h-3.5 w-3.5" /> Revisions
                        </div>
                        {selectedPage.revisions.slice(0, 4).map((rev) => (
                          <div
                            key={rev.id}
                            className="flex items-center justify-between text-xs rounded-lg bg-slate-50 px-2.5 py-1.5"
                          >
                            <div>
                              <span className="font-semibold">v{rev.version}</span> •{" "}
                              {rev.label || "Snapshot"}
                              <div className="text-[10px] text-slate-500">
                                {formatDateTime(rev.createdAt)}
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRestoreRevision(rev.id)}
                            >
                              Restore
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right: Selected Section Visual Editor */}
              <div className="lg:col-span-7">
                {selectedSection ? (
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div>
                        <CardTitle>Edit {selectedSection.type} Section</CardTitle>
                        <CardDescription>
                          Customize heading, copy, colors, images, and CTA buttons.
                        </CardDescription>
                      </div>
                      <Button onClick={handleSaveSection}>
                        <Save className="h-4 w-4" /> Save Section
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1.5">
                        <Label>Section Heading</Label>
                        <Input
                          value={secTitle}
                          onChange={(e) => setSecTitle(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Subtitle / Description</Label>
                        <Textarea
                          rows={3}
                          value={secSubtitle}
                          onChange={(e) => setSecSubtitle(e.target.value)}
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                          <Label>Background Color</Label>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              value={secBg}
                              onChange={(e) => setSecBg(e.target.value)}
                              className="h-9 w-11 rounded border border-slate-200 cursor-pointer"
                            />
                            <Input value={secBg} onChange={(e) => setSecBg(e.target.value)} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label>Text Color</Label>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              value={secText}
                              onChange={(e) => setSecText(e.target.value)}
                              className="h-9 w-11 rounded border border-slate-200 cursor-pointer"
                            />
                            <Input
                              value={secText}
                              onChange={(e) => setSecText(e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label>Accent Color</Label>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              value={secAccent}
                              onChange={(e) => setSecAccent(e.target.value)}
                              className="h-9 w-11 rounded border border-slate-200 cursor-pointer"
                            />
                            <Input
                              value={secAccent}
                              onChange={(e) => setSecAccent(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label>Primary CTA Text</Label>
                          <Input
                            placeholder="e.g. Request Quote"
                            value={secPrimaryCtaText}
                            onChange={(e) => setSecPrimaryCtaText(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Primary CTA URL</Label>
                          <Input
                            placeholder="/contact"
                            value={secPrimaryCtaUrl}
                            onChange={(e) => setSecPrimaryCtaUrl(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Banner / Section Image URL</Label>
                        <Input
                          placeholder="https://... or /uploads/..."
                          value={secImageUrl}
                          onChange={(e) => setSecImageUrl(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label>Structured Content JSON (Items, Stats, Highlights, HTML)</Label>
                        <Textarea
                          rows={10}
                          className="font-mono text-xs"
                          value={secContentJson}
                          onChange={(e) => setSecContentJson(e.target.value)}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-12 text-center text-sm text-slate-500">
                      Select a section from the left or add a new section to edit.
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: BLOG MANAGER */}
        <TabsContent value="blogs" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">Blog Articles</h2>
            <Button onClick={() => openBlogModal()}>
              <Plus className="h-4 w-4" /> Write Blog Post
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <Card key={post.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <Badge
                      variant={
                        post.status === "PUBLISHED"
                          ? "success"
                          : post.status === "SCHEDULED"
                          ? "warning"
                          : "secondary"
                      }
                    >
                      {post.status}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {post.category?.name || "Uncategorized"}
                    </span>
                  </div>
                  <CardTitle className="text-base mt-2">{post.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-slate-600 line-clamp-2">{post.excerpt}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <Button size="sm" variant="outline" onClick={() => openBlogModal(post)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteBlog(post.id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TAB 3: MEDIA LIBRARY */}
        <TabsContent value="media" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Media & Document Library</h2>
              <p className="text-xs text-slate-500">
                Upload images or PDFs (stored in Cloudinary when configured, or local public uploads).
              </p>
            </div>
            <label className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer">
              <Upload className="h-4 w-4" />
              {uploadingMedia ? "Uploading..." : "Upload Asset"}
              <input
                type="file"
                className="hidden"
                accept="image/*,.pdf"
                onChange={uploadMedia}
                disabled={uploadingMedia}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {media.map((m) => (
              <Card key={m.id} className="overflow-hidden">
                {m.fileType === "IMAGE" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt={m.title} className="h-36 w-full object-cover" />
                ) : (
                  <div className="h-36 flex items-center justify-center bg-slate-100 text-xs font-semibold text-slate-600">
                    DOCUMENT / PDF
                  </div>
                )}
                <CardContent className="p-3 space-y-2">
                  <div className="text-xs font-semibold truncate">{m.title}</div>
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(m.url);
                        toast.success("URL copied");
                      }}
                    >
                      <Copy className="h-3 w-3" /> Copy URL
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteMedia(m.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {media.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No uploaded assets yet. Click Upload Asset to add banners, logos, or documents.
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 4: TESTIMONIALS & FAQS */}
        <TabsContent value="extras" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer Testimonials</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={addTestimonial} className="space-y-2.5 border-b pb-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    required
                    placeholder="Customer Name"
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                  />
                  <Input
                    placeholder="Role / Company"
                    value={tRole}
                    onChange={(e) => setTRole(e.target.value)}
                  />
                </div>
                <Textarea
                  required
                  rows={2}
                  placeholder="Testimonial quote..."
                  value={tContent}
                  onChange={(e) => setTContent(e.target.value)}
                />
                <Button type="submit" size="sm">
                  Add Testimonial
                </Button>
              </form>
              <div className="space-y-2">
                {testimonials.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-start justify-between gap-2 rounded-lg border p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold">{t.customerName}</div>
                      <div className="text-slate-500">{t.roleOrCompany}</div>
                      <p className="mt-1 text-slate-700">{t.content}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await fetch(`/api/cms/extras?kind=testimonial&id=${t.id}`, {
                          method: "DELETE",
                        });
                        setTestimonials((prev) => prev.filter((x) => x.id !== t.id));
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Frequently Asked Questions (FAQs)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={addFaq} className="space-y-2.5 border-b pb-4">
                <Input
                  required
                  placeholder="Question"
                  value={fQuestion}
                  onChange={(e) => setFQuestion(e.target.value)}
                />
                <Textarea
                  required
                  rows={2}
                  placeholder="Answer"
                  value={fAnswer}
                  onChange={(e) => setFAnswer(e.target.value)}
                />
                <Button type="submit" size="sm">
                  Add FAQ
                </Button>
              </form>
              <div className="space-y-2">
                {faqs.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-start justify-between gap-2 rounded-lg border p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold">{f.question}</div>
                      <p className="mt-1 text-slate-600">{f.answer}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await fetch(`/api/cms/extras?kind=faq&id=${f.id}`, {
                          method: "DELETE",
                        });
                        setFaqs((prev) => prev.filter((x) => x.id !== f.id));
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: GLOBAL SITE BRANDING */}
        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Global Header, Footer, Brand Colors & Social Links</CardTitle>
              <CardDescription>
                Changes update the live public website navigation, theme, and footer immediately.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveBranding} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Company Name</Label>
                    <Input
                      value={branding.companyName}
                      onChange={(e) =>
                        setBranding({ ...branding, companyName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Tagline</Label>
                    <Input
                      value={branding.tagline}
                      onChange={(e) => setBranding({ ...branding, tagline: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Logo URL</Label>
                    <Input
                      value={branding.logoUrl}
                      onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>WhatsApp Number (with country code)</Label>
                    <Input
                      value={branding.whatsappNumber}
                      onChange={(e) =>
                        setBranding({ ...branding, whatsappNumber: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Primary Brand Color</Label>
                    <Input
                      value={branding.primaryColor}
                      onChange={(e) =>
                        setBranding({ ...branding, primaryColor: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Accent Color</Label>
                    <Input
                      value={branding.accentColor}
                      onChange={(e) =>
                        setBranding({ ...branding, accentColor: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="space-y-1">
                    <Label>Header Config (JSON)</Label>
                    <Textarea
                      rows={6}
                      className="font-mono text-xs"
                      value={branding.headerConfig}
                      onChange={(e) =>
                        setBranding({ ...branding, headerConfig: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Footer Config (JSON)</Label>
                    <Textarea
                      rows={6}
                      className="font-mono text-xs"
                      value={branding.footerConfig}
                      onChange={(e) =>
                        setBranding({ ...branding, footerConfig: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Social Media Links (JSON)</Label>
                    <Textarea
                      rows={6}
                      className="font-mono text-xs"
                      value={branding.socialLinks}
                      onChange={(e) =>
                        setBranding({ ...branding, socialLinks: e.target.value })
                      }
                    />
                  </div>
                </div>
                <Button type="submit">
                  <Save className="h-4 w-4" /> Save Global Website Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      <Dialog open={newPageOpen} onOpenChange={setNewPageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Custom Website Page</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreatePage} className="space-y-4">
            <div className="space-y-1">
              <Label>Page Title</Label>
              <Input
                required
                placeholder="e.g. Solar Solutions"
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>URL Slug (/p/slug)</Label>
              <Input
                required
                placeholder="solar-solutions"
                value={newPageSlug}
                onChange={(e) => setNewPageSlug(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Create Page</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={newSecOpen} onOpenChange={setNewSecOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Website Section</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddSection} className="space-y-4">
            <div className="space-y-1">
              <Label>Section Type</Label>
              <NativeSelect
                value={newSecType}
                onChange={(e) => setNewSecType(e.target.value)}
              >
                {SECTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Heading</Label>
              <Input
                required
                value={newSecTitle}
                onChange={(e) => setNewSecTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Subtitle</Label>
              <Textarea
                rows={2}
                value={newSecSubtitle}
                onChange={(e) => setNewSecSubtitle(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Add Section</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={blogModalOpen} onOpenChange={setBlogModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingPostId ? "Edit Blog Post" : "Create Blog Post"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={saveBlog} className="space-y-3">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input
                required
                value={blogTitle}
                onChange={(e) => setBlogTitle(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Category</Label>
                <NativeSelect
                  value={blogCatId}
                  onChange={(e) => setBlogCatId(e.target.value)}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Publish Status</Label>
                <NativeSelect
                  value={blogStatus}
                  onChange={(e) => setBlogStatus(e.target.value)}
                >
                  <option value="DRAFT">Draft</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="PUBLISHED">Published</option>
                </NativeSelect>
              </div>
            </div>
            {blogStatus === "SCHEDULED" && (
              <div className="space-y-1">
                <Label>Schedule Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={blogSchedule}
                  onChange={(e) => setBlogSchedule(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1">
              <Label>Cover Image URL</Label>
              <Input
                placeholder="https://..."
                value={blogCover}
                onChange={(e) => setBlogCover(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Excerpt</Label>
              <Textarea
                rows={2}
                value={blogExcerpt}
                onChange={(e) => setBlogExcerpt(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Article Content</Label>
              <Textarea
                required
                rows={7}
                value={blogContent}
                onChange={(e) => setBlogContent(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Save Article</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
