"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import SponsorDetail from "@/features/rea/funding/sponsor/SponsorDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function SponsorDetailPage({ params }) {
  const router = useRouter();
  const { sponsorId } = use(params);

  return <SponsorDetail sponsorId={sponsorId} />;
}
