import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, User, Loader2, Check, X } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';
import { Input } from '@/components/ui/input.jsx';
import { useToast } from '@/components/ui/use-toast.js';

export default function AdminPasswordManagementPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newPassword, setNewPassword] = useState('');
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, email')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      toast({ title: 'Kullanıcılar yüklenemedi', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (userId) => {
    if (!newPassword) {
      toast({ title: 'Hata', description: 'Yeni şifre giriniz', variant: 'destructive' });
      return;
    }
    if (!window.confirm('Bu kullanıcının şifresini güncellemek istediğinizden emin misiniz?')) return;

    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.functions.invoke('admin-update-password', {
        body: { userId, newPassword },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });

      if (error) throw error;

      toast({ title: 'Başarılı', description: 'Şifre güncellendi.' });
      setNewPassword('');
      setSelectedUserId(null);
      fetchUsers();
    } catch (error) {
      toast({ title: 'Şifre güncellenemedi', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-4xl space-y-6">

        <div className="admin-page-header">
          <div className="flex items-center gap-3">
          <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="admin-page-title">Şifre Yönetimi</h1>
            <p className="admin-page-subtitle">Kullanıcı hesaplarını bulun ve şifre güncelleme işlemini kontrollü biçimde tamamlayın.</p>
          </div>
          </div>
        </div>

        <div className="admin-card overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-800">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            <h2 className="admin-section-title">Kullanıcı Listesi</h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
            </div>
          ) : users.length === 0 ? (
            <div className="admin-empty-state m-5">Kullanıcı bulunamadı.</div>
          ) : (
            <div className="divide-y divide-slate-800">
              {users.map(user => (
                <div key={user.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-slate-800/35 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                      <User className="h-4 w-4 text-slate-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{user.name || '—'}</p>
                      <p className="text-xs text-slate-400">{user.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedUserId === user.id ? (
                      <>
                        <Input
                          type="password"
                          placeholder="Yeni şifre"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="admin-input w-full sm:w-48 h-10"
                          autoFocus
                        />
                        <button
                          onClick={() => handleUpdatePassword(user.id)}
                          disabled={saving || !newPassword}
                          className="admin-primary-button min-h-10 text-xs"
                        >
                          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          Kaydet
                        </button>
                        <button
                          onClick={() => { setSelectedUserId(null); setNewPassword(''); }}
                          className="admin-secondary-button min-h-10 px-2"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => { setSelectedUserId(user.id); setNewPassword(''); }}
                        className="admin-secondary-button text-xs"
                      >
                        Şifre Güncelle
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
