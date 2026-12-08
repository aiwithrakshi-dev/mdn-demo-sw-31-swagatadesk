// Design and developed by https://www.mydesignnexus.in/
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Globe2,
  MessageCircle,
  Moon,
  Phone,
  Play,
  Sparkles,
  Sun,
} from "lucide-react";
import { SwagataLogo } from "@/components/SwagataUI";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/contexts/ThemeContext";
import { APP_NAME } from "@shared/swagata";

type PreviewLang = "en" | "kn" | "hi";
type IndustryTab = "clinic" | "salon" | "gym";

const PREVIEW_SCRIPTS: Record<
  PreviewLang,
  {
    label: string;
    customerMsg: string;
    aiReply: string;
    confirmMsg: string;
    finalReply: string;
    service: string;
    staff: string;
    slot: string;
    customer: string;
  }
> = {
  en: {
    label: "English",
    customerMsg: "Hi, I need a teeth cleaning tomorrow morning.",
    aiReply:
      "I can help with Teeth Cleaning (30 min, ₹1,200). Tomorrow we have 10:00 AM with Dr. Meera Nair and 11:30 AM with Dr. Karthik Rao. Which works better?",
    confirmMsg: "10:00 AM works. Name is Rohan Kulkarni, 9845011223.",
    finalReply:
      "Booked! Teeth Cleaning with Dr. Meera Nair tomorrow at 10:00 AM. You'll receive a reminder 24 hours and 2 hours before.",
    service: "Teeth Cleaning",
    staff: "Dr. Meera Nair",
    slot: "Tomorrow · 10:00 AM",
    customer: "Rohan Kulkarni",
  },
  kn: {
    label: "ಕನ್ನಡ",
    customerMsg: "ನಮಸ್ಕಾರ, ನಾಳೆ ಬೆಳಗ್ಗೆ ಹಲ್ಲು ಶುಚಿಗೊಳಿಸುವಿಕೆಗೆ ಸಮಯ ಬೇಕು.",
    aiReply:
      "ಖಂಡಿತ! Teeth Cleaning (30 ನಿಮಿಷ, ₹1,200) ಗೆ ನಾಳೆ ಬೆಳಗ್ಗೆ 10:00 AM (ಡಾ. ಮೀರಾ ನಾಯರ್) ಮತ್ತು 11:30 AM ಲಭ್ಯವಿದೆ. ಯಾವ ಸಮಯ ಬೇಕು?",
    confirmMsg: "10:00 AM ಸರಿ. ಹೆಸರು ರೋಹನ್ ಕುಲಕರ್ಣಿ, 9845011223.",
    finalReply:
      "ನಿಮ್ಮ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಆಗಿದೆ! ನಾಳೆ 10:00 AM ಗೆ ಡಾ. ಮೀರಾ ನಾಯರ್ ಅವರೊಂದಿಗೆ. 2 ಗಂಟೆ ಮುಂಚೆ ನೆನಪಿಸುವ ಸಂದೇಶ ಕಳುಹಿಸುತ್ತೇವೆ.",
    service: "Teeth Cleaning",
    staff: "Dr. Meera Nair",
    slot: "Tomorrow · 10:00 AM",
    customer: "Rohan Kulkarni",
  },
  hi: {
    label: "हिन्दी",
    customerMsg: "नमस्ते, मुझे कल सुबह दांतों की सफाई के लिए अपॉइंटमेंट चाहिए।",
    aiReply:
      "जी बिल्कुल! Teeth Cleaning (30 मिनट, ₹1,200) के लिए कल सुबह 10:00 AM (डॉ. मीरा नायर) और 11:30 AM उपलब्ध हैं। कौन-सा समय ठीक रहेगा?",
    confirmMsg: "10:00 AM ठीक है। नाम रोहन कुलकर्णी, 9845011223।",
    finalReply:
      "आपकी बुकिंग पक्की हो गई है! कल सुबह 10:00 AM डॉ. मीरा नायर के साथ। 2 घंटे पहले आपको रिमाइंडर भेजा जाएगा।",
    service: "Teeth Cleaning",
    staff: "Dr. Meera Nair",
    slot: "Tomorrow · 10:00 AM",
    customer: "Rohan Kulkarni",
  },
};

