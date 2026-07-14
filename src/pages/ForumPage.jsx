import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, PlusCircle, ArrowRight, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';
import { fetchForumCategories, fetchRecentForumThreads } from '@/infrastructure/api/forum.api.js';

const ForumPage = () => {
    const { profile } = useAuth();
    const [categories, setCategories] = useState([]);
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const { data: categoriesData, error: categoriesError } = await fetchForumCategories();
                if (categoriesError) throw categoriesError;
                setCategories(categoriesData);

                const { data: threadsData, error: threadsError } = await fetchRecentForumThreads();
                if (threadsError) throw threadsError;
                setThreads(threadsData);

            } catch (error) {
                console.error("Error fetching forum data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    if (loading) {
        return <div className="text-center text-white p-10">Yükleniyor...</div>;
    }

    return (
        <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="container mx-auto p-4 md:p-6"
        >
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-white flex items-center">
                    <MessageSquare className="mr-3 h-8 w-8 text-red-400" />
                    VIP Forum
                </h1>
                {profile?.can_create_thread && (
                    <Link to="/forum/create">
                        <Button className="bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 text-white">
                            <PlusCircle className="mr-2 h-5 w-5" />
                            Yeni Başlık Aç
                        </Button>
                    </Link>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2">
                    <Card className="bg-gray-800/50 border-gray-700 text-white">
                        <CardHeader>
                            <CardTitle>Son Başlıklar</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-4">
                                {threads.map(thread => (
                                    <li key={thread.id} className="p-3 bg-gray-900/50 rounded-lg hover:bg-gray-700/50 transition-colors duration-200">
                                        <Link to={`/forum/thread/${thread.id}`} className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold text-red-400">{thread.title}</p>
                                                <p className="text-sm text-gray-400">
                                                    <span className="font-bold">{thread.author_name}</span> tarafından, <span className="text-gray-500">{formatDate(thread.last_post_at || thread.created_at)}</span>
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <Badge variant="secondary">{thread.category_name}</Badge>
                                                <p className="text-sm text-gray-400 mt-1">{thread.post_count || 0} yanıt</p>
                                            </div>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                </div>
                <div className="space-y-6">
                    <Card className="bg-gray-800/50 border-gray-700 text-white">
                        <CardHeader>
                            <CardTitle>Kategoriler</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-3">
                                {categories.map(category => (
                                    <li key={category.id} className="p-3 bg-gray-900/50 rounded-lg hover:bg-gray-700/50 transition-colors duration-200">
                                        <Link to="#" className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold">{category.name}</p>
                                                <p className="text-sm text-gray-400">{category.description}</p>
                                            </div>
                                            <ArrowRight className="h-5 w-5 text-gray-500" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                     <Card className="bg-yellow-900/30 border-yellow-500/50 text-white">
                        <CardHeader>
                            <CardTitle className="flex items-center text-yellow-400">
                                <ShieldAlert className="mr-2 h-5 w-5" />
                                Forum Kuralları
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-2 text-sm text-yellow-200 list-disc list-inside">
                                <li>Ahlaksızlık, argo veya küfür içeren mesajlar yasaktır.</li>
                                <li>Spam yapmak veya art arda anlamsız mesajlar göndermek yasaktır.</li>
                                <li>Kurallara uymayan kullanıcılar uyarılmaksızın forumdan uzaklaştırılır.</li>
                                <li className="font-bold">Uzaklaştırılan kullanıcıların biletleri iade edilmez.</li>
                            </ul>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </motion.div>
    );
};

export default ForumPage;
