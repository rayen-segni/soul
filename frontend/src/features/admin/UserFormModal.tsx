"use client";

import type { FormEvent } from "react";
import { AdminModal } from "@/features/admin/AdminModal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Input } from "@/components/ui/Field";
import type { UserRole } from "@/types/api";

export interface UserFormValues {
  first_name: string;
  last_name: string;
  age: string;
  phone: string;
  home_address: string;
  password: string;
  role: UserRole;
}

interface UserFormModalProps {
  open: boolean;
  editing: boolean;
  saving: boolean;
  canManageRoles: boolean;
  form: UserFormValues;
  error: string | null;
  onChange: <K extends keyof UserFormValues>(field: K, value: UserFormValues[K]) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function UserFormModal({
  open,
  editing,
  saving,
  canManageRoles,
  form,
  error,
  onChange,
  onSubmit,
  onClose,
}: UserFormModalProps) {
  const formId = "admin-user-form";
  const title = editing ? "Edit user" : "Add user";

  return (
    <AdminModal
      open={open}
      title={title}
      titleId="admin-user-modal-title"
      description={
        editing
          ? "Update account details. Leave the password blank to keep it unchanged."
          : "Create a customer or administrator account."
      }
      isSubmitting={saving}
      onClose={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} size="md" loading={saving}>
            {editing ? "Save changes" : "Create user"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
        {error && (
          <p role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-3 py-2 text-sm text-danger sm:col-span-2">
            {error}
          </p>
        )}
        <Input
          label="First name"
          name="first_name"
          autoComplete="given-name"
          maxLength={100}
          value={form.first_name}
          onChange={(event) => onChange("first_name", event.target.value)}
          required
        />
        <Input
          label="Last name"
          name="last_name"
          autoComplete="family-name"
          maxLength={100}
          value={form.last_name}
          onChange={(event) => onChange("last_name", event.target.value)}
          required
        />
        <Input
          label="Age"
          name="age"
          type="number"
          min={13}
          max={120}
          step={1}
          value={form.age}
          onChange={(event) => onChange("age", event.target.value)}
          required
        />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={20}
          value={form.phone}
          onChange={(event) => onChange("phone", event.target.value)}
          required
        />
        <div className="sm:col-span-2">
          <Input
            label="Home address"
            name="home_address"
            autoComplete="street-address"
            maxLength={1000}
            value={form.home_address}
            onChange={(event) => onChange("home_address", event.target.value)}
            required
          />
        </div>
        <Input
          label={editing ? "New password (optional)" : "Password"}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={editing ? undefined : 8}
          maxLength={128}
          hint={editing ? "Leave blank to keep the current password." : "At least 8 characters."}
          value={form.password}
          onChange={(event) => onChange("password", event.target.value)}
          required={!editing}
        />
        {canManageRoles ? (
          <CustomSelect
            label="Role"
            value={form.role}
            tone="neutral"
            onValueChange={(value) => {
              if (value === "USER" || value === "ADMIN") onChange("role", value);
            }}
            options={[
              { value: "USER", label: "User" },
              { value: "ADMIN", label: "Administrator" },
            ]}
          />
        ) : (
          <div className="flex flex-col justify-center gap-1.5">
            <span className="text-xs font-medium uppercase tracking-[0.08em] text-graphite">
              Role
            </span>
            <span className="text-sm text-graphite">User</span>
          </div>
        )}
      </form>
    </AdminModal>
  );
}
