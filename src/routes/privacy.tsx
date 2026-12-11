import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vyzun/LegalPage";
import { POLICIES, POLICY_REVIEW_NOTICE } from "@/lib/vyzun-policies";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — VYZUN" },
      { name: "description", content: "How VYZUN collects, uses, protects and deletes your data, and how to exercise your privacy rights." },
      { property: "og:title", content: "Privacy Policy — VYZUN" },
      { property: "og:description", content: "How VYZUN handles your data and your privacy rights." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const doc = POLICIES.privacy;
  return <LegalPage title={doc.title} updated="Draft — awaiting owner approval" intro={POLICY_REVIEW_NOTICE + ' ' + doc.intro} sections={doc.sections.map(section => ({ heading: section.heading, body: <p>{section.body}</p> }))} />;
}
