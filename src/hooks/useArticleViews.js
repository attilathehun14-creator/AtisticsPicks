import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';

export const useArticleViews = (articleId) => {
  const [viewCount, setViewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const lastId = useRef(null);

  useEffect(() => {
    // Prevent double execution in React Strict Mode for the SAME article, but
    // still register a fresh view when the component is reused with a new id.
    if (lastId.current === articleId) return;
    lastId.current = articleId;

    if (!articleId) {
        setLoading(false);
        return;
    }

    const fetchIpAndRegisterView = async () => {
      try {
        setLoading(true);
        // 1. Get initial view count from the article
        const { data: articleData, error: articleError } = await supabase
          .from('weekly_articles')
          .select('view_count')
          .eq('id', articleId)
          .single();

        if (articleError) {
             console.error('Error fetching article view count:', articleError);
             // We continue execution to at least try to register the view, 
             // but we might not have the correct initial count.
        }
        
        // Optimistically set the count
        let currentCount = articleData?.view_count || 0;
        setViewCount(currentCount);

        // 2. Get User IP
        // Using a public IP service
        // 3 sn timeout: ipify yavaşsa görüntüleme kaydını bloklamasın (AbortSignal.timeout
        // atınca catch'e düşer, sayfa normal çalışmaya devam eder).
        const ipRes = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(3000) });
        if (!ipRes.ok) throw new Error('Failed to fetch IP');
        
        const ipData = await ipRes.json();
        const ipAddress = ipData.ip;

        if (!ipAddress) {
            setLoading(false);
            return;
        }

        // Register through RPC so visitor IP rows are never exposed to clients.
        const { data, error: recordError } = await supabase
          .rpc('record_article_view', {
            p_article_id: articleId,
            p_ip_address: ipAddress,
          });

        if (recordError) {
           console.error('Error recording article view:', recordError);
           setLoading(false);
           return;
        }

        const result = Array.isArray(data) ? data[0] : data;
        if (result?.view_count !== undefined) {
          setViewCount(result.view_count);
        } else if (result?.inserted) {
          setViewCount(currentCount + 1);
        }
      } catch (err) {
        console.error('Error in useArticleViews:', err);
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    fetchIpAndRegisterView();
  }, [articleId]);

  return { viewCount, loading, error };
};
