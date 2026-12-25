import { ClipboardPaste, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SAMPLE_VLESS_URL } from "@/services/mock-data";
import type { ProfileDraft } from "@/services/types";
import { maskSecret, parseVlessUrl } from "@/services/vless";
import { useAppActions, useAppState } from "@/state/app-store";

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 px-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`min-w-0 break-all ${mono ? "font-mono text-[13px]" : ""}`}>{value || "—"}</dd>
    </div>
  );
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const actions = useAppActions();
  const { settings } = useAppState();
  const [text, setText] = useState(SAMPLE_VLESS_URL);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setText(SAMPLE_VLESS_URL);
      setDraft(null);
      setError(null);
      setSaving(false);
    }
  }, [open]);

  const readClipboard = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (!value.trim()) {
        setError("The clipboard is empty. Copy a VLESS URL first, or paste it below.");
        return;
      }
      setText(value);
      setError(null);
    } catch {
      setError("Clipboard access was blocked. Paste the VLESS URL into the box instead.");
    }
  };

  const review = () => {
    try {
      setDraft(parseVlessUrl(text));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "This URL could not be read.");
    }
  };

  const confirm = async () => {
    setSaving(true);
    try {
      const profile = await actions.importProfile(text);
      if (settings.clearClipboardAfterImport) {
        await navigator.clipboard.writeText("").catch(() => undefined);
      }
      toast.success(`Imported “${profile.name}”`);
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The profile could not be imported.");
      setDraft(null);
    } finally {
      setSaving(false);
    }
  };

  const extraKeys = draft ? Object.keys(draft.extraParams) : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{draft ? "Review profile" : "Import from clipboard"}</DialogTitle>
          <DialogDescription>
            {draft
              ? "Check the details before adding this profile. Secrets stay masked."
              : "Paste a vless:// share link. It is parsed on this device and never sent anywhere."}
          </DialogDescription>
        </DialogHeader>

        {draft ? (
          <div className="space-y-3">
            <dl className="divide-y rounded-md border">
              <Row label="Profile name" value={draft.name} />
              <Row label="Server address" value={draft.address} mono />
              <Row label="Port" value={String(draft.port)} mono />
              <Row label="Transport" value={draft.transport} mono />
              <Row label="TLS enabled" value={draft.security === "none" ? "No" : "Yes"} />
              <Row label="Server name" value={draft.sni || draft.host} mono />
              <Row label="Security mode" value={draft.security} mono />
              <Row label="ALPN" value={draft.alpn.join(", ")} mono />
              <Row label="Header type" value={draft.headerType} mono />
              <Row label="Allow insecure TLS" value={draft.allowInsecure ? "Yes" : "No"} />
              <Row label="User ID" value={maskSecret(draft.uuid)} mono />
              {draft.flow ? <Row label="Flow" value={draft.flow} mono /> : null}
              {draft.publicKey ? <Row label="Public key" value={maskSecret(draft.publicKey)} mono /> : null}
              {draft.shortId ? <Row label="Short ID" value={maskSecret(draft.shortId)} mono /> : null}
            </dl>
            {extraKeys.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {extraKeys.length} unrecognised parameter{extraKeys.length === 1 ? "" : "s"} (
                <span className="font-mono">{extraKeys.join(", ")}</span>) will be kept with the profile unchanged.
              </p>
            ) : null}
            {draft.allowInsecure ? (
              <p role="alert" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                Certificate verification is disabled for this profile. The connection may be vulnerable to man-in-the-middle attacks.
              </p>
            ) : null}
            {draft.security === "none" ? (
              <p role="alert" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                This profile has no TLS. Traffic to the server would not be encrypted in transit.
              </p>
            ) : (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" /> Stored locally in this prototype's memory only.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="vless-url">VLESS URL</Label>
              <Button type="button" variant="outline" size="sm" onClick={() => void readClipboard()}>
                <ClipboardPaste /> Read clipboard
              </Button>
            </div>
            <Textarea
              id="vless-url"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              spellCheck={false}
              className="font-mono text-xs break-all"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "vless-error" : undefined}
            />
            <p className="text-xs text-muted-foreground">The box starts with a sample link using made-up credentials.</p>
          </div>
        )}

        {error ? (
          <p id="vless-error" role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          {draft ? (
            <>
              <Button type="button" variant="ghost" onClick={() => setDraft(null)} disabled={saving} className="sm:mr-auto">
                Back
              </Button>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void confirm()} disabled={saving}>
                {saving ? "Importing…" : "Import profile"}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={review}>
                Continue
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
