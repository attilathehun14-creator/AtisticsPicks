import { useState, useEffect } from 'react';
import { useAuth } from './useAuth';
import { fetchSecureContent } from '@/lib/secureDataHandler';

export const useSecureTicketContent = (analysisId, analysisType, isUnlocked) => {
    const [secureContent, setSecureContent] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const { user } = useAuth();

    useEffect(() => {
        let isMounted = true;
        let retryTimeout;

        const loadContent = async () => {
            if (!analysisId || !analysisType || !isUnlocked) return;
            if (!user) return; // RPC requires auth; caller handles the logged-out UI

            setIsLoading(true);
            setError(null);

            try {
                let resolvedData = null;
                let resolvedError = null;

                for (let attempt = 0; attempt < 3; attempt += 1) {
                    const { data, error: fetchError } = await fetchSecureContent(analysisId, analysisType);

                    if (!fetchError && data) {
                        resolvedData = data;
                        resolvedError = null;
                        break;
                    }

                    resolvedError = fetchError || new Error('İçerik bulunamadı veya kilit açılmamış');

                    if (attempt < 2) {
                        await new Promise((resolve) => {
                            retryTimeout = setTimeout(resolve, 350 * (attempt + 1));
                        });
                    }
                }

                if (resolvedError && !resolvedData) {
                    throw resolvedError;
                }

                if (isMounted) {
                    setSecureContent(resolvedData ?? null);
                }
            } catch (err) {
                if (import.meta.env.DEV) console.error("Failed to load secure content:", err);
                if (isMounted) {
                    setError(err.message || 'Güvenli içerik yüklenirken hata oluştu.');
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        loadContent();

        return () => {
            isMounted = false;
            if (retryTimeout) clearTimeout(retryTimeout);
        };
    }, [analysisId, analysisType, isUnlocked, user?.id]);

    return { secureContent, isLoading, error };
};
