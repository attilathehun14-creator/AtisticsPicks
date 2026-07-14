export const isProfileStale = (lastFetchTimestamp) => {
    if (!lastFetchTimestamp) return true;
    const staleThreshold = 5 * 60 * 1000; // 5 minutes in milliseconds
    return (Date.now() - lastFetchTimestamp) > staleThreshold;
};