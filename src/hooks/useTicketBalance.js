import { useAuth } from '@/hooks/useAuth.js';

export function useTicketBalance() {
    const { profile, refreshProfile } = useAuth();

    return {
        balance: profile?.tickets === null || profile?.tickets === undefined ? null : Number(profile.tickets),
        refreshBalance: async () => {
            if (refreshProfile) {
                await refreshProfile(true);
            }
        }
    };
}
