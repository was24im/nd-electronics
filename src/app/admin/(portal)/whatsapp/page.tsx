"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MessageCircle, Send, Play, AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatDateTime } from "@/lib/utils";

interface WaData {
  configured: boolean;
  messages: Array<{
    id: string;
    recipientPhone: string;
    messageBody: string;
    status: string;
    errorMessage: string | null;
    createdAt: string;
    customer?: { name: string } | null;
    sentBy?: { name: string } | null;
  }>;
  templates: Array<{
    id: string;
    name: string;
    slug: string;
    eventTrigger: string;
    templateBody: string;
    whatsappTemplateName: string | null;
  }>;
  rules: Array<{
    id: string;
    name: string;
    triggerType: string;
    daysOffset: number;
    isActive: boolean;
    template?: { name: string } | null;
  }>;
  customers: Array<{
    id: string;
    name: string;
    phone: string;
    whatsappOptOut: boolean;
  }>;
}

export default function AdminWhatsAppPage() {
  const [data, setData] = useState<WaData | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [phone, setPhone] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [sending, setSending] = useState(false);

  const [ruleName, setRuleName] = useState("");
  const [ruleTrigger, setRuleTrigger] = useState("AFTER_DUE");
  const [ruleOffset, setRuleOffset] = useState("5");

  async function load() {
    const res = await fetch("/api/whatsapp/send");
    if (res.ok) {
      setData(await res.json());
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function sendManual(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customerId || null,
          recipientPhone: phone,
          messageBody,
        }),
      });
      const d = await res.json();
      if (d.success) toast.success("WhatsApp message sent!");
      else toast.info(d.message || "Message logged in queue");
      setMessageBody("");
      load();
    } finally {
      setSending(false);
    }
  }

  async function runReminders() {
    const res = await fetch("/api/cron/reminders", { method: "POST" });
    const d = await res.json();
    if (res.ok) {
      toast.success(
        `Evaluated ${d.evaluatedInvoices} unpaid invoices; ${d.remindersTriggered} reminder(s) triggered.`
      );
      load();
    }
  }

  async function toggleRule(id: string, isActive: boolean) {
    await fetch("/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "toggle_rule", id, isActive }),
    });
    load();
  }

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "rule",
        name: ruleName,
        triggerType: ruleTrigger,
        daysOffset: Number(ruleOffset),
        templateId: data?.templates[0]?.id,
      }),
    });
    if (res.ok) {
      toast.success("Automation rule added");
      setRuleName("");
      load();
    }
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading WhatsApp center...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            WhatsApp Business Cloud API &amp; Reminders
          </h1>
          <p className="text-sm text-slate-500">
            Automated payment reminders, pre-approved templates, opt-out handling, and delivery logs.
          </p>
        </div>

        <Button onClick={runReminders}>
          <Play className="h-4 w-4" /> Run Due Reminders Now
        </Button>
      </div>

      {/* API Status Banner */}
      <Card
        className={
          data.configured
            ? "border-emerald-200 bg-emerald-50/50"
            : "border-amber-200 bg-amber-50/60"
        }
      >
        <CardContent className="p-4 flex items-center gap-3 text-sm">
          {data.configured ? (
            <>
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span className="text-emerald-900 font-medium">
                WhatsApp Business Cloud API is configured and active.
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              <div className="text-amber-900 text-xs sm:text-sm">
                <strong>WhatsApp Cloud API credentials not configured.</strong> Set{" "}
                <code className="bg-white px-1.5 py-0.5 rounded">WHATSAPP_PHONE_NUMBER_ID</code>{" "}
                and{" "}
                <code className="bg-white px-1.5 py-0.5 rounded">WHATSAPP_ACCESS_TOKEN</code>{" "}
                in <code className="bg-white px-1.5 py-0.5 rounded">.env</code> to dispatch live
                messages. Messages are safely logged as <Badge variant="warning">QUEUED</Badge>{" "}
                until configured.
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="send">
        <TabsList>
          <TabsTrigger value="send">Send Message</TabsTrigger>
          <TabsTrigger value="rules">Reminder Schedules ({data.rules.length})</TabsTrigger>
          <TabsTrigger value="templates">Templates ({data.templates.length})</TabsTrigger>
          <TabsTrigger value="logs">Message Logs ({data.messages.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="send" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-emerald-600" /> Compose WhatsApp Message
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={sendManual} className="space-y-3">
                <div className="space-y-1">
                  <Label>Select Customer (Respects Opt-Out)</Label>
                  <NativeSelect
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      const c = data.customers.find((x) => x.id === e.target.value);
                      if (c) setPhone(c.phone);
                    }}
                  >
                    <option value="">Manual Phone Entry</option>
                    {data.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone}) {c.whatsappOptOut ? "[OPTED OUT]" : ""}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Recipient Phone *</Label>
                  <Input
                    required
                    placeholder="+919876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Quick Insert Template</Label>
                  <NativeSelect
                    onChange={(e) => {
                      const t = data.templates.find((x) => x.id === e.target.value);
                      if (t) setMessageBody(t.templateBody);
                    }}
                    defaultValue=""
                  >
                    <option value="">Choose template...</option>
                    {data.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Message Body *</Label>
                  <Textarea
                    required
                    rows={5}
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={sending}>
                  <Send className="h-4 w-4" /> {sending ? "Sending..." : "Send / Queue"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer Opt-Out Controls</CardTitle>
              <CardDescription>
                Manage consent before sending automated WhatsApp notifications.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-80 overflow-y-auto">
              {data.customers.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border p-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-slate-500">{c.phone}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">
                      {c.whatsappOptOut ? "Opted Out" : "Subscribed"}
                    </span>
                    <Switch
                      checked={!c.whatsappOptOut}
                      onCheckedChange={async (sub) => {
                        await fetch("/api/customers", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: c.id, whatsappOptOut: !sub }),
                        });
                        load();
                      }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Automated Payment Reminder Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.rules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{r.name}</div>
                    <div className="text-slate-500">
                      Trigger: {r.triggerType} ({r.daysOffset} days) • Template:{" "}
                      {r.template?.name || "Default"}
                    </div>
                  </div>
                  <Switch
                    checked={r.isActive}
                    onCheckedChange={(v) => toggleRule(r.id, v)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Custom Reminder Rule</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addRule} className="space-y-3">
                <div className="space-y-1">
                  <Label>Rule Name *</Label>
                  <Input
                    required
                    placeholder="e.g. 14 Days Overdue Final Notice"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Trigger Type</Label>
                    <NativeSelect
                      value={ruleTrigger}
                      onChange={(e) => setRuleTrigger(e.target.value)}
                    >
                      <option value="BEFORE_DUE">Before Due Date</option>
                      <option value="ON_DUE">On Due Date</option>
                      <option value="AFTER_DUE">After Due Date</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1">
                    <Label>Days Offset</Label>
                    <Input
                      type="number"
                      value={ruleOffset}
                      onChange={(e) => setRuleOffset(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit">Add Reminder Schedule</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="grid gap-4 md:grid-cols-2">
          {data.templates.map((t) => (
            <Card key={t.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{t.name}</CardTitle>
                  <Badge variant="outline">{t.eventTrigger}</Badge>
                </div>
                {t.whatsappTemplateName && (
                  <CardDescription className="font-mono text-xs">
                    Meta Template: {t.whatsappTemplateName}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  {t.templateBody}
                </pre>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Info</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.messages.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs">{formatDateTime(m.createdAt)}</TableCell>
                    <TableCell className="text-xs">
                      <div className="font-semibold">{m.customer?.name || "—"}</div>
                      <div className="text-slate-500">{m.recipientPhone}</div>
                    </TableCell>
                    <TableCell className="text-xs max-w-md truncate">
                      {m.messageBody}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.status === "SENT" || m.status === "DELIVERED"
                            ? "success"
                            : m.status === "FAILED"
                            ? "destructive"
                            : "warning"
                        }
                      >
                        {m.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 max-w-xs truncate">
                      {m.errorMessage || "Dispatched"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
