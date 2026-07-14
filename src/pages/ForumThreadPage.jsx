import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2, Send, MessageSquare, Timer, Star, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import ForumBotMessage from '@/components/ForumBotMessage';
import { buildSessionDraftKey, clearSessionDraft, readSessionDraft, writeSessionDraft } from '@/lib/sessionDraft.js';
import { createForumPost, fetchForumThreadDetails, fetchForumThreadPosts } from '@/infrastructure/api/forum.api.js';

const POST_COOLDOWN_SECONDS = 30;
const ADMIN_POST_COOLDOWN_SECONDS = 3;
const BOT_MESSAGE_INTERVAL_MS = 7 * 60 * 1000; // 7 minutes

const ADMIN_AVATARS = {
    'Atilla Arda Bora': 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/ee2954896ef9c9d6a95a6e2ef3d7e187.jpg',
    'Erbil Kutlu': 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/db53ebc1d38ebd2b3e1157259948c28b.png',
    'Bora Andaç': 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/e0afca30fe1fdd176c4556c34c07aef4.jpg',
};

const BOT_MESSAGE_CONTENT = `Forumumuzda hakaret, küfür, argo kullanımına ve gerçek kişilere doğrudan ya da dolaylı yoldan yapılan olumsuz söylemlere kesinlikle izin verilmez.
Topluluğumuzun sağlıklı ve saygılı bir şekilde iletişim kurabilmesi için lütfen bu kurallara dikkat ediniz.

🔒 Kural ihlallerinde içerikler silinir ve üyelik kısıtlaması uygulanabilir.

Teşekkür ederiz.`;

