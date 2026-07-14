import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, X, Trash2, CheckCheck, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';

const Notifications = ({ notifications, onMarkAsRead, onDeleteAll, onDelete, onClose }) => {
  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -10 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="absolute top-full right-0 mt-2 w-80 md:w-96 bg-slate-900/90 backdrop-blur-lg border border-slate-700 rounded-lg shadow-2xl z-50 flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="p-3 flex justify-between items-center border-b border-slate-700/50 flex-shrink-0">
        <h3 className="font-semibold text-white flex items-center">
          <Bell className="mr-2 h-5 w-5 text-green-400" />
          Bildirimler
          {unreadCount > 0 && (
            <Badge variant="destructive" className="ml-2 animate-pulse">{unreadCount}</Badge>
          )}
        </h3>
        <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-slate-400 hover:bg-slate-700" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-grow overflow-y-auto max-h-96">
        {notifications.length > 0 ? (
          <ul>
            <AnimatePresence>
              {notifications.map((notif, index) => (
                <motion.li
                  key={notif.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -50, transition: { duration: 0.2 } }}
                  transition={{ delay: index * 0.05 }}
                  className={`p-3 border-b border-slate-800 transition-colors duration-300 ${!notif.is_read ? 'bg-green-500/10' : 'hover:bg-slate-800/50'}`}
                >
                  <div className="flex justify-between items-start space-x-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                         <p className="font-semibold text-white pr-2 break-words">{notif.title}</p>
                      </div>
                      <p className="text-sm text-slate-300 mt-1 break-words">{notif.message}</p>
                      <p className="text-xs text-slate-500 mt-2">
                        {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true, locale: tr })}
                      </p>
                    </div>
                    <div className="flex flex-col space-y-1">
                       {!notif.is_read && 
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-slate-400 hover:text-green-400 hover:bg-green-500/10"
                          onClick={() => onMarkAsRead([notif.id])}
                        >
                          <CheckCheck className="h-4 w-4" />
                        </Button>
                      }
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                        onClick={() => onDelete(notif.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <div className="p-8 text-center text-slate-400 flex flex-col items-center justify-center h-full">
            <Inbox className="h-12 w-12 text-slate-600 mb-4" />
            <p className="font-semibold">Bildirim kutunuz boş</p>
            <p className="text-sm text-slate-500">Yeni bildirimler burada görünecektir.</p>
          </div>
        )}
      </div>

      {notifications.length > 0 && (
        <div className="p-2 border-t border-slate-700/50 flex justify-between items-center flex-shrink-0">
          <Button
            variant="link"
            className="w-full text-slate-400 text-xs"
            onClick={() => onMarkAsRead(notifications.filter(n => !n.is_read).map(n => n.id))}
            disabled={unreadCount === 0}
          >
            Tümünü Oku
          </Button>
          <Button
            variant="link"
            className="w-full text-red-500/80 hover:text-red-500 text-xs"
            onClick={onDeleteAll}
          >
            Tümünü Sil
          </Button>
        </div>
      )}
    </motion.div>
  );
};

export default Notifications;