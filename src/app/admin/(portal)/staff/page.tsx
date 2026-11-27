"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@radix-ui/react-checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, KeyRound, Shield, Check } from "lucide-react";

interface StaffMember {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  isSuperAdmin: boolean;
  role: { id: string; name: string; slug: string };
  staffProfile?: {
    employeeCode: string;
    phone: string | null;
    designation: string | null;
    department: string | null;
  } | null;
  _count: {
    assignedLeads: number;
    taskAssignments: number;
    createdInvoices: number;
  };
}

interface RoleItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: Array<{ permissionId: string; permission: { key: string } }>;
  _count: { users: number };
}

interface PermItem {
  id: string;
  key: string;
  module: string;
  name: string;
}

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermItem[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [resetUser, setResetUser] = useState<StaffMember | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(null);
  const [rolePermIds, setRolePermIds] = useState<string[]>([]);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    roleId: "",
    phone: "",
    designation: "",
    department: "Sales",
  });

  async function load() {
    const [sRes, rRes] = await Promise.all([fetch("/api/staff"), fetch("/api/roles")]);
    if (sRes.ok) {
      const sd = await sRes.json();
      setStaff(sd.staff || []);
    }
    if (rRes.ok) {
      const rd = await rRes.json();
      setRoles(rd.roles || []);
      setPermissions(rd.permissions || []);
      if (rd.roles?.[0] && !selectedRole) {
        setSelectedRole(rd.roles[1] || rd.roles[0]);
        setRolePermIds(
          (rd.roles[1] || rd.roles[0]).permissions.map(
            (p: { permissionId: string }) => p.permissionId
          )
        );
      }
      if (rd.roles?.[0] && !form.roleId) {
        setForm((f) => ({ ...f, roleId: rd.roles[3]?.id || rd.roles[0].id }));
      }
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to add staff");
      return;
    }
    toast.success(`Added ${d.user.name}`);
    setAddOpen(false);
    setForm({ ...form, name: "", email: "", password: "", phone: "", designation: "" });
    load();
  }

  async function toggleActive(member: StaffMember) {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: member.id, isActive: !member.isActive }),
    });
    if (res.ok) {
      toast.success(member.isActive ? "Account deactivated" : "Account activated");
      load();
    }
  }

  async function changeRole(member: StaffMember, roleId: string) {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: member.id, roleId }),
    });
    if (res.ok) {
      toast.success("Role updated");
      load();
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetUser) return;
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: resetUser.id, newPassword }),
    });
    if (res.ok) {
      toast.success(`Password reset for ${resetUser.name}`);
      setResetUser(null);
      setNewPassword("");
    }
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newRoleName,
        description: newRoleDesc,
        permissionIds: [],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to create role");
      return;
    }
    toast.success(`Created role ${d.role.name}`);
    setRoleModalOpen(false);
    setNewRoleName("");
    setNewRoleDesc("");
    load();
  }

  async function saveRolePermissions() {
    if (!selectedRole) return;
    const res = await fetch("/api/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleId: selectedRole.id, permissionIds: rolePermIds }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Saved permissions for ${selectedRole.name}`);
      load();
    } else {
      toast.error(d.error || "Failed to update permissions");
    }
  }

  const permModules = Array.from(new Set(permissions.map((p) => p.module)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Staff Directory &amp; Role-Based Permissions (RBAC)
          </h1>
          <p className="text-sm text-slate-500">
            Manage employees, activate/deactivate access, reset passwords, and configure granular role permissions.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setRoleModalOpen(true)}>
            <Shield className="h-4 w-4" /> New Custom Role
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Staff Member
          </Button>
        </div>
      </div>

      <Tabs defaultValue="directory">
        <TabsList>
          <TabsTrigger value="directory">Staff Directory ({staff.length})</TabsTrigger>
          <TabsTrigger value="rbac">Roles &amp; Permission Matrix</TabsTrigger>
        </TabsList>

        <TabsContent value="directory">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Emp ID</TableHead>
                  <TableHead>Staff Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Workload</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs text-blue-600">
                      {m.staffProfile?.employeeCode || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">
                        {m.email} {m.staffProfile?.phone ? `• ${m.staffProfile.phone}` : ""}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {m.staffProfile?.designation} ({m.staffProfile?.department})
                      </div>
                    </TableCell>
                    <TableCell>
                      <NativeSelect
                        className="h-8 text-xs w-40"
                        value={m.role.id}
                        disabled={m.isSuperAdmin}
                        onChange={(e) => changeRole(m, e.target.value)}
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </TableCell>
                    <TableCell className="text-xs">
                      {m._count.assignedLeads} leads • {m._count.taskAssignments} tasks •{" "}
                      {m._count.createdInvoices} bills
                    </TableCell>
                    <TableCell>
                      <Badge variant={m.isActive ? "success" : "destructive"}>
                        {m.isActive ? "Active" : "Deactivated"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setResetUser(m)}
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Reset PW
                      </Button>
                      {!m.isSuperAdmin && (
                        <Button
                          size="sm"
                          variant={m.isActive ? "destructive" : "success"}
                          onClick={() => toggleActive(m)}
                        >
                          {m.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="rbac" className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle className="text-base">Select Role</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedRole(r);
                    setRolePermIds(r.permissions.map((p) => p.permissionId));
                  }}
                  className={`w-full text-left rounded-xl border p-3 cursor-pointer ${
                    selectedRole?.id === r.id
                      ? "border-blue-600 bg-blue-50/70"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{r.name}</span>
                    <Badge variant="outline">{r._count.users} users</Badge>
                  </div>
                  {r.description && (
                    <p className="text-xs text-slate-500 mt-1">{r.description}</p>
                  )}
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Permissions for {selectedRole?.name}
                </CardTitle>
                <CardDescription>
                  Server-enforced permissions checked on every API &amp; dashboard route.
                </CardDescription>
              </div>
              {selectedRole && selectedRole.slug !== "super-admin" && (
                <Button onClick={saveRolePermissions}>Save Permissions</Button>
              )}
            </CardHeader>
            <CardContent className="space-y-5">
              {permModules.map((mod) => (
                <div key={mod} className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b pb-1">
                    {mod}
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {permissions
                      .filter((p) => p.module === mod)
                      .map((perm) => {
                        const checked =
                          selectedRole?.slug === "super-admin" ||
                          rolePermIds.includes(perm.id);
                        return (
                          <label
                            key={perm.id}
                            className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 text-xs cursor-pointer hover:bg-slate-50"
                          >
                            <Checkbox
                              checked={checked}
                              disabled={selectedRole?.slug === "super-admin"}
                              onCheckedChange={(val) => {
                                if (val) setRolePermIds((prev) => [...prev, perm.id]);
                                else
                                  setRolePermIds((prev) =>
                                    prev.filter((id) => id !== perm.id)
                                  );
                              }}
                              className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 text-white"
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </Checkbox>
                            <div>
                              <div className="font-semibold text-slate-900">{perm.name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {perm.key}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Staff Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddStaff} className="space-y-3">
            <div className="space-y-1">
              <Label>Full Name *</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Initial Password *</Label>
              <Input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Role</Label>
                <NativeSelect
                  value={form.roleId}
                  onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Designation</Label>
                <Input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <Input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit">Create Staff Account</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Modal */}
      <Dialog open={Boolean(resetUser)} onOpenChange={(o) => !o && setResetUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password for {resetUser?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-3">
            <div className="space-y-1">
              <Label>New Password (min 6 characters)</Label>
              <Input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Update Password</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Custom Role Modal */}
      <Dialog open={roleModalOpen} onOpenChange={setRoleModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Custom Staff Role</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateRole} className="space-y-3">
            <div className="space-y-1">
              <Label>Role Name *</Label>
              <Input
                required
                placeholder="e.g. Senior Field Supervisor"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input
                value={newRoleDesc}
                onChange={(e) => setNewRoleDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Create Role</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
