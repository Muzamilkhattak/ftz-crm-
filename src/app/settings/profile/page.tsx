import Link from "next/link";
import { FaCamera, FaShieldHalved, FaUser } from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { uploadProfilePictureAction } from "./actions";

export default async function ProfileSettingsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  return (
    <AppShell role={role} userName={user.name}>
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <FaUser className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
            <p className="text-xs text-slate-500">
              Upload your profile picture and view account details
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          {/* Avatar + Upload Form */}
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-blue-100 bg-blue-600 text-3xl font-bold text-white shadow-md">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
            </div>

            <form
              action={uploadProfilePictureAction}
              className="flex-1 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Profile Picture (PNG, JPG, WEBP, GIF — max 5 MB)
                </label>
                <input
                  name="avatar"
                  type="file"
                  required
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-700"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <FaCamera className="h-3.5 w-3.5" />
                Save Profile Picture
              </button>
            </form>
          </div>

          {/* Account Details */}
          <div className="grid gap-3 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Full Name
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {user.name}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Email
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {user.email}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Role
              </div>
              <div className="mt-0.5 font-semibold capitalize text-slate-900">
                {user.role.replaceAll("_", " ")}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Job Title
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {user.jobTitle ?? "—"}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <Link
              href="/settings/security"
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline"
            >
              <FaShieldHalved className="h-4 w-4" />
              Security settings (Password &amp; 2FA) →
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
