"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import DocumentDetail from "@/features/rea/procurement/contract/document/DocumentDetail";

export default function DocumentDetailPage({ params }) {
  const router = useRouter();
  const { contractId, documentId } = use(params);

  return <DocumentDetail contractId={contractId} documentId={documentId} />;
}
