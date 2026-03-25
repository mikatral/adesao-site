'use client';

import { useState } from 'react';

export default function LogoutButton() {
  const [loading, setLoading] = useState(false);

  async function onLogout() {
    setLoading(true);
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => null);
    window.location.href = '/admin/login';
  }

  return (
    <button className="secondary" onClick={onLogout} disabled={loading}>
      {loading ? 'Saindo...' : 'Sair'}
    </button>
  );
}