const ForumThreadPage = () => {
    const { threadId } = useParams();
    const { user, profile } = useAuth();
    const { toast } = useToast();
    const [thread, setThread] = useState(null);
    const [posts, setPosts] = useState([]);
    const [newPostContent, setNewPostContent] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const endOfPostsRef = useRef(null);
    const botTimerRef = useRef(null);
    const draftKey = buildSessionDraftKey(`forum-thread-${threadId}`, user?.id);

    const hydrateThreadPosts = async () => {
        const { data: postsData, error: postsError } = await fetchForumThreadPosts(threadId);
        if (postsError) throw postsError;
        setPosts((postsData || []).map((post) => ({
            ...post,
            profiles: { name: post.author_name, role: post.author_role },
        })));
    };

    // UX-only rate limit — localStorage is clearable by user, server-side enforcement needed
    const getCooldownKey = () => `forum_cooldown_timestamp_${user?.id}`;

    const addBotMessageToPosts = () => {
        const botPost = {
            id: `bot-${Date.now()}`,
            isBot: true,
            created_at: new Date().toISOString(),
            content: BOT_MESSAGE_CONTENT,
            profiles: { name: 'Sistem Uyarısı' } 
        };
        setPosts(currentPosts => [...currentPosts, botPost]);
    };

    useEffect(() => {
        const startBotTimer = () => {
            addBotMessageToPosts();
            botTimerRef.current = setInterval(addBotMessageToPosts, BOT_MESSAGE_INTERVAL_MS);
        };
        
        startBotTimer();

        return () => {
            if (botTimerRef.current) {
                clearInterval(botTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!user) return;

        const cooldownEndTime = localStorage.getItem(getCooldownKey());
        if (cooldownEndTime) {
            const remainingTime = Math.ceil((parseInt(cooldownEndTime, 10) - Date.now()) / 1000);
            if (remainingTime > 0) {
                setCooldown(remainingTime);
            } else {
                localStorage.removeItem(getCooldownKey());
            }
        }
    }, [user]);

    useEffect(() => {
        if (!user?.id || !threadId) return;
        const draft = readSessionDraft(draftKey, null);
        if (draft?.newPostContent) {
            setNewPostContent(draft.newPostContent);
        }
    }, [draftKey, threadId, user?.id]);

    // Debounce draft persistence — every keystroke wrote to sessionStorage,
    // which is sync IO on the main thread + JSON.stringify cost. 400ms debounce
    // keeps the same crash-recovery guarantee while idling between strokes.
    useEffect(() => {
        if (!user?.id || !threadId) return;
        const timer = setTimeout(() => {
            writeSessionDraft(draftKey, { newPostContent });
        }, 400);
        return () => clearTimeout(timer);
    }, [draftKey, newPostContent, threadId, user?.id]);

    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setInterval(() => {
                setCooldown((prev) => {
                    const newCooldown = prev - 1;
                    if (newCooldown <= 0) {
                        if (user) {
                            localStorage.removeItem(getCooldownKey());
                        }
                        return 0;
                    }
                    return newCooldown;
                });
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [cooldown, user]);

    useEffect(() => {
        const fetchThreadData = async () => {
            try {
                const { data: threadRows, error: threadError } = await fetchForumThreadDetails(threadId);
                if (threadError) throw threadError;
                const threadData = Array.isArray(threadRows) ? threadRows[0] : threadRows;
                setThread(threadData ? {
                    ...threadData,
                    profiles: { name: threadData.author_name, role: threadData.author_role },
                } : null);

                await hydrateThreadPosts();
            } catch (error) {
                console.error("Error fetching thread data:", error);
                toast({ title: "Hata", description: "Başlık verileri alınamadı.", variant: "destructive" });
            } finally {
                setLoading(false);
            }
        };

        fetchThreadData();
    }, [threadId, toast]);

    useEffect(() => {
        const channel = supabase
            .channel(`forum_thread_${threadId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'forum_posts',
                    filter: `thread_id=eq.${threadId}`,
                },
                (payload) => {
                    if (payload.new.user_id === user?.id) {
                        return;
                    }
                    hydrateThreadPosts().catch((error) => {
                        console.error("Error refreshing thread posts:", error);
                    });
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [threadId, user?.id]);

    useEffect(() => {
        endOfPostsRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [posts]);

    const handlePostSubmit = async (e) => {
        e.preventDefault();
        if (!newPostContent.trim() || !user || !profile || cooldown > 0) return;
        setSubmitting(true);

        const newPost = {
            thread_id: threadId,
            user_id: user.id,
            content: newPostContent.trim(),
        };

        const optimisticPost = {
            ...newPost,
            id: Date.now(), 
            created_at: new Date().toISOString(),
            profiles: { name: profile.name },
        };

        setPosts(currentPosts => [...currentPosts, optimisticPost]);
        setNewPostContent('');
        clearSessionDraft(draftKey);
        
        try {
            const { error } = await createForumPost({
                threadId,
                content: newPostContent.trim(),
            });
            if (error) {
                setPosts(currentPosts => currentPosts.filter(p => p.id !== optimisticPost.id));
                toast({ title: "Hata", description: "Cevabınız gönderilemedi: " + error.message, variant: "destructive" });
                setNewPostContent(optimisticPost.content); 
                writeSessionDraft(draftKey, { newPostContent: optimisticPost.content });
            } else {
                const isAdmin = profile.role === 'admin';
                const currentCooldown = isAdmin ? ADMIN_POST_COOLDOWN_SECONDS : POST_COOLDOWN_SECONDS;
                const cooldownEndTime = Date.now() + currentCooldown * 1000;
                localStorage.setItem(getCooldownKey(), cooldownEndTime);
                setCooldown(currentCooldown);
            }
        } catch (error) {
             setPosts(currentPosts => currentPosts.filter(p => p.id !== optimisticPost.id));
             console.error("Error submitting post:", error);
             toast({ title: "Hata", description: "Cevabınız gönderilemedi: " + error.message, variant: "destructive" });
             setNewPostContent(optimisticPost.content);
             writeSessionDraft(draftKey, { newPostContent: optimisticPost.content });
        } finally {
            setSubmitting(false);
        }
    };

    const handleRefreshPage = () => {
        window.location.reload();
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
    };

    if (loading) {
        return <div className="flex justify-center items-center h-screen"><Loader2 className="h-8 w-8 animate-spin text-white" /></div>;
    }

    if (!thread) {
        return <div className="text-center text-white p-10">Başlık bulunamadı.</div>;
    }

    const sortedPosts = [...posts].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="container mx-auto max-w-4xl p-4"
        >
            <div className="mb-4">
                <Link to="/forum" className="text-red-400 hover:underline">&larr; Foruma Geri Dön</Link>
            </div>
            <Card className="bg-slate-900/50 border-slate-700/50 text-white">
                <CardHeader>
                    <CardTitle className="text-2xl flex items-center">
                        <MessageSquare className="mr-3 h-7 w-7" /> {thread.title}
                    </CardTitle>
                    <p className="text-sm text-gray-400">
                        <span className="font-bold">{thread.profiles.name}</span> tarafından oluşturuldu - {formatDate(thread.created_at)}
                    </p>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                        {sortedPosts.map((post) => {
                            if (post.isBot) {
                                return <ForumBotMessage key={post.id} post={post} />;
                            }
                            const isAdmin = post.profiles?.role === 'admin';
                            return (
                                <motion.div 
                                    key={post.id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="flex items-start space-x-4 p-4 hover:bg-slate-800/40 rounded-lg"
                                >
                                    <Avatar className="h-12 w-12">
                                        {/* AvatarImage sadece admin değilse veya özel bir durum varsa gösterilir */}
                                        {!isAdmin && (
                                            <AvatarImage src={`https://api.dicebear.com/7.x/initials/svg?seed=${post.profiles.name}`} />
                                        )}
                                        <AvatarFallback className={`${isAdmin ? 'bg-yellow-600/20 text-yellow-300' : 'bg-slate-700'}`}>
                                            {post.profiles.name.substring(0, 2).toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1">
                                        <div className="flex items-center space-x-2">
                                            <p className={`font-bold text-base flex items-center ${isAdmin ? 'text-yellow-400' : 'text-slate-100'}`}>
                                                {isAdmin && <Star className="h-4 w-4 mr-1.5 fill-current" />}
                                                {post.profiles.name}
                                            </p>
                                            <p className="text-xs text-gray-500">{formatDate(post.created_at)}</p>
                                        </div>
                                        <p className="mt-1 text-slate-300 whitespace-pre-wrap text-sm">{post.content}</p>
                                    </div>
                                </motion.div>
                            )
                        })}
                        <div ref={endOfPostsRef} />
                    </div>

                    <form onSubmit={handlePostSubmit} className="mt-6 border-t border-slate-700/50 pt-6">
                        <h3 className="text-lg font-semibold mb-2">Cevap Yaz</h3>
                        <Textarea
                            value={newPostContent}
                            onChange={(e) => setNewPostContent(e.target.value)}
                            placeholder="Cevabınızı buraya yazın..."
                            rows={4}
                            className="bg-slate-800 border-slate-600 focus:ring-red-500 text-sm"
                            disabled={submitting || cooldown > 0}
                        />
                        <div className="flex justify-end items-center mt-4 space-x-4">
                            {cooldown > 0 && (
                                <div className="text-sm text-yellow-400 flex items-center">
                                    <Timer className="mr-2 h-4 w-4" />
                                    <span>{cooldown} saniye beklemeniz gerekiyor.</span>
                                </div>
                            )}
                            <Button
                                type="button"
                                onClick={handleRefreshPage}
                                className="bg-gradient-to-r from-green-600 to-green-500 hover:from-green-700 hover:to-green-600"
                            >
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Forum Sayfasını Yenile
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting || !newPostContent.trim() || cooldown > 0}
                                className="bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 disabled:from-gray-500 disabled:to-gray-600"
                            >
                                {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                                Gönder
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </motion.div>
    );
};

export default ForumThreadPage;
