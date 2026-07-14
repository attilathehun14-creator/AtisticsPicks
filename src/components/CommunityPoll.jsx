
import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, PieChart, Check, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { SecureUserContent } from '@/lib/xssProtection.jsx';
import { sanitizeInput } from '@/lib/xssProtection.jsx';

export function CommunityPoll() {
    const { user, showLogin } = useAuth();
    const { toast } = useToast();
    const { t } = useTranslation();
    const [poll, setPoll] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [userVote, setUserVote] = useState(null);

    const fetchPollData = useCallback(async () => {
        setLoading(true);
        try {
            const { data: activePoll, error: pollError } = await supabase
                .from('polls')
                .select('*, poll_options(*)')
                .eq('is_active', true)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (pollError) throw pollError;
            
            if (activePoll) {
                // Sanitize poll data
                activePoll.question = sanitizeInput(activePoll.question);
                activePoll.poll_options = activePoll.poll_options.map(opt => ({
                    ...opt,
                    option_text: sanitizeInput(opt.option_text)
                }));

                let userVoteId = null;
                if (user) {
                    const { data: voteData, error: voteError } = await supabase
                        .from('poll_votes')
                        .select('poll_option_id')
                        .eq('poll_id', activePoll.id)
                        .eq('user_id', user.id)
                        .maybeSingle();
                    
                    if (voteError) throw voteError;
                    if (voteData) {
                        userVoteId = voteData.poll_option_id;
                    }
                }
                setUserVote(userVoteId);
                setPoll(activePoll);
            } else {
                setPoll(null);
            }
        } catch (error) {
            console.error("Error fetching poll:", error);
            toast({
                title: t('communityPoll.fetchErrorTitle'),
                description: t('communityPoll.fetchErrorDescription'),
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    }, [user, toast, t]);

    useEffect(() => {
        fetchPollData();
        
        const pollChannel = supabase
            .channel('community-poll-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_options' }, (payload) => {
                setPoll(prevPoll => {
                    if (!prevPoll || payload.table !== 'poll_options' || payload.new.poll_id !== prevPoll.id) {
                        return prevPoll;
                    }
                    const updatedOptions = prevPoll.poll_options.map(opt => 
                        opt.id === payload.new.id ? { ...payload.new, option_text: sanitizeInput(payload.new.option_text) } : opt
                    );
                    return { ...prevPoll, poll_options: updatedOptions };
                });
            })
            .subscribe();

        return () => {
            supabase.removeChannel(pollChannel);
        };

    }, [fetchPollData]);

    const handleVote = async (optionId) => {
        if (!user) {
            toast({
                title: t('communityPoll.loginRequiredTitle'),
                description: t('communityPoll.loginRequiredDescription'),
                variant: 'destructive',
            });
            showLogin();
            return;
        }

        if (userVote || submitting) return;

        setSubmitting(true);
        try {
            const { data, error } = await supabase.functions.invoke('submit-poll-vote', {
                body: {
                    pollId: poll.id,
                    optionId,
                },
            });

            if (error) throw error;
            if (data && data.success === false) {
                throw new Error(data.error || 'Vote failed');
            }

            setUserVote(optionId);
            toast({
                title: t('communityPoll.voteSuccessTitle'),
                description: t('communityPoll.voteSuccessDescription'),
            });
            fetchPollData();

        } catch (error) {
            console.error("Error submitting vote:", error);
            toast({
                title: t('communityPoll.voteErrorTitle'),
                description: error.message.includes('already voted') 
                    ? t('communityPoll.alreadyVotedError') 
                    : (error.message || t('communityPoll.voteErrorDescription')),
                variant: 'destructive',
            });
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <Card className="border-purple-500/20 bg-gradient-to-br from-purple-900/20 to-slate-900/20 animate-pulse">
                <CardHeader className="p-4">
                    <div className="h-5 bg-slate-700 rounded w-3/4"></div>
                </CardHeader>
                <CardContent className="p-4 space-y-2">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="h-8 bg-slate-800 rounded"></div>
                    ))}
                </CardContent>
            </Card>
        );
    }

    if (!poll) {
        return (
            <Card className="border-purple-500/20 bg-gradient-to-br from-purple-900/20 to-slate-900/20">
                <CardContent className="p-6 text-center text-slate-400">
                    <PieChart className="mx-auto h-8 w-8 mb-2 text-purple-400" />
                    <p>{t('communityPoll.noActivePoll')}</p>
                </CardContent>
            </Card>
        );
    }

    const totalVotes = poll.poll_options.reduce((sum, option) => sum + option.votes, 0);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.8 }}
        >
            <Card className="border-purple-500/20 bg-gradient-to-br from-purple-900/20 to-slate-900/20">
                <CardHeader className="p-4">
                    <CardTitle className="text-base font-bold text-purple-400 flex items-center">
                        <PieChart className="h-4 w-4 mr-2" />
                        {t('communityPoll.title')}
                    </CardTitle>
                    <SecureUserContent content={poll.question} className="text-sm text-slate-300 pt-1" />
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                    {poll.poll_options.sort((a, b) => a.id - b.id).map(option => {
                        const percentage = totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
                        const isVotedOption = userVote === option.id;

                        return (
                            <motion.div key={option.id} layout>
                                <Button
                                    variant="outline"
                                    className="w-full justify-start h-auto p-0 bg-slate-800/40 border-slate-700 hover:bg-slate-700/60 transition-all duration-300 overflow-hidden relative"
                                    onClick={() => handleVote(option.id)}
                                    disabled={submitting || !!userVote}
                                >
                                    <div className="flex items-center w-full">
                                        <AnimatePresence>
                                            {userVote && (
                                                <motion.div
                                                    className="absolute top-0 left-0 h-full bg-purple-500/20"
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${percentage}%` }}
                                                    transition={{ duration: 0.5, ease: "easeInOut" }}
                                                />
                                            )}
                                        </AnimatePresence>
                                        <div className="relative z-10 flex items-center justify-between w-full px-3 py-2">
                                            <span className="text-sm text-slate-200">{option.option_text}</span>
                                            <AnimatePresence mode="wait">
                                                {userVote ? (
                                                    <motion.div
                                                        key="result"
                                                        initial={{ opacity: 0, scale: 0.5 }}
                                                        animate={{ opacity: 1, scale: 1 }}
                                                        exit={{ opacity: 0, scale: 0.5 }}
                                                        className="flex items-center"
                                                    >
                                                        {isVotedOption && <Check className="h-4 w-4 text-green-400 mr-2" />}
                                                        <span className="text-sm font-bold text-purple-300">{percentage.toFixed(0)}%</span>
                                                    </motion.div>
                                                ) : (
                                                    <motion.div
                                                        key="vote"
                                                        initial={{ opacity: 0 }}
                                                        animate={{ opacity: 1 }}
                                                        exit={{ opacity: 0 }}
                                                    >
                                                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>
                                </Button>
                            </motion.div>
                        );
                    })}
                    {!user && (
                        <div className="text-center text-xs text-slate-400 pt-2 flex items-center justify-center">
                            <Lock className="h-3 w-3 mr-1.5" />
                            {t('communityPoll.loginToVote')}
                        </div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    );
}
