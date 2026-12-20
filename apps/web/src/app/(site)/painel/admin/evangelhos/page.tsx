"use client";

import { AdminGuard } from "@/components/admin/AdminShell";
import { GospelsAdmin } from "@/components/admin/GospelsAdmin";

export default function AdminEvangelhosPage() {
  return (
    <AdminGuard needsApi>
      <GospelsAdmin />
    </AdminGuard>
  );
}
