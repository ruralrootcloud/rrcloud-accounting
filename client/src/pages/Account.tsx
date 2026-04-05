import { useAuth } from '../context/AuthContext'

export function Account() {
  const { user, logout } = useAuth()

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-zinc-900">Account</h1>
        <p className="text-sm text-zinc-600">Signed in as {user?.email}</p>
      </header>

      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500">Name</dt>
            <dd className="font-medium text-zinc-900">{user?.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500">Role</dt>
            <dd className="font-medium capitalize text-zinc-900">{user?.role}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        onClick={() => logout()}
        className="w-full min-h-12 rounded-lg border border-red-200 bg-red-50 font-medium text-red-900 hover:bg-red-100"
      >
        Sign out
      </button>
    </div>
  )
}
