
import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { Loader2, AlertTriangle, Crown, Ticket, Medal } from 'lucide-react';
import { getTopTicketHoldersSafe } from '@/lib/safeQueries';

const TopTicketHolders = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchTopUsers = async () => {
      setLoading(true);
      setError(null);

      try {
        const { data, error: queryError } = await getTopTicketHoldersSafe(15);

        if (queryError) throw queryError;
        
        if (isMounted) {
          // Data already filtered by safeQueries - no email present
          setUsers(data || []);
        }
      } catch (err) {
        console.error(err);
        if (isMounted) {
          setError('Liderlik tablosu yüklenirken bir hata oluştu.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchTopUsers();

    return () => {
      isMounted = false;
    };
  }, []);

  const getRankColor = (rank) => {
    switch (rank) {
      case 0: return 'text-yellow-400';
      case 1: return 'text-gray-300';
      case 2: return 'text-amber-600';
      default: return 'text-slate-400';
    }
  };

  const getRankIcon = (rank) => {
    switch (rank) {
      case 0: return <Medal className="h-4 w-4 text-yellow-400" />;
      case 1: return <Medal className="h-4 w-4 text-gray-300" />;
      case 2: return <Medal className="h-4 w-4 text-amber-600" />;
      default: return <span className="text-xs w-4 text-center font-mono font-bold text-slate-500">{rank + 1}</span>;
    }
  };

  return (
    <Card className="bg-slate-900/70 border-slate-800/60 backdrop-blur-sm shadow-xl w-full block overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between p-4 border-b border-slate-800/40 bg-slate-900/40">
        <CardTitle className="text-base md:text-lg font-bold text-emerald-400 flex items-center gap-2">
          <Crown className="h-5 w-5 text-yellow-500" />
          En Fazla Ticket Sahibi Üyeler
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 min-h-[200px] flex flex-col">
        {loading ? (
          <div className="flex flex-1 justify-center items-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400 opacity-70" />
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col justify-center items-center py-10 text-red-400 bg-red-900/5 rounded-lg border border-red-900/10">
            <AlertTriangle className="h-8 w-8 mb-2 opacity-50" />
            <p className="text-xs text-center px-4 font-medium">{error}</p>
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-1 flex-col justify-center items-center py-10 text-slate-500">
             <Ticket className="h-8 w-8 mb-2 opacity-20" />
             <p className="text-xs font-medium">Henüz veri bulunmuyor</p>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {users.map((user, index) => (
              <motion.li
                key={user.id || index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="flex items-center justify-between p-2 rounded-lg transition-all hover:bg-slate-800/40 border border-transparent hover:border-slate-700/30 group"
              >
                <div className="flex items-center space-x-3 overflow-hidden">
                  <div className={`flex items-center justify-center shrink-0 w-6 h-6 rounded-full bg-slate-950/50 border border-slate-800/50`}>
                    {getRankIcon(index)}
                  </div>
                  <span className={`text-sm font-semibold truncate transition-colors ${index < 3 ? getRankColor(index) : 'text-slate-200 group-hover:text-white'}`} title={user.name || 'Anonim'}>
                    {user.name || 'Anonim'}
                  </span>
                </div>
                <div className="flex items-center space-x-1.5 text-xs font-bold text-yellow-400 bg-yellow-400/10 px-2.5 py-1 rounded-full border border-yellow-400/20 shrink-0">
                  <Ticket className="h-3 w-3" />
                  <span>{user.tickets || 0}</span>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export default TopTicketHolders;
