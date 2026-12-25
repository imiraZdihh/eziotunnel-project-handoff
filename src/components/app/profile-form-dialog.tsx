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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Profile, ProfileDraft, SecurityMode } from "@/services/types";
import { maskSecret } from "@/services/vless";
import { useAppActions } from "@/state/app-store";

const EMPTY: ProfileDraft = {
  name: "",
  location: "",
  address: "",
  port: 443,
  uuid: "",
  encryption: "none",
  security: "tls",
  transport: "tcp",
  host: "",
  path: "",
  sni: "",
  fingerprint: "chrome",
  publicKey: "",
  shortId: "",
  flow: "",
  alpn: [],
  headerType: "none",
  allowInsecure: false,
  extraParams: {},
};

const TRANSPORTS = ["tcp", "ws", "grpc", "httpupgrade", "xhttp"];
const FLOWS = ["none", "xtls-rprx-vision"];

function Field({ id, label, children, error }: { id: string; label: string; children: React.ReactNode; error?: string | undefined }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      {children}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

export function ProfileFormDialog({ open, onOpenChange, profile }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Existing profile to edit, or null to add a new one. */
  profile: Profile | null;
}) {
  const actions = useAppActions();
  const [form, setForm] = useState<ProfileDraft>(EMPTY);
  const [port, setPort] = useState("443");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (profile) {
      // The stored secrets are never put back into the form; blank means "keep".
      setForm({ ...profile, uuid: "", publicKey: "", shortId: "" });
      setPort(String(profile.port));
    } else {
      setForm(EMPTY);
      setPort("443");
    }
    setErrors({});
  }, [open, profile]);

  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const portNumber = Number(port);
    if (!form.name.trim()) next["name"] = "Give the profile a name.";
    if (!form.address.trim()) next["address"] = "Enter the server hostname or IP address.";
    if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) next["port"] = "Use a port between 1 and 65535.";
    if (!profile && !form.uuid.trim()) next["uuid"] = "Enter the user ID (UUID) for this server.";
    if (form.security === "reality" && !profile && !form.publicKey.trim()) next["publicKey"] = "REALITY needs the server's public key.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    const draft: ProfileDraft = {
      ...form,
      name: form.name.trim(),
      location: form.location.trim() || "Unknown location",
      address: form.address.trim(),
      port: portNumber,
      uuid: form.uuid.trim() || profile?.uuid || "",
      publicKey: form.publicKey.trim() || profile?.publicKey || "",
      shortId: form.shortId.trim() || profile?.shortId || "",
    };
    try {
      await actions.saveProfile(profile ? { ...profile, ...draft } : draft);
      toast.success(profile ? "Profile updated" : "Profile added");
      onOpenChange(false);
    } catch {
      toast.error("The profile could not be saved");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{profile ? "Edit profile" : "Add profile"}</DialogTitle>
          <DialogDescription>VLESS server details. Saved in this prototype's memory only.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <Field id="pf-name" label="Profile name" error={errors["name"]}>
              <Input id="pf-name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={60} />
            </Field>
            <Field id="pf-location" label="Location or country">
              <Input id="pf-location" value={form.location} onChange={(e) => set("location", e.target.value)} maxLength={60} placeholder="Germany" />
            </Field>
            <Field id="pf-address" label="Server address" error={errors["address"]}>
              <Input id="pf-address" value={form.address} onChange={(e) => set("address", e.target.value)} className="font-mono" spellCheck={false} maxLength={253} />
            </Field>
            <Field id="pf-port" label="Port" error={errors["port"]}>
              <Input id="pf-port" value={port} onChange={(e) => setPort(e.target.value)} inputMode="numeric" className="font-mono" />
            </Field>
            <div className="col-span-2">
              <Field id="pf-uuid" label="User ID (UUID)" error={errors["uuid"]}>
                <Input
                  id="pf-uuid"
                  type="password"
                  autoComplete="off"
                  value={form.uuid}
                  onChange={(e) => set("uuid", e.target.value)}
                  className="font-mono"
                  placeholder={profile ? `${maskSecret(profile.uuid)} — leave blank to keep` : "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"}
                />
              </Field>
            </div>
            <Field id="pf-security" label="Security">
              <Select value={form.security} onValueChange={(v) => set("security", v as SecurityMode)}>
                <SelectTrigger id="pf-security"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="tls">TLS</SelectItem>
                  <SelectItem value="reality">REALITY</SelectItem>
                  <SelectItem value="none">None (not encrypted)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field id="pf-transport" label="Transport">
              <Select value={form.transport} onValueChange={(v) => set("transport", v)}>
                <SelectTrigger id="pf-transport"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[...new Set([...TRANSPORTS, form.transport])].map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="pf-sni" label="Server name (SNI)">
              <Input id="pf-sni" value={form.sni} onChange={(e) => set("sni", e.target.value)} className="font-mono" spellCheck={false} />
            </Field>
            <Field id="pf-flow" label="Flow">
              <Select value={form.flow || "none"} onValueChange={(v) => set("flow", v === "none" ? "" : v)}>
                <SelectTrigger id="pf-flow"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[...new Set([...FLOWS, form.flow || "none"])].map((f) => (
                    <SelectItem key={f} value={f}>{f}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {form.transport !== "tcp" ? (
              <>
                <Field id="pf-host" label="Host header">
                  <Input id="pf-host" value={form.host} onChange={(e) => set("host", e.target.value)} className="font-mono" spellCheck={false} />
                </Field>
                <Field id="pf-path" label={form.transport === "grpc" ? "Service name" : "Path"}>
                  <Input id="pf-path" value={form.path} onChange={(e) => set("path", e.target.value)} className="font-mono" spellCheck={false} />
                </Field>
              </>
            ) : null}
            {form.security === "reality" ? (
              <>
                <Field id="pf-pbk" label="Public key" error={errors["publicKey"]}>
                  <Input
                    id="pf-pbk"
                    type="password"
                    autoComplete="off"
                    value={form.publicKey}
                    onChange={(e) => set("publicKey", e.target.value)}
                    className="font-mono"
                    placeholder={profile?.publicKey ? `${maskSecret(profile.publicKey)} — leave blank to keep` : ""}
                  />
                </Field>
                <Field id="pf-sid" label="Short ID">
                  <Input
                    id="pf-sid"
                    type="password"
                    autoComplete="off"
                    value={form.shortId}
                    onChange={(e) => set("shortId", e.target.value)}
                    className="font-mono"
                    placeholder={profile?.shortId ? `${maskSecret(profile.shortId)} — leave blank to keep` : ""}
                  />
                </Field>
              </>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : profile ? "Save changes" : "Add profile"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
