import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Users, Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import { N8nUser } from './types';

interface UserSelectionPageProps {
  onUserSelect: (user: N8nUser | null) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export default function UserSelectionPage({ onUserSelect, loading, error }: UserSelectionPageProps) {
  const [users, setUsers] = useState<N8nUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      setUsersLoading(true);
      if (!supabase) {
        // Demo mode - use static users
        setUsers([
          { id: 1, user_id: 'admin', user_name: 'Demo Admin' },
          { id: 2, user_id: 'user_A', user_name: 'User A' },
          { id: 3, user_id: 'user_B', user_name: 'User B' },
        ]);
        setUsersLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase.from('n8n_users').select('*');

        if (error) throw error;
        setUsers(data || []);
      } catch (err) {
        console.error('Error fetching users:', err);
        setUsers([]);
      } finally {
        setUsersLoading(false);
      }
    };

    fetchUsers();
  }, []);

  const handleSelectUser = async (user: N8nUser) => {
    setSelectedUserId(user.user_id);
    await onUserSelect(user);
  };

  const handleSelectWithoutUser = async () => {
    setSelectedUserId('without_user');
    await onUserSelect(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex items-center justify-center min-h-screen bg-slate-100 p-4"
    >
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl p-8 space-y-6 border border-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-indigo/30">
            AI
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-800">Select User</h2>
          <p className="text-slate-500 text-sm text-center">Choose a user to access the chatbot dashboard.</p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
            <div className="text-[11px] text-red-800 leading-tight">
              <strong>Error:</strong> {error}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {usersLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
            </div>
          ) : (
            <>
              {/* User Selection Buttons */}
              {users.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs uppercase font-bold text-slate-400 tracking-[0.15em] px-1">Registered Users</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {users.map((user) => (
                      <motion.button
                        key={user.user_id}
                        onClick={() => handleSelectUser(user)}
                        disabled={loading}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${
                          selectedUserId === user.user_id
                            ? 'border-indigo-600 bg-indigo-50'
                            : 'border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/30'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
                            {user.user_name?.charAt(0).toUpperCase() || 'U'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-slate-800 truncate">{user.user_name || user.user_id}</div>
                            <div className="text-xs text-slate-500">{user.user_id}</div>
                          </div>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {/* Without User Option */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <p className="text-xs uppercase font-bold text-slate-400 tracking-[0.15em] px-1">Other</p>
                <motion.button
                  onClick={handleSelectWithoutUser}
                  disabled={loading}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`w-full p-4 rounded-xl border-2 transition-all ${
                    selectedUserId === 'without_user'
                      ? 'border-amber-600 bg-amber-50'
                      : 'border-slate-200 bg-slate-50 hover:border-amber-300 hover:bg-amber-50/30'
                  } disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3`}
                >
                  <div className="w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">
                    ?
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-semibold text-slate-800">Tanpa User</div>
                    <div className="text-xs text-slate-500">View data without user filter</div>
                  </div>
                </motion.button>
              </div>
            </>
          )}
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 text-indigo-600">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm font-medium">Loading...</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
