"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import DictionaryItemDetail from "@/features/rea/catalog/dictionaryItem/DictionaryItemDetail";

export default function DictionaryItemDetailPage({ params }) {
  const router = useRouter();
  const { dictionaryitemId } = use(params);

  return (
    <DictionaryItemDetail
      dictionaryitemId={dictionaryitemId}
      onBack={() => router.push("/administration/dictionary-items")}
    />
  );
}
