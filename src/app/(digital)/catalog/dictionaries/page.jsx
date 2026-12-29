import DictionaryManagement from "@/features/rea/catalog/dictionaries/DictionaryManagement";

export const metadata = {
  title: "Dictionaries | READP",
  description: "Manage reference dictionaries in the REA Digital Platform.",
};

export default function DictionariesPage() {
  return <DictionaryManagement />;
}
