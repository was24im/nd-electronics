"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { CheckCircle2, Paperclip, Send, Loader2 } from "lucide-react";

export function ContactQueryForm({
  options,
  defaultProduct = "",
}: {
  options: string[];
  defaultProduct?: string;
}) {
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(
    defaultProduct ? `Inquiry: ${defaultProduct}` : ""
  );
  const [productInterest, setProductInterest] = useState(defaultProduct);
  const [queryDetails, setQueryDetails] = useState("");
  const [attachments, setAttachments] = useState<Array<{ url: string; name: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/public/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "File upload failed");
      } else {
        setAttachments((prev) => [...prev, { url: data.url, name: data.name }]);
        toast.success(`Attached ${data.name}`);
      }
    } catch {
      toast.error("Could not upload file");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone,
          email,
          subject,
          productInterest,
          queryDetails,
          source: "WEBSITE",
          attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Please check your inputs");
        return;
      }
      setSubmittedCode(data.leadCode);
      toast.success(`Query ${data.leadCode} submitted!`);
      setCustomerName("");
      setPhone("");
      setEmail("");
      setSubject("");
      setProductInterest("");
      setQueryDetails("");
      setAttachments([]);
    } catch {
      toast.error("Network error submitting query");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedCode) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center space-y-4">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h3 className="text-xl font-bold text-slate-900">
          Thank You! Query Received
        </h3>
        <p className="text-sm text-slate-700">
          Your unique reference ID is{" "}
          <span className="font-mono font-bold text-blue-700 bg-white px-2.5 py-1 rounded border border-blue-200">
            {submittedCode}
          </span>
        </p>
        <p className="text-xs text-slate-600">
          Our sales & engineering desk has been notified and will reach out shortly.
        </p>
        <Button variant="outline" onClick={() => setSubmittedCode(null)}>
          Submit Another Query
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="c-name">Full Name *</Label>
          <Input
            id="c-name"
            required
            placeholder="e.g. Rajesh Kulkarni"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-phone">Phone / WhatsApp Number *</Label>
          <Input
            id="c-phone"
            required
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="c-email">Email Address</Label>
          <Input
            id="c-email"
            type="email"
            placeholder="you@company.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-product">Product / Service Interested In</Label>
          <NativeSelect
            id="c-product"
            value={productInterest}
            onChange={(e) => setProductInterest(e.target.value)}
          >
            <option value="">Select a product or service...</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value="Custom / Other Requirement">Custom / Other Requirement</option>
          </NativeSelect>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="c-subject">Subject *</Label>
        <Input
          id="c-subject"
          required
          placeholder="e.g. Need quotation for 10kVA Online UPS & AMC"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="c-details">Query Description *</Label>
        <Textarea
          id="c-details"
          required
          rows={4}
          placeholder="Share load capacity, location, quantity, or issue details..."
          value={queryDetails}
          onChange={(e) => setQueryDetails(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="c-file">Attachment (Optional — Load sheet, BOQ, Photo, PDF)</Label>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
            {uploading ? "Uploading..." : "Attach File"}
            <input
              id="c-file"
              type="file"
              className="hidden"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={handleFileChange}
              disabled={uploading}
            />
          </label>
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((a, i) => (
                <span
                  key={i}
                  className="rounded bg-blue-50 px-2 py-1 text-xs text-blue-700"
                >
                  {a.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Submitting Query...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" /> Submit Query & Get Reference ID
          </>
        )}
      </Button>
    </form>
  );
}