const INDUSTRIES: Record<
  IndustryTab,
  {
    name: string;
    demoName: string;
    slug: string;
    terminology: string;
    services: Array<{ name: string; duration: string; price: string }>;
    highlights: string[];
  }
> = {
  clinic: {
    name: "Clinics & Dental Studios",
    demoName: "Kaveri Dental Studio",
    slug: "kaveri-dental",
    terminology: "Patients · Doctors · Consultations",
    services: [
      { name: "Routine Dental Checkup", duration: "30 min", price: "₹500" },
      { name: "Teeth Cleaning & Scaling", duration: "30 min", price: "₹1,200" },
      { name: "Root Canal Consultation", duration: "45 min", price: "₹800" },
      { name: "Emergency Toothache Visit", duration: "30 min", price: "₹700" },
    ],
    highlights: [
      "Assigns patients to the right doctor based on service and working hours",
      "Escalates urgent pain or clinical questions straight to the front desk",
      "Sends 24-hour and 2-hour appointment reminders while respecting quiet hours",
    ],
  },
  salon: {
    name: "Salons & Skin Lounges",
    demoName: "Mallige Hair and Skin Lounge",
    slug: "mallige-lounge",
    terminology: "Clients · Stylists · Treatments",
    services: [
      { name: "Haircut & Blowdry", duration: "45 min", price: "₹900" },
      { name: "Global Hair Colour", duration: "90 min", price: "₹3,200" },
      { name: "Hydra Glow Facial", duration: "60 min", price: "₹2,400" },
      { name: "Keratin Smoothing", duration: "120 min", price: "₹5,500" },
    ],
    highlights: [
      "Prevents overlapping stylist chairs with real buffer time between treatments",
      "Answers pricing, duration, and parking FAQs without interrupting stylists",
      "Handles late-night WhatsApp and Instagram booking requests automatically",
    ],
  },
  gym: {
    name: "Gyms & Fitness Studios",
    demoName: "Ironline Fitness Hub",
    slug: "ironline-fitness",
    terminology: "Members · Trainers · Sessions",
    services: [
      { name: "1-on-1 Personal Training", duration: "60 min", price: "₹1,200" },
      { name: "Free Trial Assessment", duration: "45 min", price: "₹0" },
      { name: "Strength & Conditioning", duration: "60 min", price: "₹1,000" },
      { name: "Mobility & Recovery", duration: "45 min", price: "₹800" },
    ],
    highlights: [
      "Books free trial assessments and 1-on-1 trainer sessions in seconds",
      "Lets members reschedule or cancel with one message so slots reopen fast",
      "Follows up on missed calls automatically so leads never go cold",
    ],
  },
};

