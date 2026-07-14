export function sortMatches(matches) {
    if (!Array.isArray(matches)) return [];

    return [...matches].sort((a, b) => {
        const statusA = a.result_status || a.resultStatus || 'Bekleniyor';
        const statusB = b.result_status || b.resultStatus || 'Bekleniyor';
        const isSigA = a.is_signature_match || a.isSignatureMatch || a.category === 'İmza Maçı';
        const isSigB = b.is_signature_match || b.isSignatureMatch || b.category === 'İmza Maçı';
        const timeA = a.match_time || a.matchTime || a.start_time || a.startTime || '23:59';
        const timeB = b.match_time || b.matchTime || b.start_time || b.startTime || '23:59';

        const getGroup = (isSig, status) => {
            if (isSig) return 0; // 1. İmza Maçı
            if (status === 'Kazandı' || status === 'Won') return 1; // 2. Kazandı
            if (status === 'Kaybetti' || status === 'Lost') return 3; // 4. Kaybetti
            return 2; // 3. Bekleniyor
        };

        const groupA = getGroup(isSigA, statusA);
        const groupB = getGroup(isSigB, statusB);

        // Sort by group priority
        if (groupA !== groupB) {
            return groupA - groupB;
        }

        // Same group sorting
        if (groupA === 0 || groupA === 2) {
            // For Signature or Pending matches, sort by match_time ascending (early times first)
            return String(timeA).localeCompare(String(timeB));
        }

        // For Won/Lost matches, fallback to ID descending
        return (b.id || 0) - (a.id || 0);
    });
}