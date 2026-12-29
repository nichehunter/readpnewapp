"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import RegistryDetail from "@/features/rea/procurement/boqitemregistry/RegistryDetail";
import "@/styles/digital/procurement/contractsummary.scss";

export default function RegistryDetailPage({ params }) {
  const router = useRouter();
  const { registryId } = use(params);

  return <RegistryDetail registryId={registryId} />;
}
