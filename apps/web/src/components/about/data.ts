import type { Quote } from "@/components/quote-card";

type Link = { label: string; href: string };

type PathEntry = {
  date: string;
  title: string;
  body?: string;
  link?: Link;
};

/**
 * The /about path, newest first. Open-source milestones belong on the /oss
 * journey; here they get one entry.
 */
export const PATH: readonly PathEntry[] = [
  {
    date: "Oct 2026",
    title: "Released vps-ready",
    body: "A Rust CLI that makes a fresh VPS ready and secure, without locking yourself out.",
    link: { label: "Project", href: "/projects/vps-ready" },
  },
  {
    date: "Mar 2026",
    title: "Shipped RF-DETR and Chatterbox TTS APIs with LitServe",
    link: { label: "Projects", href: "/projects" },
  },
  {
    date: "2025",
    title: "Handed over a client product at acquisition",
    body: "Saw it through the handover after the client was acquired.",
  },
  {
    date: "May 2024",
    title: "Started contributing to Lightning AI's open-source tools",
    body: "First LitServe, then LitData, where I joined the core team that August. LitGPT and PyTorch Lightning came later.",
    link: { label: "The full open-source journey", href: "/oss#journey" },
  },
  {
    date: "2024",
    title: "Co-authored a paper in IEEE Access",
    body: "A comparative study of deep learning models for segmenting pores in SEM images.",
    link: { label: "Research", href: "/research" },
  },
  {
    date: "2024",
    title: "Started consulting with StableCluster",
    body: "Cloud infrastructure, deployment workflows and production-ready systems for AI and software teams.",
  },
  {
    date: "Dec 2023",
    title: "Open-sourced Receipt OCR",
    body: "Receipts to structured data: a Python package, and a web app to scan, check and export them.",
    link: { label: "Project", href: "/projects/receipt-ocr" },
  },
  {
    date: "Apr 2023",
    title: "Wrote a from-scratch UNet guide in PyTorch",
    link: {
      label: "Read it",
      href: "/blog/pytorch-unet-image-segmentation-implementation",
    },
  },
  {
    date: "2022",
    title: "Joined Fetchly Labs as a Software Engineer",
    body: "Taking products and features from idea to launch.",
  },
  {
    date: "Apr 2022",
    title: "3D lung tumour segmentation with MONAI",
    body: "Segmenting lung tumours from CT scans, trained with PyTorch Lightning.",
  },
];

/** Quotes from outside the OSS journey: verbatim, with cuts marked "…", swaps in [brackets] and hashtags written as plain words. */
export const ABOUT_QUOTES: readonly (Quote & {
  /** Also shown on the homepage, which has room for two. */
  onHome?: true;
})[] = [
  {
    text: "Over the past few months, he has been the invisible force keeping the open-source stack (PyTorch Lightning ⚡ and several others) running smoothly—reviewing contributions, jumping in to resolve critical issues, and coordinating with code owners on what needs approval.",
    author: "Jiri Borovec",
    role: "Research engineer, open source",
    context: "On LinkedIn · Feb 2026",
    href: "https://www.linkedin.com/feed/update/urn:li:activity:7427789453596745728/",
    onHome: true,
  },
  {
    text: "THANK YOU x a million for being an incredible developer, leader, and person. You have saved [us] over and over again in a pinch… You are a unique talent, and I'm so excited to see where you go in your career!",
    author: "Founder and CEO",
    role: "a former client, since acquired",
    onHome: true,
  },
  {
    text: "@bhimrazyadav knows how to ship 🔥",
    author: "Luca Antiga",
    role: "then CTO, Lightning AI",
    context: "On OpenAI-compatible embeddings in LitServe · Nov 2024",
    href: "https://x.com/bhimrazy/status/1861866608513445941",
  },
  {
    text: "Super! Yet another cool idea Bhimraj, keep shipping ⚡️",
    author: "Luca Antiga",
    role: "then CTO, Lightning AI",
    context: "On using LitData with MinIO · Jun 2024",
    href: "https://x.com/bhimrazy/status/1801909093872943315",
  },
];

/** Journey quotes that stay on the /oss timeline but don't stand alone as cards. */
export const SKIPPED_JOURNEY_QUOTES: ReadonlySet<string> = new Set([
  "Let's goo! Merged 🚀",
]);

/** `school` awards the degree; `via` is the college that teaches it. */
export const EDUCATION: readonly {
  school: string;
  via?: string;
  degree: string;
  years: string;
  current?: boolean;
}[] = [
  {
    school: "Coventry University",
    via: "Softwarica College of IT and E-Commerce",
    degree: "MSc Data Science and Computational Intelligence",
    years: "2026 – 2027",
    current: true,
  },
  {
    school: "Tribhuvan University",
    via: "Kathford International College of Engineering and Management",
    degree: "Bachelor of Computer Engineering (BCT)",
    years: "2018 – 2023",
  },
];
