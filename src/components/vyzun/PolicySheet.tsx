import { POLICIES, POLICY_REVIEW_NOTICE, type PolicyKind } from '@/lib/vyzun-policies';
import { SUPPORT_EMAIL, supportMailto } from '@/lib/vyzun-links';
import { ActionDialog } from './ActionDialog';
export function PolicySheet({ kind, onClose }: { kind: PolicyKind; onClose: () => void }) {
  const doc = POLICIES[kind];
  return <ActionDialog title={doc.title} description={doc.intro} onClose={onClose}>
    <div className="space-y-5 text-sm leading-relaxed">
      <p className="rounded-xl border border-glass-border p-3 text-xs text-muted-foreground">{POLICY_REVIEW_NOTICE}</p>
      {doc.sections.map(section => <section key={section.heading} className="space-y-2"><h3 className="font-semibold">{section.heading}</h3><p className="text-muted-foreground">{section.body}</p></section>)}
      <section><h3 className="font-semibold">Contact</h3><a href={supportMailto('VYZUN ' + doc.title)} className="break-all text-cyan">{SUPPORT_EMAIL}</a></section>
    </div>
  </ActionDialog>;
}
