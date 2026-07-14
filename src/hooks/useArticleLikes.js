import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useToast } from '@/components/ui/use-toast';

const getArticleLikeStorageKey = (articleId) => `article-liked:${articleId}`;
const LIKE_FINGERPRINT_STORAGE_KEY = 'article-like-fingerprint';

const ensureClientFingerprint = () => {
  if (typeof window === 'undefined') return null;

  try {
    let existing = window.localStorage.getItem(LIKE_FINGERPRINT_STORAGE_KEY);
    if (existing) return existing;

    const generated = [
      'browser',
      window.location.hostname || 'unknown-host',
      navigator.userAgent || 'unknown-agent',
      navigator.language || 'unknown-lang',
      crypto?.randomUUID?.() || String(Date.now()),
    ].join(':');

    window.localStorage.setItem(LIKE_FINGERPRINT_STORAGE_KEY, generated);
    return generated;
  } catch (error) {
    if (import.meta.env.DEV) console.warn('Could not create article like fingerprint:', error);
    return null;
  }
};

export const useArticleLikes = (articleId) => {
  const [likesCount, setLikesCount] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!articleId) {
        setLoading(false);
        return;
    }

    const fetchLikeStatus = async () => {
      try {
        setLoading(true);
        const { data: articleData, error: articleError } = await supabase
          .from('weekly_articles')
          .select('likes')
          .eq('id', articleId)
          .single();

        if (articleError) {
          console.error('Error fetching article likes:', articleError);
        }

        setLikesCount(articleData?.likes || 0);

        try {
          const fingerprint = ensureClientFingerprint();
          if (fingerprint) {
            const { data: statusData, error: statusError } = await supabase
              .rpc('get_article_like_status', {
                p_article_id: articleId,
                p_ip_address: fingerprint,
              });

            if (!statusError) {
              const status = Array.isArray(statusData) ? statusData[0] : statusData;
              if (status) {
                setLikesCount(status.likes_count || articleData?.likes || 0);
                setHasLiked(!!status.has_liked);
                return;
              }
            } else {
              if (import.meta.env.DEV) console.warn('Could not fetch article like status via RPC:', statusError);
            }
          }

          const likedLocally = window.localStorage.getItem(getArticleLikeStorageKey(articleId)) === '1';
          setHasLiked(likedLocally);
        } catch (storageError) {
          if (import.meta.env.DEV) console.warn('Could not read article like state from storage:', storageError);
          setHasLiked(false);
        }
      } catch (error) {
        console.error('Error in fetchLikeStatus:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchLikeStatus();
  }, [articleId]);

  const toggleLike = async () => {
    if (processing) return;
    if (hasLiked) {
      toast({
        title: "Zaten beğendiniz",
        description: "Bu makaleyi daha önce beğendiniz.",
        variant: "default",
      });
      return;
    }

    setProcessing(true);
    try {
      let result = null;
      let functionError = null;

      const { data, error: likeError } = await supabase.functions.invoke('record-article-like', {
        body: {
          articleId,
        },
      });

      if (!likeError && data?.success !== false) {
        result = data;
      } else {
        functionError = likeError || new Error(data?.error || 'Beğeni kaydedilemedi');
      }

      if (!result) {
        const fingerprint = ensureClientFingerprint();
        if (!fingerprint) {
          throw functionError || new Error('Beğeni kimliği oluşturulamadı');
        }

        const { data: rpcData, error: rpcError } = await supabase.rpc('record_article_like', {
          p_article_id: articleId,
          p_ip_address: fingerprint,
        });

        if (rpcError) {
          throw rpcError;
        }

        const rpcResult = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        result = {
          likesCount: rpcResult?.likes_count ?? likesCount,
          inserted: rpcResult?.inserted ?? false,
        };
      }

      if (result && result.inserted === false) {
        setHasLiked(true);
        setLikesCount(result.likesCount || likesCount);
        try {
          window.localStorage.setItem(getArticleLikeStorageKey(articleId), '1');
        } catch (storageError) {
          if (import.meta.env.DEV) console.warn('Could not persist article like state:', storageError);
        }
        toast({
          title: "Zaten beğendiniz",
          description: "Bu makaleyi daha önce beğendiniz.",
        });
        return;
      }

      setLikesCount(result?.likesCount ?? (likesCount + 1));
      setHasLiked(true);
      try {
        window.localStorage.setItem(getArticleLikeStorageKey(articleId), '1');
      } catch (storageError) {
        if (import.meta.env.DEV) console.warn('Could not persist article like state:', storageError);
      }
      
      toast({
        title: "Teşekkürler!",
        description: "Beğeniniz kaydedildi.",
        className: "bg-green-600 text-white border-none",
      });

    } catch (error) {
      console.error('Error toggling like:', error);
      toast({
        title: "Hata",
        description: error?.message || "Beğeni kaydedilemedi. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  return { likesCount, hasLiked, toggleLike, loading, processing };
};