const FAQS = [
  {
    q: "Do I need WhatsApp Business API or telephony keys to try Swagata Desk?",
    a: "No. Everything runs out of the box with built-in simulated WhatsApp, SMS, email, and voice call logs so your team can test the full front-desk workflow immediately. Channel adapters are cleanly separated when you are ready to connect live providers.",
  },
  {
    q: "How does the AI receptionist avoid double-booking?",
    a: "Every booking runs through a deterministic availability engine backed by your business hours, holidays, staff schedules, service durations, and buffers, with database-level locking so two customers can never claim the same slot.",
  },
  {
    q: "Which languages are supported right now?",
    a: "Swagata Desk detects and responds naturally in English, Kannada (ಕನ್ನಡ), and Hindi (हिन्दी), including transliterated messages, while keeping your internal calendar and notes organised for your team.",
  },
  {
    q: "What happens if a customer asks something sensitive or wants a human?",
    a: "The conversation is immediately flagged as Needs human, an urgent notification appears in your top bar, and the AI pauses so your front desk can take over with the full transcript in front of them.",
  },
  {
    q: "Is there a card or payment required to get started?",
    a: "No. All plans are free during early access with no credit card required. You can sign up and configure your workspace in under five minutes.",
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const [lang, setLang] = useState<PreviewLang>("en");
  const [bookedPreview, setBookedPreview] = useState(true);
  const [industry, setIndustry] = useState<IndustryTab>("clinic");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [videoStarted, setVideoStarted] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const RECORDED_VIDEOS = [
    {
      id: "full",
      title: "Complete All-Features Walkthrough",
      subtitle: "All 8 features in audio-visual sync: AI Chat, Dashboard, Inbox, Calendar, Calls, Reminders & Analytics",
      duration: "1:51",
      src: "/videos/swagata-desk-demo.mp4",
      poster: "/videos/swagata-desk-poster.jpg",
      chapters: [
        { label: "Overview", time: 0, display: "0:00" },
        { label: "Multilingual AI Chat", time: 12.83, display: "0:13" },
        { label: "Front Desk Dashboard", time: 28.42, display: "0:28" },
        { label: "Unified Inbox", time: 40.85, display: "0:41" },
        { label: "Appointments Calendar", time: 58.0, display: "0:58" },
        { label: "Calls & Recovery", time: 68.07, display: "1:08" },
        { label: "AI Studio & Reminders", time: 78.82, display: "1:19" },
        { label: "Analytics & Contact", time: 91.73, display: "1:32" },
      ],
    },
    {
      id: "chat-inbox",
      title: "Multilingual AI Booking & Unified Inbox",
      subtitle: "English, Kannada & Hindi booking chat + WhatsApp/Instagram Needs Human handoffs",
      duration: "0:52",
      src: "/videos/swagata-ai-booking-inbox.mp4",
      poster: "/videos/swagata-ai-booking-poster.jpg",
      chapters: [
        { label: "Multilingual AI Chat", time: 0, display: "0:00" },
        { label: "Unified Inbox & Handoff", time: 15.59, display: "0:16" },
        { label: "Analytics & Contact", time: 32.74, display: "0:33" },
      ],
    },
    {
      id: "ops-analytics",
      title: "Calendar, Missed Calls, Reminders & Analytics",
      subtitle: "Conflict-free scheduling, missed-call follow-ups, 24h/2h reminders & revenue ROI",
      duration: "0:53",
      src: "/videos/swagata-calendar-calls-analytics.mp4",
      poster: "/videos/swagata-ops-analytics-poster.jpg",
      chapters: [
        { label: "Appointments Calendar", time: 0, display: "0:00" },
        { label: "Calls & Recovery", time: 10.07, display: "0:10" },
        { label: "AI Studio & Reminders", time: 20.82, display: "0:21" },
        { label: "Analytics & Contact", time: 33.73, display: "0:34" },
      ],
    },
  ];

  const currentVideo = RECORDED_VIDEOS[selectedVideoIdx];
  const VIDEO_CHAPTERS = currentVideo.chapters;

  const selectVideo = (idx: number, autoplay = false) => {
    setSelectedVideoIdx(idx);
    setActiveChapter(0);
    setVideoStarted(autoplay);
    setTimeout(() => {
      const el = videoRef.current;
      if (el) {
        el.load();
        if (autoplay) el.play().catch(() => {});
      }
    }, 40);
  };

  const jumpToChapter = (idx: number, seconds: number) => {
    setActiveChapter(idx);
    setVideoStarted(true);
    const el = videoRef.current;
    if (el) {
      el.currentTime = seconds;
      el.play().catch(() => {});
    }
  };

  const script = PREVIEW_SCRIPTS[lang];
  const ind = INDUSTRIES[industry];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <SwagataLogo />
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--ink-2)]">
            <a href="#product-video" className="hover:text-[var(--ink)] transition-colors">
              Watch demo
            </a>
            <a href="#how-it-works" className="hover:text-[var(--ink)] transition-colors">
              How it works
            </a>
            <a href="#industries" className="hover:text-[var(--ink)] transition-colors">
              Industries
            </a>
            <a href="#plans" className="hover:text-[var(--ink)] transition-colors">
              Plans
            </a>
            <a href="#faq" className="hover:text-[var(--ink)] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleTheme?.()}
              aria-label="Toggle color theme"
              className="p-2 rounded-[8px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/signup">Start free</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-18 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink-2)]">
              <Globe2 className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>English · ಕನ್ನಡ · हिन्दी</span>
            </div>

            <h1 className="text-[36px] sm:text-[42px] font-semibold leading-[1.12] tracking-[-0.025em] text-[var(--ink)]">
              Your front desk, answering every message, day and night.
            </h1>

            <p className="text-base sm:text-lg text-[var(--ink-2)] leading-relaxed max-w-[54ch]">
              {APP_NAME} replies to customer messages and missed calls in English, Kannada, and Hindi, books real appointments without double-booking, sends timely reminders, and keeps your team in full control.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" asChild>
                <Link to="/signup">
                  Start free <ArrowRight className="h-4 w-4 ml-1.5" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/login?demo=clinic">Try the live demo</Link>
              </Button>
            </div>

            <p className="text-xs text-[var(--ink-2)]">
              Free during early access · No card required · Built for clinics, salons, and gyms
            </p>
          </div>

          {/* Right Interactive Product Proof */}
          <div className="lg:col-span-6">
            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-sm">
              {/* Language Switcher Header */}
              <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)]/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>Live AI receptionist preview</span>
                </div>
                <div className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
                  {(["en", "kn", "hi"] as PreviewLang[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setLang(code);
                        setBookedPreview(true);
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded-[6px] transition-colors ${
                        lang === code
                          ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                          : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {PREVIEW_SCRIPTS[code].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chat Thread */}
              <div className="p-4 space-y-3 text-sm">
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-[12px] rounded-tr-[4px] bg-[var(--surface-2)] px-3.5 py-2.5 text-[var(--ink)]">
                    {script.customerMsg}
                  </div>
                </div>

                <div className="flex justify-start">
                  <div className="max-w-[86%] rounded-[12px] rounded-tl-[4px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)]">
                    <div className="text-[11px] font-medium text-[var(--primary)] mb-1">
                      Swagata Desk AI · 1 sec
                    </div>
                    {script.aiReply}
                  </div>
                </div>

                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-[12px] rounded-tr-[4px] bg-[var(--surface-2)] px-3.5 py-2.5 text-[var(--ink)]">
                    {script.confirmMsg}
                  </div>
                </div>

                {bookedPreview && (
                  <div className="flex justify-start">
                    <div className="max-w-[86%] rounded-[12px] rounded-tl-[4px] border border-[var(--primary)]/30 bg-[var(--primary)]/8 px-3.5 py-2.5 text-[var(--ink)]">
                      {script.finalReply}
                    </div>
                  </div>
                )}
              </div>

              {/* Synced Calendar Confirmation Strip */}
              <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--surface-2)]/50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-8 w-8 rounded-[8px] bg-[var(--primary)]/12 text-[var(--primary)] flex items-center justify-center shrink-0">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ink)] truncate">
                      {script.service} · {script.customer}
                    </div>
                    <div className="text-xs text-[var(--ink-2)]">
                      {script.slot} · {script.staff}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--success)]/12 border border-[var(--success)]/25 px-2 py-0.5 text-xs font-medium text-[var(--success)]">
                  <Check className="h-3.5 w-3.5" /> Confirmed on calendar
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Walkthrough Video Section */}
      <section id="product-video" className="border-t border-[var(--border)] bg-[var(--surface)]/70 py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--primary)] mb-3">
                <Play className="h-3 w-3 fill-current" />
                <span>Recorded product videos · {currentVideo.duration}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
                See Swagata Desk in action
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--ink-2)]">
                {currentVideo.subtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-end shrink-0">
              <Button variant="outline" size="sm" asChild>
                <a href="https://wa.me/918861241984" target="_blank" rel="noopener noreferrer">
                  <Phone className="h-3.5 w-3.5 mr-1.5 text-[var(--primary)]" /> WhatsApp +91 8861 241984
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link to="/login?demo=clinic">
                  Try live workspace <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] shadow-md overflow-hidden">
            <div className="relative aspect-video bg-[#0D2E27]">
              <video
                key={currentVideo.id}
                ref={videoRef}
                src={currentVideo.src}
                poster={currentVideo.poster}
                controls
                playsInline
                preload="metadata"
                onPlay={() => setVideoStarted(true)}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  let idx = 0;
                  for (let i = VIDEO_CHAPTERS.length - 1; i >= 0; i--) {
                    if (t >= VIDEO_CHAPTERS[i].time) {
                      idx = i;
                      break;
                    }
                  }
                  setActiveChapter(idx);
                }}
                className="w-full h-full object-cover"
              >
                Your browser does not support HTML5 video playback.
              </video>

              {!videoStarted && (
                <button
                  type="button"
                  aria-label="Play Swagata Desk product walkthrough video"
                  onClick={() => jumpToChapter(0, 0)}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/20 hover:bg-black/30 transition-colors group"
                >
                  <span className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-[var(--primary)] text-[var(--primary-ink)] shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Play className="h-7 w-7 sm:h-8 sm:w-8 fill-current ml-1" />
                  </span>
                  <span className="mt-3 rounded-full bg-black/65 backdrop-blur-sm px-3.5 py-1 text-xs font-medium text-white">
                    Watch {currentVideo.title} ({currentVideo.duration} · with audio)
                  </span>
                </button>
              )}
            </div>

            {/* Interactive Chapter Strip */}
            <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--surface-2)]/50 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--ink-2)] mr-1">Chapters:</span>
              {VIDEO_CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => jumpToChapter(idx, ch.time)}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeChapter === idx
                      ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                      : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <span className="tabular-nums opacity-80">{ch.display}</span>
                  <span>{ch.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* All Recorded Videos Selector */}
          <div className="mt-5 grid md:grid-cols-3 gap-4">
            {RECORDED_VIDEOS.map((vid, idx) => {
              const active = idx === selectedVideoIdx;
              return (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => selectVideo(idx, true)}
                  className={`text-left rounded-[12px] border p-3 transition-all flex items-start gap-3 ${
                    active
                      ? "border-[var(--primary)] bg-[var(--surface)] shadow-sm ring-1 ring-[var(--primary)]/20"
                      : "border-[var(--border)] bg-[var(--surface)]/80 hover:border-[var(--primary)]/50"
                  }`}
                >
                  <div className="relative w-24 h-14 rounded-[8px] overflow-hidden shrink-0 bg-[#0D2E27] border border-[var(--border)]">
                    <img src={vid.poster} alt={vid.title} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
                      {vid.duration}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ink)] leading-snug line-clamp-2">
                      {vid.title}
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--ink-2)]">
                      {active ? "Now selected" : "Click to watch"} · mydesignnexus
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-[var(--border)] bg-[var(--surface)] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
              How it works in three steps
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--ink-2)]">
              Set up once, and your front desk runs quietly in the background while your staff focus on people in the room.
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                icon: <Clock className="h-5 w-5 text-[var(--primary)]" />,
                title: "Add your services, team, and hours",
                desc: "Start with ready-made templates for clinics, salons, or gyms. Set durations, buffer times, staff schedules, and holiday closures.",
              },
              {
                step: "02",
                icon: <MessageCircle className="h-5 w-5 text-[var(--primary)]" />,
                title: "AI answers messages and missed calls",
                desc: "Customers chat in English, Kannada, or Hindi on WhatsApp, web chat, or Instagram. Missed calls trigger an instant follow-up.",
              },
              {
                step: "03",
                icon: <Calendar className="h-5 w-5 text-[var(--primary)]" />,
                title: "Bookings and reminders run automatically",
                desc: "Every slot is verified against live availability. Reminders go out 24 hours and 2 hours ahead, respecting quiet hours and opt-outs.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-9 w-9 rounded-[8px] bg-[var(--primary)]/10 flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="text-xs font-semibold text-[var(--ink-2)] tabular-nums">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[var(--ink)]">{item.title}</h3>
                <p className="text-sm text-[var(--ink-2)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Built for Clinics, Salons, and Gyms */}
      <section id="industries" className="border-t border-[var(--border)] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
                Built for clinics, salons, and gyms
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--ink-2)]">
                Labels, services, FAQs, and reminders adapt automatically to your business type.
              </p>
            </div>
            <div className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-1 self-start">
              {(["clinic", "salon", "gym"] as IndustryTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setIndustry(t)}
                  className={`px-3.5 py-1.5 rounded-[8px] text-sm font-medium capitalize transition-colors ${
                    industry === t
                      ? "bg-[var(--primary)] text-[var(--primary-ink)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {t}s
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-medium text-[var(--primary)]">{ind.terminology}</div>
                <h3 className="mt-1 text-xl font-semibold">{ind.name}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-2)]">
                  {ind.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-[var(--success)] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 pt-2 border-t border-[var(--border)]">
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/chat/${ind.slug}`}>
                    Try {ind.demoName} booking chat <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/login?demo=${industry}`}>Sign in as {industry} demo</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="text-xs font-medium text-[var(--ink-2)] mb-3">
                Sample service menu — {ind.demoName}
              </div>
              <div className="divide-y divide-[var(--border)]">
                {ind.services.map((s) => (
                  <div key={s.name} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-[var(--ink)]">{s.name}</div>
                      <div className="text-xs text-[var(--ink-2)]">{s.duration}</div>
                    </div>
                    <div className="font-semibold tabular-nums text-[var(--ink)]">{s.price}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Plans (Free during early access) */}
      <section id="plans" className="border-t border-[var(--border)] bg-[var(--surface)] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
              Simple early-access plans
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--ink-2)]">
              Every plan is free during early access. No card, no contract, no hidden limits.
            </p>
          </div>

          <div className="mt-8 grid md:grid-cols-3 gap-6">
            {[
              {
                name: "Starter",
                forWho: "Solo practitioners and boutique studios",
                features: [
                  "1 location, up to 3 team members",
                  "AI receptionist in English, Kannada, and Hindi",
                  "Unified inbox and public booking chat",
                  "Automated 24h and 2h reminders",
                ],
              },
              {
                name: "Studio",
                forWho: "Busy clinics, salons, and fitness centres",
                featured: true,
                features: [
                  "1 location, unlimited team members",
                  "AI receptionist + missed-call follow-up",
                  "Staff schedules, holidays, and drag-to-reschedule",
                  "Analytics, no-show tracking, and CSV exports",
                ],
              },
              {
                name: "Multi-location",
                forWho: "Growing brands with multiple branches",
                features: [
                  "Multiple workspaces under one sign-in",
                  "Role-based permissions for owners, managers, and staff",
                  "Full audit log and per-branch reporting",
                  "Priority onboarding support",
                ],
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-[12px] border p-6 flex flex-col justify-between gap-6 ${
                  plan.featured
                    ? "border-[var(--primary)] bg-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--bg)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    {plan.featured && (
                      <span className="rounded-[6px] bg-[var(--primary)]/12 px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                        Most chosen
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[var(--ink-2)]">{plan.forWho}</p>
                  <div className="mt-4 pt-4 border-t border-[var(--border)]">
                    <div className="text-xl font-semibold text-[var(--ink)]">Free during early access</div>
                    <div className="text-xs text-[var(--ink-2)] mt-0.5">No credit card required</div>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm text-[var(--ink-2)]">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[var(--primary)] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button variant={plan.featured ? "default" : "outline"} className="w-full" asChild>
                  <Link to="/signup">Start free</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-[var(--border)] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
            Frequently asked questions
          </h2>
          <div className="mt-6 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-[var(--ink)]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--ink-2)] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm text-[var(--ink-2)] leading-relaxed">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <SwagataLogo />
              <p className="mt-2 text-xs text-[var(--ink-2)]">
                AI front desk for clinics, salons, and gyms in English, Kannada, and Hindi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-sm text-[var(--ink-2)]">
              <a
                href="https://wa.me/918861241984"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[var(--primary)] hover:underline tabular-nums"
              >
                <MessageCircle className="h-4 w-4" /> Contact us: +91 8861 241984 (WhatsApp)
              </a>
              <Link to="/login" className="hover:text-[var(--ink)]">
                Sign in
              </Link>
              <Link to="/signup" className="hover:text-[var(--ink)]">
                Start free
              </Link>
              <Link to="/privacy" className="hover:text-[var(--ink)]">
                Privacy
              </Link>
              <Link to="/terms" className="hover:text-[var(--ink)]">
                Terms
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--ink-2)]">
            <div>
              Design and developed by{" "}
              <a
                href="https://www.mydesignnexus.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--primary)] hover:underline"
              >
                https://www.mydesignnexus.in/
              </a>
            </div>
            <div>
              WhatsApp Support:{" "}
              <a
                href="https://wa.me/918861241984"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--ink)] hover:underline tabular-nums"
              >
                +91 8861 241984
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
