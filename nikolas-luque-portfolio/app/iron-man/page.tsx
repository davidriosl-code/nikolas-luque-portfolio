import dynamic from "next/dynamic";

const ArmorViewer = dynamic(
  () => import("@/components/armor-lab/ArmorViewer")
);

export default function IronManPage() {
  return <ArmorViewer />;
}