
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, AlertTriangle, Crown, Ticket, Medal } from 'lucide-react';
import { getLeaderboardSafe } from '@/lib/safeQueries';

const LeaderboardPage = React.memo(() => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchAllUsers = async () => {
      if(isMounted) setLoading(true);
      if(isMounted) setError(null);
      try {
        const { data, error: dbError } = await getLeaderboardSafe();

        if (dbError) throw dbError;
        if(isMounted) setUsers(data);
      } catch (err) {
        console.error(err);
        if(isMounted) setError('Liderlik tablosu yüklenirken bir hata oluştu.');
      } finally {
        if(isMounted) setLoading(false);
      }
    };

    fetchAllUsers();
    
    return () => { isMounted = false; };
  }, []);

  const getRankColor = (rank) => {
    switch (rank) {
      case 0: return 'text-yellow-400';
      case 1: return 'text-gray-400';
      case 2: return 'text-amber-600';
      default: return 'text-slate-400';
    }
  };

  const getRankIcon = (rank) => {
    switch (rank) {
      case 0: return <Medal className="h-5 w-5 text-yellow-400" />;
      case 1: return <Medal className="h-5 w-5 text-gray-400" />;
      case 2: return <Medal className="h-5 w-5 text-amber-600" />;
      default: return <span className="text-sm w-5 text-center font-mono">{rank + 1}</span>;
    }
  };

  const renderLeaderboard = () => {
    if (loading) {
      return (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="h-12 w-12 animate-spin text-green-400" />
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col justify-center items-center py-20 text-red-400">
          <AlertTriangle className="h-12 w-12 mb-4" />
          <p>{error}</p>
        </div>
      );
    }

    if (users.length === 0) {
      return (
        <div className="text-center py-20 text-slate-500">
          <p>Liderlik tablosunda gösterilecek kullanıcı bulunmuyor.</p>
        </div>
      );
    }

    return (
      <ul className="space-y-2">
        {users.map((user, index) => (
          <motion.li
            key={user.id}
            className={`flex items-center justify-between p-3 rounded-lg transition-colors ${index < 3 ? 'bg-slate-800/50 border border-slate-700' : 'bg-slate-900/50'}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.03 }}
          >
            <div className="flex items-center space-x-4">
              <div className={`flex items-center justify-center w-8 font-bold text-lg ${getRankColor(index)}`}>
                {getRankIcon(index)}
              </div>
              <span className={`font-semibold truncate ${index < 3 ? getRankColor(index) : 'text-slate-100'}`} title={user.name || 'Anonim'}>
                {user.name || 'Anonim'}
              </span>
            </div>
            <div className="flex items-center space-x-2 text-lg font-bold text-yellow-400">
              <Ticket className="h-5 w-5" />
              <span>{user.tickets.toLocaleString('tr-TR')}</span>
            </div>
          </motion.li>
        ))}
      </ul>
    );
  };

  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-12"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <div className="flex justify-center items-center gap-4 mb-4">
            <Crown className="h-12 w-12 text-green-400"/>
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
              Liderlik Tablosu
            </h1>
        </div>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Platformdaki en çok ticket sahibi olan kullanıcıların sıralaması.
        </p>
      </motion.header>

      <Card className="max-w-4xl mx-auto bg-slate-900/70 border-slate-800 backdrop-blur-sm">
        <CardContent className="p-4 md:p-6">
          {renderLeaderboard()}
        </CardContent>
      </Card>
    </div>
  );
});

export default LeaderboardPage;
