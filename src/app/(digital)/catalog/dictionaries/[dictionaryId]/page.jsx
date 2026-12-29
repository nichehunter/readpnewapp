"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import DictionaryDetail from "@/features/rea/catalog/dictionaries/DictionaryDetail";

export default function DictionaryDetailPage({ params }) {
  const router = useRouter();
  const { dictionaryId } = use(params);

  return (
    <DictionaryDetail
      dictionaryId={dictionaryId}
      onBack={() => router.push("/administration/dictionaries")}
    />
  );
}
