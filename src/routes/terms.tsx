import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/vyzun/LegalPage";
import { POLICIES, POLICY_REVIEW_NOTICE } from "@/lib/vyzun-policies";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — VYZUN" },
      { name: "description", content: "The rules for using VYZUN: eligibility, your content, community safety, purchases and account deletion." },
      { property: "og:title", content: "Terms of Service — VYZUN" },
      { property: "og:description", content: "The rules for using VYZUN." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  const doc = POLICIES.terms;
  return <LegalPage title={doc.title} updated="Draft — awaiting owner approval" intro={POLICY_REVIEW_NOTICE + ' ' + doc.intro} sections={doc.sections.map(section => ({ heading: section.heading, body: <p>{section.body}</p> }))} />;
}
