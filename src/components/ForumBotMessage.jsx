
import React from 'react';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ShieldAlert } from 'lucide-react';
import { SecureUserContent } from '@/lib/xssProtection.jsx';

const ForumBotMessage = ({ post }) => {
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-start space-x-4 p-4 bg-yellow-900/40 border border-yellow-500/50 rounded-lg"
        >
            <Avatar className="h-12 w-12">
                <AvatarImage src="https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/800b7ec058bb2533480e8293e30e888f.jpg" alt="Sistem Uyarısı" />
                <AvatarFallback>SU</AvatarFallback>
            </Avatar>
            <div className="flex-1">
                <div className="flex items-center space-x-2">
                    <p className="font-bold flex items-center text-yellow-400">
                        <ShieldAlert className="h-5 w-5 mr-2" />
                        Sistem Uyarısı
                    </p>
                    <p className="text-xs text-yellow-300/80">{formatDate(post.created_at)}</p>
                </div>
                <SecureUserContent content={post.content} className="mt-2 text-yellow-200/90 whitespace-pre-wrap text-sm" />
            </div>
        </motion.div>
    );
};

export default ForumBotMessage;
